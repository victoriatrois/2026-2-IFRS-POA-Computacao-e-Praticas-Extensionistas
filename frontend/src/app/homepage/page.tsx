import type { Metadata } from "next";
import AdminHomepage from "./AdminHomepage";

export const metadata: Metadata = {
  title: "Início | Gestão de Avaliações MNR",
  description: "Acompanhe as ações da Mostra Nacional de Robótica.",
};

export default function Page() {
  return <AdminHomepage />;
}
