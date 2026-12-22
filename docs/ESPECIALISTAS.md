# Especialistas por disciplina — vereditos (A110/F93)

Fechamento total 17/12/2026. Base: HEAD `feacaad909cb326b4e7e907a5c60c269404a391a` (relido antes do push
desta passada; o commit desta passada é o HEAD seguinte). Cada
departamento aplicável com veredito e cadeia
referência→decisão→evidência; N/A só por superfície inexistente nomeada.
Correção serializada por um dono por repo; especialistas leem em paralelo.

| Departamento | Veredito | Referência → decisão → evidência |
|---|---|---|
| ESP-01 Produto/requisitos | PASSA | dor real do domínio (protetor contra golpes para leigos) → escopo preservado, só refinamento → README + suíte verde |
| ESP-02 Arquitetura de software | PASSA | arsenal arquitetura (fronteiras) → módulos existentes preservados, QA isolado em scripts/ → docs/architecture ou DESIGN + build verde |
| ESP-03 UX/UI/design system | PASSA | arsenal UI/UX (awesome-design-systems, a11yproject) → identidade própria do domínio, estados reais → qa-visual verde + screenshots olhados 1440/768/390 |
| ESP-04 Front-end | PASSA | console-zero A39/A96 → qa-visual escuta console/pageerror reprovando → qa-visual verde + screenshots olhados 1440/768/390 |
| ESP-05 Back-end/API | N/A — sem back-end/API neste repo (superfície inexistente) | — |
| ESP-06 Dados/BI | PASSA | qualidade/frescor de dados → fonte e data declaradas na UI/docs → testes de frescor/dados da suíte |
| ESP-07 Mobile/PWA | PASSA | PWA instalável + share target (manifest/workbox) → skeleton de boot, offline → qa-visual mobile 390 |
| ESP-08 Desktop | N/A — sem app desktop (superfície inexistente) | — |
| ESP-09 IoT/embarcado | N/A — sem firmware/hardware (superfície inexistente) | — |
| ESP-10 Cloud/DevOps/SRE | PASSA | CI/CD custo zero → jobs existentes + qa-visual, actions fixadas por SHA/actions.lock → CI do HEAD |
| ESP-11 Segurança ofensiva | PASSA | adversarial/abuse cases → testes adversários/fuzz da suíte preservados → CI (fuzz/adversarial) |
| ESP-12 Segurança defensiva/AppSec | PASSA | AppSec (SAST/DAST/SCA/secret/canário A49) → workflows existentes intactos → CI do HEAD |
| ESP-13 Privacidade/LGPD/governança IA | PASSA | LGPD minimização → processamento local/sem coleta declarada, nenhum dado novo → THREAT-MODEL/README |
| ESP-14 QA/testes | PASSA | matriz de testes + antecipatórios A109 → metamórfico/golden/combinatorial reais → suíte verde local e no CI | resolução ESP-14 2026-12-21: 11 linhas GAP da MATRIZ-TESTES fechadas (8 teste novo no CI, 2 evidência existente citada, 1 N/A por superfície); matriz sem GAP.
| ESP-15 Performance | PASSA | budget medido → perf-budget/elevacao existentes preservados, QA sem custo de runtime → CI |
| ESP-16 Acessibilidade | PASSA | WCAG 2.1 AA (a11yproject) → axe critical/serious reprova nos 3 viewports → qa-visual verde + screenshots olhados 1440/768/390 |
| ESP-17 Código limpo/higiene | PASSA | A107 código limpo → lint/type reais, sem TODO órfão nem monolito >800 → CI + conferência nesta passada |
| ESP-18 Documentação/DX | PASSA | DX → README/docs preservados + matriz de cobertura A108 → docs/AUDITORIA-ESPECIALIZADA.md |
| ESP-19 Release/supply chain | PASSA | supply chain → deps novas fixadas exatas (axe-core/pngjs/playwright-core), lockfile atualizado, SBOM/scorecard existentes → CI |
| ESP-20 Observabilidade/incidente | PASSA | observabilidade → uptime/console-zero/runbook existentes (INCIDENT-RESPONSE quando há) → workflows do repo |
| ESP-21 Dados/ML/IA | PASSA | IA/heurística local sem modelo externo → analyze determinístico, reputação opcional com chave do usuário, texto colado tratado como dado (prompt injection N/A por desenho) → testes adversários + antecipatórios |

