import { phaseMessages, type Edition } from "./edition";

export default function EditionHeader({ edition }: { edition: Edition }) {
  return (
    <>
      <header className="border-b border-[#dcebd8] pb-5">
        <h1 className="text-xs font-bold uppercase tracking-[0.12em] text-[#587a4e]">
          {edition.eventName ? `${edition.eventName} ${edition.editionYear}` : "Nenhuma edição cadastrada"}
        </h1>
      </header>

      <section className="border-b border-[#dcebd8] py-7">
        <h2 className="text-2xl font-extrabold tracking-tight">
          {phaseMessages[edition.phase].title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#587a4e]">
          {phaseMessages[edition.phase].instruction}
        </p>
      </section>
    </>
  );
}
