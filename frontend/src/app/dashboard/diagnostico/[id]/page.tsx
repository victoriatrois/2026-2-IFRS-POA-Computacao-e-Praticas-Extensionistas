"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import DiagnosticView from "@/components/dashboard/DiagnosticView";
import {
  normalizeValidationStatus,
  type DashboardProjectItem,
  type DiagnosticStepData,
} from "@/components/dashboard/ProjectRow";
import type { ProjectEvaluationStatus } from "@/components/dashboard/StatusBadge";
import { mockDashboardProjects } from "@/app/dashboard/mockData";
import { apiFetch } from "@/lib/auth";
import styles from "@/components/dashboard/Diagnostic.module.css";

interface BackendProjectDetailDTO {
  id: number;
  name?: string | null;
  level?: string | null;
  pdfUrl?: string | null;
  videoUrl?: string | null;
  participantName?: string | null;
  participantCpf?: string | null;
  participantEmail?: string | null;
  institutionName?: string | null;
  markedForReview?: boolean;
  validated?: boolean;
  validationStatus?: string | null;
  pdfValid?: boolean | null;
  videoValid?: boolean | null;
  pdfValidationStatus?: string | null;
  videoValidationStatus?: string | null;
  pdfValidationMessage?: string | null;
  videoValidationMessage?: string | null;
}

function mapApiProjectToDiagnostic(dto: BackendProjectDetailDTO): DashboardProjectItem {
  const status = normalizeValidationStatus(
    dto.validationStatus,
    dto.validated,
    dto.markedForReview,
  );

  let diagnosticSteps: DiagnosticStepData[] | undefined;
  const hasPerStepFields =
    typeof dto.pdfValid === "boolean" ||
    typeof dto.videoValid === "boolean" ||
    Boolean(dto.pdfValidationStatus) ||
    Boolean(dto.videoValidationStatus);

  if (hasPerStepFields) {
    const pdfStatus: ProjectEvaluationStatus = dto.pdfValidationStatus
      ? normalizeValidationStatus(dto.pdfValidationStatus)
      : dto.pdfValid === true
        ? "validated"
        : dto.pdfValid === false
          ? "rejected"
          : "pending";
    const videoStatus: ProjectEvaluationStatus = dto.videoValidationStatus
      ? normalizeValidationStatus(dto.videoValidationStatus)
      : dto.videoValid === true
        ? "validated"
        : dto.videoValid === false
          ? "rejected"
          : "pending";

    diagnosticSteps = [
      {
        id: "pdf",
        title: "Número de páginas do PDF",
        description:
          dto.pdfValidationMessage ||
          (pdfStatus === "validated"
            ? "O documento submetido atende ao critério de quantidade de páginas exigido."
            : pdfStatus === "rejected"
              ? "O documento submetido não atende ao critério de quantidade de páginas exigido pelo regulamento."
              : "Não foi possível concluir a verificação automática do PDF. Confira o documento manualmente."),
        status: pdfStatus,
        actionLabel: "Ver PDF",
        actionUrl: dto.pdfUrl,
      },
      {
        id: "video",
        title: "Minutagem do vídeo",
        description:
          dto.videoValidationMessage ||
          (videoStatus === "validated"
            ? "O vídeo submetido atende ao critério de duração estabelecido pelo regulamento."
            : videoStatus === "rejected"
              ? "O vídeo submetido não atende ao critério de duração estabelecido pelo regulamento (3 a 5 minutos)."
              : "Não foi possível determinar a duração do vídeo automaticamente. Confira o vídeo manualmente."),
        status: videoStatus,
        actionLabel: "Ver vídeo",
        actionUrl: dto.videoUrl,
      },
    ];
  }

  return {
    id: dto.id,
    name: dto.name || "Projeto sem título",
    level: dto.level,
    status,
    participantName: dto.participantName,
    participantCpf: dto.participantCpf,
    participantEmail: dto.participantEmail,
    institutionName: dto.institutionName,
    pdfUrl: dto.pdfUrl,
    videoUrl: dto.videoUrl,
    diagnosticSteps,
  };
}

export default function DiagnosticPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const projectId = Number(params.id);
  const preferDemo = searchParams.get("demo") === "1";

  const mockMatch = useMemo(
    () => mockDashboardProjects.find((item) => item.id === projectId) ?? null,
    [projectId],
  );

  const [project, setProject] = useState<DashboardProjectItem | null>(
    preferDemo ? mockMatch : null,
  );
  const [isDemoData, setIsDemoData] = useState(preferDemo && mockMatch !== null);
  const [loading, setLoading] = useState(!preferDemo);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Number.isNaN(projectId)) {
      setError("Identificador de projeto inválido.");
      setLoading(false);
      return;
    }

    if (preferDemo && mockMatch) {
      setProject(mockMatch);
      setIsDemoData(true);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadProject() {
      setLoading(true);
      setError(null);

      try {
        const response = await apiFetch(`/api/projects/${projectId}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data: BackendProjectDetailDTO = await response.json();
        if (!cancelled) {
          setProject(mapApiProjectToDiagnostic(data));
          setIsDemoData(false);
        }
      } catch (cause) {
        if (!cancelled) {
          if (mockMatch) {
            setProject(mockMatch);
            setIsDemoData(true);
          } else {
            const detail = cause instanceof Error ? cause.message : "";
            setError(
              detail
                ? `Não foi possível carregar o diagnóstico do projeto (${detail}).`
                : "Não foi possível carregar o diagnóstico do projeto.",
            );
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProject();

    return () => {
      cancelled = true;
    };
  }, [mockMatch, preferDemo, projectId]);

  return (
    <div className={styles.page}>
      <AppHeader variant="admin" activeItem="panel" />

      {loading ? (
        <main className={styles.container}>
          <div className={styles.stateCard} role="status" aria-busy="true">
            Carregando diagnóstico do projeto…
          </div>
        </main>
      ) : error || !project ? (
        <main className={styles.container}>
          <Link href="/dashboard" className={styles.backLink}>
            Voltar para Pré-Avaliação Automática
          </Link>
          <div className={`${styles.stateCard} ${styles.stateCardError}`} role="alert">
            <p style={{ margin: 0 }}>
              {error || "Projeto não encontrado."}
            </p>
          </div>
        </main>
      ) : (
        <main>
          <DiagnosticView project={project} isDemoData={isDemoData} />
        </main>
      )}
    </div>
  );
}
