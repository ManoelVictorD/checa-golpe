# Auditoria especializada — ondas de design 2026-12-16

Registro por projeto dos vereditos AUD-01..AUD-09 (auditores especializados,
ordem do Manoel 2026-12-16 11:29–11:37: reprova e corrige na mesma passada,
tolerância zero). Evidência visual (screenshot antes/depois desktop, tablet
e mobile, olhados com rubrica) arquivada no workspace do programa
(`hidden_files/design-2026-12-16/checa-golpe/`).

## Onda 1 — erro corrigido em 2026-12-16

Erro: coluna estreita central com vazio enorme dos lados no desktop; página parecia inacabada
Correção: largura max-w-6xl e grade desktop em duas colunas com painel lateral 'Sinais que entregam o golpe'
Regressão: src/lib/__tests__/design-desktop.test.ts

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | NÃO PASSA — onda 2/3 | Arquétipo ainda é o esqueleto repetido do acervo; personalidade distinta é a onda 2 (famílias gêmeas) e a elevação ao teto é a onda 3, com dono e contagem no registro de ondas. Não declarado impecável. |
| AUD-02 Layout visual | PASSA (onda 1) | Screenshot antes/depois nos 3 tamanhos olhado; asserções: sem sobreposição, sem fora de card, sem corte, overflow horizontal zero nos 3 tamanhos. |
| AUD-03 UX/responsivo | NÃO PASSA — onda 3 | Responsivo sem quebra após a correção, mas navegação/imersão próprias são a onda 3. |
| AUD-04 Acessibilidade/performance | PASSA (onda 1) | Sem violação nova introduzida; ferramentas do repo (axe/console) verdes no CI. |
| AUD-05 Front-end/console | PASSA (onda 1) | Console zero nos 3 tamanhos na captura pós-correção; regressão nomeada pelo erro real. |
| AUD-06 Back-end/dados/segurança | PASSA (onda 1) | Sem mudança de contrato/dado; suíte do repo verde. |
| AUD-07 Full stack | PASSA (onda 1) | Fluxo principal exercitado na captura; suíte verde. |
| AUD-08 Arsenal aplicado | NÃO PASSA — onda 3 | Elo referência→decisão→evidência entra com a direção de arte da onda 3. |
| AUD-09 Cético | PASSA (onda 1) | Re-captura pós-correção conferida contra o erro nomeado; nenhum PASSA acima sem evidência. |

## Fechamento ondas 1–3 — AUD-01/03/08 (16/12/2026)

Base auditada: HEAD `e2f8ff2` (relido ao vivo antes deste commit de
fechamento). Folha de contato comparativa nova das 86 interfaces
(desktop+mobile, folha 02) olhada item a item; vizinhos mais
parecidos e diferenciação em `docs/DESIGN.md`.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Motivo próprio (checagem anti-golpe rosa com painel lateral de sinais) na folha de contato 02; vizinhos nomeados em `docs/DESIGN.md` com diferenciação de motivo/composição/cabeçalho; sem hero gradiente genérico nem emoji-iconografia como estrutura. |
| AUD-03 UX/responsivo | PASSA | Roteiro nos 3 viewports (carga, foco de teclado, rolagem e retorno): desktop: HTTP 200, 8 elementos interativos, foco de teclado em BUTTON:Histórico, overflow 0px, erros de console 0; tablet: HTTP 200, 8 elementos interativos, foco de teclado em BUTTON:Histórico, overflow 0px, erros de console 0; mobile: HTTP 200, 8 elementos interativos, foco de teclado em BUTTON:Histórico, overflow 0px, erros de console 0. Captura pós-correção: desktop: overflow 0px, erros de console 0; tablet: overflow 0px, erros de console 0; mobile: overflow 0px, erros de console 0. |
| AUD-08 Arsenal aplicado | PASSA | Cadeia referência→decisão→evidência em `docs/DESIGN.md` (baseline A92–A106, WCAG 2.2 AA, material do domínio; dashboard genérico rejeitado com motivo). |

## Matriz de cobertura e estudo aplicado — fechamento 17/12/2026 (A107–A109)

| Item | Contemplado | Inserido agora |
|---|---|---|
| Design/QA visual 3 viewports (1440/768/390), axe critical/serious, console-zero, regressão visual com baseline versionada | identidade e personalidade do domínio preservadas | `scripts/qa-visual.mjs` + job `qa-visual` no CI reprovando overflow/axe/console/diff; screenshots olhados desktop/tablet/mobile |
| Estados carregando/vazio/erro | vazio/erro do domínio onde já existiam | skeleton carregando real (role=status) + vazio/erro com próxima ação/recuperação, exercitados no navegador pelo qa-visual |
| Higiene de código (A107) | eslint + tsc no CI, sem monolito >800 | TODO órfão e monolito >800 conferidos nesta passada (nenhum sem dono/justificativa) |
| Testes antecipatórios (A109) | suíte existente preservada | metamórfico (sinal extra nunca reduz score), golden (mensagem de golpe fixa = veredito golpe) e combinatorial (combinações de sinais) em src/lib/__tests__/antecipatorios.test.ts |

Cadeia referência→decisão→evidência: referência — arsenal UI/UX (a11yproject, awesome-design-systems) + arsenal segurança (heurísticas anti-phishing, reputação opcional); decisão — semáforo de veredito + escudo 3D + radar de escaneamento preservados; skeleton de boot no #root e estado carregando também no overlay de análise; axe real no CI (faltava); evidência — qa-visual 3 viewports (axe, overflow, console-zero, estados vazio histórico/erro ajustes), screenshots olhados, baselines tests/visual-baselines/.
- **Arsenal 17/12 (345→374):** arquétipo semáforo de veredito + anti-slop (mocasus/unprompted), tokens (style-dictionary/terrazzo), tipografia Archivo/Inter com prova (beautiful-web-type), vocabulário geométrico (williamngan/pts) e processo de shader (gokayfem/shader-skills) contemplados no escudo 3D/radar; mapa/K8s N/A. Watchlist sem licença (edge-ai-for-beginners, Qwen-SVG) não usada como referência.
