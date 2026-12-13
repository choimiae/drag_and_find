import { renderCard, type CardHandlers, type CardState } from './card';
import {
  computeCardPlacement,
  computeIconPosition,
  VIEWPORT_MARGIN,
  type Rect,
  type Viewport,
} from './position';
import { DEFAULT_SETTINGS, type ThemeSetting } from '../settings';
import { OVERLAY_CSS } from './styles';

export const HOST_TAG = 'drag-and-find-root';
const SVG_NS = 'http://www.w3.org/2000/svg';
const TOP_LAYER_Z_INDEX = '2147483647';

/** 문서 기준 사각형(화면 좌표 + 스크롤). `Rect`(화면 기준)와 섞이지 않게 이름을 구분한다. */
export interface DocumentRect {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface CardScroll {
  body: number;
  meanings: number;
}

export type CollectionFeedback = {
  message: string;
  reward?: { name: string; progress: string; image: string };
  action?: { label: string; open: () => Promise<boolean> };
};

export interface Overlay {
  showIcon(
    anchor: DocumentRect,
    onActivate: () => void,
    onCollect?: () => Promise<CollectionFeedback>,
    getPickupHintImage?: () => Promise<string | undefined>,
  ): void;
  hideIcon(): void;
  showCard(anchor: DocumentRect, query: string, state: CardState, handlers: CardHandlers): void;
  readCardScroll(): CardScroll;
  restoreCardScroll(scroll: CardScroll): void;
  focusMeaning(title: string): void;
  hideCard(): void;
  contains(event: Event): boolean;
  setTheme(theme: ThemeSetting): void;
}

/** 페이지 CSS와 격리된 Shadow DOM에 아이콘과 카드를 문서 좌표로 띄운다. */
export function createOverlay(doc: Document, win: Window): Overlay {
  const host = doc.createElement(HOST_TAG);
  Object.assign(host.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    zIndex: TOP_LAYER_Z_INDEX,
  });
  host.dataset.theme = DEFAULT_SETTINGS.theme;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = OVERLAY_CSS;
  shadow.append(style);

  let icon: HTMLElement | null = null;
  let noticeTimer: number | undefined;
  let pickupHintFinished = false;
  let card: HTMLElement | null = null;
  let cardAnchor: DocumentRect | null = null;

  const viewport = (): Viewport => ({
    width: win.innerWidth,
    height: win.innerHeight,
    scrollX: win.scrollX,
    scrollY: win.scrollY,
  });

  // 앵커는 문서 좌표로 받는다. 그 사이 스크롤됐어도 현재 스크롤을 빼 화면 좌표로 바꿔야 단어 옆에 놓인다.
  const toViewportRect = (anchor: DocumentRect): Rect => ({
    top: anchor.top - win.scrollY,
    bottom: anchor.bottom - win.scrollY,
    left: anchor.left - win.scrollX,
    right: anchor.right - win.scrollX,
  });

  const mount = () => {
    if (!host.isConnected) doc.documentElement.append(host);
  };

  const place = (target: HTMLElement, top: number, left: number) => {
    target.style.top = `${top}px`;
    target.style.left = `${left}px`;
  };

  const positionCard = () => {
    if (!card || !cardAnchor) return;
    card.style.maxHeight = '';
    const size = { width: card.offsetWidth, height: card.offsetHeight };
    const placement = computeCardPlacement(toViewportRect(cardAnchor), size, viewport());
    const manual = card.querySelector<HTMLElement>('[data-role="manual-panel"]');
    const manualOpen = Boolean(manual && !manual.hidden);
    const height = Math.min(
      manualOpen ? size.height : placement.maxHeight,
      Math.max(0, win.innerHeight - VIEWPORT_MARGIN * 2),
    );
    if (manualOpen || height < placement.maxHeight) {
      const top = Math.max(
        VIEWPORT_MARGIN,
        Math.min(placement.top - win.scrollY, win.innerHeight - VIEWPORT_MARGIN - height),
      );
      place(card, top + win.scrollY, placement.left);
      card.style.maxHeight = `${height}px`;
      return;
    }
    place(card, placement.top, placement.left);
    card.style.maxHeight = `${placement.maxHeight}px`;
  };

  function hideIcon() {
    win.clearTimeout(noticeTimer);
    icon?.remove();
    icon = null;
  }

