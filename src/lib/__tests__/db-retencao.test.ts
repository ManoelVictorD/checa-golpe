/**
 * Regressão 14/12/2026 (A10/LGPD): poda automática do histórico local —
 * no máximo 200 verificações e nenhuma com mais de 90 dias.
 */
import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORICO,
  RETENCAO_MS,
  selecionarIdsParaPoda,
} from '../../db/db';

const AGORA = 1_800_000_000_000;
const DIA = 24 * 60 * 60 * 1000;

describe('selecionarIdsParaPoda', () => {
  it('mantém tudo quando está dentro do teto e da retenção', () => {
    const registros = [
      { id: 1, createdAt: AGORA - DIA },
      { id: 2, createdAt: AGORA },
    ];
    expect(selecionarIdsParaPoda(registros, AGORA)).toEqual([]);
  });

  it('apaga o que passou de 90 dias, mesmo abaixo do teto', () => {
    const registros = [
      { id: 1, createdAt: AGORA - RETENCAO_MS - 1 },
      { id: 2, createdAt: AGORA - RETENCAO_MS },
      { id: 3, createdAt: AGORA },
    ];
    expect(selecionarIdsParaPoda(registros, AGORA)).toEqual([1]);
  });

  it('mantém só as 200 mais recentes', () => {
    const registros = Array.from({ length: MAX_HISTORICO + 5 }, (_, i) => ({
      id: i + 1,
      createdAt: AGORA - i * 1000,
    }));
    const ids = selecionarIdsParaPoda(registros, AGORA);
    expect(ids).toHaveLength(5);
    expect(ids).toEqual([201, 202, 203, 204, 205]);
  });

  it('lista vazia não apaga nada', () => {
    expect(selecionarIdsParaPoda([], AGORA)).toEqual([]);
  });
});
