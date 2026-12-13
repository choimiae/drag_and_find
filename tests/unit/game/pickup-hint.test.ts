import { describe, expect, it } from 'vitest';
import { createPickupHintClaim, PICKUP_HINT_SEEN_KEY } from '../../../lib/stickerbook/pickup-hint';
import { memoryArea } from '../memory-area';

describe('모지 첫 단어 줍기 안내', () => {
  it('동시에 요청한 탭 중 한 곳에서만 표시하고 다시 시작해도 유지한다', async () => {
    const area = memoryArea();
    const claim = createPickupHintClaim(area, async () => []);

    await expect(Promise.all([claim(), claim()])).resolves.toEqual([true, false]);
    await expect(createPickupHintClaim(area, async () => [])()).resolves.toBe(false);
  });

  it('스티커를 얻은 사용자는 안내를 건너뛴다', async () => {
    const area = memoryArea();
    const claim = createPickupHintClaim(area, async () => [
      { word: '경제', art: 1, themeId: 'first', collectedAt: 1 },
    ]);

    await expect(claim()).resolves.toBe(false);
    expect(await area.get(PICKUP_HINT_SEEN_KEY)).toEqual({ [PICKUP_HINT_SEEN_KEY]: true });
  });
});
