import type { LookupResult } from './lookup/types';
import { checkSelection } from './selection';
import { DEFAULT_SETTINGS, type ThemeSetting } from './settings';
import { renderCard, type CardState } from './ui/card';
import { OVERLAY_CSS } from './ui/styles';
import { GAME_PANEL_CSS } from './game/panel-view';
import type { CardHandlers } from './ui/card';

export interface SidepanelView {
  showSelection(selection: string): void;
  showCollected(collection: NonNullable<CardHandlers['collection']>): void;
  gameRoot: HTMLElement;
  showGame(): void;
  setGameAvailable(enabled: boolean): void;
  setTheme(theme: ThemeSetting): void;
  clear(): void;
}

/** 우클릭으로 받은 글자를 기존 카드 모양으로 보여 준다. PDF 내용에는 접근하지 않는다. */
export function createSidepanelView(
  doc: Document,
  lookup: (query: string) => Promise<LookupResult>,
): SidepanelView {
  const host = doc.createElement('main');
  host.dataset.theme = DEFAULT_SETTINGS.theme;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = `${OVERLAY_CSS}
    ${GAME_PANEL_CSS}
    :host { display: block; min-height: 100vh; box-sizing: border-box; padding: 12px; background: var(--dnf-surface-alt); }
    .card { position: static; width: 100%; max-height: calc(100vh - 24px); box-shadow: none; }
    .empty { color: var(--dnf-muted); padding: 16px 4px; font-size: 13px; }
  `;
  const empty = doc.createElement('p');
  empty.className = 'empty';
  empty.textContent = 'PDF에서 단어를 선택한 뒤 우클릭하여 찾아보세요.';
  const card = doc.createElement('section');
  card.className = 'card';
  card.dataset.role = 'card';
  const gameRoot = doc.createElement('div');
  gameRoot.hidden = true;
  const gameNav = doc.createElement('button');
  gameNav.type = 'button';
  gameNav.className = 'panel-game-nav';
  gameNav.textContent = '미션으로 돌아가기';
  gameNav.hidden = true;
  gameNav.addEventListener('click', showGame);
  shadow.append(style, gameNav, empty, gameRoot);
  doc.body.append(host);

  let requestId = 0;
  let currentQuery = '';
  let meaningRoot: { query: string; result: LookupResult } | null = null;
  let gameAvailable = false;
  let screen: 'context' | 'collection' | 'game' = 'context';
  let collection: CardHandlers['collection'];

  function close(): void {
    requestId += 1;
    meaningRoot = null;
    card.remove();
    empty.hidden = false;
    currentQuery = '';
    collection = undefined;
    gameNav.hidden = true;
    if (gameAvailable) showGame();
  }

  function showGame(): void {
    if (!gameAvailable) return;
    requestId += 1;
    currentQuery = '';
    meaningRoot = null;
    collection = undefined;
    screen = 'game';
    card.remove();
    empty.hidden = true;
    gameNav.hidden = true;
    gameRoot.hidden = false;
  }

  function show(query: string, state: CardState, isDetail = false): void {
    empty.hidden = true;
    gameRoot.hidden = true;
    gameNav.hidden = !gameAvailable;
    if (!card.isConnected) shadow.append(card);
    renderCard(card, query, state, {
      onClose: close,
      onRetry: () => void lookUp(query, isDetail),
      onLookup: (word) => {
        collection = undefined;
        void lookUp(word);
      },
      collection,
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
      collection = undefined;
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
    showCollected(item) {
      if (!gameAvailable) return;
      screen = 'collection';
      collection = item;
      void lookUp(item.word);
    },
    gameRoot,
    showGame,
    setGameAvailable(enabled) {
      if (gameAvailable === enabled) return;
      gameAvailable = enabled;
      if (enabled && !card.isConnected) showGame();
      else if (!enabled && screen !== 'context') {
        screen = 'context';
        gameRoot.hidden = true;
        close();
      } else {
        gameNav.hidden = !enabled || !card.isConnected;
      }
    },
    setTheme(theme) {
      host.dataset.theme = theme;
    },
    clear() {
      if (screen === 'context') close();
    },
  };
}
