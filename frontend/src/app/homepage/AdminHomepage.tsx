"use client";

import AppHeader from "@/components/AppHeader";
import AutomaticAssignmentNoticeBanner from "./AutomaticAssignmentNoticeBanner";
import EditionHeader from "./EditionHeader";
import EditionInfo from "./EditionInfo";
import PriorityActions from "./PriorityActions";
import { useEdition } from "./useEdition";

export default function AdminHomepage() {
  const {
    edition,
    error,
    loading,
    retry,
    dismissingNotice,
    dismissNoticeError,
    dismissAutomaticAssignmentNotice,
  } = useEdition();

  return (
    <div className="min-h-screen bg-[#f4f8f2] text-[#1c2b18]">
      <AppHeader variant="admin" activeItem="home" />
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-8 sm:px-6 lg:px-8">
        {loading && <p role="status">Carregando dados da edição…</p>}
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>Não foi possível carregar os dados da edição. {error}</p>
            <button type="button" className="mt-2 font-bold underline" onClick={retry}>Tentar novamente</button>
          </div>
        )}
        {edition && !loading && !error && (
          <>
            <EditionHeader edition={edition} />
            {edition.automaticAssignmentNotice && (
              <AutomaticAssignmentNoticeBanner
                notice={edition.automaticAssignmentNotice}
                dismissing={dismissingNotice}
                error={dismissNoticeError}
                onDismiss={() => void dismissAutomaticAssignmentNotice()}
              />
            )}
            <PriorityActions edition={edition} />
            <EditionInfo edition={edition} />
          </>
        )}

        <footer className="mt-auto flex flex-col justify-between gap-2 pt-8 text-xs text-[#587a4e] sm:flex-row">
          <span>MNR · Gestão de Avaliações</span>
          <span>Área do administrador</span>
        </footer>
      </main>
    </div>
  );
}
