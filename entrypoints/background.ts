import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { createAnalyticsClient } from '../lib/analytics/client';
import { STICKERBOOK_OPENED } from '../lib/analytics/stickerbook';
import { createBrowserWikipediaProvider } from '../lib/lookup/browser-wikipedia';
import { createFallbackLookupService } from '../lib/lookup/fallback-service';
import { createLookupMessageHandler } from '../lib/lookup/message-handler';
import { createLookupService } from '../lib/lookup/service';
import { createEnglishContextClient, createWorkerProvider } from '../lib/lookup/worker-client';
import { createShortcutHandler } from '../lib/shortcut';
import { isGamePanelRequest, isRecord } from '../lib/game/messages';
import { createCollection, isCollectionRequest } from '../lib/stickerbook/collection';
import { createDecorationService } from '../lib/decoration/service';
import { MOJI_THEMES } from '../lib/stickerbook/data';
import { isArt, isDecorationRequest, websiteOrigin } from '../lib/decoration/state';
import { createPickupHintClaim, PICKUP_HINT_REQUEST } from '../lib/stickerbook/pickup-hint';
import {
  createGamePanelSelectionHandler,
  gamePanelSelectionKey,
  isGamePanelSelectionKey,
} from '../lib/game/panel-selection';
import { loadSettings, parseSettings, SETTINGS_KEY } from '../lib/settings';
import { panelIntentKey } from '../lib/panel-intent';
import { isLookupRequest } from '../lib/messages';
import { checkSelection } from '../lib/selection';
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
  const decoration = createDecorationService(browser.storage.local);
  const collection = createCollection(browser.storage.local, isGameEnabled, Date.now, async () => {
    if (!(await decoration.resetCollection()).ok)
      throw new Error('수집 기록을 초기화하지 못했습니다.');
  });
  const claimPickupHint = createPickupHintClaim(browser.storage.local, async () => {
    const result = await collection({ type: 'moji:get' });
    if (result.status === 'ok' && 'records' in result) return result.records;
  });
  const openGamePanel = createGamePanelSelectionHandler(
    browser.storage.session,
    (windowId) => browser.sidePanel.open({ windowId }),
    isGameEnabled,
  );
  const extensionOrigin = browser.runtime.getURL('/');
  const sidepanelUrl = browser.runtime.getURL('/sidepanel.html');
  const pendingPageLookups = new Map<number, Promise<unknown>>();
  const decorationTabs = new Map<number, number>();
  const drags = new Map<number, { token: string; art: number; origin: string; expires: number }>();

  function sendDecoration(tabId: number, message: object) {
    return browser.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => undefined);
  }

  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== 'moji-web-decoration' || port.sender?.url !== sidepanelUrl) return;
    let tabId: number | undefined;
    function release() {
      if (tabId === undefined) return;
      const count = (decorationTabs.get(tabId) ?? 1) - 1;
      if (count) decorationTabs.set(tabId, count);
      else {
        decorationTabs.delete(tabId);
        drags.delete(tabId);
        void sendDecoration(tabId, { type: 'decor:session', active: false });
      }
      tabId = undefined;
    }
    port.onMessage.addListener((message) => {
      if (!isRecord(message)) return;
      const next =
        typeof message.tabId === 'number' && Number.isSafeInteger(message.tabId)
          ? message.tabId
          : undefined;
      if (next !== tabId) {
        release();
        tabId = next;
        if (next !== undefined) decorationTabs.set(next, (decorationTabs.get(next) ?? 0) + 1);
      }
      if (tabId !== undefined) void sendDecoration(tabId, { type: 'decor:session', active: true });
    });
    port.onDisconnect.addListener(release);
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const fromContent = sender.id === browser.runtime.id && sender.tab !== undefined;
    if (isRecord(message) && message.type === 'decor:drag-start' && sender.url === sidepanelUrl) {
      const { tabId, art, token, origin } = message;
      if (
        typeof tabId !== 'number' ||
        !decorationTabs.has(tabId) ||
        !isArt(art) ||
        typeof token !== 'string' ||
        token.length > 100 ||
        typeof origin !== 'string' ||
        websiteOrigin(origin) !== origin
      )
        return undefined;
      drags.set(tabId, { token, art, origin, expires: Date.now() + 60_000 });
      void sendDecoration(tabId, { type: 'decor:drag', token, origin }).then(() =>
        sendResponse(true),
      );
      return true;
    }
    if (
      isRecord(message) &&
      message.type === 'decor:drag-end' &&
      sender.url === sidepanelUrl &&
      typeof message.tabId === 'number'
    ) {
      if (drags.get(message.tabId)?.token === message.token)
        void sendDecoration(message.tabId, { type: 'decor:drag-stop' });
      return undefined;
    }
    if (isDecorationRequest(message)) {
      const fromPanel = sender.url === sidepanelUrl;
      const decorationTabId = sender.tab?.id;
      if (message.type === 'decor:get' || message.type === 'decor:settings') {
        if (!fromPanel) return undefined;
        void decoration.request(message).then(sendResponse);
        return true;
      }
      const origin = websiteOrigin(sender.url);
      if (
        !fromContent ||
        sender.frameId !== 0 ||
        !origin ||
        decorationTabId === undefined ||
        !decorationTabs.has(decorationTabId)
      )
        return undefined;
      if (message.type === 'decor:add' && message.token !== undefined) {
        const drag = drags.get(decorationTabId);
        if (
          !drag ||
          drag.token !== message.token ||
          drag.art !== message.art ||
          drag.origin !== origin ||
          drag.expires < Date.now()
        )
          return undefined;
        drags.delete(decorationTabId);
      }
      void decoration.request(message, origin).then((result) => {
        if (message.type === 'decor:add' && !message.undo && result.ok && result.placement) {
          const art = result.placement.art;
          const theme = MOJI_THEMES.find(({ stickers }) =>
            stickers.some((sticker) => sticker.art === art),
          );
          if (theme)
            void analytics.recordDecorationEvent({ event: 'decoration_placed', themeId: theme.id });
        }
        sendResponse(result);
      });
      return true;
    }
    if (isRecord(message) && message.type === STICKERBOOK_OPENED && sender.url === sidepanelUrl) {
      void analytics.recordStickerbookEvent({ event: 'stickerbook_opened' }).then(sendResponse);
      return true;
    }
    if (isRecord(message) && message.type === PICKUP_HINT_REQUEST && fromContent) {
      void claimPickupHint().then(sendResponse);
      return true;
    }
    if (isGamePanelRequest(message) && message.type === 'game:open-panel') {
      if (!sender.url?.startsWith(extensionOrigin)) return undefined;
      void openGamePanel(message, message.windowId).then(sendResponse);
      return true;
    }
    if (isCollectionRequest(message)) {
      const allowed =
        message.type === 'moji:collect' ? fromContent : sender.url?.startsWith(extensionOrigin);
      if (!allowed) return undefined;
      void collection(message).then((result) => {
        if (message.type === 'moji:collect' && result.status !== 'disabled') {
          void analytics.recordStickerbookEvent(
            result.status === 'ok' && 'record' in result
              ? {
                  event: 'stickerbook_pickup_successful',
                  themeId: result.record.themeId,
                  completed: result.count === result.total,
                }
              : { event: 'stickerbook_pickup_unsuccessful' },
          );
        }
        sendResponse(result);
      });
      return true;
    }
    if (
      isRecord(message) &&
      message.type === 'moji:open' &&
      (message.art === undefined ||
        (typeof message.art === 'number' && Number.isSafeInteger(message.art))) &&
      sender.id === browser.runtime.id &&
      sender.tab?.id !== undefined
    ) {
      const { id: tabId, windowId } = sender.tab;
      const opened = browser.sidePanel.open({ tabId });
      const saved = browser.storage.session.set({
        [panelIntentKey(windowId)]: {
          kind: 'game',
          requestId: crypto.randomUUID(),
          art: message.art,
        },
      });
      void Promise.all([opened, saved]).then(
        () => sendResponse(true),
        () => sendResponse(false),
      );
      return true;
    }
    const pending = handleLookup(message);
    if (!pending) return undefined;
    const tabId =
      fromContent && !sender.url?.startsWith(extensionOrigin) ? sender.tab?.id : undefined;
    if (tabId !== undefined && isLookupRequest(message)) {
      const selection = checkSelection(message.query);
      if (selection.kind === 'ok') {
        pendingPageLookups.set(tabId, pending);
        void pending
          .then((result) => {
            if (pendingPageLookups.get(tabId) !== pending) return;
            pendingPageLookups.delete(tabId);
            return browser.storage.session.set({
              [contextSelectionKey(tabId)]: { query: selection.query, result },
            });
          })
          .catch(() => undefined);
      }
    }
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
      saveSelection: (tabId, selection) => {
        pendingPageLookups.delete(tabId);
        return browser.storage.session.set({
          [contextSelectionKey(tabId)]: selection,
          [panelIntentKey(tab.windowId)]: { kind: 'lookup', tabId, requestId: crypto.randomUUID() },
        });
      },
    });
    void handleContextLookup(info.selectionText, tab?.id).catch(() => {
      // 패널이 열리지 않는 환경에서도 조회 단어를 외부로 보내지 않는다.
    });
  });
  browser.tabs.onRemoved.addListener((tabId) => {
    pendingPageLookups.delete(tabId);
    drags.delete(tabId);
    decorationTabs.delete(tabId);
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
