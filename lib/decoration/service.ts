import { readCollectionRecords } from '../stickerbook/records';
import { COLLECTION_KEY } from '../stickerbook/records';
import { GAME_STATE_KEY } from '../game/messages';
import type { KeyValueArea } from '../storage';
import {
  DECORATION_KEY,
  loadDecoration,
  parseDecorationState,
  websiteOrigin,
  type DecorationRequest,
  type DecorationResponse,
  type DecorationState,
  type Placement,
  type PlacementGeometry,
} from './state';

const geometryOf = ({ x, y, size, rotation }: PlacementGeometry): PlacementGeometry => ({
  x,
  y,
  size,
  rotation,
});

export function createDecorationService(
  area: KeyValueArea,
  createId: () => string = () => crypto.randomUUID(),
) {
  let queue: Promise<unknown> = Promise.resolve();

  function run(work: () => Promise<DecorationResponse>): Promise<DecorationResponse> {
    const result = queue
      .then(work)
      .catch((): DecorationResponse => ({ ok: false, error: 'storage_error' }));
    queue = result;
    return result;
  }

  async function save(state: DecorationState, placement?: Placement): Promise<DecorationResponse> {
    await area.set({ [DECORATION_KEY]: state });
    return { ok: true, state, ...(placement ? { placement } : {}) };
  }

  function request(message: DecorationRequest, origin?: string): Promise<DecorationResponse> {
    return run(async () => {
      const state = await loadDecoration(area);
      if (message.type === 'decor:get') return { ok: true, state };
      if (message.type === 'decor:settings') {
        return save({
          ...state,
          visible: message.visible ?? state.visible,
          locked: message.locked ?? state.locked,
        });
      }
      if (!origin || websiteOrigin(origin) !== origin) return { ok: false, error: 'invalid' };
      if (message.type === 'decor:finish') return save({ ...state, locked: true });
      let placements = state.sites[origin] ?? [];
      let added: Placement | undefined;
      if (message.type === 'decor:add') {
        const records = await readCollectionRecords(area);
        if (!records.some(({ art }) => art === message.art)) return { ok: false, error: 'unowned' };
        added = { ...geometryOf(message.geometry), art: message.art, id: createId() };
        placements = [...placements, added];
      } else {
        if (state.locked) return { ok: false, error: 'locked' };
        if (message.type === 'decor:clear') placements = [];
        else {
          if (!placements.some(({ id }) => id === message.id))
            return { ok: false, error: 'invalid' };
          placements =
            message.type === 'decor:remove'
              ? placements.filter(({ id }) => id !== message.id)
              : placements.map((placement) =>
                  placement.id === message.id
                    ? { ...placement, ...geometryOf(message.geometry) }
                    : placement,
                );
        }
      }
      const sites = { ...state.sites };
      if (placements.length) sites[origin] = placements;
      else delete sites[origin];
      return save(
        {
          ...state,
          sites,
          locked:
            message.type === 'decor:remove' || (added && state.visible ? false : state.locked),
        },
        added,
      );
    });
  }

  function resetCollection() {
    return run(async () => {
      const current = (await area.get(DECORATION_KEY))[DECORATION_KEY];
      let state: DecorationState;
      try {
        state = { ...parseDecorationState(current), sites: {} };
      } catch {
        state = parseDecorationState(undefined);
      }
      await area.set({ [DECORATION_KEY]: state, [COLLECTION_KEY]: [], [GAME_STATE_KEY]: null });
      return { ok: true, state };
    });
  }

  return { request, resetCollection };
}
