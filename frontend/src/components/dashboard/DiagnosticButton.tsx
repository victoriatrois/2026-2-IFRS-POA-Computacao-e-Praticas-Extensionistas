"use client";

import { useRouter } from "next/navigation";
import styles from "./DashboardRefined.module.css";

interface DiagnosticButtonProps {
  projectId: number;
  onClick?: (projectId: number) => void;
}

export default function DiagnosticButton({ projectId, onClick }: DiagnosticButtonProps) {
  const router = useRouter();

  function handleClick() {
    if (onClick) {
      onClick(projectId);
    } else {
      router.push(`/dashboard/diagnostico/${projectId}`);
    }
  }

  return (
    <button
      type="button"
      className={styles.diagnosticButton}
      onClick={handleClick}
      aria-label={`Ver diagnóstico do projeto ${projectId}`}
    >
      <svg
        className={styles.diagnosticIcon}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
      Ver diagnóstico
    </button>
  );
}
