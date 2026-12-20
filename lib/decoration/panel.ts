import type { DecorationState } from './state';
import { createDecorationIcon } from './icons';
import { createMojiImage } from '../stickerbook/view';

export const DECORATION_PANEL_CSS = `
.decor-panel { padding:12px; }
.decor-panel[hidden] { display:none; }
.decor-heading { display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:13px; }
.decor-heading-actions { display:flex;align-items:center;gap:8px; }
.decor-help-icon { display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;box-sizing:border-box;width:19px;height:19px;border:1px solid var(--dnf-accent-line);border-radius:50%;color:var(--dnf-tag-text);background:var(--dnf-surface); }
.decor-help-icon[data-icon='attach'] { border-radius:5px; }
.decor-help-icon svg { display:block;width:13px;height:13px; }
.decor-help-note { margin:8px 0 0;padding-top:7px;border-top:1px solid var(--dnf-divider);color:var(--dnf-muted);font-size:11px; }
.decor-muted { color:var(--dnf-muted);font-size:12px;line-height:1.5;font-weight:400; }
.decor-settings,.decor-sites { border:1px solid var(--dnf-border);border-radius:10px;background:var(--dnf-surface);padding:10px 12px;margin-bottom:12px; }
.decor-row { display:flex;align-items:center;justify-content:space-between;min-height:38px;gap:8px; }
.decor-row + .decor-row { border-top:1px solid var(--dnf-divider); }
.decor-switch { display:flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--dnf-muted)!important;padding:4px 0;font-size:12px!important; }
.decor-switch i { display:block;width:34px;height:20px;border-radius:20px;background:var(--dnf-accent);position:relative; }
.decor-switch i::after { content:'';position:absolute;width:14px;height:14px;right:3px;top:3px;background:#fff;border-radius:50%; }
.decor-switch[aria-checked='false'] i {background:var(--dnf-muted)}
.decor-switch[aria-checked='false'] i::after {right:auto;left:3px}
.decor-tip { margin:4px 0 0;font-size:11px;line-height:1.5;color:var(--dnf-muted); }
.decor-tip[data-editing] { color:var(--dnf-tag-text); }
.decor-delete { display:block;width:100%;border:0;border-top:1px solid var(--dnf-divider);padding:9px 0 0;margin:8px 0 0;background:transparent;color:#b44343!important;font-size:12px!important; }
:host([data-theme='dark']) .decor-delete {color:#f0a1a1!important}
@media(prefers-color-scheme:dark){:host([data-theme='auto']) .decor-delete {color:#f0a1a1!important}}
.decor-delete[hidden], .decor-status[hidden] {display:none}
.decor-sites { padding:0 12px; }
.decor-sites summary { list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 0;font-weight:700; }
.decor-sites summary::-webkit-details-marker {display:none}
.decor-sites summary::after {content:'›';color:var(--dnf-muted);transform:rotate(90deg);font-size:16px;line-height:1}
.decor-sites[open] summary::after {transform:rotate(-90deg)}
.decor-sites summary span {margin-left:auto;}
.decor-site-list {margin:0;padding:0;list-style:none}
.decor-site-list a {border-top:1px solid var(--dnf-divider);display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;color:var(--dnf-text);text-decoration:none;font-size:12px;overflow-wrap:anywhere;}
.decor-site-list a:hover {color:var(--dnf-tag-text)}
.decor-site-list li:last-child {padding-bottom:3px}
.decor-site-list .decor-empty {border-top:1px solid var(--dnf-divider);padding:10px 0;}
.decor-status {color:var(--dnf-muted);line-height:1.5;margin:0 0 10px;}
.decor-confirm {box-sizing:border-box;max-width:calc(100vw - 28px);width:320px;border:1px solid var(--dnf-border);border-radius:12px;padding:16px;color:var(--dnf-text);background:var(--dnf-surface);box-shadow:var(--dnf-shadow);font:inherit;}
.decor-confirm::backdrop {background:#19212e45}
.decor-confirm h2 {margin:0 0 8px;font-size:16px;}
.decor-confirm p {margin:0;line-height:1.6;color:var(--dnf-muted);word-break:keep-all}
.decor-confirm-actions {display:flex;justify-content:flex-end;gap:8px;margin-top:16px;}
.decor-confirm-actions button {border:1px solid var(--dnf-border);background:var(--dnf-surface);color:var(--dnf-text);border-radius:7px;padding:7px 12px;}
.decor-confirm-actions .decor-confirm-delete {background:#b44343;border-color:#b44343;color:white!important}
.moji-book .moji-attach-button, .moji-attach-legend {box-sizing:border-box;display:inline-grid;place-items:center;border:1px solid var(--dnf-accent-line);border-radius:7px;background:var(--dnf-accent-soft);color:var(--dnf-tag-text);}
.moji-book .moji-attach-button {position:absolute;right:5px;top:5px;width:27px;height:27px;padding:0;backface-visibility:hidden;z-index:1;}
.moji-book .moji-attach-button[hidden] {display:none;}
.moji-book .moji-attach-button:hover:not(:disabled) {border-color:var(--dnf-accent);}
.moji-book .moji-attach-button svg, .moji-attach-legend svg {width:17px;height:17px;}
.moji-book .moji-attach-button:disabled {opacity:.55;cursor:default;}
.moji-front[draggable='true'] {cursor:grab}
.moji-drag-hint {display:flex;align-items:center;flex-wrap:wrap;gap:3px 5px;margin:0 0 8px;font-size:12px;color:var(--dnf-muted);line-height:1.5}
.moji-attach-legend {display:inline-flex;align-items:center;justify-content:center;flex:none;width:22px;height:22px;}
.moji-attach-legend svg {display:block;}
.moji-attach-instruction {display:inline-flex;align-items:center;gap:4px;white-space:nowrap;}
@media(max-width:310px){.decor-panel{padding-inline:8px}}
`;

