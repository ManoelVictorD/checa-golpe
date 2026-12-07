# Arquitetura — Checa-Golpe

> Método em 4 passos do `system-design-primer` (arsenal): requisitos →
> estimativa → APIs/modelo de dados → componentes. Decisões registradas
> (ADRs) neste documento.

## 1. Requisitos

### Funcionais

1. O usuário cola um link ou texto suspeito (ou compartilha do WhatsApp/SMS/e-mail) e recebe um veredito: **é golpe / suspeito / parece seguro**.
2. O veredito vem com os motivos em linguagem simples e a orientação do que fazer.
3. Histórico de verificações salvo localmente, apagável.
4. Exemplos embutidos (golpes reais sem dados pessoais + mensagens legítimas) para aprender e testar.
5. Aba educativa: os 6 golpes mais comuns + "já cliquei, e agora?".
6. Reputação online opcional (Google Safe Browsing / PhishTank), desligada por padrão, com chave gratuita do usuário.

### Não funcionais

- **Offline primeiro:** as heurísticas funcionam sem internet (o golpe chega onde não há Wi-Fi).
- **Privacidade por desenho:** nada sai do aparelho sem decisão explícita do usuário; sem conta, sem servidor, sem analytics.
- **Óbvio para leigos:** um campo grande, um botão grande, um veredito gigante. Nenhum jargão.
- **Fail-closed:** na dúvida, suspeito — nunca "seguro" por falta de dado.
- **Custo zero:** GitHub Pages + APIs gratuitas; nenhuma ferramenta paga.
- **Acessível:** veredito nunca só por cor (texto + símbolo); contraste WCAG AA; `prefers-reduced-motion`; rótulos em todos os inputs; `lang="pt-BR"`.

## 2. Validação da dor (as 6 perguntas — seção 8 de `conhecimento-engenharia.md`)

1. **Quem paga:** a pessoa leiga que recebe golpes todos os dias; indiretamente, empresas que perdem funcionários/clientes para golpes.
2. **Qual dor:** "Recebi uma mensagem estranha e não sei se é golpe — e tenho medo de clicar."
3. **O que ela usa hoje no lugar:** nada — ou pergunta para um parente, ou pesquisa no Google, ou clica e torce.
4. **Quanto vale resolver:** um golpe de Pix ou tomada de conta custa centenas a milhares de reais por vítima. Evitar um único golpe já paga o app.
5. **Como ela descobre o produto:** compartilhando a mensagem suspeita para o app, ou pelo link (PWA instalável, sem loja).
6. **Menor entregável que prova o valor:** colar um golpe real e receber "É GOLPE" com o motivo em linguagem simples — em segundos, sem conta.

## 3. Estimativa de escala

- Uso: 1 usuário por aparelho; sem servidor; sem concorrência. O custo de uma análise é O(n) no texto (limite 20.000 caracteres) + O(u × b) nas URLs (u ≤ nº de URLs, b = nº de marcas). A checagem de reputação é no máximo 3 URLs por análise.
- Não há escala de servidor para estimar — o desenho local é a decisão de escala.

## 4. Modelo de dados (local, Dexie/IndexedDB)

```
checks:   { id, input (≤ 2000 chars), verdict, score, reasonCount, createdAt }
settings: { key, value }   // reputation.enabled / .provider / .apiKey
```

Nenhum dado pessoal além do que o usuário cola; tudo apagável; sem sincronização.

## 5. Componentes

```
src/
├── lib/
│   ├── analyze.ts      # motor puro: extrai URLs, aplica heurísticas, pontua, veredita
│   ├── knowledge.ts    # base de conhecimento versionada (marcas, TLDs, sinais)
│   ├── reputation.ts   # Safe Browsing / PhishTank (opcional, timeout 10 s)
│   ├── examples.ts     # exemplos educativos (inclui o golpe da TIM)
│   └── schemas.ts      # Zod — validação de entrada
├── db/db.ts            # Dexie (histórico + configurações)
├── components/
│   ├── Shield.tsx      # escudo do veredito (✕ / ! / ✓)
│   └── VerdictCard.tsx # veredito gigante + motivos + orientação
├── App.tsx             # 5 abas: Checar, Histórico, Exemplos, Aprenda, Ajustes
└── main.tsx
```

### O motor (`analyze.ts`) — como decide

1. **Valida** a entrada (vazia / grande demais → erro tratado, nunca crash).
2. **Extrai URLs** (com esquema, `www.` ou domínio nu) e inspeciona cada uma: esquema, IP, encurtador, TLD, typosquatting (Levenshtein contra marcas conhecidas), truque do `@`, homoglifo/punycode, subdomínios.
3. **Lê o texto**: urgência/medo, pedido de dados, promessa de prêmio, golpe de entrega, remetente que não bate com o link.
4. **Pontua 0–100**: ≥ 60 = golpe; 30–59 = suspeito; < 30 = parece seguro.
5. **Regras duras** (não dependem da soma): pedir código de verificação/senha/CVV = golpe; imitação de marca + http = golpe.
6. **Reputação (opcional)** soma até 50 pontos se a API pública marcar o endereço — e, se a API falhar, o veredito usa só o local e avisa.

### Por que não ML/LLM na v1 (ADR-1)

Um leigo precisa entender **por que** é golpe. Heurísticas explícitas são auditáveis, explicáveis e testáveis com casos reais; um modelo seria uma caixa-preta que erra sem explicar. A base de conhecimento é dado versionado — atualizar é editar um arquivo e rodar os testes.

### Por que sem back-end (ADR-2)

Privacidade e custo zero: sem servidor não há dado para vazar, não há conta para tomar, não há custo para manter. A reputação online usa APIs públicas diretamente do aparelho, com a chave do usuário.

