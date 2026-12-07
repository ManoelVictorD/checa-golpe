import { describe, expect, it } from 'vitest';
import { checkInputSchema, reputationSettingsSchema } from '../schemas';

describe('checkInputSchema (A9)', () => {
  it('aceita texto válido', () => {
    expect(checkInputSchema.safeParse('https://tim.com.br').success).toBe(true);
  });

  it('rejeita vazio e só-espaço', () => {
    expect(checkInputSchema.safeParse('').success).toBe(false);
    expect(checkInputSchema.safeParse('   ').success).toBe(false);
  });

  it('rejeita acima do limite', () => {
    expect(checkInputSchema.safeParse('a'.repeat(20_001)).success).toBe(false);
  });

  it('rejeita não-string', () => {
    expect(checkInputSchema.safeParse(123).success).toBe(false);
    expect(checkInputSchema.safeParse(null).success).toBe(false);
  });
});

describe('reputationSettingsSchema (A9)', () => {
  it('aceita configuração válida', () => {
    expect(
      reputationSettingsSchema.safeParse({
        enabled: true,
        provider: 'safebrowsing',
        // Valor fictício, só com o formato permitido (nunca uma chave real
        // nem com formato de chave de provedor — o Gitleaks barra no CI).
        apiKey: 'chave-de-teste-valida-123',
      }).success,
    ).toBe(true);
  });

  it('rejeita provider desconhecido', () => {
    expect(
      reputationSettingsSchema.safeParse({ enabled: true, provider: 'outro', apiKey: '' })
        .success,
    ).toBe(false);
  });

  it('rejeita chave com caractere suspeito (injeção via campo)', () => {
    expect(
      reputationSettingsSchema.safeParse({
        enabled: true,
        provider: 'safebrowsing',
        apiKey: 'chave"; DROP TABLE x; --',
      }).success,
    ).toBe(false);
  });

  it('rejeita chave longa demais', () => {
    expect(
      reputationSettingsSchema.safeParse({
        enabled: true,
        provider: 'phishtank',
        apiKey: 'a'.repeat(201),
      }).success,
    ).toBe(false);
  });
});
