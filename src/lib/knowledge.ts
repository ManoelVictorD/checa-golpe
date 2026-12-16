/**
 * Base de conhecimento do Checa-Golpe — dados ESTÁTICOS, versionados no
 * repositório, sem nenhuma chamada de rede.
 *
 * Marcas brasileiras e globais mais falsificadas em golpes por mensagem
 * (bancos, operadoras, Correios, governo, varejo, redes sociais). A lista
 * é de NOMES e DOMÍNIOS OFICIAIS públicos — nada de dado pessoal.
 * Para atualizar: editar este arquivo e rodar os testes.
 */

/** Marca conhecida + domínios oficiais dela (para detectar typosquatting). */
/** Frescor (A87): data da última revisão desta base; teto de 365 dias
 * travado em src/lib/__tests__/elevacao-guard.test.ts. */
export const ATUALIZADO_EM = '2026-12-16';

export interface Brand {
  /** Nome como aparece nas mensagens ("TIM", "Caixa", "Correios"). */
  name: string;
  /** Domínios oficiais, em minúsculas, sem esquema. */
  officialDomains: string[];
  /** Apelidos que aparecem nas mensagens de golpe. */
  aliases: string[];
}

export const BRANDS: Brand[] = [
  { name: 'TIM', officialDomains: ['tim.com.br'], aliases: ['tim'] },
  { name: 'Claro', officialDomains: ['claro.com.br'], aliases: ['claro'] },
  { name: 'Vivo', officialDomains: ['vivo.com.br'], aliases: ['vivo'] },
  { name: 'Oi', officialDomains: ['oi.com.br'], aliases: ['oi'] },
  { name: 'Caixa Econômica Federal', officialDomains: ['caixa.gov.br'], aliases: ['caixa', 'cef'] },
  { name: 'Banco do Brasil', officialDomains: ['bb.com.br'], aliases: ['banco do brasil', 'bb'] },
  { name: 'Bradesco', officialDomains: ['bradesco.com.br', 'banco.bradesco'], aliases: ['bradesco'] },
  { name: 'Itaú', officialDomains: ['itau.com.br'], aliases: ['itau', 'itaú'] },
  { name: 'Santander', officialDomains: ['santander.com.br'], aliases: ['santander'] },
  { name: 'Nubank', officialDomains: ['nubank.com.br'], aliases: ['nubank', 'nu'] },
  { name: 'Inter', officialDomains: ['bancointer.com.br'], aliases: ['inter', 'banco inter'] },
  { name: 'C6 Bank', officialDomains: ['c6bank.com.br'], aliases: ['c6', 'c6 bank'] },
  { name: 'PicPay', officialDomains: ['picpay.com'], aliases: ['picpay'] },
  { name: 'Mercado Pago', officialDomains: ['mercadopago.com.br'], aliases: ['mercado pago'] },
  { name: 'Correios', officialDomains: ['correios.com.br'], aliases: ['correios'] },
  { name: 'Receita Federal', officialDomains: ['gov.br', 'receita.fazenda.gov.br'], aliases: ['receita federal', 'receita'] },
  { name: 'INSS', officialDomains: ['gov.br', 'inss.gov.br'], aliases: ['inss'] },
  { name: 'Gov.br', officialDomains: ['gov.br'], aliases: ['gov.br', 'gov'] },
  { name: 'Mercado Livre', officialDomains: ['mercadolivre.com.br'], aliases: ['mercado livre'] },
  { name: 'Shopee', officialDomains: ['shopee.com.br'], aliases: ['shopee'] },
  { name: 'Amazon', officialDomains: ['amazon.com.br'], aliases: ['amazon'] },
  { name: 'Magazine Luiza', officialDomains: ['magazineluiza.com.br'], aliases: ['magazine luiza', 'magalu'] },
  { name: 'Casas Bahia', officialDomains: ['casasbahia.com.br'], aliases: ['casas bahia'] },
  { name: 'WhatsApp', officialDomains: ['whatsapp.com'], aliases: ['whatsapp'] },
  { name: 'Instagram', officialDomains: ['instagram.com'], aliases: ['instagram'] },
  { name: 'Facebook', officialDomains: ['facebook.com'], aliases: ['facebook'] },
  { name: 'Google', officialDomains: ['google.com', 'google.com.br'], aliases: ['google'] },
  { name: 'Apple', officialDomains: ['apple.com', 'icloud.com'], aliases: ['apple', 'icloud'] },
  { name: 'Netflix', officialDomains: ['netflix.com'], aliases: ['netflix'] },
  { name: 'Serasa', officialDomains: ['serasa.com.br'], aliases: ['serasa'] },
  { name: 'SPC Brasil', officialDomains: ['spcbrasil.org.br'], aliases: ['spc'] },
  { name: 'Detran', officialDomains: ['detran.sp.gov.br'], aliases: ['detran'] },
  { name: 'Enel', officialDomains: ['enel.com.br'], aliases: ['enel'] },
  { name: 'Sabesp', officialDomains: ['sabesp.com.br'], aliases: ['sabesp'] },
  { name: 'Cemig', officialDomains: ['cemig.com.br'], aliases: ['cemig'] },
  { name: 'ANPD', officialDomains: ['gov.br'], aliases: ['anpd'] },
  { name: 'SUS', officialDomains: ['gov.br', 'saude.gov.br'], aliases: ['sus'] },
  { name: 'Auxílio Brasil', officialDomains: ['gov.br'], aliases: ['auxílio brasil', 'auxilio brasil', 'bolsa família', 'bolsa familia'] },
];

