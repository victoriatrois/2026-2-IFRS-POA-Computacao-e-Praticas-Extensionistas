export type EvaluatorProjectStatus = "PENDING" | "IN_PROGRESS" | "SUBMITTED";

export interface EventSummary {
  id: number;
  name: string;
  description?: string | null;
  date?: string | null;
  status?: "DRAFT" | "OPEN" | "CLOSED" | string | null;
  evaluationStartAt?: string | null;
}

export interface AssignedProjectDetail {
  id: number;
  eventId?: number | null;
  name: string;
  pdfUrl?: string | null;
  level?: string | null;
  videoUrl?: string | null;
  participantName?: string | null;
  participantCpf?: string | null;
  participantEmail?: string | null;
  institutionName?: string | null;
  markedForReview?: boolean;
  validated?: boolean;
}

export interface AssignedProjectItem {
  assignmentId: number;
  project: AssignedProjectDetail;
  status: EvaluatorProjectStatus;
  assignedAt?: string | null;
}

export interface EvaluatorProjectTotals {
  total: number;
  pending: number;
  inProgress: number;
  submitted: number;
}

export interface EvaluatorProjectListResponse {
  content: AssignedProjectItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  totals: EvaluatorProjectTotals;
}

export interface BackendCriterion {
  id: number;
  eventId: number;
  name: string;
  description?: string | null;
  maxScore: number;
  weight?: number | null;
  displayOrder: number;
}

export interface RubricLevel {
  value: number;
  label: string;
  description: string;
}

export interface BaseEvaluationCriterion {
  id: string;
  question: number;
  title: string;
  prompt: string;
  levels: RubricLevel[];
}

export interface MergedEvaluationCriterion extends BaseEvaluationCriterion {
  backendCriterionId: number;
  maxScore: number;
}

export interface EvaluationScoreEntry {
  criterionId: number;
  value: number;
}

export interface EvaluationDetail {
  id: number;
  assignmentId: number;
  status: "IN_PROGRESS" | "SUBMITTED" | string;
  articlePresent: boolean | null;
  videoPresent: boolean | null;
  honorableMention: boolean | null;
  organizationNotes: string | null;
  participantFeedback: string | null;
  scores: EvaluationScoreEntry[];
}

export interface EvaluationFormDraft {
  evaluationId: number | null;
  status: EvaluatorProjectStatus;
  articlePresent: boolean | null;
  videoPresent: boolean | null;
  honorableMention: boolean | null;
  organizationNotes: string;
  participantFeedback: string;
  scores: Record<string, number>;
}

const DEFAULT_LEVEL_NAMES = ["INSATISFATÓRIO", "REGULAR", "ADEQUADO", "MUITO BOM", "EXCELENTE"];

export function createEmptyDraft(status: EvaluatorProjectStatus = "PENDING"): EvaluationFormDraft {
  return {
    evaluationId: null,
    status,
    articlePresent: null,
    videoPresent: null,
    honorableMention: null,
    organizationNotes: "",
    participantFeedback: "",
    scores: {},
  };
}

/**
 * Selects the OPEN event when present; otherwise selects the most recent event by date/id.
 */
export function selectDefaultEvent(events: EventSummary[]): EventSummary | null {
  if (events.length === 0) {
    return null;
  }

  const openEvents = events.filter((event) => event.status === "OPEN");
  const pool = openEvents.length > 0 ? openEvents : events;

  return [...pool].sort((a, b) => {
    const dateA = a.date ? Date.parse(a.date) : 0;
    const dateB = b.date ? Date.parse(b.date) : 0;
    if (dateA !== dateB) return dateB - dateA;
    return b.id - a.id;
  })[0];
}

/**
 * Maps backend event criteria (ordered by displayOrder) to the static rubric definitions
 * so the UI preserves detailed rubric descriptions while persisting real backend criterion IDs.
 */
