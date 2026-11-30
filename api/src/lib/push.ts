import { env } from '../config/env';
import { logger } from './logger';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const EXPO_BATCH_SIZE = 100;

/** Découpe une liste en paquets */
export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

/** Message de notification « résultats publiés » pour chaque appareil */
export function buildResultMessages(tokens: string[]): PushMessage[] {
  return tokens.map((to) => ({
    to,
    title: 'Résultats publiés',
    body: 'Votre affectation de mobilité est disponible.',
    data: { screen: 'result' },
  }));
}

/** Envoie un paquet de notifications à Expo. Une erreur est loguée, jamais bloquante. */
async function sendBatch(messages: PushMessage[]): Promise<void> {
  try {
    const response = await fetch(env.EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, 'Envoi des notifications push refusé');
    }
  } catch (error) {
    logger.warn({ err: error }, 'Envoi des notifications push impossible');
  }
}

/** Envoie toutes les notifications, par paquets de 100 */
export async function sendPushMessages(messages: PushMessage[]): Promise<void> {
  for (const batch of chunk(messages, EXPO_BATCH_SIZE)) {
    await sendBatch(batch);
  }
}
