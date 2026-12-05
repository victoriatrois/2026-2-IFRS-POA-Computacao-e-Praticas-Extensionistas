"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import DashboardMetrics from "@/components/dashboard/DashboardMetrics";
import DashboardFilters, { type FilterStatus } from "@/components/dashboard/DashboardFilters";
import ProjectTable from "@/components/dashboard/ProjectTable";
import type { DashboardProjectItem } from "@/components/dashboard/ProjectRow";
import { apiFetch } from "@/lib/auth";
import { mockDashboardProjects } from "./mockData";
import { mapProjectValidationStatus, type ProjectValidationStatus } from "./projectStatus";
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
  pdfValid?: boolean | null;
  videoValid?: boolean | null;
  pdfValidationStatus?: ProjectValidationStatus | null;
  videoValidationStatus?: ProjectValidationStatus | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [apiProjects, setApiProjects] = useState<DashboardProjectItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [useDemoData, setUseDemoData] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const loadProjectsFromApi = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/api/projects/dashboard");
      if (!response.ok) {
        throw new Error(`Status ${response.status}`);
      }
      const data: BackendProjectResponse[] = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const mapped: DashboardProjectItem[] = data.map((item) => {
          const status = mapProjectValidationStatus(item);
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
        setApiProjects(mapped);
      }
    } catch {
      // Falha silenciosa: usa os dados mockados como fallback confiável
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjectsFromApi();
  }, [loadProjectsFromApi]);

  const activeProjects = useMemo(() => {
    if (useDemoData || apiProjects.length === 0) {
      return mockDashboardProjects;
    }
    return apiProjects;
  }, [useDemoData, apiProjects]);

  const counts = useMemo(() => {
    const total = activeProjects.length;
    const validated = activeProjects.filter((p) => p.status === "validated").length;
    const pending = activeProjects.filter((p) => p.status === "pending").length;
    const rejected = activeProjects.filter((p) => p.status === "rejected").length;
    return { total, validated, pending, rejected };
  }, [activeProjects]);

  const filteredProjects = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return activeProjects.filter((project) => {
      const matchesFilter = filter === "all" || project.status === filter;
      const searchable = `${project.name} ${project.subtitle || ""} ${project.level || ""} ${project.participantName || ""} ${project.participantCpf || ""}`.toLowerCase();
      const matchesSearch = !term || searchable.includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [activeProjects, filter, searchTerm]);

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
                className={styles.toggleDemoButton}
                onClick={() => setUseDemoData((prev) => !prev)}
              >
                {useDemoData ? "Visualizar dados da API" : "Visualizar dados do Penpot (Demo)"}
              </button>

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
          onViewDiagnostic={(projectId) => {
            const isDemoActive = useDemoData || apiProjects.length === 0;
            const query = isDemoActive ? "?demo=1" : "";
            router.push(`/dashboard/diagnostico/${projectId}${query}`);
          }}
        />
      </main>
    </div>
  );
}
