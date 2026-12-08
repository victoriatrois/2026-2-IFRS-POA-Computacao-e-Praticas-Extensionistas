"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { useAuth } from "@/components/AuthProvider";
import AssignedProjectsSidebar, {
  type ProjectFilter,
} from "@/components/avaliacao/AssignedProjectsSidebar";
import EvaluationFormView from "@/components/avaliacao/EvaluationFormView";
import SubmitEvaluationDialog from "@/components/avaliacao/SubmitEvaluationDialog";
import {
  EvaluationApiError,
  createEmptyDraft,
  fetchAssignedProjects,
  fetchEvaluationByAssignment,
  fetchEventCriteria,
  fetchEvents,
  mapEvaluationDetailToDraft,
  mergeCriteriaWithRubrics,
  parseProjectIdParam,
  resolveInitialAssignmentId,
  saveEvaluationDraft,
  selectDefaultEvent,
  submitCompleteEvaluation,
  validateDraftForSubmission,
  type AssignedProjectItem,
  type EvaluationFormDraft,
  type EventSummary,
  type MergedEvaluationCriterion,
} from "@/services/evaluationService";
import { evaluationCriteria } from "./mockData";
import styles from "./page.module.css";

interface NoticeState {
  type: "success" | "warning" | "error";
  text: string;
}

