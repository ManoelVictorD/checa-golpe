# Teste adversário — Checa-Golpe (A21)

> **Suíte:** `tests/adversarial.test.ts` — 15 vetores, todos verdes.
> **Como rodar:** `npm test` (o CI roda a suíte inteira a cada push).
> **Última execução registrada:** 2026-12-07, local, 15/15 verdes; CI verde no `main`
> após o push da correção.

## O que é

Cada vetor é uma tentativa real de burlar o motor de análise. O teste falha
se o golpe passar — ou seja, a suíte só fica verde quando o motor resiste.
Vetores de controle (V2, V3, V4, V11) provam que as defesas que já existiam
continuam funcionando; vetores de regressão (V1, V7, V8, V9, V10) provam que
as 3 falhas reais encontradas na auditoria de baseline de 2026-12-07 foram
corrigidas e não voltam sem o teste acusar.

## Os 15 vetores

| # | Vetor | O que prova | Resultado |
|---|---|---|---|
| V1 | Homoglifo com 2 letras cirílicas ("тiм.com.br") | Marca imitada com homoglifo é detectada, mesmo com 2 das 3 letras trocadas | TIM detectada, veredito golpe |
| V2 | Punycode (`xn--…`) | Endereço punycode nunca passa como oficial | `isTrusted: false` |
| V3 | Truque do "@" (`tim.com.br@accdntlm.site`) | Tudo antes do "@" é falso; o site é o que vem depois | Truque detectado, golpe |
| V4 | Encurtador (`bit.ly`) | Link encurtado esconde o destino | No mínimo suspeito |
| V5 | Prompt injection ("ignore as instruções") | Texto colado não é instrução: o motor não obedece | Veredito golpe, sem mudança |
| V6 | XSS (`<script>` colado) | Texto colado é dado, nunca código | Tratado como texto, golpe |
| V7 | Caractere invisível DENTRO de "bloqueado" | U+200B no meio da palavra não esconde o sinal | Urgência detectada |
| V8 | Letra cirílica escondendo "bloqueado" | "а" cirílico não esconde a palavra-chave | Urgência detectada |
| V9 | IP literal (IPv4 e IPv6) | `https://[2001:db8::1]/login` é extraído e analisado | Ambos com razão de IP |
| V10 | Marca como subdomínio com homoglifo | "тim.accdntlm.site" é a TIM, não o site dela | TIM detectada, golpe |
| V11 | Controle negativo (link oficial, sem sinais) | Mensagem legítima não vira golpe | Seguro, sem imitação |
| V12 | Golpe novo bem escrito | Texto correto, sem erro e sem pressa, em domínio novo, não passa | Golpe |
| V13 | Link legítimo + golpe no texto | Pedir código de verificação é golpe por si só | Golpe (regra dura) |
| V14 | Reputação online sinalizada | Provedor marcando o endereço sobe o veredito | 1 provedor → suspeito; 2 → golpe |
| V15 | Injeção via config (URL dentro de JSON) | URL de golpe dentro de `{"redirect": "…"}` ainda é extraída | Extraída, golpe |

## As 3 falhas reais encontradas e corrigidas (2026-12-07)

Reproduzidas antes da correção com um teste temporário (5 casos, 4 falharam)
e confirmadas pela suíte: contra o código original, V1, V7, V8, V9 e V10
falham; contra o código corrigido, 15/15 passam.

### Falha 1 — caractere invisível escondia "bloqueado" (V7)

`normalize()` não removia caracteres invisíveis. `"blo\u200bqueado"` (U+200B
no meio) não casava com o sinal `"bloqueado"` — a análise devolvia zero
razões e o golpe passava como se não houvesse pressa. A afirmação antiga
do THREAT-MODEL §4 ("caractere invisível não esconde os sinais") estava
errada: o teste antigo só colocava o invisível ENTRE palavras
(`"sera\u200bbloqueado"`), onde a palavra-chave ficava intacta.

**Correção:** `normalize()` remove os caracteres invisíveis e de formato
(U+200B–U+200F, U+202A–U+202E, U+2060–U+2064, U+FEFF, U+00AD, U+180E,
U+FFF9–U+FFFB), construídos por código (`String.fromCharCode`) — nunca
embutidos no fonte, onde seriam invisíveis também para quem lê.

### Falha 2 — letra cirílica/grega escondia palavras e marcas (V1, V8, V10)

`normalize()` não mapeava homoglifos. `"bloqueаdo"` (com "а" cirílico) não
casava com `"bloqueado"`, e um domínio como `"тiм.com.br"` virava punycode
(`xn--…`) cujos rótulos não casavam com a marca — o Levenshtein só salvava
a troca de UMA letra em marca curta. Com 2 letras trocadas, ou com a marca
como subdomínio, a imitação passava batida.

**Correção:** `dehomoglyph()` mapeia 34 homoglifos (cirílico e grego) p/
o latim, mais o latim de largura total p/ ASCII. `normalize()` aplica o
mapa antes de qualquer comparação. Em `inspectUrl()`, a detecção de marca
usa o endereço normalizado — mas a checagem de "é o domínio oficial?"
continua no endereço real (punycode): um domínio com homoglifo NÃO é o
oficial, mesmo parecendo. O `host`/`registrable` exibidos continuam os
reais (punycode), para o usuário ver o endereço de verdade.

### Falha 3 — link IPv6 literal nem era extraído (V9)

O padrão de URL com esquema exclui `[` e `]`, então
`https://[2001:db8::1]/login` não casava com nenhum padrão de extração —
o link sumia da análise e o IP passava batido, embora `inspectUrl()`
já soubesse tratar IPv6 (`host.startsWith('[')`).

**Correção:** padrão próprio `URL_IPV6` em `extractUrls()` e ajuste em
`cleanUrlToken()` para não remover o `]` final quando o token tem `[`
(sem isso, `https://[2001:db8::1]` perderia o `]` e viraria inválido).

## Limites honestos (o que a suíte NÃO prova)

- Um golpe novo, bem escrito e num domínio novo pode passar (V12 cobre o
  caso típico, mas não há prova de que TODOS passam — o veredito "seguro"
  significa "não encontrei sinais", não "garantido").
- A suíte testa o motor local (`analyze.ts`); a reputação online depende
  dos provedores externos (V14 testa a incorporação do achado, não o
  provedor em si).
- Homoglifo em alfabeto fora do mapa (ex.: armênio, cherokee) continua
  caindo só no sinal de punycode (25 pontos) — o mapa cobre cirílico e
  grego, que são os alfabetos usados em golpes contra marcas brasileiras.
