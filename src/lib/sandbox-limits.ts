export const MAX_SOURCE_CHARACTERS = 12_000;
export const MAX_AST_NODES = 900;
export const MAX_EXECUTION_STEPS = 900;
export const MAX_VISIBLE_TRACE_STEPS = 300;
export const MAX_EXECUTION_TIME_MS = 12_000;
export const MAX_RANGE_ITERATIONS = 500;
export const MAX_SEQUENCE_REPETITION = 1_000;
export const MAX_COLLECTION_ITEMS = 10_000;
export const MAX_OUTPUT_CHARACTERS = 8_000;
export const MAX_HISTORY_ITEMS = 100;

export function isSourceOverLimit(source: string) {
  return source.length > MAX_SOURCE_CHARACTERS;
}