/**
 * TLDs que aparecem com frequência desproporcional em domínios de golpe
 * (baratos, com registro quase sem verificação). Um TLD da lista NÃO prova
 * golpe sozinho — só soma pontos. Lista baseada em relatórios públicos de
 * abuso de TLD (Spamhaus, Interisle) e na experiência de golpes no Brasil.
 */
export const SUSPICIOUS_TLDS = new Set([
  'site',
  'xyz',
  'top',
  'click',
  'online',
  'buzz',
  'live',
  'fun',
  'icu',
  'sbs',
  'quest',
  'monster',
  'cyou',
  'work',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'cam',
  'rest',
  'bar',
  'fit',
  'lat',
  'mom',
  'bid',
  'loan',
  'party',
  'review',
  'science',
  'space',
  'stream',
  'trade',
  'webcam',
  'zip',
  'mov',
]);

/** Encurtadores de link — escondem o destino real do link. */
export const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  'goo.gl',
  't.co',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'ow.ly',
  'buff.ly',
  'rebrand.ly',
  's.id',
  'encurtador.net',
  'encurta.net',
  'bitly.is',
  'shorte.st',
  'adf.ly',
  'bc.vc',
  'soo.gd',
  'v.gd',
  'qr.net',
  'gg.gg',
  'abre.ai',
  'encurt.in',
]);

/** Domínios que, quando o link é HTTPS e o texto não tem sinais de golpe, contam a favor. */
export const TRUSTED_DOMAINS = new Set([
  'gov.br',
  'caixa.gov.br',
  'correios.com.br',
  'bb.com.br',
  'bradesco.com.br',
  'itau.com.br',
  'santander.com.br',
  'nubank.com.br',
  'bancointer.com.br',
  'c6bank.com.br',
  'tim.com.br',
  'claro.com.br',
  'vivo.com.br',
  'oi.com.br',
  'mercadolivre.com.br',
  'mercadopago.com.br',
  'shopee.com.br',
  'amazon.com.br',
  'magazineluiza.com.br',
  'casasbahia.com.br',
  'whatsapp.com',
  'instagram.com',
  'facebook.com',
  'google.com',
  'google.com.br',
  'apple.com',
  'icloud.com',
  'netflix.com',
  'serasa.com.br',
  'spcbrasil.org.br',
  'receita.fazenda.gov.br',
  'inss.gov.br',
]);

