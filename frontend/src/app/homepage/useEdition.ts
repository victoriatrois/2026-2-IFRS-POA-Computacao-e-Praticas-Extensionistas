import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth";
import { parseEdition, type Edition } from "./edition";

export function useEdition() {
  const [edition, setEdition] = useState<Edition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [dismissingNotice, setDismissingNotice] = useState(false);
  const [dismissNoticeError, setDismissNoticeError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadEdition() {
      try {
        const response = await apiFetch("/api/events/edition", { signal: controller.signal });
        if (!response.ok) throw new Error(`A API respondeu com status ${response.status}.`);
        const result: unknown = await response.json();
        const data = parseEdition(result);
        if (!controller.signal.aborted) setEdition(data);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Erro desconhecido.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadEdition();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setError(null);
    setDismissNoticeError(null);
    setLoading(true);
    setAttempt((current) => current + 1);
  }

  async function dismissAutomaticAssignmentNotice() {
    const notice = edition?.automaticAssignmentNotice;
    if (!notice || dismissingNotice) return;

    setDismissingNotice(true);
    setDismissNoticeError(null);

    try {
      const response = await apiFetch(
        `/api/events/${notice.eventId}/automatic-assignment-notice`,
        { method: "DELETE" },
      );

      if (response.ok || response.status === 404) {
        setEdition((current) =>
          current ? { ...current, automaticAssignmentNotice: null } : current,
        );
        return;
      }

      if (response.status === 403) {
        setDismissNoticeError("Apenas administradoras podem dispensar este aviso.");
        return;
      }

      setDismissNoticeError(
        `Não foi possível dispensar o aviso (HTTP ${response.status}). Tente novamente.`,
      );
    } catch (cause) {
      setDismissNoticeError(
        cause instanceof Error
          ? `Não foi possível dispensar o aviso: ${cause.message}`
          : "Não foi possível dispensar o aviso. Tente novamente.",
      );
    } finally {
      setDismissingNotice(false);
    }
  }

  return {
    edition,
    error,
    loading,
    retry,
    dismissingNotice,
    dismissNoticeError,
    dismissAutomaticAssignmentNotice,
  };
}
