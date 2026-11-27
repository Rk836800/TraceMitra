import type { AnalysisResult } from "@/lib/analysis-types";

const heuristicSuggestions: Record<string, string> = {
  ZeroDivisionError:
    "Check that the denominator is non-zero before dividing; use an if guard for the zero case.",
  NameError: "Check spelling and define or pass the name before this line runs.",
  TypeError: "Check the values on this line and convert them only when the input format is known.",
  IndexError: "Check the index against the sequence length before reading the item.",
  IndentationError: "Use four spaces for each block level and keep sibling statements aligned.",
  SyntaxError: "Check the highlighted line for a missing colon, bracket, comma, or closing quote.",
};

export function applyHeuristicGuidance(result: AnalysisResult): AnalysisResult {
  return {
    ...result,
    issues: result.issues.map((issue) => ({
      ...issue,
      suggestion: heuristicSuggestions[issue.kind] ?? issue.suggestion,
    })),
  };
}