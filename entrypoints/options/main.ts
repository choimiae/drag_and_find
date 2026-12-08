import { browser } from 'wxt/browser';
import { initOptionsPage } from '../../lib/options-page';
import { LOOKUP_COMMAND } from '../../lib/shortcut';
import { createGameClient } from '../../lib/game/client';
import { GAME_STATE_KEY, isRecord, isRevision } from '../../lib/game/messages';

const game = createGameClient((message) => browser.runtime.sendMessage(message));
let windowId: number | undefined;
void browser.windows.getCurrent().then(
  (current) => {
    windowId = current.id;
  },
  () => undefined,
);

void initOptionsPage(document, {
  area: browser.storage.local,
  getShortcut: async () =>
    (await browser.commands.getAll()).find((command) => command.name === LOOKUP_COMMAND)
      ?.shortcut || undefined,
  openShortcutSettings: async () => {
    await browser.tabs.create({ url: 'chrome://extensions/shortcuts' });
  },
  openGamePanel: async () => {
    if (windowId === undefined) throw new Error('창을 찾을 수 없습니다.');
    const opened = await browser.runtime.sendMessage({ type: 'game:open-panel', windowId });
    if (opened !== true) throw new Error('패널을 열 수 없습니다.');
  },
  confirmReset: () =>
    window.confirm('수집한 단어와 모지, 조합 중인 글자, 미션 진행을 모두 지울까요?'),
  resetGame: async () => {
    const state = (await browser.storage.local.get(GAME_STATE_KEY))[GAME_STATE_KEY];
    const revision = isRecord(state) && isRevision(state.revision) ? state.revision : 0;
    return (await game({ type: 'game:reset', revision })).status === 'ok';
  },
});
