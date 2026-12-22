/**
 * Motor de análise do Checa-Golpe — 100% local, sem rede, sem servidor.
 *
 * O que ele faz: recebe o texto colado (link, mensagem de WhatsApp/SMS ou
 * e-mail), extrai os links, aplica heurísticas de LINK e de TEXTO e devolve
 * um veredito (é golpe / suspeito / parece seguro) com os motivos em
 * linguagem simples e a orientação do que fazer.
 *
 * O que ele NÃO faz (limite honesto): não prova que algo é seguro — um
 * golpe novo, bem escrito e num domínio novo pode passar. O veredito
 * "parece seguro" significa "não encontrei sinais de golpe", não "garantido".
 * A checagem de reputação online (Google Safe Browsing / PhishTank) é
 * opcional, desligada por padrão e vive em `reputation.ts`.
 *
 * Segurança da entrada (A9/A10): tamanho máximo, normalização de Unicode,
 * nenhuma execução do conteúdo — o texto é tratado como dado, nunca como
 * código, e a interface o exibe escapado (React).
 */

import {
  BRANDS,
  CRITICAL_DATA_REQUESTS,
  DATA_REQUEST_SIGNALS,
  DELIVERY_SIGNALS,
  PRIZE_SIGNALS,
  SUSPICIOUS_TLDS,
  TRUSTED_DOMAINS,
  URGENCY_SIGNALS,
  URL_SHORTENERS,
  type Brand,
} from './knowledge';

/** Tamanho máximo do texto colado (A20 — limite de payload). */
export const MAX_INPUT_LENGTH = 20000;

export type Verdict = 'golpe' | 'suspeito' | 'seguro';
export type InputKind = 'link' | 'texto' | 'misto';
export type ReasonCategory = 'link' | 'texto' | 'remetente' | 'reputacao';

export interface Reason {
  id: string;
  category: ReasonCategory;
  /** Frase curta, em linguagem simples, sem jargão. */
  title: string;
  /** Explicação de uma ou duas frases: por que isso é sinal de golpe. */
  detail: string;
  /** Peso em pontos (0–100). */
  weight: number;
}

export interface UrlFinding {
  raw: string;
  host: string;
  scheme: 'http' | 'https' | 'outro';
  /** Domínio registrável (ex.: accdntlm.site, tim.com.br). */
  registrable: string;
  isIp: boolean;
  /** Endereço interno/local (localhost, *.local, nome sem domínio): nunca é site de empresa. */
  isInternalHost: boolean;
  isShortener: boolean;
  suspiciousTld: boolean;
  /** Truque do "@": tudo antes do "@" é falso, o site é o que vem depois. */
  hasUserinfoTrick: boolean;
  /** Marca que o domínio tenta imitar, se houver. */
  impersonatedBrand: Brand | null;
  isTrusted: boolean;
}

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

export interface AnalysisResult {
  verdict: Verdict;
  /** Pontuação de risco, 0 (nada suspeito) a 100 (golpe certo). */
  score: number;
  inputKind: InputKind;
  urls: UrlFinding[];
  /** Campos extraídos com confiança, origem e marca de revisão (A165). */
  extracoes: CampoExtraido[];
  reasons: Reason[];
  /** O que fazer agora, em linguagem simples, na ordem certa. */
  guidance: string[];
  /** Aviso honesto sobre o limite da análise. */
  caveat: string;
}

export interface ReputationFinding {
  provider: 'Google Safe Browsing' | 'PhishTank';
  flagged: boolean;
  detail: string;
}

/** Erro de entrada inválida — devolvido como valor, nunca lançado (A10). */
export interface InputError {
  code: 'vazio' | 'grande-demais';
  message: string;
}

/**
 * Letras de outros alfabetos que parecem latinas (homoglifos): o golpe
 * troca uma letra por uma parecida (ex.: "а" cirílico no lugar do "a")
 * para esconder palavras e marcas da comparação. Mapeadas p/ o latim
 * antes de qualquer comparação — o texto original nunca é alterado, só
 * a forma normalizada usada p/ detectar sinais.
 */
