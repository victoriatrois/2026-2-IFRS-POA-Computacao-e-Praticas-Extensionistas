import assert from "node:assert/strict";
import test from "node:test";
import { mapProjectValidationStatus } from "./projectStatus.ts";

test("maps validated projects to 'validated'", () => {
  assert.equal(mapProjectValidationStatus({ validated: true, markedForReview: false }), "validated");
  assert.equal(mapProjectValidationStatus({ validated: true, markedForReview: true }), "validated");
});

test("maps markedForReview projects without per-step rejection to 'pending' to match /homepage and /importacao", () => {
  assert.equal(mapProjectValidationStatus({ validated: false, markedForReview: true }), "pending");
  assert.equal(mapProjectValidationStatus({ validated: false, markedForReview: false }), "pending");
  assert.equal(mapProjectValidationStatus({}), "pending");
});

test("respects explicit per-step rejection fields from backend when present", () => {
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

test("keeps 'pending' when per-step fields indicate pending without rejection", () => {
  assert.equal(
    mapProjectValidationStatus({
      validated: false,
      markedForReview: true,
      pdfValidationStatus: "validated",
      videoValidationStatus: "pending",
    }),
    "pending",
  );
});

test("maps to 'validated' when both per-step statuses are explicitly validated", () => {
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
