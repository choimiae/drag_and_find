import { GAME_STATE_KEY, isRecord } from '../game/messages';
import { MISSIONS } from '../game/missions';
import type { KeyValueArea } from '../storage';
import { getMissionReward } from './data';

export const COLLECTION_KEY = 'moji-collection';

export type Discovery = { word: string; themeId: string; collectedAt: number; art?: number };

function migrateLegacy(value: unknown): Discovery[] {
  if (!isRecord(value) || value.schemaVersion !== 1 || !Array.isArray(value.words)) return [];
  const records: Discovery[] = [];
  for (const mission of MISSIONS) {
    const award = getMissionReward(mission.id);
    const words = value.words.filter(
      (entry) =>
        isRecord(entry) &&
        entry.missionId === mission.id &&
        typeof entry.word === 'string' &&
        typeof entry.collectedAt === 'number' &&
        Number.isFinite(entry.collectedAt),
    );
    words.forEach((entry, index) =>
      records.push({
        word: entry.word,
        themeId: mission.id,
        collectedAt: entry.collectedAt,
        ...(index === mission.goal - 1 && award ? { art: award.art } : {}),
      }),
    );
  }
  return records;
}

function isDiscovery(entry: unknown): entry is Discovery {
  return (
    isRecord(entry) &&
    typeof entry.word === 'string' &&
    typeof entry.themeId === 'string' &&
    typeof entry.collectedAt === 'number' &&
    Number.isFinite(entry.collectedAt) &&
    (entry.art === undefined || Number.isSafeInteger(entry.art))
  );
}

/** 보유 기록은 단어 줍기 활성 여부와 별도로 읽을 수 있다. */
export async function readCollectionRecords(area: KeyValueArea): Promise<Discovery[]> {
  const stored = (await area.get(COLLECTION_KEY))[COLLECTION_KEY];
  if (stored !== undefined && (!Array.isArray(stored) || !stored.every(isDiscovery))) {
    throw new Error('수집 기록을 읽을 수 없습니다.');
  }
  return stored ?? migrateLegacy((await area.get(GAME_STATE_KEY))[GAME_STATE_KEY]);
}
