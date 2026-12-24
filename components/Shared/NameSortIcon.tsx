"use client";

import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";
import type { NameSortDir } from "@/lib/utils/nameSort";

/**
 * Glifo da direção da ordenação por nome: seta para cima = A-Z, para baixo = Z-A. Fonte única do
 * mapeamento direção → ícone. As listagens não têm cabeçalho de coluna: a direção é anunciada pelo
 * nome acessível do botão de ordenação (`ListToolbar`), não por `aria-sort`.
 */
export function NameSortIcon({
  className,
  sortDir,
}: {
  className?: string;
  sortDir: NameSortDir;
}) {
  const Icon = sortDir === "asc" ? ChevronUp : ChevronDown;
  return <Icon aria-hidden className={cn("size-3.5", className)} />;
}
