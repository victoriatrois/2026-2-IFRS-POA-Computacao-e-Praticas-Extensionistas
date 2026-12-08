export type EditionPhase = "BETWEEN_EVENTS" | "SETUP" | "TRIAGE" | "EVALUATION" | "EVALUATION_COMPLETE";
export type EditionHomepageIcon = "clipboard" | "download" | "people";

export interface EditionHomepageAction {
  title: string;
  description: string;
  cta: string;
  icon: EditionHomepageIcon;
  href?: string;
}

export const actions = {
  CREATE_NEXT_EVENT: {
    title: "Criar próximo evento",
    description: "Importe trabalhos e inicie a próxima edição.",
    cta: "Criar evento",
    icon: "clipboard",
    href: "/importacao",
  },
  EXPORT_RESULTS: {
    title: "Exportar resultados",
    description: "Gere um arquivo com os resultados dos trabalhos.",
    cta: "Acessar exportação",
    icon: "download",
  },
  REVIEW_EVALUATION_CRITERIA: {
    title: "Revisar quesitos avaliativos",
    description: "Revise os critérios de avaliação da edição.",
    cta: "Revisar quesitos",
    icon: "clipboard",
  },
  GENERATE_EVALUATOR_INVITE: {
    title: "Gerar link de cadastro de avaliador",
    description: "Crie um convite para novos avaliadores se cadastrarem.",
    cta: "Gerar link",
    icon: "people",
  },
  CONFIRM_EVALUATION_CRITERIA: {
    title: "Confirmar quesitos avaliativos",
    description: "Confira os critérios de avaliação desta edição.",
    cta: "Confirmar quesitos",
    icon: "clipboard",
  },
  REVIEW_TRIAGE: {
    title: "Revisar triagem",
    description: "Revise os trabalhos sinalizados na triagem.",
    cta: "Revisar trabalhos",
    icon: "clipboard",
    href: "/dashboard",
  },
  ASSIGN_EVALUATORS_TO_PROJECT: {
    title: "Distribuir trabalhos",
    description: "Atribua avaliadores aos trabalhos ainda não distribuídos.",
    cta: "Distribuir trabalhos",
    icon: "people",
  },
  SEND_FEEDBACK_TO_PARTICIPANTS: {
    title: "Enviar feedback aos participantes",
    description: "Compartilhe os resultados das avaliações com os participantes.",
    cta: "Enviar feedback",
    icon: "people",
  },
} satisfies Record<string, EditionHomepageAction>;

export const sections = {
  EVENT_SETUP: "Preparação do evento",
  TRIAGE: "Triagem",
  EVALUATOR_ASSIGNMENTS: "Distribuição de avaliadores",
  EVALUATIONS: "Avaliações",
  RESULTS: "Resultados",
} as const;

export const phaseMessages: Record<EditionPhase, { title: string; instruction: string }> = {
  BETWEEN_EVENTS: {
    title: "Entre edições",
    instruction: "Prepare a próxima edição e consulte os resultados disponíveis.",
  },
  SETUP: {
    title: "Preparação da edição",
    instruction: "Prepare os critérios e avaliadores para esta edição.",
  },
  TRIAGE: {
    title: "Triagem dos trabalhos",
    instruction: "Acompanhe a triagem e a distribuição dos trabalhos.",
  },
  EVALUATION: {
    title: "Avaliações em andamento",
    instruction: "Acompanhe as avaliações e os trabalhos que precisam de atenção.",
  },
  EVALUATION_COMPLETE: {
    title: "Avaliações concluídas",
    instruction: "Consolide os resultados e prepare o feedback aos participantes.",
  },
};

const triageLabels = {
  NOT_STARTED: "Não iniciada",
  PROCESSING: "Em andamento",
  COMPLETED: "Concluída",
  FAILED: "Falhou",
} as const;

export interface AutomaticAssignmentNotice {
  eventId: number;
  type: "PROJECTS_AUTO_ASSIGNED";
  projectCount: number;
}

export interface Edition {
  phase: EditionPhase;
  eventStatus: "DRAFT" | "OPEN" | "CLOSED" | null;
  triageStatus: keyof typeof triageLabels | null;
  eventName: string | null;
  editionYear: number | null;
  priorityActions: (keyof typeof actions)[];
  homeSections: (keyof typeof sections)[];
  importantDates: { evaluationStartAt: string | null };
  counts: { pendingTriage: number; unassignedProjects: number; pendingEvaluations: number };
  automaticAssignmentNotice: AutomaticAssignmentNotice | null;
}

type ActionId = keyof typeof actions;

const phaseCards: Record<EditionPhase, ActionId[]> = {
  BETWEEN_EVENTS: ["CREATE_NEXT_EVENT", "EXPORT_RESULTS", "GENERATE_EVALUATOR_INVITE"],
  SETUP: ["REVIEW_EVALUATION_CRITERIA", "CONFIRM_EVALUATION_CRITERIA", "GENERATE_EVALUATOR_INVITE"],
  TRIAGE: ["REVIEW_TRIAGE", "ASSIGN_EVALUATORS_TO_PROJECT", "GENERATE_EVALUATOR_INVITE"],
  EVALUATION: ["REVIEW_TRIAGE", "ASSIGN_EVALUATORS_TO_PROJECT", "GENERATE_EVALUATOR_INVITE"],
  EVALUATION_COMPLETE: ["EXPORT_RESULTS", "SEND_FEEDBACK_TO_PARTICIPANTS", "GENERATE_EVALUATOR_INVITE"],
};