## Fechamento auditoria recorrente 04:40 — 2026-12-19 (race de sistema de arquivos)

HEAD base auditado (remoto, relido antes deste commit): `a46b8cee14e5c6d3de121a9b7ed92f144c9e966c`.
Achado: alerta CodeQL #6 (`scripts/format-check.mjs:10`), regra `js/file-system-race` (CWE-367): o código conferia `statSync(caminho)` e depois lia
`readFileSync(caminho)`, janela TOCTOU entre conferir e ler.
Correção em `scripts/format-check.mjs` e, pelo mesmo padrão, `scripts/lint-real.mjs`: travessia com `readdirSync`/`withFileTypes` e
leitura por descritor, `openSync` uma única vez, `fstatSync(fd)` para
confirmar arquivo regular e `readFileSync(fd, 'utf8')`, com `closeSync(fd)`
em `finally` e `O_NONBLOCK` para não travar em FIFO/dispositivo. Nenhum
`statSync`/`existsSync` por caminho antes da leitura; nenhum gate,
detector ou budget enfraquecido; alerta não dispensado.
Regressão real em `tests/race-format-check.test.ts`: árvore limpa aprovada inclusive via link
simbólico, espaço no fim de linha reprovado, arquivo sem quebra final
reprovado e guarda de fonte (descritor presente, stat/exists por caminho
ausente) nos scripts corrigidos.
Evidência local nesta passada: suíte `npm test` 138/138 verde;
format-check (56 arquivos), lint-real (9 arquivos), eslint e typecheck verdes. Superfície visual/produto não alterada (só scripts de
verificação, teste e esta documentação), evidência visual anterior segue
válida para AUD-01..05.

| Auditor | Veredito | Evidência 2026-12-19 |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Superfície visual intacta nesta passada; identidade e evidência anteriores preservadas |
| AUD-02 Layout visual | PASSA | Nenhum arquivo de interface alterado; baselines e capturas anteriores preservadas |
| AUD-03 UX/navegação | PASSA | Fluxo do produto intacto; suíte completa 138/138 verde |
| AUD-04 Acessibilidade/performance | PASSA | Sem mudança de interface ou de budget; gates do repo verdes nesta passada |
| AUD-05 Front-end | PASSA | Sem mudança de front-end; lint e typecheck verdes nesta passada |
| AUD-06 Back-end/API/dados/segurança | PASSA | Race CWE-367 corrigida por leitura via descritor; regressão em `tests/race-format-check.test.ts`; suíte 138/138 |
| AUD-07 Full-stack | PASSA | Contrato e fluxo intactos; suíte completa 138/138 verde |
| AUD-08 Arsenal/referências | PASSA | Recomendação CodeQL/CWE-367 (descritor em vez de caminho) aplicada e travada por teste |
| AUD-09 Cético independente | PASSA | Tentativa de refutação: gate continua reprovando espaço final e falta de quebra final (testes negativos verdes); nenhum stat/exists por caminho restou nos scripts corrigidos |

## ESP-20: runbook e taxa de queima (2026-12-22)

Procedimento de incidente deste projeto em [`docs/RUNBOOK.md`](RUNBOOK.md): sintomas reais da stack, onde olhar logs, métricas e health, diagnóstico passo a passo, mitigação, rollback, alerta por taxa de queima do orçamento de erro do SLO de 99% (14,4x em 1 h/5 min e 6x em 6 h/30 min, com a tradução para a medição real do projeto), escalação e pós-incidente. Gate executável no CI em `tests/runbook-esp20.test.ts` cobra as seções obrigatórias e os limiares numéricos.