/** Palavras e frases de urgência / medo — o golpe sempre tem pressa. */
export const URGENCY_SIGNALS: { pattern: string; label: string }[] = [
  { pattern: 'bloqueado', label: 'fala em bloqueio' },
  { pattern: 'bloqueada', label: 'fala em bloqueio' },
  { pattern: 'suspenso', label: 'fala em suspensão' },
  { pattern: 'suspensa', label: 'fala em suspensão' },
  { pattern: 'urgente', label: 'diz que é urgente' },
  { pattern: 'imediatamente', label: 'exige ação imediata' },
  { pattern: 'imediato', label: 'exige ação imediata' },
  { pattern: 'regularize', label: 'manda regularizar agora' },
  { pattern: 'regularizar', label: 'manda regularizar agora' },
  { pattern: 'último aviso', label: 'diz que é o último aviso' },
  { pattern: 'ultimo aviso', label: 'diz que é o último aviso' },
  { pattern: 'última chance', label: 'diz que é a última chance' },
  { pattern: 'ultima chance', label: 'diz que é a última chance' },
  { pattern: 'expira hoje', label: 'diz que expira hoje' },
  { pattern: 'expire hoje', label: 'diz que expira hoje' },
  { pattern: 'expira em', label: 'diz que expira em breve' },
  { pattern: 'vence hoje', label: 'diz que vence hoje' },
  { pattern: 'será encerrada', label: 'ameaça encerrar a conta' },
  { pattern: 'sera encerrada', label: 'ameaça encerrar a conta' },
  { pattern: 'será cancelado', label: 'ameaça cancelar algo' },
  { pattern: 'sera cancelado', label: 'ameaça cancelar algo' },
  { pattern: 'será bloqueado', label: 'ameaça bloquear algo' },
  { pattern: 'sera bloqueado', label: 'ameaça bloquear algo' },
  { pattern: 'perderá o acesso', label: 'ameaça tirar o acesso' },
  { pattern: 'perdera o acesso', label: 'ameaça tirar o acesso' },
  { pattern: 'ação imediata', label: 'pede ação imediata' },
  { pattern: 'acao imediata', label: 'pede ação imediata' },
  { pattern: 'evite o bloqueio', label: 'usa o medo do bloqueio' },
  { pattern: 'dentro de 24h', label: 'dá prazo de 24 horas' },
  { pattern: 'em 24 horas', label: 'dá prazo de 24 horas' },
  { pattern: 'em até 24h', label: 'dá prazo de 24 horas' },
  { pattern: 'irregularidade', label: 'fala em irregularidade' },
  { pattern: 'pendência', label: 'fala em pendência' },
  { pattern: 'pendencia', label: 'fala em pendência' },
  { pattern: 'débito em aberto', label: 'fala em débito em aberto' },
  { pattern: 'debito em aberto', label: 'fala em débito em aberto' },
  { pattern: 'restrição no cpf', label: 'fala em restrição no CPF' },
  { pattern: 'restricao no cpf', label: 'fala em restrição no CPF' },
  { pattern: 'nome negativado', label: 'fala em nome negativado' },
  { pattern: 'protesto em cartório', label: 'fala em protesto' },
  { pattern: 'protesto em cartorio', label: 'fala em protesto' },
];

/** Pedido de dado, senha ou código — empresa séria nunca pede isso por link. */
export const DATA_REQUEST_SIGNALS: { pattern: string; label: string }[] = [
  { pattern: 'informe sua senha', label: 'pede a sua senha' },
  { pattern: 'digite sua senha', label: 'pede a sua senha' },
  { pattern: 'sua senha', label: 'menciona a sua senha' },
  { pattern: 'código de verificação', label: 'pede código de verificação' },
  { pattern: 'codigo de verificacao', label: 'pede código de verificação' },
  { pattern: 'código de segurança', label: 'pede código de segurança' },
  { pattern: 'codigo de seguranca', label: 'pede código de segurança' },
  { pattern: 'informe seu cpf', label: 'pede o seu CPF' },
  { pattern: 'confirme seus dados', label: 'pede para confirmar os dados' },
  { pattern: 'atualize seus dados', label: 'pede para atualizar os dados' },
  { pattern: 'atualizar cadastro', label: 'pede para atualizar o cadastro' },
  { pattern: 'atualize seu cadastro', label: 'pede para atualizar o cadastro' },
  { pattern: 'dados bancários', label: 'pede dados bancários' },
  { pattern: 'dados bancarios', label: 'pede dados bancários' },
  { pattern: 'número do cartão', label: 'pede o número do cartão' },
  { pattern: 'numero do cartao', label: 'pede o número do cartão' },
  { pattern: 'cvv', label: 'pede o código do cartão (CVV)' },
  { pattern: 'código do cartão', label: 'pede o código do cartão' },
  { pattern: 'codigo do cartao', label: 'pede o código do cartão' },
  { pattern: 'token de segurança', label: 'pede token de segurança' },
];

