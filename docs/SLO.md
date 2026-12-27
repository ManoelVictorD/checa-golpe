# SLO e recuperação: Checa-Golpe 🛡️

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Quando chamar uma pessoa (ESP-20, 2026-12-27)

Aqui o relógio importa: quem cola uma mensagem suspeita costuma
estar a minutos de clicar. Por isso chama uma pessoa quando a sonda
confirmar a página fora do ar em duas verificações ou quando a
conferência de console mostrar o analisador sem responder. É urgente
pela janela curta de decisão de quem usa, é acionável porque a
resposta é restaurar a release anterior e testar uma checagem de
ponta a ponta, e o impacto é visível na tela de quem precisava da
resposta. Queda única da sonda, sem confirmação, só fica registrada.
