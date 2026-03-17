// Matches all ANSI escape sequences (colors, cursor moves, etc.)
// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*m/g;

/** Strips ANSI escape codes (e.g. terminal colors) from a string. */
export function stripAnsi(text: string): string {
  return text.replace(ANSI_RE, "");
}
