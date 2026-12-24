import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Botão só de ícone do painel. `label` é o nome acessível e o texto que `HoverLabel` mostra ao passar
 * o mouse ou chegar pelo teclado: nenhum ícone fica sem nome.
 */
export function IconButton({
  icon: Icon,
  label,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "size" | "aria-label"> & {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Button
      aria-label={label}
      data-tip={label}
      size="icon"
      type="button"
      variant="ghost"
      {...props}
    >
      <Icon aria-hidden className="size-4" />
    </Button>
  );
}
