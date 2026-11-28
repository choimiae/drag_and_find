import { DEFAULT_SETTINGS } from '../settings';
import type { LookupResult } from '../lookup/types';
import { contextAroundRange } from './context';
import { checkSelection, isInEditableContext } from '../selection';
import type { CardState } from '../ui/card';
import type { CardScroll, DocumentRect, Overlay } from '../ui/overlay';

export interface ControllerDeps {
  win: Window;
  overlay: Overlay;
  requestLookup(query: string, context?: string): Promise<LookupResult>;
  isIconEnabled(): Promise<boolean>;
  isGameEnabled?(): boolean;
  openGamePanel?(query: string): Promise<boolean>;
}

export interface Controller {
  handleMouseUp(event: Event): void;
  handleMouseDown(event: Event): void;
  handleKeyDown(event: KeyboardEvent): void;
  handleShortcut(): void;
}

interface SelectionSnapshot {
  text: string;
  context: string;
  anchor: DocumentRect;
}

interface MeaningRoot {
  query: string;
  result: LookupResult;
  selectedTitle: string;
  context?: string;
  anchor: DocumentRect;
  scroll: CardScroll;
}

/** 선택·클릭·키 입력을 받아 아이콘과 카드를 제어한다. 마지막 요청의 결과만 카드에 반영한다. */
export function createController(deps: ControllerDeps): Controller {
  const { win, overlay } = deps;
  let latestRequestId = 0;
  let latestSelectionId = 0;
  let meaningRoot: MeaningRoot | null = null;

  function readSelection(): SelectionSnapshot | null {
    const selection = win.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    if (isInEditableContext(selection.anchorNode, win.document.activeElement)) return null;
    const range = selection.getRangeAt(selection.rangeCount - 1);
    const rects = range.getClientRects();
    const last = rects[rects.length - 1] ?? range.getBoundingClientRect();
    return {
      text: selection.toString(),
      context: contextAroundRange(range),
      // 문서 좌표로 저장해 두면 카드가 뜨기 전에 스크롤돼도 단어 옆에 놓인다.
      anchor: {
        top: last.top + win.scrollY,
        left: last.left + win.scrollX,
        bottom: last.bottom + win.scrollY,
        right: last.right + win.scrollX,
      },
    };
  }

  function closeAll(): void {
    latestRequestId += 1;
    latestSelectionId += 1;
    meaningRoot = null;
    overlay.hideCard();
    overlay.hideIcon();
  }

  function backToMeanings(): void {
    if (!meaningRoot) return;
    latestRequestId += 1;
    const root = meaningRoot;
    meaningRoot = null;
    showCard(root.anchor, root.query, { kind: 'result', result: root.result }, root.context);
    overlay.restoreCardScroll(root.scroll);
    overlay.focusMeaning(root.selectedTitle);
  }

  function showCard(
    anchor: DocumentRect,
    query: string,
    state: CardState,
    context?: string,
    isMeaningDetail = false,
  ): void {
    overlay.showCard(anchor, query, state, {
      onClose: closeAll,
      onRetry: () => void lookUp(query, anchor, context, isMeaningDetail),
      onLookup: (word) => void lookUp(word, anchor),
      // 다른 뜻은 제목 그대로 찾으므로 문맥으로 다시 고를 필요가 없다.
      onSelectMeaning: (title) => {
        if (
          !meaningRoot &&
          state.kind === 'result' &&
          state.result.status === 'found' &&
          state.result.isDisambiguation &&
          state.result.disambiguation
        ) {
          meaningRoot = {
            query,
            result: state.result,
            selectedTitle: title,
            context,
            anchor,
            scroll: overlay.readCardScroll(),
          };
        }
        void lookUp(title, anchor, undefined, true);
      },
      onBackToMeanings: isMeaningDetail && meaningRoot ? backToMeanings : undefined,
    });
  }

  async function lookUp(
    query: string,
    anchor: DocumentRect,
    context?: string,
    isMeaningDetail = false,
  ): Promise<void> {
    if (!isMeaningDetail) meaningRoot = null;
    latestRequestId += 1;
    const requestId = latestRequestId;
    overlay.hideIcon();
    showCard(anchor, query, { kind: 'loading' }, context, isMeaningDetail);

    const result = await deps.requestLookup(query, context);
    if (requestId !== latestRequestId) return;
    showCard(anchor, query, { kind: 'result', result }, context, isMeaningDetail);
  }

  async function isIconEnabledSafely(): Promise<boolean> {
    try {
      return await deps.isIconEnabled();
    } catch {
      // 확장이 업데이트되면 열려 있던 페이지의 확장 연결이 끊겨 설정을 읽지 못한다.
      // 아이콘을 숨기면 사용자가 이유를 알 수 없으므로 기본값으로 띄우고, 클릭 시 조회 실패 안내가 뜨게 한다.
      return DEFAULT_SETTINGS.showIcon;
    }
  }

  async function showIconForSelection(): Promise<void> {
    const selectionId = ++latestSelectionId;
    const snapshot = readSelection();
    const check = snapshot ? checkSelection(snapshot.text) : null;
    if (!snapshot || check?.kind !== 'ok') {
      overlay.hideIcon();
      return;
    }
    const showIcon = await isIconEnabledSafely();
    if (selectionId !== latestSelectionId) return;
    if (!showIcon) {
      overlay.hideIcon();
      return;
    }
    const lookup = () => void lookUp(check.query, snapshot.anchor, snapshot.context);
    const openPanel = deps.openGamePanel;
    if (deps.isGameEnabled?.() && openPanel) {
      overlay.showIcon(snapshot.anchor, lookup, async () => {
        if (!deps.isGameEnabled?.()) return false;
        const opened = await openPanel(check.query);
        if (opened && selectionId === latestSelectionId) overlay.hideIcon();
        return opened;
      });
    } else {
      overlay.showIcon(snapshot.anchor, lookup);
    }
  }

  return {
    handleMouseUp(event) {
      if (overlay.contains(event)) return;
      // 클릭으로 선택이 풀리는 경우 mouseup 직후에야 선택 상태가 확정된다.
      win.setTimeout(() => void showIconForSelection(), 0);
    },
    handleMouseDown(event) {
      if (!overlay.contains(event)) closeAll();
    },
    handleKeyDown(event) {
      if (event.key === 'Escape') closeAll();
    },
    handleShortcut() {
      // 단축키 알림은 탭의 모든 프레임에 전달된다. 포커스가 있는 프레임만 반응해야 카드가 두 개 뜨지 않는다.
      if (!win.document.hasFocus()) return;
      const snapshot = readSelection();
      if (!snapshot) return;
      const check = checkSelection(snapshot.text);
      if (check.kind === 'empty') return;
      if (check.kind === 'too_long') {
        latestRequestId += 1;
        meaningRoot = null;
        overlay.hideIcon();
        showCard(snapshot.anchor, '', { kind: 'too_long' });
        return;
      }
      void lookUp(check.query, snapshot.anchor, snapshot.context);
    },
  };
}