export type DecorationPanelActions = {
  setSettings(patch: { visible?: boolean; locked?: boolean }): Promise<boolean>;
  clearSite(origin: string): Promise<boolean>;
  openSite(origin: string): void;
  startDrag(art: number, event: DragEvent): void;
  endDrag(): void;
  place(art: number): Promise<boolean>;
  screenChanged(): void;
};

export function createDecorationPanel(doc: Document, actions: DecorationPanelActions) {
  const root = doc.createElement('section');
  root.className = 'decor-panel';
  root.hidden = true;
  root.innerHTML = `<div class="decor-heading"><strong>웹꾸 설정</strong><span class="decor-heading-actions"><span class="decor-muted">전체 웹사이트</span><button type="button" class="moji-info-button" aria-label="웹꾸 사용법" aria-expanded="false" aria-controls="moji-web-help" title="웹꾸 사용법">?</button></span></div>
    <div class="moji-help" id="moji-web-help" hidden>
      <div class="moji-help-greeting"><p class="moji-help-message"><strong>모지랑 웹페이지를 꾸며볼래?</strong><span>모은 모지를 어디든 붙여 보세요.</span></p></div>
      <ol class="moji-help-steps" aria-label="웹꾸 사용법">
        <li>스티커북에서 모지를 <strong>끌어 놓거나</strong> <span class="decor-help-icon" data-icon="attach" role="img" aria-label="웹꾸하기"></span> 버튼을 눌러 붙여요.</li>
        <li>모지를 끌어 위치를 옮기고 모서리와 <span class="decor-help-icon" data-icon="rotate" role="img" aria-label="회전"></span> 버튼으로 크기와 회전을 조절해요.</li>
        <li><span class="decor-help-icon" data-icon="done" role="img" aria-label="완료"></span>로 편집을 완료해요. <span class="decor-help-icon" data-icon="remove" role="img" aria-label="삭제"></span>로 삭제할 수 있어요.</li>
      </ol>
      <p class="decor-help-note">다시 꾸미려면 스티커 편집을 켜 주세요.</p>
    </div>
    <div class="decor-settings">
      <div class="decor-row"><strong>스티커 표시</strong><button type="button" class="decor-switch" data-role="decor-visible" role="switch" aria-label="스티커 표시"><i></i><span></span></button></div>
      <div class="decor-row"><strong>스티커 편집</strong><button type="button" class="decor-switch" data-role="decor-edit" role="switch" aria-label="스티커 편집"><i></i><span></span></button></div>
      <p class="decor-tip"></p><button type="button" class="decor-delete" hidden>스티커 모두 삭제</button>
    </div>
    <p class="decor-status" role="status" hidden></p>
    <details class="decor-sites" open><summary>꾸민 웹사이트<span class="decor-muted" data-role="decor-site-count">0개</span></summary><ul class="decor-site-list"></ul></details>
    <p class="decor-muted">스티커북에서 모지를 웹페이지로 끌어 붙일 수 있어요.</p>
    <dialog class="decor-confirm"><h2>스티커를 모두 삭제할까요?</h2><p></p><form method="dialog" class="decor-confirm-actions"><button value="cancel" autofocus>취소</button><button class="decor-confirm-delete" value="delete">모두 삭제</button></form></dialog>`;
  const visible = root.querySelector<HTMLButtonElement>('[data-role="decor-visible"]')!;
  const helpButton = root.querySelector<HTMLButtonElement>('.moji-info-button')!;
  const help = root.querySelector<HTMLElement>('#moji-web-help')!;
  help.querySelector('.moji-help-greeting')!.prepend(createMojiImage(doc, 8));
  for (const icon of ['attach', 'rotate', 'done', 'remove'] as const) {
    help.querySelector(`[data-icon="${icon}"]`)!.append(createDecorationIcon(doc, icon));
  }
  function setHelpOpen(on: boolean) {
    help.hidden = !on;
    helpButton.setAttribute('aria-expanded', String(on));
  }
  helpButton.addEventListener('click', () => setHelpOpen(help.hidden));
  helpButton.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setHelpOpen(false);
  });
  const edit = root.querySelector<HTMLButtonElement>('[data-role="decor-edit"]')!;
  const tip = root.querySelector<HTMLElement>('.decor-tip')!;
  const status = root.querySelector<HTMLElement>('.decor-status')!;
  const deleteButton = root.querySelector<HTMLButtonElement>('.decor-delete')!;
  const list = root.querySelector<HTMLUListElement>('.decor-site-list')!;
  const count = root.querySelector<HTMLElement>('[data-role="decor-site-count"]')!;
  const dialog = root.querySelector<HTMLDialogElement>('.decor-confirm')!;
  let state: DecorationState | undefined;
  let origin: string | undefined;
  let pending = true;
  let confirmOrigin: string | undefined;
  let error = '';

  function render() {
    for (const [button, value] of [
      [visible, state?.visible],
      [edit, state ? !state.locked : false],
    ] as const) {
      button.disabled = !state;
      button.setAttribute('aria-checked', String(value ?? true));
      button.querySelector('span')!.textContent = value === false ? '꺼짐' : '켜짐';
    }
    tip.toggleAttribute('data-editing', state?.locked === false);
    tip.textContent =
      state?.locked === false
        ? state.visible
          ? '모지를 조절하고 체크 버튼으로 완료해 보세요.'
          : '스티커 표시를 켜면 붙인 모지를 수정할 수 있어요.'
        : '편집을 켜면 붙인 모지를 조정할 수 있어요.';
    deleteButton.hidden = state?.locked !== false || !origin || !state.sites[origin]?.length;
    const text =
      error ||
      (pending ? '페이지 연결 중…' : !origin ? '이 페이지에서는 웹꾸를 사용할 수 없어요.' : '');
    status.textContent = text;
    status.hidden = !text;
    const sites = Object.entries(state?.sites ?? {}).filter(([, placements]) => placements.length);
    count.textContent = `${sites.length}개`;
    list.replaceChildren();
    if (!sites.length) {
      const item = doc.createElement('li');
      item.className = 'decor-muted decor-empty';
      item.textContent = '아직 꾸민 웹사이트가 없어요.';
      list.append(item);
    }
    for (const [site, placements] of sites) {
      const item = doc.createElement('li');
      const link = doc.createElement('a');
      link.href = `${site}/`;
      link.target = '_blank';
      link.rel = 'noopener';
      const label = doc.createElement('strong');
      label.textContent = new URL(site).host;
      const detail = doc.createElement('span');
      detail.className = 'decor-muted';
      detail.textContent = `${placements.length}개  ↗`;
      link.append(label, detail);
      link.addEventListener('click', (event) => {
        event.preventDefault();
        actions.openSite(site);
      });
      item.append(link);
      list.append(item);
    }
  }

  async function change(patch: { visible?: boolean; locked?: boolean }) {
    error = '';
    if (!(await actions.setSettings(patch)))
      error = '설정을 저장하지 못했어요. 다시 시도해 주세요.';
    render();
  }
  visible.addEventListener('click', () => {
    if (state) void change({ visible: !state.visible });
  });
  edit.addEventListener('click', () => {
    if (state) void change({ locked: !state.locked });
  });
  deleteButton.addEventListener('click', () => {
    if (!origin || !state || state.locked) return;
    confirmOrigin = origin;
    dialog.querySelector('p')!.textContent =
      `이 웹사이트에 붙인 스티커 ${state.sites[origin]?.length ?? 0}개가 삭제돼요. 모은 스티커는 스티커북에 그대로 남습니다.`;
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'delete' || !confirmOrigin || confirmOrigin !== origin) return;
    void actions.clearSite(confirmOrigin).then((success) => {
      error = success ? '' : '스티커를 삭제하지 못했어요. 다시 시도해 주세요.';
      render();
    });
  });
  render();
  return {
    root,
    setState(next: DecorationState | undefined) {
      state = next;
      if (!next) error = '웹꾸 기록을 읽지 못했어요.';
      else error = '';
      render();
    },
    setWebsite(next: string | undefined, loading = false) {
      if (next !== origin && dialog.open) dialog.close('cancel');
      origin = next;
      pending = loading;
      render();
    },
  };
}
