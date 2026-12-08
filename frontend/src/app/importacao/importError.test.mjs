import assert from "node:assert/strict";
import test from "node:test";
import { extractBackendErrorDetail, formatImportErrorMessage } from "./importError.ts";

test("preserves real backend HTTP 400 messages for CSV/Excel and file errors", () => {
  assert.equal(
    formatImportErrorMessage(400, JSON.stringify({ status: 400, error: "Bad Request", message: "The spreadsheet is empty (no header)." })),
    "The spreadsheet is empty (no header).",
  );
  assert.equal(
    formatImportErrorMessage(400, "Coluna obrigatória 'Título' ausente no CSV."),
    "Coluna obrigatória 'Título' ausente no CSV.",
  );
  assert.equal(
    formatImportErrorMessage(400, JSON.stringify({ detail: "The uploaded file is empty." })),
    "The uploaded file is empty.",
  );
});

test("translates known evaluation-start date HTTP 400 errors into Portuguese", () => {
  assert.match(
    formatImportErrorMessage(
      400,
      JSON.stringify({ message: "Evaluation start must have an unambiguous midnight in America/Sao_Paulo" }),
    ),
    /meia-noite.*Brasília/,
  );
  assert.match(
    formatImportErrorMessage(400, "Evaluation start must be an ISO date (YYYY-MM-DD)"),
    /AAAA-MM-DD/,
  );
  assert.match(
    formatImportErrorMessage(400, JSON.stringify({ detail: "Evaluation start is required when creating an event" })),
    /Informe a data de início das avaliações/,
  );
});

test("falls back cleanly when HTTP 400 body is empty or generic", () => {
  assert.match(formatImportErrorMessage(400, ""), /Confira o arquivo e a data.*HTTP 400/);
  assert.match(formatImportErrorMessage(400, "   "), /HTTP 400/);
  assert.equal(
    extractBackendErrorDetail(JSON.stringify({ status: 400, error: "Bad Request" })),
    null,
  );
  assert.match(
    formatImportErrorMessage(400, JSON.stringify({ status: 400, error: "Bad Request" })),
    /HTTP 400/,
  );
});

test("handles non-400 HTTP errors using backend detail or status fallback", () => {
  assert.equal(
    formatImportErrorMessage(409, JSON.stringify({ message: "An import is already processing for this event" })),
    "An import is already processing for this event",
  );
  assert.equal(formatImportErrorMessage(500, ""), "Falha no envio (HTTP 500)");
});
