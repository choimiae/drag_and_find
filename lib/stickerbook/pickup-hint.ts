import type { KeyValueArea } from '../storage';
import type { Discovery } from './collection';

export const PICKUP_HINT_REQUEST = 'moji:claim-pickup-hint';
export const PICKUP_HINT_SEEN_KEY = 'moji-pickup-hint-seen';

export function createPickupHintClaim(
  storage: KeyValueArea,
  loadRecords: () => Promise<readonly Discovery[] | undefined>,
) {
  let pending = Promise.resolve(false);
  return () => {
    pending = pending
      .then(async () => {
        if ((await storage.get(PICKUP_HINT_SEEN_KEY))[PICKUP_HINT_SEEN_KEY] === true) return false;
        const records = await loadRecords();
        if (!records) return false;
        await storage.set({ [PICKUP_HINT_SEEN_KEY]: true });
        return !records.some(({ art }) => art !== undefined);
      })
      .catch(() => false);
    return pending;
  };
}
