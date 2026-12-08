import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDiagnosticPath,
  formatDashboardLoadError,
  getDashboardEmptyMessage,
} from "./dashboardData.ts";

test("builds diagnostic path directly for API project ids without demo query param", () => {
  assert.equal(buildDiagnosticPath(42), "/dashboard/diagnostico/42");
});

test("formats clear Portuguese error messages for API failures", () => {
  assert.match(formatDashboardLoadError(401), /sessão expirou/i);
  assert.match(formatDashboardLoadError(403), /permissão/i);
  assert.match(formatDashboardLoadError(500), /HTTP 500/);
  assert.match(formatDashboardLoadError(), /conectar ao servidor/i);
});

test("returns contextual empty-state messages for loading, error, empty API, and filtered views", () => {
  assert.match(
    getDashboardEmptyMessage({ loading: true, error: null, totalProjects: 0 }),
    /Carregando projetos/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: "Erro", totalProjects: 0 }),
    /Não foi possível carregar/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: null, totalProjects: 0 }),
    /Importe uma planilha/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: null, totalProjects: 5 }),
    /filtro e busca aplicados/,
  );
});
