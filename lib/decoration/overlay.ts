import { MOJI_THEMES } from '../stickerbook/data';
import { OVERLAY_CSS } from '../ui/styles';
import { DEFAULT_SETTINGS, type ThemeSetting } from '../settings';
import {
  MOJI_DRAG_PREFIX,
  MOJI_DRAG_TYPE,
  type DecorationRequest,
  type DecorationResponse,
  type DecorationState,
  type Placement,
  type PlacementGeometry,
} from './state';

export const DECORATION_HOST = 'drag-and-find-decoration';

const DECORATION_CSS = `
  :host { all: initial; pointer-events: none; }
  .placement { box-sizing: border-box; position: absolute; display: grid; place-items: center; pointer-events: none; transform-origin: center; touch-action: none; }
  .placement img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; user-select: none; }
  .editing .placement { pointer-events: auto; cursor: move; }
  .editing .placement[data-selected] { outline: 1.5px solid var(--dnf-accent); border-radius: 3px; }
  .control { display:none; position:absolute; box-sizing:border-box; background:var(--dnf-surface); color:var(--dnf-accent); border:1px solid var(--dnf-accent-line); padding:0; cursor:pointer; font:16px/1 sans-serif; place-items:center; }
  .editing .placement[data-selected] .control { display:grid; }
  .control:focus-visible, .placement:focus-visible { outline:2px solid var(--dnf-accent); outline-offset:2px; }
  .editing .placement[data-selected] :is(.remove,.rotate,.done) { display:flex;align-items:center;justify-content:center; }
  .remove,.rotate,.done { width:27px;height:27px;border-radius:50%;box-shadow:var(--dnf-shadow);transform:rotate(var(--control-rotation,0deg)); }
  .control svg { display:block;width:17px;height:17px;flex:none;pointer-events:none; }
  .remove { right:-20px;top:-35px;color:var(--dnf-muted);z-index:3; }
  .rotate { left:calc(50% - 13.5px);top:-35px;cursor:grab; }
  .done { left:50%;top:calc(100% + 8px);transform:translateX(-50%) rotate(var(--control-rotation,0deg)); }
  .resize { width:11px;height:11px;border:1.5px solid var(--dnf-accent);border-radius:2px;cursor:nwse-resize; }
  .tl {top:-5px;left:-5px}.tr {top:-5px;right:-5px}.bl {bottom:-5px;left:-5px}.br {bottom:-5px;right:-5px}
  .notice { position:absolute;bottom:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:9px 13px;border:1px solid var(--dnf-border);border-radius:8px;background:var(--dnf-surface);color:var(--dnf-text);box-shadow:var(--dnf-shadow);font:13px/1.5 inherit;pointer-events:auto;white-space:nowrap; }
  .notice[hidden] {display:none}.notice button {background:transparent;border:0;color:var(--dnf-tag-text);font:inherit;font-weight:700;cursor:pointer;}
`;

const names = new Map(
  MOJI_THEMES.flatMap((theme) => theme.stickers.map(({ art, name }) => [art, name] as const)),
);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const angle = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180;

function bounds(win: Window, geometry: PlacementGeometry) {
  const radians = (geometry.rotation * Math.PI) / 180;
  const ratio = Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians));
  const size = Math.max(
    1,
    Math.min(geometry.size, (Math.min(win.innerWidth, win.innerHeight) - 76) / ratio),
  );
  const inset = (size * ratio) / 2 + 38;
  const width = Math.max(0, win.innerWidth - inset * 2);
  const height = Math.max(0, win.innerHeight - inset * 2);
  return {
    size,
    left: (win.innerWidth - width) / 2,
    top: (win.innerHeight - height) / 2,
    width,
    height,
  };
}

function center(win: Window, geometry: PlacementGeometry) {
  const b = bounds(win, geometry);
  return { x: b.left + b.width * geometry.x, y: b.top + b.height * geometry.y, size: b.size };
}

export function geometryAt(
  win: Window,
  x: number,
  y: number,
  size = 96,
  rotation = 0,
): PlacementGeometry {
  const base = { x: 0, y: 0, size, rotation };
  const b = bounds(win, base);
  return {
    ...base,
    x: b.width ? clamp((x - b.left) / b.width, 0, 1) : 0.5,
    y: b.height ? clamp((y - b.top) / b.height, 0, 1) : 0.5,
  };
}

