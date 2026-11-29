import { describe, expect, it, vi } from 'vitest';
import { createGameClient } from '../../../lib/game/client';
import type { GameResponse, GameSnapshot } from '../../../lib/game/messages';
import { MISSIONS } from '../../../lib/game/missions';
import { createGamePanelView } from '../../../lib/game/panel-view';

function snapshot(changes: Partial<GameSnapshot> = {}): GameSnapshot {
  return {
    mission: MISSIONS[0],
    state: { schemaVersion: 1, revision: 1, missionId: 'first', slots: [null, null], words: [] },
    count: 0,
    complete: false,
    hasNext: true,
    composition: null,
    dictionaryUrls: {},
    ...changes,
  };
}

function setup() {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const send = vi.fn<() => Promise<GameResponse>>();
  const refresh = vi.fn();
  const view = createGamePanelView(root, send, refresh);
  return { root, send, refresh, view };
}

describe('초성 미션 패널 상태', () => {
  it('대기 화면과 조합에서 다음 행동을 안내한다', () => {
    const { root, view } = setup();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('불러오는 중');
    const base = snapshot();
    view.update({
      status: 'ok',
      snapshot: snapshot({
        state: { ...base.state, slots: ['경', '제'] },
        composition: { word: '경제', status: 'duplicate' },
      }),
    });
    expect(root.querySelector('.game-selection h3')?.textContent).toBe('선택한 글');
    expect(root.querySelector('.game-composition + .game-notice')?.textContent).toContain(
      '이미 모은 단어예요.',
    );
    expect(root.querySelector('.game-composition + .game-notice')?.textContent).toContain(
      '다른 글자를 담아 보세요.',
    );
    expect(root.querySelector('.game-merged')).toBeNull();
  });

  it('미션이 끝나면 남은 조합 대신 완료 안내와 다음 미션을 보여준다', () => {
    const { root, view } = setup();
    const base = snapshot();
    const complete = snapshot({
      state: { ...base.state, slots: ['경', '제'] },
      count: 3,
      complete: true,
      composition: { word: '경제', status: 'duplicate' },
    });
    view.update({ status: 'ok', snapshot: complete });
    expect(root.querySelector('.game-composition')).toBeNull();
    expect(root.textContent).not.toContain('이미 모은 단어예요.');
    expect(root.querySelector('.game-completion')?.textContent).toContain('담아 둔 글자');
    expect(root.querySelector('.game-completion button')?.textContent).toBe('다음 미션 시작');
    view.update({
      status: 'ok',
      snapshot: { ...complete, hasNext: false, state: { ...complete.state, revision: 2 } },
    });
    expect(root.querySelector('.game-completion')?.textContent).toContain(
      '모든 미션을 완료했어요.',
    );
    expect(root.querySelector('.game-completion button')).toBeNull();
  });

  it('실패한 수집을 같은 조합으로 다시 시도할 수 있다', async () => {
    const { root, send, view } = setup();
    const base = snapshot();
    view.update({
      status: 'ok',
      snapshot: snapshot({
        state: { ...base.state, slots: ['경', '제'] },
        composition: { word: '경제', status: 'ok' },
      }),
    });
    send.mockResolvedValue({ status: 'storage_error' });
    root.querySelector<HTMLButtonElement>('.game-merged')?.click();
    await vi.waitFor(() =>
      expect(root.querySelector('.game-notice button')?.textContent).toBe('다시 시도'),
    );
    root.querySelector<HTMLButtonElement>('.game-notice button')?.click();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
  });

  it('백그라운드의 응답이 없을 때 저장 오류와 구분한다', async () => {
    const client = createGameClient(async () => {
      throw new Error('Receiving end does not exist');
    });
    const response = await client({ type: 'game:get' });
    expect(response.status).toBe('connection_error');
    const { root, refresh, view } = setup();
    view.update(response);
    expect(root.textContent).toContain('확장 프로그램과 연결하지 못했어요.');
    root.querySelector<HTMLButtonElement>('button')?.click();
    expect(refresh).toHaveBeenCalledOnce();
  });
});
