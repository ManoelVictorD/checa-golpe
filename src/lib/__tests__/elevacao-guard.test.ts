// Elevação onda 11 (16/12/2026): guarda anti-innerHTML dinâmico,
// anti-monolito de UI em src (>800 linhas) e frescor de dados (A87/A88/A89).
// Pausa de design 10:26: nenhum arquivo de interface alterado nesta onda.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const SRC = join(RAIZ, "src");

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.(js|mjs|ts|tsx|jsx|html)$/.test(nome) && !/\.test\./.test(nome)) out.push(caminho);
  }
  return out;
}

describe("elevação — innerHTML seguro e monolito de UI", () => {
  it("nenhum innerHTML/outerHTML/document.write/dangerouslySetInnerHTML em src", () => {
    for (const arquivo of arquivos(SRC)) {
      const codigo = readFileSync(arquivo, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(codigo, arquivo).not.toMatch(/\.(innerHTML|outerHTML)\s*\+?=/);
      expect(codigo, arquivo).not.toMatch(/document\.write\s*\(/);
      expect(codigo, arquivo).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("nenhum arquivo de código em src acima de 800 linhas", () => {
    for (const arquivo of arquivos(SRC)) {
      const linhas = readFileSync(arquivo, "utf8").split("\n").length;
      expect(linhas, arquivo).toBeLessThanOrEqual(800);
    }
  });
});

describe("elevação — frescor de dados", () => {
  it("base de conhecimento tem marca atualizado_em dentro do teto de 365 dias", async () => {
    const { ATUALIZADO_EM } = await import("../knowledge");
    const idadeDias = (Date.now() - Date.parse(ATUALIZADO_EM)) / 86400000;
    expect(idadeDias).toBeGreaterThanOrEqual(0);
    expect(idadeDias).toBeLessThanOrEqual(365);
  });
});


describe("elevação — esquema seguro na reputação (mutante sobrevivente onda 11)", () => {
  it("sanitizeUrlForReputation rejeita esquema não-http(s)", async () => {
    const { sanitizeUrlForReputation } = await import("../reputation");
    expect(sanitizeUrlForReputation("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrlForReputation("file:///etc/passwd")).toBeNull();
    expect(sanitizeUrlForReputation("https://exemplo.com/caminho?token=x")).toBe("https://exemplo.com/");
  });
});
