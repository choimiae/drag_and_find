import { expect, it } from 'vitest';
import { createCollection } from '../../../lib/stickerbook/collection';
import { GAME_STATE_KEY } from '../../../lib/game/messages';
import { memoryArea } from '../memory-area';

it('routes whole words to their own themes and awards each slot once', async () => {
  const collect = createCollection(
    memoryArea(),
    async () => true,
    () => 100,
  );
  expect(await collect({ type: 'moji:collect', text: 'ㄱ' })).toEqual({ status: 'select_word' });
  expect(await collect({ type: 'moji:collect', text: '경제가' })).toEqual({
    status: 'select_word',
    suggestion: '경제',
  });
  expect(await collect({ type: 'moji:collect', text: '바다' })).toEqual({ status: 'no_theme' });
  expect(await collect({ type: 'moji:collect', text: '가능성' })).toEqual({
    status: 'wrong_length',
    initial: 'ㄱ',
    length: '1~2글자',
  });
  const claims = await Promise.all(
    ['경제', '경제', '시간', '강', '경험', '가능성', '기준', '기념사진', '기술', '일'].map((text) =>
      collect({ type: 'moji:collect', text }),
    ),
  );
  expect(claims.map(({ status }) => status)).toEqual([
    'ok',
    'duplicate',
    'ok',
    'wrong_length',
    'ok',
    'ok',
    'wrong_length',
    'ok',
    'complete',
    'ok',
  ]);
  expect(claims[0]).toMatchObject({ record: { word: '경제', art: 1 }, count: 1, total: 4 });
  expect(claims[2]).toMatchObject({ record: { word: '시간', art: 13 }, count: 1, total: 4 });
  expect(claims[4]).toMatchObject({ record: { word: '경험', themeId: 'first' }, count: 2 });
  expect(claims[5]).toMatchObject({ record: { word: '가능성', themeId: 'first' }, count: 3 });
  expect(claims[9]).toMatchObject({ record: { word: '일', themeId: 'third', art: 12 } });
  const book = await collect({ type: 'moji:get' });
  expect(book).toMatchObject({
    records: ['경제', '시간', '경험', '가능성', '기념사진', '일'].map((word) => ({ word })),
  });
});

it.each([
  ['rest', ['나무', '노래', '나들이', '놀이공원'], [4, 7, 17, 18]],
  ['work', ['작업', '직장', '자전거', '자기소개'], [14, 9, 11, 6]],
  ['second', ['사과', '시간', '수영장', '생활용품'], [13, 5, 15, 16]],
  ['third', ['우산', '영화', '이야기', '어린이집'], [12, 10, 19, 20]],
] as const)('collects all four stickers in theme %s in order', async (themeId, words, arts) => {
  const collect = createCollection(memoryArea(), async () => true);
  const results = await Promise.all(words.map((text) => collect({ type: 'moji:collect', text })));
  expect(results).toMatchObject(
    arts.map((art, index) => ({
      status: 'ok',
      count: index + 1,
      total: 4,
      record: { art, themeId, word: words[index] },
    })),
  );
});

it('preserves legacy words and completed awards without granting them again', async () => {
  const area = memoryArea({
    [GAME_STATE_KEY]: {
      schemaVersion: 1,
      revision: 3,
      missionId: 'first',
      slots: [null, null],
      words: ['경제', '기자', '과정'].map((word, index) => ({
        word,
        missionId: 'first',
        collectedAt: index + 1,
        method: 'composition',
      })),
    },
  });
  const collect = createCollection(
    area,
    async () => true,
    () => 100,
  );
  expect(await collect({ type: 'moji:get' })).toMatchObject({
    records: [
      { word: '경제', collectedAt: 1 },
      { word: '기자', collectedAt: 2 },
      { word: '과정', collectedAt: 3, art: 1 },
    ],
  });
  expect(await collect({ type: 'moji:collect', text: '경제' })).toMatchObject({
    status: 'duplicate',
  });
  expect(await collect({ type: 'moji:collect', text: '구조' })).toMatchObject({
    record: { art: 3 },
  });
  await collect({ type: 'moji:reset' });
  expect(await createCollection(area, async () => true)({ type: 'moji:get' })).toEqual({
    status: 'ok',
    records: [],
  });
});
