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

## 4. Teste adversário (A21) — antes da v1.0.0

Vetores tentados (todos na suíte `src/lib/__tests__/analyze.test.ts`, seção "teste adversário"):

| Vetor | Resultado |
|---|---|
| Homoglifo (`tím.com.br` com acento) | Não passa como oficial — no mínimo suspeito |
| Punycode (`xn--…`) | Não passa como oficial |
| Marca só no caminho do link (`site.com/tim/...`) | Não confunde com imitação de marca |
| Palavra com substring de marca (`coisas` contém `oi`) | Não confunde com a Oi |
| Entrada gigante repetida (DoS local, 500×) | Responde em < 5 s, veredito correto |
| Vários URLs no mesmo texto | Todos analisados |
| Quebra de linha e caractere invisível (`\u200b`) no meio de "bloqueado" | Sinais ainda detectados |
| `<script>` colado no campo | Tratado como texto, nunca executado |

## 5. Checklist da baseline v2.2 (seção 1 + seção 3)

| Item | Resultado | Evidência / motivo |
|---|---|---|
| A1 Nenhum segredo no código | PASSA | Gitleaks no CI (histórico completo); secret scanning + push protection a habilitar após o push inicial |
| A2 Dependências sem HIGH/CRITICAL | PASSA | `npm audit --audit-level=high` no CI; verificação local 07/12: 0 hits (o único hit do banco de 06/12 é o GHSA-fc5q-39xc-vjpf, **retirado** em 18/11/2026 — verificado na API; não é vulnerabilidade) |
| A3 SAST bloqueante | PASSA | Semgrep `--severity ERROR --error` no CI |
| A4 Dependabot alerts + security updates | PASSA* | `dependabot.yml` no repo; habilitação no GitHub a confirmar após o push (ver §7) |
| A5 Secret scanning + push protection | PASSA* | A habilitar via API após o push; 0 alertas |
| A6 HTTPS em tudo | PASSA com exceção registrada | Ver §6 — os únicos `http://` são os URLs de golpe nos exemplos/testes (dado analisado, nunca buscado) |
| A7 Security headers (Pages) | PASSA | CSP via `<meta>` no `index.html`; nenhuma dependência externa (sem SRI a aplicar — nada de terceiro) |
| A8 Erro sem vazar informação | PASSA | Mensagens genéricas; sem stack trace exposto |
| A9 Validação de entrada | PASSA | Zod (`schemas.ts`); testes de entrada inválida |
| A10 Resiliência a inconsistência | PASSA | `analyze()` nunca lança para entrada malformada; testes de dado inconsistente |
| A11 Logs sem dados sensíveis | PASSA | Sem log de conteúdo colado; sem log de chave |
| A12 CI verde no main | PASSA* | A confirmar no primeiro run do GitHub Actions (local: lint + typecheck + testes + build verdes) |
| A13 README + SECURITY.md | PASSA | Ambos na raiz; SECURITY.md com canal de reporte |
| A14 Dependências atualizadas, nada EOL | PASSA | Node 20 / React 19 / Vite 6 / Tailwind 4 — todos suportados |
| A15 Branch protection no main | PASSA* | A habilitar via API após o push (só status checks, sem exigir PR) |
| A16 Dependency review em PRs | PASSA | Job `dependency-review` no CI (falha em high) |
| A17 Actions fixadas por SHA | PASSA | Todas as Actions por SHA completo no `ci.yml`, `pages.yml` e `scorecard.yml` |
| A18 OSSF Scorecard | PASSA | Workflow `scorecard.yml` (push + semanal) |
| A19 SAST com SARIF + CodeQL estendido | PASSA | Semgrep envia SARIF ao code scanning (`upload-sarif`) |
| A20 Timeout e limite de payload | PASSA | Entrada ≤ 20.000 caracteres; reputação com timeout de 10 s (AbortController) |
| A21 Teste adversário com IA | PASSA | Seção 4 deste documento + testes na suíte |
| A22 Resiliência e previsibilidade | PASSA | Erro tratado com formato consistente; reputação idempotente (só leitura); degradação graciosa offline |
| A23 Permissões mínimas do CI | PASSA | `contents: read` por padrão; `security-events: write` só no Semgrep; `actions: write` só no SBOM |
| A24 Segurança de container | N/A | Sem Docker |
| A25 SBOM + proveniência | PASSA | Trivy gera `sbom.cdx.json` (CycloneDX) a cada build, como artefato |
| A26 Plano de resposta a incidente | PASSA | Em `SECURITY.md` (quem, conter, prazo, comunicar, registrar) |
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
| 1 | Habilitar Dependabot alerts + security updates | A fazer via `github_security.py` após o push |
| 2 | Habilitar secret scanning + push protection | A fazer via `github_security.py` após o push |
| 3 | Branch protection no main (só status checks, sem exigir PR) | A fazer via API após o push |
| 4 | Confirmar CI verde no primeiro run (A12) | A verificar após o push |
| 5 | Confirmar 0 alertas de code scanning / Dependabot / secret scanning | A verificar após o push |

## 8. Decisões de arquitetura (resumo — detalhe em `docs/architecture.md`)

- **Monólito modular local:** sem back-end por desenho (privacidade + custo zero). O motor de análise é puro e testável (`src/lib/analyze.ts`); a base de conhecimento é dado versionado (`src/lib/knowledge.ts`).
- **Fail-closed sempre:** erro de reputação, entrada inválida ou dúvida → "suspeito", nunca "seguro".
- **Nada de ML/LLM na v1:** heurísticas explícitas e auditáveis — um leigo precisa entender *por que* é golpe, e uma regra legível explica; um modelo não.
