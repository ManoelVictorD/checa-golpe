// ESP-14 (ISTQB 4.2.3, 2026-12-25): tabela de decisão de analyze.
// Condições: sinal forte somando 60 ou mais, sinal moderado de 30 a 59,
// regra dura de marca imitada ou pedido de dado crítico, domínio
// confiável limpo e entrada fora do tamanho aceito.
// Cobertura medida: 8/8 colunas viáveis executadas abaixo.
import { describe, expect, it } from 'vitest';
import { analyze, type AnalysisResult } from '../src/lib/analyze';

function veredito(entrada: string): AnalysisResult {
  const resultado = analyze(entrada);
  if ('code' in resultado) throw new Error(`Entrada recusada: ${resultado.code}`);
  return resultado;
}

describe('tabela de decisão de analyze (ESP-14)', () => {
  it('coluna 1: domínio confiável limpo é seguro', () => {
    expect(veredito('Veja os planos em https://tim.com.br/planos').verdict).toBe('seguro');
  });

  it('coluna 2: texto comum sem link é seguro', () => {
    expect(veredito('Oi, tudo bem? Me liga depois do almoço.').verdict).toBe('seguro');
  });

  it('coluna 3: urgência sem link e sem pedido de dado é suspeito', () => {
    const r = veredito('URGENTE: sua conta sera bloqueada hoje. Entre em contato com a gente.');
    expect(r.verdict).toBe('suspeito');
  });

  it('coluna 4: link encurtado sozinho é suspeito', () => {
    expect(veredito('https://bit.ly/abc123').verdict).toBe('suspeito');
  });

  it('coluna 5: soma de sinais fortes é golpe', () => {
    const r = veredito(
      'TIM: Seu CPF sera bloqueado em 24h por irregularidade cadastral. '
      + 'Regularize imediatamente para evitar o bloqueio da sua linha: '
      + 'http://accdntlm.site/tim-regularizar',
    );
    expect(r.verdict).toBe('golpe');
    expect(r.score).toBeGreaterThanOrEqual(60);
  });

  it('coluna 6: marca imitada em domínio parecido é golpe', () => {
    expect(veredito('TIM: regularize seu cadastro em https://t1m.com.br/regularizar').verdict)
      .toBe('golpe');
  });

  it('coluna 7: pedido de código de verificação sem link é golpe', () => {
    const r = veredito(
      'Ola, aqui e do suporte do WhatsApp. Detectamos atividade suspeita na sua conta. '
      + 'Envie o codigo de verificacao que chegou por SMS para confirmarmos sua identidade.',
    );
    expect(r.verdict).toBe('golpe');
  });

  it('coluna 8: entrada vazia ou gigante é recusada, sem veredito', () => {
    expect(analyze('   ')).toMatchObject({ code: 'vazio' });
    expect(analyze('a'.repeat(20001))).toMatchObject({ code: 'grande-demais' });
  });
});
