import { cn } from "@/lib/utils";

/**
 * Aparência única de uma linha do menu lateral (link, botão de busca, notificações e conta).
 * Vive fora do `Sidebar` porque o diálogo "Mais" da `BottomNav` usa a mesma linha.
 * O item ativo tem fundo e a barra verde de 3px à esquerda.
 */
export function sideRowClass({
  active = false,
  collapsed = false,
}: { active?: boolean; collapsed?: boolean } = {}): string {
  return cn(
    "text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring/50 relative flex h-9 w-full items-center justify-start gap-3 rounded-lg px-3 text-sm font-normal whitespace-nowrap outline-none focus-visible:ring-2",
    active &&
      "bg-muted text-foreground before:bg-brand font-medium before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full",
    collapsed && "justify-center px-0",
  );
}
