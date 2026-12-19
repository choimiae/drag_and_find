import type { LookupResult } from './lookup/types';
import { checkSelection } from './selection';
import { DEFAULT_SETTINGS, type ThemeSetting } from './settings';
import { renderCard, type CardState } from './ui/card';
import { OVERLAY_CSS } from './ui/styles';
import type { Discovery } from './stickerbook/collection';
import { createMojiImage, createStickerbook } from './stickerbook/view';
import { STICKERBOOK_CSS } from './stickerbook/styles';
import type { TabLookupResult } from './context-lookup';
import {
  createDecorationPanel,
  DECORATION_PANEL_CSS,
  type DecorationPanelActions,
} from './decoration/panel';
import type { DecorationState } from './decoration/state';

export interface SidepanelView {
  showSelection(selection: string): void;
  showLookupResult(lookup: TabLookupResult): void;
  showStickerbook(rewardArt?: number): void;
  setDiscoveries(records: readonly Discovery[]): void;
  setGameAvailable(enabled: boolean): void;
  setTheme(theme: ThemeSetting): void;
  isStickerbookOpen(): boolean;
  isDecorationOpen(): boolean;
  setDecorationState(state: DecorationState | undefined): void;
  setDecorationWebsite(origin: string | undefined, pending?: boolean): void;
  clear(): void;
}

