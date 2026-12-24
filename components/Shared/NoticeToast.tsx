import { X } from "lucide-react";

import type { NoticeAction } from "@/components/Shared/useDismissibleNotice";
import { Button } from "@/components/ui/button";

/**
 * Resultado de uma ação, flutuando no pé da tela para não empurrar a lista. `action` é o "Desfazer"
 * das ações reversíveis, que por isso não pedem confirmação antes.
 *
 * Fica acima da barra de baixo do celular; a região existe sempre, para o leitor de tela anunciar.
 */
export function NoticeToast({
  action,
  closeLabel,
  notice,
  onClose,
}: {
  action: NoticeAction | null;
  closeLabel: string;
  notice: string | null;
  onClose: () => void;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-20 z-40 flex justify-center md:bottom-6"
      data-testid="notice"
      role="status"
    >
      {notice ? (
        <div className="bg-popover text-popover-foreground border-border pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border py-1.5 pr-1.5 pl-4 text-sm shadow-lg">
          <span className="min-w-0 truncate">{notice}</span>
          {action ? (
            <Button
              className="text-brand"
              type="button"
              variant="ghost"
              onClick={action.onAction}
            >
              {action.label}
            </Button>
          ) : null}
          <Button
            aria-label={closeLabel}
            size="icon"
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
