# Produto — Checa-Golpe 🛡️

Checa-Golpe — protetor contra golpes para leigos: cola o link ou a mensagem e descobre se é golpe, em linguagem simples. PWA offline, em pt-BR.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Árvore de oportunidade e solução (OST, baseline A131)

North Star registrada nesta passada a partir da métrica de sucesso
existente, como definição registrada e sem telemetria afirmada:
verificações concluídas com veredito entendido pela pessoa leiga antes
de clicar, sem a mensagem sair do aparelho.

Resultado buscado: aumentar a fração de mensagens suspeitas checadas
antes do clique, medida um dia por teste com pessoas e nunca por
coleta escondida, porque o app não envia a mensagem para servidor.

Oportunidades, da dor documentada:

- A pessoa recebe o golpe no WhatsApp, SMS ou e-mail e não sabe
  avaliar link, remetente nem urgência fabricada.
- Pesquisar no buscador pode levar a outra página falsa, e perguntar a
  parente demora mais que a pressão do golpe.
- O medo de clicar convive com o medo de ignorar aviso verdadeiro do
  banco ou da operadora.
- Depois do clique, a pessoa não sabe o passo seguinte e perde tempo
  precioso para bloquear conta e trocar senha.

Soluções comparadas:

| Solução | Veredito | Motivo |
|---|---|---|
| Colar ou compartilhar a mensagem e receber veredito local em linguagem simples, com motivos e próximo passo (adotada) | Adotada | Funciona offline, não expõe a mensagem e responde no momento da dúvida |
| Antivírus tradicional com varredura de arquivos | Descartada | Resolve outro problema, exige instalação pesada e fala com quem já entende de tecnologia |
| Lista pública de links denunciados para consulta manual | Descartada como produto principal | Golpe novo ainda não está na lista e a consulta manual devolve o trabalho para a pessoa leiga |
| Monitoramento automático de notificações no Android | Adiada | Pode ajudar, mas pede permissão sensível e não existe no iOS; entra só depois de provar que o compartilhamento não basta |

Teste de suposição da próxima evolução: antes de investir no
monitoramento automático, testar com pessoas leigas se o caminho de
compartilhar para o app é descoberto sem ajuda. Hipótese declarada
antes de medir: pelo menos 7 de 10 participantes completam a checagem
em até 1 minuto sem instrução do facilitador. Abaixo disso, a evolução
prioritária vira ensinar o compartilhamento dentro do próprio app.

## Classificação de Kano (baseline A158)

Origem declarada: hipótese fundamentada no uso documentado no README,
sem amostra de clientes e sem nenhum coeficiente de satisfação ou de
insatisfação inventado. Coeficiente só entra quando o par de perguntas
funcional e disfuncional for aplicado a amostra real.

| Funcionalidade | Classe | Justificativa |
|---|---|---|
| Veredito claro em três estados, com símbolo e texto, nunca só cor | Obrigatória | Sem veredito entendível não há produto para a pessoa leiga |
| Análise local e offline, sem enviar o texto da mensagem | Obrigatória | A mensagem suspeita pode conter dado pessoal; vazar para checar quebra a confiança |
| Motivos em linguagem simples, um a um | Obrigatória | Veredito sem motivo vira ordem cega e não ensina a próxima vez |
| Heurísticas de link e de texto mais completas | Desempenho | Quanto mais sinais certos, menos golpe novo passa e menos aviso verdadeiro é condenado |
| Orientação do que fazer depois, inclusive se já clicou | Desempenho | Reduz o dano quando a checagem chega tarde |
| Compartilhar direto do WhatsApp, SMS ou e-mail para o app | Atrativa | Tira o copiar e colar, que é onde a pessoa leiga desiste |
| Aba Aprenda com os golpes mais comuns e exemplos reais | Atrativa | Transforma susto em aprendizado sem virar curso |
| Histórico de verificações guardado só no aparelho | Indiferente para a maioria | Útil para rever, mas ninguém abre o app pelo histórico |
| Cadastro com conta e histórico na nuvem | Reversa | Cria senha para esquecer e cópia remota de mensagem sensível, contra a proposta |
| Reputação online opcional com chave do próprio usuário | Indiferente para a maioria | Ajuda quem já é técnico; para a pessoa leiga é ajuste que ela não vai fazer |

Regra de lançamento: funcionalidade obrigatória incompleta reprova o
lançamento. Indiferente ou reversa não entra sem justificativa
registrada neste documento.
