import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createController } from '../lib/content/controller';
import { createLookupClient } from '../lib/lookup/client';
import { isTriggerRequest } from '../lib/messages';
import { watchSettings } from '../lib/content/settings-watch';
import { SETTINGS_KEY, loadSettings } from '../lib/settings';
import { createOverlay } from '../lib/ui/overlay';
import { installAdminUsageControl } from '../lib/content/admin-usage-control';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  main() {
    installAdminUsageControl(window, browser.storage.local);
    const overlay = createOverlay(document, window);
    let gameEnabled = false;
    const controller = createController({
      win: window,
      overlay,
      requestLookup: createLookupClient((message) => browser.runtime.sendMessage(message)),
      isIconEnabled: async () => (await loadSettings(browser.storage.local)).showIcon,
      isGameEnabled: () => gameEnabled,
      openGamePanel: async (text) => {
        try {
          return (
            (await browser.runtime.sendMessage({ type: 'game:open-selection', text })) === true
          );
        } catch {
          return false;
        }
      },
    });

    void watchSettings({
      loadSettings: () => loadSettings(browser.storage.local),
      onSettingsChanged: (listener) =>
        browser.storage.onChanged.addListener((changes, areaName) => {
          const change = changes[SETTINGS_KEY];
          if (areaName === 'local' && change) listener(change.newValue);
        }),
      applySettings: (settings) => {
        if (gameEnabled && (!settings.gameEnabled || !settings.showIcon)) overlay.hideIcon();
        gameEnabled = settings.gameEnabled;
        overlay.setTheme(settings.theme);
      },
    });

    document.addEventListener('mouseup', controller.handleMouseUp, true);
    document.addEventListener('mousedown', controller.handleMouseDown, true);
    document.addEventListener('keydown', controller.handleKeyDown, true);
    browser.runtime.onMessage.addListener((message) => {
      if (isTriggerRequest(message)) controller.handleShortcut();
    });
  },
});
