import { describe, expect, it } from 'vitest';
import type { CollectedWord } from '../../../lib/game/messages';
import { getEarnedMoji } from '../../../lib/stickerbook/data';

function savedWords(missionId: string, ...words: string[]): CollectedWord[] {
  return words.map((word) => ({ word, missionId, collectedAt: 1, method: 'composition' }));
}

describe('미션 완료로 얻는 모지', () => {
  it('목표 미달인 미션과 초기화한 기록에는 모지가 없다', () => {
    expect(getEarnedMoji(savedWords('first', '경제', '기자'))).toEqual([]);
    expect(getEarnedMoji([])).toEqual([]);
  });

  it('기존 저장 기록에서 완료한 미션의 보상을 한 번씩 복원한다', () => {
    const words = [
      ...savedWords('first', '경제', '기자', '과정', '공장'),
      ...savedWords('second', '사과', '시간', '성공'),
      ...savedWords('third', '애국가', '야구공', '양고기'),
    ];
    expect(getEarnedMoji(words)).toEqual([1, 13, 12]);
    expect(getEarnedMoji(structuredClone(words))).toEqual([1, 13, 12]);
  });
});
