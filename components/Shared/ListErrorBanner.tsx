import { Button } from "@/components/ui/button";

/** Faixa de erro das listagens, com a mensagem do servidor e "Tentar novamente". */
export function ListErrorBanner({
  error,
  onRetry,
  retryLabel,
}: {
  error: string | null;
  onRetry: () => void;
  retryLabel: string;
}) {
  if (!error) return null;
  return (
    <div
      className="border-destructive/40 bg-destructive/10 text-destructive flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
      role="alert"
    >
      <span>{error}</span>
      <Button size="sm" type="button" variant="outline" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}
