import { getSelectionActions } from './rules';
import dictionary from './data/meanings.json';
import type { GameRequest, GameResponse, GameSnapshot, GameState } from './messages';
import type { PanelSelection } from './panel-selection';
import { getMissionReward } from '../stickerbook/data';
import { createMojiImage } from '../stickerbook/view';

const meanings: Readonly<Record<string, readonly { definition: string; example?: string }[]>> =
  dictionary.entries;

const FAILURE = {
  disabled: '설정에서 초성 미션을 켜 주세요.',
  stale: '진행 상태가 바뀌었어요. 다시 선택해 주세요.',
  duplicate: '이미 모은 단어예요.',
  not_in_lexicon: '이번 미션의 사전 목록에 없는 단어예요.',
  invalid: '현재 미션에서 사용할 수 없어요.',
  storage_error: '수집 기록을 읽거나 저장하지 못했어요.',
  connection_error: '확장 프로그램과 연결하지 못했어요.',
} as const;

const RECONNECT_HINT = '확장을 새로고침한 뒤 사이드 패널을 다시 열어 주세요.';

type Feedback = {
  area: 'selection' | 'composition';
  message: string;
  announceOnly?: boolean;
  hint?: string;
  retry?: () => void;
};

type PlacementRequest = Extract<GameRequest, { type: 'game:place-syllable' }>;

