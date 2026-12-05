import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDiagnosticPath,
  formatDashboardLoadError,
  getDashboardEmptyMessage,
  resolveDashboardProjects,
} from "./dashboardData.ts";

const sampleApiProjects = [{ id: 1, name: "Projeto Real" }];
const sampleDemoProjects = [{ id: 101, name: "Projeto Demo" }];

test("returns real API projects by default and never falls back to demo data when API list is empty", () => {
  assert.deepEqual(
    resolveDashboardProjects(sampleApiProjects, sampleDemoProjects, false),
    sampleApiProjects,
  );
  assert.deepEqual(
    resolveDashboardProjects([], sampleDemoProjects, false),
    [],
  );
});

test("returns demo projects only when opt-in demo mode is explicitly enabled", () => {
  assert.deepEqual(
    resolveDashboardProjects(sampleApiProjects, sampleDemoProjects, true),
    sampleDemoProjects,
  );
});

test("builds diagnostic path without demo query param in API mode and with demo=1 only in demo mode", () => {
  assert.equal(buildDiagnosticPath(42, false), "/dashboard/diagnostico/42");
  assert.equal(buildDiagnosticPath(42, true), "/dashboard/diagnostico/42?demo=1");
});

test("formats clear Portuguese error messages for API failures", () => {
  assert.match(formatDashboardLoadError(401), /sessão expirou/i);
  assert.match(formatDashboardLoadError(403), /permissão/i);
  assert.match(formatDashboardLoadError(500), /HTTP 500/);
  assert.match(formatDashboardLoadError(), /conectar ao servidor/i);
});

test("returns contextual empty-state messages for loading, error, empty API, and filtered views", () => {
  assert.match(
    getDashboardEmptyMessage({ loading: true, error: null, totalActiveProjects: 0 }),
    /Carregando projetos/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: "Erro", totalActiveProjects: 0 }),
    /Não foi possível carregar/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: null, totalActiveProjects: 0 }),
    /Importe uma planilha/,
  );
  assert.match(
    getDashboardEmptyMessage({ loading: false, error: null, totalActiveProjects: 5 }),
    /filtro e busca aplicados/,
  );
});
