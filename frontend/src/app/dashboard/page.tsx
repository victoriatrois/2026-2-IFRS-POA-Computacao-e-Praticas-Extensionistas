"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import DashboardMetrics from "@/components/dashboard/DashboardMetrics";
import DashboardFilters, { type FilterStatus } from "@/components/dashboard/DashboardFilters";
import ProjectTable from "@/components/dashboard/ProjectTable";
import { normalizeValidationStatus, type DashboardProjectItem } from "@/components/dashboard/ProjectRow";
import { apiFetch } from "@/lib/auth";
import {
  buildDiagnosticPath,
  formatDashboardLoadError,
  getDashboardEmptyMessage,
} from "./dashboardData";
import { mapProjectValidationStatus, type ApiValidationStatus } from "./projectStatus";
import styles from "@/components/dashboard/DashboardRefined.module.css";

interface BackendProjectResponse {
  id: number;
  name?: string | null;
  level?: string | null;
  participantName?: string | null;
  participantCpf?: string | null;
  institutionName?: string | null;
  markedForReview?: boolean;
  validated?: boolean;
  validationStatus?: string | null;
  pdfValid?: boolean | null;
  videoValid?: boolean | null;
  pdfValidationStatus?: ApiValidationStatus | null;
  videoValidationStatus?: ApiValidationStatus | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<DashboardProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const loadProjectsFromApi = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch("/api/projects/dashboard");
      if (!response.ok) {
        setError(formatDashboardLoadError(response.status));
        return;
      }
      const data: unknown = await response.json();
      if (!Array.isArray(data)) {
        setError("O servidor retornou uma resposta inválida para a lista de projetos.");
        return;
      }
      const mapped: DashboardProjectItem[] = (data as BackendProjectResponse[]).map((item) => {
        const status = item.validationStatus?.trim()
          ? normalizeValidationStatus(item.validationStatus)
          : mapProjectValidationStatus(item);
        return {
          id: item.id,
          name: item.name || "Projeto sem título",
          level: item.level || "N1",
          subtitle: item.institutionName || null,
          status,
          participantName: item.participantName,
          participantCpf: item.participantCpf,
          institutionName: item.institutionName,
        };
      });
      setProjects(mapped);
    } catch {
      setError(formatDashboardLoadError());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjectsFromApi();
  }, [loadProjectsFromApi]);

  const counts = useMemo(() => {
    const total = projects.length;
    const validated = projects.filter((p) => p.status === "validated").length;
    const pending = projects.filter((p) => p.status === "pending").length;
    const rejected = projects.filter((p) => p.status === "rejected").length;
    return { total, validated, pending, rejected };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesFilter = filter === "all" || project.status === filter;
      const searchable = `${project.name} ${project.subtitle || ""} ${project.level || ""} ${project.participantName || ""} ${project.participantCpf || ""}`.toLowerCase();
      const matchesSearch = !term || searchable.includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [projects, filter, searchTerm]);

  return (
    <div className={styles.dashboardPage}>
      <AppHeader variant="admin" activeItem="panel" userName="Ana Costa" />

      <main className={styles.dashboardContainer}>
        <header className={styles.dashboardHeader}>
          <div className={styles.dashboardHeaderTop}>
            <div>
              <h1 className={styles.dashboardTitle}>Pré-Avaliação Automática</h1>
              <p className={styles.dashboardSubtitle}>
                Resultado parcial dos projetos aprovados, pendentes e reprovados pelo sistema.
              </p>
            </div>

            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.refreshButton}
                onClick={() => void loadProjectsFromApi()}
                disabled={loading}
              >
                {loading ? "Atualizando…" : "Atualizar"}
              </button>
            </div>
          </div>
        </header>

        {error && (
          <div role="alert" className={styles.errorBanner}>
            <p className={styles.errorBannerText}>{error}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => void loadProjectsFromApi()}
              disabled={loading}
            >
              {loading ? "Tentando…" : "Tentar novamente"}
            </button>
          </div>
        )}

        <DashboardMetrics
          totalProcessed={counts.total}
          totalValidated={counts.validated}
          totalPending={counts.pending}
          totalRejected={counts.rejected}
        />

        <DashboardFilters
          currentFilter={filter}
          onFilterChange={setFilter}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          counts={counts}
        />

        <ProjectTable
          projects={filteredProjects}
          emptyMessage={getDashboardEmptyMessage({
            loading,
            error,
            totalProjects: projects.length,
          })}
          onViewDiagnostic={(projectId) => {
            router.push(buildDiagnosticPath(projectId));
          }}
        />
      </main>
    </div>
  );
}