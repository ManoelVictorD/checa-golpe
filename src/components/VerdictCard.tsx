import { useEffect, useState } from 'react';
import type { AnalysisResult, Verdict } from '../lib/analyze';
import { prefersReducedMotion } from '../lib/motion';
import { Shield } from './Shield';
import { Shield3D } from './Shield3D';

const VERDICT_COPY: Record<
  Verdict,
  { title: string; subtitle: string; card: string; bar: string; chip: string }
> = {
  golpe: {
    title: 'É GOLPE',
    subtitle: 'Não clique, não responda, não informe nada.',
    card: 'border-alert-600 bg-alert-50',
    bar: 'bg-alert-600',
    chip: 'bg-alert-600 text-white',
  },
  suspeito: {
    title: 'SUSPEITO',
    subtitle: 'Tem sinais de golpe. Não clique até confirmar.',
    card: 'border-warn-600 bg-warn-50',
    bar: 'bg-warn-600',
    // Texto branco sobre warn-700 (#92400E, ~5,5:1) — WCAG AA. O warn-600
    // (#B45309) com branco dá ~4,0:1 e falha para texto pequeno.
    chip: 'bg-warn-700 text-white',
  },
  seguro: {
    title: 'PARECE SEGURO',
    subtitle: 'Não encontrei sinais de golpe — mas continue atento.',
    card: 'border-safe-600 bg-safe-50',
    bar: 'bg-safe-600',
    chip: 'bg-safe-600 text-white',
  },
};

/** O veredito gigante: escudo + título + medidor + motivos + orientação.
 * `immersive`: na revelação do veredito (tela cheia), usa o escudo 3D
 * interativo, anima o medidor de 0 até a pontuação e revela os motivos em
 * cascata. Sem WebGL, o escudo 3D some e o SVG assume — nunca quebra. */
export function VerdictCard({
  result,
  reputationUnavailable,
  onCopy,
  copied,
  onNewCheck,
  immersive = false,
}: {
  result: AnalysisResult;
  reputationUnavailable: boolean;
  onCopy: () => void;
  copied: boolean;
  onNewCheck: () => void;
  immersive?: boolean;
}) {
  const copy = VERDICT_COPY[result.verdict];
  // Medidor animado: conta de 0 até a pontuação (só no modo imersivo e
  // sem prefers-reduced-motion). O valor exibido é derivado em render —
  // nunca sincronizado por efeito — para não violar react-hooks.
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [animatedScore, setAnimatedScore] = useState(0);
  useEffect(() => {
    if (!immersive || reducedMotion) return;
    let raf = 0;
    const start = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      // p travado em [0, 1]: o timestamp do rAF pode ser alguns ms ANTERIOR
      // ao performance.now() do efeito — sem o clamp, o primeiro quadro
      // exibia risco negativo ("-4/100").
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimatedScore(Math.round(result.score * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [immersive, reducedMotion, result.score]);
  const shownScore = !immersive || reducedMotion ? result.score : animatedScore;

  return (
    <section
      aria-live="polite"
      className={`mt-5 rounded-3xl border-2 p-5 sm:p-6 ${copy.card}`}
    >
      <div className="flex flex-col items-center text-center">
        {immersive ? (
          <div className="animate-pop">
            <Shield3D verdict={result.verdict} size={240} />
          </div>
        ) : (
          <Shield verdict={result.verdict} size={120} />
        )}
        <h2 className="font-display mt-4 text-4xl font-extrabold tracking-tight text-ink-900 sm:text-5xl">
          {copy.title}
        </h2>
        <p className="mt-1 max-w-md text-base font-medium text-ink-600">{copy.subtitle}</p>

        {/* Medidor de risco 0–100 */}
        <div className="mt-5 w-full max-w-md">
          <div className="flex items-center justify-between text-xs font-bold tracking-wide text-ink-600">
            <span>RISCO</span>
            <span>
              {shownScore}/100
            </span>
          </div>
          <div
            className="mt-1 h-3 w-full overflow-hidden rounded-full bg-white ring-1 ring-ink-400/30"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={result.score}
            aria-label={`Risco ${result.score} de 100`}
          >
            <div
              className={`h-full rounded-full ${copy.bar} transition-[width] duration-700 ease-out`}
              style={{ width: `${shownScore}%` }}
            />
          </div>
          <p className="mt-1 text-left text-xs text-ink-600">
            {result.score >= 60
              ? 'Risco alto: vários sinais de golpe juntos.'
              : result.score >= 30
                ? 'Risco médio: alguns sinais de golpe. Confirme antes de clicar.'
                : 'Risco baixo: nenhum sinal claro de golpe.'}
          </p>
        </div>
      </div>

      {/* Motivos em linguagem simples */}
      <div className="mt-6">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-900">
          Por que eu acho isso
        </h3>
        {result.reasons.length === 0 ? (
          <p className="mt-2 text-base text-ink-600">
            Não encontrei nenhum sinal conhecido de golpe no link nem na mensagem.
          </p>
        ) : (
          <ul className="mt-2 space-y-3">
            {result.reasons.map((reason, i) => (
              <li
                key={reason.id}
                className={`rounded-2xl bg-white p-4 ring-1 ring-ink-400/20 ${immersive ? 'animate-rise' : ''}`}
                style={immersive ? { animationDelay: `${200 + i * 120}ms` } : undefined}
              >
                <p className="flex items-start gap-2 text-base font-bold text-ink-900">
                  <span
                    aria-hidden="true"
                    className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full ${copy.bar}`}
                  />
                  {reason.title}
                </p>
                <p className="mt-1 pl-5 text-sm leading-relaxed text-ink-600">{reason.detail}</p>
              </li>
            ))}
          </ul>
        )}
        {reputationUnavailable && (
          <p className="mt-3 rounded-2xl bg-white p-3 text-sm text-ink-600 ring-1 ring-ink-400/20">
            A checagem de reputação online não respondeu agora — o veredito acima usou só a
            análise do aparelho. Na dúvida, não clique.
          </p>
        )}
        <p className="mt-3 text-sm italic text-ink-600">{result.caveat}</p>
      </div>

      {/* Orientação do que fazer */}
      <div className="mt-6">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-900">
          O que fazer agora
        </h3>
        <ol className="mt-2 space-y-2">
          {result.guidance.map((step, i) => (
            <li
              key={step}
              className={`flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-ink-400/20 ${immersive ? 'animate-rise' : ''}`}
              style={immersive ? { animationDelay: `${500 + i * 120}ms` } : undefined}
            >
              <span
                aria-hidden="true"
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${copy.bar}`}
              >
                {i + 1}
              </span>
              <span className="text-base leading-snug text-ink-900">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onCopy}
          className="flex-1 rounded-2xl bg-ink-900 px-4 py-3 text-base font-bold text-white transition hover:bg-black focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40"
        >
          {copied ? 'Resultado copiado!' : 'Copiar o resultado'}
        </button>
        <button
          type="button"
          onClick={onNewCheck}
          className="flex-1 rounded-2xl bg-white px-4 py-3 text-base font-bold text-ink-900 ring-2 ring-ink-900 transition hover:bg-alert-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40"
        >
          Checar outra mensagem
        </button>
      </div>
    </section>
  );
}