export function createDecorationOverlay(deps: {
  win: Window;
  origin: string;
  imageUrl(art: number): string;
  request(message: DecorationRequest): Promise<DecorationResponse | undefined>;
}) {
  const { win, origin } = deps;
  const doc = win.document;
  const host = doc.createElement(DECORATION_HOST);
  Object.assign(host.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483646',
    pointerEvents: 'none',
  });
  host.dataset.theme = DEFAULT_SETTINGS.theme;
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = OVERLAY_CSS + DECORATION_CSS;
  const layer = doc.createElement('div');
  const notice = doc.createElement('div');
  notice.className = 'notice';
  notice.hidden = true;
  notice.setAttribute('role', 'status');
  root.append(style, layer, notice);
  let state: DecorationState = { schemaVersion: 1, visible: true, locked: true, sites: {} };
  let owned = new Set<number>();
  let active = false;
  let selected: string | undefined;
  let gesture = false;
  let hiddenForFullscreen = false;
  let drag: { token: string; expires: number } | undefined;
  let noticeTimer: number | undefined;
  let sessionTimer: number | undefined;
  let undo: Placement | undefined;

  const editing = () => active && !state.locked && !hiddenForFullscreen;
  const placements = () => (state.sites[origin] ?? []).filter(({ art }) => owned.has(art));
  const mount = () => {
    if (!host.isConnected) doc.documentElement.append(host);
  };

  function applyGeometry(node: HTMLElement, geometry: PlacementGeometry) {
    const position = center(win, geometry);
    Object.assign(node.style, {
      left: `${position.x}px`,
      top: `${position.y}px`,
      width: `${position.size}px`,
      height: `${position.size}px`,
      transform: `translate(-50%, -50%) rotate(${geometry.rotation}deg)`,
    });
    node.style.setProperty('--control-rotation', `${-geometry.rotation}deg`);
  }

  function select(id: string | undefined) {
    selected = id;
    for (const node of layer.querySelectorAll<HTMLElement>('.placement')) {
      node.toggleAttribute('data-selected', node.dataset.id === id);
    }
  }

  function showNotice(message: string, action?: () => void) {
    mount();
    notice.replaceChildren(message);
    if (action) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = '실행 취소';
      button.addEventListener('click', (event) => {
        if (event.isTrusted) action();
      });
      notice.append(button);
    }
    notice.hidden = false;
    win.clearTimeout(noticeTimer);
    noticeTimer = win.setTimeout(
      () => {
        notice.hidden = true;
        undo = undefined;
      },
      action ? 7000 : 3500,
    );
  }

  async function change(message: DecorationRequest) {
    const result = await deps.request(message).catch(() => undefined);
    if (!result?.ok) {
      showNotice('스티커를 저장하지 못했어요. 다시 시도해 주세요.');
      render();
      return false;
    }
    state = result.state;
    if (state.locked) selected = undefined;
    else if (result.placement && editing()) selected = result.placement.id;
    render();
    return true;
  }

  async function remove(placement: Placement) {
    if (!editing()) return;
    if (!(await change({ type: 'decor:remove', id: placement.id }))) return;
    selected = undefined;
    undo = placement;
    render();
    showNotice('스티커를 삭제했어요.', () => {
      if (!undo || !active) return;
      const { art, x, y, size, rotation } = undo;
      undo = undefined;
      notice.hidden = true;
      void change({ type: 'decor:add', art, geometry: { x, y, size, rotation }, undo: true });
    });
  }

  function control(
    node: HTMLElement,
    className: string,
    label: string,
    action: string,
    path?: string,
  ) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = `control ${className}`;
    button.dataset.action = action;
    button.setAttribute('aria-label', label);
    button.title = label;
    if (path) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.8');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const shape = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      shape.setAttribute('d', path);
      svg.append(shape);
      button.append(svg);
    }
    node.append(button);
    return button;
  }

  function render() {
    if (gesture) return;
    const focused = root.activeElement as HTMLElement | null;
    const focusedId = focused?.closest<HTMLElement>('.placement')?.dataset.id;
    const focusedAction = focused?.dataset.action;
    const edit = editing();
    layer.classList.toggle('editing', edit);
    layer.replaceChildren();
    if (hiddenForFullscreen || !state.visible) return;
    const shown = placements();
    if (!shown.length) return;
    mount();
    for (const placement of shown) {
      const node = doc.createElement('div');
      node.className = 'placement';
      node.dataset.id = placement.id;
      if (edit) {
        node.tabIndex = 0;
        node.setAttribute('role', 'group');
        node.setAttribute('aria-label', names.get(placement.art) ?? '모지');
      } else node.setAttribute('aria-hidden', 'true');
      node.toggleAttribute('data-selected', edit && selected === placement.id);
      const image = doc.createElement('img');
      image.src = deps.imageUrl(placement.art);
      image.alt = '';
      image.draggable = false;
      node.append(image);
      applyGeometry(node, placement);
      if (edit) {
        control(node, 'remove', '스티커 삭제', 'remove', 'M6 6l12 12M18 6l-12 12').addEventListener(
          'click',
          (event) => {
            if (event.isTrusted) void remove(placement);
          },
        );
        control(node, 'rotate', '스티커 회전', 'rotate', 'M20 12a8 8 0 1 1-2.4-5.7L20 8M20 3v5h-5');
        control(node, 'done', '편집 완료', 'done', 'M5 12l4.5 4.5L19 7').addEventListener(
          'click',
          (event) => {
            if (event.isTrusted && editing()) void change({ type: 'decor:finish' });
          },
        );
        for (const corner of ['tl', 'tr', 'bl', 'br'])
          control(node, `resize ${corner}`, '스티커 크기 조절', 'resize');
        node.addEventListener('focusin', () => select(placement.id));
        node.addEventListener('pointerdown', (event) => startGesture(event, node, placement));
        node.addEventListener('keydown', (event) => handleKey(event, placement));
      }
      layer.append(node);
      if (edit && focusedId === placement.id && selected === placement.id) {
        const target = focusedAction
          ? node.querySelector<HTMLElement>(`[data-action="${focusedAction}"]`)
          : node;
        target?.focus({ preventScroll: true });
      }
    }
  }

  function startGesture(event: PointerEvent, node: HTMLElement, placement: Placement) {
    if (!event.isTrusted || !editing() || event.button !== 0) return;
    const action = (event.target as HTMLElement).dataset.action ?? 'move';
    select(placement.id);
    if (action === 'remove' || action === 'done') return;
    event.preventDefault();
    node.focus({ preventScroll: true });
    gesture = true;
    node.setPointerCapture(event.pointerId);
    const start = center(win, placement);
    const startX = event.clientX;
    const startY = event.clientY;
    const startDistance = Math.max(1, Math.hypot(startX - start.x, startY - start.y));
    const startAngle = Math.atan2(startY - start.y, startX - start.x);
    let geometry: PlacementGeometry = placement;
    let moved = false;
    const move = (next: PointerEvent) => {
      if (!next.isTrusted) return;
      moved = true;
      if (action === 'resize') {
        const size = clamp(
          (placement.size * Math.hypot(next.clientX - start.x, next.clientY - start.y)) /
            startDistance,
          40,
          240,
        );
        geometry = geometryAt(win, start.x, start.y, size, placement.rotation);
      } else if (action === 'rotate') {
        const rotation = angle(
          placement.rotation +
            ((Math.atan2(next.clientY - start.y, next.clientX - start.x) - startAngle) * 180) /
              Math.PI,
        );
        geometry = geometryAt(win, start.x, start.y, placement.size, rotation);
      } else
        geometry = geometryAt(
          win,
          start.x + next.clientX - startX,
          start.y + next.clientY - startY,
          placement.size,
          placement.rotation,
        );
      applyGeometry(node, geometry);
    };
    const finish = (next: PointerEvent) => {
      if (!next.isTrusted) return;
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', finish);
      node.removeEventListener('pointercancel', finish);
      gesture = false;
      if (moved && next.type === 'pointerup' && editing())
        void change({ type: 'decor:update', id: placement.id, geometry });
      else if (moved) render();
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', finish);
    node.addEventListener('pointercancel', finish);
  }

  function handleKey(event: KeyboardEvent, placement: Placement) {
    if (!event.isTrusted || !editing()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      void change({ type: 'decor:finish' });
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      void remove(placement);
      return;
    }
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const action = (event.target as HTMLElement).dataset.action;
    const position = center(win, placement);
    const step = event.shiftKey ? 10 : 2;
    const geometry =
      action === 'resize'
        ? geometryAt(
            win,
            position.x,
            position.y,
            clamp(placement.size + (offset[0] - offset[1]) * step, 40, 240),
            placement.rotation,
          )
        : action === 'rotate'
          ? geometryAt(
              win,
              position.x,
              position.y,
              placement.size,
              angle(placement.rotation + (offset[0] - offset[1]) * step),
            )
          : geometryAt(
              win,
              position.x + offset[0] * step,
              position.y + offset[1] * step,
              placement.size,
              placement.rotation,
            );
    void change({ type: 'decor:update', id: placement.id, geometry });
  }

  function add(art: number, x?: number, y?: number, token?: string) {
    if (!active || hiddenForFullscreen) return Promise.resolve(false);
    if (x === undefined || y === undefined) {
      x = win.innerWidth - 75;
      y = win.innerHeight - 75;
      const occupied = placements().map((placement) => center(win, placement));
      while (
        x > 75 &&
        occupied.some((position) => Math.hypot(position.x - x!, position.y - y!) < 85)
      )
        x -= 100;
    }
    const geometry = geometryAt(win, x, y);
    return change({ type: 'decor:add', art, geometry, ...(token ? { token } : {}) }).then(
      (success) => {
        if (success && !state.visible) showNotice('스티커를 붙였어요. 표시를 켜면 볼 수 있어요.');
        return success;
      },
    );
  }

  function wantsDrop(event: DragEvent) {
    return (
      event.isTrusted &&
      active &&
      !hiddenForFullscreen &&
      Boolean(
        event.dataTransfer &&
        (event.dataTransfer.types.includes(MOJI_DRAG_TYPE) ||
          (drag && drag.expires >= Date.now() && event.dataTransfer.types.includes('text/plain'))),
      )
    );
  }

  doc.addEventListener(
    'dragover',
    (event) => {
      if (!wantsDrop(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    },
    true,
  );
  doc.addEventListener(
    'drop',
    (event) => {
      if (!wantsDrop(event)) return;
      const raw =
        event.dataTransfer?.getData(MOJI_DRAG_TYPE) || event.dataTransfer?.getData('text/plain');
      if (!raw?.startsWith(MOJI_DRAG_PREFIX)) return;
      const [token, art] = raw.slice(MOJI_DRAG_PREFIX.length).split(':');
      if (!token || !Number.isSafeInteger(Number(art))) return;
      event.preventDefault();
      event.stopPropagation();
      drag = undefined;
      void add(Number(art), event.clientX, event.clientY, token);
    },
    true,
  );
  win.addEventListener('resize', render);
  doc.addEventListener('fullscreenchange', () => {
    hiddenForFullscreen = Boolean(doc.fullscreenElement);
    select(undefined);
    render();
  });

  function setActive(value: boolean) {
    win.clearTimeout(sessionTimer);
    if (value) sessionTimer = win.setTimeout(() => setActive(false), 25_000);
    if (active === value) return;
    active = value;
    if (!value) {
      selected = undefined;
      drag = undefined;
      undo = undefined;
      notice.hidden = true;
      gesture = false;
    }
    render();
  }

  return {
    contains(event: Event) {
      return event.composedPath().includes(host);
    },
    setTheme(theme: ThemeSetting) {
      host.dataset.theme = theme;
    },
    setState(next: DecorationState, ownership: Set<number>) {
      state = next;
      if (state.locked) selected = undefined;
      owned = ownership;
      render();
    },
    setActive,
    setDrag(token: string | undefined) {
      drag = token ? { token, expires: Date.now() + 60_000 } : undefined;
    },
    add,
    async clear() {
      if (!editing()) return false;
      undo = undefined;
      notice.hidden = true;
      return change({ type: 'decor:clear' });
    },
  };
}
