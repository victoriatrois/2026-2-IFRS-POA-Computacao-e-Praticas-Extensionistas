import assert from "node:assert/strict";
import test from "node:test";
import {
  mapProjectValidationStatus,
  normalizeValidationStatus,
  resolveStepValidationStatus,
} from "./projectStatus.ts";

test("normalizes uppercase API enum values and lowercase values", () => {
  assert.equal(normalizeValidationStatus("VALIDATED"), "validated");
  assert.equal(normalizeValidationStatus("PENDING"), "pending");
  assert.equal(normalizeValidationStatus("REJECTED"), "rejected");
  assert.equal(normalizeValidationStatus(" rejected "), "rejected");
  assert.equal(normalizeValidationStatus("UNKNOWN"), null);
  assert.equal(normalizeValidationStatus(null), null);
});

test("maps validated projects to 'validated'", () => {
  assert.equal(mapProjectValidationStatus({ validated: true, markedForReview: false }), "validated");
  assert.equal(mapProjectValidationStatus({ validated: true, markedForReview: true }), "validated");
});

test("maps markedForReview projects without per-step rejection to 'pending' to match /homepage and /importacao", () => {
  assert.equal(mapProjectValidationStatus({ validated: false, markedForReview: true }), "pending");
  assert.equal(mapProjectValidationStatus({ validated: false, markedForReview: false }), "pending");
  assert.equal(mapProjectValidationStatus({}), "pending");
});

test("respects explicit per-step rejection fields in uppercase API enum format (issue #110) and booleans", () => {
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      pdfValidationStatus: "REJECTED",
    }),
    "rejected",
  );
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: true,
      pdfValidationStatus: "VALIDATED",
      videoValidationStatus: "REJECTED",
    }),
    "rejected",
  );
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: true,
      pdfValid: false,
      videoValid: true,
    }),
    "rejected",
  );
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: true,
      pdfValidationStatus: "validated",
      videoValidationStatus: "rejected",
    }),
    "rejected",
  );
});

test("keeps 'pending' when per-step enum statuses indicate PENDING without rejection", () => {
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: true,
      pdfValidationStatus: "VALIDATED",
      videoValidationStatus: "PENDING",
    }),
    "pending",
  );
});

test("maps to 'validated' when both per-step statuses are explicitly VALIDATED or true", () => {
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: false,
      pdfValidationStatus: "VALIDATED",
      videoValidationStatus: "VALIDATED",
    }),
    "validated",
  );
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: false,
      pdfValid: true,
      videoValid: true,
    }),
    "validated",
  );
});

test("resolveStepValidationStatus prefers normalized enum status and falls back to boolean flag", () => {
  assert.equal(resolveStepValidationStatus("REJECTED", true), "rejected");
  assert.equal(resolveStepValidationStatus("PENDING", false), "pending");
  assert.equal(resolveStepValidationStatus(null, false), "rejected");
  assert.equal(resolveStepValidationStatus(undefined, true), "validated");
  assert.equal(resolveStepValidationStatus("INVALID", null), null);
});

test("prioritizes explicit overall validationStatus from /api/projects/dashboard and /api/projects/{id}", () => {
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "VALIDATED",
      validated: false,
      markedForReview: true,
    }),
    "validated",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "REJECTED",
      validated: false,
      markedForReview: true,
    }),
    "rejected",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "PENDING",
      validated: false,
      markedForReview: true,
    }),
    "pending",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: " rejected ",
      validated: true,
      markedForReview: false,
    }),
    "rejected",
  );
});

test("falls back cleanly to validated and per-step fields when validationStatus is empty or unknown", () => {
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "",
      validated: true,
      markedForReview: false,
    }),
    "validated",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "UNKNOWN_STATUS",
      validated: true,
      markedForReview: false,
    }),
    "validated",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "UNKNOWN_STATUS",
      validated: false,
      pdfValidationStatus: "REJECTED",
    }),
    "rejected",
  );
  assert.equal(
    mapProjectValidationStatus({
      validationStatus: "UNKNOWN_STATUS",
      validated: false,
      markedForReview: true,
    }),
    "pending",
  );
});
