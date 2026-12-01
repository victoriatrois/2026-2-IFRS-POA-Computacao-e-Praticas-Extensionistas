"use client";

import { useEffect, useRef, useState } from "react";
import type { EvaluationCriterion } from "@/app/avaliacao/mockData";
import styles from "./CriterionRubric.module.css";

export interface CriterionRubricProps {
  criterion: EvaluationCriterion;
  selectedScore: number | undefined;
  onSelectScore: (score: number) => void;
  disabled?: boolean;
  selectionBlocked?: boolean;
  onTooltipOpenChange?: (isOpen: boolean) => void;
}

/**
 * Renders the 1-5 rubric selector with a floating explanation tooltip on hover/focus.
 */
export default function CriterionRubric({
  criterion,
  selectedScore,
  onSelectScore,
  disabled = false,
  selectionBlocked = false,
  onTooltipOpenChange,
}: CriterionRubricProps) {
  const [activeValue, setActiveValue] = useState<number | null>(null);
  const onTooltipOpenChangeRef = useRef(onTooltipOpenChange);

  useEffect(() => {
    onTooltipOpenChangeRef.current = onTooltipOpenChange;
  }, [onTooltipOpenChange]);

  function updateActiveValue(nextValue: number | null) {
    setActiveValue(nextValue);
    onTooltipOpenChangeRef.current?.(nextValue !== null);
  }

  useEffect(() => {
    if (activeValue === null) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveValue(null);
        onTooltipOpenChangeRef.current?.(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeValue]);

  const guidanceLevel =
    activeValue !== null
      ? criterion.levels.find((level) => level.value === activeValue)
      : undefined;

  return (
    <div
      className={styles.rubricArea}
      onMouseLeave={() => {
        if (activeValue !== null) updateActiveValue(null);
      }}
    >
      <div
        className={styles.levelGrid}
        role="radiogroup"
        aria-label={`Nível para ${criterion.title}`}
      >
        {criterion.levels.map((level) => {
          const isHovered = activeValue === level.value;
          const isSelected = selectedScore === level.value;
          return (
            <div
              key={level.value}
              className={styles.levelItem}
              onMouseEnter={() => updateActiveValue(level.value)}
              onMouseLeave={() => {
                if (activeValue === level.value) updateActiveValue(null);
              }}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-disabled={selectionBlocked || undefined}
                aria-label={`${level.value} – ${level.label}`}
                aria-describedby={isHovered ? `guidance-${criterion.id}` : undefined}
                disabled={disabled}
                onFocus={() => updateActiveValue(level.value)}
                onBlur={() => {
                  if (activeValue === level.value) updateActiveValue(null);
                }}
                onClick={() => {
                  if (disabled || selectionBlocked) return;
                  onSelectScore(level.value);
                }}
                className={styles.levelOption}
              >
                <span className={`${styles.levelBox} ${isSelected ? styles.levelSelected : ""}`}>
                  <span className={styles.levelValue}>{level.value}</span>
                </span>
                <span
                  className={`${styles.levelCaption} ${isSelected ? styles.levelCaptionSelected : ""}`}
                  aria-hidden="true"
                >
                  {level.label}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {guidanceLevel && (
        <div
          id={`guidance-${criterion.id}`}
          role="tooltip"
          className={`${styles.guidanceTooltip} ${styles[`guidanceAlign${guidanceLevel.value}`]}`}
        >
          <div className={styles.guidanceTooltipInner}>
            <strong className={styles.guidanceTooltipTitle}>{guidanceLevel.label}</strong>
            <p className={styles.guidanceTooltipDescription}>{guidanceLevel.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
