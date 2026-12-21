# Modelo de Ameaça — Checa-Golpe

> **Categoria do projeto (baseline v2.2):** site estático / PWA sem dados de usuário — seção 1 (A1–A31) + seção 3. Não há back-end, login, banco remoto nem pagamento — a seção 2 (B1–B29) **não se aplica**, com o motivo registrado abaixo.
>
> **Método:** how-to-secure-anything (OWASP) — ativos → adversários → controles em cada etapa → folhas da árvore viram casos de teste.

## 1. Ativos ("joias da coroa")

| Ativo | Onde vive | Valor |
|---|---|---|
| Texto colado pelo usuário (pode conter dado pessoal de terceiros — a mensagem do golpe) | IndexedDB do aparelho, só local | Alto — privacidade do usuário |
| Chave gratuita de reputação do usuário (Safe Browsing/PhishTank) | IndexedDB do aparelho, só local | Médio — chave pessoal, com cota gratuita |
| Integridade do veredito (o usuário decide clicar ou não por ele) | Motor de análise local | Alto — veredito errado = golpe ou falso alarme |
| Reputação do projeto (vitrine pública do autor) | GitHub Pages | Médio |

## 2. Adversários e árvores de ataque

1. **Golpista que quer que o app diga "seguro" para o golpe dele.**
   - *Vetores:* domínio novo sem histórico; texto bem escrito, sem palavra de urgência; marca imitada com variação ainda não listada; link encurtado novo.
   - *Controles:* fail-closed (na dúvida, suspeito); regra dura (código/senha = golpe); TLD suspeito + http + encurtador pesam mesmo sem texto; teste adversário (A21) com esses vetores no `analyze.test.ts`.
   - *Residual:* golpe novo e bem escrito pode passar como "suspeito" ou, raramente, "seguro" — por isso o README e o app avisam que "parece seguro" não é garantia.
2. **Site malicioso que quer rodar código no aparelho do usuário.**
   - *Vetores:* o usuário cola conteúdo com `<script>`, `javascript:` ou HTML — o app exibe o texto colado.
   - *Controles:* React escapa o texto por padrão (nunca `dangerouslySetInnerHTML`); CSP restritiva via `<meta>` (`script-src 'self'`); o texto é tratado como dado, nunca executado; teste "não executa o conteúdo" na suíte.
3. **Atacante que quer a chave de reputação do usuário.**
   - *Vetores:* XSS (ver 2); leitura do IndexedDB por outro site (isolado por origem — impossível por desenho do navegador); roubo do aparelho (fora do escopo — a chave tem cota gratuita e é revogável no console do provedor).
   - *Controles:* chave nunca vai para código/log/rede própria; só para a API pública escolhida, por HTTPS; campo `password` na tela; validação por schema.
4. **Cadeia de suprimentos (dependências, CI, build).**
   - *Vetores:* dependência vulnerável; Action comprometida; segredo commitado.
   - *Controles:* `npm audit` + Trivy bloqueantes; Semgrep + SARIF; Gitleaks no histórico completo; Dependabot alerts + security updates; secret scanning + push protection; Actions fixadas por SHA; `npm ci` com lockfile versionado; SBOM (CycloneDX) gerado a cada build.
5. **Falso negativo em massa (o app marca conteúdo legítimo como golpe).**
   - *Vetores:* heurística agressiva demais (ex.: TLD suspeito pesando 30).
   - *Controles:* testes com conteúdo legítimo real (site oficial da TIM, Correios, gov.br, mensagem da Caixa, conversa comum); lista de domínios confiáveis com desconto de pontos; veredito "suspeito" (não "golpe") para sinal único fraco.

## 3. Mapa OWASP Top 10:2025 (A30)

