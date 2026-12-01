import ActionCard from "@/components/ActionCard";
import { getHomepageActionDetails, getHomepageActions, type Edition } from "./edition";

export default function PriorityActions({ edition }: { edition: Edition }) {
  const homepageActions = getHomepageActions(edition);
  if (homepageActions.length === 0) return null;

  return (
    <section className="py-6" aria-labelledby="priority-actions-title">
      <h2 className="mb-4 text-sm font-bold" id="priority-actions-title">
        Ações prioritárias para esta etapa
      </h2>
      <div className={`grid gap-5 md:grid-cols-2 ${edition.phase === "TRIAGE" || edition.phase === "EVALUATION" ? "xl:grid-cols-3" : ""}`}>
        {homepageActions.map((action) => (
          <ActionCard {...getHomepageActionDetails(action, edition)} key={action} />
        ))}
      </div>
    </section>
  );
}
