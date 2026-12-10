// A46 — fuzzing do motor de análise de golpes (fast-check) (baseline v2.9).
//
// O alvo é `analyze` (src/lib/analyze.ts): recebe o texto que o usuário
// cola (link, mensagem de WhatsApp/SMS ou e-mail — entrada não confiável)
// e devolve veredito + motivos. O fuzzer exige que ele NUNCA lance
// exceção: o retorno é sempre `AnalysisResult` ou `InputError`, com score
// em 0–100 e veredito no conjunto documentado. `extractUrls`/`inspectUrl`
// também são fuzzados: nunca lançam.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  analyze,
  extractUrls,
  inspectUrl,
  type AnalysisResult,
} from '../src/lib/analyze';

const RUNS = Number(process.env.FUZZ_RUNS ?? 1000);

const urlishArb = fc.oneof(
  fc
    .stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789.-_/?:@%#'), {
      minLength: 1,
      maxLength: 60,
    })
    .map((p) => `https://${p}.com/${p}`),
  fc
    .stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), {
      minLength: 1,
      maxLength: 20,
    })
    .map((d) => `http://${d}.bit.ly/x`),
);

const textArb = fc.oneof(
  fc.string({ maxLength: 2000 }),
  fc.array(urlishArb, { minLength: 1, maxLength: 5 }).map((us) => us.join(' ')),
  fc
    .tuple(fc.string({ maxLength: 100 }), urlishArb, fc.string({ maxLength: 100 }))
    .map(([a, u, b]) => `${a} ${u} ${b}`),
);

function assertAnalysis(result: ReturnType<typeof analyze>): void {
  if ('code' in result) {
    expect(['vazio', 'grande-demais']).toContain(result.code);
    return;
  }
  const r = result as AnalysisResult;
  expect(['golpe', 'suspeito', 'seguro']).toContain(r.verdict);
  expect(r.score).toBeGreaterThanOrEqual(0);
  expect(r.score).toBeLessThanOrEqual(100);
  expect(['link', 'texto', 'misto']).toContain(r.inputKind);
  expect(Array.isArray(r.urls)).toBe(true);
  expect(Array.isArray(r.reasons)).toBe(true);
  expect(Array.isArray(r.guidance)).toBe(true);
  for (const reason of r.reasons) {
    expect(reason.weight).toBeGreaterThanOrEqual(0);
    expect(reason.weight).toBeLessThanOrEqual(100);
  }
}

describe('fuzz: analyze', () => {
  it('nunca lança exceção em texto arbitrário', () => {
    fc.assert(
      fc.property(textArb, (raw) => {
        assertAnalysis(analyze(raw));
      }),
      { numRuns: RUNS },
    );
  });

  it('extractUrls/inspectUrl nunca lançam em texto arbitrário', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 2000 }), (raw) => {
        const urls = extractUrls(raw);
        expect(Array.isArray(urls)).toBe(true);
        for (const u of urls) {
          const found = inspectUrl(u);
          if (found !== null) {
            expect(typeof found.host).toBe('string');
            expect(['http', 'https', 'outro']).toContain(found.scheme);
          }
        }
      }),
      { numRuns: RUNS },
    );
  });
});
