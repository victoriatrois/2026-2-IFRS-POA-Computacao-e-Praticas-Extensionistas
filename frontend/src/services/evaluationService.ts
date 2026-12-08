import { apiFetch } from "@/lib/auth";
import {
  collectAllAssignedProjectPages,
  DEFAULT_ASSIGNED_PROJECTS_PAGE_SIZE,
  type BackendCriterion,
  type CollectedAssignedProjectsResult,
  type EvaluationDetail,
  type EvaluationFormDraft,
  type EvaluatorProjectListResponse,
  type EventSummary,
  type MergedEvaluationCriterion,
} from "./evaluationMappers";

export * from "./evaluationMappers";

export class EvaluationApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "EvaluationApiError";
    this.status = status;
  }
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 401) {
    return "Sua sessão expirou. Faça login novamente para continuar.";
  }
  if (response.status === 403) {
    return "Você não tem permissão para realizar esta operação nesta avaliação.";
  }
  if (response.status === 409) {
    return "Esta avaliação já foi enviada e não pode mais ser alterada.";
  }

  try {
    const text = (await response.text()).trim();
    if (!text) return `${fallback} (HTTP ${response.status}).`;
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object") {
        const record = parsed as Record<string, unknown>;
        const message = record.message ?? record.detail ?? record.error;
        if (typeof message === "string" && message.trim()) {
          return message.trim();
        }
      }
    } catch {
      return text;
    }
    return `${fallback} (HTTP ${response.status}).`;
  } catch {
    return `${fallback} (HTTP ${response.status}).`;
  }
}

export async function fetchEvents(signal?: AbortSignal): Promise<EventSummary[]> {
  const response = await apiFetch("/api/events", { signal });
  if (!response.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(response, "Não foi possível carregar os eventos"),
      response.status,
    );
  }
  return response.json();
}

export async function fetchAssignedProjectsPage(
  eventId: number,
  page = 0,
  size = DEFAULT_ASSIGNED_PROJECTS_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<EvaluatorProjectListResponse> {
  const response = await apiFetch(
    `/api/events/${eventId}/evaluator/projects?page=${page}&size=${size}`,
    { signal },
  );
  if (!response.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(response, "Não foi possível carregar os projetos atribuídos"),
      response.status,
    );
  }
  return response.json();
}

export async function fetchAssignedProjects(
  eventId: number,
  signal?: AbortSignal,
): Promise<CollectedAssignedProjectsResult> {
  return collectAllAssignedProjectPages((page, size) =>
    fetchAssignedProjectsPage(eventId, page, size, signal),
  );
}

export async function fetchEventCriteria(
  eventId: number,
  signal?: AbortSignal,
): Promise<BackendCriterion[]> {
  const response = await apiFetch(`/api/events/${eventId}/evaluation-criteria`, { signal });
  if (!response.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(response, "Não foi possível carregar os critérios de avaliação"),
      response.status,
    );
  }
  return response.json();
}

export async function fetchEvaluationByAssignment(
  assignmentId: number,
  signal?: AbortSignal,
): Promise<EvaluationDetail | null> {
  const response = await apiFetch(`/api/evaluations/by-assignment/${assignmentId}`, { signal });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(response, "Não foi possível carregar a avaliação deste projeto"),
      response.status,
    );
  }
  return response.json();
}

async function ensureEvaluationRecord(
  assignmentId: number,
  draft: EvaluationFormDraft,
): Promise<number> {
  const payload = {
    status: "IN_PROGRESS",
    articlePresent: draft.articlePresent,
    videoPresent: draft.videoPresent,
    honorableMention: draft.honorableMention,
    organizationNotes: draft.organizationNotes.trim(),
    participantFeedback: draft.participantFeedback.trim(),
  };

  if (draft.evaluationId !== null) {
    const updateResponse = await apiFetch(`/api/evaluations/${draft.evaluationId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!updateResponse.ok) {
      throw new EvaluationApiError(
        await parseErrorMessage(updateResponse, "Não foi possível atualizar a avaliação"),
        updateResponse.status,
      );
    }
    return draft.evaluationId;
  }

  const createResponse = await apiFetch("/api/evaluations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      assignment: { id: assignmentId },
      ...payload,
    }),
  });

  if (createResponse.status === 409) {
    const existing = await fetchEvaluationByAssignment(assignmentId);
    if (!existing) {
      throw new EvaluationApiError(
        "Já existe uma avaliação registrada para esta atribuição.",
        409,
      );
    }
    if (existing.status === "SUBMITTED") {
      throw new EvaluationApiError(
        "Esta avaliação já foi enviada e não pode mais ser alterada.",
        409,
      );
    }
    return ensureEvaluationRecord(assignmentId, {
      ...draft,
      evaluationId: existing.id,
    });
  }

  if (!createResponse.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(createResponse, "Não foi possível iniciar a avaliação"),
      createResponse.status,
    );
  }

  const created: { id: number } = await createResponse.json();
  return created.id;
}

async function persistCriterionScores(
  evaluationId: number,
  scores: Record<string, number>,
  criteria: MergedEvaluationCriterion[],
): Promise<void> {
  const entries = criteria
    .map((criterion) => ({
      backendCriterionId: criterion.backendCriterionId,
      score: scores[criterion.id],
    }))
    .filter((entry) => typeof entry.score === "number" && entry.score >= 1 && entry.score <= 5);

  for (const entry of entries) {
    const response = await apiFetch(
      `/api/evaluations/${evaluationId}/scores/${entry.backendCriterionId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: entry.score }),
      },
    );
    if (!response.ok) {
      throw new EvaluationApiError(
        await parseErrorMessage(response, "Não foi possível salvar a nota do critério"),
        response.status,
      );
    }
  }
}

/**
 * Persists an in-progress evaluation draft (answers + any selected criterion scores).
 */
export async function saveEvaluationDraft(
  assignmentId: number,
  draft: EvaluationFormDraft,
  criteria: MergedEvaluationCriterion[],
): Promise<number> {
  const evaluationId = await ensureEvaluationRecord(assignmentId, draft);
  await persistCriterionScores(evaluationId, draft.scores, criteria);
  return evaluationId;
}

/**
 * Persists all answers and scores and transitions the evaluation to SUBMITTED (final & immutable).
 */
export async function submitCompleteEvaluation(
  assignmentId: number,
  draft: EvaluationFormDraft,
  criteria: MergedEvaluationCriterion[],
): Promise<number> {
  const evaluationId = await saveEvaluationDraft(assignmentId, draft, criteria);

  const response = await apiFetch(`/api/evaluations/${evaluationId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: "SUBMITTED",
      articlePresent: draft.articlePresent,
      videoPresent: draft.videoPresent,
      honorableMention: draft.honorableMention,
      organizationNotes: draft.organizationNotes.trim(),
      participantFeedback: draft.participantFeedback.trim(),
    }),
  });

  if (!response.ok) {
    throw new EvaluationApiError(
      await parseErrorMessage(response, "Não foi possível finalizar a avaliação"),
      response.status,
    );
  }

  return evaluationId;
}
