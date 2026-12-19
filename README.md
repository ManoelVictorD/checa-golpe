# Checa-Golpe 🛡️

> **Protetor contra golpes para leigos — cola o link ou a mensagem e descobre se é golpe, em linguagem simples.**
>
> PWA instalável (Android + iOS), offline, grátis, sem conta, sem servidor. Em pt-BR.
>
> Nasceu como **"link-seguro"** — o nome mudou porque o escopo é mais amplo que links: protege contra **qualquer golpe, de qualquer canal** (WhatsApp, SMS, e-mail, link).

**Ao vivo:** https://manoelvictord.github.io/checa-golpe/

---

## Captura de tela

![Captura de tela da interface do projeto](tests/visual-baselines/desktop.png)

## A dor

O golpe chega por WhatsApp, SMS e e-mail — e a pessoa leiga clica sem checar. Em 06/12/2026, o autor deste projeto (profissional de segurança) recebeu o golpe da **"TIM — CPF bloqueado"** com o link `http://accdntlm.site` — e **quase caiu**. Imagine quem é leigo e não vai pesquisar.

Não existe uma ferramenta gratuita, em pt-BR, feita para quem **não sabe** avaliar um golpe. Os antivírus que existem são para quem já sabe usar tecnologia. O Checa-Golpe é o oposto: feito para quem não sabe — um campo grande, um botão grande, um veredito gigante e claro.

**Validação da dor (as 6 perguntas, antes de codar):**

1. **Quem paga?** A pessoa leiga que recebe golpes todos os dias — e, indiretamente, empresas que perdem funcionários/clientes para golpes (o golpe é o incidente de segurança mais comum do Brasil).
2. **Qual dor?** "Recebi uma mensagem estranha e não sei se é golpe — e tenho medo de clicar."
3. **O que ela usa hoje no lugar?** Nada — ou pergunta para um parente, ou pesquisa no Google (e cai em outro golpe), ou clica e torce.
4. **Quanto vale resolver?** Um golpe de Pix ou de tomada de conta custa de centenas a milhares de reais por vítima — e horas de dor de cabeça. Evitar um único golpe já paga o app inteiro.
5. **Como ela descobre o produto?** Compartilhando a mensagem suspeita direto do WhatsApp/SMS/e-mail para o app, ou pelo link (PWA instalável, sem loja de aplicativo).
6. **Qual é o menor entregável que prova o valor?** Colar uma mensagem de golpe real e receber "É GOLPE" com o motivo em linguagem simples — em segundos, sem conta, sem instalar nada.

## O que é (posicionamento)

Um **protetor contra golpes para leigos** — **não é antivírus**. Ele analisa o que chegou (link, mensagem, e-mail) e diz se é golpe, explica em linguagem **simples** (sem jargão) e diz **o que fazer**. Não exige conhecimento de quem usa.

## Como funciona

1. **Cole** o conteúdo suspeito (link ou texto da mensagem/e-mail) — ou **compartilhe** direto do WhatsApp, SMS ou e-mail para o app (share target do PWA).
2. O app analisa, **no seu aparelho, sem internet**:
   - **Reputação do domínio** (opcional): Google Safe Browsing ou PhishTank, **somente** com a chave gratuita do usuário, **desligada por padrão** (ver Ajustes). Só o endereço é enviado à API pública — nunca o texto da mensagem.
   - **Heurísticas de link**: HTTP vs HTTPS, typosquatting (domínio parecido com o original — ex.: `t1m.com.br`, `timbrasil.site`), encurtador, TLD suspeito (`.site`, `.xyz`, `.top`…), endereço que é só número (IP), truque do `@`, letras disfarçadas (homoglifo/punycode).
   - **Heurísticas de texto**: urgência/medo ("bloqueado", "regularize imediatamente"), pedido de dados/senha/código (código de verificação **é golpe por si só**), promessa de dinheiro/prêmio, golpe de entrega, remetente que não bate com o conteúdo (a mensagem fala da TIM, mas o link não leva a `tim.com.br`).
3. Enquanto verifica, o app mostra o **escaneamento acontecendo** — cada etapa que o motor executa aparece na tela (ler a mensagem, examinar os links, procurar sinais de golpe, fechar o veredito). A análise já foi feita no aparelho; a animação é a apresentação dela, não trabalho de rede fingido.
4. Você recebe o **veredito em tela cheia** — **É GOLPE / SUSPEITO / PARECE SEGURO** — com um **escudo 3D interativo** (a cor é a do veredito, o símbolo também: ✕ / ! / ✓; ele gira devagar e inclina para o seu dedo ou mouse), o medidor de risco contando de 0 até a pontuação (0–100), os motivos em linguagem simples revelados um por um e a orientação do que fazer (não clicar, bloquear o remetente, denunciar, o que fazer se já clicou). Sem WebGL no aparelho, o escudo 3D vira o escudo 2D — o veredito nunca depende do 3D. Com movimento reduzido ativado no sistema, não há animação: o veredito aparece direto.
5. O **histórico** de verificações fica salvo só no aparelho (IndexedDB) e pode ser apagado quando você quiser. A aba **Aprenda** ensina os 6 golpes mais comuns e o passo a passo de "já cliquei, e agora?".

## Limites honestos (leia antes de confiar cegamente)

