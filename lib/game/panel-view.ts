import { getSelectionActions } from './rules';
import type { GameRequest, GameResponse, GameSnapshot } from './messages';
import type { PanelSelection } from './panel-selection';

type Meaning = { word: string; dictionaryUrl: string | null };

const FAILURE = {
  disabled: '설정에서 초성 미션을 켜 주세요.',
  stale: '진행 상태가 바뀌었어요. 다시 선택해 주세요.',
  duplicate: '이미 모은 단어예요.',
  not_in_lexicon: '이번 미션의 사전 목록에 없는 단어예요.',
  invalid: '현재 미션에서 사용할 수 없어요.',
  storage_error: '수집 기록을 읽거나 저장하지 못했어요. 다시 시도해 주세요.',
} as const;

export const GAME_PANEL_CSS = `
.game-panel { color: var(--dnf-text); font-size: 13px; line-height: 1.55; }
.game-panel > section { margin-top: 12px; }
.game-panel h2, .game-panel h3, .game-panel p { margin: 0; }
.game-panel h2 { font-size: 16px; letter-spacing: -.2px; }
.game-panel h3 { font-size: 13px; }
.game-panel .game-surface {
  box-sizing: border-box; border: 1px solid var(--dnf-border); border-radius: 12px;
  padding: 11px 12px; background: var(--dnf-surface);
}
.game-panel .game-selection {
  background: var(--dnf-brand-bar) top / 100% 3px no-repeat var(--dnf-surface);
}
.game-panel .game-selected { margin: 3px 0 6px; font-size: 18px; font-weight: 750; overflow-wrap: anywhere; }
.game-panel .game-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; }
.game-panel .game-count { margin-left: auto; font-weight: 750; }
.game-panel .game-chip {
  display: grid; min-width: 34px; min-height: 30px; box-sizing: border-box; place-items: center;
  border: 1px solid var(--dnf-accent-line); border-radius: 8px; padding: 3px 6px;
  background: var(--dnf-accent-soft); color: var(--dnf-tag-text); font-weight: 750;
}
.game-panel progress { display: block; width: 100%; height: 8px; accent-color: var(--dnf-accent); }
.game-panel .game-btn, .panel-game-nav {
  border: 1px solid var(--dnf-accent-line); border-radius: 8px; background: var(--dnf-accent-soft);
  color: var(--dnf-tag-text); font: inherit; font-weight: 650; padding: 4px 8px; cursor: pointer;
}
.game-panel .game-btn:disabled { cursor: default; opacity: .7; }
.game-panel .game-btn small { display: block; color: var(--dnf-muted); font-size: 10px; font-weight: 550; }
.game-panel .game-btn:focus-visible, .panel-game-nav:focus-visible { outline: 2px solid var(--dnf-accent); outline-offset: 2px; }
.game-panel .game-slots { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin: 7px 0; }
.game-panel .game-slot { position: relative; text-align: center; border: 1px dashed var(--dnf-border); border-radius: 8px; padding: 6px 20px; overflow-wrap: anywhere; }
.game-panel .game-slot strong { font-size: 17px; }
.game-panel .game-slot[data-filled] { border: 1px solid var(--dnf-accent-line); background: var(--dnf-accent-soft); }
.game-panel .game-slot button { position: absolute; right: 3px; top: 3px; padding: 0 4px; }
.game-panel .game-hint { color: var(--dnf-muted); font-size: 12px; }
.game-panel .game-result { margin-top: 7px; color: var(--dnf-tag-text); font-weight: 700; }
.game-panel ul { list-style: none; margin: 4px 0; padding: 0; }
.game-panel li { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 5px 0; border-bottom: 1px solid var(--dnf-divider); }
.game-panel li button { margin-left: auto; }
.game-panel .game-source { margin-top: 13px; font-size: 11px; color: var(--dnf-muted); }
.game-panel a { color: var(--dnf-tag-text); }
.panel-game-nav { margin-bottom: 8px; }
`;

