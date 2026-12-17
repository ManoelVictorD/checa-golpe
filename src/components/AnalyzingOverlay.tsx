// Animação de análise — o "escaneamento" acontecendo na tela.
//
// HONESTIDADE: a análise já foi feita (o motor é síncrono e local, e a
// reputação online, quando ligada, já respondeu). Esta tela apresenta as
// etapas que o motor realmente executou, uma por uma, para a pessoa leiga
// acompanhar o que foi verificado — não finge trabalho de rede que não
// aconteceu. Com prefers-reduced-motion, pula direto para o veredito.
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/motion';

export const ANALYSIS_STEPS = [
  { id: 'leitura', label: 'Lendo a mensagem', detail: 'Separando o texto dos links' },
  { id: 'links', label: 'Examinando os links', detail: 'Endereço, letras estranhas e encurtador' },
  { id: 'sinais', label: 'Procurando sinais de golpe', detail: 'Pressa, pedido de senha e prêmio' },
  { id: 'veredito', label: 'Fechando o veredito', detail: 'Juntando tudo numa resposta simples' },
] as const;

export const ANALYSIS_STEP_MS = 380;

export function AnalyzingOverlay({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const doneRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      // Fora do efeito síncrono: o lint (react-hooks/set-state-in-effect)
      // proíbe chamar o onDone (que muda estado no pai) dentro do efeito.
      const t = window.setTimeout(onDone, 0);
      return () => window.clearTimeout(t);
    }
    const timer = window.setInterval(() => {
      setStep((s) => {
        if (s + 1 >= ANALYSIS_STEPS.length) {
          window.clearInterval(timer);
          if (!doneRef.current) {
            doneRef.current = true;
            window.setTimeout(onDone, 320);
          }
          return s;
        }
        return s + 1;
      });
    }, ANALYSIS_STEP_MS);
    return () => window.clearInterval(timer);
    // onDone é estável (useCallback no pai).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = Math.min(100, ((step + 1) / ANALYSIS_STEPS.length) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/95 p-4"
      role="status"
      aria-live="polite"
      aria-label="Checando a mensagem"
      data-estado="carregando"
    >
      <div className="w-full max-w-md">
        {/* Radar: o escaneamento acontecendo */}
        <div className="scan-radar mx-auto" aria-hidden="true">
          <div className="scan-ring" />
          <div className="scan-sweep" />
          <span className="scan-shield">🛡</span>
        </div>

        <h2 className="font-display mt-6 text-center text-3xl font-extrabold tracking-tight text-white">
          CHECANDO…
        </h2>
        <p className="mt-1 text-center text-sm text-white/70">
          Estou olhando cada pedacinho da mensagem — já, já te digo.
        </p>

        {/* Barra de progresso */}
        <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-alert-600 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Etapas */}
        <ul className="mt-6 space-y-3">
          {ANALYSIS_STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li
                key={s.id}
                className={`flex items-center gap-3 rounded-2xl p-3 transition-all duration-300 ${
                  active ? 'bg-white/10 ring-1 ring-white/25' : done ? 'opacity-70' : 'opacity-40'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                    done ? 'bg-safe-600 text-white' : active ? 'bg-alert-600 text-white' : 'bg-white/20 text-white'
                  }`}
                >
                  {done ? '✓' : i + 1}
                </span>
                <span>
                  <span className="block text-base font-bold text-white">{s.label}</span>
                  <span className="block text-xs text-white/60">{s.detail}</span>
                </span>
                {active && <span className="scan-dots ml-auto text-white/80" aria-hidden="true">•••</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