- **"Parece seguro" não é garantia.** Significa "não encontrei sinais de golpe" — um golpe novo, bem escrito e num domínio novo pode passar. Na dúvida, confirme no aplicativo oficial ou digitando o endereço você mesmo.
- **O app verifica o que você cola ou compartilha.** Ele **não monitora suas mensagens sozinho**: no **iOS**, o sandbox não permite monitorar notificações de outros apps — lá o caminho é compartilhar + checar manual. No **Android**, o monitoramento automático em segundo plano (Notification Listener) é uma **evolução futura**, não a v1.
- **A reputação online depende de listas públicas.** Um golpe recém-criado pode ainda não estar nelas — por isso as heurísticas locais sempre rodam, com ou sem internet.
- **Este app informa, não substitui o bom senso nem a orientação do seu banco.** Se houve prejuízo, fale com o banco e registre um boletim de ocorrência.

## Exemplos embutidos

A aba **Exemplos** traz golpes reais (sem dados pessoais) para testar e aprender — incluindo o golpe da TIM que inspirou o projeto (`http://accdntlm.site`, mensagem "CPF bloqueado") e mensagens legítimas para comparar.

## Stack

| Camada | Tecnologia |
|---|---|
| App | React 19 + Vite 8 + TypeScript 5.9 + Tailwind CSS 4 |
| 3D | three.js 0.180 — escudo do veredito (three puro, sem react-three-fiber: um objeto só não justifica o peso) |
| PWA | vite-plugin-pwa (instalável, offline, share target) |
| Dados locais | Dexie (IndexedDB) — histórico e configurações |
| Validação | Zod (toda entrada passa por schema) |
| Testes | Vitest + Testing Library (69 testes) |
| CI | GitHub Actions (lint + typecheck + testes + build + `npm audit` + Gitleaks + Trivy + Semgrep com SARIF + dependency review + OSSF Scorecard) |
| Deploy | GitHub Pages |

## Identidade visual

Própria, sem repetir nenhum outro projeto e sem o navy/teal/âmbar da Armadaine: **vermelho-alerta `#B91C1C` + verde-seguro `#15803D` + branco** — o semáforo do veredito, com motivo de escudo. Tipografia Archivo (títulos) + Inter (texto), auto-hospedadas. O veredito nunca depende só da cor: cada estado tem texto gigante **e** símbolo diferente no escudo (✕ / ! / ✓) — à prova de daltonismo.

## Como rodar

```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes (Vitest)
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm run build      # build de produção + PWA (gera dist/)
```

Pré-requisito: Node.js 20.19+.

## Como testar (o que verificar)

- Cole o exemplo da TIM (aba Exemplos → "Testar este exemplo") → tem que dar **É GOLPE**, com os motivos do `http`, do TLD `.site` e da imitação da TIM.
- Cole `https://www.tim.com.br/planos` → **PARECE SEGURO**.
- Cole uma mensagem pedindo código de verificação → **É GOLPE** (regra dura).
- Compartilhe uma mensagem do WhatsApp para o app → abre já com o campo preenchido e o veredito pronto.
- Desligue a internet e cheque de novo → funciona igual (heurísticas offline).

## Segurança e privacidade

- **Nada é enviado para servidor próprio** — não há servidor. As heurísticas rodam 100% no aparelho.
- **Nenhuma chave no código.** A chave do Safe Browsing/PhishTank, se o usuário tiver, fica só no aparelho dele (IndexedDB), digitada por ele, e só é usada quando ele liga a checagem.
- **A reputação online só envia o endereço (URL)** à API pública — nunca o texto da mensagem, nunca dado pessoal.
- **Histórico só local**, apagável, sem sincronização.
- **Validação de entrada** (Zod + limite de 20.000 caracteres + timeout de 10 s na checagem online) e **fail-closed**: se a reputação não responder, o veredito usa só a análise local e avisa.
- **CSP via `<meta>`** (o GitHub Pages não permite cabeçalhos customizados) e nenhuma dependência externa sem SRI — o app não carrega nada de terceiros.
- **Service worker só cacheia o shell e assets públicos versionados** (A29): nenhuma resposta de API, nenhum dado de usuário e nenhum conteúdo colado entra no cache.
- Detalhes: [`SECURITY.md`](SECURITY.md) e [`THREAT-MODEL.md`](THREAT-MODEL.md) (modelo de ameaça com mapa OWASP Top 10:2025, teste adversário e checklist da baseline).

## Roadmap

- [ ] **v1.1** — Monitoramento automático em segundo plano no Android (Notification Listener): avisar antes de abrir o link suspeito.
- [ ] **v1.2** — Mais marcas e golpes regionais na base de conhecimento (comunitário, via PR).
- [ ] **v1.3** — Denúncia em 1 toque (SaferNet) com o endereço suspeito já preenchido.
- [ ] **v2.0** — Checagem de idade do domínio (WHOIS/RDAP) quando disponível.

O que a v1 **não** faz (de propósito): não é antivírus, não varre o aparelho, não bloqueia ligações, não monitora notificações (ver "Limites honestos").

## Licença

MIT — ver [`LICENSE`](LICENSE).

## Canário de detecção (A49)

Este repositório tem um canário de detecção (tripwire) plantado: https://canarytokens.com/about/feedback/stuff/325cfc98gvqwgj307f0fgb8nj/payments.js

Se essa URL for acessada, um alerta é disparado para o mantenedor — é o alarme de que alguém está sondando o repositório. Não acesse a URL do canário.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
