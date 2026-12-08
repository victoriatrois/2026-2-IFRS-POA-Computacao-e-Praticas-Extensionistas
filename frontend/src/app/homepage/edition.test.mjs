import assert from "node:assert/strict";
import test from "node:test";
import {
  actions,
  formatAutomaticAssignmentMessage,
  getDismissNoticeErrorMessage,
  getHomepageActionDetails,
  getHomepageActions,
  parseEdition,
  phaseMessages,
  sections,
} from "./edition.ts";

const noEdition = {
  phase: "BETWEEN_EVENTS",
  eventStatus: null,
  triageStatus: null,
  eventName: null,
  editionYear: null,
  priorityActions: ["CREATE_NEXT_EVENT"],
  homeSections: ["EVENT_SETUP"],
  importantDates: { evaluationStartAt: null },
  counts: { pendingTriage: 0, unassignedProjects: 0, pendingEvaluations: 0 },
  automaticAssignmentNotice: null,
};

test("accepts an empty edition and a completed previous edition", () => {
  assert.deepEqual(parseEdition(noEdition), noEdition);
  const previous = {
    ...noEdition,
    eventStatus: "CLOSED",
    eventName: "Edição anterior",
    editionYear: 2025,
    priorityActions: ["CREATE_NEXT_EVENT", "EXPORT_RESULTS"],
    homeSections: ["EVENT_SETUP", "RESULTS"],
  };
  assert.deepEqual(parseEdition(previous), previous);
});

test("accepts every backend phase, action and section", () => {
  const current = {
    ...noEdition,
    eventStatus: "OPEN",
    triageStatus: "COMPLETED",
    eventName: "Edição atual",
    editionYear: 2026,
    priorityActions: Object.keys(actions),
    homeSections: Object.keys(sections),
    importantDates: { evaluationStartAt: "2026-09-10T09:30:00-03:00" },
    counts: { pendingTriage: 2, unassignedProjects: 3, pendingEvaluations: 4 },
  };
  for (const phase of Object.keys(phaseMessages)) {
    assert.deepEqual(parseEdition({ ...current, phase }), { ...current, phase });
  }
});

test("rejects malformed or unknown backend values instead of displaying invented data", () => {
  for (const invalid of [
    { ...noEdition, phase: "FUTURE_PHASE" },
    { ...noEdition, priorityActions: ["FUTURE_ACTION"] },
    { ...noEdition, homeSections: ["FUTURE_SECTION"] },
    { ...noEdition, importantDates: { evaluationStartAt: "not a date" } },
    { ...noEdition, counts: { ...noEdition.counts, pendingEvaluations: -1 } },
  ]) {
    assert.throws(() => parseEdition(invalid), /dados inválidos/);
  }
});

test("provides the specified cards for each phase without duplicating priority actions", () => {
  const cases = [
    ["BETWEEN_EVENTS", ["CREATE_NEXT_EVENT", "EXPORT_RESULTS", "GENERATE_EVALUATOR_INVITE"]],
    ["SETUP", ["REVIEW_EVALUATION_CRITERIA", "CONFIRM_EVALUATION_CRITERIA", "GENERATE_EVALUATOR_INVITE"]],
    ["TRIAGE", ["REVIEW_TRIAGE", "ASSIGN_EVALUATORS_TO_PROJECT", "GENERATE_EVALUATOR_INVITE"]],
    ["EVALUATION", ["REVIEW_TRIAGE", "ASSIGN_EVALUATORS_TO_PROJECT", "GENERATE_EVALUATOR_INVITE"]],
    ["EVALUATION_COMPLETE", ["EXPORT_RESULTS", "SEND_FEEDBACK_TO_PARTICIPANTS", "GENERATE_EVALUATOR_INVITE"]],
  ];
  for (const [phase, expected] of cases) {
    const edition = { ...noEdition, phase, eventName: "Evento", counts: { ...noEdition.counts, pendingTriage: 1 }, priorityActions: [expected[0]] };
    assert.deepEqual(getHomepageActions(edition), expected);
  }
  assert.deepEqual(getHomepageActions(noEdition), [
    "CREATE_NEXT_EVENT", "GENERATE_EVALUATOR_INVITE",
  ]);
  assert.ok(!getHomepageActions({ ...noEdition, priorityActions: ["REVIEW_EVALUATION_CRITERIA"] })
    .includes("REVIEW_EVALUATION_CRITERIA"));
  const failedSetup = getHomepageActions({ ...noEdition, phase: "SETUP", triageStatus: "FAILED", priorityActions: [] });
  assert.deepEqual(failedSetup, [
    "CREATE_NEXT_EVENT", "REVIEW_EVALUATION_CRITERIA", "CONFIRM_EVALUATION_CRITERIA", "GENERATE_EVALUATOR_INVITE",
  ]);
  assert.ok(!getHomepageActions({ ...noEdition, phase: "TRIAGE", triageStatus: "FAILED", priorityActions: [] })
    .includes("CREATE_NEXT_EVENT"));
  for (const phase of ["TRIAGE", "EVALUATION"]) {
    const edition = { ...noEdition, phase, priorityActions: ["REVIEW_TRIAGE"] };
    assert.ok(!getHomepageActions(edition).includes("REVIEW_TRIAGE"));
  }
});

