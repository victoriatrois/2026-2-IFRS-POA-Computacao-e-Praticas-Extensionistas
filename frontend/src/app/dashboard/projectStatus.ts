export type ProjectValidationStatus = "validated" | "pending" | "rejected";
export type ApiValidationStatus =
  | ProjectValidationStatus
  | Uppercase<ProjectValidationStatus>
  | (string & {});

export interface ProjectValidationStatusInput {
  validated?: boolean | null;
  markedForReview?: boolean | null;
  pdfValid?: boolean | null;
  videoValid?: boolean | null;
  pdfValidationStatus?: ApiValidationStatus | null;
  videoValidationStatus?: ApiValidationStatus | null;
}

export function normalizeValidationStatus(
  value: string | null | undefined,
): ProjectValidationStatus | null {
  if (typeof value !== "string") {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "validated" || normalized === "pending" || normalized === "rejected") {
    return normalized;
  }
  return null;
}

export function resolveStepValidationStatus(
  explicitStatus: string | null | undefined,
  booleanFlag: boolean | null | undefined,
): ProjectValidationStatus | null {
  const normalized = normalizeValidationStatus(explicitStatus);
  if (normalized) {
    return normalized;
  }
  if (booleanFlag === true) {
    return "validated";
  }
  if (booleanFlag === false) {
    return "rejected";
  }
  return null;
}

/**
 * Maps backend project validation fields into the dashboard/diagnostic status.
 *
 * When the backend only supplies `validated` and `markedForReview` (without per-step
 * failure statuses from issue #110), `markedForReview === true` maps to `"pending"`
 * so `/dashboard` and `/dashboard/diagnostico/[id]` stay consistent with `/homepage`
 * (`pendingTriage`) and `/importacao` ("Pendentes de Revisão").
 */
export function mapProjectValidationStatus(
  dto: ProjectValidationStatusInput,
): ProjectValidationStatus {
  if (dto.validated === true) {
    return "validated";
  }

  const pdfStatus = resolveStepValidationStatus(dto.pdfValidationStatus, dto.pdfValid);
  const videoStatus = resolveStepValidationStatus(dto.videoValidationStatus, dto.videoValid);

  if (pdfStatus === "rejected" || videoStatus === "rejected") {
    return "rejected";
  }

  if (pdfStatus === "validated" && videoStatus === "validated") {
    return "validated";
  }

  return "pending";
}
