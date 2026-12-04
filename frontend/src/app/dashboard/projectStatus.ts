export type ProjectValidationStatus = "validated" | "pending" | "rejected";

export interface ProjectValidationStatusInput {
  validated?: boolean | null;
  markedForReview?: boolean | null;
  pdfValid?: boolean | null;
  videoValid?: boolean | null;
  pdfValidationStatus?: ProjectValidationStatus | null;
  videoValidationStatus?: ProjectValidationStatus | null;
}

function resolveStepStatus(
  explicitStatus: ProjectValidationStatus | null | undefined,
  booleanFlag: boolean | null | undefined,
): ProjectValidationStatus | null {
  if (explicitStatus === "validated" || explicitStatus === "pending" || explicitStatus === "rejected") {
    return explicitStatus;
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

  const pdfStatus = resolveStepStatus(dto.pdfValidationStatus, dto.pdfValid);
  const videoStatus = resolveStepStatus(dto.videoValidationStatus, dto.videoValid);

  if (pdfStatus === "rejected" || videoStatus === "rejected") {
    return "rejected";
  }

  if (pdfStatus === "validated" && videoStatus === "validated") {
    return "validated";
  }

  return "pending";
}