function AvaliacaoWorkspace() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const requestedProjectId = useMemo(
    () => parseProjectIdParam(searchParams.get("projectId")),
    [searchParams],
  );
  const requestedProjectIdRef = useRef<number | null>(requestedProjectId);
  const lastAppliedProjectIdRef = useRef<number | null>(null);
  requestedProjectIdRef.current = requestedProjectId;

  const [events, setEvents] = useState<EventSummary[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [assignments, setAssignments] = useState<AssignedProjectItem[]>([]);
  const [totalAssignedProjects, setTotalAssignedProjects] = useState(0);
  const [criteria, setCriteria] = useState<MergedEvaluationCriterion[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);

  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);

  const [drafts, setDrafts] = useState<Record<number, EvaluationFormDraft>>({});
  const [loadedAssignmentIds, setLoadedAssignmentIds] = useState<Set<number>>(new Set());
  const [loadingEvaluation, setLoadingEvaluation] = useState(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [evaluationReloadCounter, setEvaluationReloadCounter] = useState(0);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>("todos");
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Load available events on mount / retry
  useEffect(() => {
    const controller = new AbortController();

    async function loadEvents() {
      setLoadingEvents(true);
      setListError(null);
      try {
        const fetchedEvents = await fetchEvents(controller.signal);
        if (controller.signal.aborted) return;
        setEvents(fetchedEvents);
        setSelectedEventId((current) => {
          if (current !== null && fetchedEvents.some((item) => item.id === current)) {
            return current;
          }
          return selectDefaultEvent(fetchedEvents)?.id ?? null;
        });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setListError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar os eventos disponíveis.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingEvents(false);
        }
      }
    }

    void loadEvents();
    return () => controller.abort();
  }, [reloadCounter]);

  // 2. Load assigned projects & event criteria whenever selectedEventId changes
  useEffect(() => {
    if (selectedEventId === null) {
      setAssignments([]);
      setTotalAssignedProjects(0);
      setCriteria([]);
      setSelectedAssignmentId(null);
      setDrafts({});
      setLoadedAssignmentIds(new Set());
      return;
    }

    const eventId = selectedEventId;
    const controller = new AbortController();

    async function loadEventData() {
      setLoadingProjects(true);
      setListError(null);
      setNotice(null);
      setDrafts({});
      setLoadedAssignmentIds(new Set());

      try {
        const [projectList, backendCriteria] = await Promise.all([
          fetchAssignedProjects(eventId, controller.signal),
          fetchEventCriteria(eventId, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        const mergedCriteria = mergeCriteriaWithRubrics(backendCriteria, evaluationCriteria);
        setCriteria(mergedCriteria);
        setAssignments(projectList.content);
        setTotalAssignedProjects(
          Math.max(
            projectList.content.length,
            projectList.totals?.total ?? 0,
            projectList.totalElements ?? 0,
          ),
        );
        const desiredProjectId = requestedProjectIdRef.current;
        setSelectedAssignmentId((current) => {
          const nextId = resolveInitialAssignmentId(
            projectList.content,
            current,
            desiredProjectId,
          );
          if (
            desiredProjectId !== null &&
            projectList.content.some((item) => item.project.id === desiredProjectId)
          ) {
            lastAppliedProjectIdRef.current = desiredProjectId;
          }
          return nextId;
        });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setListError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar os projetos atribuídos.",
        );
        setAssignments([]);
        setTotalAssignedProjects(0);
        setCriteria([]);
        setSelectedAssignmentId(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingProjects(false);
        }
      }
    }

    void loadEventData();
    return () => controller.abort();
  }, [selectedEventId, reloadCounter]);

  useEffect(() => {
    if (requestedProjectId === null || requestedProjectId === lastAppliedProjectIdRef.current) {
      return;
    }
    const matched = assignments.find((item) => item.project.id === requestedProjectId);
    if (matched) {
      setSelectedAssignmentId(matched.assignmentId);
      lastAppliedProjectIdRef.current = requestedProjectId;
    }
  }, [assignments, requestedProjectId]);

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.assignmentId === selectedAssignmentId) ?? null,
    [assignments, selectedAssignmentId],
  );

  // 3. Load existing evaluation for the selected assignment when not yet cached
  useEffect(() => {
    if (selectedAssignmentId === null || criteria.length === 0) return;
    if (loadedAssignmentIds.has(selectedAssignmentId)) {
      setEvaluationError(null);
      return;
    }

    const assignmentId = selectedAssignmentId;
    const initialStatus = selectedAssignment?.status ?? "PENDING";
    const controller = new AbortController();

    async function loadEvaluation() {
      setLoadingEvaluation(true);
      setEvaluationError(null);
      try {
        const detail = await fetchEvaluationByAssignment(assignmentId, controller.signal);
        if (controller.signal.aborted) return;

        const nextDraft = detail
          ? mapEvaluationDetailToDraft(detail, criteria)
          : createEmptyDraft(initialStatus);

        setDrafts((current) => ({ ...current, [assignmentId]: nextDraft }));
        setLoadedAssignmentIds((current) => new Set(current).add(assignmentId));
      } catch (cause) {
        if (controller.signal.aborted) return;
        setEvaluationError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar a avaliação deste projeto.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingEvaluation(false);
        }
      }
    }

    void loadEvaluation();
    return () => controller.abort();
  }, [
    criteria,
    evaluationReloadCounter,
    loadedAssignmentIds,
    selectedAssignment?.status,
    selectedAssignmentId,
  ]);

  const currentDraft = useMemo(() => {
    if (selectedAssignmentId === null) return createEmptyDraft();
    return drafts[selectedAssignmentId] ?? createEmptyDraft(selectedAssignment?.status ?? "PENDING");
  }, [drafts, selectedAssignment?.status, selectedAssignmentId]);

  const selectedEvent = useMemo(
    () => events.find((item) => item.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );

  const submittedCount = useMemo(
    () =>
      assignments.filter((item) => {
        const effectiveStatus = drafts[item.assignmentId]?.status ?? item.status;
        return effectiveStatus === "SUBMITTED";
      }).length,
    [assignments, drafts],
  );

  const filteredProjects = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return assignments.filter((item) => {
      const effectiveStatus = drafts[item.assignmentId]?.status ?? item.status;
      const isComplete = effectiveStatus === "SUBMITTED";
      if (filter === "pendentes" && isComplete) return false;
      if (filter === "concluidos" && !isComplete) return false;

      if (!term) return true;
      const haystack = [
        item.project.name,
        item.project.level,
        item.project.participantName,
        item.project.institutionName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return haystack.includes(term);
    });
  }, [assignments, drafts, filter, search]);

  const updateCurrentDraft = useCallback(
    (updater: (draft: EvaluationFormDraft) => EvaluationFormDraft) => {
      if (selectedAssignmentId === null) return;
      setDrafts((current) => {
        const base =
          current[selectedAssignmentId] ??
          createEmptyDraft(selectedAssignment?.status ?? "PENDING");
        return {
          ...current,
          [selectedAssignmentId]: updater(base),
        };
      });
      setNotice(null);
    },
    [selectedAssignment?.status, selectedAssignmentId],
  );

  const refreshSelectedEvaluationFromServer = useCallback(
    async (assignmentId: number) => {
      try {
        const detail = await fetchEvaluationByAssignment(assignmentId);
        if (detail) {
          const synced = mapEvaluationDetailToDraft(detail, criteria);
          setDrafts((current) => ({ ...current, [assignmentId]: synced }));
          setAssignments((current) =>
            current.map((item) =>
              item.assignmentId === assignmentId
                ? { ...item, status: synced.status }
                : item,
            ),
          );
        }
      } catch {
        // Keep the error message already displayed to the user
      }
    },
    [criteria],
  );

  async function handleSaveDraft() {
    if (!selectedAssignment) return;
    setIsSavingDraft(true);
    setNotice(null);

    try {
      const evaluationId = await saveEvaluationDraft(
        selectedAssignment.assignmentId,
        currentDraft,
        criteria,
      );

      setDrafts((current) => ({
        ...current,
        [selectedAssignment.assignmentId]: {
          ...currentDraft,
          evaluationId,
          status: "IN_PROGRESS",
        },
      }));
      setAssignments((current) =>
        current.map((item) =>
          item.assignmentId === selectedAssignment.assignmentId
            ? { ...item, status: "IN_PROGRESS" }
            : item,
        ),
      );
      setNotice({ type: "success", text: "✓ Rascunho salvo com sucesso." });
    } catch (cause) {
      if (cause instanceof EvaluationApiError && cause.status === 409) {
        await refreshSelectedEvaluationFromServer(selectedAssignment.assignmentId);
      }
      setNotice({
        type: "error",
        text:
          cause instanceof Error
            ? cause.message
            : "Não foi possível salvar o rascunho da avaliação.",
      });
    } finally {
      setIsSavingDraft(false);
    }
  }

  function handleInitiateSubmit() {
    if (!selectedAssignment) return;
    const validationError = validateDraftForSubmission(currentDraft, criteria);
    if (validationError) {
      setNotice({ type: "warning", text: validationError });
      return;
    }
    setNotice(null);
    setIsDialogOpen(true);
  }

  function handleReturnToFeedback() {
    setIsDialogOpen(false);
    setTimeout(() => {
      const element = document.getElementById("participant-feedback");
      element?.focus();
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }

  async function handleConfirmSubmit() {
    if (!selectedAssignment) return;
    setIsSubmitting(true);
    setNotice(null);

    try {
      const evaluationId = await submitCompleteEvaluation(
        selectedAssignment.assignmentId,
        currentDraft,
        criteria,
      );

      setDrafts((current) => ({
        ...current,
        [selectedAssignment.assignmentId]: {
          ...currentDraft,
          evaluationId,
          status: "SUBMITTED",
        },
      }));
      setAssignments((current) =>
        current.map((item) =>
          item.assignmentId === selectedAssignment.assignmentId
            ? { ...item, status: "SUBMITTED" }
            : item,
        ),
      );
      setIsDialogOpen(false);
      setNotice({ type: "success", text: "✓ Avaliação enviada e finalizada com sucesso!" });
    } catch (cause) {
      setIsDialogOpen(false);
      if (cause instanceof EvaluationApiError && cause.status === 409) {
        await refreshSelectedEvaluationFromServer(selectedAssignment.assignmentId);
      }
      setNotice({
        type: "error",
        text:
          cause instanceof Error
            ? cause.message
            : "Não foi possível enviar a avaliação. Tente novamente.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const headerVariant = user?.role === "EVALUATOR" ? "evaluator" : "admin";
  const hasComment = currentDraft.participantFeedback.trim().length > 0;
  const isSidebarLoading = loadingEvents || loadingProjects;

  return (
    <>
      <AppHeader
        variant={headerVariant}
        activeItem={headerVariant === "admin" ? "evaluate" : undefined}
      />

      <main className={styles.page}>
        <div className={styles.workspace}>
          <AssignedProjectsSidebar
            events={events}
            selectedEventId={selectedEventId}
            onSelectEvent={(eventId) => {
              setSelectedEventId(eventId);
              setSelectedAssignmentId(null);
              setNotice(null);
            }}
            projects={filteredProjects}
            totalProjects={Math.max(assignments.length, totalAssignedProjects)}
            submittedCount={submittedCount}
            drafts={drafts}
            selectedAssignmentId={selectedAssignmentId}
            onSelectAssignment={(assignmentId) => {
              setSelectedAssignmentId(assignmentId);
              setNotice(null);
            }}
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            loading={isSidebarLoading}
            error={listError}
            onRetry={() => setReloadCounter((count) => count + 1)}
          />

          <section className={styles.content}>
            {isSidebarLoading ? (
              <div className={styles.noSelection} role="status" aria-busy="true">
                Carregando projetos atribuídos para avaliação…
              </div>
            ) : listError ? (
              <div className={styles.formColumn}>
                <div className={`${styles.stateCard} ${styles.stateCardError}`} role="alert">
                  <p>{listError}</p>
                  <button
                    type="button"
                    className={styles.retryButton}
                    onClick={() => setReloadCounter((count) => count + 1)}
                  >
                    Tentar novamente
                  </button>
                </div>
              </div>
            ) : events.length === 0 ? (
              <div className={styles.noSelection}>
                Nenhum evento está cadastrado no momento.
              </div>
            ) : selectedAssignment ? (
              <EvaluationFormView
                assignment={selectedAssignment}
                eventName={selectedEvent?.name ?? null}
                criteria={criteria}
                draft={currentDraft}
                loadingEvaluation={loadingEvaluation}
                evaluationError={evaluationError}
                onRetryLoadEvaluation={() => {
                  setLoadedAssignmentIds((current) => {
                    const next = new Set(current);
                    next.delete(selectedAssignment.assignmentId);
                    return next;
                  });
                  setEvaluationReloadCounter((count) => count + 1);
                }}
                onChangeMaterial={(key, value) =>
                  updateCurrentDraft((draft) => ({ ...draft, [key]: value }))
                }
                onSelectScore={(criterionKey, score) =>
                  updateCurrentDraft((draft) => ({
                    ...draft,
                    scores: { ...draft.scores, [criterionKey]: score },
                  }))
                }
                onChangeHonorableMention={(value) =>
                  updateCurrentDraft((draft) => ({ ...draft, honorableMention: value }))
                }
                onChangeOrganizationNotes={(value) =>
                  updateCurrentDraft((draft) => ({ ...draft, organizationNotes: value }))
                }
                onChangeParticipantFeedback={(value) =>
                  updateCurrentDraft((draft) => ({ ...draft, participantFeedback: value }))
                }
                onSaveDraft={() => void handleSaveDraft()}
                onInitiateSubmit={handleInitiateSubmit}
                isSavingDraft={isSavingDraft}
                isSubmitting={isSubmitting}
                notice={notice}
              />
            ) : (
              <div className={styles.noSelection}>
                {assignments.length === 0
                  ? "Você ainda não possui projetos atribuídos neste evento."
                  : "Selecione um projeto na lista para iniciar a avaliação."}
              </div>
            )}
          </section>
        </div>
      </main>

      <SubmitEvaluationDialog
        isOpen={isDialogOpen}
        hasComment={hasComment}
        isSubmitting={isSubmitting}
        onClose={() => setIsDialogOpen(false)}
        onReturnToFeedback={handleReturnToFeedback}
        onConfirm={() => void handleConfirmSubmit()}
      />
    </>
  );
}

export default function AvaliacaoPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.noSelection} role="status" aria-busy="true">
            Carregando tela de avaliação…
          </div>
        </main>
      }
    >
      <AvaliacaoWorkspace />
    </Suspense>
  );
}