const HOMOGLYPHS: Record<string, string> = {
  // Cirílico → latim.
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ј: 'j',
  ѕ: 's', һ: 'h', ԁ: 'd', к: 'k', м: 'm', н: 'h', т: 't', в: 'b', г: 'r',
  // Grego → latim.
  α: 'a', ε: 'e', ο: 'o', ρ: 'p', ν: 'v', κ: 'k', μ: 'u', ι: 'i', χ: 'x',
  τ: 't', η: 'n', γ: 'r', ϲ: 'c',
  // Latim estendido que parece ASCII.
  ı: 'i', ſ: 's', µ: 'u',
};

/**
 * Caracteres invisíveis / de formato: zero-width, controles bidirecionais,
 * hifen suave, BOM. O golpe os coloca DENTRO de uma palavra ("bloqueado"
 * com U+200B no meio) para que a comparação não encontre o sinal.
 * Removidos na normalização.
 */
const invisibleRange = (from: number, to: number): string =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i)).join('');
const INVISIBLE_CHARS = new RegExp(
  `[${invisibleRange(0x200b, 0x200f)}${invisibleRange(0x202a, 0x202e)}${invisibleRange(0x2060, 0x2064)}${String.fromCharCode(0xfeff, 0x00ad, 0x180e)}${invisibleRange(0xfff9, 0xfffb)}]`,
  'g',
);

/** Mapeia homoglifos (cirílico/grego/latim largo) p/ o latim correspondente. */
export function dehomoglyph(text: string): string {
  return [...text]
    .map((ch) => {
      const mapped = HOMOGLYPHS[ch];
      if (mapped) return mapped;
      const code = ch.codePointAt(0) ?? 0;
      // Latim de largura total (Ａ-Ｚ, ａ-ｚ) → ASCII.
      if ((code >= 0xff21 && code <= 0xff3a) || (code >= 0xff41 && code <= 0xff5a)) {
        return String.fromCodePoint(code - 0xfee0);
      }
      return ch;
    })
    .join('');
}

/** Normaliza para comparação: minúsculas, sem acento, sem homoglifo, sem caractere invisível, espaços simples. */
export function normalize(text: string): string {
  return dehomoglyph(text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())
    .replace(INVISIBLE_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Distância de Levenshtein — para detectar typosquatting (tim → tlm, tim → tin). */
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const curr = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[n];
}

/**
 * Domínio registrável: para `sub.tim.com.br` devolve `tim.com.br`;
 * para `accdntlm.site` devolve `accdntlm.site`. Trata os segundos níveis
 * brasileiros (.com.br, .gov.br, .org.br, .net.br, .edu.br...).
 */
const BR_SECOND_LEVELS = new Set(['com', 'gov', 'org', 'net', 'edu', 'mil', 'jus', 'ind', 'agr']);

/**
 * Sufixos públicos de dois níveis fora do Brasil (auditoria 12/12, passadas
 * 3/4): sem isto, `evil.co.uk` virava registrável `co.uk` e
 * `golpe.github.io` virava `github.io` — classificação errada de domínio
 * estrangeiro/plataforma. Lista curta dos mais comuns (não é a PSL inteira).
 */
const PUBLIC_SUFFIXES_2 = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk',
  'com.au', 'net.au', 'org.au', 'co.nz', 'org.nz',
  'co.jp', 'or.jp', 'ne.jp', 'com.cn', 'com.tw', 'co.kr',
  'com.ar', 'com.co', 'com.pe', 'com.ve', 'com.mx', 'com.uy', 'com.py',
  'github.io', 'gitlab.io', 'pages.dev', 'workers.dev', 'netlify.app',
  'vercel.app', 'herokuapp.com', 'blogspot.com', 'wordpress.com',
  's3.amazonaws.com', 'firebaseapp.com', 'web.app',
]);

export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^\.+|\.+$/g, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const secondLast = parts[parts.length - 2];
  const last = parts[parts.length - 1];
  if (last === 'br' && BR_SECOND_LEVELS.has(secondLast)) {
    return parts.slice(-3).join('.');
  }
  if (PUBLIC_SUFFIXES_2.has(`${secondLast}.${last}`)) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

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