  function showFeedback(anchor: DocumentRect, { message, reward, action }: CollectionFeedback) {
    hideIcon();
    const notice = doc.createElement('div');
    notice.className = 'moji-discovery-notice';
    const status = doc.createElement('div');
    status.setAttribute('role', 'status');
    const statusMessage = doc.createTextNode(message);
    status.append(statusMessage);
    notice.append(status);
    if (reward) {
      const image = doc.createElement('img');
      image.src = reward.image;
      image.alt = '';
      const name = doc.createElement('strong');
      name.textContent = reward.name;
      const progress = doc.createElement('span');
      progress.textContent = reward.progress;
      status.prepend(image);
      status.append(name, progress);
    }
    if (action) {
      const open = doc.createElement('button');
      open.type = 'button';
      open.textContent = action.label;
      open.addEventListener('click', async () => {
        const opened = await action.open();
        if (icon !== notice) return;
        if (opened) hideIcon();
        else statusMessage.data = '스티커북을 열지 못했어요.';
      });
      notice.append(open);
    }
    const close = doc.createElement('button');
    close.type = 'button';
    close.className = 'discovery-close';
    close.setAttribute('aria-label', '발견 알림 닫기');
    close.textContent = '×';
    close.addEventListener('click', hideIcon);
    notice.append(close);
    shadow.append(notice);
    icon = notice;
    const position = computeCardPlacement(
      toViewportRect(anchor),
      { width: notice.offsetWidth, height: notice.offsetHeight },
      viewport(),
    );
    place(notice, position.top, position.left);
    const schedule = () => {
      win.clearTimeout(noticeTimer);
      noticeTimer = win.setTimeout(hideIcon, action ? 8500 : 4500);
    };
    notice.addEventListener('pointerenter', () => win.clearTimeout(noticeTimer));
    notice.addEventListener('pointerleave', schedule);
    notice.addEventListener('focusin', () => win.clearTimeout(noticeTimer));
    schedule();
  }

