import { redirect } from "next/navigation";

/** Raiz de Configurações: abre a primeira seção do formulário. */
export default function SetupIndexPage() {
  redirect("/admin/settings/general");
}
