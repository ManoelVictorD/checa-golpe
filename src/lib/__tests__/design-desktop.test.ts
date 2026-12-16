/** Regressão design 16/12/2026: coluna estreita central com vazio
 * enorme dos lados no desktop. Largura max-w-6xl e painel lateral. */
import { describe, expect, it } from 'vitest';
import app from '../../App.tsx?raw';

describe('design: desktop aproveitado', () => {
  it('sem coluna estreita max-w-2xl', () => {
    expect(app).not.toContain('max-w-2xl');
    expect(app).toContain('max-w-6xl');
  });
  it('painel lateral de sinais presente', () => {
    expect(app).toContain('Sinais que entregam o golpe');
  });
});