test("turns the failed-triage action into a retry of the existing event", () => {
  const failedEdition = {
    ...noEdition,
    phase: "SETUP",
    triageStatus: "FAILED",
    eventName: "Etapa Regional 2026",
    importantDates: { evaluationStartAt: "2026-09-10T00:00:00-03:00" },
  };
  const action = getHomepageActionDetails("CREATE_NEXT_EVENT", failedEdition);

  assert.equal(action.title, "Retomar triagem");
  assert.equal(action.cta, "Reenviar trabalhos");
  assert.equal(action.href, "/importacao?retryTriage=true&eventName=Etapa+Regional+2026&evaluationStartAt=2026-09-10");
  assert.equal(getHomepageActionDetails("CREATE_NEXT_EVENT", noEdition), actions.CREATE_NEXT_EVENT);
});

test("accepts valid automaticAssignmentNotice and rejects malformed notices", () => {
  const withNotice = {
    ...noEdition,
    phase: "EVALUATION",
    eventStatus: "OPEN",
    triageStatus: "COMPLETED",
    eventName: "MNR 2026",
    editionYear: 2026,
    automaticAssignmentNotice: {
      eventId: 42,
      type: "PROJECTS_AUTO_ASSIGNED",
      projectCount: 3,
    },
  };
  assert.deepEqual(parseEdition(withNotice), withNotice);

  const missingField = { ...noEdition };
  delete missingField.automaticAssignmentNotice;

  for (const invalid of [
    missingField,
    { ...noEdition, automaticAssignmentNotice: "PROJECTS_AUTO_ASSIGNED" },
    { ...noEdition, automaticAssignmentNotice: { eventId: 0, type: "PROJECTS_AUTO_ASSIGNED", projectCount: 3 } },
    { ...noEdition, automaticAssignmentNotice: { eventId: 42, type: "UNKNOWN_NOTICE", projectCount: 3 } },
    { ...noEdition, automaticAssignmentNotice: { eventId: 42, type: "PROJECTS_AUTO_ASSIGNED", projectCount: 0 } },
    { ...noEdition, automaticAssignmentNotice: { eventId: 42, type: "PROJECTS_AUTO_ASSIGNED", projectCount: -2 } },
  ]) {
    assert.throws(() => parseEdition(invalid), /dados inválidos/);
  }
});

test("formats singular and plural messages for automaticAssignmentNotice", () => {
  assert.match(
    formatAutomaticAssignmentMessage({ eventId: 1, type: "PROJECTS_AUTO_ASSIGNED", projectCount: 1 }),
    /^1 trabalho sem avaliador foi distribuído automaticamente/,
  );
  assert.match(
    formatAutomaticAssignmentMessage({ eventId: 1, type: "PROJECTS_AUTO_ASSIGNED", projectCount: 4 }),
    /^4 trabalhos sem avaliador foram distribuídos automaticamente/,
  );
});

test("returns explicit error messages for 403, 404, and other failures when dismissing notice", () => {
  assert.match(getDismissNoticeErrorMessage(403), /Apenas administradoras/i);
  assert.match(getDismissNoticeErrorMessage(404), /não foi encontrado.*HTTP 404/i);
  assert.match(getDismissNoticeErrorMessage(500), /HTTP 500/);
});

test("connects REVIEW_TRIAGE action to /dashboard in TRIAGE and EVALUATION phases", () => {
  for (const phase of ["TRIAGE", "EVALUATION"]) {
    const edition = {
      ...noEdition,
      phase,
      eventName: "Etapa Regional 2026",
      counts: { ...noEdition.counts, pendingTriage: 2 },
    };
    assert.ok(getHomepageActions(edition).includes("REVIEW_TRIAGE"));
    const details = getHomepageActionDetails("REVIEW_TRIAGE", edition);
    assert.equal(details.cta, "Revisar trabalhos");
    assert.equal(details.href, "/dashboard");
  }
});
