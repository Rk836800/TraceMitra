import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Braces,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Code2,
  Copy,
  Database,
  FileCode2,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Play,
  RefreshCw,
  ShieldCheck,
  TerminalSquare,
  Trash2,
  TriangleAlert,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/components/tracemitra/CodeEditor";
import { useTraceMitra } from "@/components/tracemitra/TraceMitraProvider";
import type { AnalysisIssue, AnalysisResult, HistoryEntry } from "@/lib/analysis-types";
import { cn } from "@/lib/utils";

type ViewName = "dashboard" | "debugger" | "tracer" | "dependencies" | "history";
type RoutePath = "/" | "/debugger" | "/tracer" | "/dependencies" | "/history";

interface TraceMitraWorkspaceProps {
  activeView: ViewName;
}

const navigation: { label: string; to: RoutePath; view: ViewName; icon: LucideIcon }[] = [
  { label: "Overview", to: "/", view: "dashboard", icon: LayoutDashboard },
  { label: "Debugger", to: "/debugger", view: "debugger", icon: Code2 },
  { label: "Execution trace", to: "/tracer", view: "tracer", icon: Activity },
  { label: "Dependencies", to: "/dependencies", view: "dependencies", icon: GitBranch },
  { label: "History", to: "/history", view: "history", icon: Clock3 },
];

const viewTitles: Record<ViewName, string> = {
  dashboard: "Overview",
  debugger: "Python debugger",
  tracer: "Execution trace",
  dependencies: "Dependencies",
  history: "Analysis history",
};

function LogoMark() {
  return (
    <div className="tm-brand-lockup">
      <span className="tm-logo-mark" aria-hidden="true">
        <Braces size={18} strokeWidth={2.4} />
      </span>
      <span className="tm-brand-name">TraceMitra</span>
      <span className="tm-brand-version">BETA</span>
    </div>
  );
}

function Sidebar({ activeView, onNavigate }: { activeView: ViewName; onNavigate?: () => void }) {
  const { history } = useTraceMitra();
  return (
    <aside className="tm-sidebar">
      <Link to="/" className="tm-brand-link" aria-label="TraceMitra overview" onClick={onNavigate}>
        <LogoMark />
      </Link>
      <div className="tm-workspace-label">WORKSPACE</div>
      <nav className="tm-nav" aria-label="Workspace navigation">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.view}
              to={item.to}
              onClick={onNavigate}
              className={cn("tm-nav-link", activeView === item.view && "is-active")}
              aria-current={activeView === item.view ? "page" : undefined}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
              {item.view === "history" && <span className="tm-nav-count">{history.length}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="tm-sidebar-spacer" />
      <div className="tm-sandbox-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <div>
          <strong>Local sandbox</strong>
          <span>Your code stays in this browser.</span>
        </div>
      </div>
      <div className="tm-sidebar-footer">
        <span className="tm-runtime-dot" />
        <span>Python runtime</span>
        <span className="tm-sidebar-footer-state">WASM</span>
      </div>
    </aside>
  );
}

