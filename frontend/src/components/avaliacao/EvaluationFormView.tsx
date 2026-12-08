"use client";

import { useState } from "react";
import CriterionRubric from "@/components/avaliacao/CriterionRubric";
import type {
  AssignedProjectItem,
  EvaluationFormDraft,
  MergedEvaluationCriterion,
} from "@/services/evaluationMappers";
import { computeScoreAverage, toSafeExternalUrl } from "@/services/evaluationMappers";
import styles from "@/app/avaliacao/page.module.css";

interface EvaluationFormViewProps {
  assignment: AssignedProjectItem;
  eventName: string | null;
  criteria: MergedEvaluationCriterion[];
  draft: EvaluationFormDraft;
  loadingEvaluation: boolean;
  evaluationError: string | null;
  onRetryLoadEvaluation: () => void;
  onChangeMaterial: (key: "articlePresent" | "videoPresent", value: boolean) => void;
  onSelectScore: (criterionKey: string, score: number) => void;
  onChangeHonorableMention: (value: boolean) => void;
  onChangeOrganizationNotes: (value: string) => void;
  onChangeParticipantFeedback: (value: string) => void;
  onSaveDraft: () => void;
  onInitiateSubmit: () => void;
  isSavingDraft: boolean;
  isSubmitting: boolean;
  notice: { type: "success" | "warning" | "error"; text: string } | null;
}

