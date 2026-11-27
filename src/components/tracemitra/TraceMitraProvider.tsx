import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ERROR_SAMPLE_CODE,
  SAMPLE_CODE,
  type AnalysisResult,
  type HistoryEntry,
} from "@/lib/analysis-types";
import { applyHeuristicGuidance } from "@/lib/analysis-guidance";
import { deleteHistory as deleteSavedHistory, listHistory, saveHistory } from "@/lib/history-store";
import { isSourceOverLimit, MAX_EXECUTION_TIME_MS } from "@/lib/sandbox-limits";

type RuntimeStatus = "loading" | "ready" | "error";

interface WorkerState {
  worker: Worker;
  ready: Promise<void>;
}

interface PendingAnalysis {
  resolve: (result: AnalysisResult) => void;
  reject: (error: Error) => void;
  startedAt: number;
  timer: number;
}

interface TraceMitraContextValue {
  source: string;
  setSource: (source: string) => void;
  result: AnalysisResult | null;
  history: HistoryEntry[];
  activeStep: number;
  setActiveStep: (step: number) => void;
  isAnalyzing: boolean;
  runtimeStatus: RuntimeStatus;
  historyNotice: string | null;
  runAnalysis: () => Promise<void>;
  clearCode: () => void;
  loadSample: (kind?: "clean" | "error") => void;
  selectHistory: (entry: HistoryEntry) => void;
  removeHistory: (id: string) => Promise<void>;
}

const TraceMitraContext = createContext<TraceMitraContextValue | null>(null);

