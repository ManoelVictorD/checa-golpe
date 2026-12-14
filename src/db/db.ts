/**
 * Banco local do Checa-Golpe — Dexie (IndexedDB), tudo no aparelho.
 *
 * O que fica salvo: o histórico de verificações (o texto colado, o veredito
 * e a data) e as configurações (chave de reputação, se o usuário ligar).
 * Nada sai do aparelho: não há servidor, não há conta, não há sincronização.
 * O usuário apaga o histórico quando quiser (botão na tela de Histórico)
 * e a poda automática limita a retenção (ver MAX_HISTORICO/RETENCAO_MS).
 *
 * Privacidade (LGPD): o texto colado pode conter dado pessoal de terceiros
 * (a mensagem do golpe). Por isso o histórico é local, apagável, e o app
 * nunca envia o texto para lugar nenhum — nem para a checagem de reputação
 * (só o URL vai para a API pública, e só se o usuário ligar).
 */

import Dexie, { type EntityTable } from 'dexie';
import type { Verdict } from '../lib/analyze';

export interface CheckRecord {
  id?: number;
  /** Texto colado pelo usuário (só local). */
  input: string;
  verdict: Verdict;
  score: number;
  /** Quantos motivos o veredito teve. */
  reasonCount: number;
  createdAt: number;
}

export interface SettingRecord {
  key: string;
  value: string;
}

class ChecaGolpeDb extends Dexie {
  checks!: EntityTable<CheckRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;

  constructor() {
    super('checa-golpe');
    this.version(1).stores({
      checks: '++id, createdAt, verdict',
      settings: 'key',
    });
  }
}

export const db = new ChecaGolpeDb();

/**
 * Retenção do histórico (A10/LGPD, auditoria 14/12/2026): o texto colado
 * pode conter dado pessoal de terceiros, então o histórico não cresce para
 * sempre — poda automática mantém no máximo as 200 verificações mais
 * recentes e nenhuma com mais de 90 dias. Apagar manual continua existindo.
 */
export const MAX_HISTORICO = 200;
export const RETENCAO_MS = 90 * 24 * 60 * 60 * 1000;

/** IDs a apagar, dada a lista (id + data) e o instante atual. Puro/testável. */
export function selecionarIdsParaPoda(
  registros: Array<{ id: number; createdAt: number }>,
  agora: number,
  maximo: number = MAX_HISTORICO,
  retencaoMs: number = RETENCAO_MS,
): number[] {
  const ordenados = [...registros].sort((a, b) => b.createdAt - a.createdAt);
  const limiteData = agora - retencaoMs;
  return ordenados
    .filter((r, indice) => indice >= maximo || r.createdAt < limiteData)
    .map((r) => r.id);
}

export async function podarHistorico(agora: number = Date.now()): Promise<void> {
  const registros = await db.checks
    .orderBy('createdAt')
    .reverse()
    .toArray()
    .then((linhas) =>
      linhas
        .filter((l): l is CheckRecord & { id: number } => l.id !== undefined)
        .map((l) => ({ id: l.id, createdAt: l.createdAt })),
    );
  const ids = selecionarIdsParaPoda(registros, agora);
  if (ids.length > 0) await db.checks.bulkDelete(ids);
}

export async function saveCheck(record: Omit<CheckRecord, 'id'>): Promise<number> {
  const id = await db.checks.add(record);
  if (id === undefined) throw new Error('Falha ao salvar a verificação no histórico local.');
  await podarHistorico(record.createdAt);
  return id;
}

export async function listChecks(limit = 50): Promise<CheckRecord[]> {
  return db.checks.orderBy('createdAt').reverse().limit(limit).toArray();
}

export async function deleteCheck(id: number): Promise<void> {
  await db.checks.delete(id);
}

export async function clearHistory(): Promise<void> {
  await db.checks.clear();
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.settings.get(key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value });
}
