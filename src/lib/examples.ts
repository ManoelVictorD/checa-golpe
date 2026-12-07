/**
 * Exemplos embutidos — para aprender e para testar o app sem precisar
 * receber um golpe de verdade.
 *
 * O exemplo da TIM é o golpe REAL que o Manoel recebeu em 06/12/2026
 * (mensagem "CPF bloqueado" com o link http://accdntlm.site), reproduzido
 * aqui como exemplo EDUCATIVO, sem nenhum dado pessoal: sem número de
 * telefone, sem CPF, sem nome de vítima. O domínio do golpe é público e
 * aparece em alertas de segurança — citá-lo é prevenção, não exposição.
 */

import type { Verdict } from './analyze';

export interface Example {
  id: string;
  title: string;
  channel: 'WhatsApp' | 'SMS' | 'E-mail' | 'Link';
  /** O texto exato do golpe, sem dados pessoais. */
  text: string;
  expected: Verdict;
  /** O que ensina, em uma frase. */
  lesson: string;
}

export const EXAMPLES: Example[] = [
  {
    id: 'tim-cpf-bloqueado',
    title: 'O golpe da TIM — "CPF bloqueado"',
    channel: 'SMS',
    text: 'TIM: Seu CPF sera bloqueado em 24h por irregularidade cadastral. Regularize imediatamente para evitar o bloqueio da sua linha: http://accdntlm.site/tim-regularizar',
    expected: 'golpe',
    lesson:
      'O golpe real que inspirou este app (dez/2026): a TIM nunca bloqueia CPF por SMS, o link é http (sem "s") e o endereço accdntlm.site não é tim.com.br.',
  },
  {
    id: 'correios-taxa',
    title: 'Correios — "encomenda retida, pague a taxa"',
    channel: 'SMS',
    text: 'CORREIOS: Sua encomenda foi retida na alfandega. Pague a taxa de R$ 12,90 para liberar a entrega: https://correios-entrega-segura.top/rastreio',
    expected: 'golpe',
    lesson:
      'Os Correios não cobram taxa por link de SMS para liberar encomenda. O endereço .top imita os Correios, mas não é correios.com.br.',
  },
  {
    id: 'bradesco-conta-suspensa',
    title: 'Banco — "conta suspensa, atualize o cadastro"',
    channel: 'WhatsApp',
    text: 'Bradesco: Prezado cliente, sua conta foi suspensa por seguranca. Atualize seu cadastro agora e informe sua senha para evitar o encerramento: http://bradesco-seguranca.site/atualizar',
    expected: 'golpe',
    lesson:
      'Banco nunca pede senha por link de mensagem. A saudação genérica ("prezado cliente"), a pressa e o endereço falso são os três sinais juntos.',
  },
  {
    id: 'premio-pix',
    title: 'Prêmio — "você ganhou R$ 2.000 no sorteio"',
    channel: 'WhatsApp',
    text: 'Parabens! Voce ganhou R$ 2.000,00 no sorteio de fim de ano. Para resgatar seu premio, clique no link e confirme seus dados: https://premio-facil.xyz/resgate',
    expected: 'golpe',
    lesson:
      'Prêmio que você não esperava, que pede clique e dado, é golpe. Ninguém sorteia Pix por WhatsApp.',
  },
  {
    id: 'falso-suporte',
    title: 'Falso suporte — "código de verificação"',
    channel: 'WhatsApp',
    text: 'Ola, aqui e do suporte do WhatsApp. Detectamos atividade suspeita na sua conta. Envie o codigo de verificacao que chegou por SMS para confirmarmos sua identidade.',
    expected: 'golpe',
    lesson:
      'Código de verificação é a chave da sua conta: quem pede o código é quem quer roubar a conta. Suporte de verdade nunca pede código.',
  },
  {
    id: 'boleto-caixa-legitimo',
    title: 'Mensagem legítima — aviso de boleto (Caixa)',
    channel: 'SMS',
    text: 'CAIXA: Seu boleto vence amanha. Para pagar, use o aplicativo CAIXA ou o site caixa.gov.br. Nunca pedimos senha por mensagem.',
    expected: 'seguro',
    lesson:
      'Mensagem legítima: sem link estranho, sem pressa, sem pedir senha — e orienta a usar o aplicativo oficial. Mesmo assim, o certo é pagar pelo app, não por link.',
  },
  {
    id: 'link-legitimo-tim',
    title: 'Link legítimo — site oficial da TIM',
    channel: 'Link',
    text: 'https://www.tim.com.br/para-voce/planos',
    expected: 'seguro',
    lesson:
      'Endereço oficial, com https e tim.com.br de verdade. Compare sempre o endereço: o oficial é curto e é o nome da empresa.',
  },
];
