// Revelação do veredito — o veredito ganha a tela inteira.
//
// O escudo 3D entra com um pulso, o título aparece grande, o medidor conta
// de 0 até a pontuação e os motivos chegam em cascata. A imersão serve à
// clareza: o veredito continua gigante, óbvio e em linguagem simples.
// Fechar (botão, Escape ou "Checar outra mensagem") volta ao formulário,
// onde o cartão do veredito continua visível.
import { useEffect, useRef } from 'react';
import type { AnalysisResult } from '../lib/analyze';
import { VerdictCard } from './VerdictCard';

const BACKDROP: Record<string, string> = {
  golpe: 'bg-alert-600/95',
  suspeito: 'bg-warn-700/95',
  seguro: 'bg-safe-600/95',
};

export function VerdictReveal({
  result,
  reputationUnavailable,
  onCopy,
  copied,
  onNewCheck,
  onClose,
}: {
  result: AnalysisResult;
  reputationUnavailable: boolean;
  onCopy: () => void;
  copied: boolean;
  onNewCheck: () => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    // Trava a rolagem do fundo enquanto o veredito está na tela.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className={`verdict-reveal fixed inset-0 z-50 overflow-y-auto ${BACKDROP[result.verdict]}`}
      role="dialog"
      aria-modal="true"
      aria-label="Resultado da checagem"
    >
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col px-4 py-4">
        <div className="flex justify-end">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/20 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/40 transition hover:bg-white/30 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60 active:scale-95"
          >
            ✕ Fechar
          </button>
        </div>
        <div className="flex flex-1 items-start">
          <VerdictCard
            result={result}
            reputationUnavailable={reputationUnavailable}
            onCopy={onCopy}
            copied={copied}
            onNewCheck={() => {
              onNewCheck();
              onClose();
            }}
            immersive
          />
        </div>
        <p className="mt-3 pb-2 text-center text-xs text-white/70">
          O veredito também está salvo no seu histórico, só no seu aparelho.
        </p>
      </div>
    </div>
  );
}
