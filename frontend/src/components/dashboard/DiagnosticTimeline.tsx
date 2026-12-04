"use client";

import type { DiagnosticStepData } from "./ProjectRow";
import StatusBadge, { type ProjectEvaluationStatus } from "./StatusBadge";
import { toSafeHttpUrl } from "@/lib/url";
import styles from "./Diagnostic.module.css";

interface DiagnosticTimelineProps {
  steps: DiagnosticStepData[];
}

function StepMarkerIcon({ status }: { status: ProjectEvaluationStatus }) {
  if (status === "validated") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }

  if (status === "rejected") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  }

  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="12" y1="7" x2="12" y2="13" />
      <circle cx="12" cy="17.5" r="0.5" fill="currentColor" />
    </svg>
  );
}

function ActionIcon({ stepId }: { stepId: string }) {
  if (stepId === "pdf") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    );
  }

  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

export default function DiagnosticTimeline({ steps }: DiagnosticTimelineProps) {
  return (
    <ol className={styles.timeline} aria-label="Etapas de validação automática">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const nextStep = !isLast ? steps[index + 1] : null;
        const connectorStatus = nextStep && nextStep.status !== "validated"
          ? nextStep.status
          : step.status;

        const markerClass =
          step.status === "validated"
            ? styles.markerValidated
            : step.status === "rejected"
              ? styles.markerRejected
              : styles.markerPending;

        const connectorClass =
          connectorStatus === "validated"
            ? styles.connectorValidated
            : connectorStatus === "rejected"
              ? styles.connectorRejected
              : styles.connectorPending;

        const cardClass =
          step.status === "rejected"
            ? `${styles.stepCard} ${styles.stepCardRejected}`
            : step.status === "pending"
              ? `${styles.stepCard} ${styles.stepCardPending}`
              : styles.stepCard;

        const showActionArea = step.status !== "validated" && step.actionLabel;
        const safeActionUrl = toSafeHttpUrl(step.actionUrl);
        const hasRawActionUrl = Boolean(step.actionUrl?.trim());

        return (
          <li key={step.id} className={styles.timelineItem}>
            <div className={styles.timelineRail} aria-hidden="true">
              <span className={`${styles.timelineMarker} ${markerClass}`}>
                <StepMarkerIcon status={step.status} />
              </span>
              {!isLast && (
                <span className={`${styles.timelineConnector} ${connectorClass}`} />
              )}
            </div>

            <div className={styles.stepCardWrapper}>
              <article className={cardClass}>
                <div className={styles.stepContent}>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepDescription}>{step.description}</p>

                  {showActionArea && (
                    <div className={styles.stepActions}>
                      {safeActionUrl ? (
                        <a
                          href={safeActionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${styles.actionButton} ${
                            step.status === "rejected"
                              ? styles.actionRejected
                              : styles.actionPending
                          }`}
                        >
                          <ActionIcon stepId={step.id} />
                          {step.actionLabel}
                        </a>
                      ) : (
                        <span className={styles.actionUnavailable}>
                          {step.actionLabel}:{" "}
                          {hasRawActionUrl
                            ? "link inválido na submissão"
                            : "link não informado na submissão"}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className={styles.stepStatusArea}>
                  <StatusBadge status={step.status} />
                </div>
              </article>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
