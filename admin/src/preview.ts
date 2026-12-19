import type { DashboardResponse } from './types';
import { MOJI_THEMES } from '../../lib/stickerbook/data';

const updatedAt = new Date().toISOString();

export function previewDashboard(days: 1 | 7 | 30): DashboardResponse {
  const count = days === 1 ? 1 : days;
  const daily = Array.from({ length: count }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - count + index + 1);
    return {
      date: new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10),
      completed: 14 + ((index * 7) % 19),
      failed: index % 5 === 0 ? 2 : 1,
    };
  });
  const stickerbookDaily = daily.map(({ date }) => {
    const day = Number(date.slice(-2));
    return {
      date,
      opens: 7 + ((day * 5) % 14),
      attempts: 4 + ((day * 7) % 12),
      acquisitions: 2 + ((day * 3) % 4),
    };
  });
  const acquisitions = stickerbookDaily.reduce((sum, day) => sum + day.acquisitions, 0);
  const themeWeights = [4, 2, 3, 1, 2];
  let weight = 0;
  const themes = MOJI_THEMES.map(({ id, name }, index) => {
    const before = Math.floor((acquisitions * weight) / 12);
    weight += themeWeights[index] ?? 0;
    const collected = Math.floor((acquisitions * weight) / 12) - before;
    return { id, name, acquisitions: collected, completions: Math.floor(collected / 4) };
  });
  const decorationDaily = daily.map(({ date }) => {
    const day = Number(date.slice(-2));
    const installs = 2 + (day % 5);
    return { date, installs, placements: installs + (day % 4) };
  });
  const placements = decorationDaily.reduce((sum, day) => sum + day.placements, 0);
  const decoratedInstalls = Math.min(
    count * 3,
    decorationDaily.reduce((sum, day) => sum + day.installs, 0),
  );
  let decorationWeight = 0;
  const decorationThemes = MOJI_THEMES.map(({ id, name }, index) => {
    const before = Math.floor((placements * decorationWeight) / 12);
    decorationWeight += themeWeights[index] ?? 0;
    return { id, name, placements: Math.floor((placements * decorationWeight) / 12) - before };
  });
  return {
    days,
    usage: {
      status: 'ready',
      updatedAt,
      data: {
        activeInstalls: 128,
        completed: daily.reduce((sum, day) => sum + day.completed, 0),
        failed: daily.reduce((sum, day) => sum + day.failed, 0),
        daily,
      },
    },
    liveUsage: {
      status: 'ready',
      updatedAt,
      data: {
        activeInstalls: 128,
        completed: daily.reduce((sum, day) => sum + day.completed, 0),
        failed: daily.reduce((sum, day) => sum + day.failed, 0),
        daily,
      },
    },
    store: {
      status: 'ready',
      updatedAt,
      data: { installs: 76, uninstalls: 9, users: 412, impressions: 3100, pageViews: 2430 },
    },
    stickerbook: {
      status: 'ready',
      updatedAt,
      data: {
        openedInstalls: count * 8,
        openedAndAcquiredInstalls: Math.min(count * 3, acquisitions),
        opens: stickerbookDaily.reduce((sum, day) => sum + day.opens, 0),
        attempts: stickerbookDaily.reduce((sum, day) => sum + day.attempts, 0),
        acquisitions,
        daily: stickerbookDaily,
        themes,
      },
    },
    decoration: {
      status: 'ready',
      updatedAt,
      data: {
        decoratedInstalls,
        openedInstalls: count * 8,
        openedAndDecoratedInstalls: Math.floor(decoratedInstalls * 0.8),
        repeatInstalls: count > 1 ? Math.floor(decoratedInstalls * 0.3) : 0,
        placements,
        daily: decorationDaily,
        themes: decorationThemes,
      },
    },
    health: { status: 'ready', updatedAt, data: { httpStatus: 200, latencyMs: 420 } },
  };
}
