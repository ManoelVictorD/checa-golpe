# Runbook de operação: Checa-Golpe

Superfície: PWA em React, Vite e TypeScript publicado no GitHub Pages, instalável e offline, com análise local em `src/lib/analyze.ts`, extração em `src/lib/extracao.ts`, base de conhecimento em `src/lib/knowledge.ts`, reputação em `src/lib/reputation.ts` e histórico em IndexedDB via `src/db/db.ts`. Sem servidor e sem conta: o veredito nasce no aparelho.

Este runbook é o procedimento de incidente deste projeto (ESP-20,
observabilidade e incidente). O objetivo de disponibilidade e o
orçamento de erro estão em `docs/SLO.md`; a resposta a incidente de
segurança, quando existir, está em `docs/INCIDENT-RESPONSE.md`.

## Sintomas e primeiros sinais

- Site publicado fora do ar, PWA que não instala ou versão antiga presa no cache do service worker.
- Golpe conhecido julgado como seguro, ou mensagem legítima julgada como golpe com explicação que não convence.
- Análise travada, tela de veredito que não abre ou histórico que some e volta.
- Erro no console, animação do escudo quebrando a tela em celular fraco ou texto do veredito cortado.

## Onde olhar: logs, métricas e health

- Actions: `uptime.yml` (horário, site e security.txt), `pages.yml`, `ci.yml`, `fuzz.yml` e `mutacao.yml`.
- Regra do veredito: `src/lib/analyze.ts`, `src/lib/extracao.ts`, `src/lib/knowledge.ts` e o corpus dourado em `src/lib/__tests__/corpus-dourado.test.ts`.
- Console do navegador e estado do service worker na página publicada, em janela anônima e no PWA instalado.
- Local: `npm run test:coverage`, `npm run build` e `node scripts/console-check.mjs`.
- Alerta nunca fecha por silêncio: só fecha com a recuperação
  verificada ao vivo, do mesmo jeito que um usuário veria.

## Diagnóstico passo a passo

1. Reproduza com a mensagem ou link relatado, sem dado pessoal, e compare com um caso conhecido do corpus dourado.
2. Separe defeito de extração, de regra e de base de conhecimento: o caso mínimo que ainda erra diz a camada.
3. Se só o PWA instalado erra, confira a versão em cache contra o último `pages.yml` verde antes de mexer na regra.
4. Se o histórico falha, reproduza em perfil limpo e com histórico antigo, conferindo a retenção em `src/db/db.ts`.
5. Registre HEAD publicado, horário, caso mínimo sem dado pessoal e veredito exibido.

## Mitigação

- Publicação quebrada: rollback para a última versão boa e investigação com o site de pé.
- Golpe julgado como seguro no ar: corrija a regra ou a base, adicione o caso ao corpus dourado, republica e registre no CHANGELOG o período afetado.
- Cache preso: publique versão nova com invalidação; nunca peça para a pessoa apagar o aplicativo como solução.
- Contenha antes de corrigir a causa: serviço de pé com a última
  versão boa vale mais que diagnóstico rápido com o serviço fora.

## Rollback

O procedimento completo está em `docs/ROLLBACK.md`. Resumo de
incidente: identifique a última versão boa pelo histórico de
publicações e Releases, volte para ela sem apagar dado local de
usuário, confirme ao vivo como espectador e só então investigue a
versão quebrada fora do ar. Rollback não é correção: a causa volta
como item rastreado com teste de regressão antes de republicar.

## Alerta por taxa de queima do orçamento de erro

SLO vigente em `docs/SLO.md`: 99% em janela móvel de 30 dias, ou
seja, orçamento de erro de 1% das verificações. A taxa de queima é
a taxa de erro observada dividida por 1%: queima de 1x consome o
orçamento exatamente no ritmo do mês; acima disso, o orçamento
acaba antes do fim da janela.

SLI medido: verificações horárias do workflow `.github/workflows/uptime.yml` sobre o site publicado e o `security.txt` dele.

| Severidade | Queima | Janela longa | Janela curta | Orçamento consumido | Ação |
|---|---|---|---|---|---|
| Página imediata | 14,4x | 1 h | 5 min | 2% em 1 h | acordar o dono e mitigar agora |
| Página | 6x | 6 h | 30 min | 5% em 6 h | mitigar no mesmo turno |
| Ticket | 3x | 24 h | 2 h | 10% em 24 h | corrigir com prazo no dia seguinte |
| Ticket | 1x | 3 dias | 6 h | 10% em 3 dias | planejar a correção na semana |

A janela curta confirma que a queima continua agora e evita alerta
por um pico já resolvido: as duas janelas precisam estar acima do
limiar ao mesmo tempo. Com SLO de 99%, queima de 14,4x significa
taxa de erro de 14,4% sustentada; 6x significa 6%; 3x significa 3%.

Tradução para a medição real deste projeto: com probe horário são cerca de 720 verificações no mês e o orçamento de 1% tolera cerca de 7 falhas. Veredito errado, principalmente golpe julgado como seguro, não espera taxa de queima: é o incidente mais grave deste projeto e pede correção na mesma passada.

Orçamento estourado no mês congela publicação de funcionalidade
nova até a confiabilidade voltar: só entra correção de incidente,
segurança e dado errado, registrada no CHANGELOG.

## Escalação

- Dono do projeto: Manoel Victor Duarte. Incidente de página
  imediata, veredito ou dado errado no ar e suspeita de segurança
  sobem para ele na hora, com sintoma, horário da primeira falha,
  HEAD publicado e o que já foi tentado.
- Quem detectar abre issue no repositório com esses quatro dados e
  mantém a issue como registro único do incidente até o fechamento.
- Suspeita de segurança segue também `SECURITY.md` e, quando
  existir, `docs/INCIDENT-RESPONSE.md`, sem esperar o fim do
  diagnóstico de disponibilidade.

## Pós-incidente

Sem culpa e na mesma passada do fechamento: causa, impacto com
horário de início e fim, orçamento de erro consumido, correção
aplicada, teste de regressão que reprova o defeito antigo e trava
nova no checklist ou no CI quando o defeito puder voltar. O resumo
vai para a issue do incidente e para o CHANGELOG quando o usuário
foi afetado. Se o runbook não cobriu o caso, ele é atualizado no
mesmo commit da correção.
