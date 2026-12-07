/**
 * Validação de entrada com Zod (A9) — tudo que o usuário digita ou cola
 * passa por schema antes de ser usado: tipo, formato e tamanho máximo.
 */
import { z } from 'zod';
import { MAX_INPUT_LENGTH } from './analyze';

/** Texto colado para checar: string, não vazio, dentro do limite. */
export const checkInputSchema = z
  .string()
  .trim()
  .min(1, 'Cole o link ou a mensagem que você recebeu para checar.')
  .max(
    MAX_INPUT_LENGTH,
    `O texto é grande demais (limite de ${MAX_INPUT_LENGTH.toLocaleString('pt-BR')} caracteres).`,
  );

/** Configuração de reputação: chave é string curta, sem espaço; provider é um dos dois. */
export const reputationSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(['safebrowsing', 'phishtank']),
  apiKey: z
    .string()
    .trim()
    .max(200, 'A chave é longa demais.')
    .regex(/^[A-Za-z0-9_-]*$/, 'A chave só pode ter letras, números, _ e -.'),
});

export type ReputationSettingsInput = z.infer<typeof reputationSettingsSchema>;
