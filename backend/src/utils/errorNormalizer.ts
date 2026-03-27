/**
 * Utilities for normalising and fuzzy-grouping error messages.
 *
 * The pipeline:
 *  1. `normalizeErrorMessage` – strips dynamic values (IDs, URLs, numbers …)
 *     so structurally identical errors produce the same normalised string.
 *  2. `levenshteinSimilarity` – returns a 0-1 ratio of how alike two strings
 *     are (1 = identical).
 *  3. `findBestMatch` – given a new normalised message and a list of existing
 *     groups, returns the best match whose similarity ≥ the threshold.
 */

// ── normalisation ──────────────────────────────────────────────────────

const REPLACEMENT_RULES: [RegExp, string][] = [
  // UUIDs  (8-4-4-4-12 hex)
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[ID]"],
  // Email addresses
  [/[\w.+-]+@[\w.-]+\.\w{2,}/g, "[EMAIL]"],
  // Full URLs (http/https/ws/wss)
  [/https?:\/\/[^\s"')]+/gi, "[URL]"],
  [/wss?:\/\/[^\s"')]+/gi, "[URL]"],
  // ISO timestamps  2024-01-15T12:30:45.123Z
  [/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g, "[TIMESTAMP]"],
  // Date-like  2024-01-15 or 01/15/2024
  [/\b\d{4}[-/]\d{2}[-/]\d{2}\b/g, "[DATE]"],
  [/\b\d{2}[-/]\d{2}[-/]\d{4}\b/g, "[DATE]"],
  // Hex hashes (≥ 8 hex chars, standalone)
  [/\b[0-9a-f]{8,64}\b/gi, "[HASH]"],
  // Alphanumeric IDs (letters + digits mixed, e.g. abc123, btn-xyz789)
  [/\b[a-zA-Z]+\d+[a-zA-Z0-9]*\b/g, "[ID]"],
  [/\b\d+[a-zA-Z]+[a-zA-Z0-9]*\b/g, "[ID]"],
  // Numbers anywhere (with optional decimals and unit suffixes like ms, px, s)
  [/\d+(\.\d+)?/g, "[NUMBER]"],
  // Collapse repeated whitespace / newlines
  [/\s+/g, " "],
];

/**
 * Strip dynamic values from an error message so structurally-equivalent
 * messages produce the same (or very similar) normalised output.
 */
export function normalizeErrorMessage(message: string): string {
  let out = message;
  for (const [re, replacement] of REPLACEMENT_RULES) {
    out = out.replace(re, replacement);
  }
  return out.trim();
}

// ── Levenshtein similarity ─────────────────────────────────────────────

/**
 * Classic Levenshtein edit-distance using two-row optimisation (O(n·m)
 * time, O(min(n,m)) space).
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Keep the shorter string in `b` so the working array is smaller.
  if (a.length < b.length) [a, b] = [b, a];

  const bLen = b.length;
  let prev = new Array<number>(bLen + 1);
  let curr = new Array<number>(bLen + 1);

  for (let j = 0; j <= bLen; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= bLen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost, // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[bLen];
}

/**
 * Returns a similarity ratio between 0 and 1.
 * 1 = identical strings, 0 = completely different.
 */
export function levenshteinSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

// ── group matching ─────────────────────────────────────────────────────

export interface ErrorGroupCandidate {
  hashId: string;
  message: string;
  normalizedMessage: string;
}

export interface MatchResult {
  hashId: string;
  similarity: number;
}

/**
 * Find the existing error group whose normalised message is most similar
 * to `normalizedMessage`. Returns `null` when no group meets the threshold.
 */
export function findBestMatch(
  normalizedMessage: string,
  groups: ErrorGroupCandidate[],
  threshold = 0.8,
): MatchResult | null {
  let best: MatchResult | null = null;

  for (const g of groups) {
    const sim = levenshteinSimilarity(normalizedMessage, g.normalizedMessage);
    if (sim >= threshold && (best === null || sim > best.similarity)) {
      best = { hashId: g.hashId, similarity: sim };
    }
  }

  return best;
}
