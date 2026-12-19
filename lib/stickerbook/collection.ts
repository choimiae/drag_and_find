import { dictionaryUrl } from '../game/dictionary';
import { GAME_STATE_KEY, isRecord, isSelectionText } from '../game/messages';
import { getInitial } from '../game/rules';
import type { KeyValueArea } from '../storage';
import { MOJI_THEMES, stickerWordLength } from './data';
import { COLLECTION_KEY, readCollectionRecords, type Discovery } from './records';

export { COLLECTION_KEY, readCollectionRecords, type Discovery } from './records';
export type CollectionRequest =
  { type: 'moji:get' | 'moji:reset' } | { type: 'moji:collect'; text: string };
export type CollectionResponse =
  | { status: 'ok'; records: Discovery[] }
  | {
      status: 'ok';
      record: Discovery & { art: number };
      name: string;
      theme: string;
      count: number;
      total: number;
    }
  | { status: 'select_word'; suggestion?: string }
  | { status: 'wrong_length'; initial: string; length: string }
  | { status: 'no_theme' | 'not_in_dictionary' }
  | { status: 'invalid' | 'disabled' | 'duplicate' | 'complete' | 'storage_error' };

export function isCollectionRequest(value: unknown): value is CollectionRequest {
  if (!isRecord(value)) return false;
  return (
    value.type === 'moji:get' ||
    value.type === 'moji:reset' ||
    (value.type === 'moji:collect' && isSelectionText(value.text))
  );
}

function matchCollection(text: string) {
  const word = text.normalize('NFC').replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '');
  if (!/^[가-힣]+$/u.test(word)) return { status: 'select_word' } as const;
  const initial = getInitial(word.charAt(0));
  const theme = MOJI_THEMES.find((candidate) => candidate.initial === initial);
  if (!theme) return { status: 'no_theme' } as const;
  if (dictionaryUrl(word)) {
    return {
      status: 'matched',
      word,
      theme,
      themeId: theme.id,
      initial: theme.initial,
    } as const;
  }
  for (let end = word.length - 1; end >= 2; end -= 1) {
    const suggestion = word.slice(0, end);
    if (dictionaryUrl(suggestion)) return { status: 'select_word', suggestion } as const;
  }
  return { status: 'not_in_dictionary' } as const;
}

export function createCollection(
  area: KeyValueArea,
  enabled: () => Promise<boolean>,
  now = Date.now,
  reset = () => area.set({ [COLLECTION_KEY]: [], [GAME_STATE_KEY]: null }),
) {
  let queue: Promise<unknown> = Promise.resolve();

  return (request: CollectionRequest): Promise<CollectionResponse> => {
    const result = queue
      .then(async (): Promise<CollectionResponse> => {
        if (request.type === 'moji:reset') {
          await reset();
          return { status: 'ok', records: [] };
        }
        if (!(await enabled())) return { status: 'disabled' };
        const match = request.type === 'moji:collect' ? matchCollection(request.text) : null;
        if (match && match.status !== 'matched') return match;
        const records = await readCollectionRecords(area);
        if (request.type === 'moji:get') return { status: 'ok', records };
        if (!match) return { status: 'invalid' };
        const { word, theme, themeId, initial } = match;
        const history = records.filter((entry) => entry.themeId === themeId);
        if (history.some((entry) => entry.word === word)) return { status: 'duplicate' };
        const owned = new Set(history.map(({ art }) => art));
        const nextIndex = theme.stickers.findIndex(({ art }) => !owned.has(art));
        const sticker = theme.stickers[nextIndex];
        if (!sticker) return { status: 'complete' };
        const { min, max, label } = stickerWordLength(nextIndex);
        if (word.length < min || word.length > max) {
          return { status: 'wrong_length', initial, length: label };
        }
        const record = { word, themeId, collectedAt: now(), art: sticker.art };
        const count = theme.stickers.filter(({ art }) => owned.has(art)).length + 1;
        await area.set({ [COLLECTION_KEY]: [...records, record] });
        return {
          status: 'ok',
          record,
          name: sticker.name,
          theme: theme.name,
          count,
          total: theme.stickers.length,
        };
      })
      .catch((): CollectionResponse => ({ status: 'storage_error' }));
    queue = result;
    return result;
  };
}
