import { browser } from 'wxt/browser';
import { initOptionsPage } from '../../lib/options-page';
import { LOOKUP_COMMAND } from '../../lib/shortcut';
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
  confirmReset: () => window.confirm('수집한 단어와 모지, 웹페이지에 붙인 모든 모지를 지울까요?'),
  resetGame: async () =>
    (await browser.runtime.sendMessage({ type: 'moji:reset' }))?.status === 'ok',
});
