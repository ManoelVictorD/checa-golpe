# Plano de resposta a incidente — Checa-Golpe (A26)

> **Versão:** 1.0 — 2026-12-07.
> **Mantenedor responsável:** Manoel Victor Duarte
> (`victorduarterabelo@gmail.com`).
> **Natureza do projeto:** PWA estático publicado no GitHub Pages — sem
> back-end, sem conta, sem banco de dados remoto, sem dado pessoal remoto.
> O histórico de análises fica no IndexedDB do aparelho do usuário (Dexie),
> e a checagem de reputação online (Google Safe Browsing / PhishTank) é
> opcional e desligada por padrão. Não há dado de usuário para vazar nem
> servidor para invadir: o incidente típico aqui é **o motor errando o
> veredito, conteúdo malicioso chegando à tela, dependência comprometida
> ou deploy adulterado** — e é para isso que este plano existe. O resumo
> operacional vive em `SECURITY.md`; este documento é o plano completo.

## 1. O que é um incidente aqui

| Severidade | Exemplos | Prazo de contenção |
|---|---|---|
| **Crítica** | Veredito errado em escala (o motor marca golpe como seguro — o app deixa o usuário cair no golpe); XSS real via texto colado (código executando no aparelho do usuário); deploy do Pages adulterado ou com conteúdo que não é o do repositório; segredo vazado (não há segredo neste projeto — se aparecer um, é crítico por definição) | Até 24 h |
| **Alta** | Dependência com vulnerabilidade HIGH/CRITICAL (alerta do Dependabot ou falha do `npm audit` no CI); sinal do motor errado (heurística com peso ou texto incorreto, fonte errada); exportação do histórico com dado malicioso (ex.: injeção de fórmula em CSV, se houver exportação) | Até 72 h |
| **Média** | Alerta Dependabot medium; falha de SAST (Semgrep) sem exploração conhecida; erro de conteúdo pequeno (erro de digitação num exemplo, link de exemplo desatualizado) | Até 7 dias |
| **Baixa** | Alerta de higiene (Scorecard, SBOM desatualizado); melhoria de documentação de segurança | Próxima janela de manutenção |

## 2. Quem faz o quê

| Papel | Quem | Responsabilidade |
|---|---|---|
| Mantenedor (resposta) | Manoel Victor Duarte | Decide a severidade, executa a contenção, aprova a comunicação e o post-mortem |
| Reportante | Quem encontrou (usuário, leitor, ferramenta automática) | Reporta pelo canal de `SECURITY.md` (e-mail, sem issue pública) e recebe confirmação em até 5 dias úteis |

Não há plantão nem equipe: o app é estático e o dano de uma hora a mais
de exposição é limitado (não há dado remoto). O que não pode esperar é a
**contenção** de severidade crítica — ver §3. O caso mais grave aqui é o
veredito errado: cada hora com o motor marcando golpe como seguro é uma
hora em que o usuário pode clicar no golpe confiando no app.

## 3. Contenção imediata (primeira hora, severidade crítica)

O app é estático: **um novo deploy no Pages resolve em minutos**. Não há
servidor para desligar nem banco para isolar.

1. **Tirar do ar ou neutralizar o conteúdo:** se o problema está no motor
   (`src/lib/analyze.ts`, `src/lib/knowledge.ts`) ou num exemplo
   (`src/lib/examples.ts`), corrigir e fazer deploy. Se o problema está no
   build/deploy (conteúdo adulterado), reverter o `main` para o último
   commit sabidamente bom (`git revert`) e refazer o deploy — o workflow
   `pages.yml` publica a partir do `main` e reconstrói o `dist`.
2. **Se houver segredo vazado** (não há segredo neste projeto; vale para
   qualquer credencial que venha a existir, ex.: chave de reputação):
   revogar e rotacionar imediatamente, antes de qualquer outra coisa;
   depois, varrer o histórico com Gitleaks.
3. **Se a causa for dependência:** travar a versão (ou remover a
   dependência) e subir a correção; o CI bloqueia HIGH/CRITICAL em
   `npm audit` e no Trivy, então o `main` não recebe a correção sem passar
   por esses portões.
4. **Não apagar evidência:** guardar o commit, o alerta e os logs da run
   antes de reverter — o post-mortem precisa deles.

## 4. Investigação e correção (erradicação)

1. **Reproduzir** o problema localmente (o app roda 100% local: `npm ci`
   + `npm run dev`).
2. **Identificar a causa raiz** — as causas típicas neste projeto:
   - heurística errada no motor (sinal com peso, texto ou padrão incorreto
     em `analyze.ts`/`knowledge.ts`) — corrigir o sinal e revisar os
     demais da mesma categoria;
   - vetor de burla novo (homoglifo, caractere invisível, formato de link
     que o extrator não cobre) — corrigir o motor e acrescentar o vetor à
     suíte adversária (`tests/adversarial.test.ts`) e ao documento
     (`docs/adversarial-test.md`);
   - texto colado com marca ativa (`<script>`, handler `on*=`,
     `javascript:`) — o React escapa o texto, mas o conteúdo não deveria
     nem chegar à tela sem tratamento (a suíte adversária cobre isso);
   - dependência vulnerável — atualizar (ver `THREAT-MODEL.md` §7, item 5:
     o histórico de como os alertas do `glob`/`minimatch` foram resolvidos);
   - Action ou workflow adulterado — Actions fixadas por SHA; revisar o
     diff do workflow.
