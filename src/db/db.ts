/**
 * Banco local do Checa-Golpe — Dexie (IndexedDB), tudo no aparelho.
 *
 * O que fica salvo: o histórico de verificações (o texto colado, o veredito
 * e a data) e as configurações (chave de reputação, se o usuário ligar).
 * Nada sai do aparelho: não há servidor, não há conta, não há sincronização.
 * O usuário apaga o histórico quando quiser (botão na tela de Histórico).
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

export async function saveCheck(record: Omit<CheckRecord, 'id'>): Promise<number> {
  const id = await db.checks.add(record);
  if (id === undefined) throw new Error('Falha ao salvar a verificação no histórico local.');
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
