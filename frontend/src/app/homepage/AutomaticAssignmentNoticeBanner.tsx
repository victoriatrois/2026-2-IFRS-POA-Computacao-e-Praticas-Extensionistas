"use client";

import {
  formatAutomaticAssignmentMessage,
  type AutomaticAssignmentNotice,
} from "./edition";

interface AutomaticAssignmentNoticeBannerProps {
  notice: AutomaticAssignmentNotice;
  dismissing: boolean;
  error: string | null;
  onDismiss: () => void;
}

export default function AutomaticAssignmentNoticeBanner({
  notice,
  dismissing,
  error,
  onDismiss,
}: AutomaticAssignmentNoticeBannerProps) {
  return (
    <section
      role="status"
      aria-labelledby="automatic-assignment-notice-title"
      className="mt-6 rounded-lg border border-[#b7e2f4] bg-[#edf8fc] p-5 text-[#1c2b18]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#29abe2] text-sm font-bold text-white"
          >
            i
          </span>
          <div>
            <h2
              id="automatic-assignment-notice-title"
              className="text-sm font-bold text-[#124c66]"
            >
              Distribuição automática realizada
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#234b5c]">
              {formatAutomaticAssignmentMessage(notice)}
            </p>
            <p className="mt-1 text-xs text-[#4b6f80]">
              Ao dispensar, este aviso deixará de ser exibido para todas as administradoras.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          disabled={dismissing}
          className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-md border border-[#29abe2] bg-white px-4 text-xs font-bold text-[#126b8e] transition hover:bg-[#e1f4fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168fbe] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {dismissing ? "Dispensando…" : "Dispensar aviso"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
