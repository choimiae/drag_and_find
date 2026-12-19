import { browser } from 'wxt/browser';
import { STICKERBOOK_OPENED } from '../../lib/analytics/stickerbook';
import { contextSelectionKey, readTabLookupResult } from '../../lib/context-lookup';
import { createLookupClient } from '../../lib/lookup/client';
import { panelIntentKey, readPanelIntent, type PanelIntent } from '../../lib/panel-intent';
import { SETTINGS_KEY, loadSettings, parseSettings, type Settings } from '../../lib/settings';
import { createSidepanelView } from '../../lib/sidepanel-view';
import { COLLECTION_KEY, type CollectionResponse } from '../../lib/stickerbook/collection';

let reportOpen = false;
const recordOpen = () =>
  void browser.runtime.sendMessage({ type: STICKERBOOK_OPENED }).catch(() => undefined);
const view = createSidepanelView(
  document,
  createLookupClient((message) => browser.runtime.sendMessage(message)),
  () => void loadSelection(activeTabId, true),
  () => {
    if (reportOpen) recordOpen();
  },
);
const panelWindowId = browser.windows.getCurrent().then((current) => current.id);
let activeTabId: number | undefined;
let storageRevision = 0;
let activationRevision = 0;
let settingsRevision = 0;
let collectionRevision = 0;
let intent: PanelIntent | null = null;
let gameEnabled = false;
let initialized = false;

async function refreshCollection() {
  if (!gameEnabled) return;
  const revision = ++collectionRevision;
  const result: CollectionResponse | undefined = await browser.runtime
    .sendMessage({ type: 'moji:get' })
    .catch(() => undefined);
  if (
    gameEnabled &&
    revision === collectionRevision &&
    result?.status === 'ok' &&
    'records' in result
  ) {
    view.setDiscoveries(result.records);
  }
}

function applySettings(settings: Settings) {
  view.setTheme(settings.theme);
  if (gameEnabled === settings.gameEnabled) return;
  gameEnabled = settings.gameEnabled;
  view.setGameAvailable(gameEnabled);
  if (gameEnabled) {
    if (intent?.kind === 'game') view.showStickerbook(intent.art);
    void refreshCollection();
  } else collectionRevision += 1;
}

function showStoredLookup(value: unknown, allowPageLookup = true) {
  if (typeof value === 'string') {
    view.showSelection(value);
    return;
  }
  const lookup = readTabLookupResult(value);
  if (lookup && allowPageLookup) view.showLookupResult(lookup);
  else if (!lookup) view.clear();
}

async function loadSelection(tabId: number | undefined, keepEmpty = false) {
  activeTabId = tabId;
  if (tabId === undefined) {
    if (!keepEmpty) view.clear();
    return;
  }
  const revision = storageRevision;
  const key = contextSelectionKey(tabId);
  const stored = await browser.storage.session.get(key);
  if (tabId !== activeTabId || revision !== storageRevision) return;
  if (keepEmpty && stored[key] === undefined) return;
  showStoredLookup(stored[key]);
}

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'session') {
    void panelWindowId.then((windowId) => {
      if (windowId === undefined) return;
      const intentChange = changes[panelIntentKey(windowId)];
      if (intentChange) {
        storageRevision += 1;
        intent = readPanelIntent(intentChange.newValue);
        if (intent?.kind === 'lookup') void loadSelection(intent.tabId);
        if (intent?.kind === 'game' && gameEnabled) view.showStickerbook(intent.art);
        return;
      }
      if (activeTabId === undefined) return;
      const lookupChange = changes[contextSelectionKey(activeTabId)];
      if (lookupChange) {
        storageRevision += 1;
        showStoredLookup(lookupChange.newValue, !view.isStickerbookOpen());
      }
    });
  }
  if (areaName === 'local' && changes[SETTINGS_KEY]) {
    settingsRevision += 1;
    applySettings(parseSettings(changes[SETTINGS_KEY].newValue));
  }
  if (areaName === 'local' && changes[COLLECTION_KEY]) void refreshCollection();
});

browser.tabs.onActivated.addListener(({ tabId, windowId }) => {
  void panelWindowId.then((currentWindowId) => {
    if (windowId !== currentWindowId) return;
    activationRevision += 1;
    if (!initialized || view.isStickerbookOpen()) activeTabId = tabId;
    else void loadSelection(tabId);
  });
});

const initialSettings = loadSettings(browser.storage.local).then(
  (settings) => {
    if (settingsRevision === 0) applySettings(settings);
  },
  () => undefined,
);
void panelWindowId
  .then(async (windowId) => {
    if (windowId === undefined) return;
    const revision = activationRevision;
    const observedSession = storageRevision;
    const key = panelIntentKey(windowId);
    const [tabs, stored] = await Promise.all([
      browser.tabs.query({ active: true, windowId }),
      browser.storage.session.get(key),
      initialSettings,
    ]);
    if (revision === activationRevision) activeTabId ??= tabs[0]?.id;
    initialized = true;
    if (observedSession !== storageRevision) return;
    intent = readPanelIntent(stored[key]);
    if (gameEnabled && intent?.kind === 'game') view.showStickerbook(intent.art);
    else await loadSelection(activeTabId ?? (intent?.kind === 'lookup' ? intent.tabId : undefined));
  })
  .finally(() => {
    reportOpen = true;
    if (view.isStickerbookOpen()) recordOpen();
  });
