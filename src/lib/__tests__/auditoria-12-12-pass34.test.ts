import { describe, expect, it, vi } from 'vitest';
import { analyze, extractUrls, inspectUrl, registrableDomain } from '../analyze';
import { checkSafeBrowsing, sanitizeUrlForReputation } from '../reputation';

// Regressões da auditoria 12/12, passadas 3/4 (gaps 3.1–3.5).

describe('gap 3.1 — IPv6 mapeado e localhost não somem', () => {
  it('extrai e marca https://[::ffff:127.0.0.1]/login', () => {
    const urls = extractUrls('acesse https://[::ffff:127.0.0.1]/login agora');
    expect(urls.some((u) => u.includes('[::ffff:127.0.0.1]'))).toBe(true);
    const finding = inspectUrl('https://[::ffff:127.0.0.1]/login');
    expect(finding?.isIp).toBe(true);
    const result = analyze('https://[::ffff:127.0.0.1]/login');
    expect('verdict' in result && result.verdict).not.toBe('seguro');
  });

  it('http://localhost:8080/login não é "seguro"', () => {
    const finding = inspectUrl('http://localhost:8080/login');
    expect(finding?.isInternalHost).toBe(true);
    const result = analyze('http://localhost:8080/login');
    expect('verdict' in result && result.verdict).not.toBe('seguro');
  });

  it('https://intranet/login (nome interno) é sinalizado', () => {
    expect(inspectUrl('https://intranet/login')?.isInternalHost).toBe(true);
    expect(inspectUrl('https://tim.com.br/planos')?.isInternalHost).toBe(false);
  });
});

describe('gap 3.2 — truque do "@" só com senha', () => {
  it('truque do @ só com senha é detectado', () => {
    const url = 'https://' + ':senha@' + 'exemplo.com/login'; // montada: não é credencial
    expect(inspectUrl(url)?.hasUserinfoTrick).toBe(true);
    const result = analyze(url);
    expect('verdict' in result && result.verdict).not.toBe('seguro');
  });
});

describe('gap 3.3 — reputação sem vazar token nem chave', () => {
  it('sanitizeUrlForReputation remove userinfo, caminho, query e fragmento', () => {
    expect(
      sanitizeUrlForReputation('https://' + 'user:pass@' + 'exemplo.com/reset?token=abc#frag'),
    ).toBe('https://exemplo.com/');
    expect(sanitizeUrlForReputation('não é url')).toBeNull();
  });

  it('Safe Browsing: chave em header e URL limpo no corpo', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    const fetchFn = vi.fn((url: unknown, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedInit = init;
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });
    await checkSafeBrowsing(
      'https://exemplo.com/reset?token=segredo',
      'chave-teste',
      fetchFn as typeof fetch,
    );
    expect(capturedUrl).not.toContain('chave-teste');
    expect(capturedUrl).not.toContain('key=');
    const headers = capturedInit?.headers as Record<string, string>;
    expect(headers['X-Goog-Api-Key']).toBe('chave-teste');
    expect(String(capturedInit?.body)).not.toContain('segredo');
    expect(String(capturedInit?.body)).toContain('https://exemplo.com/');
    expect(String(capturedInit?.body)).not.toContain('/reset');
  });
});

describe('gap 3.4/extra — rótulo gigante e sufixo público', () => {
  it('host com rótulo gigante não trava nem vira "seguro" por http', () => {
    const result = analyze(`http://${'a'.repeat(19000)}.com/login`);
    expect('verdict' in result && result.verdict).not.toBe('seguro');
  });

  it('registrableDomain trata co.uk e github.io', () => {
    expect(registrableDomain('www.evil.co.uk')).toBe('evil.co.uk');
    expect(registrableDomain('golpe.github.io')).toBe('golpe.github.io');
    expect(registrableDomain('www.tim.com.br')).toBe('tim.com.br');
  });
});