export default function EvaluationFormView({
  assignment,
  eventName,
  criteria,
  draft,
  loadingEvaluation,
  evaluationError,
  onRetryLoadEvaluation,
  onChangeMaterial,
  onSelectScore,
  onChangeHonorableMention,
  onChangeOrganizationNotes,
  onChangeParticipantFeedback,
  onSaveDraft,
  onInitiateSubmit,
  isSavingDraft,
  isSubmitting,
  notice,
}: EvaluationFormViewProps) {
  const [activeTooltipCriterionId, setActiveTooltipCriterionId] = useState<string | null>(null);

  const isSubmitted = draft.status === "SUBMITTED";
  const isBusy = isSavingDraft || isSubmitting;
  const criteriaEnabled = draft.articlePresent === true && draft.videoPresent === true;
  const answeredCount = criteria.filter(
    (criterion) => typeof draft.scores[criterion.id] === "number" && draft.scores[criterion.id] > 0,
  ).length;
  const average = computeScoreAverage(draft.scores);
  const safeVideoUrl = toSafeExternalUrl(assignment.project.videoUrl);
  const safePdfUrl = toSafeExternalUrl(assignment.project.pdfUrl);

  if (loadingEvaluation) {
    return (
      <div className={styles.formColumn}>
        <div className={styles.stateCard} role="status" aria-busy="true">
          Carregando avaliação do projeto selecionado…
        </div>
      </div>
    );
  }

  if (evaluationError) {
    return (
      <div className={styles.formColumn}>
        <div className={`${styles.stateCard} ${styles.stateCardError}`} role="alert">
          <p>{evaluationError}</p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={onRetryLoadEvaluation}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.formColumn}>
      <section className={styles.card}>
        <div className={styles.projectHeader}>
          <div>
            <p className={styles.eyebrow}>
              {[assignment.project.level, eventName].filter(Boolean).join(" · ") ||
                `Projeto #${assignment.project.id}`}
            </p>
            <h1>{assignment.project.name}</h1>
            {assignment.project.participantName && (
              <p className={styles.projectSubtitle}>
                {assignment.project.participantName}
                {assignment.project.institutionName
                  ? ` — ${assignment.project.institutionName}`
                  : ""}
              </p>
            )}
            {!assignment.project.participantName && assignment.project.institutionName && (
              <p className={styles.projectSubtitle}>{assignment.project.institutionName}</p>
            )}
          </div>

          {isSubmitted ? (
            <span className={styles.completedBadge}>✓ Avaliado</span>
          ) : draft.status === "IN_PROGRESS" ? (
            <span className={styles.inProgressBadge}>Rascunho salvo</span>
          ) : null}
        </div>

        <div className={styles.materialLinks}>
          {safeVideoUrl ? (
            <a href={safeVideoUrl} target="_blank" rel="noopener noreferrer">
              ▷ Ver vídeo
            </a>
          ) : (
            <span className={styles.materialUnavailable}>Vídeo indisponível</span>
          )}
          {safePdfUrl ? (
            <a href={safePdfUrl} target="_blank" rel="noopener noreferrer">
              ▤ Ver resumo/artigo
            </a>
          ) : (
            <span className={styles.materialUnavailable}>Resumo/artigo indisponível</span>
          )}
        </div>
      </section>

      <section className={styles.card} aria-labelledby="materials-title">
        <div className={styles.sectionHeading}>
          <span className={styles.headingIcon}>1</span>
          <div>
            <h2 id="materials-title">Conferência inicial dos materiais</h2>
            <p>
              O trabalho submetido apresentou os materiais previstos no Manual de Inscrição da MNR
              2026?
            </p>
          </div>
        </div>
        <div className={styles.materialQuestions}>
          <MaterialQuestion
            label="Resumo/Artigo"
            value={draft.articlePresent}
            disabled={isSubmitted || isBusy}
            onChange={(value) => onChangeMaterial("articlePresent", value)}
          />
          <MaterialQuestion
            label="Vídeo"
            value={draft.videoPresent}
            disabled={isSubmitted || isBusy}
            onChange={(value) => onChangeMaterial("videoPresent", value)}
          />
        </div>
        {!criteriaEnabled && (
          <p className={styles.gateMessage}>
            A ficha determina que os critérios seguintes só sejam avaliados quando Resumo/Artigo e
            Vídeo estiverem marcados como “Sim”.
          </p>
        )}
      </section>

      <div className={`${styles.criteriaHeader} ${!criteriaEnabled ? styles.disabledHeading : ""}`}>
        <div>
          <span className={styles.headingIcon}>★</span>
          <div>
            <h2>Critérios de avaliação</h2>
            <p>Questões 1–{criteria.length} · escolha um nível de 1 a 5 em cada critério</p>
            <p className={styles.criteriaTip}>
              Dica: passe o mouse, toque ou navegue até um nível para consultar a descrição.
            </p>
          </div>
        </div>
        <span className={styles.scoreSummary}>
          {answeredCount}/{criteria.length} respondidos
        </span>
      </div>

      {criteria.map((criterion) => (
        <section
          key={criterion.id}
          className={`${styles.card} ${styles.criterionCard} ${
            activeTooltipCriterionId === criterion.id ? styles.criterionCardActive : ""
          } ${!criteriaEnabled ? styles.disabledCard : ""}`}
          aria-labelledby={`criterion-${criterion.id}`}
        >
          <div className={styles.criterionTitleRow}>
            <span className={styles.questionNumber}>Q{criterion.question}</span>
            <div>
              <h3 id={`criterion-${criterion.id}`}>{criterion.title}</h3>
              <p>{criterion.prompt}</p>
            </div>
          </div>

          <CriterionRubric
            criterion={criterion}
            selectedScore={draft.scores[criterion.id]}
            onSelectScore={(score) => onSelectScore(criterion.id, score)}
            disabled={isSubmitted || isBusy}
            selectionBlocked={!criteriaEnabled}
            onTooltipOpenChange={(isOpen) => {
              setActiveTooltipCriterionId((current) => {
                if (isOpen) return criterion.id;
                return current === criterion.id ? null : current;
              });
            }}
          />
        </section>
      ))}

      <section className={`${styles.card} ${!criteriaEnabled ? styles.disabledCard : ""}`}>
        <div className={styles.criterionTitleRow}>
          <span className={styles.questionNumber}>Q14</span>
          <div>
            <h3>Menção Honrosa</h3>
            <p>O projeto tem potencial para receber Menção Honrosa?</p>
          </div>
        </div>
        <YesNo
          value={draft.honorableMention}
          disabled={!criteriaEnabled || isSubmitted || isBusy}
          onChange={onChangeHonorableMention}
        />
      </section>

      <section className={styles.card}>
        <div className={styles.criterionTitleRow}>
          <span className={styles.questionNumber}>Q15</span>
          <div>
            <h3>Comentários para a organização</h3>
            <p>Campo sigiloso, destinado exclusivamente à organização.</p>
          </div>
        </div>
        <textarea
          className={styles.textArea}
          value={draft.organizationNotes}
          onChange={(event) => onChangeOrganizationNotes(event.target.value)}
          placeholder="Comentários sigilosos para a organização..."
          disabled={isSubmitted || isBusy}
        />
      </section>

      <section className={styles.card}>
        <label className={styles.feedbackLabel} htmlFor="participant-feedback">
          Feedback para o participante <span>(opcional)</span>
        </label>
        <textarea
          id="participant-feedback"
          className={styles.textArea}
          value={draft.participantFeedback}
          onChange={(event) => onChangeParticipantFeedback(event.target.value)}
          placeholder="Registre pontos fortes, oportunidades de melhoria e sugestões para a equipe."
          disabled={isSubmitted || isBusy}
        />
      </section>

      <div className={styles.summaryBar}>
        <span>Média simples dos critérios respondidos</span>
        <strong>{average}</strong>
      </div>

      {notice && (
        <p
          className={
            notice.type === "success"
              ? styles.successNotice
              : notice.type === "error"
                ? styles.errorNotice
                : styles.formNotice
          }
          role={notice.type === "error" ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}

      <div className={styles.formActions}>
        {!isSubmitted && (
          <button
            type="button"
            className={styles.draftButton}
            onClick={onSaveDraft}
            disabled={isBusy}
          >
            {isSavingDraft ? "Salvando rascunho…" : "Salvar rascunho"}
          </button>
        )}

        <button
          type="button"
          className={styles.submitButton}
          onClick={onInitiateSubmit}
          disabled={isSubmitted || isBusy}
        >
          {isSubmitted
            ? "✓ Avaliação enviada"
            : isSubmitting
              ? "Enviando avaliação…"
              : "Enviar avaliação"}
        </button>
      </div>
    </div>
  );
}

function MaterialQuestion({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean | null;
  disabled: boolean;
  onChange: (answer: boolean) => void;
}) {
  return (
    <div className={styles.materialQuestion}>
      <span>{label} apresentado?</span>
      <YesNo value={value} disabled={disabled} onChange={onChange} />
    </div>
  );
}

function YesNo({
  value,
  onChange,
  disabled = false,
}: {
  value: boolean | null;
  onChange: (answer: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.yesNo} role="radiogroup" aria-label="Resposta sim ou não">
      {[true, false].map((answer) => (
        <button
          key={String(answer)}
          type="button"
          role="radio"
          aria-checked={value === answer}
          className={value === answer ? styles.yesNoSelected : ""}
          disabled={disabled}
          onClick={() => onChange(answer)}
        >
          {answer ? "Sim" : "Não"}
        </button>
      ))}
    </div>
  );
}
