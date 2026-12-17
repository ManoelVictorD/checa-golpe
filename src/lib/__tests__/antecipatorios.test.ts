// Testes antecipatórios (A109): metamórfico, golden e combinatorial
// sobre o motor de análise — relações para qualquer mensagem.
import { describe, expect, it } from 'vitest';
import { analyze } from '../analyze';

function scoreDe(texto: string): number {
  const r = analyze(texto);
  if ('code' in r) throw new Error(r.message);
  return r.score;
}

describe('antecipatório metamórfico: sinal extra nunca reduz o score', () => {
  const base = 'Olá, segue o link para acompanhar seu pedido.';
  it('acrescentar urgência/ameaça não diminui o risco', () => {
    expect(scoreDe(`${base} URGENTE: sua conta será bloqueada em 24h!`)).toBeGreaterThanOrEqual(scoreDe(base));
  });
  it('acrescentar pedido de senha/código não diminui o risco', () => {
    expect(scoreDe(`${base} Informe sua senha e o código do SMS para confirmar.`)).toBeGreaterThanOrEqual(scoreDe(base));
  });
  it('score sempre dentro de 0–100', () => {
    for (const t of [base, 'http://192.168.0.1/login', 'Você ganhou um prêmio! Pague a taxa via Pix agora.']) {
      expect(scoreDe(t)).toBeGreaterThanOrEqual(0);
      expect(scoreDe(t)).toBeLessThanOrEqual(100);
    }
  });
});

describe('antecipatório golden: golpe clássico de bloqueio', () => {
  it('mensagem fixa de bloqueio com link http é veredito de golpe', () => {
    const r = analyze('TIM: Seu CPF sera bloqueado em 24h. Regularize agora: http://accdntlm.site/regularizar');
    if ('code' in r) throw new Error(r.message);
    expect(r.verdict).toBe('golpe');
    expect(r.score).toBeGreaterThanOrEqual(60);
  });
});

describe('antecipatório combinatorial: combinações de sinais', () => {
  it('todas as combinações de 3 sinais mantêm score válido', () => {
    const sinais = ['URGENTE: bloqueado em 24h!', 'Informe sua senha agora.', 'Você ganhou um prêmio, pague a taxa.'];
    for (let mascara = 0; mascara < 8; mascara++) {
      const texto = sinais.filter((_, i) => mascara & (1 << i)).join(' ') || 'Mensagem comum de trabalho.';
      const s = scoreDe(texto);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
      if (mascara & 4) {
        const sem = sinais.filter((_, i) => (mascara & (1 << i)) && i !== 2).join(' ') || 'Mensagem comum de trabalho.';
        expect(s).toBeGreaterThanOrEqual(scoreDe(sem));
      }
    }
  });
});