/** 우클릭으로 받은 글자를 기존 카드 모양으로 보여 준다. PDF 내용에는 접근하지 않는다. */
export function createSidepanelView(
  doc: Document,
  lookup: (query: string) => Promise<LookupResult>,
  onOpenLookup?: () => void,
  onOpenStickerbook?: () => void,
  decorationActions?: DecorationPanelActions,
): SidepanelView {
  const host = doc.createElement('main');
  host.dataset.theme = DEFAULT_SETTINGS.theme;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = `${OVERLAY_CSS}
    ${STICKERBOOK_CSS}
    ${DECORATION_PANEL_CSS}
    :host { display: block; min-height: 100vh; box-sizing: border-box; padding: 12px; background: var(--dnf-surface-alt); }
    .card { position: static; width: 100%; max-height: calc(100vh - 24px); box-shadow: none; }
    .empty:not([hidden]) { display: grid; justify-items: center; gap: 10px; margin: 0; padding: 28px 8px; color: var(--dnf-muted); font-size: 13px; line-height: 1.5; text-align: center; }
    .empty > .moji-image { width: 50px; height: 50px; }
  `;
  const empty = doc.createElement('p');
  empty.className = 'empty';
  empty.append(createMojiImage(doc, 1), '단어를 찾아보면 여기에 뜻이 표시돼요.');
  const card = doc.createElement('section');
  card.className = 'card';
  card.dataset.role = 'card';
  const stickerRoot = doc.createElement('section');
  stickerRoot.hidden = true;
  const decoration = decorationActions ? createDecorationPanel(doc, decorationActions) : undefined;
  const stickerbook = createStickerbook(
    stickerRoot,
    showLookup,
    () => showStickerbook(),
    decoration && decorationActions
      ? {
          root: decoration.root,
          open: showDecoration,
          startDrag: decorationActions.startDrag,
          endDrag: decorationActions.endDrag,
          place: decorationActions.place,
        }
      : undefined,
  );
  if (decoration) {
    stickerRoot.hidden = false;
    stickerbook.setBookAvailable(false);
    stickerbook.setSelected(false);
  }
  shadow.append(style, stickerRoot, empty);
  doc.body.append(host);

  let requestId = 0;
  let currentQuery = '';
  let meaningRoot: { query: string; result: LookupResult } | null = null;
  let gameAvailable = false;
  let screen: 'context' | 'stickerbook' | 'decoration' = 'context';

  function resetLookup(): void {
    requestId += 1;
    meaningRoot = null;
    card.remove();
    currentQuery = '';
  }

  function close(): void {
    resetLookup();
    screen = 'context';
    empty.hidden = false;
    stickerbook.setSelected(false);
    decorationActions?.screenChanged();
  }

  function showStickerbook(rewardArt?: number): void {
    if (!gameAvailable) return;
    const opening = screen !== 'stickerbook';
    resetLookup();
    screen = 'stickerbook';
    empty.hidden = true;
    stickerRoot.hidden = false;
    stickerbook.open(rewardArt);
    if (opening) onOpenStickerbook?.();
    decorationActions?.screenChanged();
  }

  function showDecoration(): void {
    if (!decoration) return;
    resetLookup();
    screen = 'decoration';
    empty.hidden = true;
    stickerRoot.hidden = false;
    stickerbook.showDecoration();
    decorationActions?.screenChanged();
  }

  function showLookup(): void {
    if (screen !== 'context') close();
    onOpenLookup?.();
  }

  function show(query: string, state: CardState, isDetail = false): void {
    empty.hidden = true;
    stickerbook.setSelected(false);
    decorationActions?.screenChanged();
    if (!card.isConnected) shadow.append(card);
    renderCard(card, query, state, {
      onClose: close,
      onRetry: () => void lookUp(query, isDetail),
      onLookup: (word) => void lookUp(word),
      onSelectMeaning: (title) => {
        if (!meaningRoot && state.kind === 'result' && state.result.status === 'found') {
          meaningRoot = { query, result: state.result };
        }
        void lookUp(title, true);
      },
      onBackToMeanings:
        isDetail && meaningRoot
          ? () => {
              requestId += 1;
              const root = meaningRoot;
              if (!root) return;
              meaningRoot = null;
              show(root.query, { kind: 'result', result: root.result });
            }
          : undefined,
    });
  }

  async function lookUp(query: string, isDetail = false): Promise<void> {
    if (!isDetail) meaningRoot = null;
    currentQuery = query;
    const id = ++requestId;
    show(query, { kind: 'loading' }, isDetail);
    let result: LookupResult;
    try {
      result = await lookup(query);
    } catch {
      result = { status: 'network_error' };
    }
    if (id !== requestId) return;
    show(query, { kind: 'result', result }, isDetail);
  }

  return {
    showSelection(selection) {
      const check = checkSelection(selection);
      if (check.kind === 'empty') return;
      const sameSelection =
        screen === 'context' && check.kind === 'ok' && check.query === currentQuery;
      screen = 'context';
      if (check.kind === 'too_long') {
        requestId += 1;
        meaningRoot = null;
        currentQuery = '';
        show('', { kind: 'too_long' });
        return;
      }
      if (sameSelection && card.isConnected) return;
      void lookUp(check.query);
    },
    showLookupResult({ query, result }) {
      requestId += 1;
      screen = 'context';
      meaningRoot = null;
      currentQuery = query;
      show(query, { kind: 'result', result });
    },
    showStickerbook,
    setDiscoveries: stickerbook.setRecords,
    setGameAvailable(enabled) {
      if (gameAvailable === enabled) return;
      gameAvailable = enabled;
      stickerRoot.hidden = !enabled && !decoration;
      stickerbook.setBookAvailable(enabled);
      if (enabled && !card.isConnected && screen !== 'decoration') showStickerbook();
      else if (!enabled && screen === 'stickerbook') close();
      else if (screen !== 'decoration') stickerbook.setSelected(false);
    },
    setTheme(theme) {
      host.dataset.theme = theme;
    },
    isStickerbookOpen: () => screen === 'stickerbook',
    isDecorationOpen: () => screen === 'decoration',
    setDecorationState: (state) => decoration?.setState(state),
    setDecorationWebsite(origin, pending) {
      decoration?.setWebsite(origin, pending);
      stickerbook.setDecorationAvailable(Boolean(origin));
    },
    clear() {
      if (screen === 'context') close();
    },
  };
}
