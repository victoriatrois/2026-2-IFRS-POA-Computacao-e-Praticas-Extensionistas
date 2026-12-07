"use client";

import type {
  AssignedProjectItem,
  EvaluationFormDraft,
  EventSummary,
} from "@/services/evaluationMappers";
import { computeScoreAverage } from "@/services/evaluationMappers";
import styles from "@/app/avaliacao/page.module.css";

export type ProjectFilter = "todos" | "pendentes" | "concluidos";

interface AssignedProjectsSidebarProps {
  events: EventSummary[];
  selectedEventId: number | null;
  onSelectEvent: (eventId: number) => void;
  projects: AssignedProjectItem[];
  totalProjects: number;
  submittedCount: number;
  drafts: Record<number, EvaluationFormDraft>;
  selectedAssignmentId: number | null;
  onSelectAssignment: (assignmentId: number) => void;
  search: string;
  onSearchChange: (value: string) => void;
  filter: ProjectFilter;
  onFilterChange: (value: ProjectFilter) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export default function AssignedProjectsSidebar({
  events,
  selectedEventId,
  onSelectEvent,
  projects,
  totalProjects,
  submittedCount,
  drafts,
  selectedAssignmentId,
  onSelectAssignment,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  loading,
  error,
  onRetry,
}: AssignedProjectsSidebarProps) {
  return (
    <aside className={styles.sidebar} aria-label="Projetos atribuídos para avaliar">
      <div className={styles.sidebarControls}>
        {events.length > 1 && (
          <div className={styles.eventSelector}>
            <label htmlFor="evaluation-event-select">Evento</label>
            <select
              id="evaluation-event-select"
              value={selectedEventId ?? ""}
              onChange={(event) => onSelectEvent(Number(event.target.value))}
            >
              {events.map((eventItem) => (
                <option key={eventItem.id} value={eventItem.id}>
                  {eventItem.name}
                  {eventItem.status === "OPEN" ? " (Aberto)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        <label className={styles.searchBox}>
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Título, nível ou instituição..."
            aria-label="Buscar projetos atribuídos"
          />
        </label>

        <div className={styles.filters} role="group" aria-label="Filtrar projetos">
          {(["todos", "pendentes", "concluidos"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={filter === value ? styles.filterActive : ""}
              aria-pressed={filter === value}
              onClick={() => onFilterChange(value)}
            >
              {value === "concluidos"
                ? "Concluídos"
                : value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>

        <p className={styles.progressCount}>
          {loading
            ? "Carregando atribuições…"
            : `${submittedCount}/${totalProjects} avaliados`}
        </p>
      </div>

      <div className={styles.projectList}>
        {loading ? (
          <p className={styles.emptyList} role="status" aria-busy="true">
            Carregando projetos atribuídos…
          </p>
        ) : error ? (
          <div className={styles.sidebarError} role="alert">
            <p>{error}</p>
            <button type="button" className={styles.retryButton} onClick={onRetry}>
              Tentar novamente
            </button>
          </div>
        ) : projects.length === 0 ? (
          <p className={styles.emptyList}>
            {totalProjects === 0
              ? "Nenhum projeto foi atribuído a você neste evento."
              : "Nenhum projeto corresponde à busca ou ao filtro."}
          </p>
        ) : (
          projects.map((item) => {
            const draft = drafts[item.assignmentId];
            const effectiveStatus = draft?.status ?? item.status;
            const isComplete = effectiveStatus === "SUBMITTED";
            const isInProgress = effectiveStatus === "IN_PROGRESS";
            const average = draft ? computeScoreAverage(draft.scores) : "—";
            const metaLine = [item.project.participantName, item.project.institutionName]
              .filter(Boolean)
              .join(" · ");

            return (
              <button
                key={item.assignmentId}
                type="button"
                className={`${styles.projectItem} ${
                  selectedAssignmentId === item.assignmentId ? styles.selectedProject : ""
                }`}
                onClick={() => onSelectAssignment(item.assignmentId)}
              >
                <span className={styles.projectItemTop}>
                  <span>
                    {item.project.level || `Projeto #${item.project.id}`}{" "}
                    {isComplete && <span className={styles.check}>✓</span>}
                    {isInProgress && (
                      <span className={styles.inProgressTag}>Em andamento</span>
                    )}
                  </span>
                  <span className={styles.projectAverage}>
                    {average !== "—" ? average : "›"}
                  </span>
                </span>
                <strong>{item.project.name}</strong>
                <small>{metaLine || "Sem detalhes adicionais"}</small>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
