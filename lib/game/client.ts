import { isRecord } from './messages';
import type { GameRequest, GameResponse } from './messages';

const STATUSES: ReadonlySet<unknown> = new Set([
  'ok',
  'disabled',
  'stale',
  'duplicate',
  'not_in_lexicon',
  'invalid',
  'storage_error',
]);

export function createGameClient(send: (request: GameRequest) => Promise<unknown>) {
  return async (request: GameRequest): Promise<GameResponse> => {
    try {
      const value = await send(request);
      if (
        isRecord(value) &&
        STATUSES.has(value.status) &&
        (value.snapshot === undefined || isRecord(value.snapshot))
      ) {
        // The background validates the stored data before constructing this response.
        return value as GameResponse;
      }
    } catch {
      // Extension updates and storage failures share the same retry path.
    }
    return { status: 'storage_error' };
  };
}