function AppFrame({ activeView, children }: { activeView: ViewName; children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { runtimeStatus } = useTraceMitra();
  return (
    <div className="tm-app-shell">
      <div className="tm-desktop-sidebar">
        <Sidebar activeView={activeView} />
      </div>
      {mobileMenuOpen && (
        <div className="tm-mobile-sidebar-wrap">
          <Button
            type="button"
            variant="ghost"
            className="tm-mobile-scrim"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="tm-mobile-sidebar">
            <div className="tm-mobile-sidebar-heading">
              <LogoMark />
              <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)}>
                <X size={18} />
              </Button>
            </div>
            <Sidebar activeView={activeView} onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}
      <div className="tm-main-column">
        <header className="tm-topbar">
          <div className="tm-topbar-left">
            <Button
              className="tm-mobile-menu-button"
              variant="ghost"
              size="icon"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={19} />
            </Button>
            <div className="tm-breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{viewTitles[activeView]}</strong>
            </div>
          </div>
          <div className="tm-topbar-right">
            <span className={cn("tm-runtime-status", runtimeStatus === "ready" && "is-ready", runtimeStatus === "error" && "is-error")}>
              <span className="tm-runtime-dot" />
              {runtimeStatus === "ready" ? "Python ready" : runtimeStatus === "error" ? "Runtime unavailable" : "Starting Python"}
            </span>
            <span className="tm-topbar-separator" />
            <span className="tm-topbar-caption">PRIVATE BY DEFAULT</span>
          </div>
        </header>
        <main className="tm-page-content">{children}</main>
      </div>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="tm-page-heading">
      <div>
        {eyebrow && <p className="tm-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        <p className="tm-page-description">{description}</p>
      </div>
      {action && <div className="tm-heading-action">{action}</div>}
    </div>
  );
}

function Metric({ label, value, detail, icon: Icon, tone }: { label: string; value: string; detail: string; icon: LucideIcon; tone: string }) {
  return (
    <section className="tm-metric">
      <div className={cn("tm-metric-icon", tone)}><Icon size={17} aria-hidden="true" /></div>
      <div className="tm-metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: AnalysisResult["status"] }) {
  const label = status === "clean" ? "No issues" : status === "error" ? "Issue found" : "Restricted";
  const Icon = status === "clean" ? CheckCircle2 : status === "error" ? CircleAlert : ShieldCheck;
  return <span className={cn("tm-status-pill", `is-${status}`)}><Icon size={14} />{label}</span>;
}

function ErrorPanel({ issue }: { issue: AnalysisIssue }) {
  return (
    <section className="tm-findings-panel" aria-label="Analysis finding">
      <div className="tm-finding-title-row">
        <span className="tm-finding-icon"><TriangleAlert size={17} /></span>
        <div className="tm-finding-title">
          <strong>{issue.kind}</strong>
          {issue.line && <span>Line {issue.line}</span>}
        </div>
      </div>
      <p className="tm-finding-message">{issue.message}</p>
      <div className="tm-explanation-block">
        <span className="tm-detail-label">PLAIN-LANGUAGE EXPLANATION</span>
        <p>{issue.explanation}</p>
      </div>
      <div className="tm-suggestion-block">
        <div className="tm-detail-label"><Lightbulb size={13} /> HEURISTIC SUGGESTION</div>
        <p>{issue.suggestion}</p>
      </div>
      <div className="tm-heuristic-note">Rule-based guidance · not an AI-generated fix</div>
    </section>
  );
}

function AnalysisOutput({ result }: { result: AnalysisResult | null }) {
  if (!result) {
    return (
      <div className="tm-empty-output">
        <div className="tm-empty-output-icon"><TerminalSquare size={21} /></div>
        <strong>Waiting for analysis</strong>
        <p>Run the code to see Python’s result, a plain-language explanation, and trace steps.</p>
      </div>
    );
  }
  const issue = result.issues[0];
  return (
    <div className="tm-output-content">
      <div className="tm-result-summary">
        <StatusPill status={result.status} />
        <span>{result.elapsedMs} ms</span>
      </div>
      {issue ? <ErrorPanel issue={issue} /> : <div className="tm-clean-message"><CheckCircle2 size={17} /><span>Execution completed without a reported issue.</span></div>}
      {result.output && (
        <div className="tm-output-section">
          <div className="tm-section-label"><TerminalSquare size={14} /> PROGRAM OUTPUT</div>
          <pre>{result.output}</pre>
        </div>
      )}
      {result.status === "restricted" && <p className="tm-restriction-note">Code blocked by the safe tracing rules was not executed.</p>}
    </div>
  );
}

function DashboardPage() {
  const { history, loadSample } = useTraceMitra();
  const issueCount = history.reduce((count, entry) => count + entry.result.issues.length, 0);
  const cleanCount = history.filter((entry) => entry.result.status === "clean").length;
  return (
    <>
      <div className="tm-dashboard-banner">
        <div className="tm-dashboard-banner-copy">
          <span className="tm-dashboard-kicker"><Zap size={13} /> PYTHON DEBUGGING WORKSPACE</span>
          <h1>Understand your code.<br /><span>Fix errors faster.</span></h1>
          <p>Trace each step, inspect live variables, and make sense of Python errors — with analysis that runs in your browser.</p>
          <div className="tm-banner-actions">
            <Button asChild className="tm-primary-button"><Link to="/debugger"><Code2 size={16} />Start debugging<ArrowRight size={15} /></Link></Button>
            <Button variant="ghost" className="tm-quiet-button" onClick={() => loadSample("error")}><FileCode2 size={16} />Load sample issue</Button>
          </div>
        </div>
        <div className="tm-banner-graphic" aria-hidden="true">
          <div className="tm-code-window">
            <div className="tm-code-window-top"><span /><span /><span /><small>trace.py</small></div>
            <div className="tm-code-window-lines"><i>01</i><code><b>def</b> average(scores):</code><i>02</i><code>&nbsp;&nbsp;total = sum(scores)</code><i>03</i><code>&nbsp;&nbsp;<b>return</b> total / len(scores)</code><i>04</i><code /></div>
            <div className="tm-trace-chip"><span className="tm-trace-chip-dot" /><span>step 03</span><b>total = 256</b></div>
          </div>
        </div>
      </div>
      <div className="tm-section-heading-row">
        <div><h2>Workspace overview</h2><p>Signals from your saved analyses</p></div>
        <span className="tm-local-only"><Database size={14} /> Stored on this device</span>
      </div>
      <div className="tm-metrics-grid">
        <Metric label="Analyses run" value={String(history.length)} detail="Saved in this browser" icon={Activity} tone="is-blue" />
        <Metric label="Findings" value={String(issueCount)} detail="Across saved runs" icon={CircleAlert} tone="is-coral" />
        <Metric label="Clean runs" value={String(cleanCount)} detail="No runtime issue found" icon={CheckCircle2} tone="is-mint" />
        <Metric label="Sandbox" value="Active" detail="No server-side execution" icon={ShieldCheck} tone="is-violet" />
      </div>
      <div className="tm-dashboard-lower">
        <section className="tm-section-block tm-recent-section">
          <div className="tm-section-heading-row tm-recent-heading">
            <div><h2>Recent analyses</h2><p>Your latest code checks</p></div>
            <Button asChild variant="ghost" className="tm-text-button"><Link to="/history">View history<ArrowRight size={15} /></Link></Button>
          </div>
          {history.length ? (
            <div className="tm-recent-list">
              {history.slice(0, 4).map((entry) => <HistoryRow key={entry.id} entry={entry} compact />)}
            </div>
          ) : (
            <div className="tm-empty-recent"><FileCode2 size={19} /><span>Your saved analyses will appear here.</span><Link to="/debugger">Open the debugger <ArrowRight size={14} /></Link></div>
          )}
        </section>
        <section className="tm-section-block tm-quickstart-section">
          <div className="tm-section-heading-row"><div><h2>Quick start</h2><p>Choose a starting point</p></div></div>
          <div className="tm-quickstart-list">
            <Link to="/debugger" className="tm-quickstart-link"><span className="tm-quickstart-icon is-blue"><Code2 size={17} /></span><span><b>Analyze Python</b><small>Run a safe code check</small></span><ArrowRight size={15} /></Link>
            <Link to="/tracer" className="tm-quickstart-link"><span className="tm-quickstart-icon is-mint"><Activity size={17} /></span><span><b>Trace execution</b><small>Step through variable changes</small></span><ArrowRight size={15} /></Link>
            <Link to="/dependencies" className="tm-quickstart-link"><span className="tm-quickstart-icon is-violet"><GitBranch size={17} /></span><span><b>Explore functions</b><small>Review calls and imports</small></span><ArrowRight size={15} /></Link>
          </div>
        </section>
      </div>
      <section className="tm-how-it-works">
        <div className="tm-section-heading-row"><div><h2>How analysis works</h2><p>Deterministic Python checks, no pretend AI</p></div></div>
        <div className="tm-how-grid">
          <div><span>01</span><strong>Parse</strong><p>Python checks syntax and maps functions, imports, and references.</p></div>
          <div><span>02</span><strong>Run safely</strong><p>A browser sandbox limits code size, operations, output, and run time.</p></div>
          <div><span>03</span><strong>Understand</strong><p>Review exact runtime errors, variable snapshots, and heuristic guidance.</p></div>
        </div>
      </section>
      <footer className="tm-page-footer"><span>TraceMitra · a local-first Python learning workspace</span><span>Analysis stays in this browser</span></footer>
    </>
  );
}

function HistoryRow({ entry, compact = false, onDelete }: { entry: HistoryEntry; compact?: boolean; onDelete?: () => void }) {
  const { selectHistory } = useTraceMitra();
  return (
    <div className={cn("tm-history-row", compact && "is-compact")}>
      <div className="tm-history-status"><StatusPill status={entry.result.status} /></div>
      <div className="tm-history-details">
        <strong>{entry.source.split("\n").find((line) => line.trim())?.trim().slice(0, 64) || "Untitled analysis"}</strong>
        <span>{new Date(entry.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {entry.source.split("\n").length} lines</span>
      </div>
      <div className="tm-history-summary">{entry.result.issues[0]?.kind ?? "Clean"}</div>
      <div className="tm-history-actions">
        <Button asChild variant="ghost" size="sm" className="tm-text-button"><Link to="/debugger" onClick={() => selectHistory(entry)}>Open<ArrowRight size={14} /></Link></Button>
        {onDelete && <Button variant="ghost" size="icon" aria-label="Delete analysis" title="Delete analysis" onClick={onDelete}><Trash2 size={15} /></Button>}
      </div>
    </div>
  );
}

function EditorToolbar({ onCopy, onDownload, copied }: { onCopy: () => void; onDownload: () => void; copied: boolean }) {
  return (
    <div className="tm-editor-toolbar">
      <div className="tm-editor-file"><FileCode2 size={15} /><span>main.py</span><span className="tm-editor-language">PYTHON 3</span></div>
      <div className="tm-editor-actions">
        <Button variant="ghost" size="sm" className="tm-editor-action" onClick={onCopy}><span className="tm-action-icon">{copied ? <Check size={14} /> : <Copy size={14} />}</span>{copied ? "Copied" : "Copy"}</Button>
        <Button variant="ghost" size="icon" className="tm-editor-download" aria-label="Download Python file" title="Download Python file" onClick={onDownload}><ArrowDownToLine size={15} /></Button>
      </div>
    </div>
  );
}

function InlineNotice({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <div className="tm-inline-notice" role="status"><TriangleAlert size={15} />{children}</div>;
}

function DebuggerPage() {
  const { source, setSource, result, isAnalyzing, runtimeStatus, historyNotice, runAnalysis, clearCode, loadSample } = useTraceMitra();
  const [copied, setCopied] = useState(false);
  const line = result?.issues[0]?.line ?? undefined;
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  const downloadCode = () => {
    const url = URL.createObjectURL(new Blob([source], { type: "text/x-python;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "tracemitra-analysis.py";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <PageHeading eyebrow="CODE ANALYSIS" title="Python debugger" description="Run a bounded analysis and inspect the real Python result." action={<Button variant="ghost" className="tm-text-button" onClick={() => loadSample("clean")}><RefreshCw size={15} />Load sample</Button>} />
      <InlineNotice>{historyNotice}</InlineNotice>
      <div className="tm-debugger-layout">
        <section className="tm-editor-panel">
          <EditorToolbar onCopy={() => void copyCode()} onDownload={downloadCode} copied={copied} />
          <div className="tm-editor-body"><CodeEditor value={source} onChange={setSource} activeLine={line} /></div>
          <div className="tm-editor-footer"><span><span className="tm-editor-footer-dot" />{source.split("\n").length} lines</span><span>Python 3 · browser sandbox</span></div>
          <div className="tm-editor-runbar">
            <Button className="tm-primary-button tm-run-button" onClick={() => void runAnalysis()} disabled={isAnalyzing || runtimeStatus !== "ready"}>
              {isAnalyzing ? <RefreshCw className="tm-spin" size={16} /> : <Play size={15} fill="currentColor" />}
              {isAnalyzing ? "Analyzing…" : runtimeStatus === "ready" ? "Run analysis" : "Starting Python…"}
            </Button>
            <Button variant="ghost" className="tm-quiet-button" onClick={clearCode}><X size={15} />Clear code</Button>
            <span className="tm-safe-note"><ShieldCheck size={14} />Restricted local execution</span>
          </div>
        </section>
        <section className="tm-results-panel" aria-live="polite">
          <div className="tm-results-header"><div><span className="tm-section-label">ANALYSIS</span><h2>Results</h2></div>{result && <StatusPill status={result.status} />}</div>
          <AnalysisOutput result={result} />
          {result && <div className="tm-result-footer"><span><Activity size={13} />{result.steps.length} trace steps</span><Link to="/tracer">Open trace<ArrowRight size={13} /></Link></div>}
        </section>
      </div>
      <div className="tm-safe-disclosure"><ShieldCheck size={15} /><p>Imports, file and network access, object methods, while loops, and exponentiation are blocked. Runs stop after 12 seconds; input and trace output are capped. This is a learning sandbox, not a security boundary for hostile code.</p></div>
    </>
  );
}

function TracerPage() {
  const { source, setSource, result, activeStep, setActiveStep, isAnalyzing, runtimeStatus, runAnalysis } = useTraceMitra();
  const steps = result?.steps ?? [];
  const step = steps[activeStep];
  const traceIssue = result?.issues[0];
  const moveStep = (next: number) => setActiveStep(Math.max(0, Math.min(steps.length - 1, next)));
  return (
    <>
      <PageHeading eyebrow="EXECUTION FLOW" title="Trace your code" description="Follow each executed line and inspect the values Python saw at that step." action={<Button className="tm-primary-button" onClick={() => void runAnalysis()} disabled={isAnalyzing || runtimeStatus !== "ready"}><Play size={15} fill="currentColor" />{isAnalyzing ? "Analyzing…" : "Run analysis"}</Button>} />
      <div className="tm-tracer-layout">
        <section className="tm-editor-panel tm-tracer-editor-panel">
          <EditorToolbar onCopy={() => void navigator.clipboard.writeText(source)} onDownload={() => {
            const url = URL.createObjectURL(new Blob([source], { type: "text/x-python;charset=utf-8" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "tracemitra-trace.py";
            link.click();
            URL.revokeObjectURL(url);
          }} copied={false} />
          <div className="tm-tracer-editor"><CodeEditor value={source} onChange={setSource} activeLine={step?.line} /></div>
        </section>
        <section className="tm-trace-inspector">
          <div className="tm-trace-inspector-head"><div><span className="tm-section-label">STEP INSPECTOR</span><h2>{steps.length ? `Step ${activeStep + 1}` : "No trace yet"}</h2></div><span className="tm-step-total">{steps.length ? `of ${steps.length}` : "—"}</span></div>
          {steps.length ? (
            <>
              <div className="tm-step-navigation"><Button variant="outline" size="icon" aria-label="Previous step" title="Previous step" onClick={() => moveStep(activeStep - 1)} disabled={activeStep <= 0}><ChevronLeft size={17} /></Button><div className="tm-step-track"><progress value={activeStep + 1} max={steps.length} aria-label="Trace progress" /></div><Button variant="outline" size="icon" aria-label="Next step" title="Next step" onClick={() => moveStep(activeStep + 1)} disabled={activeStep >= steps.length - 1}><ChevronRight size={17} /></Button></div>
              <div className="tm-current-line"><span>LINE {step?.line ?? "—"}</span><code>{step?.source || "(blank line)"}</code></div>
              <div className="tm-variable-section"><div className="tm-section-label">VARIABLES AT THIS STEP</div>{step && Object.keys(step.variables).length ? <div className="tm-variable-list">{Object.entries(step.variables).map(([name, value]) => <div className="tm-variable-row" key={name}><code>{name}</code><span>=</span><code>{value}</code></div>)}</div> : <div className="tm-empty-variables">No user variables are in scope on this line.</div>}</div>
              {result?.status === "error" && traceIssue && traceIssue.line === step?.line && <div className="tm-trace-error"><CircleAlert size={15} /><span>Execution stopped here: {traceIssue.kind}</span></div>}
            </>
          ) : (
            <div className="tm-trace-empty"><Activity size={20} /><p>Run an analysis to build a line-by-line trace.</p><span>Only executed lines appear in the step list.</span></div>
          )}
        </section>
      </div>
      {traceIssue && <div className="tm-trace-result-line"><TriangleAlert size={15} /><span>{traceIssue.kind}: {traceIssue.explanation}</span></div>}
      <InlineNotice>{steps.length === 0 && result?.status === "restricted" ? "This code was blocked by the safe subset, so no execution trace was created." : null}</InlineNotice>
    </>
  );
}

function DependenciesPage() {
  const { result, runAnalysis, isAnalyzing, runtimeStatus } = useTraceMitra();
  const functionNames = useMemo(() => new Set(result?.functions.map((item) => item.name) ?? []), [result]);
  const topLevelCalls = (result?.topLevelCalls ?? []).filter((call) => functionNames.has(call));
  const edges = [
    ...topLevelCalls.map((call) => ({ from: "Program", to: call })),
    ...(result?.functions ?? []).flatMap((item) => item.calls.filter((call) => functionNames.has(call)).map((call) => ({ from: item.name, to: call }))),
  ];
  return (
    <>
      <PageHeading eyebrow="PROGRAM STRUCTURE" title="Function dependencies" description="Inspect function definitions, direct calls, and imported modules in the current code." action={<Button className="tm-primary-button" onClick={() => void runAnalysis()} disabled={isAnalyzing || runtimeStatus !== "ready"}><Activity size={15} />Refresh analysis</Button>} />
      <div className="tm-dependency-summary"><span><Braces size={15} />{result?.functions.length ?? 0} functions</span><span><Database size={15} />{result?.imports.length ?? 0} imports</span><span><GitBranch size={15} />{edges.length} direct calls</span></div>
      {!result ? (
        <div className="tm-dependency-empty"><GitBranch size={23} /><h2>Analyze code to see its structure</h2><p>Function and import relationships are extracted from Python’s parsed syntax tree.</p><Link to="/debugger">Open debugger<ArrowRight size={14} /></Link></div>
      ) : (
        <div className="tm-dependency-grid">
          <section className="tm-section-block tm-dependency-block"><div className="tm-section-heading-row"><div><h2>Functions</h2><p>Definitions found in this source</p></div></div>
            {result.functions.length ? <div className="tm-function-list">{topLevelCalls.length > 0 && <div className="tm-function-row"><span className="tm-function-icon"><Code2 size={15} /></span><div><strong>Program</strong><small>Top-level entry</small></div><div className="tm-function-calls">{topLevelCalls.map((call) => <span key={call}><ArrowRight size={12} />{call}()</span>)}</div></div>}{result.functions.map((item) => <div className="tm-function-row" key={`${item.name}-${item.line}`}><span className="tm-function-icon"><Braces size={15} /></span><div><strong>{item.name}()</strong><small>Line {item.line}</small></div><div className="tm-function-calls">{item.calls.filter((call) => functionNames.has(call)).length ? item.calls.filter((call) => functionNames.has(call)).map((call) => <span key={call}><ArrowRight size={12} />{call}()</span>) : <span className="tm-no-calls">No direct function calls</span>}</div></div>)}</div> : <div className="tm-empty-relation">No function definitions were found in this analysis.</div>}
          </section>
          <section className="tm-section-block tm-dependency-block"><div className="tm-section-heading-row"><div><h2>Imports</h2><p>Module references found in source</p></div></div>
            {result.imports.length ? <div className="tm-import-list">{result.imports.map((item, index) => <div className="tm-import-row" key={`${item.module}-${item.line}-${index}`}><span className="tm-import-icon"><Database size={15} /></span><code>{item.module}</code><span>Line {item.line}</span></div>)}</div> : <div className="tm-empty-relation">No import statements were found.</div>}
            {result.imports.length > 0 && <div className="tm-import-restriction"><ShieldCheck size={15} /><span>Imports are listed for inspection but are not run in the restricted sandbox.</span></div>}
          </section>
          {edges.length > 0 && <section className="tm-section-block tm-call-graph-block"><div className="tm-section-heading-row"><div><h2>Call relationships</h2><p>Direct calls between defined functions</p></div></div><div className="tm-call-graph">{edges.map((edge, index) => <div className="tm-call-edge" key={`${edge.from}-${edge.to}-${index}`}><span>{edge.from}()</span><ArrowRight size={15} /><strong>{edge.to}()</strong></div>)}</div></section>}
        </div>
      )}
      {result?.status === "restricted" && <div className="tm-safe-disclosure"><ShieldCheck size={15} /><p>The syntax tree is still available, but this code was not executed because it uses a restricted construct.</p></div>}
    </>
  );
}

function HistoryPage() {
  const { history, removeHistory, historyNotice } = useTraceMitra();
  return (
    <>
      <PageHeading eyebrow="LOCAL RECORDS" title="Analysis history" description="Review, reopen, or remove analyses saved on this device." action={<span className="tm-local-only"><Database size={14} />{history.length} saved</span>} />
      <InlineNotice>{historyNotice}</InlineNotice>
      {history.length ? <div className="tm-history-table"><div className="tm-history-table-head"><span>RESULT</span><span>SOURCE</span><span>FINDING</span><span>ACTIONS</span></div>{history.map((entry) => <HistoryRow key={entry.id} entry={entry} onDelete={() => void removeHistory(entry.id)} />)}</div> : <div className="tm-history-empty"><Clock3 size={22} /><h2>No saved analyses yet</h2><p>Run Python code in the debugger and it will appear here.</p><Button asChild className="tm-primary-button"><Link to="/debugger"><Code2 size={15} />Open debugger</Link></Button></div>}
      <div className="tm-history-footnote"><ShieldCheck size={15} /><span>History is stored locally in this browser. Clearing site data will remove it.</span></div>
    </>
  );
}

export function TraceMitraWorkspace({ activeView }: TraceMitraWorkspaceProps) {
  return (
    <AppFrame activeView={activeView}>
      {activeView === "dashboard" && <DashboardPage />}
      {activeView === "debugger" && <DebuggerPage />}
      {activeView === "tracer" && <TracerPage />}
      {activeView === "dependencies" && <DependenciesPage />}
      {activeView === "history" && <HistoryPage />}
    </AppFrame>
  );
}