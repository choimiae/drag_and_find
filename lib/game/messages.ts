import type { Mission } from './missions';
import { MAX_QUERY_LENGTH } from '../selection';

export const GAME_STATE_KEY = 'game-state';

export type CollectedWord = {
  word: string;
  missionId: string;
  collectedAt: number;
  method: 'selection' | 'composition';
};

export type GameState = {
  schemaVersion: 1;
  revision: number;
  missionId: string;
  slots: readonly (string | null)[];
  words: readonly CollectedWord[];
};
type Change = { missionId: string; revision: number };
export type GameRequest =
  | { type: 'game:get' }
  | ({ type: 'game:collect-selection'; text: string } & Change)
  | ({ type: 'game:place-syllable'; text: string; syllable: string; index?: number } & Change)
  | ({ type: 'game:clear-slot'; index: number } & Change)
  | ({ type: 'game:clear-composition' | 'game:collect-composition' | 'game:next' } & Change)
  | { type: 'game:reset'; revision: number };
export type WordStatus = 'ok' | 'duplicate' | 'not_in_lexicon';
export type GameStatus =
  WordStatus | 'disabled' | 'stale' | 'invalid' | 'storage_error' | 'connection_error';
export type GameSnapshot = {
  state: GameState;
  mission: Mission;
  count: number;
  complete: boolean;
  hasNext: boolean;
  composition: { word: string; status: WordStatus } | null;
  dictionaryUrls: Record<string, string | null>;
};
export type GameResponse = {
  status: GameStatus;
  snapshot?: GameSnapshot;
  collected?: { word: string; dictionaryUrl: string | null };
};
export type GamePanelRequest =
  { type: 'game:open-selection'; text: string } | { type: 'game:open-panel'; windowId: number };

export function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

export function isRevision(input: unknown): input is number {
  return typeof input === 'number' && Number.isSafeInteger(input) && input >= 0;
}

export function isSelectionText(input: unknown): input is string {
  return typeof input === 'string' && input.length <= MAX_QUERY_LENGTH * 6;
}

export function isGamePanelRequest(input: unknown): input is GamePanelRequest {
  if (!isRecord(input)) return false;
  if (input.type === 'game:open-selection') return isSelectionText(input.text);
  return input.type === 'game:open-panel' && isRevision(input.windowId);
}

export function isGameRequest(input: unknown): input is GameRequest {
  if (!isRecord(input)) return false;
  if (input.type === 'game:get') return true;
  if (!isRevision(input.revision)) return false;
  if (input.type === 'game:reset') return true;
  if (typeof input.missionId !== 'string') return false;
  switch (input.type) {
    case 'game:collect-selection':
      return isSelectionText(input.text);
    case 'game:place-syllable':
      return (
        isSelectionText(input.text) &&
        typeof input.syllable === 'string' &&
        /^[가-힣]$/u.test(input.syllable) &&
        (input.index === undefined || isRevision(input.index))
      );
    case 'game:clear-slot':
      return isRevision(input.index);
    case 'game:collect-composition':
    case 'game:clear-composition':
    case 'game:next':
      return true;
    default:
      return false;
  }
}