  return {
    showIcon(anchor, onActivate, onCollect, getPickupHintImage) {
      mount();
      hideIcon();
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'icon';
      button.dataset.role = 'icon';
      button.setAttribute('aria-label', '선택한 단어 찾기');
      button.append(magnifierIcon(doc));
      button.addEventListener('click', onActivate);
      const position = computeIconPosition(toViewportRect(anchor), viewport());
      if (!onCollect) {
        place(button, position.top, position.left);
        shadow.append(button);
        icon = button;
        return;
      }
      const actions = doc.createElement('div');
      actions.className = 'selection-actions';
      const collect = doc.createElement('button');
      collect.type = 'button';
      collect.className = 'collection-action';
      collect.append(collectIcon(doc), '단어 줍기');
      const status = doc.createElement('span');
      status.className = 'collection-action-status';
      status.setAttribute('role', 'status');
      let hint: HTMLElement | undefined;
      const dismissHint = () => {
        hint?.remove();
        collect.removeAttribute('aria-describedby');
      };
      collect.addEventListener('click', async (event) => {
        pickupHintFinished = true;
        dismissHint();
        collect.disabled = true;
        status.textContent = '';
        try {
          const feedback = await onCollect();
          if (icon === actions) {
            if (event.detail === 0 && shadow.activeElement === collect) {
              showFeedback(anchor, feedback);
              icon?.querySelector('button')?.focus({ preventScroll: true });
            } else showFeedback(anchor, feedback);
          }
          return;
        } catch {
          // Keep the same selection available to retry.
        }
        collect.disabled = false;
        status.textContent = '단어를 저장하지 못했어요. 다시 시도해 주세요.';
      });
      actions.append(button, collect, status);
      shadow.append(actions);
      const view = viewport();
      const rightLimit = view.scrollX + view.width - VIEWPORT_MARGIN - actions.offsetWidth;
      place(actions, position.top, Math.max(view.scrollX, Math.min(position.left, rightLimit)));
      icon = actions;
      void getPickupHintImage?.()
        .then((imageUrl) => {
          if (!imageUrl || icon !== actions || pickupHintFinished) return;
          pickupHintFinished = true;
          hint = doc.createElement('div');
          hint.className = 'collection-hint';
          const moji = doc.createElement('img');
          moji.src = imageUrl;
          moji.alt = '';
          const copy = doc.createElement('span');
          copy.id = 'dnf-pickup-hint-copy';
          copy.textContent = '단어를 주워 모지 스티커를 모아보세요!';
          collect.setAttribute('aria-describedby', copy.id);
          const close = doc.createElement('button');
          close.type = 'button';
          close.textContent = '×';
          close.setAttribute('aria-label', '단어 줍기 안내 닫기');
          close.addEventListener('click', (event) => {
            dismissHint();
            if (event.detail === 0) collect.focus({ preventScroll: true });
          });
          hint.append(moji, copy, close);
          actions.append(hint);
          const bounds = actions.getBoundingClientRect();
          const pickupBounds = collect.getBoundingClientRect();
          const roomBelow = win.innerHeight - pickupBounds.bottom - VIEWPORT_MARGIN;
          const left = Math.max(
            VIEWPORT_MARGIN,
            Math.min(pickupBounds.left - 6, win.innerWidth - hint.offsetWidth - VIEWPORT_MARGIN),
          );
          const gap = 6;
          const showAbove = roomBelow < hint.offsetHeight + gap && pickupBounds.top > roomBelow;
          const top = showAbove
            ? pickupBounds.top - hint.offsetHeight - gap
            : pickupBounds.bottom + gap;
          const pickupCenter = pickupBounds.left + pickupBounds.width / 2 - left;
          hint.style.setProperty(
            '--hint-tail-left',
            `${Math.max(12, Math.min(pickupCenter, hint.offsetWidth - 12))}px`,
          );
          hint.classList.toggle('collection-hint-above', showAbove);
          place(hint, top - bounds.top, left - bounds.left);
        })
        .catch(() => undefined);
    },
    hideIcon,
    showCard(anchor, query, state, handlers) {
      mount();
      if (!card) {
        card = doc.createElement('section');
        card.className = 'card';
        card.dataset.role = 'card';
        card.addEventListener('drag-and-find-view-change', positionCard);
        shadow.append(card);
      }
      cardAnchor = anchor;
      renderCard(card, query, state, handlers);
      positionCard();
    },
    readCardScroll() {
      return {
        body: card?.querySelector<HTMLElement>('[data-role="body"]')?.scrollTop ?? 0,
        meanings: card?.querySelector<HTMLElement>('[data-role="meanings"]')?.scrollTop ?? 0,
      };
    },
    restoreCardScroll(scroll) {
      const body = card?.querySelector<HTMLElement>('[data-role="body"]');
      const meanings = card?.querySelector<HTMLElement>('[data-role="meanings"]');
      if (body) body.scrollTop = scroll.body;
      if (meanings) meanings.scrollTop = scroll.meanings;
    },
    focusMeaning(title) {
      const buttons = card?.querySelectorAll<HTMLButtonElement>('[data-meaning-title]');
      const target = Array.from(buttons ?? []).find(
        (button) => button.dataset.meaningTitle === title,
      );
      target?.focus({ preventScroll: true });
    },
    hideCard() {
      card?.remove();
      card = null;
      cardAnchor = null;
    },
    contains(event) {
      return event.composedPath().includes(host);
    },
    setTheme(theme) {
      host.dataset.theme = theme;
    },
  };
}

function collectIcon(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  setAttributes(svg, {
    width: '18',
    height: '18',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.7',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const path = doc.createElementNS(SVG_NS, 'path');
  setAttributes(path, {
    d: 'M9 3H6a3 3 0 0 0-3 3v3m12-6h3a3 3 0 0 1 3 3v3M3 15v3a3 3 0 0 0 3 3h3m12-6v3a3 3 0 0 1-3 3h-3m-3-13v8m-4-4h8',
  });
  svg.append(path);
  return svg;
}

/** 흰 돋보기 선 아이콘. 이모지는 운영체제마다 모양이 달라 SVG로 그린다. */
function magnifierIcon(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  setAttributes(svg, {
    width: '14',
    height: '14',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: '#ffffff',
    'stroke-width': '3',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const lens = doc.createElementNS(SVG_NS, 'circle');
  setAttributes(lens, { cx: '10.5', cy: '10.5', r: '6.5' });
  const handle = doc.createElementNS(SVG_NS, 'path');
  setAttributes(handle, { d: 'M15.5 15.5 21 21' });
  svg.append(lens, handle);
  return svg;
}

function setAttributes(target: Element, attributes: Record<string, string>): void {
  for (const [name, value] of Object.entries(attributes)) target.setAttribute(name, value);
}