/** Analisa um URL já extraído e devolve os achados estruturados. */
export function inspectUrl(raw: string): UrlFinding | null {
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host) return null;
  // Gap 3.1: localhost/endereço interno NÃO some da análise — ele é
  // sinalizado (link de mensagem apontando para dentro da rede/do aparelho
  // nunca é site de empresa; antes o sinal http se perdia e saía "seguro").
  const isInternalHost =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home') ||
    host.endsWith('.lan') ||
    !host.includes('.');
  const registrable = registrableDomain(host);
  const tld = registrable.split('.').pop() ?? '';
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
  const isShortener = URL_SHORTENERS.has(registrable) || URL_SHORTENERS.has(host);
  const suspiciousTld = SUSPICIOUS_TLDS.has(tld);
  const isTrusted = TRUSTED_DOMAINS.has(registrable) || TRUSTED_DOMAINS.has(host);
  // Detecção de marca no endereço NORMALIZADO (homoglifo vira latim): o
  // endereço real (punycode) esconde a marca do comparador direto. A
  // checagem de "é o domínio oficial?" continua no endereço real — um
  // domínio com homoglifo NÃO é o oficial, mesmo parecendo.
  const cleanCandidate = dehomoglyph(candidate);
  let parsedClean: URL;
  try {
    parsedClean = new URL(cleanCandidate);
  } catch {
    parsedClean = parsed;
  }
  const hostClean = parsedClean.hostname.toLowerCase();
  const registrableClean = registrableDomain(hostClean);
  const impersonatedBrand = findImpersonatedBrand(
    host,
    registrable,
    hostClean,
    registrableClean,
    isTrusted,
  );
  return {
    raw,
    host,
    scheme: parsed.protocol === 'https:' ? 'https' : parsed.protocol === 'http:' ? 'http' : 'outro',
    registrable,
    isIp,
    isInternalHost,
    isShortener,
    suspiciousTld,
    // O parser de URL separa o "usuário" do endereço: se existe usuário
    // OU senha, o link usa o truque do "@" (ex.: https://tim.com.br @ accdntlm.site (userinfo, montado no teste)
    // e também o caso só com senha antes do @ — gap 3.2).
    hasUserinfoTrick: parsed.username.length > 0 || parsed.password.length > 0,
    impersonatedBrand,
    isTrusted,
  };
}

/**
 * Detecta imitação de marca: o domínio contém o nome da marca (ou parecido,
 * por Levenshtein) mas NÃO é o domínio oficial dela. Ex.: `timbrasil.site`
 * imita a TIM; `correios-entrega.top` imita os Correios; `t1m.com.br`
 * é typosquatting da TIM. Subdomínio de marca oficial não é imitação
 * (ex.: `www.tim.com.br` é a própria TIM).
 */
function findImpersonatedBrand(
  host: string,
  registrable: string,
  hostClean: string,
  registrableClean: string,
  isTrusted: boolean,
): Brand | null {
  if (isTrusted) return null;
  // Domínio oficial (ou subdomínio dele) — checado no endereço REAL: um
  // endereço com homoglifo parece o oficial, mas não é.
  for (const brand of BRANDS) {
    if (brand.officialDomains.some((d) => registrable === d || host.endsWith(`.${d}`))) {
      return null;
    }
  }
  // Imitação — checada no endereço NORMALIZADO (homoglifo vira latim).
  const hostNoTld = registrableClean.replace(/\.[a-z]{2,}$/, '');
  const labels = hostNoTld.split(/[^a-z0-9]+/).filter(Boolean);
  for (const brand of BRANDS) {
    for (const alias of brand.aliases) {
      const aliasNorm = normalize(alias).replace(/[^a-z0-9]/g, '');
      if (aliasNorm.length < 2) continue;
      for (const label of labels) {
        // Apelido curto (oi, bb, nu): só vale se for o rótulo inteiro —
        // "coisas" contém "oi" e não é a Oi.
        if (aliasNorm.length < 3) {
          if (label === aliasNorm) return brand;
          continue;
        }
        // Nome da marca dentro do domínio (timbrasil, correios-entrega).
        if (label.includes(aliasNorm) && label !== aliasNorm) return brand;
        // Nome parecido (typosquatting): distância pequena em nome curto.
        // Corte por comprimento (gap 3.4): rótulo gigante (entrada de até
        // 20 mil chars) não pode rodar Levenshtein quadrático por marca —
        // se os tamanhos diferem mais que o limiar, a distância já estourou.
        if (label.length > 63) continue;
        const diff = Math.abs(label.length - aliasNorm.length);
        if (aliasNorm.length >= 3 && diff <= 1 && levenshtein(label, aliasNorm) <= 1) return brand;
        if (aliasNorm.length >= 5 && diff <= 2 && levenshtein(label, aliasNorm) <= 2) return brand;
      }
      // Marca como subdomínio de outro domínio (tim.accdntlm.site).
      if (hostClean.split('.').slice(0, -2).includes(aliasNorm)) return brand;
    }
  }
  return null;
}