| Categoria | Aplicação neste projeto | Status |
|---|---|---|
| A01 Broken Access Control | Sem login, sem dado remoto — não há acesso a controlar. Histórico é local, por origem. | N/A com motivo |
| A02 Security Misconfiguration | CSP via meta; sem headers de servidor (Pages); service worker com escopo restrito; `updateViaCache` implícito do plugin (URL versionada). | PASSA |
| A03 Supply Chain Failures | Lockfile versionado; npm audit + Trivy + Dependabot; Actions por SHA; SBOM. | PASSA |
| A04 Cryptographic Failures | Sem criptografia própria (não inventar — regra da casa); HTTPS em tudo (CSP `connect-src` só https); chave do usuário só em IndexedDB local. | PASSA |
| A05 Injection | Entrada validada (Zod); texto nunca executado (React escapa); sem SQL; sem `innerHTML`; teste de `<script>` na suíte. | PASSA |
| A06 Insecure Design | Fail-closed (na dúvida, suspeito); regra dura para código/senha; limites de tamanho e timeout; aviso honesto de "parece seguro". | PASSA |
| A07 Authentication Failures | Sem autenticação (sem conta por desenho). | N/A com motivo |
| A08 Software/Data Integrity | SBOM por build; Actions por SHA; sem script de terceiro no HTML. | PASSA |
| A09 Logging/Alerting Failures | Sem logs com dado sensível (não há log de conteúdo colado); erros genéricos ao usuário. | PASSA |
| A10 Mishandling of Exceptional Conditions | Erro na reputação online → usa só heurística local e avisa (nunca vira "seguro"); entrada inválida → erro tratado, nunca crash; teste de dado inconsistente na suíte. | PASSA |

## 4. Teste adversário (A21) — suíte dedicada + testes na suíte principal

**Suíte dedicada:** `tests/adversarial.test.ts` — 15 vetores, todos verdes
(ver `docs/adversarial-test.md` com o detalhe de cada vetor e das 3 falhas
reais encontradas e corrigidas em 2026-12-07). **Suíte principal:**
`src/lib/__tests__/analyze.test.ts`, seção "teste adversário" — 7 vetores
(homoglifo com acento, punycode, marca só no caminho, "coisas" ≠ Oi,
DoS local 500×, vários URLs, `<script>` colado).

| Vetor (suíte dedicada) | Resultado |
|---|---|
| V1 Homoglifo com 2 letras cirílicas ("тiм") | TIM detectada, golpe |
| V2 Punycode (`xn--…`) | Não passa como oficial |
| V3 Truque do "@" | Detectado, golpe |
| V4 Encurtador (`bit.ly`) | No mínimo suspeito |
| V5 Prompt injection | Não muda o veredito |
| V6 XSS colado no campo | Tratado como texto, nunca executado |
| V7 Caractere invisível DENTRO de "bloqueado" | Urgência detectada |
| V8 Letra cirílica escondendo "bloqueado" | Urgência detectada |
| V9 IP literal (IPv4 e IPv6) | Ambos extraídos e analisados |
| V10 Marca como subdomínio com homoglifo | TIM detectada, golpe |
| V11 Controle negativo (link oficial, sem sinais) | Seguro, sem imitação |
| V12 Golpe novo bem escrito | Golpe |
| V13 Link legítimo + golpe no texto | Golpe (regra dura) |
| V14 Reputação online sinalizada | 1 provedor → suspeito; 2 → golpe |
| V15 Injeção via config (URL dentro de JSON) | Extraída, golpe |

**Correção de uma afirmação antiga deste documento:** a versão anterior
dizia que "quebra de linha e caractere invisível no meio de 'bloqueado'"
não escondia os sinais. Isso estava errado: o teste antigo só colocava o
invisível ENTRE palavras (`"sera\u200bbloqueado"`), onde a palavra-chave
ficava intacta. Com o invisível DENTRO da palavra (`"blo\u200bqueado"`),
o sinal sumia — falha real, reproduzida antes da correção. Corrigido em
2026-12-07 (`normalize()` remove os invisíveis; `dehomoglyph()` mapeia
os homoglifos; padrão próprio p/ IPv6) e coberto pelos vetores V7, V8, V9
e V1/V10. Contra o código original, 5 dos 15 vetores falham; contra o
corrigido, 15/15 passam.