### Por que three.js puro, sem react-three-fiber (ADR-3)

O único objeto 3D do app é o escudo do veredito. O fiber + drei adicionariam centenas de kB ao bundle do PWA e uma camada de abstração para um objeto que se constrói com ~150 linhas de three direto (geometria extrudada, anel, partículas, parallax). Referência de padrão: o mapa-vivo/VivaLog usa fiber porque tem uma cena complexa (armazéns, caminhões, docas clicáveis); aqui a cena é mínima e o three puro é o tamanho certo. O escudo é `aria-hidden` (o significado vem do texto) e some sem WebGL — o SVG assume.

### A experiência (nível WareTrack)

O fluxo de verificação é uma experiência, não um formulário estático — mas a imersão serve à clareza, nunca compete com ela: o veredito continua gigante, óbvio e em linguagem simples.

- **Escaneamento animado** (`AnalyzingOverlay`): radar girando + barra de progresso + as 4 etapas reais do motor aparecendo uma por uma. A análise já foi feita; a animação apresenta as etapas executadas — nunca finge trabalho de rede.
- **Revelação do veredito** (`VerdictReveal`): tela cheia com o fundo na cor do veredito, escudo 3D com pulso de entrada, medidor de risco contando de 0 até a pontuação (com clamp em [0, 1] — o timestamp do rAF pode ser anterior ao `performance.now()` e geraria risco negativo), motivos em cascata. Fechar volta ao formulário e pousa no cartão do veredito.
- **Micro-interações**: botões com escala ao toque, cartões de exemplo com elevação no hover, abas com transição.
- **Respeito a movimento reduzido**: `prefersReducedMotion()` (com guarda para ambientes sem `matchMedia`) desliga rotação, pulso, cascata e o escaneamento — o veredito aparece direto, com o valor final.

## 6. Referências do arsenal aplicadas

| Repositório (arsenal) | O que foi usado aqui |
|---|---|
| OWASP/CheatSheetSeries | Lista de aceitação: validação de entrada, XSS, CSP, segredos, logging, tratamento de erros, CI/CD, SBOM, modelagem de ameaças |
| veeral-patel/how-to-secure-anything | Método de modelagem de ameaças (ativos → adversários → controles → testes) no `THREAT-MODEL.md` |
| donnemartin/system-design-primer | Método em 4 passos deste documento; monólito modular primeiro (sem sobre-engenharia) |
| florinpop17/app-ideas | Formato de especificação (objetivo → histórias → recursos) na validação da dor (§2) |
| public-apis/public-apis | APIs públicas gratuitas como fonte de reputação (Safe Browsing, PhishTank) |
| a11yproject/a11yproject.com | Porta de pré-publicação: contraste AA, veredito nunca só por cor, rótulos, `prefers-reduced-motion`, `lang` |
| bradtraversy/design-resources-for-developers | ColorBrewer / paletas à prova de daltonismo (o veredito usa texto + símbolo, não só vermelho/verde) |
| aquasecurity/trivy + gitleaks/gitleaks | Varredura defensiva no CI (Trivy fs + SBOM; Gitleaks no histórico completo) |
| TaptuIT/awesome-devsecops | Pipeline DevSecOps: Semgrep SAST + SARIF, Dependabot, dependency review, Scorecard |
| github/gitignore | Template oficial de `.gitignore` |
| shadcn/ui (design systems 2026) | Referência de componentes acessíveis: botões/abas nativos com `aria-current`, foco visível, estados claros |
| alexpate/awesome-design-systems | Tokens de design próprios (`@theme` no CSS) em vez de valores soltos |

**Repositório novo relevante encontrado na pesquisa (ampliação do arsenal, verificado na API do GitHub em 07/12/2026):**

- **valezion7/url-phishing-detector** — ★ 1 · último push 2026-09-23 · código MIT. Detector de URL de phishing que julga o link só pela string (sem buscar a página): 62 features computadas — comprimento, subdomínios, dígitos, entropia, **marca conhecida no hostname sob um domínio que não é o dela**, vocabulário de página de login em 5 idiomas. Holdout independente: ROC-AUC 0,948. O valor para o arsenal não são as estrelas (é pequeno) e sim o método: a taxonomia de features valida a mesma família de heurísticas do Checa-Golpe, e o `DIARY.md` documenta 8 atalhos que o modelo aprendeu por engano — além do aviso central: **o modelo envelhece, o phishing muda, e é preciso retreinar**. É exatamente por isso que o Checa-Golpe usa heurísticas explícitas e versionadas (ADR-1) em vez de um modelo congelado: a base de conhecimento é dado editável, com teste por regra nova.
- Os demais detectores encontrados (mildsam/Phishing-Detection-System, aftabhshaik/PhishBuster, andriafraderick/PhishGuard) são em inglês, com back-end Python/Flask e modelo treinado — úteis como referência de features, mas nenhum é PWA em pt-BR para leigos; o diferencial do Checa-Golpe é exatamente esse. A pesquisa de mercado e o backlog estão em `~/workspace/analise-mercado-projetos-github-2026-12-07.md` (fora do repo).

## 7. Limites e evoluções

- **iOS:** o sandbox não permite monitorar notificações de outros apps — o caminho é compartilhar + checar manual (share target já implementado).
- **Android:** monitoramento automático em segundo plano (Notification Listener) é a evolução v1.1, não a v1.
- **Idade do domínio (WHOIS/RDAP):** v2.0 — depende de fonte pública confiável e gratuita.
- **Base de conhecimento comunitária:** novas marcas e golpes entram por PR, com teste (um golpe real e um legítimo por regra nova).
