// Estados da UI (A95) — guarda; exercício real no qa-visual (CI).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const html = readFileSync('index.html', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
const qa = JSON.parse(readFileSync('scripts/qa-visual.json', 'utf8'));
describe('estados-ui: carregando, vazio, erro', () => {
  it('carregando: skeleton no #root + overlay de análise', () => {
    expect(html).toContain('data-estado="carregando"');
    expect(qa.estados.bloquear.length).toBeGreaterThan(0);
  });
  it('vazio: histórico sem verificações com próxima ação', () => {
    expect(app).toContain('data-estado="vazio"');
    expect(qa.estados.vazio.esperarTexto).toContain('Nenhuma verificação');
  });
  it('erro: alerta com recuperação', () => {
    expect(app).toContain('data-estado="erro"');
    expect(qa.estados.erro.esperarTexto).toContain('chave gratuita');
  });
});
