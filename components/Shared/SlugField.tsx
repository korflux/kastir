"use client";

import { useEffect, useState } from "react";

import { RequiredMark } from "@/components/Shared/RequiredMark";
import { useListCopy } from "@/components/Shared/ContentList";
import { Input } from "@/components/ui/input";

/**
 * Endereço do item. Enquanto a pessoa não o edita, acompanha `autoValue` (derivado do nome);
 * com `follow` isso continua ao reabrir o campo (item novo); num item salvo, mudar o nome nunca muda
 * o endereço. `prefix` mostra o começo fixo, como "site.com/".
 */
export function SlugField({
  value,
  autoValue,
  error,
  required = false,
  follow = false,
  prefix,
  inputId = "page-slug",
  disabled = false,
  onChange,
}: {
  value: string;
  autoValue: string;
  error?: string;
  required?: boolean;
  follow?: boolean;
  prefix?: string;
  inputId?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const label = useListCopy().rename.address;
  const [manual, setManual] = useState(
    Boolean(value) && !(follow && value === autoValue),
  );

  useEffect(() => {
    if (!manual && value !== autoValue) onChange(autoValue);
  }, [autoValue, manual, onChange, value]);

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium" htmlFor={inputId}>
        {label}
        {required ? <RequiredMark /> : null}
      </label>
      <span className="flex min-w-0 items-center gap-1.5">
        {prefix ? (
          <span className="text-muted-foreground max-w-[50%] shrink-0 truncate font-mono text-xs">
            {prefix}
          </span>
        ) : null}
        <Input
          aria-describedby={error ? `${inputId}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="h-9 rounded-lg"
          disabled={disabled}
          id={inputId}
          required={required}
          value={value}
          onChange={(event) => {
            setManual(true);
            onChange(event.target.value);
          }}
        />
      </span>
      {error ? (
        <p
          className="text-destructive text-xs"
          id={`${inputId}-error`}
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