/** Conta quantos padrões de uma lista aparecem no texto normalizado. */
function matchSignals(
  normalized: string,
  signals: { pattern: string; label: string }[],
): { pattern: string; label: string }[] {
  const found: { pattern: string; label: string }[] = [];
  for (const signal of signals) {
    if (normalized.includes(normalize(signal.pattern))) found.push(signal);
  }
  return found;
}

/**
 * Analisa o texto. Devolve `InputError` quando a entrada é inválida, ou
 * o `AnalysisResult`. Nunca lança exceção para entrada malformada (A10).
 */
export function analyze(input: string): AnalysisResult | InputError {
  if (typeof input !== 'string' || input.trim().length === 0) {
    return { code: 'vazio', message: 'Cole o link ou a mensagem que você recebeu para checar.' };
  }
  if (input.length > MAX_INPUT_LENGTH) {
    return {
      code: 'grande-demais',
      message: `O texto é grande demais (limite de ${MAX_INPUT_LENGTH.toLocaleString('pt-BR')} caracteres). Cole só a mensagem suspeita.`,
    };
  }

  const text = input.trim();
  const normalized = normalize(text);
  const rawUrls = extractUrls(text);
  const urls: UrlFinding[] = rawUrls
    .map((u) => inspectUrl(u))
    .filter((u): u is UrlFinding => u !== null);

  const hasLink = urls.length > 0;
  const textNoSpace = text.replace(/\s+/g, '');
  const longestUrl = rawUrls.reduce((max, u) => Math.max(max, u.replace(/\s+/g, '').length), 0);
  const onlyLink = hasLink && textNoSpace.length <= longestUrl + 10;
  const inputKind: InputKind = hasLink ? (onlyLink ? 'link' : 'misto') : 'texto';

  const reasons: Reason[] = [];
  let score = 0;
  const add = (reason: Reason) => {
    reasons.push(reason);
    score += reason.weight;
  };

  // ---- Heurísticas de LINK ----
  for (const url of urls) {
    if (url.scheme === 'http') {
      add({
        id: `http-${url.registrable}`,
        category: 'link',
        title: `O link usa http, sem o "s" de seguro (${url.registrable})`,
        detail:
          'Site sério usa https (com cadeado). Link só com http não protege o que você digita — e golpe quase sempre é http.',
        weight: 30,
      });
    }
    if (url.isIp) {
      add({
        id: `ip-${url.registrable}`,
        category: 'link',
        title: 'O link é só um número, não um nome de site',
        detail:
          'Site de empresa mostra o nome dela no endereço. Link que é só número (ex.: 192.168.0.1) esconde quem está por trás.',
        weight: 30,
      });
    }
    if (url.isInternalHost) {
      add({
        id: `interno-${url.registrable}`,
        category: 'link',
        title: 'O link aponta para um endereço interno, não para um site',
        detail:
          'Endereço como localhost ou nome de rede interna não é site de empresa — é o próprio aparelho ou a rede de casa/empresa. Link de mensagem assim é truque.',
        weight: 30,
      });
    }
    if (url.impersonatedBrand) {
      add({
        id: `typo-${url.registrable}`,
        category: 'link',
        title: `O endereço imita ${url.impersonatedBrand.name}, mas não é o site oficial`,
        detail: `O site verdadeiro de ${url.impersonatedBrand.name} é ${url.impersonatedBrand.officialDomains[0]}. Este endereço é parecido de propósito para enganar quem lê rápido.`,
        weight: 40,
      });
    }
    if (url.suspiciousTld) {
      add({
        id: `tld-${url.registrable}`,
        category: 'link',
        title: `O final do endereço (.${url.registrable.split('.').pop()}) é muito usado em golpes`,
        detail:
          'Terminações como .site, .xyz e .top são baratas e quase sem verificação — por isso golpe usa tanto. Site de empresa grande quase nunca termina assim.',
        weight: 30,
      });
    }
    if (url.isShortener) {
      add({
        id: `short-${url.registrable}`,
        category: 'link',
        title: 'O link está encurtado e esconde para onde vai',
        detail:
          'Encurtador esconde o endereço de verdade. Empresa séria manda o link dela, aberto, para você ver antes de clicar.',
        weight: 30,
      });
    }
    if (url.hasUserinfoTrick) {
      add({
        id: `at-${url.registrable}`,
        category: 'link',
        title: 'O link tem um "@" no meio — truque para enganar',
        detail:
          'Tudo antes do "@" é falso: o site de verdade é o que vem depois. Golpe usa isso para fingir que é outro site.',
        // 30 = suspeito sozinho, como os outros sinais fortes de link
        // (http/IP/encurtador): truque do "@" nunca é endereço legítimo.
        weight: 30,
      });
    }
    const hyphens = (url.registrable.match(/-/g) ?? []).length;
    if (hyphens >= 3) {
      add({
        id: `hyphen-${url.registrable}`,
        category: 'link',
        title: 'O endereço tem traços demais',
        detail:
          'Endereço de empresa é curto e simples. Muitos traços (ex.: tim-regularize-agora-seguro) é típico de endereço criado para um golpe só.',
        weight: 10,
      });
    }
    // Letra fora do ASCII (homoglifo) ou punycode: o endereço usa letra
    // disfarçada de outro alfabeto. Checado por code point, não por regex
    // com faixa de controle (o ESLint barra \x00 em regex).
    const hasNonAscii = [...url.host].some((ch) => (ch.codePointAt(0) ?? 0) > 127);
    if (/xn--/.test(url.host) || hasNonAscii) {
      add({
        id: `puny-${url.registrable}`,
        category: 'link',
        title: 'O endereço usa letras estranhas ou disfarçadas',
        detail:
          'Golpe troca letras por parecidas de outro alfabeto (ex.: "а" cirílico no lugar do "a"). A olho nu parece o site certo — mas não é.',
        weight: 25,
      });
    }
    if (url.host.split('.').length >= 4) {
      add({
        id: `sub-${url.registrable}`,
        category: 'link',
        title: 'O endereço tem partes demais antes do nome principal',
        detail:
          'Quando o nome da empresa aparece no começo e o endereço continua (ex.: tim.alguma-coisa.site), o site de verdade é o final — e não é a empresa.',
        weight: 10,
      });
    }
  }

  // Esquema perigoso colado na mensagem (auditoria 13/12): javascript:,
  // data:text/html, file:///, intent:// não são link de empresa — no
  // mínimo suspeito. Espaços/invisíveis removidos antes (navegador ignora
  // tab/quebra dentro do esquema: "java\tscript:" executa igual).
  const compacto = normalize(text).replace(/\s+/g, '');
  if (/(?:javascript|vbscript):/.test(compacto) ||
      /data:(?:text\/html|application\/|image\/svg)/.test(compacto) ||
      /file:\/\//.test(compacto) ||
      /intent:\/\//.test(compacto)) {
    add({
      id: 'esquema-perigoso',
      category: 'link',
      title: 'A mensagem traz um endereço que executa código ou abre o aparelho',
      detail:
        'Endereço começando com javascript:, data:, file: ou intent: não é site de empresa — é truque para executar código ou abrir aplicativo/arquivo do seu aparelho. Não toque.',
      weight: 30,
    });
  }

  // ---- Heurísticas de TEXTO ----
  const urgency = matchSignals(normalized, URGENCY_SIGNALS);
  if (urgency.length > 0) {
    const labels = [...new Set(urgency.map((u) => u.label))].slice(0, 3);
    add({
      id: 'urgencia',
      category: 'texto',
      title: `A mensagem mete medo e pressa (${labels.join('; ')})`,
      detail:
        'Golpe sempre tem pressa: "bloqueado", "último aviso", "regularize agora". A pressa é para você clicar sem pensar. Empresa séria não ameaça por mensagem.',
      weight: Math.min(15 + urgency.length * 8, 35),
    });
  }

  // Pedido crítico (código de verificação, senha, CVV): nenhuma empresa
  // séria pede isso por mensagem — é golpe por si só (regra dura).
  // Entrega legitima de OTP ("seu codigo e 123456. Nao compartilhe") nao
  // e pedido: sem verbo de solicitacao e sem link, o padrao generico
  // "codigo de verificacao" nao dispara a regra dura (corpus dourado).
  const otpDelivery =
    !hasLink &&
    /seu codigo de verificacao e \d/.test(normalized) &&
    normalized.includes('nao compartilhe') &&
    !/(informe|digite|passe|envie|confirme|manda)/.test(normalized);
  const criticalRequests = otpDelivery
    ? []
    : matchSignals(normalized, CRITICAL_DATA_REQUESTS);
  const criticalDataRequest = criticalRequests.length > 0;
  if (criticalDataRequest) {
    const labels = [...new Set(criticalRequests.map((d) => d.label))].slice(0, 2);
    add({
      id: 'pede-codigo-senha',
      category: 'texto',
      title: `A mensagem pede algo que nunca se compartilha (${labels.join('; ')})`,
      detail:
        'Código de verificação, senha e código do cartão são a chave da sua conta. Empresa séria nunca pede isso por mensagem — quem pede é golpe, sempre.',
      weight: 45,
    });
  }

  const dataRequests = matchSignals(normalized, DATA_REQUEST_SIGNALS);
  if (dataRequests.length > 0) {
    const labels = [...new Set(dataRequests.map((d) => d.label))].slice(0, 3);
    add({
      id: 'pede-dados',
      category: 'texto',
      title: `A mensagem pede dado, senha ou código (${labels.join('; ')})`,
      detail:
        'Banco, operadora e governo NUNCA pedem senha, código ou dado do cartão por link de mensagem. Quem pede isso por mensagem é golpe — sempre.',
      weight: Math.min(15 + dataRequests.length * 10, 35),
    });
  }

  const prizes = matchSignals(normalized, PRIZE_SIGNALS);
  if (prizes.length > 0) {
    const labels = [...new Set(prizes.map((p) => p.label))].slice(0, 3);
    add({
      id: 'premio',
      category: 'texto',
      title: `A mensagem promete dinheiro ou prêmio fácil (${labels.join('; ')})`,
      detail:
        'Ninguém sorteia Pix, libera FGTS ou devolve dinheiro por link de WhatsApp. Prêmio que você não esperava, que pede clique, é golpe.',
      weight: Math.min(10 + prizes.length * 8, 30),
    });
  }

  const delivery = matchSignals(normalized, DELIVERY_SIGNALS);
  if (delivery.length > 0) {
    const labels = [...new Set(delivery.map((d) => d.label))].slice(0, 3);
    add({
      id: 'entrega',
      category: 'texto',
      title: `A mensagem fala de encomenda e cobra taxa (${labels.join('; ')})`,
      detail:
        'Os Correios não cobram taxa por link de mensagem para liberar encomenda. Se você não espera encomenda — ou se pedem pagamento para liberar — é golpe.',
      weight: Math.min(10 + delivery.length * 8, 30),
    });
  }

  // Saudação genérica + link = típico de disparo em massa.
  if (hasLink && /prezado cliente|prezado\(a\)|caro cliente|ola, cliente|olá, cliente/i.test(normalized)) {
    add({
      id: 'generico',
      category: 'texto',
      title: 'A mensagem chama você de "prezado cliente", sem o seu nome',
      detail:
        'Empresa que tem o seu cadastro chama você pelo nome. Golpe enviado para milhares de pessoas usa saudação genérica.',
      weight: 10,
    });
  }

  // ---- Remetente que não bate com o conteúdo ----
  const mentionedBrands = BRANDS.filter((brand) =>
    brand.aliases.some((alias) => {
      const a = normalize(alias);
      return a.length >= 3 && normalized.includes(a);
    }),
  );
  for (const brand of mentionedBrands.slice(0, 2)) {
    const urlMatchesBrand = urls.some(
      (u) =>
        u.impersonatedBrand?.name === brand.name ||
        brand.officialDomains.some((d) => u.registrable === d || u.host.endsWith(`.${d}`)),
    );
    if (hasLink && !urlMatchesBrand && urls.length > 0) {
      add({
        id: `remetente-${brand.name}`,
        category: 'remetente',
        title: `A mensagem fala de ${brand.name}, mas o link não leva ao site dela`,
        detail: `O site oficial de ${brand.name} é ${brand.officialDomains[0]}. O link desta mensagem leva para outro lugar — é o sinal mais forte de falsificação.`,
        weight: 30,
      });
    }
  }

  // ---- Veredito (fail-closed: na dúvida, suspeito — nunca "seguro" por falta de dado) ----
  score = Math.max(0, Math.min(100, score));
  let verdict: Verdict;
  if (score >= 60) verdict = 'golpe';
  else if (score >= 30) verdict = 'suspeito';
  else verdict = 'seguro';

  // Regra dura: imitação de marca + http = golpe, mesmo que a soma não chegue a 60.
  const hardScam = urls.some((u) => u.impersonatedBrand && u.scheme === 'http');
  if ((hardScam || criticalDataRequest) && verdict !== 'golpe') verdict = 'golpe';

  // Ponto a favor: domínio confiável + https + nenhum sinal de texto.
  const trustedClean =
    urls.length > 0 &&
    urls.every((u) => u.isTrusted && u.scheme === 'https') &&
    urgency.length === 0 &&
    dataRequests.length === 0 &&
    prizes.length === 0;
  if (trustedClean && verdict === 'seguro') {
    score = Math.min(score, 5);
  }

  const guidance = buildGuidance(verdict, hasLink, urls);
  const caveat =
    verdict === 'seguro'
      ? 'Não encontrei sinais de golpe nesta mensagem — mas nenhum verificador acerta sempre. Se algo parecer estranho, confirme no aplicativo oficial ou no site digitando o endereço você mesmo.'
      : 'Esta análise usa sinais conhecidos de golpe e pode errar. Na dúvida, não clique e confirme pelo canal oficial da empresa.';

  return {
    verdict,
    score,
    inputKind,
    urls,
    extracoes: extrairCamposComOrigem(text),
    reasons,
    guidance,
    caveat,
  };
}

