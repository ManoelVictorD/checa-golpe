// Regressões auditoria 13/12 (grupo A): encurtador nu não extraído,
// truque do @ sem esquema, frase comum de pedido de código/senha,
// esquema perigoso e reputação vazando caminho/resposta sem teto.
import { describe, expect, it, vi } from 'vitest';
import { analyze, extractUrls } from '../analyze';
import { checkSafeBrowsing, sanitizeUrlForReputation } from '../reputation';

const verdict = (t: string) => {
  const r = analyze(t);
  if ('code' in r) throw new Error(r.message);
  return r;
};

describe('encurtador sem esquema (13/12)', () => {
  it.each(['bit.ly/abc', 't.co/xyz', 'is.gd/abc', 'cutt.ly/abc', 'rb.gy/abc', 'ow.ly/abc', 's.id/abc'])(
    '%s é no mínimo suspeito',
    (link) => {
      const r = verdict(link);
      expect(r.urls.length).toBeGreaterThan(0);
      expect(r.verdict).not.toBe('seguro');
      expect(r.score).toBeGreaterThanOrEqual(30);
    },
  );
});

describe('truque do @ sem esquema (13/12)', () => {
  it('nubank.com.br@evil.example não sai seguro nem como domínio confiável', () => {
    const r = verdict('nubank.com.br@evil.example');
    expect(r.verdict).not.toBe('seguro');
    expect(r.urls).toHaveLength(1);
    expect(r.urls[0]!.hasUserinfoTrick).toBe(true);
    expect(r.urls[0]!.host).toBe('evil.example');
  });
  it('e-mail comum não vira link', () => {
    expect(extractUrls('fale com contato@empresa.com.br hoje')).toEqual([]);
  });
});

describe('pedido de código/senha em frase comum (13/12)', () => {
  it.each([
    'informe o código',
    'passe o codigo que chegou por SMS',
    'me manda o codigo',
    'confirme sua senha no link https://evil.example',
  ])('%s é golpe', (frase) => {
    expect(verdict(frase).verdict).toBe('golpe');
  });
});

describe('esquema perigoso (13/12)', () => {
  it.each([
    'javascript:alert(document.cookie)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'file:///etc/passwd',
    'intent://scan/#Intent;scheme=zxing;end',
  ])('%s é no mínimo suspeito', (link) => {
    expect(verdict(link).verdict).not.toBe('seguro');
  });
  it('data comum em frase não dispara', () => {
    expect(verdict('a reunião é na data: 13/12 às 10h').verdict).toBe('seguro');
  });
});

describe('reputação sem caminho e com teto (13/12)', () => {
  it('sanitize remove caminho, query e fragmento', () => {
    expect(sanitizeUrlForReputation('https://evil.example/redefinir/token-secreto?x=1#y'))
      .toBe('https://evil.example/');
  });
  it('resposta gigante vira null (fail-closed), sem estourar', async () => {
    const gigante = 'x'.repeat(200_000);
    const fetchFn = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ matches: [], pad: gigante }), { status: 200 })));
    expect(await checkSafeBrowsing('https://evil.example/x', 'chave', fetchFn)).toBeNull();
  });
});