3. **Corrigir com teste de regressão:** toda correção de segurança entra
   com um vetor na suíte adversária (`tests/adversarial.test.ts`) e a linha
   correspondente em `docs/adversarial-test.md` — sem teste, a correção não
   está completa.
4. **Validar antes de publicar:** `npm run lint`, `npm run typecheck`,
   `npm test`, `npm run build` e CI verde no `main`.

## 5. Comunicação

| Público | Canal | Quando |
|---|---|---|
| Quem reportou | E-mail (resposta ao reporte) | Confirmação em até 5 dias úteis; aviso da correção quando sair |
| Usuários do app | Aviso no README (e CHANGELOG, quando existir) | Sempre que a severidade for alta ou crítica, ou quando o veredito ensinado estava errado |
| Comunidade (repositório público) | Post-mortem curto no THREAT-MODEL (seção de incidentes) | Após a correção, antes de divulgar detalhes técnicos |

**Divulgação coordenada:** a correção sai primeiro, os detalhes depois.
Nunca publicar prova de conceito ou detalhe de exploração antes da correção
estar no ar. Não há dado de usuário remoto neste projeto — se um dia houver,
a comunicação aos afetados passa a ser obrigatória e direta, e este plano
será revisado.

## 6. Recuperação e verificação

1. Deploy da correção no Pages e confirmação de que o site responde 200
   com o conteúdo corrigido (o deploy por Actions mostra a run verde).
2. Re-executar a suíte adversária e o CI completo no `main`.
3. Confirmar que os alertas (Dependabot, code scanning, secret scanning)
   relacionados fecharam via API do GitHub.
4. Se o incidente envolveu o histórico local (IndexedDB), orientar o
   usuário a limpar o histórico no app — não há dado remoto para apagar.

## 7. Post-mortem (registro)

Todo incidente de severidade alta ou crítica gera um registro curto no
`THREAT-MODEL.md` (nova seção de incidentes) com:

- data e severidade;
- o que aconteceu e qual foi o impacto real (sem exagero);
- causa raiz;
- o que foi feito (contenção, correção, teste de regressão);
- o que muda para não se repetir.

Incidentes de severidade média ou baixa entram no registro apenas quando
deixam uma lição (ex.: um alerta medium que exigiu `overrides` no
`package.json` — documentar o motivo, como foi feito no §7 do
THREAT-MODEL).

## 8. Cenários prontos (o que fazer em cada caso)

| Cenário | Ação imediata |
|---|---|
| Veredito errado (golpe marcado como seguro, ou vice-versa) | Crítica: corrigir o motor, acrescentar vetor à suíte adversária, deploy, aviso no README (o app ensinou errado) |
| XSS via texto colado | Crítica: remover o conteúdo, verificar se o React escapou (teste de regressão), deploy |
| Vetor de burla novo (homoglifo, invisível, IPv6, formato novo) | Alta ou crítica (conforme o impacto): corrigir o motor, vetor novo na suíte, deploy |
| Dependência HIGH/CRITICAL | Alta: atualizar ou remover; CI bloqueia o `main` até resolver |
| Alerta Dependabot medium | Média: atualizar na próxima janela; se o upstream não tiver versão compatível, avaliar `overrides` (documentar o motivo) |
| Segredo commitado | Crítica: revogar/rotacionar, remover do histórico, Gitleaks no histórico completo |
| Deploy do Pages com conteúdo estranho | Crítica: reverter o `main` para o último commit bom, refazer o deploy, revisar os workflows |
| Histórico local adulterado | Não é incidente: o histórico é local, sem ranking e sem sincronização — só o próprio aparelho é afetado |
| Queda do GitHub Pages | Não é incidente deste projeto: aguardar o GitHub; o PWA instalado continua funcionando offline |

## Comando de incidente (ESP-10, 2026-12-25)

O pior defeito deste PWA é dizer que um golpe é seguro. Também é
incidente o inverso em escala, marcar como golpe o link legítimo
de banco ou órgão público e travar a vida de quem usa, e qualquer
cópia do aplicativo pedindo senha ou pagamento com o nome do
projeto.

O canal de alerta é o e-mail do `SECURITY.md`, somado aos
workflows de uptime e de secret scan. O limiar para declarar é
um caso reproduzível: mensagem ou link real que o motor de
`analyze` classifique como seguro sendo golpe conhecido, ou
endereço falso circulando com a identidade do Checa-Golpe. Não se
espera volume de relatos quando a classificação errada pode
custar dinheiro a quem confiou.

Quem faz o quê, sempre Manoel Victor Duarte em turnos que não se
misturam:

- Comandante do incidente: pesa o dano de manter a versão no ar
  contra o dano de tirar a proteção de quem já instalou, e decide
  a contenção na hora.
- Operações: escreve o caso que falhou como teste da tabela de
  decisão, corrige a regra em `src/lib`, roda fuzz e suíte e
  publica a versão nova no Pages.
- Comunicação: explica em linguagem simples, no repositório e na
  página, qual golpe passava, o que mudou e o que a pessoa deve
  fazer se já clicou, sem culpar quem caiu.

A contenção aproveita o desenho offline: quem instalou continua
com a última versão boa enquanto a correção não chega, e a
reversão é republicar o commit anterior no Pages. Histórico de
consultas fica no aparelho, então não há base central para
restaurar nem para vazar.

Estado vivo em nota única e datada no repositório: fato
confirmado com o exemplo anonimizado, decisão, próxima ação e
hora da próxima atualização. Fecha quando o caso que falhou
passar no teste novo e a página ao vivo entregar a versão
corrigida.
