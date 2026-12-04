const GENERIC_BAD_REQUEST_LABELS = new Set(["bad request"]);

/**
 * Extracts a meaningful error message from a backend response body (JSON or plain text).
 */
export function extractBackendErrorDetail(rawBody: string): string | null {
  const trimmed = rawBody.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      for (const field of ["message", "detail", "reason"] as const) {
        const value = record[field];
        if (typeof value === "string" && value.trim()) {
          return value.trim();
        }
      }
      if (
        typeof record.error === "string"
        && record.error.trim()
        && !GENERIC_BAD_REQUEST_LABELS.has(record.error.trim().toLowerCase())
      ) {
        return record.error.trim();
      }
      return null;
    }
  } catch {
    // Plain-text response body
  }

  return trimmed;
}

/**
 * Formats an error response from POST /api/projects/import, preserving real backend
 * validation errors (e.g. malformed CSV/Excel) while translating known evaluation-date errors.
 */
export function formatImportErrorMessage(status: number, rawBody: string): string {
  const detail = extractBackendErrorDetail(rawBody);

  if (status === 400) {
    if (detail) {
      const normalized = detail.toLowerCase();
      if (normalized.includes("unambiguous midnight") || normalized.includes("america/sao_paulo")) {
        return "A data de início das avaliações é inválida: a meia-noite da data escolhida deve existir e não ser ambígua no fuso de Brasília.";
      }
      if (normalized.includes("iso date") || normalized.includes("yyyy-mm-dd")) {
        return "A data de início das avaliações deve estar no formato AAAA-MM-DD.";
      }
      if (normalized.includes("evaluation start is required")) {
        return "Informe a data de início das avaliações para criar um novo evento.";
      }
      return detail;
    }

    return "Não foi possível validar os dados enviados. Confira o arquivo e a data de início das avaliações (HTTP 400).";
  }

  return detail || `Falha no envio (HTTP ${status})`;
}
