import { redirect } from "next/navigation";

/** Endereço antigo da segunda aba: o formulário agora é um só, em `/admin/settings/general`. */
export default function SetupSettingsPage() {
  redirect("/admin/settings/general?section=search");
}
