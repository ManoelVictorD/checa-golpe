/**
 * Reputação online OPCIONAL — Google Safe Browsing e PhishTank.
 *
 * Desligada por padrão. Só funciona se o usuário tiver uma chave gratuita
 * e decidir ligar nas configurações. A chave fica SÓ no aparelho dele
 * (IndexedDB) e nunca vai para o código nem para servidor nosso — não
 * temos servidor.
 *
 * Privacidade: para a reputação, só esquema + host do endereço são
 * são enviados à API pública — usuário/senha, query (?token=...) e
 * fragmento são removidos antes (12/12 gap 3.3; caminho fora na 13/12), e a chave do
 * Google vai em header, nunca na query string. Nunca o texto da mensagem,
 * nunca dado pessoal. Se a checagem
 * falhar (sem internet, erro da API, timeout), o app usa só as heurísticas
 * locais e avisa (fail-closed: o erro nunca vira "seguro").
 *
 * Como conseguir a chave gratuita:
 * - Google Safe Browsing: console.cloud.google.com → criar projeto →
 *   ativar "Safe Browsing API" → criar chave de API (sem custo para o uso
 *   pessoal típico; cotas gratuitas da API).
 * - PhishTank: phishtank.org → criar conta gratuita → "Developer" →
 *   a chave aparece na página (registro gratuito).
 */

import type { ReputationFinding } from './analyze';

/**
 * Reduz o URL ao mínimo para a reputação: esquema + host, sem caminho.
 * Remove userinfo, caminho, query e fragmento (token de redefinição em
 * /redefinir/<token> não vaza para Google/PhishTank — auditoria 13/12).
 * URL inválido → null.
 */
export function sanitizeUrlForReputation(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return `${parsed.protocol}//${parsed.host}/`;
  } catch {
    return null;
  }
}

/** Teto da resposta da API de reputação (auditoria 13/12). */
export const REPUTATION_MAX_RESPONSE_BYTES = 64 * 1024;

/**
 * Lê JSON com teto de tamanho: resposta gigante (API comprometida ou
 * MITM) não estoura a memória do aparelho. Acima do teto ou JSON
 * inválido → null (fail-closed: vira "não deu para checar").
 */
async function readJsonCapped<T>(response: Response): Promise<T | null> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > REPUTATION_MAX_RESPONSE_BYTES) return null;
  if (!response.body) {
    const text = await response.text();
    if (text.length > REPUTATION_MAX_RESPONSE_BYTES) return null;
    return JSON.parse(text) as T;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > REPUTATION_MAX_RESPONSE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(merged)) as T;
}

/** Timeout da checagem online (A20 — sem travar o app). */
export const REPUTATION_TIMEOUT_MS = 10_000;

export type ReputationProvider = 'safebrowsing' | 'phishtank';

export interface ReputationSettings {
  enabled: boolean;
  provider: ReputationProvider;
  apiKey: string;
}

export const DEFAULT_REPUTATION_SETTINGS: ReputationSettings = {
  enabled: false,
  provider: 'safebrowsing',
  apiKey: '',
};

interface SafeBrowsingResponse {
  matches?: { threatType?: string; platformType?: string }[];
}

/**
 * Google Safe Browsing v4 — threatMatches:find.
 * Envia SÓ o URL. Retorna null quando não dá para checar (offline/erro).
 */
export async function checkSafeBrowsing(
  url: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<ReputationFinding | null> {
  const safeUrl = sanitizeUrlForReputation(url);
  if (safeUrl === null) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REPUTATION_TIMEOUT_MS);
  try {
    const response = await fetchFn(
      'https://safebrowsing.googleapis.com/v4/threatMatches:find',
      {
        method: 'POST',
        // Chave em header (gap 3.3): na query ela iria para log de proxy/servidor.
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
        body: JSON.stringify({
          client: { clientId: 'checa-golpe', clientVersion: '1.0.0' },
          threatInfo: {
            threatTypes: [
              'MALWARE',
              'SOCIAL_ENGINEERING',
              'UNWANTED_SOFTWARE',
              'POTENTIALLY_HARMFUL_APPLICATION',
            ],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [{ url: safeUrl }],
          },
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) return null;
    const data = await readJsonCapped<SafeBrowsingResponse>(response);
    if (data === null) return null;
    if (data.matches && data.matches.length > 0) {
      const types = [...new Set(data.matches.map((m) => m.threatType ?? 'ameaça'))].join(', ');
      return {
        provider: 'Google Safe Browsing',
        flagged: true,
        detail: `O Google já registrou este endereço como perigoso (${types}). É um banco de dados de sites maliciosos conhecidos — se ele marca, não clique.`,
      };
    }
    return { provider: 'Google Safe Browsing', flagged: false, detail: 'Não consta na lista de endereços perigosos do Google.' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface PhishTankResponse {
  results?: { in_database?: boolean; valid?: boolean; verified?: boolean };
}

/**
 * PhishTank v2 — checkurl. Envia SÓ o URL.
 * Retorna null quando não dá para checar (offline/erro).
 */
export async function checkPhishTank(
  url: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<ReputationFinding | null> {
  const safeUrl = sanitizeUrlForReputation(url);
  if (safeUrl === null) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REPUTATION_TIMEOUT_MS);
  try {
    const body = new URLSearchParams();
    body.set('url', safeUrl);
    body.set('format', 'json');
    body.set('app_key', apiKey);
    const response = await fetchFn('https://checkurl.phishtank.com/checkurl/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await readJsonCapped<PhishTankResponse>(response);
    if (data === null) return null;
    const r = data.results;
    if (r?.in_database && r.valid) {
      return {
        provider: 'PhishTank',
        flagged: true,
        detail:
          'Este endereço está na lista de phishing do PhishTank (banco comunitário de golpes conhecidos). Não clique.',
      };
    }
    return { provider: 'PhishTank', flagged: false, detail: 'Não consta na lista de phishing do PhishTank.' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Roda a checagem online para cada URL (no máximo 3, para não vazar volume). */
export async function checkReputation(
  urls: string[],
  settings: ReputationSettings,
  fetchFn: typeof fetch = fetch,
): Promise<{ findings: ReputationFinding[]; unavailable: boolean }> {
  if (!settings.enabled || !settings.apiKey.trim() || urls.length === 0) {
    return { findings: [], unavailable: false };
  }
  const check =
    settings.provider === 'phishtank' ? checkPhishTank : checkSafeBrowsing;
  const findings: ReputationFinding[] = [];
  let unavailable = false;
  for (const url of urls.slice(0, 3)) {
    const finding = await check(url, settings.apiKey.trim(), fetchFn);
    if (finding === null) {
      unavailable = true;
      continue;
    }
    findings.push(finding);
  }
  return { findings, unavailable };
}
