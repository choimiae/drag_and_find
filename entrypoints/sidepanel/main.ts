import { browser } from 'wxt/browser';
import { STICKERBOOK_OPENED } from '../../lib/analytics/stickerbook';
import { contextSelectionKey, readTabLookupResult } from '../../lib/context-lookup';
import { createLookupClient } from '../../lib/lookup/client';
import { panelIntentKey, readPanelIntent, type PanelIntent } from '../../lib/panel-intent';
import { SETTINGS_KEY, loadSettings, parseSettings, type Settings } from '../../lib/settings';
import { createSidepanelView } from '../../lib/sidepanel-view';
import type { CollectionResponse } from '../../lib/stickerbook/collection';
import { COLLECTION_KEY } from '../../lib/stickerbook/records';
import {
  DECORATION_KEY,
  loadDecoration,
  MOJI_DRAG_PREFIX,
  MOJI_DRAG_TYPE,
  websiteOrigin,
  type DecorationResponse,
} from '../../lib/decoration/state';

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
  {
    setSettings: setDecorationSettings,
    clearSite: (origin) =>
      origin === activeWebsite ? sendToPage({ type: 'decor:clear-site' }) : Promise.resolve(false),
    openSite: (origin) => {
      void browser.tabs.create({ url: `${origin}/` });
    },
    startDrag,
    endDrag,
    place: (art) => sendToPage({ type: 'decor:place', art }),
    screenChanged: syncDecorationSession,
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
let activeWebsite: string | undefined;
let websiteRevision = 0;
let decorationRevision = 0;
let drag: { token: string; tabId: number } | undefined;
let port: ReturnType<typeof browser.runtime.connect> | undefined;

function syncDecorationSession() {
  if (!port) return;
  const wantsSession = view.isStickerbookOpen() || view.isDecorationOpen();
  try {
    port.postMessage({ tabId: wantsSession ? activeTabId : undefined });
  } catch {
    /* Extension reloaded. */
  }
}

function connectDecoration() {
  try {
    const connection = browser.runtime.connect({ name: 'moji-web-decoration' });
    port = connection;
    connection.onDisconnect.addListener(() => {
      if (port !== connection) return;
      port = undefined;
      window.setTimeout(connectDecoration, 500);
    });
    syncDecorationSession();
  } catch {
    /* Extension reloaded. */
  }
}
connectDecoration();
window.setInterval(syncDecorationSession, 10_000);

async function sendToPage(message: object): Promise<boolean> {
  if (activeTabId === undefined || !activeWebsite) return false;
  return (
    (await browser.tabs
      .sendMessage(activeTabId, { ...message, origin: activeWebsite }, { frameId: 0 })
      .catch(() => false)) === true
  );
}

async function refreshDecorationWebsite() {
  const revision = ++websiteRevision;
  const tabId = activeTabId;
  activeWebsite = undefined;
  view.setDecorationWebsite(undefined, tabId !== undefined);
  syncDecorationSession();
  const origin =
    tabId === undefined
      ? undefined
      : await browser.tabs
          .sendMessage(tabId, { type: 'decor:probe' }, { frameId: 0 })
          .catch(() => undefined);
  if (revision !== websiteRevision || tabId !== activeTabId) return;
  activeWebsite =
    typeof origin === 'string' && websiteOrigin(origin) === origin ? origin : undefined;
  view.setDecorationWebsite(activeWebsite);
  syncDecorationSession();
}

async function refreshDecoration() {
  const revision = ++decorationRevision;
  const state = await loadDecoration(browser.storage.local).catch(() => undefined);
  if (revision === decorationRevision) view.setDecorationState(state);
}

async function setDecorationSettings(patch: { visible?: boolean; locked?: boolean }) {
  const result: DecorationResponse | undefined = await browser.runtime
    .sendMessage({ type: 'decor:settings', ...patch })
    .catch(() => undefined);
  if (result?.ok) {
    await refreshDecoration();
    return true;
  }
  return false;
}

function startDrag(art: number, event: DragEvent) {
  if (!activeWebsite || activeTabId === undefined || !event.dataTransfer) {
    event.preventDefault();
    return;
  }
  const token = crypto.randomUUID();
  drag = { token, tabId: activeTabId };
  const payload = `${MOJI_DRAG_PREFIX}${token}:${art}`;
  event.dataTransfer.setData(MOJI_DRAG_TYPE, payload);
  event.dataTransfer.setData('text/plain', payload);
  event.dataTransfer.effectAllowed = 'copy';
  const image = (event.currentTarget as HTMLElement).querySelector('img');
  if (image) event.dataTransfer.setDragImage(image, image.width / 2, image.height / 2);
  void browser.runtime
    .sendMessage({ type: 'decor:drag-start', ...drag, art, origin: activeWebsite })
    .catch(() => undefined);
}

function endDrag() {
  if (!drag) return;
  void browser.runtime.sendMessage({ type: 'decor:drag-end', ...drag }).catch(() => undefined);
  drag = undefined;
}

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
  void refreshDecorationWebsite();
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
        showStoredLookup(
          lookupChange.newValue,
          !view.isStickerbookOpen() && !view.isDecorationOpen(),
        );
      }
    });
  }
  if (areaName === 'local' && changes[SETTINGS_KEY]) {
    settingsRevision += 1;
    applySettings(parseSettings(changes[SETTINGS_KEY].newValue));
  }
  if (areaName === 'local' && changes[COLLECTION_KEY]) void refreshCollection();
  if (areaName === 'local' && changes[DECORATION_KEY]) void refreshDecoration();
});

browser.tabs.onActivated.addListener(({ tabId, windowId }) => {
  void panelWindowId.then((currentWindowId) => {
    if (windowId !== currentWindowId) return;
    activationRevision += 1;
    if (!initialized || view.isStickerbookOpen() || view.isDecorationOpen()) {
      activeTabId = tabId;
      void refreshDecorationWebsite();
    } else void loadSelection(tabId);
  });
});

browser.tabs.onUpdated.addListener((tabId, change) => {
  if (tabId !== activeTabId) return;
  if (change.status === 'loading') {
    activeWebsite = undefined;
    websiteRevision += 1;
    view.setDecorationWebsite(undefined, true);
  }
  if (change.status === 'complete') void refreshDecorationWebsite();
});

void refreshDecoration();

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
    void refreshDecorationWebsite();
    if (observedSession !== storageRevision) return;
    intent = readPanelIntent(stored[key]);
    if (gameEnabled && intent?.kind === 'game') view.showStickerbook(intent.art);
    else await loadSelection(activeTabId ?? (intent?.kind === 'lookup' ? intent.tabId : undefined));
  })
  .finally(() => {
    reportOpen = true;
    if (view.isStickerbookOpen()) recordOpen();
  });
