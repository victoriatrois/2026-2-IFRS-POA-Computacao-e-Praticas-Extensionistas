"use client";

import { useState } from "react";
import type { EvaluationCriterion } from "@/app/avaliacao/mockData";
import CriterionRubric from "@/components/avaliacao/CriterionRubric";
import styles from "./ProjectEvaluation.module.css";

interface CriterionCardProps {
  criterion: EvaluationCriterion;
  selectedScore: number | undefined;
  onSelectScore: (score: number) => void;
  disabled?: boolean;
}

export default function CriterionCard({
  criterion,
  selectedScore,
  onSelectScore,
  disabled = false,
}: CriterionCardProps) {
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  return (
    <article
      className={`${styles.criterionCard} ${isTooltipOpen ? styles.criterionCardActive : ""}`}
      aria-labelledby={`criterion-${criterion.id}-title`}
    >
      <div className={styles.criterionTitleRow}>
        <span className={styles.criterionBadge}>Q{criterion.question}</span>
        <div className={styles.criterionHeaderInfo}>
          <h3 id={`criterion-${criterion.id}-title`} className={styles.criterionTitle}>
            {criterion.title}
          </h3>
          <p className={styles.criterionPrompt}>{criterion.prompt}</p>
        </div>
      </div>

      <CriterionRubric
        criterion={criterion}
        selectedScore={selectedScore}
        onSelectScore={onSelectScore}
        disabled={disabled}
        onTooltipOpenChange={setIsTooltipOpen}
      />
    </article>
  );
}
