// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { handleAdminRequest } from '../../../admin/src/api';
import {
  cleanupStickerbookUsage,
  recordStickerbookUsage,
} from '../../../worker/stickerbook-usage-db';
import { handleTelemetry } from '../../../worker/telemetry';
import { sqliteUsageDb } from '../sqlite-d1';

it('관리자에게 기간 내 중복을 제거한 설치 수와 테마별 통계만 반환한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const { db, sqlite } = sqliteUsageDb();
    const ga4 = vi.fn();
    const send = (clientId: string, event: string, fields = {}) =>
      handleTelemetry(
        new Request('https://lookup.example.test/telemetry', {
          method: 'POST',
          body: JSON.stringify({ clientId, event, version: '1.0.7', ...fields }),
        }),
        { USAGE_DB: db, GA4_MEASUREMENT_ID: 'G-TEST', GA4_API_SECRET: 'test' },
        ga4,
      );
    vi.setSystemTime(new Date('2026-12-16T14:59:00Z'));
    expect((await send('123.456', 'stickerbook_opened')).status).toBe(204);
    vi.setSystemTime(new Date('2026-12-16T15:00:00Z'));
    const events = await Promise.all([
      send('123.456', 'stickerbook_opened'),
      send('123.456', 'stickerbook_pickup_successful', { themeId: 'first', completed: true }),
      send('111.222', 'stickerbook_pickup_successful', { themeId: 'work', completed: false }),
      send('123.456', 'stickerbook_pickup_unsuccessful'),
    ]);
    expect(events.map(({ status }) => status)).toEqual([204, 204, 204, 204]);
    expect((await send('123.456', 'stickerbook_opened', { word: '비밀' })).status).toBe(400);
    expect(
      (
        await send('123.456', 'stickerbook_pickup_successful', {
          themeId: '비밀',
          completed: false,
        })
      ).status,
    ).toBe(400);
    expect(ga4).not.toHaveBeenCalled();
    const response = await handleAdminRequest(
      new Request('https://admin.example.test/api/dashboard?days=7'),
      { ASSETS: { fetch: vi.fn() }, USAGE_DB: db },
    );
    const body = await response.json();
    expect(body).toMatchObject({
      stickerbook: {
        status: 'ready',
        data: {
          openedInstalls: 1,
          openedAndAcquiredInstalls: 1,
          opens: 2,
          attempts: 3,
          acquisitions: 2,
          daily: [
            { date: '2026-12-16', opens: 1, attempts: 0, acquisitions: 0 },
            { date: '2026-12-17', opens: 1, attempts: 3, acquisitions: 2 },
          ],
          themes: expect.arrayContaining([
            { id: 'first', name: '탐험 모지', acquisitions: 1, completions: 1 },
          ]),
        },
      },
    });
    expect(JSON.stringify(body)).not.toContain('client_hash');
    expect(sqlite.prepare('SELECT DISTINCT client_hash FROM stickerbook_usage').all()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ client_hash: expect.stringMatching(/^[0-9a-f]{64}$/) }),
      ]),
    );
    await recordStickerbookUsage(
      db,
      '123.456',
      { event: 'stickerbook_opened' },
      new Date('2026-11-17T00:00Z'),
    );
    await cleanupStickerbookUsage(db);
    expect(sqlite.prepare('SELECT MIN(day) AS day FROM stickerbook_usage').get()).toEqual({
      day: '2026-12-16',
    });
  } finally {
    vi.useRealTimers();
  }
});