export const GAME_PANEL_CSS = `
.game-panel { color: var(--dnf-text); font-size: 13px; line-height: 1.55; }
.game-panel > section + section { margin-top: 10px; }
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
.game-panel .game-selection h3 + .game-hint { margin-top: 5px; }
.game-panel [data-role="selected-text-heading"]:focus { outline: none; }
.game-panel .game-selected { margin: 3px 0 6px; font-size: 18px; font-weight: 750; overflow-wrap: anywhere; }
.game-panel .game-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
.game-panel .game-progress-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.game-panel .game-progress-row h2 { color: var(--dnf-tag-text); font-size: 13px; font-weight: 750; }
.game-panel .game-count { font-weight: 750; white-space: nowrap; }
.game-panel progress { display: block; appearance: none; width: 100%; height: 8px; margin: 6px 0 12px; border: 0; }
.game-panel progress::-webkit-progress-bar { background: var(--dnf-divider); border-radius: 999px; }
.game-panel progress::-webkit-progress-value { background: var(--dnf-brand-bar); border-radius: 999px; }
.game-panel .game-btn, .panel-game-nav {
  border: 1px solid var(--dnf-accent-line); border-radius: 8px; background: var(--dnf-accent-soft);
  color: var(--dnf-tag-text); font: inherit; font-weight: 650; padding: 4px 8px; cursor: pointer;
}
.game-panel .game-btn:disabled { cursor: default; opacity: .7; }
.game-panel .game-btn:focus-visible, .panel-game-nav:focus-visible { outline: 2px solid var(--dnf-accent); outline-offset: 2px; }
.game-panel .game-letter {
  display: grid; place-items: center; width: 50px; min-height: 46px; padding: 4px;
  border-color: var(--dnf-border); border-radius: 11px; background: var(--dnf-button);
  box-shadow: 0 2px 0 var(--dnf-divider); color: var(--dnf-text-soft); font-size: 20px; line-height: 1;
}
.game-panel .game-letter:hover:enabled {
  border-color: var(--dnf-accent-line); background: var(--dnf-accent-soft); color: var(--dnf-tag-text);
}
.game-panel .game-composition {
  display: grid; grid-template-columns: minmax(0, 1fr) 34px; align-items: center; gap: 8px;
}
.game-panel .game-merged, .game-panel .game-slot {
  display: grid; place-content: center; justify-items: center; gap: 4px;
  box-sizing: border-box; height: 74px; border-radius: 10px;
}
.game-panel .game-merged { width: 100%; }
.game-panel .game-merged strong, .game-panel .game-slot strong { font-size: 29px; line-height: 1; }
.game-panel .game-merged span { font-size: 11px; }
.game-panel .game-slots { display: grid; grid-template-columns: repeat(var(--game-slot-count), minmax(0, 1fr)); gap: 7px; }
.game-panel .game-slot { position: relative; border: 1px dashed var(--dnf-accent-line); color: var(--dnf-muted); }
.game-panel .game-slot[data-filled] { border: 1px solid var(--dnf-accent-line); background: var(--dnf-accent-soft); }
.game-panel .game-slot[data-filled] strong { color: var(--dnf-tag-text); }
.game-panel .game-slot.game-slot-target {
  border: 2px solid var(--dnf-accent); background: var(--dnf-accent-soft); color: var(--dnf-tag-text);
}
.game-panel .game-letter[aria-pressed="true"] { border-color: var(--dnf-accent); background: var(--dnf-accent-soft); }
.game-panel .game-placement-hint { margin-top: 8px; color: var(--dnf-tag-text); font-weight: 650; }
.game-panel .game-slot button {
  position: absolute; right: 4px; top: 4px; min-width: 24px; min-height: 24px;
  padding: 0; border: 0; background: transparent;
}
.game-panel .game-reset {
  justify-self: center; display: grid; place-items: center; width: 30px; height: 30px; padding: 0;
  border: 0; border-radius: 50%; background: transparent;
  font: 22px/1 'Segoe UI Symbol', sans-serif;
}
.game-panel .game-reset:hover:enabled, .game-panel .game-slot button:hover:enabled { background: var(--dnf-accent-soft); }
.game-panel .game-reset:disabled { color: var(--dnf-muted); opacity: 1; }
.game-panel .game-hint { color: var(--dnf-muted); font-size: 12px; }
.game-panel .game-hint, .game-panel .game-result, .game-panel .game-brief, .game-panel .game-meaning {
  word-break: keep-all; overflow-wrap: anywhere;
}
.game-panel .game-notice, .game-panel .game-completion { display: grid; justify-items: start; gap: 5px; }
.game-panel .game-notice {
  margin-top: 10px; padding: 9px 10px; border-radius: 8px; background: var(--dnf-surface-alt);
  border: 1px solid var(--dnf-divider);
}
.game-panel .game-surface > .game-notice:first-child { margin-top: 0; }
.game-panel .game-notice .game-btn { margin-top: 3px; min-height: 32px; }
.game-panel .game-result { color: var(--dnf-text-soft); font-weight: 700; }
.game-panel .game-result-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.game-panel .game-completion {
  margin-top: 12px; padding: 12px; border-radius: 9px; background: var(--dnf-accent-soft);
  border: 1px solid var(--dnf-accent-line);
}
.game-panel .game-completion h3 { color: var(--dnf-tag-text); font-size: 15px; }
.game-panel .game-reward { display: flex; align-items: center; gap: 10px; padding: 8px; }
.game-panel .game-reward .moji-image { width: 52px; height: 52px; flex: none; }
.game-panel .game-reward-copy { display: grid; justify-items: start; gap: 4px; }
.game-panel .game-reward-name { color: var(--dnf-text); font-size: 13px; font-weight: 700; }
.game-panel .game-next {
  width: 100%; min-height: 38px; margin-top: 7px; padding: 7px 10px;
  border-color: var(--dnf-tag-text); background: var(--dnf-tag-text); color: var(--dnf-surface);
}
.game-panel .game-next:hover:enabled { filter: brightness(.94); }
.game-panel .game-empty-history { margin-top: 5px; }
.game-panel ul { list-style: none; margin: 4px 0; padding: 0; }
.game-panel li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; padding: 5px 0; }
.game-panel li + li { border-top: 1px solid var(--dnf-divider); }
.game-panel .game-meaning-toggle { min-height: 30px; padding: 2px 5px; border: 0; background: transparent; font-size: 12px; }
.game-panel .game-meaning-toggle:hover { text-decoration: underline; }
.game-panel .game-brief, .game-panel .game-meaning { grid-column: 1 / -1; color: var(--dnf-text-soft); font-size: 12px; }
.game-panel .game-brief, .game-panel .game-meaning { padding: 8px 10px; border-radius: 8px; background: var(--dnf-surface-alt); }
.game-panel .game-sense + .game-sense { margin-top: 7px; padding-top: 7px; border-top: 1px solid var(--dnf-divider); }
.game-panel .game-sense p + p { margin-top: 3px; }
.game-panel .game-meaning a { display: inline-block; margin-top: 7px; }
.game-panel .game-source { margin-top: 13px; font-size: 11px; color: var(--dnf-muted); }
.game-panel a { color: var(--dnf-tag-text); }
.panel-game-nav { margin-bottom: 8px; }
`;

