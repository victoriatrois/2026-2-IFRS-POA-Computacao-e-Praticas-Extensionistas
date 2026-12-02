import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth";
import { parseEdition, type Edition } from "./edition";

export function useEdition() {
  const [edition, setEdition] = useState<Edition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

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
    setLoading(true);
    setAttempt((current) => current + 1);
  }

  return { edition, error, loading, retry };
}
