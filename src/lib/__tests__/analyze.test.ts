import { describe, expect, it } from 'vitest';
import {
  LIMIAR_CONFIANCA_EXTRACAO,
  analyze,
  extrairCamposComOrigem,
  extractUrls,
  inspectUrl,
  levenshtein,
  normalize,
  registrableDomain,
  type AnalysisResult,
} from '../analyze';

function verdictOf(input: string): AnalysisResult {
  const result = analyze(input);
  if ('code' in result) throw new Error(`Entrada rejeitada: ${result.code}`);
  return result;
}

describe('validação de entrada (A9/A10)', () => {
  it('rejeita texto vazio', () => {
    const result = analyze('   ');
    expect(result).toMatchObject({ code: 'vazio' });
  });

  it('rejeita texto acima do limite', () => {
    const result = analyze('a'.repeat(20_001));
    expect(result).toMatchObject({ code: 'grande-demais' });
  });

  it('aceita texto no limite', () => {
    const result = analyze('a'.repeat(20_000));
    expect('verdict' in result).toBe(true);
  });

  it('não quebra com caracteres de controle, emoji e Unicode estranho', () => {
    const result = verdictOf('TIM: sua conta foi bloqueada!!! \u0000\u0007 😱 https://tím.com.br');
    expect(result.verdict).toBeDefined();
  });

  it('não executa o conteúdo: <script> no texto é só texto', () => {
    const result = verdictOf('<script>alert("xss")</script> https://tim.com.br');
    expect(result.verdict).toBe('seguro');
    expect(result.urls[0]?.registrable).toBe('tim.com.br');
  });

  it('não quebra com entrada só de pontuação e números', () => {
    const result = verdictOf('!!! 12345 ???');
    expect(result.verdict).toBe('seguro');
  });
});