export function getHomepageActions(edition: Edition): ActionId[] {
  const isAvailable = (action: ActionId) =>
    (action !== "EXPORT_RESULTS" || edition.eventName !== null)
    && (action !== "REVIEW_EVALUATION_CRITERIA" || edition.phase !== "BETWEEN_EVENTS")
    && (action !== "REVIEW_TRIAGE" || edition.counts.pendingTriage > 0);
  const cards = phaseCards[edition.phase].filter(isAvailable);
  const result = [...cards, ...edition.priorityActions.filter((action) => isAvailable(action) && !cards.includes(action))];
  if (edition.phase !== "SETUP" || edition.triageStatus !== "FAILED") return result;
  return ["CREATE_NEXT_EVENT", ...result.filter((action) => action !== "CREATE_NEXT_EVENT")];
}

export function getHomepageActionDetails(action: ActionId, edition: Edition): EditionHomepageAction {
  if (action !== "CREATE_NEXT_EVENT" || edition.phase !== "SETUP"
      || edition.triageStatus !== "FAILED" || edition.eventName === null) {
    return actions[action];
  }

  const params = new URLSearchParams({
    retryTriage: "true",
    eventName: edition.eventName,
  });
  const evaluationStartAt = edition.importantDates.evaluationStartAt;
  if (evaluationStartAt !== null) {
    params.set("evaluationStartAt", evaluationStartAt.slice(0, 10));
  }

  return {
    ...actions.CREATE_NEXT_EVENT,
    title: "Retomar triagem",
    description: "Reenvie os trabalhos para repetir a triagem da edição aberta sem criar um novo evento.",
    cta: "Reenviar trabalhos",
    href: `/importacao?${params.toString()}`,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasKey<T extends object>(object: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(object, key);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function parseAutomaticAssignmentNotice(value: unknown): AutomaticAssignmentNotice | null {
  if (value === null) {
    return null;
  }
  if (
    !isRecord(value)
    || !isPositiveInteger(value.eventId)
    || value.type !== "PROJECTS_AUTO_ASSIGNED"
    || !isPositiveInteger(value.projectCount)
  ) {
    throw new Error("O servidor retornou dados inválidos da edição.");
  }
  return {
    eventId: value.eventId,
    type: value.type,
    projectCount: value.projectCount,
  };
}

export function parseEdition(value: unknown): Edition {
  if (!isRecord(value) || !hasKey(phaseMessages, value.phase)
      || !(value.eventStatus === null || value.eventStatus === "DRAFT" || value.eventStatus === "OPEN" || value.eventStatus === "CLOSED")
      || !(value.triageStatus === null || hasKey(triageLabels, value.triageStatus))
      || !(value.eventName === null || typeof value.eventName === "string")
      || !(value.editionYear === null || isCount(value.editionYear))
      || !Array.isArray(value.priorityActions) || !value.priorityActions.every((action) => hasKey(actions, action))
      || !Array.isArray(value.homeSections) || !value.homeSections.every((section) => hasKey(sections, section))
      || !isRecord(value.importantDates)
      || !(value.importantDates.evaluationStartAt === null
        || (typeof value.importantDates.evaluationStartAt === "string"
          && !Number.isNaN(Date.parse(value.importantDates.evaluationStartAt))))
      || !isRecord(value.counts) || !isCount(value.counts.pendingTriage)
      || !isCount(value.counts.unassignedProjects) || !isCount(value.counts.pendingEvaluations)) {
    throw new Error("O servidor retornou dados inválidos da edição.");
  }
  const automaticAssignmentNotice = parseAutomaticAssignmentNotice(value.automaticAssignmentNotice);
  return {
    phase: value.phase,
    eventStatus: value.eventStatus,
    triageStatus: value.triageStatus,
    eventName: value.eventName,
    editionYear: value.editionYear,
    priorityActions: value.priorityActions,
    homeSections: value.homeSections,
    importantDates: { evaluationStartAt: value.importantDates.evaluationStartAt },
    counts: {
      pendingTriage: value.counts.pendingTriage,
      unassignedProjects: value.counts.unassignedProjects,
      pendingEvaluations: value.counts.pendingEvaluations,
    },
    automaticAssignmentNotice,
  };
}

export function formatAutomaticAssignmentMessage(notice: AutomaticAssignmentNotice): string {
  if (notice.projectCount === 1) {
    return "1 trabalho sem avaliador foi distribuído automaticamente entre as administradoras ativas no início das avaliações.";
  }
  return `${notice.projectCount} trabalhos sem avaliador foram distribuídos automaticamente entre as administradoras ativas no início das avaliações.`;
}

export function getDismissNoticeErrorMessage(status: number): string {
  if (status === 403) {
    return "Apenas administradoras podem dispensar este aviso.";
  }
  if (status === 404) {
    return "O evento ou aviso de distribuição automática não foi encontrado (HTTP 404). Atualize a página e tente novamente.";
  }
  return `Não foi possível dispensar o aviso (HTTP ${status}). Tente novamente.`;
}

export function getTriageLabel(status: NonNullable<Edition["triageStatus"]>): string {
  return triageLabels[status];
}
