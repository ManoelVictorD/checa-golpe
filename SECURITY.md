# Política de Segurança — Checa-Golpe

## O que este projeto faz com os seus dados

- **Nada sai do seu aparelho.** As heurísticas rodam 100% localmente. Não há servidor próprio, não há conta, não há sincronização, não há analytics.
- **Histórico local e apagável.** O texto que você cola fica salvo no IndexedDB do seu aparelho (para o histórico) e pode ser apagado quando você quiser (aba Histórico → "Apagar todo o histórico").
- **Reputação online (opcional, desligada por padrão).** Se você ligar e informar a sua chave gratuita (Google Safe Browsing ou PhishTank), o app envia **somente o endereço (URL)** à API pública — nunca o texto da mensagem, nunca dado pessoal. A chave fica só no seu aparelho.
- **Sem cookies de rastreamento, sem analytics, sem terceiros.** O app não carrega script, fonte ou imagem de fora.

## Como reportar uma vulnerabilidade

**Não abra uma issue pública com o detalhe da vulnerabilidade.**

Envie um e-mail para **victorduarterabelo@gmail.com** com o assunto `[checa-golpe] Vulnerabilidade` e:

1. O que você encontrou (descrição curta);
2. Como reproduzir (passos);
3. O impacto que você estima.

**Prazo de resposta:** até 5 dias úteis para o primeiro retorno; correção de item crítico (P0) em até 24 h após a confirmação.

Se a vulnerabilidade for um golpe que o app não detecta (falso negativo), isso também é reporte válido — mande o texto do golpe (sem os seus dados pessoais) para incluirmos na base de conhecimento e nos testes.

## Controles de segurança do projeto

- CI bloqueante: Gitleaks (histórico completo), `npm audit --audit-level=high`, Trivy (HIGH/CRITICAL), Semgrep (ERROR bloqueia, com SARIF no code scanning), dependency review em PRs, OSSF Scorecard.
- Dependabot alerts + security updates, secret scanning + push protection habilitados no repositório.
- Actions do CI fixadas por SHA; permissões mínimas do `GITHUB_TOKEN`.
- CSP via `<meta>` (GitHub Pages), nenhuma dependência externa sem SRI — o app não carrega nada de terceiros.
- Service worker só cacheia shell e assets públicos versionados (A29).
- Validação de entrada com Zod; limite de 20.000 caracteres; timeout de 10 s na checagem online; fail-closed.

## Plano de resposta a incidente (A26)

O plano completo está em `INCIDENT-RESPONSE.md` (na raiz). Resumo:

1. **Quem age:** o mantenedor (Manoel Victor Duarte).
2. **Conter:** se um segredo vazar, revogar/rotacionar imediatamente; se uma dependência vulnerável for confirmada, fixar a versão corrigida e publicar; se o veredito do motor estiver errado, corrigir e fazer deploy (o Pages publica em minutos).
3. **Prazo:** P0 (crítico) em até 24 h; P1 em até 7 dias.
4. **Comunicar:** se houver usuário afetado (ex.: dado enviado para lugar errado — o que não deve acontecer por desenho), avisar no README e na release.
5. **Registrar:** post-mortem curto no THREAT-MODEL.md (o que aconteceu, o que mudou).
