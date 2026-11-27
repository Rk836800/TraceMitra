import { describe, expect, it } from "vitest";

import { applyHeuristicGuidance } from "@/lib/analysis-guidance";
import type { AnalysisResult } from "@/lib/analysis-types";
import { isSourceOverLimit, MAX_SOURCE_CHARACTERS } from "@/lib/sandbox-limits";

function issueResult(kind: string): AnalysisResult {
  return {
    status: "error",
    issues: [{ kind, message: "example", explanation: "example", suggestion: "fallback", line: 1 }],
    steps: [],
    functions: [],
    topLevelCalls: [],
    imports: [],
    output: "",
    elapsedMs: 0,
  };
}

describe("TraceMitra analysis contracts", () => {
  it("accepts source at the configured 12,000-character boundary", () => {
    expect(isSourceOverLimit("x".repeat(MAX_SOURCE_CHARACTERS))).toBe(false);
  });

  it("rejects source beyond the configured 12,000-character boundary", () => {
    expect(isSourceOverLimit("x".repeat(MAX_SOURCE_CHARACTERS + 1))).toBe(true);
  });

  it.each([
    ["ZeroDivisionError", "Check that the denominator is non-zero before dividing; use an if guard for the zero case."],
    ["NameError", "Check spelling and define or pass the name before this line runs."],
    ["TypeError", "Check the values on this line and convert them only when the input format is known."],
    ["IndexError", "Check the index against the sequence length before reading the item."],
    ["IndentationError", "Use four spaces for each block level and keep sibling statements aligned."],
  ])("provides explicit heuristic guidance for %s", (kind, suggestion) => {
    const result = applyHeuristicGuidance(issueResult(kind));
    expect(result.issues[0]?.suggestion).toBe(suggestion);
  });
});