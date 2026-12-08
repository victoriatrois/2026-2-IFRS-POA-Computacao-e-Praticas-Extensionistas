const ALLOWED_HTTP_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Validates an external URL and returns its normalized href only when it uses
 * the `http:` or `https:` protocol. Rejects unsafe schemes (e.g. `javascript:`,
 * `data:`, `vbscript:`), relative paths, and malformed URLs.
 */
export function toSafeHttpUrl(url?: string | null): string | null {
  if (typeof url !== "string") {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_HTTP_PROTOCOLS.has(parsed.protocol) || !parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
