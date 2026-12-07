import type { Verdict } from '../lib/analyze';

/** Escudo do veredito — o motivo visual do app. Vermelho = golpe, âmbar = suspeito, verde = seguro. */
export function Shield({ verdict, size = 120 }: { verdict: Verdict; size?: number }) {
  const colors: Record<Verdict, { bg: string; fg: string }> = {
    golpe: { bg: '#b91c1c', fg: '#ffffff' },
    suspeito: { bg: '#b45309', fg: '#ffffff' },
    seguro: { bg: '#15803d', fg: '#ffffff' },
  };
  const { bg, fg } = colors[verdict];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={
        verdict === 'golpe'
          ? 'Escudo vermelho: é golpe'
          : verdict === 'suspeito'
            ? 'Escudo âmbar: suspeito'
            : 'Escudo verde: parece seguro'
      }
    >
      <path
        d="M60 6 L104 22 V62 C104 90 84 108 60 114 C36 108 16 90 16 62 V22 Z"
        fill={bg}
      />
      <path
        d="M60 12 L98 26 V62 C98 86 81 102 60 108 C39 102 22 86 22 62 V26 Z"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.35"
        strokeWidth="2"
      />
      {verdict === 'seguro' ? (
        <path
          d="M40 62 L55 77 L82 46"
          fill="none"
          stroke={fg}
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : verdict === 'suspeito' ? (
        <>
          <line x1="60" y1="38" x2="60" y2="70" stroke={fg} strokeWidth="9" strokeLinecap="round" />
          <circle cx="60" cy="86" r="5.5" fill={fg} />
        </>
      ) : (
        <>
          <line x1="44" y1="44" x2="76" y2="76" stroke={fg} strokeWidth="9" strokeLinecap="round" />
          <line x1="76" y1="44" x2="44" y2="76" stroke={fg} strokeWidth="9" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** Escudo pequeno do logotipo. */
export function LogoShield({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Checa-Golpe">
      <path
        d="M60 6 L104 22 V62 C104 90 84 108 60 114 C36 108 16 90 16 62 V22 Z"
        fill="#b91c1c"
      />
      <path
        d="M42 62 L56 76 L80 48"
        fill="none"
        stroke="#ffffff"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
