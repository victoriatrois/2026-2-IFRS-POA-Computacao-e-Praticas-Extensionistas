import { getTriageLabel, type Edition } from "./edition";

export default function EditionInfo({ edition }: { edition: Edition }) {
  if (!edition.eventName) return null;

  return (
    <section className="border-b border-[#dcebd8] py-6" aria-label="Informações da edição">
      {edition.triageStatus && <p className="text-sm">Triagem automatizada: {getTriageLabel(edition.triageStatus)}</p>}
      {edition.importantDates.evaluationStartAt && (
        <p className="mt-2 text-sm">Início das avaliações: {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(edition.importantDates.evaluationStartAt))}</p>
      )}
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#587a4e]">
        <li>Triagens com revisão pendente: {edition.counts.pendingTriage}</li>
        <li>Trabalhos sem avaliador: {edition.counts.unassignedProjects}</li>
        {edition.phase !== "TRIAGE" && <li>Avaliações pendentes: {edition.counts.pendingEvaluations}</li>}
      </ul>
    </section>
  );
}