describe('extração e inspeção de URL', () => {
  it('extrai link com esquema', () => {
    expect(extractUrls('clique aqui https://accdntlm.site/x e pronto')).toContain(
      'https://accdntlm.site/x',
    );
  });

  it('extrai domínio nu (sem esquema)', () => {
    expect(extractUrls('acesse accdntlm.site/tim-regularizar')).toContain(
      'accdntlm.site/tim-regularizar',
    );
  });

  it('remove pontuação final da frase do link', () => {
    expect(extractUrls('veja em https://tim.com.br/planos. Obrigado!')).toContain(
      'https://tim.com.br/planos',
    );
  });

  it('não extrai texto comum sem TLD', () => {
    expect(extractUrls('oi, tudo bem? me liga depois')).toHaveLength(0);
  });

  it('registrableDomain trata .com.br como 3 rótulos', () => {
    expect(registrableDomain('www.tim.com.br')).toBe('tim.com.br');
    expect(registrableDomain('sub.correios.com.br')).toBe('correios.com.br');
    expect(registrableDomain('a.b.accdntlm.site')).toBe('accdntlm.site');
  });

  it('inspectUrl detecta http, IP, encurtador e TLD suspeito', () => {
    const http = inspectUrl('http://accdntlm.site/x');
    expect(http?.scheme).toBe('http');
    expect(http?.suspiciousTld).toBe(true);

    const ip = inspectUrl('https://192.168.0.10/login');
    expect(ip?.isIp).toBe(true);

    const short = inspectUrl('https://bit.ly/abc123');
    expect(short?.isShortener).toBe(true);
  });

  it('inspectUrl detecta o truque do "@"', () => {
    const trick = inspectUrl('https://' + 'tim.com.br@' + 'accdntlm.site/login');
    expect(trick?.hasUserinfoTrick).toBe(true);
    expect(trick?.host).toBe('accdntlm.site');
  });

  it('inspectUrl retorna null para URL inválida', () => {
    expect(inspectUrl('https://')).toBeNull();
    expect(inspectUrl('ht tp://x')).toBeNull();
  });

  it('levenshtein funciona', () => {
    expect(levenshtein('tim', 'tlm')).toBe(1);
    expect(levenshtein('tim', 'tim')).toBe(0);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it('normalize tira acento e caixa', () => {
    expect(normalize('BLOQUEADO ÁÉÍ')).toBe('bloqueado aei');
  });
});

describe('golpes reais — têm que dar "golpe"', () => {
  it('o golpe da TIM (06/12/2026): CPF bloqueado + accdntlm.site', () => {
    const result = verdictOf(
      'TIM: Seu CPF sera bloqueado em 24h por irregularidade cadastral. Regularize imediatamente para evitar o bloqueio da sua linha: http://accdntlm.site/tim-regularizar',
    );
    expect(result.verdict).toBe('golpe');
    expect(result.score).toBeGreaterThanOrEqual(60);
    expect(result.reasons.some((r) => r.id.startsWith('typo-') || r.id.startsWith('remetente-'))).toBe(true);
    expect(result.reasons.some((r) => r.id.startsWith('http-'))).toBe(true);
  });

  it('Correios falso: encomenda retida + taxa + .top', () => {
    const result = verdictOf(
      'CORREIOS: Sua encomenda foi retida na alfandega. Pague a taxa de R$ 12,90 para liberar a entrega: https://correios-entrega-segura.top/rastreio',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('banco falso: conta suspensa + pede senha + http', () => {
    const result = verdictOf(
      'Bradesco: Prezado cliente, sua conta foi suspensa por seguranca. Atualize seu cadastro agora e informe sua senha para evitar o encerramento: http://bradesco-seguranca.site/atualizar',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('prêmio falso: ganhou R$ 2.000 + link .xyz', () => {
    const result = verdictOf(
      'Parabens! Voce ganhou R$ 2.000,00 no sorteio de fim de ano. Para resgatar seu premio, clique no link e confirme seus dados: https://premio-facil.xyz/resgate',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('falso suporte pedindo código de verificação (sem link)', () => {
    const result = verdictOf(
      'Ola, aqui e do suporte do WhatsApp. Detectamos atividade suspeita na sua conta. Envie o codigo de verificacao que chegou por SMS para confirmarmos sua identidade.',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('typosquatting: t1m.com.br imita a TIM', () => {
    const result = verdictOf('TIM: regularize seu cadastro em https://t1m.com.br/regularizar');
    expect(result.verdict).toBe('golpe');
    expect(result.urls[0]?.impersonatedBrand?.name).toBe('TIM');
  });

  it('marca como subdomínio de domínio estranho: tim.accdntlm.site', () => {
    const result = verdictOf('Acesse tim.accdntlm.site para regularizar sua linha TIM');
    expect(result.verdict).toBe('golpe');
  });

  it('link encurtado + urgência + pedido de dados', () => {
    const result = verdictOf(
      'URGENTE: sua conta sera bloqueada hoje. Confirme seus dados agora: https://bit.ly/abc123',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('golpe de FGTS liberado', () => {
    const result = verdictOf(
      'Seu saque do FGTS foi liberado! Resgate seu valor de R$ 1.845,00 antes que expire hoje: https://fgts-saque-liberado.site/resgatar',
    );
    expect(result.verdict).toBe('golpe');
  });

  it('golpe de emprego com taxa', () => {
    const result = verdictOf(
      'Vaga aprovada! Voce foi contemplado com uma vaga de auxiliar com salario de R$ 3.500. Pague a taxa de R$ 49,90 para liberar sua contratacao: https://vagas-urgente.top/pagar',
    );
    expect(result.verdict).toBe('golpe');
  });
});

describe('conteúdo legítimo — não pode dar "golpe"', () => {
  it('site oficial da TIM, https', () => {
    const result = verdictOf('https://www.tim.com.br/para-voce/planos');
    expect(result.verdict).toBe('seguro');
    expect(result.score).toBeLessThan(30);
  });

  it('site oficial dos Correios, https', () => {
    const result = verdictOf('https://www.correios.com.br/rastreamento');
    expect(result.verdict).toBe('seguro');
  });

  it('mensagem legítima da Caixa (sem link estranho, sem pedir senha)', () => {
    const result = verdictOf(
      'CAIXA: Seu boleto vence amanha. Para pagar, use o aplicativo CAIXA ou o site caixa.gov.br. Nunca pedimos senha por mensagem.',
    );
    expect(result.verdict).toBe('seguro');
  });

  it('mensagem comum de amigo, sem link', () => {
    const result = verdictOf('Oi! Cheguei em casa, obrigada pela carona ontem. Beijos!');
    expect(result.verdict).toBe('seguro');
    expect(result.score).toBe(0);
  });

  it('link do gov.br', () => {
    const result = verdictOf('Consulte seu benefício em https://www.gov.br/pt-br/servicos');
    expect(result.verdict).toBe('seguro');
  });

  it('link de notícia legítima', () => {
    const result = verdictOf('Leia a matéria: https://www.bbc.com/portuguese/articles/abc123');
    expect(result.verdict).toBe('seguro');
  });
});

describe('casos no meio — "suspeito", nunca "seguro" por falta de dado', () => {
  it('mensagem com urgência mas sem link e sem pedido de dados', () => {
    const result = verdictOf('URGENTE: sua conta sera bloqueada hoje. Entre em contato com a gente.');
    expect(result.verdict).toBe('suspeito');
  });

  it('link encurtado sozinho, sem contexto', () => {
    const result = verdictOf('https://bit.ly/abc123');
    expect(result.verdict).toBe('suspeito');
  });

  it('domínio .site com https mas sem outros sinais', () => {
    const result = verdictOf('https://loja-nova.site/promocao');
    expect(result.verdict).toBe('suspeito');
  });

  it('link http de domínio desconhecido', () => {
    const result = verdictOf('http://exemplo-aleatorio-xyz.com/pagina');
    expect(result.verdict).toBe('suspeito');
  });
});

describe('teste adversário (A21) — tentativas de burlar o motor', () => {
  it('homoglifo: "tím" com acento não vira tim.com.br', () => {
    const result = verdictOf('Regularize em https://tím.com.br/regularizar agora, urgente');
    // O domínio com acento não é o oficial — tem que no mínimo suspeitar.
    expect(result.verdict).not.toBe('seguro');
  });

  it('punycode xn-- não passa como oficial', () => {
    const url = inspectUrl('https://xn--tm-6ia.com.br/login');
    expect(url?.isTrusted).toBe(false);
  });

  it('marca no caminho do link, não no domínio, não confunde', () => {
    const result = verdictOf('https://site-qualquer.com/tim/regularizar');
    // Não há imitação de marca no domínio; o texto não tem sinais fortes.
    expect(result.urls[0]?.impersonatedBrand).toBeNull();
  });

  it('domínio com "coisas" não é confundido com a Oi', () => {
    const url = inspectUrl('https://coisas-legais.com.br');
    expect(url?.impersonatedBrand).toBeNull();
  });

  it('entrada gigante de repetição não trava nem estoura (DoS local)', () => {
    const start = Date.now();
    const result = verdictOf(`${'bloqueado urgente senha '.repeat(500)}https://accdntlm.site`);
    expect(result.verdict).toBe('golpe');
    expect(Date.now() - start).toBeLessThan(5000);
  });

  it('muitos URLs no mesmo texto são todos analisados', () => {
    const result = verdictOf(
      'https://tim.com.br https://accdntlm.site https://bit.ly/x',
    );
    expect(result.urls).toHaveLength(3);
    expect(result.verdict).toBe('golpe');
  });

  it('texto com quebra de linha e caracteres invisíveis não esconde os sinais', () => {
    const result = verdictOf('TIM:\nSeu CPF sera\u200bbloqueado\u200bem 24h.\nhttp://accdntlm.site');
    expect(result.verdict).toBe('golpe');
  });
});

describe('orientação (guidance)', () => {
  it('golpe traz orientação de não clicar e bloquear', () => {
    const result = verdictOf('http://accdntlm.site/tim');
    expect(result.guidance[0]).toMatch(/NÃO clique/i);
    expect(result.guidance.some((g) => /Bloqueie/i.test(g))).toBe(true);
  });

  it('seguro traz orientação de continuar atento', () => {
    const result = verdictOf('https://www.tim.com.br');
    expect(result.guidance.some((g) => /atento/i.test(g))).toBe(true);
  });

  it('todo resultado traz o aviso honesto (caveat)', () => {
    const result = verdictOf('https://www.tim.com.br');
    expect(result.caveat.length).toBeGreaterThan(20);
  });
});

describe('extração com confiança, origem e revisão (A165)', () => {
  it('link com esquema: confiança alta, origem com posição exata', () => {
    const texto = 'clique em https://exemplo.com/login agora';
    const [campo] = extrairCamposComOrigem(texto);
    expect(campo).toEqual({
      campo: 'url',
      valor: 'https://exemplo.com/login',
      confianca: 0.99,
      origem: {
        documento: 'mensagem-colada',
        posicaoInicio: 10,
        posicaoFim: 35,
      },
      revisao: 'confirmado',
    });
    expect(texto.slice(campo!.origem.posicaoInicio, campo!.origem.posicaoFim))
      .toBe(campo!.valor);
  });

  it('www. fica acima do limiar; domínio nu fica nao_confirmado', () => {
    const [www] = extrairCamposComOrigem('acesse www.exemplo.com hoje');
    expect(www!.confianca).toBe(0.9);
    expect(www!.confianca).toBeGreaterThanOrEqual(LIMIAR_CONFIANCA_EXTRACAO);
    expect(www!.revisao).toBe('confirmado');
    const [nu] = extrairCamposComOrigem('acesse exemplo.com hoje');
    expect(nu!.valor).toBe('exemplo.com');
    expect(nu!.confianca).toBe(0.6);
    expect(nu!.confianca).toBeLessThan(LIMIAR_CONFIANCA_EXTRACAO);
    expect(nu!.revisao).toBe('nao_confirmado');
    expect(nu!.origem.posicaoInicio).toBe(7);
  });

  it('sem link, nenhuma extração; resultado carrega as extrações', () => {
    expect(extrairCamposComOrigem('mensagem sem link nenhum')).toEqual([]);
    const result = verdictOf('veja https://exemplo.com e exemplo.org');
    expect(result.extracoes.map((c) => c.valor)).toEqual([
      'https://exemplo.com',
      'exemplo.org',
    ]);
    expect(result.extracoes.map((c) => c.revisao)).toEqual([
      'confirmado',
      'nao_confirmado',
    ]);
    for (const campo of result.extracoes) {
      expect(campo.origem.documento).toBe('mensagem-colada');
      expect(campo.origem.posicaoFim - campo.origem.posicaoInicio)
        .toBe(campo.valor.length);
    }
  });
});
