export type AnalysisStatus = "clean" | "error" | "restricted";

export interface AnalysisIssue {
  kind: string;
  message: string;
  explanation: string;
  suggestion: string;
  line: number | null;
}

export interface TraceStep {
  line: number;
  source: string;
  variables: Record<string, string>;
}

export interface FunctionInfo {
  name: string;
  line: number;
  calls: string[];
}

export interface ImportInfo {
  module: string;
  line: number;
}

export interface AnalysisResult {
  status: AnalysisStatus;
  issues: AnalysisIssue[];
  steps: TraceStep[];
  functions: FunctionInfo[];
  topLevelCalls: string[];
  imports: ImportInfo[];
  output: string;
  elapsedMs: number;
}

export interface HistoryEntry {
  id: string;
  createdAt: number;
  source: string;
  result: AnalysisResult;
}

export const SAMPLE_CODE = `def average(values):
    total = sum(values)
    return total / len(values)

scores = [88, 92, 76]
passing = average(scores)
print("Class average:", round(passing, 1))
`;

export const ERROR_SAMPLE_CODE = `prices = [12, 18, 24]
selected = prices[4]
print(selected)
`;