function buildGuidance(verdict: Verdict, hasLink: boolean, urls: UrlFinding[]): string[] {
  if (verdict === 'golpe') {
    const steps = [
      'NÃO clique no link e NÃO responda a mensagem.',
      'NÃO informe senha, código, CPF ou dado do cartão — nem no link, nem respondendo.',
      'Bloqueie o remetente no WhatsApp/SMS e denuncie como spam.',
      'Se a mensagem fingia ser da sua operadora ou banco, avise a empresa pelo aplicativo oficial.',
      'Denuncie o golpe na SaferNet (safernet.org.br) — ajuda a tirar o golpe do ar.',
    ];
    if (hasLink && urls[0]) {
      steps.push(`O endereço suspeito é ${urls[0].registrable} — não digite esse endereço no navegador.`);
    }
    steps.push('Se você JÁ clicou ou digitou algum dado, veja a aba "E agora?" — lá tem o passo a passo.');
    return steps;
  }
  if (verdict === 'suspeito') {
    return [
      'NÃO clique no link por enquanto.',
      'Confirme por outro caminho: abra o aplicativo oficial da empresa ou digite o endereço oficial no navegador — nunca pelo link da mensagem.',
      'Se a empresa for real, ela vai confirmar se a mensagem é dela.',
      'Se não conseguir confirmar, trate como golpe: bloqueie o remetente e denuncie como spam.',
    ];
  }
  return [
    'Não encontrei sinais de golpe — mas continue atento.',
    'Nunca digite senha ou código em link que chegou por mensagem: abra sempre o aplicativo oficial.',
    'Se a mensagem pedir algo estranho depois, cheque de novo aqui.',
  ];
}

/** Incorpora um achado de reputação online ao resultado local (fail-closed). */
export function applyReputation(
  result: AnalysisResult,
  findings: ReputationFinding[],
): AnalysisResult {
  const flagged = findings.filter((f) => f.flagged);
  if (flagged.length === 0) return result;
  const reasons = [...result.reasons];
  let score = result.score;
  for (const f of flagged) {
    reasons.unshift({
      id: `reputacao-${f.provider}`,
      category: 'reputacao',
      title: `${f.provider} marca este endereço como perigoso`,
      detail: f.detail,
      weight: 50,
    });
    score += 50;
  }
  score = Math.min(100, score);
  const verdict: Verdict = score >= 60 ? 'golpe' : score >= 30 ? 'suspeito' : 'seguro';
  return {
    ...result,
    verdict,
    score,
    reasons,
    guidance: buildGuidance(verdict, result.urls.length > 0, result.urls),
  };
}
