import { describe, expect, it, vi } from 'vitest';
import {
  checkPhishTank,
  checkReputation,
  checkSafeBrowsing,
} from '../reputation';

const okJson = (data: unknown) =>
  Promise.resolve(new Response(JSON.stringify(data), { status: 200 }));

describe('Google Safe Browsing (mock de fetch)', () => {
  it('retorna flagged quando a API marca o URL', async () => {
    let capturedBody = '';
    const fetchFn = vi.fn((_url: unknown, init?: RequestInit) => {
      capturedBody = String(init?.body ?? '');
      return okJson({ matches: [{ threatType: 'SOCIAL_ENGINEERING' }] });
    });
    const result = await checkSafeBrowsing('http://accdntlm.site/x', 'chave-teste', fetchFn);
    expect(result?.flagged).toBe(true);
    expect(result?.provider).toBe('Google Safe Browsing');
    // Só o URL vai no body — nunca o texto da mensagem.
    const body = JSON.parse(capturedBody);
    // Sem caminho (auditoria 13/12): só esquema + host saem do aparelho.
    expect(body.threatInfo.threatEntries).toEqual([{ url: 'http://accdntlm.site/' }]);
  });

  it('retorna não marcado quando não há matches', async () => {
    const fetchFn = vi.fn(() => okJson({}));
    const result = await checkSafeBrowsing('https://tim.com.br', 'chave-teste', fetchFn);
    expect(result?.flagged).toBe(false);
  });

  it('retorna null quando a API falha (fail-closed: usa só heurística local)', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response('erro', { status: 500 })));
    const result = await checkSafeBrowsing('http://accdntlm.site', 'chave-teste', fetchFn);
    expect(result).toBeNull();
  });

  it('retorna null quando a rede falha', async () => {
    const fetchFn = vi.fn(() => Promise.reject(new Error('offline')));
    const result = await checkSafeBrowsing('http://accdntlm.site', 'chave-teste', fetchFn);
    expect(result).toBeNull();
  });
});

describe('PhishTank (mock de fetch)', () => {
  it('retorna flagged quando o URL está na base', async () => {
    const fetchFn = vi.fn(() =>
      okJson({ results: { in_database: true, valid: true, verified: true } }),
    );
    const result = await checkPhishTank('http://accdntlm.site', 'chave-teste', fetchFn);
    expect(result?.flagged).toBe(true);
    expect(result?.provider).toBe('PhishTank');
  });

  it('retorna não marcado quando não está na base', async () => {
    const fetchFn = vi.fn(() => okJson({ results: { in_database: false } }));
    const result = await checkPhishTank('https://tim.com.br', 'chave-teste', fetchFn);
    expect(result?.flagged).toBe(false);
  });
});

describe('checkReputation', () => {
  it('não chama nada quando desligado (padrão)', async () => {
    const fetchFn = vi.fn(() => okJson({}));
    const { findings, unavailable } = await checkReputation(
      ['http://accdntlm.site'],
      { enabled: false, provider: 'safebrowsing', apiKey: 'x' },
      fetchFn,
    );
    expect(findings).toHaveLength(0);
    expect(unavailable).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('não chama nada sem chave', async () => {
    const fetchFn = vi.fn(() => okJson({}));
    const { findings } = await checkReputation(
      ['http://accdntlm.site'],
      { enabled: true, provider: 'safebrowsing', apiKey: '   ' },
      fetchFn,
    );
    expect(findings).toHaveLength(0);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('marca unavailable quando a API não responde', async () => {
    const fetchFn = vi.fn(() => Promise.reject(new Error('offline')));
    const { findings, unavailable } = await checkReputation(
      ['http://accdntlm.site'],
      { enabled: true, provider: 'safebrowsing', apiKey: 'x' },
      fetchFn,
    );
    expect(findings).toHaveLength(0);
    expect(unavailable).toBe(true);
  });

  it('checa no máximo 3 URLs', async () => {
    const fetchFn = vi.fn(() => okJson({}));
    await checkReputation(
      ['https://a.com', 'https://b.com', 'https://c.com', 'https://d.com', 'https://e.com'],
      { enabled: true, provider: 'safebrowsing', apiKey: 'x' },
      fetchFn,
    );
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });
});
