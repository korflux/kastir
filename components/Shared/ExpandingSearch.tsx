import { Search } from "lucide-react";

/**
 * Busca que ocupa só um ícone e abre ao receber o foco; com texto digitado, continua aberta para a
 * pessoa ver que a lista está filtrada.
 */
export function ExpandingSearch({
  disabled = false,
  label,
  onChange,
  value,
}: {
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="relative shrink-0" data-tip={value ? undefined : label}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2"
      />
      <input
        aria-label={label}
        className="hover:bg-muted focus:bg-card focus:border-input focus-visible:ring-ring/50 focus:placeholder:text-muted-foreground [&:not(:placeholder-shown)]:border-input [&:not(:placeholder-shown)]:bg-card h-8 w-8 cursor-pointer rounded-lg border border-transparent bg-transparent pl-7 text-sm transition-[width] outline-none placeholder:text-transparent focus:w-48 focus:cursor-text focus:pr-2 focus-visible:ring-2 motion-reduce:transition-none [&:not(:placeholder-shown)]:w-48"
        disabled={disabled}
        name="list-search"
        placeholder={label}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
