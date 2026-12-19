// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { handleAdminRequest } from '../../../admin/src/api';
import {
  cleanupDecorationUsage,
  getDecorationUsage,
  recordDecorationUsage,
} from '../../../worker/decoration-usage-db';
import { handleTelemetry } from '../../../worker/telemetry';
import { sqliteUsageDb } from '../sqlite-d1';

it('웹꾸 성공 이벤트만 익명으로 집계하고 같은 기간의 열람 및 여러 날 배치를 계산한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const { db, sqlite } = sqliteUsageDb();
    const ga4 = vi.fn();
    const send = (clientId: string, event: string, fields = {}) =>
      handleTelemetry(
        new Request('https://lookup.example.test/telemetry', {
          method: 'POST',
          body: JSON.stringify({ clientId, event, version: '1.0.8', ...fields }),
        }),
        { USAGE_DB: db, GA4_MEASUREMENT_ID: 'G-TEST', GA4_API_SECRET: 'test' },
        ga4,
      );
    vi.setSystemTime(new Date('2026-12-18T14:59:00Z'));
    await send('123.456', 'stickerbook_opened');
    await send('555.666', 'stickerbook_opened');
    expect((await send('123.456', 'decoration_placed', { themeId: 'first' })).status).toBe(204);
    expect((await send('123.456', 'decoration_placed', { themeId: 'work' })).status).toBe(204);
    vi.setSystemTime(new Date('2026-12-18T15:00:00Z'));
    expect((await send('123.456', 'decoration_placed', { themeId: 'first' })).status).toBe(204);
    expect((await send('111.222', 'decoration_placed', { themeId: 'first' })).status).toBe(204);
    for (const extra of [
      { themeId: 'missing' },
      { themeId: 'first', origin: 'https://example.test' },
      { themeId: 'first', x: 0.5 },
      { themeId: 'first', art: 1 },
    ]) {
      expect((await send('123.456', 'decoration_placed', extra)).status).toBe(400);
    }
    expect(ga4).not.toHaveBeenCalled();
    const response = await handleAdminRequest(
      new Request('https://admin.example.test/api/dashboard?days=7'),
      { ASSETS: { fetch: vi.fn() }, USAGE_DB: db },
    );
    const body = await response.json();
    expect(body.decoration).toMatchObject({
      status: 'ready',
      data: {
        decoratedInstalls: 2,
        openedInstalls: 2,
        openedAndDecoratedInstalls: 1,
        repeatInstalls: 1,
        placements: 4,
        daily: [
          { date: '2026-12-18', installs: 1, placements: 2 },
          { date: '2026-12-19', installs: 2, placements: 2 },
        ],
        themes: expect.arrayContaining([
          { id: 'first', name: '탐험 모지', placements: 3 },
          { id: 'work', name: '일하는 모지', placements: 1 },
        ]),
      },
    });
    expect(JSON.stringify(body)).not.toContain('client_hash');
    expect(await getDecorationUsage(db, 1)).toMatchObject({
      openedInstalls: 0,
      repeatInstalls: 0,
      placements: 2,
    });
    await recordDecorationUsage(
      db,
      '123.456',
      { event: 'decoration_placed', themeId: 'first' },
      new Date('2026-11-19T00:00Z'),
    );
    await cleanupDecorationUsage(db);
    expect(sqlite.prepare('SELECT MIN(day) AS day FROM decoration_usage').get()).toEqual({
      day: '2026-12-18',
    });
  } finally {
    vi.useRealTimers();
  }
});
