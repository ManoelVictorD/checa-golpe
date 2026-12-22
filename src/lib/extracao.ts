/**
 * Extração de links da mensagem colada, com confiança, origem e
 * revisão por campo (A165). Módulo próprio para o motor de análise
 * não virar monolito (teto de 800 linhas por arquivo em src).
 */

/**
 * Campo extraído da mensagem colada, com confiança e origem rastreáveis
 * (A165): cada link extraído registra de onde veio (documento de origem
 * e posição no texto) e com que confiança foi reconhecido como link.
 * Abaixo do limiar declarado, o campo é marcado `nao_confirmado` para
 * revisão humana, nunca tratado como fato confirmado.
 */
export interface CampoExtraido {
  campo: 'url';
  valor: string;
  /** Confiança da extração, 0 a 1 (esquema explícito > www. > domínio nu). */
  confianca: number;
  origem: {
    documento: 'mensagem-colada';
    /** Posição inicial do valor no texto analisado. */
    posicaoInicio: number;
    /** Posição final (exclusiva) do valor no texto analisado. */
    posicaoFim: number;
  };
  /** `confirmado` no limiar ou acima; abaixo, exige revisão. */
  revisao: 'confirmado' | 'nao_confirmado';
}

/** Limiar de confiança da extração: abaixo dele, revisão humana. */
export const LIMIAR_CONFIANCA_EXTRACAO = 0.8;

/** Extrai URLs do texto: com esquema, com www. ou domínio nu (ex.: accdntlm.site). */
const URL_WITH_SCHEME = /https?:\/\/[^\s<>"'()[\]{}]+/gi;
/**
 * Literal IPv6 entre colchetes (ex.: https://[2001:db8::1]/login). O padrão
 * com esquema exclui `[` e `]`, então o literal IPv6 precisa do padrão
 * próprio — sem ele, o link nem é extraído e o IP passa batido.
 */
// O `.` dentro dos colchetes cobre o IPv4-mapeado ([::ffff:127.0.0.1]) —
// gap 3.1: sem ele o link nem era extraído e o veredito saía "seguro".
// Userinfo opcional antes do colchete (truque do "@" com IPv6).
const URL_IPV6 = /https?:\/\/(?:[^@\s/]+@)?\[[0-9a-fA-F:.]+\](?::\d+)?(?:\/[^\s<>"'()[\]{}]*)?/gi;
const URL_WWW = /(?:^|[\s(])www\.[^\s<>"'()[\]{}]+/gi;
const BARE_DOMAIN =
  /(?:^|[\s("'])((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|br|site|xyz|top|click|online|buzz|live|fun|icu|sbs|quest|monster|cyou|work|tk|ml|ga|cf|gq|info|io|me|app|dev|shop|store|link|pro|vip|club|world|today|news|info|biz|us|uk|de|fr|es|pt|it|nl|ru|cn|jp|kr|au|ca|mx|ar|cl|co|pe|uy|py|bo|ve|ec|ly|gd|cc|gy|id|at|gl|st|vc|gg|ai|in|is|to|be|sh)\b(?:\/[^\s<>"'()[\]{}]*)?)/gi;

/**
 * Truque do "@" SEM esquema (auditoria 13/12): `nubank.com.br@evil.example`
 * extraía só `nubank.com.br` (a parte falsa, confiável) e saía "seguro".
 * O token inteiro entra na análise — inspectUrl separa usuário/host e o
 * sinal hasUserinfoTrick dispara. Exige domínio dos dois lados do "@"
 * para e-mail comum (contato@empresa.com.br) não virar link.
 */
const BARE_AT_TRICK =
  /(?:^|[\s("'])((?:[a-z0-9-]+\.)+[a-z]{2,}@[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>"'()[\]{}]*)?)/gi;

function cleanUrlToken(raw: string): string {
  // Remove pontuação final que faz parte da frase, não do link. Se o token
  // tem colchete (literal IPv6), o `]` final faz parte do endereço e não é
  // removido — sem isso, `https://[2001:db8::1]` perderia o `]` e viraria
  // um endereço inválido.
  const trailing = raw.includes('[') ? /[.,;:!?)}'"”’]+$/g : /[.,;:!?)\]}'"”’]+$/g;
  return raw.replace(trailing, '').replace(/^[(["'“‘]+/g, '');
}

export function extractUrls(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const cleaned = cleanUrlToken(raw.trim());
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push(cleaned);
  };
  for (const m of text.matchAll(URL_IPV6)) push(m[0]);
  for (const m of text.matchAll(URL_WITH_SCHEME)) push(m[0]);
  for (const m of text.matchAll(URL_WWW)) push(m[0].trim());
  const atTricks: string[] = [];
  for (const m of text.matchAll(BARE_AT_TRICK)) {
    atTricks.push(m[1].toLowerCase());
    push(m[1]);
  }
  for (const m of text.matchAll(BARE_DOMAIN)) {
    // A parte falsa (antes do @) e o host real já entraram no token
    // inteiro — não duplicar como domínio solto (a falsa é "confiável").
    const bare = m[1].toLowerCase();
    if (atTricks.some((t) => t.startsWith(`${bare}@`) || t.split('@')[1]?.startsWith(bare))) continue;
    push(m[1]);
  }
  return found;
}

/**
 * Extração com proveniência (A165): os mesmos links de `extractUrls`,
 * cada um como campo com confiança, origem (documento e posição no
 * texto) e marca de revisão. Link com esquema explícito é extração
 * quase certa; domínio nu pode ser texto comum, fica abaixo do limiar
 * e sai como `nao_confirmado` para revisão, sem virar fato.
 */
export function extrairCamposComOrigem(text: string): CampoExtraido[] {
  return extractUrls(text).map((valor) => {
    const posicaoInicio = text.indexOf(valor);
    const confianca = /^https?:\/\//i.test(valor)
      ? 0.99
      : /^www\./i.test(valor)
        ? 0.9
        : 0.6;
    return {
      campo: 'url',
      valor,
      confianca,
      origem: {
        documento: 'mensagem-colada',
        posicaoInicio,
        posicaoFim: posicaoInicio + valor.length,
      },
      revisao:
        confianca >= LIMIAR_CONFIANCA_EXTRACAO ? 'confirmado' : 'nao_confirmado',
    };
  });
}

