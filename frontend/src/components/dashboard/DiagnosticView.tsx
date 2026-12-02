"use client";

import Link from "next/link";
import LevelBadge from "./LevelBadge";
import StatusBadge from "./StatusBadge";
import DiagnosticTimeline from "./DiagnosticTimeline";
import type { DashboardProjectItem, DiagnosticStepData } from "./ProjectRow";
import styles from "./Diagnostic.module.css";

interface DiagnosticViewProps {
  project: DashboardProjectItem;
  isDemoData?: boolean;
  isStepFallback?: boolean;
}

export function buildDiagnosticStepsFromProject(
  project: DashboardProjectItem,
): { steps: DiagnosticStepData[]; isStepFallback: boolean } {
  if (project.diagnosticSteps && project.diagnosticSteps.length > 0) {
    return { steps: project.diagnosticSteps, isStepFallback: false };
  }

  if (project.status === "validated") {
    return {
      isStepFallback: false,
      steps: [
        {
          id: "pdf",
          title: "Número de páginas do PDF",
          description:
            "O documento submetido atende ao critério de quantidade de páginas exigido para o nível do projeto.",
          status: "validated",
        },
        {
          id: "video",
          title: "Minutagem do vídeo",
          description:
            "O vídeo submetido atende ao critério de duração estabelecido pelo regulamento (3 a 5 minutos).",
          status: "validated",
        },
      ],
    };
  }

  // Current backend DTO does not persist per-step failure reasons yet.
  const pdfMissing = !project.pdfUrl?.trim();
  const videoMissing = !project.videoUrl?.trim();
  const fallbackStatus = project.status === "rejected" ? "rejected" : "pending";
  const statusDescription =
    fallbackStatus === "rejected"
      ? "reprovado na pré-avaliação automática"
      : "sinalizado como pendente na pré-avaliação automática";

  return {
    isStepFallback: !pdfMissing || !videoMissing,
    steps: [
      {
        id: "pdf",
        title: "Número de páginas do PDF",
        description: pdfMissing
          ? "Nenhum link de PDF foi informado na submissão do projeto."
          : `O projeto foi ${statusDescription}. Como o servidor ainda não detalha qual etapa individual falhou, confira se o PDF atende ao limite de páginas exigido.`,
        status: pdfMissing ? "rejected" : fallbackStatus,
        actionLabel: "Ver PDF",
        actionUrl: project.pdfUrl,
      },
      {
        id: "video",
        title: "Minutagem do vídeo",
        description: videoMissing
          ? "Nenhum link de vídeo foi informado na submissão do projeto."
          : `O projeto foi ${statusDescription}. Como o servidor ainda não detalha qual etapa individual falhou, confira se a duração do vídeo está entre 3 e 5 minutos.`,
        status: videoMissing ? "rejected" : fallbackStatus,
        actionLabel: "Ver vídeo",
        actionUrl: project.videoUrl,
      },
    ],
  };
}

export default function DiagnosticView({
  project,
  isDemoData = false,
  isStepFallback = false,
}: DiagnosticViewProps) {
  const { steps, isStepFallback: derivedFallback } =
    buildDiagnosticStepsFromProject(project);
  const showFallbackNotice = isStepFallback || derivedFallback;

  const metadataItems = [
    { label: "Participante", value: project.participantName },
    { label: "E-mail de contato", value: project.participantEmail },
    { label: "CPF", value: project.participantCpf },
    { label: "Instituição de ensino", value: project.institutionName },
  ];

  return (
    <div className={styles.container}>
      <Link href="/dashboard" className={styles.backLink}>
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
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Voltar para Pré-Avaliação Automática
      </Link>

      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Diagnóstico da Pré-Avaliação</h1>
        <p className={styles.pageSubtitle}>
          Confira o resultado da avaliação automatizada deste projeto.
        </p>
      </header>

      {isDemoData && (
        <div className={styles.demoNotice} role="status">
          <span>
            Exibindo dados de demonstração do painel. Alterne para os dados da API no painel para consultar projetos reais.
          </span>
        </div>
      )}

      {showFallbackNotice && !isDemoData && (
        <div className={styles.fallbackNotice} role="note">
          O servidor ainda não armazena o resultado individual de cada etapa da pré-avaliação; utilize os botões abaixo para inspecionar o PDF e o vídeo submetidos.
        </div>
      )}

      <section className={styles.summaryCard} aria-labelledby="diagnostic-project-title">
        <div className={styles.summaryTop}>
          <div className={styles.summaryIdentity}>
            <LevelBadge level={project.level} />
            <div className={styles.summaryTitleGroup}>
              <h2 id="diagnostic-project-title" className={styles.projectTitle}>
                {project.name}
              </h2>
              {project.subtitle && (
                <p className={styles.projectSubtitle}>{project.subtitle}</p>
              )}
            </div>
          </div>

          <StatusBadge status={project.status} />
        </div>

        <dl className={styles.metaGrid}>
          {metadataItems.map((item) => (
            <div key={item.label} className={styles.metaItem}>
              <dt className={styles.metaLabel}>{item.label}</dt>
              <dd className={styles.metaValue} style={{ margin: 0 }}>
                {item.value?.trim() || "Não informado"}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.stepsSection} aria-labelledby="steps-heading">
        <div className={styles.stepsHeader}>
          <h2 id="steps-heading" className={styles.stepsTitle}>
            Etapas de Validação Automática
          </h2>
          <p className={styles.stepsSubtitle}>
            Critérios verificados automaticamente pelo sistema na submissão deste projeto.
          </p>
        </div>

        <DiagnosticTimeline steps={steps} />
      </section>
    </div>
  );
}
