import { browser } from 'wxt/browser';
import { contextSelectionKey } from '../../lib/context-lookup';
import { createLookupClient } from '../../lib/lookup/client';
import { SETTINGS_KEY, loadSettings, parseSettings, type Settings } from '../../lib/settings';
import { createSidepanelView } from '../../lib/sidepanel-view';
import { createGameClient } from '../../lib/game/client';
import { GAME_STATE_KEY, type GameState } from '../../lib/game/messages';
import {
  gamePanelSelectionKey,
  readPanelSelection,
  type PanelSelection,
} from '../../lib/game/panel-selection';
import { createGamePanelView } from '../../lib/game/panel-view';
import { panelIntentKey, readPanelIntent, type PanelIntent } from '../../lib/panel-intent';
import { getEarnedMoji } from '../../lib/stickerbook/data';

const view = createSidepanelView(
  document,
  createLookupClient((message) => browser.runtime.sendMessage(message)),
  () => void loadSelection(activeTabId, true),
);

let activeTabId: number | undefined;
let storageRevision = 0;
let activationRevision = 0;
const panelWindowId = browser.windows.getCurrent().then((current) => current.id);
const game = createGameClient((message) => browser.runtime.sendMessage(message));
const gameView = createGamePanelView(
  view.gameRoot,
  game,
  () => void refreshGame(),
  (art, state) => {
    updateStickerbook(state);
    view.showStickerbook(art);
  },
);
let gameEnabled = false;
let pendingSelection: PanelSelection | null = null;
let focusGameSelection = false;
let gameReadRevision = 0;
let sessionRevision = 0;
let settingsRevision = 0;
let intent: PanelIntent | null = null;
let initialized = false;
let stickerbookRevision = -1;

function updateStickerbook(state: GameState): void {
  if (state.revision <= stickerbookRevision) return;
  stickerbookRevision = state.revision;
  view.setEarnedMoji(getEarnedMoji(state.words));
}

async function refreshGame(): Promise<void> {
  if (!gameEnabled) return;
  const revision = ++gameReadRevision;
  const result = await game({ type: 'game:get' });
  if (!gameEnabled || revision !== gameReadRevision) return;
  gameView.update(result);
  if (result.snapshot) updateStickerbook(result.snapshot.state);
  if (focusGameSelection && result.snapshot) {
    focusGameSelection = false;
    gameView.focusSelection();
  }
}

function showGameIntent(): void {
  if (!gameEnabled || intent?.kind !== 'game') return;
  const selection = pendingSelection?.requestId === intent.requestId ? pendingSelection : null;
  gameView.setSelection(selection);
  view.showGame();
  focusGameSelection = Boolean(selection);
  void refreshGame();
}

function applySettings(settings: Settings): void {
  view.setTheme(settings.theme);
  if (gameEnabled === settings.gameEnabled) return;
  gameEnabled = settings.gameEnabled;
  view.setGameAvailable(gameEnabled);
  gameView.setSelection(gameEnabled ? pendingSelection : null);
  if (gameEnabled) {
    if (intent?.kind === 'game') showGameIntent();
    else void refreshGame();
  } else {
    pendingSelection = null;
    focusGameSelection = false;
    gameReadRevision += 1;
  }
}

async function loadSelection(tabId: number | undefined, keepEmpty = false): Promise<void> {
  activeTabId = tabId;
  if (tabId === undefined) {
    if (!keepEmpty) view.clear();
    return;
  }
  const revision = storageRevision;
  const key = contextSelectionKey(tabId);
  const stored = await browser.storage.session.get(key);
  if (tabId !== activeTabId || revision !== storageRevision) return;
  const selection = stored[key];
  if (typeof selection === 'string') view.showSelection(selection);
  else if (!keepEmpty) view.clear();
}

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'session') {
    void panelWindowId.then((windowId) => {
      if (windowId === undefined) return;
      const selectionChange = changes[gamePanelSelectionKey(windowId)];
      const intentChange = changes[panelIntentKey(windowId)];
      if (selectionChange || intentChange) sessionRevision += 1;
      if (selectionChange) {
        pendingSelection = readPanelSelection(selectionChange.newValue);
        gameView.setSelection(gameEnabled ? pendingSelection : null);
      }
      if (intentChange) {
        storageRevision += 1;
        intent = readPanelIntent(intentChange.newValue);
        if (intent?.kind === 'lookup') {
          focusGameSelection = false;
          void loadSelection(intent.tabId);
        } else {
          showGameIntent();
        }
        return;
      }
      if (selectionChange && pendingSelection?.requestId === intent?.requestId) showGameIntent();
      // Earlier versions and test fixtures may set the tab-scoped string directly.
      if (activeTabId === undefined || (gameEnabled && intent?.kind === 'game')) return;
      const lookupChange = changes[contextSelectionKey(activeTabId)];
      if (lookupChange) {
        sessionRevision += 1;
        storageRevision += 1;
        focusGameSelection = false;
        if (typeof lookupChange.newValue === 'string') view.showSelection(lookupChange.newValue);
        else view.clear();
      }
    });
  }
  if (areaName === 'local' && changes[SETTINGS_KEY]) {
    settingsRevision += 1;
    applySettings(parseSettings(changes[SETTINGS_KEY].newValue));
  }
  if (areaName === 'local' && changes[GAME_STATE_KEY]) void refreshGame();
});

browser.tabs.onActivated.addListener(({ tabId, windowId }) => {
  void panelWindowId.then((currentWindowId) => {
    if (windowId !== currentWindowId) return;
    activationRevision += 1;
    if (!initialized || view.isStickerbookOpen() || (gameEnabled && intent?.kind === 'game'))
      activeTabId = tabId;
    else void loadSelection(tabId);
  });
});

const initialSettings = loadSettings(browser.storage.local).then(
  (settings) => {
    if (settingsRevision === 0) applySettings(settings);
  },
  () => undefined,
);
void panelWindowId.then(async (windowId) => {
  if (windowId === undefined) return;
  const revision = activationRevision;
  const observedSession = sessionRevision;
  const selectionKey = gamePanelSelectionKey(windowId);
  const intentKey = panelIntentKey(windowId);
  const [tabs, stored] = await Promise.all([
    browser.tabs.query({ active: true, windowId }),
    browser.storage.session.get([selectionKey, intentKey]),
    initialSettings,
  ]);
  if (revision === activationRevision) activeTabId ??= tabs[0]?.id;
  initialized = true;
  if (observedSession !== sessionRevision) return;
  intent = readPanelIntent(stored[intentKey]);
  pendingSelection = readPanelSelection(stored[selectionKey]);
  gameView.setSelection(gameEnabled ? pendingSelection : null);
  if (gameEnabled && intent?.kind === 'game') showGameIntent();
  else await loadSelection(activeTabId);
});
