import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { createAnalyticsClient } from '../lib/analytics/client';
import { createBrowserWikipediaProvider } from '../lib/lookup/browser-wikipedia';
import { createFallbackLookupService } from '../lib/lookup/fallback-service';
import { createLookupMessageHandler } from '../lib/lookup/message-handler';
import { createLookupService } from '../lib/lookup/service';
import { createEnglishContextClient, createWorkerProvider } from '../lib/lookup/worker-client';
import { createShortcutHandler } from '../lib/shortcut';
import { isGamePanelRequest, isGameRequest } from '../lib/game/messages';
import { createGameService } from '../lib/game/service';
import {
  createGamePanelSelectionHandler,
  gamePanelSelectionKey,
  isGamePanelSelectionKey,
} from '../lib/game/panel-selection';
import { loadSettings, parseSettings, SETTINGS_KEY } from '../lib/settings';
import { panelIntentKey } from '../lib/panel-intent';
import {
  CONTEXT_LOOKUP_MENU_ID,
  contextSelectionKey,
  createContextLookupHandler,
} from '../lib/context-lookup';

export default defineBackground(() => {
  const workerUrl = import.meta.env.WXT_LOOKUP_API_URL ?? '';
  const lookup = createFallbackLookupService(
    createLookupService(createWorkerProvider(workerUrl), createEnglishContextClient(workerUrl)),
    createLookupService(createBrowserWikipediaProvider()),
  );
  const analytics = createAnalyticsClient({
    workerUrl,
    version: browser.runtime.getManifest().version,
    storage: browser.storage.local,
  });
  const handleLookup = createLookupMessageHandler(lookup, (result) => {
    void analytics.recordLookupOutcome(result);
  });

  const isGameEnabled = async () => (await loadSettings(browser.storage.local)).gameEnabled;
  const game = createGameService(browser.storage.local, isGameEnabled);
  const openGamePanel = createGamePanelSelectionHandler(
    browser.storage.session,
    (windowId) => browser.sidePanel.open({ windowId }),
    isGameEnabled,
  );
  const extensionOrigin = browser.runtime.getURL('/');

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (isGamePanelRequest(message)) {
      if (message.type === 'game:open-panel' && !sender.url?.startsWith(extensionOrigin))
        return undefined;
      const windowId = message.type === 'game:open-panel' ? message.windowId : sender.tab?.windowId;
      void openGamePanel(message, windowId).then(sendResponse);
      return true;
    }
    if (isGameRequest(message)) {
      if (!sender.url?.startsWith(extensionOrigin)) return undefined;
      void game(message).then(sendResponse);
      return true;
    }
    const pending = handleLookup(message);
    if (!pending) return undefined;
    // 어떤 이유로든 조회가 실패하면 페이지가 "찾는 중"에 멈추지 않도록 오류 결과로 답한다.
    void pending.then(sendResponse, () => sendResponse({ status: 'network_error' }));
    return true;
  });

  const handleShortcut = createShortcutHandler({
    getActiveTabId: async () =>
      (await browser.tabs.query({ active: true, currentWindow: true }))[0]?.id,
    sendToTab: (tabId, message) => browser.tabs.sendMessage(tabId, message),
  });

  browser.commands.onCommand.addListener((command, tab) => {
    void handleShortcut(command, tab?.id);
  });

  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({
      id: CONTEXT_LOOKUP_MENU_ID,
      title: 'Drag and Find로 찾기',
      contexts: ['selection'],
    });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== CONTEXT_LOOKUP_MENU_ID || !info.selectionText || !tab) return;
    const handleContextLookup = createContextLookupHandler({
      openPanel: (tabId) => browser.sidePanel.open({ tabId }),
      saveSelection: (tabId, selection) =>
        browser.storage.session.set({
          [contextSelectionKey(tabId)]: selection,
          [panelIntentKey(tab.windowId)]: { kind: 'lookup', tabId, requestId: crypto.randomUUID() },
        }),
    });
    void handleContextLookup(info.selectionText, tab?.id).catch(() => {
      // 패널이 열리지 않는 환경에서도 조회 단어를 외부로 보내지 않는다.
    });
  });
  browser.tabs.onRemoved.addListener((tabId) => {
    void browser.storage.session.remove(contextSelectionKey(tabId));
  });
  browser.windows.onRemoved.addListener((windowId) => {
    void openGamePanel
      .invalidate(windowId)
      .then(() =>
        browser.storage.session.remove([gamePanelSelectionKey(windowId), panelIntentKey(windowId)]),
      )
      .catch(() => undefined);
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[SETTINGS_KEY]) return;
    if (parseSettings(changes[SETTINGS_KEY].newValue).gameEnabled) return;
    void openGamePanel
      .invalidate()
      .then(() => browser.storage.session.get(null))
      .then((items) => {
        const keys = Object.keys(items).filter(isGamePanelSelectionKey);
        if (keys.length) return browser.storage.session.remove(keys);
      })
      .catch(() => undefined);
  });
});