export function mergeCriteriaWithRubrics(
  backendCriteria: BackendCriterion[],
  staticRubrics: BaseEvaluationCriterion[],
): MergedEvaluationCriterion[] {
  const sorted = [...backendCriteria].sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
  const rubricByQuestion = new Map(staticRubrics.map((item) => [item.question, item]));

  return sorted.map((criterion, index) => {
    const question = criterion.displayOrder || index + 1;
    const matched = rubricByQuestion.get(question);

    if (matched) {
      return {
        ...matched,
        question,
        title: criterion.name?.trim() || matched.title,
        prompt: criterion.description?.trim() || matched.prompt,
        backendCriterionId: criterion.id,
        maxScore: criterion.maxScore || 5,
      };
    }

    const maxScore = Math.max(1, Math.min(5, Math.round(criterion.maxScore || 5)));
    return {
      id: `criterion-${criterion.id}`,
      question,
      title: criterion.name || `Critério ${question}`,
      prompt: criterion.description || "Avalie este critério de acordo com o trabalho apresentado.",
      levels: Array.from({ length: maxScore }, (_, idx) => ({
        value: idx + 1,
        label: DEFAULT_LEVEL_NAMES[idx] ?? `NÍVEL ${idx + 1}`,
        description: `Nota ${idx + 1} para ${criterion.name || `critério ${question}`}.`,
      })),
      backendCriterionId: criterion.id,
      maxScore,
    };
  });
}

/**
 * Maps an EvaluationDetail returned by GET /api/evaluations/by-assignment/{assignmentId}
 * into the frontend form draft state.
 */
export function mapEvaluationDetailToDraft(
  detail: EvaluationDetail,
  criteria: MergedEvaluationCriterion[],
): EvaluationFormDraft {
  const criterionKeyByBackendId = new Map(
    criteria.map((criterion) => [criterion.backendCriterionId, criterion.id]),
  );

  const scores: Record<string, number> = {};
  for (const entry of detail.scores ?? []) {
    const key = criterionKeyByBackendId.get(entry.criterionId);
    if (key && typeof entry.value === "number" && entry.value >= 1 && entry.value <= 5) {
      scores[key] = entry.value;
    }
  }

  const normalizedStatus: EvaluatorProjectStatus =
    detail.status === "SUBMITTED" ? "SUBMITTED" : "IN_PROGRESS";

  return {
    evaluationId: detail.id,
    status: normalizedStatus,
    articlePresent: detail.articlePresent ?? null,
    videoPresent: detail.videoPresent ?? null,
    honorableMention: detail.honorableMention ?? null,
    organizationNotes: detail.organizationNotes ?? "",
    participantFeedback: detail.participantFeedback ?? "",
    scores,
  };
}

/**
 * Validates whether a draft has every required answer and criterion score before final submission.
 * Returns a human-readable validation error message in Portuguese, or null when valid.
 */
export function validateDraftForSubmission(
  draft: EvaluationFormDraft,
  criteria: MergedEvaluationCriterion[],
): string | null {
  if (draft.articlePresent !== true || draft.videoPresent !== true) {
    return "A ficha informa que os critérios só devem ser avaliados e enviados quando Resumo/Artigo e Vídeo forem apresentados (Sim).";
  }

  if (criteria.length === 0) {
    return "Nenhum critério de avaliação foi carregado para este evento.";
  }

  const missingCriteria = criteria.filter((criterion) => {
    const score = draft.scores[criterion.id];
    return typeof score !== "number" || score < 1 || score > criterion.maxScore;
  });

  if (missingCriteria.length > 0) {
    return `Selecione um nível para cada um dos ${criteria.length} critérios antes de enviar a avaliação.`;
  }

  if (draft.honorableMention === null) {
    return "Responda se o projeto tem potencial para receber Menção Honrosa.";
  }

  return null;
}

/**
 * Computes the formatted simple average of answered scores, or "—" if none answered.
 */
