"use client";

import Link from "next/link";
import { useId } from "react";
import ActionIcon, { type ActionIconName } from "./ActionIcon";

export interface ActionCardProps {
  title: string;
  description: string;
  cta: string;
  icon: ActionIconName;
  href?: string;
}

export default function ActionCard({ title, description, cta, icon, href }: ActionCardProps) {
  const tooltipId = useId();

  return (
    <article className="flex min-h-[258px] min-w-0 flex-col items-start rounded-lg border border-[#dcebd8] bg-white p-7">
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-lg bg-[#edf8fc] text-[#3085a5]">
        <ActionIcon name={icon} />
      </span>
      <h2 className="text-base font-bold text-[#233322]">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-[#587a4e]">
        {description}
      </p>
      {href ? (
        <Link
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md bg-[#29abe2] px-5 text-sm font-bold text-white transition hover:bg-[#168fbe] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168fbe]"
          href={href}
        >
          {cta}
        </Link>
      ) : (
        <div className="group mt-4">
          <button
            className="inline-flex min-h-10 items-center justify-center rounded-md bg-[#29abe2] px-5 text-sm font-bold text-white opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168fbe]"
            aria-disabled="true"
            aria-describedby={tooltipId}
            onClick={() => console.log("Esta funcionalidade ainda não está disponível")}
            type="button"
          >
            {cta}
          </button>
          <div className="hidden pt-2 group-hover:block group-focus-within:block">
            <span id={tooltipId} role="tooltip" className="block rounded-md border border-[#dcebd8] bg-white p-2 text-sm text-[#587a4e] shadow-sm">
              Esta funcionalidade ainda não está disponível
            </span>
          </div>
        </div>
      )}
    </article>
  );
}
