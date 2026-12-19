import { describe, expect, it } from 'vitest';
import { createDecorationService } from '../../lib/decoration/service';
import { DECORATION_KEY, loadDecoration, websiteOrigin } from '../../lib/decoration/state';
import { COLLECTION_KEY } from '../../lib/stickerbook/collection';
import { memoryArea } from './memory-area';

const origin = 'https://example.test';
const geometry = { x: 0.5, y: 0.5, size: 96, rotation: 0 };
const record = { word: '경제', themeId: 'first', collectedAt: 1, art: 1 };

describe('moji web decoration', () => {
  it('adds only earned moji, supports duplicates and keeps the collection independent', async () => {
    const area = memoryArea({ [COLLECTION_KEY]: [record] });
    let sequence = 0;
    const service = createDecorationService(area, () => String(++sequence));
    expect(await service.request({ type: 'decor:add', art: 3, geometry }, origin)).toEqual({
      ok: false,
      error: 'unowned',
    });
    await Promise.all([
      service.request({ type: 'decor:add', art: 1, geometry }, origin),
      service.request({ type: 'decor:add', art: 1, geometry }, origin),
    ]);
    await service.request({ type: 'decor:add', art: 1, geometry }, 'https://other.test');
    const state = await loadDecoration(area);
    expect(state.sites[origin]?.map(({ id }) => id)).toEqual(['1', '2']);
    expect(state.sites['https://other.test']).toHaveLength(1);
    expect(state.locked).toBe(false);
    await service.request({ type: 'decor:finish' }, origin);
    expect((await loadDecoration(area)).locked).toBe(true);
    expect(await service.request({ type: 'decor:remove', id: '1' }, origin)).toEqual({
      ok: false,
      error: 'locked',
    });
    await service.request({ type: 'decor:settings', visible: false, locked: false });
    await service.request({ type: 'decor:clear' }, origin);
    expect((await loadDecoration(area)).sites[origin]).toBeUndefined();
    expect((await loadDecoration(area)).sites['https://other.test']).toHaveLength(1);
    expect(await area.get(COLLECTION_KEY)).toEqual({ [COLLECTION_KEY]: [record] });
    expect(await service.request({ type: 'decor:update', id: '2', geometry }, origin)).toEqual({
      ok: false,
      error: 'invalid',
    });
    expect((await loadDecoration(area)).visible).toBe(false);
  });

  it('preserves hidden placements without opening the editor', async () => {
    const area = memoryArea({ [COLLECTION_KEY]: [record] });
    const service = createDecorationService(area, () => 'placement');
    await service.request({ type: 'decor:settings', visible: false });
    await service.request({ type: 'decor:add', art: 1, geometry }, origin);
    expect((await loadDecoration(area)).locked).toBe(true);
    expect((await loadDecoration(area)).sites[origin]).toHaveLength(1);
  });

  it('preserves malformed storage and normalizes only HTTP(S) origins', async () => {
    const malformed = { schemaVersion: 999, sites: {} };
    const area = memoryArea({ [DECORATION_KEY]: malformed });
    expect(
      await createDecorationService(area).request({ type: 'decor:settings', locked: false }),
    ).toEqual({ ok: false, error: 'storage_error' });
    expect(await area.get(DECORATION_KEY)).toEqual({ [DECORATION_KEY]: malformed });
    expect(websiteOrigin('https://example.test/a?query=private')).toBe(origin);
    expect(websiteOrigin('chrome://settings')).toBeUndefined();
  });

  it('keeps art and id immutable and resets both records in a confirmed reset', async () => {
    const area = memoryArea({ [COLLECTION_KEY]: [record] });
    const service = createDecorationService(area, () => 'placement');
    await service.request({ type: 'decor:add', art: 1, geometry }, origin);
    await service.request({ type: 'decor:settings', locked: false });
    const forged = { ...geometry, art: 3, id: 'other' };
    await service.request({ type: 'decor:update', id: 'placement', geometry: forged }, origin);
    expect((await loadDecoration(area)).sites[origin]).toEqual([
      { ...geometry, art: 1, id: 'placement' },
    ]);
    await area.set({ [DECORATION_KEY]: { schemaVersion: 999 } });
    expect((await service.resetCollection()).ok).toBe(true);
    expect((await loadDecoration(area)).sites).toEqual({});
    expect(await area.get(COLLECTION_KEY)).toEqual({ [COLLECTION_KEY]: [] });
  });
});
