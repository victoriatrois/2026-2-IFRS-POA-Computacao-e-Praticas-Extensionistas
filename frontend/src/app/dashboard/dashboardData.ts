export function resolveDashboardProjects<T>(
  apiProjects: readonly T[],
  demoProjects: readonly T[],
  useDemoData: boolean,
): readonly T[] {
  return useDemoData ? demoProjects : apiProjects;
}

export function buildDiagnosticPath(projectId: number, useDemoData: boolean): string {
  return useDemoData
    ? `/dashboard/diagnostico/${projectId}?demo=1`
    : `/dashboard/diagnostico/${projectId}`;
}

export function formatDashboardLoadError(status?: number): string {
  if (status === 401) {
    return "Sua sessão expirou. Faça login novamente para visualizar os projetos.";
  }
  if (status === 403) {
    return "Você não tem permissão para acessar o painel de pré-avaliação automática.";
  }
  if (typeof status === "number") {
    return `Não foi possível carregar os projetos da pré-avaliação automática (HTTP ${status}).`;
  }
  return "Não foi possível conectar ao servidor para carregar os projetos da pré-avaliação automática.";
}

export interface DashboardEmptyStateParams {
  loading: boolean;
  error: string | null;
  totalActiveProjects: number;
}

export function getDashboardEmptyMessage({
  loading,
  error,
  totalActiveProjects,
}: DashboardEmptyStateParams): string {
  if (loading && totalActiveProjects === 0) {
    return "Carregando projetos da pré-avaliação automática…";
  }
  if (error && totalActiveProjects === 0) {
    return "Não foi possível carregar os projetos no momento.";
  }
  if (totalActiveProjects === 0) {
    return "Nenhum projeto encontrado na pré-avaliação automática. Importe uma planilha para iniciar.";
  }
  return "Nenhum projeto encontrado para o filtro e busca aplicados.";
}