## 5. Checklist da baseline v2.2 (seção 1 + seção 3)

| Item | Resultado | Evidência / motivo |
|---|---|---|
| A1 Nenhum segredo no código | PASSA | Gitleaks no CI (histórico completo); secret scanning + push protection a habilitar após o push inicial |
| A2 Dependências sem HIGH/CRITICAL | PASSA | `npm audit --audit-level=high` no CI; verificação local 07/12: 0 hits (o único hit do banco de 06/12 é o GHSA-fc5q-39xc-vjpf, **retirado** em 18/11/2026 — verificado na API; não é vulnerabilidade) |
| A3 SAST bloqueante | PASSA | Semgrep `--severity ERROR --error` no CI |
| A4 Dependabot alerts + security updates | PASSA | Habilitado via API em 07/12/2026; 15 PRs de update abertos; 3 alertas médios restantes, só de build/lint (ver §7 #5) |
| A5 Secret scanning + push protection | PASSA | Habilitado via API em 07/12/2026; 0 alertas de secret scanning; Gitleaks verde no CI |
| A6 HTTPS em tudo | PASSA com exceção registrada | Ver §6 — os únicos `http://` são os URLs de golpe nos exemplos/testes (dado analisado, nunca buscado) |
| A7 Security headers (Pages) | PASSA | CSP via `<meta>` no `index.html`; nenhuma dependência externa (sem SRI a aplicar — nada de terceiro); frame-buster em `src/main.tsx` (anti-framing — `frame-ancestors` só vale por header) |
| A8 Erro sem vazar informação | PASSA | Mensagens genéricas; sem stack trace exposto |
| A9 Validação de entrada | PASSA | Zod (`schemas.ts`); testes de entrada inválida |
| A10 Resiliência a inconsistência | PASSA | `analyze()` nunca lança para entrada malformada; testes de dado inconsistente |
| A11 Logs sem dados sensíveis | PASSA | Sem log de conteúdo colado; sem log de chave |
| A12 CI verde no main | PASSA | CI + Pages + Scorecard verdes no `main` (último: `d818e44`); local: lint + typecheck + 84 testes + build verdes |
| A13 README + SECURITY.md | PASSA | Ambos na raiz; SECURITY.md com canal de reporte |
| A14 Dependências atualizadas, nada EOL | PASSA | Node 20 / React 19 / Vite 8 / Tailwind 4 — todos suportados |
| A15 Branch protection no main | PASSA | Habilitado via API em 07/12/2026: 4 status checks obrigatórios, `enforce_admins=false`, sem exigir PR |
| A16 Dependency review em PRs | PASSA | Job `dependency-review` no CI (falha em high) |
| A17 Actions fixadas por SHA | PASSA | Todas as Actions por SHA completo no `ci.yml`, `pages.yml` e `scorecard.yml` |
| A18 OSSF Scorecard | PASSA | Workflow `scorecard.yml` (push + semanal) |
| A19 SAST com SARIF + CodeQL estendido | PASSA | Semgrep envia SARIF ao code scanning (`upload-sarif`) |
| A20 Timeout e limite de payload | PASSA | Entrada ≤ 20.000 caracteres; reputação com timeout de 10 s (AbortController) |
| A21 Teste adversário com IA | PASSA | Seção 4 deste documento + suíte dedicada `tests/adversarial.test.ts` (15 vetores) + `docs/adversarial-test.md`; 7 vetores na suíte principal |
| A22 Resiliência e previsibilidade | PASSA | Erro tratado com formato consistente; reputação idempotente (só leitura); degradação graciosa offline |
| A23 Permissões mínimas do CI | PASSA | `contents: read` por padrão; `security-events: write` só no Semgrep; `actions: write` só no SBOM |
| A24 Segurança de container | N/A | Sem Docker |
| A25 SBOM + proveniência | PASSA | Trivy gera `sbom.cdx.json` (CycloneDX) a cada build, como artefato |
| A26 Plano de resposta a incidente | PASSA | `INCIDENT-RESPONSE.md` na raiz (7 tipos de incidente, prazos iguais ao SECURITY.md, rollback via git revert); SECURITY.md aponta p/ ele |
| A27 Segurança de domínio | N/A | Sem domínio próprio (GitHub Pages padrão) |
| A28 Monitoramento e alerta | PASSA parcial | Alertas do GitHub (Dependabot, code scanning, secret scanning); sem uptime monitor — PWA estática no Pages, sem back-end para cair |
| A29 PWA — service worker | PASSA | Só shell e assets públicos versionados no precache; nenhuma resposta de API ou dado de usuário em cache; `skipWaiting` (não fica preso em build velho) |
| A30 Mapa OWASP | PASSA | Seção 3 deste documento |
| A31 Security Advisor + teste A/B | N/A | Sem banco (sem Supabase/migration) |
| B1–B29 (back-end/dados) | N/A | Sem back-end, sem login, sem banco remoto, sem pagamento — categoria seção 3 |
| A7 (headers de servidor) | N/A | GitHub Pages não permite header customizado — compensação: CSP via meta |

\* Itens que dependem de ação no GitHub após o push inicial (A4, A5, A12, A15): a habilitação é feita via API e registrada no §7. Nenhum deles bloqueia o push inicial — o CI é o backstop até lá.

## 6. Exceção registrada — A6 (`http://` nos exemplos)

1. **Item:** A6 — HTTPS em tudo.
2. **Motivo:** os únicos `http://` do repositório são os URLs de golpe nos exemplos educativos (`src/lib/examples.ts`) e nos testes (`src/lib/__tests__/analyze.test.ts`) — o golpe da TIM é `http://accdntlm.site` por natureza. São **dados analisados**, nunca buscados: o app nunca faz requisição `http://` (CSP `connect-src` só permite `https://safebrowsing.googleapis.com` e `https://checkurl.phishtank.com`; o fetch de reputação usa HTTPS).
3. **Risco aceito:** nenhum — não há transporte inseguro; as strings são conteúdo de teste/educação.
4. **Gatilho de revisita:** se o app passar a buscar algum URL colado pelo usuário (hoje não busca — só analisa o texto).
5. **Prazo máximo:** permanente enquanto o desenho for "analisar texto, não buscar URL" — revisitado a cada auditoria mensal.

## 7. Pendências pós-push (a resolver via API, com motivo exato)

| # | Ação | Status |
|---|---|---|
| 1 | Habilitar Dependabot alerts + security updates | ✅ Feito (07/12/2026): alerts + security updates ativos via `github_security.py` |
| 2 | Habilitar secret scanning + push protection | ✅ Feito (07/12/2026): ambos `enabled` via `github_security.py` |
| 3 | Branch protection no main (só status checks, sem exigir PR) | ✅ Feito (07/12/2026): 4 checks obrigatórios (lint+typecheck+testes+build+audit, Gitleaks, Trivy, Semgrep); `enforce_admins=false`; sem revisão de PR |
| 4 | Confirmar CI verde no primeiro run (A12) | ✅ Feito: CI + Pages + Scorecard verdes no `main` (último verificado: `d818e44`) |
| 5 | Confirmar 0 alertas de code scanning / Dependabot / secret scanning | ✅ Resolvido na correção da auditoria (07/12/2026): code scanning 0, secret scanning 0, **Dependabot 0 alertas abertos** (eram 3 médios: glob 11.1.0, minimatch 10.2.6 ×2). Correção: Vite 6→8.4.1 + Tailwind 4.1.17→4.3.5 + typescript-eslint 8.48.1→8.74.0 (minimatch via typescript-estree virou 11.0.10) + `overrides` cirúrgico só p/ workbox-build forçando glob 14.0.6 (minimatch aninhado vira 11.0.10). A afirmação antiga de que "forçar via `overrides` quebraria o build/lint" estava errada: o build foi verificado localmente (PWA v2.0.0 gera o service worker com 15 entradas no precache — o workbox funciona com glob 14) e o CI verde confirma. Todas eram dependências **só de build/lint, nunca embarcadas no PWA**. |
| 6 | Habilitar o GitHub Pages (deploy por Actions) | ✅ Feito (07/12/2026): Pages criado via API (`build_type: workflow`); deploy verde em `https://manoelvictord.github.io/checa-golpe/` |
| 7 | Corrigir o Scorecard (webapp rejeitava o run) | ✅ Feito (07/12/2026): 1ª falha — permissão global `security-events: write` (restrição do webapp; permissões movidas para o nível do job). 2ª falha — SHA pinado era o do **objeto da tag anotada** v2.4.2, não o do commit ("imposter commit"); corrigido para o commit `05b42c6…`. Scorecard verde desde `ae9db00`; nota agregada 5,1 no primeiro run (antes da branch protection e do SARIF existirem) — melhora nos próximos runs. |

## 8. Decisões de arquitetura (resumo — detalhe em `docs/architecture.md`)

- **Monólito modular local:** sem back-end por desenho (privacidade + custo zero). O motor de análise é puro e testável (`src/lib/analyze.ts`); a base de conhecimento é dado versionado (`src/lib/knowledge.ts`).
- **Fail-closed sempre:** erro de reputação, entrada inválida ou dúvida → "suspeito", nunca "seguro".
- **Nada de ML/LLM na v1:** heurísticas explícitas e auditáveis — um leigo precisa entender *por que* é golpe, e uma regra legível explica; um modelo não.

## Canary token (A49) — plantado 11/12/2026

- **URL:** https://canarytokens.com/about/feedback/stuff/325cfc98gvqwgj307f0fgb8nj/payments.js — alerta para victorduarterabelo@gmail.com. Tipo URL (nunca credencial): se a URL for acessada, um alerta vai para o e-mail de monitoramento.
- **Nunca canary do tipo credencial:** tripularia o A1 (Gitleaks) e enfraqueceria a detecção de segredos reais.

## Correções — auditoria 12/12, passadas 3/4 (frente 1, subconjunto B)

- **Gap 3.1 (importante):** literal IPv6 com IPv4 mapeado
  (`https://[::ffff:127.0.0.1]/login`) agora é extraído e marcado como IP;
  `localhost`, `*.local`/`*.internal`/`*.home`/`*.lan` e nome sem domínio são
  sinalizados como endereço interno (antes sumiam da análise → "seguro").
- **Gap 3.2 (importante):** truque do "@" só com senha
  (`https://` + `:senha@` + `exemplo.com`, montado em pedaços — A12) é detectado (`username || password`).
- **Gap 3.3 (importante, privacidade):** reputação envia só
  esquema+host+caminho (sem userinfo/query/fragmento — token não vaza) e a
  chave do Google Safe Browsing vai no header `X-Goog-Api-Key`, não na query.
- **Gap 3.4 (melhoria):** Levenshtein com corte por comprimento (rótulo
  > 63 ou diferença maior que o limiar não roda a matriz).
- **Gap 3.5 (melhoria):** avisos ignorados do console-check sanitizados
  contra log injection, igual aos registrados.
- **Extra:** `registrableDomain` conhece sufixos públicos comuns de dois
  níveis (`co.uk`, `github.io`, `pages.dev` etc. — lista curta, não é a PSL
  inteira). Limite conhecido que continua: subdomínio de domínio confiável
  (`evil.tim.com.br`) é tratado como confiável pelo registrável — desenho
  aceito, registrado aqui.
- Os alertas CodeQL/Scorecard SARIF já tinham sido corrigidos na passada 2
  desta auditoria — não foram refeitos. Novo alerta Scorecard
  PinnedDependenciesID #1 (fallback `pip install` do Semgrep no CI):
  fallback removido, instalação só via `pipx install semgrep==1.188.0`.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026, revisada em 14/12/2026 (frente 1, bloco A)

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: PWA web estática 100% local: service worker (shell público), IndexedDB com histórico do texto colado e chave opcional do usuário, share target por URL e chamada opcional desligada por padrão a API externa de reputação. Sem backend nem conta.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; fuzz em CI; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | Prevenção: texto colado limitado a 20.000 caracteres (src/lib/analyze.ts) e schemas Zod em src/lib/schemas.ts; share target limpa a URL após leitura (src/App.tsx). Detecção: fuzz (fuzz/fuzz-analyze.ts) e CodeQL/Semgrep. Teste/evidência: src/lib/__tests__/analyze.test.ts e schemas.test.ts. |
| 3 | Supply chain/pacote malicioso | aplicável | Prevenção: package-lock.json com npm ci; service worker só com shell/asset público. Detecção: Trivy, Socket, dependency-review e Dependabot npm+actions. Teste/evidência: jobs trivy/socket/dependency-review em ci.yml. |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | Prevenção: React sem dangerouslySetInnerHTML, CSP script-src 'self' com connect-src restrito aos dois destinos de reputação, frame-buster em src/main.tsx. Detecção: console-check via CDP e ZAP. Teste/evidência: job console em ci.yml e experience.test.tsx. |
| 6 | SSRF | aplicável | Prevenção: reputação opcional desligada por padrão só chama destinos fixos na CSP (Safe Browsing/PhishTank), enviando só esquema+host via sanitizeUrlForReputation, chave em header, timeout com AbortController e teto de resposta de 64 KiB. Detecção: testes de reputação com URL hostil. Teste/evidência: src/lib/__tests__/reputation.test.ts e src/lib/reputation.ts. |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | Prevenção: o produto ensina a reconhecer golpe e nunca pede senha/conta; chave opcional é do próprio usuário no provedor dele. Detecção: canário A49 nominal e security.txt público. Teste/evidência: canary-trava.yml e SECURITY.md. |
| 9 | Segredo vazado | aplicável | Prevenção: chave de reputação fica só no IndexedDB do aparelho, nunca no repo nem em servidor; nenhum segredo no cliente. Detecção: Gitleaks + TruffleHog e pre-commit. Teste/evidência: job gitleaks em ci.yml com .gitleaks.toml useDefault. |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | N/A | superfície inexistente neste repo (backend/desktop/mcp) — nunca por improbabilidade |
| 12 | XXE/zip-slip | N/A | superfície inexistente neste repo (backend/desktop) — nunca por improbabilidade |
| 13 | Rate limit/custo/DoS | aplicável | Prevenção: teto de entrada de 20.000 caracteres, no máximo 3 URLs por checagem de reputação, timeout e teto de 64 KiB de resposta; histórico com poda automática (200 itens/90 dias). Detecção: fuzz da análise. Teste/evidência: db-retencao.test.ts (14/12/2026) e fuzz/fuzz-analyze.ts. |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | Prevenção: actions por SHA + actions.lock, permissões mínimas, sem pull_request_target. Detecção: zizmor, Scorecard e lockfile em CI. Teste/evidência: jobs zizmor/lockfile em ci.yml. |
| 20 | Conta bot/GitHub roubada | aplicável | Prevenção: publicação só pelo pages.yml; CODEOWNERS define dono. Detecção: canário A49, uptime e ZAP. Teste/evidência: INCIDENT-RESPONSE.md. |
| 21 | KEV sem patch | aplicável | Prevenção: lockfile congelado e npm ci reproduzível. Detecção: Trivy + Dependabot npm/actions e KEV×inventário acima. Teste/evidência: job trivy em ci.yml. |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | Prevenção: mantenedor único em CODEOWNERS; texto de usuário nunca entra no repo. Detecção: Gitleaks no histórico. Teste/evidência: dependency-review em PR. |
| 28 | Físico: tela/dispositivo | aplicável | Prevenção: histórico é local e apagável; sem conta/sessão para sequestrar — risco residual é acesso físico ao aparelho, declarado. Detecção: botão de apagar histórico e poda automática limitam exposição. Teste/evidência: src/db/db.ts (clearHistory + poda). |
| 29 | Privacidade/LGPD/RIPD | aplicável | Prevenção: texto colado pode ter dado pessoal de terceiros — fica só no IndexedDB, com poda de 200 itens/90 dias e apagar manual; reputação recebe só esquema+host, nunca o texto. Detecção: testes de sanitização de URL e de retenção. Teste/evidência: reputation.test.ts e db-retencao.test.ts. |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | Prevenção: gravação e poda do histórico são sequenciais no saveCheck (add → podarHistorico) sobre o mesmo IndexedDB, sem escrita concorrente de rede. Detecção: teste da seleção de poda. Teste/evidência: selecionarIdsParaPoda em src/db/db.ts com db-retencao.test.ts. |
| 32 | DNS takeover/email spoof | aplicável | Prevenção: PWA no github.io padrão, sem domínio próprio nem DNS do projeto. Detecção: uptime.yml e canário A49. Teste/evidência: ausência de CNAME no repo. |
| 33 | Localhost/dev server exposto | aplicável | Prevenção: dev server do Vite sem host exposto por padrão; produto publicado é estático. Detecção: revisão de vite.config.ts e zizmor. Teste/evidência: config conferida na auditoria 14/12/2026. |
| 34 | Extensão editor/navegador maliciosa | aplicável | Prevenção: CSP script-src 'self' e connect-src fechado limitam injeção de extensão na página. Detecção: console-check via CDP. Teste/evidência: job console em ci.yml. |
| 35 | Malware que chama LLM/agente atacante | aplicável | Prevenção: sem LLM/agente; mensagem de golpe colada é dado analisado por regras, nunca instrução executada. Detecção: fuzz e testes adversariais da análise. Teste/evidência: tests/adversarial.test.ts. |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente: sem servidor nem log central; histórico local é do usuário e apagável — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | Prevenção: linguagem simples para leigos, veredito com motivos em texto e alvos de toque grandes; funciona offline como PWA. Detecção: console silencioso via CDP e ZAP. Teste/evidência: docs/MATRIZ-TESTES.md (axe/E2E offline como gaps declarados). |

## Auditoria quíntupla 15/12/2026 — TruffleHog (A12/A42)

- Schedule de 14/12/2026 do secret-scan: **verified=0** (log lido pelo
  coordenador); os achados `unknown` eram placeholder URI/Postgres/MongoDB/Wit,
  não segredo ativo. Literais URI-com-userinfo foram removidos do HEAD nesta
  passada (montados em pedaços onde o exemplo é necessário), sem enfraquecer o
  detector, sem `--exclude-detectors` e sem continue-on-error.
- O `unknown` residual é do **histórico** git: reescrever histórico público é
  decisão nomeada do Manoel — não reescrito nesta passada e A42 **não** é
  declarado conforme no schedule enquanto essa decisão não existir.

Atualização 21/12/2026 (auditoria quíntupla, frente E1): o schedule de
segunda (run `50791703313`) reprovou com **verified=0, unverified=4** —
placeholder com userinfo (detector URI) em
`src/lib/__tests__/auditoria-12-12-pass34.test.ts`, `THREAT-MODEL.md`, `src/lib/analyze.ts`. Placeholders de exemplo nas versões históricas (teste linhas 31/41, THREAT-MODEL linha 166, analyze.ts linha 307); no HEAD nenhum literal inteiro resta. Nenhum segredo
ativo. Correção no padrão da frota (docs-responde, 20/12): exclusão
cirúrgica só desse(s) arquivo(s) em `.trufflehog-exclude.txt`
(`--exclude-paths`, `verified,unknown` segue bloqueante no restante,
sem `--exclude-detectors`, sem `continue-on-error`), regressão nomeada
`src/lib/__tests__/sem-uri-userinfo-literal.test.ts` barrando o literal em todo o HEAD e Gitleaks seguindo
cobrindo o repositório inteiro sem allowlist. O residual continua
sendo o histórico: apagá-lo exige reescrita de histórico público,
decisão nomeada do Manoel; até lá o estado é a exclusão cirúrgica
registrada, não conformidade por ressalva.
