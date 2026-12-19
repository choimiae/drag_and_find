import type { StickerbookMetrics } from '../admin/src/types';
import type { StickerbookEvent } from '../lib/analytics/stickerbook';
import { MOJI_THEMES } from '../lib/stickerbook/data';
import { hashClientId, seoulDay, type UsageDatabase } from './usage-db';

export async function recordStickerbookUsage(
  db: UsageDatabase,
  clientId: string,
  event: StickerbookEvent,
  now = new Date(),
): Promise<void> {
  const clientHash = await hashClientId(`stickerbook:${clientId}`);
  const opened = event.event === 'stickerbook_opened';
  const acquired = event.event === 'stickerbook_pickup_successful';
  await db
    .prepare(
      `INSERT INTO stickerbook_usage
      (day, client_hash, theme_id, opens, attempts, acquisitions, completions)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(day, client_hash, theme_id) DO UPDATE SET
        opens = opens + excluded.opens,
        attempts = attempts + excluded.attempts,
        acquisitions = acquisitions + excluded.acquisitions,
        completions = completions + excluded.completions`,
    )
    .bind(
      seoulDay(now),
      clientHash,
      acquired ? event.themeId : '',
      Number(opened),
      Number(!opened),
      Number(acquired),
      Number(acquired && event.completed),
    )
    .run();
}

export async function getStickerbookUsage(
  db: UsageDatabase,
  days: 1 | 7 | 30,
  now = new Date(),
): Promise<StickerbookMetrics> {
  const { results } = await db
    .prepare(
      `WITH selected AS (
      SELECT * FROM stickerbook_usage WHERE day BETWEEN ? AND ?
    ), per_install AS (
      SELECT SUM(opens) AS opens, SUM(acquisitions) AS acquisitions
      FROM selected GROUP BY client_hash
    )
    SELECT 'installs' AS kind, '' AS key, 0 AS opens, 0 AS attempts, 0 AS acquisitions,
      0 AS completions, COUNT(CASE WHEN opens > 0 THEN 1 END) AS openedInstalls,
      COUNT(CASE WHEN opens > 0 AND acquisitions > 0 THEN 1 END) AS openedAndAcquiredInstalls
      FROM per_install
    UNION ALL
    SELECT 'daily', day, SUM(opens), SUM(attempts), SUM(acquisitions), SUM(completions), 0, 0
      FROM selected GROUP BY day
    UNION ALL
    SELECT 'theme', theme_id, 0, 0, SUM(acquisitions), SUM(completions), 0, 0
      FROM selected WHERE theme_id <> '' GROUP BY theme_id`,
    )
    .bind(seoulDay(now, days - 1), seoulDay(now))
    .all<{
      kind: 'installs' | 'daily' | 'theme';
      key: string;
      opens: number;
      attempts: number;
      acquisitions: number;
      completions: number;
      openedInstalls: number;
      openedAndAcquiredInstalls: number;
    }>();

  const installs = results.find(({ kind }) => kind === 'installs');
  const daily = results
    .filter(({ kind }) => kind === 'daily')
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ key, opens, attempts, acquisitions }) => ({
      date: key,
      opens,
      attempts,
      acquisitions,
    }));
  const themeRows = new Map(
    results.filter(({ kind }) => kind === 'theme').map((row) => [row.key, row]),
  );
  return {
    openedInstalls: installs?.openedInstalls ?? 0,
    openedAndAcquiredInstalls: installs?.openedAndAcquiredInstalls ?? 0,
    opens: daily.reduce((total, day) => total + day.opens, 0),
    attempts: daily.reduce((total, day) => total + day.attempts, 0),
    acquisitions: daily.reduce((total, day) => total + day.acquisitions, 0),
    daily,
    themes: MOJI_THEMES.map(({ id, name }) => ({
      id,
      name,
      acquisitions: themeRows.get(id)?.acquisitions ?? 0,
      completions: themeRows.get(id)?.completions ?? 0,
    })),
  };
}

export async function cleanupStickerbookUsage(db: UsageDatabase, now = new Date()): Promise<void> {
  await db.prepare('DELETE FROM stickerbook_usage WHERE day < ?').bind(seoulDay(now, 29)).run();
}
