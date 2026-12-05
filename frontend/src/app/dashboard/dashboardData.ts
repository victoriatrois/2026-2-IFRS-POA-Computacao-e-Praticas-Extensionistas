export function buildDiagnosticPath(projectId: number): string {
  return `/dashboard/diagnostico/${projectId}`;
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
  totalProjects: number;
}

export function getDashboardEmptyMessage({
  loading,
  error,
  totalProjects,
}: DashboardEmptyStateParams): string {
  if (loading && totalProjects === 0) {
    return "Carregando projetos da pré-avaliação automática…";
  }
  if (error && totalProjects === 0) {
    return "Não foi possível carregar os projetos no momento.";
  }
  if (totalProjects === 0) {
    return "Nenhum projeto encontrado na pré-avaliação automática. Importe uma planilha para iniciar.";
  }
  return "Nenhum projeto encontrado para o filtro e busca aplicados.";
}