export function createGamePanelView(
  root: HTMLElement,
  send: (request: GameRequest) => Promise<GameResponse>,
  refresh: () => void,
  openReward?: (art: number, state: GameState) => void,
) {
  const doc = root.ownerDocument;
  root.className = 'game-panel';
  let snapshot: GameSnapshot | undefined;
  let selection: PanelSelection | null = null;
  let pendingPlacement: { request: PlacementRequest; indices: readonly number[] } | undefined;
  let feedback: Feedback | undefined;
  let recentWord: string | undefined;
  let expandedWord: string | undefined;
  let busy = false;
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

  function button(text: string, click: () => void) {
    const control = el('button', text, 'game-btn');
    control.type = 'button';
    control.addEventListener('click', click);
    return control;
  }

  async function change(request: GameRequest, area: Feedback['area'], syllable?: string) {
    if (busy) return;
    const activeSelection = selection;
    busy = true;
    feedback = undefined;
    recentWord = undefined;
    render();
    const response = await send(request);
    busy = false;
    pendingPlacement = undefined;
    if (
      response.snapshot &&
      (!snapshot || response.snapshot.state.revision >= snapshot.state.revision)
    ) {
      snapshot = response.snapshot;
    }
    if (area !== 'selection' || activeSelection === selection) {
      if (response.status !== 'ok') {
        feedback = { area, message: FAILURE[response.status] };
        if (response.status === 'storage_error' || response.status === 'connection_error') {
          feedback.retry = () => void change(request, area, syllable);
          if (response.status === 'connection_error') feedback.hint = RECONNECT_HINT;
        }
      } else if (response.collected && response.snapshot) {
        const { count, mission } = response.snapshot;
        recentWord = response.collected.word;
        expandedWord = undefined;
        feedback = {
          area,
          message: response.collected.word + ' 수집 완료 · ' + count + '/' + mission.goal,
          announceOnly: true,
        };
      } else if (syllable) {
        if (!snapshot?.composition || snapshot.composition.status === 'ok')
          feedback = { area, message: '‘' + syllable + '’ 담기 완료', announceOnly: true };
      }
    }
    render();
    if (request.type === 'game:clear-composition' && response.status === 'ok') {
      root.querySelector<HTMLElement>('.game-letter:enabled')?.focus();
      return;
    }
    if (request.type === 'game:next' && response.status === 'ok') {
      root.querySelector<HTMLElement>('[data-role="selected-text-heading"]')?.focus();
      return;
    }
    if (syllable && response.status === 'ok') {
      const merged = root.querySelector<HTMLElement>('.game-merged:enabled');
      if (merged) {
        merged.focus();
        return;
      }
      root.querySelector<HTMLElement>('[data-letter="' + syllable + '"]')?.focus({
        preventScroll: true,
      });
      return;
    }
    if (recentWord && snapshot?.complete) {
      const action = root.querySelector<HTMLElement>(
        snapshot.hasNext ? '.game-next' : '.game-reward button',
      );
      action?.focus({ preventScroll: true });
    } else if (feedback) {
      root.querySelector<HTMLElement>('.game-result')?.focus({ preventScroll: true });
    }
    if (recentWord) root.querySelector('.game-brief')?.scrollIntoView({ block: 'nearest' });
  }

  function statusText(text: string, className = 'game-result') {
    const node = el('p', text, className);
    node.setAttribute('role', 'status');
    node.tabIndex = -1;
    return node;
  }

  function notice(text: string, hint?: string, retry?: () => void) {
    const box = el('div', undefined, 'game-notice');
    box.append(statusText(text));
    if (hint) box.append(el('p', hint, 'game-hint'));
    if (retry) box.append(button('다시 시도', retry));
    return box;
  }

  function appendResult(section: HTMLElement, area: Feedback['area']): boolean {
    if (feedback?.area !== area) return false;
    if (feedback.announceOnly) {
      section.append(statusText(feedback.message, 'game-result game-result-sr'));
      return false;
    }
    section.append(notice(feedback.message, feedback.hint, feedback.retry));
    return true;
  }

  function readNotice(status: Exclude<GameResponse['status'], 'ok'>) {
    const retry = status === 'storage_error' || status === 'connection_error' ? refresh : undefined;
    return notice(
      FAILURE[status],
      status === 'connection_error' ? RECONNECT_HINT : undefined,
      retry,
    );
  }

  function chooseLetter(request: PlacementRequest, indices: readonly number[]) {
    if (indices.length === 1) {
      void change(request, 'selection', request.syllable);
      return;
    }
    if (pendingPlacement?.request.syllable === request.syllable) {
      cancelPlacement();
      return;
    }
    pendingPlacement = { request, indices };
    feedback = undefined;
    render();
    root.querySelector<HTMLElement>('.game-slot-target')?.focus();
  }

  function cancelPlacement() {
    if (!pendingPlacement) return;
    const { syllable } = pendingPlacement.request;
    pendingPlacement = undefined;
    render();
    root.querySelector<HTMLElement>('[data-letter="' + syllable + '"]')?.focus();
  }

  function renderSelection(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface game-selection');
    const heading = el('h3', '선택한 글');
    heading.tabIndex = -1;
    heading.dataset.role = 'selected-text-heading';
    section.append(heading);
    if (!selection) {
      const hint = el('p', '웹페이지에서 글을 드래그한 뒤 줍기를 눌러 보세요.', 'game-hint');
      section.append(hint);
      return section;
    }
    const { text } = selection;
    section.append(el('p', text, 'game-selected'));
    const { letters } = getSelectionActions(text, current.mission);
    if (letters.length === 0) {
      section.append(notice('미션에 맞는 글자가 없어요.', '웹페이지에서 다른 글을 골라 보세요.'));
    } else {
      const row = el('div', undefined, 'game-row');
      const changeTarget = { missionId: current.mission.id, revision: current.state.revision };
      for (const { syllable, indices } of letters) {
        const index = indices[0]!;
        const previous = current.state.slots[index];
        const initial = current.mission.initials[index];
        const description =
          indices.length > 1
            ? '담을 ' + initial + ' 칸 고르기'
            : previous && previous !== syllable
              ? initial + ' 칸의 ‘' + previous + '’을 ‘' + syllable + '’으로 바꾸기'
              : initial + ' 칸에 담기';
        const control = button(syllable, () =>
          chooseLetter({ type: 'game:place-syllable', ...changeTarget, text, syllable }, indices),
        );
        control.classList.add('game-letter');
        control.dataset.letter = syllable;
        if (indices.length > 1)
          control.setAttribute(
            'aria-pressed',
            String(pendingPlacement?.request.syllable === syllable),
          );
        control.setAttribute('aria-description', description);
        control.title = description;
        control.disabled = busy;
        row.append(control);
      }
      section.append(el('p', '글자를 누르면 아래 조합 칸에 담겨요.', 'game-hint'), row);
    }
    appendResult(section, 'selection');
    return section;
  }

  function renderComposition(current: GameSnapshot) {
    const board = el('div', undefined, 'game-composition');
    const target = { missionId: current.mission.id, revision: current.state.revision };
    const composition = current.composition;
    if (!pendingPlacement && composition?.status === 'ok') {
      const combine = button(
        '',
        () => void change({ type: 'game:collect-composition', ...target }, 'composition'),
      );
      combine.classList.add('game-merged');
      combine.setAttribute('aria-label', composition.word + ' 수집');
      combine.append(el('strong', composition.word), el('span', '눌러서 수집'));
      combine.disabled = busy;
      board.append(combine);
    } else {
      board.append(renderSlots(current, target));
    }
    const reset = button('↻', () => {
      if (current.state.slots.some(Boolean)) {
        void change({ type: 'game:clear-composition', ...target }, 'composition');
      } else {
        cancelPlacement();
      }
    });
    reset.classList.add('game-reset');
    reset.setAttribute('aria-label', '조합 초기화');
    reset.title = '조합 초기화';
    reset.disabled = busy || (!pendingPlacement && !current.state.slots.some(Boolean));
    board.append(reset);
    return board;
  }

  function renderSlots(current: GameSnapshot, target: { missionId: string; revision: number }) {
    const slots = el('div', undefined, 'game-slots');
    const initials = current.mission.initials;
    slots.style.setProperty('--game-slot-count', String(initials.length));
    for (const [index, initial] of initials.entries()) {
      const letter = current.state.slots[index];
      const placement = pendingPlacement;
      const repeat = initials.indexOf(initial) !== initials.lastIndexOf(initial);
      const name = repeat
        ? (index === initials.length - 1 ? '마지막 ' : index + 1 + '번째 ') + initial + ' 칸'
        : initial + ' 칸';
      if (placement?.indices.includes(index)) {
        const destination = button(
          '',
          () =>
            void change({ ...placement.request, index }, 'selection', placement.request.syllable),
        );
        destination.classList.add('game-slot', 'game-slot-target');
        destination.setAttribute('aria-label', name + (letter ? ', ‘' + letter + '’ 바꾸기' : ''));
        destination.setAttribute('aria-describedby', 'game-placement-hint');
        destination.dataset.slotIndex = String(index);
        destination.toggleAttribute('data-filled', Boolean(letter));
        destination.disabled = busy;
        destination.append(el('strong', letter ?? initial));
        slots.append(destination);
        continue;
      }
      const tile = el('div', undefined, 'game-slot');
      tile.dataset.slotIndex = String(index);
      tile.append(el('strong', letter ?? initial));
      if (letter) {
        tile.dataset.filled = '';
        const clear = button(
          '×',
          () => void change({ type: 'game:clear-slot', ...target, index }, 'composition'),
        );
        clear.setAttribute('aria-label', name + ' 비우기');
        clear.disabled = busy;
        tile.append(clear);
      }
      slots.append(tile);
    }
    return slots;
  }

  function renderMission(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface');
    const row = el('div', undefined, 'game-progress-row');
    const heading = el('h2', current.mission.goal + '개 모으기');
    heading.setAttribute('aria-label', current.mission.initials.join('') + ' 미션');
    row.append(heading, el('span', current.count + '/' + current.mission.goal, 'game-count'));
    const progress = el('progress');
    progress.value = current.count;
    progress.max = current.mission.goal;
    progress.setAttribute('aria-label', '수집 진행도');
    section.append(row, progress);
    if (current.complete) {
      section.append(renderCompletion(current));
    } else {
      section.append(renderComposition(current));
    }
    if (pendingPlacement) {
      const hint = statusText(
        '‘' + pendingPlacement.request.syllable + '’ 담기 · 칸을 골라 주세요.',
        'game-placement-hint',
      );
      hint.id = 'game-placement-hint';
      section.append(hint);
    }
    const hasFeedback = appendResult(section, 'composition');
    if (!hasFeedback && readStatus !== 'ok') {
      section.append(readNotice(readStatus));
    } else if (
      !hasFeedback &&
      !pendingPlacement &&
      !current.complete &&
      current.composition &&
      current.composition.status !== 'ok'
    ) {
      section.append(notice(FAILURE[current.composition.status], '다른 글자를 담아 보세요.'));
    }
    return section;
  }

  function renderCompletion(current: GameSnapshot) {
    const completion = el('div', undefined, 'game-completion');
    const title = current.hasNext
      ? current.mission.initials.join('') + ' 미션을 완료했어요.'
      : '모든 미션을 완료했어요.';
    completion.append(el('h3', title));
    const reward = getMissionReward(current.mission.id);
    if (reward && openReward) {
      const card = el('div', undefined, 'game-reward');
      const copy = el('div', undefined, 'game-reward-copy');
      copy.append(
        el('p', `${reward.name}를 얻었어요!`, 'game-reward-name'),
        button('스티커북에서 보기', () => openReward(reward.art, current.state)),
      );
      card.append(createMojiImage(doc, reward.art), copy);
      completion.append(card);
    }
    if (!current.hasNext) return completion;
    if (current.state.slots.some(Boolean)) {
      completion.append(el('p', '다음 미션을 시작하면 담아 둔 글자 칸을 비워요.', 'game-hint'));
    }
    const next = button(
      '다음 미션 시작',
      () =>
        void change(
          { type: 'game:next', missionId: current.mission.id, revision: current.state.revision },
          'composition',
        ),
    );
    next.classList.add('game-next');
    next.disabled = busy;
    completion.append(next);
    return completion;
  }

  function renderWords(current: GameSnapshot) {
    const section = el('section', undefined, 'game-surface');
    section.append(el('h3', '최근 수집'));
    if (current.state.words.length === 0) {
      section.append(el('p', '아직 모은 단어가 없어요.', 'game-hint game-empty-history'));
      return section;
    }
    const list = el('ul');
    for (const { word } of [...current.state.words].reverse()) {
      const row = el('li');
      const definitions = meanings[word] ?? [];
      const expanded = expandedWord === word;
      const meaningId = 'game-meaning-' + word;
      const open = button(expanded ? '접기' : '뜻 보기', () => {
        expandedWord = expanded ? undefined : word;
        recentWord = undefined;
        render();
        root.querySelector<HTMLElement>('[aria-controls="' + meaningId + '"]')?.focus();
      });
      open.classList.add('game-meaning-toggle');
      open.setAttribute('aria-label', word + (expanded ? ' 뜻 접기' : ' 뜻 보기'));
      open.setAttribute('aria-expanded', String(expanded));
      open.setAttribute('aria-controls', meaningId);
      row.append(el('strong', word), open);
      if (recentWord === word && !expanded && definitions[0])
        row.append(el('p', definitions[0].definition, 'game-brief'));
      const details = el('div', undefined, 'game-meaning');
      details.id = meaningId;
      details.hidden = !expanded;
      if (expanded) {
        for (const { definition, example } of definitions) {
          const sense = el('div', undefined, 'game-sense');
          sense.append(el('p', definition));
          if (example) sense.append(el('p', '예문 · ' + example, 'game-hint'));
          details.append(sense);
        }
        if (definitions.length === 0) details.append(el('p', '이 단어의 뜻풀이를 찾을 수 없어요.'));
        const url = current.dictionaryUrls[word];
        if (url) {
          const link = el('a', '사전에서 뜻 보기');
          link.href = url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          details.append(link);
        }
      }
      row.append(details);
      list.append(row);
    }
    section.append(list);
    return section;
  }

  function render() {
    if (!snapshot) {
      const section = el('section', undefined, 'game-surface');
      section.append(
        readStatus === 'ok'
          ? statusText('미션을 불러오는 중이에요.', 'game-hint')
          : readNotice(readStatus),
      );
      root.replaceChildren(section);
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
      ...(snapshot.complete ? [] : [renderSelection(snapshot)]),
      renderMission(snapshot),
      renderWords(snapshot),
      source,
    );
  }

  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && pendingPlacement) {
      event.preventDefault();
      cancelPlacement();
    }
  });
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
        if (
          pendingPlacement &&
          (pendingPlacement.request.revision !== snapshot.state.revision ||
            pendingPlacement.request.missionId !== snapshot.mission.id)
        ) {
          pendingPlacement = undefined;
        }
      }
      if (previousStatus !== readStatus || previousRevision !== snapshot?.state.revision) render();
    },
    setSelection(value: PanelSelection | null) {
      if (selection?.requestId === value?.requestId) return;
      selection = value;
      pendingPlacement = undefined;
      feedback = undefined;
      recentWord = undefined;
      render();
    },
    focusSelection() {
      root.querySelector<HTMLElement>('[data-role="selected-text-heading"]')?.focus();
    },
  };
}