/** Promessa de dinheiro, prêmio ou benefício fácil demais. */
export const PRIZE_SIGNALS: { pattern: string; label: string }[] = [
  { pattern: 'você ganhou', label: 'diz que você ganhou algo' },
  { pattern: 'voce ganhou', label: 'diz que você ganhou algo' },
  { pattern: 'você foi contemplado', label: 'diz que você foi contemplado' },
  { pattern: 'voce foi contemplado', label: 'diz que você foi contemplado' },
  { pattern: 'prêmio', label: 'promete prêmio' },
  { pattern: 'premio', label: 'promete prêmio' },
  { pattern: 'saque liberado', label: 'diz que há saque liberado' },
  { pattern: 'valor liberado', label: 'diz que há valor liberado' },
  { pattern: 'benefício liberado', label: 'diz que há benefício liberado' },
  { pattern: 'beneficio liberado', label: 'diz que há benefício liberado' },
  { pattern: 'resgate seu', label: 'pede para resgatar um valor' },
  { pattern: 'resgatar seu', label: 'pede para resgatar um valor' },
  { pattern: 'sorteio', label: 'fala em sorteio' },
  { pattern: 'ganhou r$', label: 'diz que você ganhou dinheiro' },
  { pattern: 'pix de r$', label: 'promete Pix' },
  { pattern: 'receber r$', label: 'promete dinheiro a receber' },
  { pattern: 'restituição', label: 'fala em restituição' },
  { pattern: 'restituicao', label: 'fala em restituição' },
  { pattern: 'reembolso', label: 'fala em reembolso' },
  { pattern: 'auxílio emergencial', label: 'fala em auxílio emergencial' },
  { pattern: 'auxilio emergencial', label: 'fala em auxílio emergencial' },
  { pattern: 'bolsa família', label: 'fala em Bolsa Família' },
  { pattern: 'bolsa familia', label: 'fala em Bolsa Família' },
  { pattern: 'dinheiro esquecido', label: 'fala em dinheiro esquecido' },
  { pattern: 'valores a receber', label: 'fala em valores a receber' },
  { pattern: 'saque do fgts', label: 'fala em saque do FGTS' },
  { pattern: 'fgts liberado', label: 'fala em FGTS liberado' },
  { pattern: 'inss liberado', label: 'fala em INSS liberado' },
  { pattern: 'empréstimo aprovado', label: 'diz que há empréstimo aprovado' },
  { pattern: 'emprestimo aprovado', label: 'diz que há empréstimo aprovado' },
  { pattern: 'crédito aprovado', label: 'diz que há crédito aprovado' },
  { pattern: 'credito aprovado', label: 'diz que há crédito aprovado' },
];

/** Frases típicas de golpe de entrega / encomenda. */export const DELIVERY_SIGNALS: { pattern: string; label: string }[] = [
  { pattern: 'encomenda retida', label: 'fala em encomenda retida' },
  { pattern: 'pacote retido', label: 'fala em pacote retido' },
  { pattern: 'taxa de entrega', label: 'cobra taxa de entrega' },
  { pattern: 'pague a taxa', label: 'cobra uma taxa' },
  { pattern: 'tentativa de entrega', label: 'fala em tentativa de entrega' },
  { pattern: 'endereço incompleto', label: 'diz que o endereço está incompleto' },
  { pattern: 'endereco incompleto', label: 'diz que o endereço está incompleto' },
  { pattern: 'atualize o endereço', label: 'pede para atualizar o endereço' },
  { pattern: 'atualize o endereco', label: 'pede para atualizar o endereço' },
  { pattern: 'reagende a entrega', label: 'pede para reagendar a entrega' },
  { pattern: 'rastreamento', label: 'fala em rastreamento' },
  { pattern: 'objeto aguardando', label: 'diz que o objeto está aguardando' },
];

