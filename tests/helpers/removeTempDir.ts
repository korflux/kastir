import { rm } from "node:fs/promises";

/**
 * Apaga o diretório temporário de um teste. No Windows, o `rm` recursivo pode
 * falhar com ENOTEMPTY enquanto o sistema ainda libera arquivos recém-fechados;
 * a retentativa evita que isso reprove o teste sem haver defeito no código.
 * Fonte única do cleanup de diretório temporário dos testes.
 */
export function removeTempDir(path: string): Promise<void> {
  return rm(path, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100,
  });
}
