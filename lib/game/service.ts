import type { KeyValueArea } from '../storage';
import { GAME_STATE_KEY, isRecord, isRevision } from './messages';
import type {
  CollectedWord,
  GameRequest,
  GameResponse,
  GameSnapshot,
  GameState,
  WordStatus,
} from './messages';
import { dictionaryUrl } from './dictionary';
import { MISSIONS } from './missions';
import { getInitial, getSelectionActions } from './rules';

function initialState(revision = 0): GameState {
  const mission = MISSIONS[0];
  return {
    schemaVersion: 1,
    revision,
    missionId: mission.id,
    slots: mission.initials.map(() => null),
    words: [],
  };
}

function isCollectedWord(value: unknown): value is CollectedWord {
  if (!isRecord(value)) return false;
  const { word } = value;
  return (
    typeof word === 'string' &&
    /^[가-힣]+$/u.test(word) &&
    typeof value.collectedAt === 'number' &&
    Number.isFinite(value.collectedAt) &&
    (value.method === 'selection' || value.method === 'composition') &&
    MISSIONS.some(
      (mission) => mission.id === value.missionId && mission.initials.length === word.length,
    )
  );
}

function parseState(raw: unknown): GameState {
  if (raw === undefined) return initialState();
  if (!isRecord(raw) || raw.schemaVersion !== 1 || !isRevision(raw.revision)) {
    throw new Error('게임 저장 형식을 읽을 수 없습니다.');
  }
  const mission = MISSIONS.find(({ id }) => id === raw.missionId);
  const slots = raw.slots;
  if (
    !mission ||
    !Array.isArray(slots) ||
    slots.length !== mission.initials.length ||
    !slots.every(
      (slot, index) =>
        slot === null || (typeof slot === 'string' && getInitial(slot) === mission.initials[index]),
    ) ||
    !Array.isArray(raw.words) ||
    !raw.words.every(isCollectedWord)
  ) {
    throw new Error('게임 저장 형식을 읽을 수 없습니다.');
  }
  return {
    schemaVersion: 1,
    revision: raw.revision,
    missionId: mission.id,
    slots,
    words: raw.words,
  };
}

function wordStatus(state: GameState, word: string): WordStatus {
  if (state.words.some((item) => item.word === word)) return 'duplicate';
  return dictionaryUrl(word) ? 'ok' : 'not_in_lexicon';
}

function snapshot(state: GameState): GameSnapshot {
  const mission = MISSIONS.find(({ id }) => id === state.missionId) ?? MISSIONS[0];
  const count = state.words.filter((word) => word.missionId === mission.id).length;
  const word = state.slots.every(Boolean) ? state.slots.join('') : null;
  return {
    state,
    mission,
    count,
    complete: count >= mission.goal,
    hasNext: MISSIONS.indexOf(mission) < MISSIONS.length - 1,
    composition: word ? { word, status: wordStatus(state, word) } : null,
    dictionaryUrls: Object.fromEntries(state.words.map(({ word }) => [word, dictionaryUrl(word)])),
  };
}

export function createGameService(
  area: KeyValueArea,
  enabled: () => Promise<boolean>,
  now = Date.now,
) {
  let queue: Promise<unknown> = Promise.resolve();
  async function apply(request: GameRequest): Promise<GameResponse> {
    if (request.type !== 'game:reset' && !(await enabled())) return { status: 'disabled' };
    const raw = (await area.get(GAME_STATE_KEY))[GAME_STATE_KEY];
    if (request.type === 'game:reset') {
      const revision = isRecord(raw) && isRevision(raw.revision) ? raw.revision : 0;
      if (request.revision !== revision) return { status: 'stale' };
      const cleared = initialState(revision + 1);
      await area.set({ [GAME_STATE_KEY]: cleared });
      return { status: 'ok', snapshot: snapshot(cleared) };
    }
    const state = parseState(raw);
    const current = snapshot(state);
    const failure = (status: GameResponse['status']): GameResponse => ({
      status,
      snapshot: current,
    });
    if (request.type === 'game:get') return { status: 'ok', snapshot: current };

    const change = { ...state, revision: state.revision + 1 };
    if (request.missionId !== current.mission.id) return failure('stale');
    const selectionWord =
      request.type === 'game:collect-selection'
        ? getSelectionActions(request.text, current.mission).directWord
        : null;
    if (selectionWord && wordStatus(state, selectionWord) === 'duplicate')
      return failure('duplicate');
    if (request.revision !== state.revision) return failure('stale');

    let collected: GameResponse['collected'];
    if (request.type === 'game:next') {
      const next = MISSIONS[MISSIONS.indexOf(current.mission) + 1];
      if (!current.complete || !next) return failure('invalid');
      change.missionId = next.id;
      change.slots = next.initials.map(() => null);
    } else if (request.type === 'game:clear-composition') {
      change.slots = current.mission.initials.map(() => null);
    } else if (request.type === 'game:clear-slot' || request.type === 'game:place-syllable') {
      if (current.complete && request.type === 'game:place-syllable') return failure('invalid');
      const slots = [...state.slots];
      if (request.type === 'game:clear-slot') {
        if (!isRevision(request.index) || request.index >= slots.length) return failure('invalid');
        slots[request.index] = null;
      } else {
        const letter = getSelectionActions(request.text, current.mission).letters.find(
          ({ syllable }) => syllable === request.syllable,
        );
        const index =
          request.index ?? (letter?.indices.length === 1 ? letter.indices[0] : undefined);
        if (index === undefined || !letter?.indices.includes(index)) return failure('invalid');
        slots[index] = letter.syllable;
      }
      change.slots = slots;
    } else {
      if (current.complete) return failure('invalid');
      const word =
        request.type === 'game:collect-composition' ? current.composition?.word : selectionWord;
      if (!word) return failure('invalid');
      const status = wordStatus(state, word);
      if (status !== 'ok') return failure(status);
      const method = request.type === 'game:collect-composition' ? 'composition' : 'selection';
      if (method === 'composition') change.slots = current.mission.initials.map(() => null);
      change.words = [
        ...state.words,
        { word, method, missionId: state.missionId, collectedAt: now() },
      ];
      collected = { word, dictionaryUrl: dictionaryUrl(word) };
    }
    await area.set({ [GAME_STATE_KEY]: change });
    return { status: 'ok', snapshot: snapshot(change), collected };
  }

  return (request: GameRequest): Promise<GameResponse> => {
    const pending = queue
      .then(() => apply(request))
      .catch((): GameResponse => ({ status: 'storage_error' }));
    queue = pending;
    return pending;
  };
}