/**
 * Pedidos CRÍTICOS — o que nenhuma empresa séria pede por mensagem, nunca.
 * Se a mensagem pede um destes, é golpe por si só (regra dura do motor),
 * sem depender da soma de pontos. "Código de verificação" é o golpe de
 * tomada de conta mais comum no Brasil (o falso suporte pede o código
 * que chegou por SMS e toma o WhatsApp da vítima).
 */
export const CRITICAL_DATA_REQUESTS: { pattern: string; label: string }[] = [
  { pattern: 'código de verificação', label: 'pede o código de verificação' },
  { pattern: 'codigo de verificacao', label: 'pede o código de verificação' },
  { pattern: 'código de segurança', label: 'pede o código de segurança' },
  { pattern: 'codigo de seguranca', label: 'pede o código de segurança' },
  { pattern: 'informe sua senha', label: 'pede a sua senha' },
  { pattern: 'digite sua senha', label: 'pede a sua senha' },
  { pattern: 'cvv', label: 'pede o código do cartão (CVV)' },
  { pattern: 'código do cartão', label: 'pede o código do cartão' },
  { pattern: 'codigo do cartao', label: 'pede o código do cartão' },
  { pattern: 'número do cartão', label: 'pede o número do cartão' },
  { pattern: 'numero do cartao', label: 'pede o número do cartão' },
  { pattern: 'token de segurança', label: 'pede token de segurança' },
  { pattern: 'token de seguranca', label: 'pede token de segurança' },
  // Frase comum do golpe (auditoria 13/12): verbo + código/senha genérico
  // também é pedido crítico — "informe o código", "me manda o codigo",
  // "confirme sua senha" saíam "seguro" antes.
  { pattern: 'informe o codigo', label: 'pede o código' },
  { pattern: 'informe seu codigo', label: 'pede o código' },
  { pattern: 'informe a senha', label: 'pede a sua senha' },
  { pattern: 'passe o codigo', label: 'pede o código' },
  { pattern: 'passe sua senha', label: 'pede a sua senha' },
  { pattern: 'me passa o codigo', label: 'pede o código' },
  { pattern: 'me passa a senha', label: 'pede a sua senha' },
  { pattern: 'manda o codigo', label: 'pede o código' },
  { pattern: 'me manda o codigo', label: 'pede o código' },
  { pattern: 'manda sua senha', label: 'pede a sua senha' },
  { pattern: 'envie o codigo', label: 'pede o código' },
  { pattern: 'envia o codigo', label: 'pede o código' },
  { pattern: 'confirme sua senha', label: 'pede a sua senha' },
  { pattern: 'confirme a senha', label: 'pede a sua senha' },
  { pattern: 'confirme o codigo', label: 'pede o código' },
  { pattern: 'codigo que chegou', label: 'pede o código que chegou' },
  { pattern: 'codigo que voce recebeu', label: 'pede o código recebido' },
  { pattern: 'diga o codigo', label: 'pede o código' },
  { pattern: 'diga sua senha', label: 'pede a sua senha' },
  { pattern: 'valide sua identidade', label: 'pede para validar a identidade' },
  { pattern: 'confirme sua identidade', label: 'pede para confirmar a identidade' },
  { pattern: 'foto do documento', label: 'pede foto do documento' },
  { pattern: 'selfie com documento', label: 'pede selfie com documento' },
  { pattern: 'chave pix', label: 'pede chave Pix' },
  { pattern: 'senha do aplicativo', label: 'pede senha do aplicativo' },
];