export function createGamePanelView(
  root: HTMLElement,
  send: (request: GameRequest) => Promise<GameResponse>,
  showMeaning: (meaning: Meaning) => void,
  refresh: () => void,
) {
  const doc = root.ownerDocument;
  root.className = 'game-panel';
  let snapshot: GameSnapshot | undefined;
  let selection: PanelSelection | null = null;
  let message = '';
  let meaning: Meaning | undefined;
  let busy = false;
  let messageArea: 'selection' | 'composition' = 'selection';
  let readStatus: GameResponse['status'] = 'ok';

  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text?: string,
    className?: string,
  ): HTMLElementTagNameMap[K] {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text: string, click: () => void, detail?: string) {
    const control = el('button', text, 'game-btn');
    control.type = 'button';
    if (detail) {
      // Insert a text separator for the accessible name used by assistive technology.
      control.append(' ', el('small', detail));
    }
    control.addEventListener('click', click);
    return control;
  }

  async function change(request: GameRequest, area: typeof messageArea, syllable?: string) {
    if (busy) return;
    const activeSelection = selection;
    busy = true;
    message = '';
    meaning = undefined;
    render();
    const response = await send(request);
    busy = false;
    if (
      response.snapshot &&
      (!snapshot || response.snapshot.state.revision >= snapshot.state.revision)
    ) {
      snapshot = response.snapshot;
    }
    if (area !== 'selection' || activeSelection === selection) {
      messageArea = area;
      if (response.status !== 'ok') message = FAILURE[response.status];
      else if (response.collected && response.snapshot) {
        const { count, mission } = response.snapshot;
        meaning = response.collected;
        message = response.collected.word + ' 수집 완료 · ' + count + '/' + mission.goal;
      } else if (syllable) message = '‘' + syllable + '’ 담기 완료';
    }
    render();
    if (message) root.querySelector<HTMLElement>('.game-result')?.focus({ preventScroll: true });
  }

  function appendResult(section: HTMLElement, area: typeof messageArea) {
    if (messageArea !== area || !message) return;
    const status = el('p', message, 'game-result');
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    section.append(status);
    const item = meaning;
    if (item) section.append(button('뜻 보기', () => showMeaning(item)));
  }

  function renderSelection(current: GameSnapshot) {
    if (!selection) {
      const hint = el('p', '웹페이지에서 글을 드래그한 뒤 고르기를 눌러 보세요.', 'game-hint');
      const section = el('section');
      section.append(hint);
      return section;
    }
    const { text } = selection;
    const section = el('section', undefined, 'game-surface game-selection');
    const heading = el('h3', '선택한 글');
    heading.tabIndex = -1;
    heading.dataset.role = 'selected-text-heading';
    section.append(heading, el('p', text, 'game-selected'));
    const { directWord, letters } = getSelectionActions(text, current.mission);
    if (current.complete) {
      section.append(el('p', '현재 미션을 완료했어요.', 'game-hint'));
    } else if (!directWord && letters.length === 0) {
      section.append(el('p', '미션에 맞는 글자가 없어요.', 'game-hint'));
    } else {
      const row = el('div', undefined, 'game-row');
      const changeTarget = { missionId: current.mission.id, revision: current.state.revision };
      if (directWord) {
        const duplicate = current.state.words.some(({ word }) => word === directWord);
        const control = button(
          directWord,
          () => void change({ type: 'game:collect-selection', ...changeTarget, text }, 'selection'),
          duplicate ? '수집 완료' : '단어 전체',
        );
        control.disabled = busy || duplicate;
        row.append(control);
      }
      for (const { syllable, index } of letters) {
        const previous = current.state.slots[index];
        const label =
          previous && previous !== syllable
            ? previous + ' → ' + syllable
            : current.mission.initials[index] + ' 칸';
        const control = button(
          syllable,
          () =>
            void change(
              { type: 'game:place-syllable', ...changeTarget, text, syllable },
              'selection',
              syllable,
            ),
          label,
        );
        control.disabled = busy;
        row.append(control);
      }
      section.append(row);
    }
    appendResult(section, 'selection');
    return section;
  }

  function renderComposition(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface');
    section.append(el('h3', '글자 조합'));
    const slots = el('div', undefined, 'game-slots');
    const target = { missionId: current.mission.id, revision: current.state.revision };
    for (const index of [0, 1] as const) {
      const letter = current.state.slots[index];
      const initial = current.mission.initials[index];
      const tile = el('div', undefined, 'game-slot');
      tile.append(
        el('strong', letter ?? initial),
        el('p', letter ? initial + ' 칸' : '빈 자리', 'game-hint'),
      );
      if (letter) {
        tile.dataset.filled = '';
        const clear = button(
          '×',
          () => void change({ type: 'game:clear-slot', ...target, index }, 'composition'),
        );
        clear.setAttribute('aria-label', initial + ' 칸 비우기');
        clear.disabled = busy;
        tile.append(clear);
      }
      slots.append(tile);
    }
    section.append(slots);
    const composition = current.composition;
    const combine = button(
      composition ? composition.word + ' 수집' : '조합한 단어 수집',
      () => void change({ type: 'game:collect-composition', ...target }, 'composition'),
    );
    combine.disabled = busy || current.complete || composition?.status !== 'ok';
    if (composition && composition.status !== 'ok')
      section.append(el('p', FAILURE[composition.status], 'game-hint'));
    section.append(combine);
    appendResult(section, 'composition');
    return section;
  }

  function renderMission(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface');
    section.append(el('h2', current.complete ? '초성 미션 완료' : '초성 미션'));
    const row = el('div', undefined, 'game-row');
    row.append(...current.mission.initials.map((item) => el('span', item, 'game-chip')));
    row.append(el('span', current.count + '/' + current.mission.goal, 'game-count'));
    const progress = el('progress');
    progress.value = current.count;
    progress.max = current.mission.goal;
    progress.setAttribute('aria-label', '수집 진행도');
    section.append(row, progress);
    if (current.complete) {
      if (current.hasNext) {
        if (current.state.slots.some(Boolean))
          section.append(el('p', '다음 미션을 시작하면 담아 둔 글자 칸을 비워요.', 'game-hint'));
        const next = button(
          '다음 미션 시작',
          () =>
            void change(
              {
                type: 'game:next',
                missionId: current.mission.id,
                revision: current.state.revision,
              },
              'composition',
            ),
        );
        next.disabled = busy;
        section.append(next);
      } else {
        section.append(el('p', '모든 미션을 완료했어요.', 'game-hint'));
      }
    }
    return section;
  }

  function renderWords(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface');
    section.append(el('h3', '최근 수집'));
    if (current.state.words.length === 0) {
      section.append(el('p', '아직 모은 단어가 없어요.', 'game-hint'));
      return section;
    }
    const list = el('ul');
    for (const item of [...current.state.words].reverse()) {
      const row = el('li');
      const open = button('뜻 보기', () =>
        showMeaning({
          word: item.word,
          dictionaryUrl: current.dictionaryUrls[item.word] ?? null,
        }),
      );
      open.setAttribute('aria-label', item.word + ' 뜻 보기');
      row.append(
        el('strong', item.word),
        el('small', item.method === 'selection' ? '직접' : '조합', 'game-hint'),
        open,
      );
      list.append(row);
    }
    section.append(list);
    return section;
  }

  function render() {
    if (!snapshot) {
      root.replaceChildren(
        el(
          'p',
          readStatus === 'storage_error' ? FAILURE.storage_error : '미션을 불러오는 중이에요.',
        ),
      );
      if (readStatus === 'storage_error') root.append(button('다시 시도', refresh));
      return;
    }
    const source = el('p', '어휘 자료 ', 'game-source');
    const link = el('a', '국립국어원 한국어기초사전');
    link.href = 'https://krdict.korean.go.kr/kor/mainAction';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const license = el('a', 'CC BY-SA 2.0 KR');
    license.href = 'https://creativecommons.org/licenses/by-sa/2.0/kr/';
    license.target = '_blank';
    license.rel = 'noopener noreferrer';
    source.append(link, ' · ', license);
    root.replaceChildren(
      renderMission(snapshot),
      renderSelection(snapshot),
      renderComposition(snapshot),
      renderWords(snapshot),
      source,
    );
  }

  render();
  return {
    update(response: GameResponse) {
      const previousStatus = readStatus;
      const previousRevision = snapshot?.state.revision;
      readStatus = response.status;
      if (
        response.snapshot &&
        (!snapshot || response.snapshot.state.revision >= snapshot.state.revision)
      ) {
        snapshot = response.snapshot;
      }
      if (previousStatus !== readStatus || previousRevision !== snapshot?.state.revision) render();
    },
    setSelection(value: PanelSelection | null) {
      if (selection?.requestId === value?.requestId) return;
      selection = value;
      message = '';
      meaning = undefined;
      render();
    },
    focusSelection() {
      root.querySelector<HTMLElement>('[data-role="selected-text-heading"]')?.focus();
    },
  };
}
