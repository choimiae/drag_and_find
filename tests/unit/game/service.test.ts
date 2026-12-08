import { describe, expect, it } from 'vitest';
import { getSelectionActions } from '../../../lib/game/rules';
import { createGameService } from '../../../lib/game/service';
import { dictionaryUrl } from '../../../lib/game/dictionary';
import { MISSIONS } from '../../../lib/game/missions';
import { GAME_STATE_KEY } from '../../../lib/game/messages';
import { memoryArea } from '../memory-area';

const mission = MISSIONS[0]!;
const start = { missionId: 'first', revision: 0 };
const collect = (text: string, revision: number) =>
  ({ type: 'game:collect-selection', text, missionId: 'first', revision }) as const;
function setup() {
  const storage = memoryArea();
  return {
    storage,
    game: createGameService(
      storage,
      async () => true,
      () => 1_000,
    ),
  };
}
describe('초성 미션', () => {
  it('문장부호 및 분해된 한글을 정리하되 조사까지 선택한 단어는 글자 후보만 제공한다', () => {
    expect(getSelectionActions('“경제”'.normalize('NFD'), mission).directWord).toBe('경제');
    expect(getSelectionActions('경제는', mission)).toEqual({
      directWord: null,
      letters: [
        { syllable: '경', indices: [0] },
        { syllable: '제', indices: [1] },
      ],
    });
    expect(getSelectionActions('방문', mission)).toEqual({ directWord: null, letters: [] });
  });

  it('공식 사전 자료에서 두 미션의 단어에 대한 링크를 찾는다', () => {
    for (const word of ['경제', '기자', '가족', '시간', '사과', '성공']) {
      expect(dictionaryUrl(word)).toMatch(/^https:\/\/krdict\.korean\.go\.kr\//);
    }
    expect(dictionaryUrl('갛잫')).toBeNull();
  });

  it('다른 탭에서 같은 표제를 수집해도 한 번만 세고 유효하지 않은 표제를 거절한다', async () => {
    const { game } = setup();
    const results = await Promise.all([game(collect('경제', 0)), game(collect('경제', 0))]);
    expect(results.map((r) => r.status)).toEqual(['ok', 'duplicate']);
    expect((await game(collect('갛잫', 1))).status).toBe('not_in_lexicon');
    expect((await game({ type: 'game:get' })).snapshot?.count).toBe(1);
  });

  it('새 백그라운드에서도 조합을 복원하고 성공한 조합만 칸을 비운다', async () => {
    const { storage, game } = setup();
    await game({ type: 'game:place-syllable', text: '기존', syllable: '기', ...start });
    await game({
      type: 'game:place-syllable',
      text: '자료',
      syllable: '자',
      ...start,
      revision: 1,
    });
    const resumed = createGameService(
      storage,
      async () => true,
      () => 1_000,
    );
    expect((await resumed({ type: 'game:get' })).snapshot?.composition).toEqual({
      word: '기자',
      status: 'ok',
    });
    const result = await resumed({ type: 'game:collect-composition', ...start, revision: 2 });
    expect(result.snapshot?.state.slots).toEqual([null, null]);
    expect(result.snapshot?.state.words).toEqual([
      { word: '기자', method: 'composition', missionId: 'first', collectedAt: 1000 },
    ]);
  });

  it('목표 달성 후 사용자가 요청할 때만 미션을 바꾼다', async () => {
    const { game } = setup();
    for (const [index, word] of ['경제', '가족', '과정'].entries())
      await game(collect(word, index));
    const complete = await game({ type: 'game:get' });
    expect(complete.snapshot).toMatchObject({ complete: true, count: 3, mission: { id: 'first' } });
    const next = await game({ type: 'game:next', ...start, revision: 3 });
    expect(next.snapshot).toMatchObject({
      complete: false,
      count: 0,
      mission: { id: 'second' },
      state: { words: expect.arrayContaining([expect.objectContaining({ word: '경제' })]) },
    });
  });

  it('조합을 한 번에 비우면서 기록과 진행도를 보존한다', async () => {
    const { game } = setup();
    await game(collect('경제', 0));
    await game({
      type: 'game:place-syllable',
      text: '기자',
      syllable: '기',
      ...start,
      revision: 1,
    });
    await game({
      type: 'game:place-syllable',
      text: '기자',
      syllable: '자',
      ...start,
      revision: 2,
    });
    const request = { type: 'game:clear-composition', ...start, revision: 3 } as const;
    expect(await game(request)).toMatchObject({
      status: 'ok',
      snapshot: {
        count: 1,
        state: { revision: 4, slots: [null, null], words: [{ word: '경제' }] },
      },
    });
    expect(await game(request)).toMatchObject({ status: 'stale' });
  });

  it('이전 두 글자 기록에서 반복 초성 미션으로 넘어가고 지정한 칸에만 담는다', async () => {
    const oldWords = ['사과', '시간', '성공'].map((word) => ({
      word,
      missionId: 'second',
      collectedAt: 1,
      method: 'composition',
    }));
    const storage = memoryArea({
      [GAME_STATE_KEY]: {
        schemaVersion: 1,
        revision: 6,
        missionId: 'second',
        slots: [null, null],
        words: oldWords,
      },
    });
    const game = createGameService(storage, async () => true);
    const next = await game({ type: 'game:next', missionId: 'second', revision: 6 });
    expect(next.snapshot).toMatchObject({
      mission: { initials: ['ㅇ', 'ㄱ', 'ㄱ'] },
      state: { slots: [null, null, null], words: oldWords },
    });
    const missionId = next.snapshot!.mission.id;
    const request = {
      type: 'game:place-syllable',
      missionId,
      revision: 7,
      text: '애국가',
      syllable: '가',
    } as const;
    expect(await game(request)).toMatchObject({ status: 'invalid' });
    expect(await game({ ...request, index: 0 })).toMatchObject({ status: 'invalid' });
    expect(await game({ ...request, index: 2 })).toMatchObject({
      status: 'ok',
      snapshot: { state: { slots: [null, null, '가'] } },
    });
    await game({ ...request, revision: 8, syllable: '애' });
    await game({ ...request, revision: 9, syllable: '국', index: 1 });
    const collected = await game({ type: 'game:collect-composition', missionId, revision: 10 });
    expect(collected).toMatchObject({
      status: 'ok',
      snapshot: { count: 1, state: { slots: [null, null, null] } },
      collected: { word: '애국가' },
    });
    expect(
      (await createGameService(storage, async () => true)({ type: 'game:get' })).snapshot?.state
        .words,
    ).toEqual([...oldWords, expect.objectContaining({ word: '애국가', missionId })]);
  });

  it('저장 오류가 나면 수집을 확정하지 않고 같은 요청을 재시도할 수 있다', async () => {
    const storage = memoryArea();
    let fail = true;
    const game = createGameService(
      {
        get: storage.get,
        async set(items) {
          if (fail) throw new Error('storage unavailable');
          await storage.set(items);
        },
      },
      async () => true,
    );
    expect(await game(collect('경제', 0))).toEqual({ status: 'storage_error' });
    expect((await game({ type: 'game:get' })).snapshot?.count).toBe(0);
    fail = false;
    expect((await game(collect('경제', 0))).snapshot?.count).toBe(1);
  });

  it('미션을 꺼도 수집 기록을 보존하고 명시적 초기화를 허용한다', async () => {
    const storage = memoryArea();
    let enabled = true;
    const game = createGameService(storage, async () => enabled);
    await game(collect('경제', 0));
    enabled = false;
    expect((await game(collect('가족', 1))).status).toBe('disabled');
    enabled = true;
    expect((await game({ type: 'game:get' })).snapshot?.count).toBe(1);
    enabled = false;
    expect((await game({ type: 'game:reset', revision: 1 })).status).toBe('ok');
    enabled = true;
    expect((await game({ type: 'game:get' })).snapshot?.count).toBe(0);
  });
});
