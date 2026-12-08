import assert from "node:assert/strict";
import test from "node:test";
import {
  computeScoreAverage,
  createEmptyDraft,
  mapEvaluationDetailToDraft,
  mergeCriteriaWithRubrics,
  selectDefaultEvent,
  toSafeExternalUrl,
  validateDraftForSubmission,
} from "./evaluationMappers.ts";

const sampleRubrics = [
  {
    id: "article-clarity",
    question: 1,
    title: "Resumo/Artigo: clareza",
    prompt: "Prompt Q1",
    levels: [
      { value: 1, label: "INSATISFATÓRIO", description: "Desc 1" },
      { value: 2, label: "REGULAR", description: "Desc 2" },
      { value: 3, label: "ADEQUADO", description: "Desc 3" },
      { value: 4, label: "MUITO BOM", description: "Desc 4" },
      { value: 5, label: "EXCELENTE", description: "Desc 5" },
    ],
  },
  {
    id: "objective",
    question: 2,
    title: "Objetivo",
    prompt: "Prompt Q2",
    levels: [
      { value: 1, label: "INSATISFATÓRIO", description: "Desc 1" },
      { value: 2, label: "REGULAR", description: "Desc 2" },
      { value: 3, label: "ADEQUADO", description: "Desc 3" },
      { value: 4, label: "MUITO BOM", description: "Desc 4" },
      { value: 5, label: "EXCELENTE", description: "Desc 5" },
    ],
  },
];

test("selectDefaultEvent prioritizes OPEN event and falls back to most recent", () => {
  assert.equal(selectDefaultEvent([]), null);

  const openPicked = selectDefaultEvent([
    { id: 1, name: "MNR 2025", date: "2025-10-01", status: "CLOSED" },
    { id: 2, name: "MNR 2026", date: "2026-09-15", status: "OPEN" },
    { id: 3, name: "MNR 2027", date: "2027-09-15", status: "DRAFT" },
  ]);
  assert.equal(openPicked?.id, 2);

  const latestClosed = selectDefaultEvent([
    { id: 1, name: "MNR 2024", date: "2024-10-01", status: "CLOSED" },
    { id: 4, name: "MNR 2025", date: "2025-10-01", status: "CLOSED" },
  ]);
  assert.equal(latestClosed?.id, 4);
});

test("mergeCriteriaWithRubrics maps backend IDs by displayOrder and keeps rubric levels", () => {
  const merged = mergeCriteriaWithRubrics(
    [
      { id: 202, eventId: 1, name: "Objetivo oficial", description: null, maxScore: 5, displayOrder: 2 },
      { id: 201, eventId: 1, name: "Clareza oficial", description: "Descrição custom", maxScore: 5, displayOrder: 1 },
      { id: 203, eventId: 1, name: "Critério extra", description: null, maxScore: 5, displayOrder: 3 },
    ],
    sampleRubrics,
  );

  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, "article-clarity");
  assert.equal(merged[0].backendCriterionId, 201);
  assert.equal(merged[0].prompt, "Descrição custom");
  assert.equal(merged[1].id, "objective");
  assert.equal(merged[1].backendCriterionId, 202);
  assert.equal(merged[1].prompt, "Prompt Q2");
  assert.equal(merged[2].id, "criterion-203");
  assert.equal(merged[2].levels.length, 5);
});

test("mapEvaluationDetailToDraft restores saved answers and scores by backend criterion ID", () => {
  const criteria = mergeCriteriaWithRubrics(
    [
      { id: 10, eventId: 1, name: "Q1", maxScore: 5, displayOrder: 1 },
      { id: 11, eventId: 1, name: "Q2", maxScore: 5, displayOrder: 2 },
    ],
    sampleRubrics,
  );

  const draft = mapEvaluationDetailToDraft(
    {
      id: 77,
      assignmentId: 5,
      status: "SUBMITTED",
      articlePresent: true,
      videoPresent: true,
      honorableMention: true,
      organizationNotes: "Sigiloso",
      participantFeedback: "Ótimo projeto!",
      scores: [
        { criterionId: 10, value: 5 },
        { criterionId: 11, value: 4 },
        { criterionId: 999, value: 3 },
      ],
    },
    criteria,
  );

  assert.equal(draft.evaluationId, 77);
  assert.equal(draft.status, "SUBMITTED");
  assert.equal(draft.articlePresent, true);
  assert.equal(draft.videoPresent, true);
  assert.equal(draft.honorableMention, true);
  assert.equal(draft.organizationNotes, "Sigiloso");
  assert.equal(draft.participantFeedback, "Ótimo projeto!");
  assert.deepEqual(draft.scores, { "article-clarity": 5, objective: 4 });
  assert.equal(computeScoreAverage(draft.scores), "4.5");
});

test("validateDraftForSubmission enforces materials, all criteria, and honorable mention", () => {
  const criteria = mergeCriteriaWithRubrics(
    [
      { id: 10, eventId: 1, name: "Q1", maxScore: 5, displayOrder: 1 },
      { id: 11, eventId: 1, name: "Q2", maxScore: 5, displayOrder: 2 },
    ],
    sampleRubrics,
  );

  const empty = createEmptyDraft();
  assert.match(validateDraftForSubmission(empty, criteria) ?? "", /Resumo\/Artigo e Vídeo/);

  const missingScores = { ...empty, articlePresent: true, videoPresent: true };
  assert.match(validateDraftForSubmission(missingScores, criteria) ?? "", /2 critérios/);

  const missingMention = {
    ...missingScores,
    scores: { "article-clarity": 4, objective: 5 },
  };
  assert.match(validateDraftForSubmission(missingMention, criteria) ?? "", /Menção Honrosa/);

  const valid = { ...missingMention, honorableMention: false };
  assert.equal(validateDraftForSubmission(valid, criteria), null);
});

test("toSafeExternalUrl accepts only http/https URLs", () => {
  assert.equal(toSafeExternalUrl("https://example.com/a.pdf"), "https://example.com/a.pdf");
  assert.equal(toSafeExternalUrl("javascript:alert(1)"), null);
  assert.equal(toSafeExternalUrl(""), null);
  assert.equal(toSafeExternalUrl(null), null);
});
