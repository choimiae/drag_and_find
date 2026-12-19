import type { DecorationMetrics } from '../admin/src/types';
import type { DecorationEvent } from '../lib/analytics/decoration';
import { MOJI_THEMES } from '../lib/stickerbook/data';
import { hashClientId, seoulDay, type UsageDatabase } from './usage-db';

export async function recordDecorationUsage(
  db: UsageDatabase,
  clientId: string,
  event: DecorationEvent,
  now = new Date(),
): Promise<void> {
  // 스티커북 열람과 배치를 같은 설치 기준으로 집계한다.
  const clientHash = await hashClientId(`stickerbook:${clientId}`);
  await db
    .prepare(
      `INSERT INTO decoration_usage (day, client_hash, theme_id, placements)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(day, client_hash, theme_id) DO UPDATE SET placements = placements + 1`,
    )
    .bind(seoulDay(now), clientHash, event.themeId)
    .run();
}

export async function getDecorationUsage(
  db: UsageDatabase,
  days: 1 | 7 | 30,
  now = new Date(),
): Promise<DecorationMetrics> {
  const from = seoulDay(now, days - 1);
  const to = seoulDay(now);
  const { results } = await db
    .prepare(
      `WITH selected AS (
      SELECT * FROM decoration_usage WHERE day BETWEEN ? AND ?
    ), per_install AS (
      SELECT client_hash, COUNT(DISTINCT day) AS active_days FROM selected GROUP BY client_hash
    ), opened AS (
      SELECT DISTINCT client_hash FROM stickerbook_usage WHERE day BETWEEN ? AND ? AND opens > 0
    )
    SELECT 'installs' AS kind, '' AS key, 0 AS placements, COUNT(*) AS installs,
      COUNT(CASE WHEN active_days > 1 THEN 1 END) AS repeatInstalls,
      (SELECT COUNT(*) FROM opened) AS openedInstalls,
      (SELECT COUNT(*) FROM opened JOIN per_install USING (client_hash)) AS openedAndDecoratedInstalls
      FROM per_install
    UNION ALL
    SELECT 'daily', day, SUM(placements), COUNT(DISTINCT client_hash), 0, 0, 0
      FROM selected GROUP BY day
    UNION ALL
    SELECT 'theme', theme_id, SUM(placements), 0, 0, 0, 0 FROM selected GROUP BY theme_id`,
    )
    .bind(from, to, from, to)
    .all<{
      kind: 'installs' | 'daily' | 'theme';
      key: string;
      placements: number;
      installs: number;
      repeatInstalls: number;
      openedInstalls: number;
      openedAndDecoratedInstalls: number;
    }>();
  const installs = results.find(({ kind }) => kind === 'installs');
  const daily = results
    .filter(({ kind }) => kind === 'daily')
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ key, installs, placements }) => ({ date: key, installs, placements }));
  const themeRows = new Map(
    results.filter(({ kind }) => kind === 'theme').map((row) => [row.key, row.placements]),
  );
  return {
    decoratedInstalls: installs?.installs ?? 0,
    openedInstalls: installs?.openedInstalls ?? 0,
    openedAndDecoratedInstalls: installs?.openedAndDecoratedInstalls ?? 0,
    repeatInstalls: installs?.repeatInstalls ?? 0,
    placements: daily.reduce((total, day) => total + day.placements, 0),
    daily,
    themes: MOJI_THEMES.map(({ id, name }) => ({ id, name, placements: themeRows.get(id) ?? 0 })),
  };
}

export async function cleanupDecorationUsage(db: UsageDatabase, now = new Date()): Promise<void> {
  await db.prepare('DELETE FROM decoration_usage WHERE day < ?').bind(seoulDay(now, 29)).run();
}