export function computeScoreAverage(scores: Record<string, number>): string {
  const values = Object.values(scores).filter((value) => typeof value === "number" && value > 0);
  if (values.length === 0) return "—";
  const sum = values.reduce((acc, value) => acc + value, 0);
  return (sum / values.length).toFixed(1);
}

/**
 * Returns a safe http/https URL or null for missing/unsafe URLs.
 */
export function toSafeExternalUrl(url?: string | null): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export const DEFAULT_ASSIGNED_PROJECTS_PAGE_SIZE = 200;
export const MAX_ASSIGNED_PROJECTS_PAGES = 100;

export interface CollectedAssignedProjectsResult extends EvaluatorProjectListResponse {
  truncated: boolean;
}

export interface CollectAssignedProjectPagesOptions {
  pageSize?: number;
  maxPages?: number;
}

/**
 * Loads every page of assigned projects for an evaluator, deduplicating by `assignmentId`
 * and guarding against unbounded pagination loops.
 */
export async function collectAllAssignedProjectPages(
  fetchPage: (page: number, size: number) => Promise<EvaluatorProjectListResponse>,
  options: CollectAssignedProjectPagesOptions = {},
): Promise<CollectedAssignedProjectsResult> {
  const pageSize = Math.max(1, Math.trunc(options.pageSize ?? DEFAULT_ASSIGNED_PROJECTS_PAGE_SIZE));
  const maxPages = Math.max(1, Math.trunc(options.maxPages ?? MAX_ASSIGNED_PROJECTS_PAGES));

  const firstPage = await fetchPage(0, pageSize);
  const byAssignmentId = new Map<number, AssignedProjectItem>();

  const appendItems = (items: readonly AssignedProjectItem[]) => {
    for (const item of items) {
      byAssignmentId.set(item.assignmentId, item);
    }
  };

  appendItems(firstPage.content);

  const reportedTotalPages =
    Number.isFinite(firstPage.totalPages) && firstPage.totalPages > 0
      ? Math.trunc(firstPage.totalPages)
      : firstPage.content.length > 0
        ? 1
        : 0;
  const pagesToFetch = Math.min(reportedTotalPages, maxPages);
  let latestTotals = firstPage.totals;
  let latestTotalElements = firstPage.totalElements;

  for (let page = 1; page < pagesToFetch; page += 1) {
    const nextPage = await fetchPage(page, pageSize);
    latestTotals = nextPage.totals ?? latestTotals;
    if (typeof nextPage.totalElements === "number") {
      latestTotalElements = nextPage.totalElements;
    }
    if (nextPage.content.length === 0) {
      break;
    }
    appendItems(nextPage.content);
  }

  const content = Array.from(byAssignmentId.values());
  const totalElements = Math.max(
    typeof latestTotalElements === "number" ? latestTotalElements : 0,
    content.length,
  );

  return {
    content,
    page: 0,
    size: content.length,
    totalElements,
    totalPages: reportedTotalPages,
    totals: latestTotals,
    truncated: reportedTotalPages > maxPages,
  };
}

/**
 * Parses a positive integer projectId query parameter, returning null when absent or invalid.
 */
export function parseProjectIdParam(rawValue: string | null | undefined): number | null {
  if (typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Resolves which assignment should be selected after loading assigned projects:
 * 1. Matching `?projectId=<id>` from the URL (even when loaded from a later page)
 * 2. Previously selected assignment if still present
 * 3. First assignment in the list
 */
export function resolveInitialAssignmentId(
  assignments: readonly AssignedProjectItem[],
  currentAssignmentId: number | null,
  requestedProjectId: number | null,
): number | null {
  if (requestedProjectId !== null) {
    const matched = assignments.find((item) => item.project.id === requestedProjectId);
    if (matched) {
      return matched.assignmentId;
    }
  }
  if (
    currentAssignmentId !== null &&
    assignments.some((item) => item.assignmentId === currentAssignmentId)
  ) {
    return currentAssignmentId;
  }
  return assignments[0]?.assignmentId ?? null;
}