export function TraceMitraProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState(SAMPLE_CODE);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus>("loading");
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const workerStateRef = useRef<WorkerState | null>(null);
  const startWorkerRef = useRef<(() => WorkerState) | null>(null);
  const pendingRef = useRef(new Map<string, PendingAnalysis>());

  useEffect(() => {
    let mounted = true;
    const startWorker = () => {
      const worker = new Worker(new URL("../../workers/python.worker.ts", import.meta.url), {
        type: "module",
      });
      let resolveReady: (() => void) | undefined;
      let rejectReady: ((error: Error) => void) | undefined;
      let initialized = false;
      const ready = new Promise<void>((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
      });
      void ready.catch(() => undefined);
      const state = { worker, ready };
      workerStateRef.current = state;

      worker.addEventListener("message", (event: MessageEvent<Record<string, unknown>>) => {
        if (!mounted) return;
        const type = event.data["type"];
        if (type === "ready") {
          initialized = true;
          setRuntimeStatus("ready");
          resolveReady?.();
          return;
        }
        if (type === "initialization-error") {
          const message = event.data["message"];
          const error = new Error(typeof message === "string" ? message : "Python could not start.");
          setRuntimeStatus("error");
          rejectReady?.(error);
          return;
        }

        const id = event.data["id"];
        if (typeof id !== "string") return;
        const pending = pendingRef.current.get(id);
        if (!pending) return;
        window.clearTimeout(pending.timer);
        pendingRef.current.delete(id);
        if (type === "failure") {
          const message = event.data["message"];
          pending.reject(new Error(typeof message === "string" ? message : "Analysis did not finish."));
          return;
        }
        if (type === "result" && event.data["result"] && typeof event.data["result"] === "object") {
          pending.resolve(applyHeuristicGuidance({
            ...(event.data["result"] as AnalysisResult),
            elapsedMs: Math.round(performance.now() - pending.startedAt),
          }));
        }
      });

      worker.addEventListener("error", () => {
        if (!mounted) return;
        const error = new Error("The browser Python runtime stopped unexpectedly.");
        setRuntimeStatus("error");
        rejectReady?.(error);
        for (const pending of pendingRef.current.values()) {
          window.clearTimeout(pending.timer);
          pending.reject(error);
        }
        pendingRef.current.clear();
      });

      setRuntimeStatus("loading");
      return state;
    };

    startWorkerRef.current = startWorker;
    startWorker();
    void listHistory()
      .then((saved) => {
        if (mounted) setHistory(saved);
      })
      .catch(() => {
        if (mounted) setHistoryNotice("Local history is unavailable. Analysis still works in this browser session.");
      });

    return () => {
      mounted = false;
      workerStateRef.current?.worker.terminate();
      workerStateRef.current = null;
      for (const pending of pendingRef.current.values()) {
        window.clearTimeout(pending.timer);
        pending.reject(new Error("The analysis session ended."));
      }
      pendingRef.current.clear();
    };
  }, []);

  const runAnalysis = useCallback(async () => {
    if (!source.trim()) {
      setHistoryNotice("Add Python code before starting an analysis.");
      return;
    }
    if (isSourceOverLimit(source)) {
      setHistoryNotice("This browser sandbox accepts up to 12,000 characters per analysis.");
      return;
    }
    setIsAnalyzing(true);
    setHistoryNotice(null);
    try {
      let workerState = workerStateRef.current;
      if (!workerState) {
        workerState = startWorkerRef.current?.() ?? null;
        if (!workerState) throw new Error("The browser Python runtime is not available.");
      }
      await workerState.ready;
      const id = crypto.randomUUID();
      const startedAt = performance.now();
      const analysisResult = await new Promise<AnalysisResult>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          pendingRef.current.delete(id);
          workerState?.worker.terminate();
          if (workerStateRef.current?.worker === workerState?.worker) workerStateRef.current = null;
          setRuntimeStatus("error");
          reject(new Error("Analysis reached its 12-second time limit. The worker was stopped safely."));
        }, MAX_EXECUTION_TIME_MS);
        pendingRef.current.set(id, { resolve, reject, startedAt, timer });
        workerState?.worker.postMessage({ type: "analyze", id, source });
      });

      setResult(analysisResult);
      setActiveStep(0);
      try {
        const entry = await saveHistory(source, analysisResult);
        setHistory((previous) => [entry, ...previous.filter((item) => item.id !== entry.id)].slice(0, 100));
      } catch {
        setHistoryNotice("Analysis completed, but browser-local history could not be saved.");
      }
    } catch (error) {
      setHistoryNotice(error instanceof Error ? error.message : "Analysis could not be completed.");
    } finally {
      setIsAnalyzing(false);
    }
  }, [source]);

  const clearCode = useCallback(() => {
    setSource("");
    setResult(null);
    setActiveStep(0);
    setHistoryNotice(null);
  }, []);

  const loadSample = useCallback((kind: "clean" | "error" = "clean") => {
    setSource(kind === "error" ? ERROR_SAMPLE_CODE : SAMPLE_CODE);
    setResult(null);
    setActiveStep(0);
    setHistoryNotice(null);
  }, []);

  const selectHistory = useCallback((entry: HistoryEntry) => {
    setSource(entry.source);
    setResult(entry.result);
    setActiveStep(0);
    setHistoryNotice(null);
  }, []);

  const removeHistory = useCallback(async (id: string) => {
    try {
      await deleteSavedHistory(id);
      setHistory((previous) => previous.filter((entry) => entry.id !== id));
      setHistoryNotice(null);
    } catch {
      setHistoryNotice("This analysis could not be removed from local history.");
    }
  }, []);

  const value = useMemo<TraceMitraContextValue>(
    () => ({
      source,
      setSource,
      result,
      history,
      activeStep,
      setActiveStep,
      isAnalyzing,
      runtimeStatus,
      historyNotice,
      runAnalysis,
      clearCode,
      loadSample,
      selectHistory,
      removeHistory,
    }),
    [
      source,
      result,
      history,
      activeStep,
      isAnalyzing,
      runtimeStatus,
      historyNotice,
      runAnalysis,
      clearCode,
      loadSample,
      selectHistory,
      removeHistory,
    ],
  );

  return <TraceMitraContext.Provider value={value}>{children}</TraceMitraContext.Provider>;
}

export function useTraceMitra() {
  const context = useContext(TraceMitraContext);
  if (!context) throw new Error("TraceMitraProvider is required.");
  return context;
}