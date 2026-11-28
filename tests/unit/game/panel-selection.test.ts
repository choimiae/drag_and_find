import { expect, it } from 'vitest';
import { createGamePanelSelectionHandler } from '../../../lib/game/panel-selection';
import { memoryArea } from '../memory-area';

it('클릭한 창을 먼저 열고 그 창에 선택 문자열만 전달한다', async () => {
  const area = memoryArea();
  const order: number[] = [];
  const handle = createGamePanelSelectionHandler(
    area,
    async (windowId) => {
      order.push(windowId);
    },
    async () => true,
  );
  const pending = handle({ type: 'game:open-selection', text: '“경제”' }, 7);
  expect(order).toEqual([7]);
  expect(await pending).toBe(true);
  expect(await area.get('game-panel-selection:7')).toEqual({
    'game-panel-selection:7': { text: '경제', requestId: expect.any(String) },
  });
  expect(await area.get('game-panel-selection:8')).toEqual({});
});

it('동시에 전달한 두 선택은 마지막 요청만 남긴다', async () => {
  const area = memoryArea();
  let openFirst!: () => void;
  const first = new Promise<void>((resolve) => {
    openFirst = resolve;
  });
  let calls = 0;
  const handle = createGamePanelSelectionHandler(
    area,
    () => (++calls === 1 ? first : Promise.resolve()),
    async () => true,
  );
  const old = handle({ type: 'game:open-selection', text: '경제' }, 3);
  const recent = handle({ type: 'game:open-selection', text: '기자' }, 3);
  expect(await recent).toBe(true);
  openFirst();
  await old;
  expect(await area.get('game-panel-selection:3')).toMatchObject({
    'game-panel-selection:3': { text: '기자' },
  });
});

it('창을 닫는 동안 열기가 끝나도 임시 선택을 다시 쓰지 않는다', async () => {
  const area = memoryArea();
  let finishOpening!: () => void;
  const opening = new Promise<void>((resolve) => {
    finishOpening = resolve;
  });
  const handle = createGamePanelSelectionHandler(
    area,
    () => opening,
    async () => true,
  );
  const pending = handle({ type: 'game:open-selection', text: '경제' }, 7);
  await handle.invalidate(7);
  finishOpening();
  expect(await pending).toBe(false);
  expect(await area.get('game-panel-selection:7')).toEqual({});
});
