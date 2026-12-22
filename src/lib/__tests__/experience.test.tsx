// Testes da experiência (nível WareTrack): escaneamento animado e
// revelação imersiva do veredito — incluindo o fallback 2D quando não há
// WebGL (jsdom não tem WebGL: o escudo 3D some e o SVG assume).
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ANALYSIS_STEPS } from '../../components/AnalyzingOverlay';
import { VerdictCard } from '../../components/VerdictCard';
import type { AnalysisResult } from '../analyze';

const GOLPE_RESULT: AnalysisResult = {
  verdict: 'golpe',
  score: 100,
  inputKind: 'misto',
  urls: [],
  extracoes: [],
  reasons: [
    {
      id: 'urgencia',
      category: 'texto',
      title: 'Pressa e medo',
      detail: 'A mensagem diz que algo será bloqueado se você não clicar agora.',
      weight: 30,
    },
  ],
  guidance: ['Não clique no link.', 'Bloqueie o remetente.'],
  caveat: 'Nenhuma análise é garantia absoluta.',
};

describe('escaneamento animado', () => {
  it('tem 4 etapas, em pt-BR, na ordem do motor de análise', () => {
    expect(ANALYSIS_STEPS.map((s) => s.id)).toEqual([
      'leitura',
      'links',
      'sinais',
      'veredito',
    ]);
    expect(ANALYSIS_STEPS[0]?.label).toBe('Lendo a mensagem');
    expect(ANALYSIS_STEPS[1]?.label).toBe('Examinando os links');
    expect(ANALYSIS_STEPS[2]?.label).toBe('Procurando sinais de golpe');
    expect(ANALYSIS_STEPS[3]?.label).toBe('Fechando o veredito');
  });
});

describe('veredito imersivo', () => {
  it('sem WebGL, usa o escudo 2D (SVG) e mantém o veredito gigante', () => {
    render(
      <VerdictCard
        result={GOLPE_RESULT}
        reputationUnavailable={false}
        onCopy={() => undefined}
        copied={false}
        onNewCheck={() => undefined}
        immersive
      />,
    );
    expect(screen.getByText('É GOLPE')).toBeInTheDocument();
    expect(screen.getByLabelText('Escudo vermelho: é golpe')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('Pressa e medo')).toBeInTheDocument();
    expect(screen.getByText('Não clique no link.')).toBeInTheDocument();
  });

  it('no modo imersivo, os motivos entram em cascata (animation-delay)', () => {
    render(
      <VerdictCard
        result={GOLPE_RESULT}
        reputationUnavailable={false}
        onCopy={() => undefined}
        copied={false}
        onNewCheck={() => undefined}
        immersive
      />,
    );
    const reason = screen.getByText('Pressa e medo').closest('li');
    expect(reason?.className).toContain('animate-rise');
    expect(reason?.style.animationDelay).toBe('200ms');
  });

  it('sem o modo imersivo, não há cascata nem animação de entrada', () => {
    const { container } = render(
      <VerdictCard
        result={GOLPE_RESULT}
        reputationUnavailable={false}
        onCopy={() => undefined}
        copied={false}
        onNewCheck={() => undefined}
      />,
    );
    expect(container.querySelector('.animate-rise')).toBeNull();
    expect(container.querySelector('.animate-pop')).toBeNull();
  });

  it('o botão de copiar continua funcionando no modo imersivo', () => {
    const onCopy = vi.fn();
    render(
      <VerdictCard
        result={GOLPE_RESULT}
        reputationUnavailable={false}
        onCopy={onCopy}
        copied={false}
        onNewCheck={() => undefined}
        immersive
      />,
    );
    screen.getByText('Copiar o resultado').click();
    expect(onCopy).toHaveBeenCalledTimes(1);
  });
});
