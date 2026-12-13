import meanings from '../game/data/meanings.json';
import { mojiImageUrl } from './art';
import type { Discovery } from './collection';
import { MOJI_THEMES, stickerWordLength, type StickerTheme } from './data';

const dictionary: Readonly<Record<string, readonly { definition: string; example?: string }[]>> =
  meanings.entries;

export function createMojiImage(doc: Document, art: number): HTMLImageElement {
  const node = doc.createElement('img');
  node.className = 'moji-image';
  node.alt = '';
  node.src = mojiImageUrl(art);
  return node;
}

export function createStickerbook(root: HTMLElement, openLookup: () => void, openBook: () => void) {
  const doc = root.ownerDocument;
  const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium' });
  let records: readonly Discovery[] = [];
  let receivedRecords = false;
  let currentTheme: StickerTheme | undefined;
  let inHistory = false;
  let helpOpen = false;
  let selected = false;
  const viewed = new Set<number>();
  const pendingCelebrations = new Set<string>();

  function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
  ) {
    const node = doc.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(className: string, text?: string) {
    const node = element('button', className, text);
    node.type = 'button';
    return node;
  }

  function meter(value: number, max: number, label: string) {
    const node = element('progress', 'moji-progress');
    node.max = max;
    node.value = value;
    node.setAttribute('aria-label', label);
    return node;
  }

  function segmentedMeter(count: number, max: number, label: string, star?: HTMLElement) {
    const track = element('span', 'moji-segmented-progress');
    track.append(meter(count, max, label));

    const slots = element('span', 'moji-progress-slots');
    slots.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < max; index++) {
      const slot = element('span', 'moji-progress-slot');
      if (index < count) slot.classList.add('is-filled');
      slots.append(slot);
    }

    if (star) slots.lastElementChild?.append(star);
    track.append(slots);
    return track;
  }

  function themeMeter(theme: StickerTheme, count: number) {
    const max = theme.stickers.length;
    let star: HTMLElement | undefined;
    if (max > 0 && count === max) {
      const completionStar = element('span', 'moji-completion-star', '✦');
      star = completionStar;
      if (
        pendingCelebrations.delete(theme.id) &&
        !doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        completionStar.classList.add('moji-completion-celebrating');
        completionStar.addEventListener(
          'animationend',
          () => completionStar.classList.remove('moji-completion-celebrating'),
          { once: true },
        );
      }
    }
    return segmentedMeter(count, max, theme.name + ' 수집 진행도', star);
  }

  function history(theme: StickerTheme) {
    return records.filter(({ themeId }) => themeId === theme.id);
  }

  function owned(theme: StickerTheme) {
    return theme.stickers.filter(({ art }) => history(theme).some((entry) => entry.art === art))
      .length;
  }

  function heading(text: string) {
    const node = element('h1', 'moji-title', text);
    node.tabIndex = -1;
    return node;
  }

  const header = element('header', 'moji-header');
  const tabs = element('nav', 'moji-tabs');
  tabs.setAttribute('aria-label', '사이드 패널 보기');
  const lookup = button('moji-tab', '뜻 찾기');
  const book = button('moji-tab', '스티커북');
  lookup.addEventListener('click', openLookup);
  book.addEventListener('click', openBook);
  tabs.append(lookup, book);
  header.append(element('div', 'moji-brand', 'Drag and Find'), tabs);
  const body = element('div', 'moji-body');
  root.className = 'moji-book';
  root.append(header, body);

  function setSelected(on: boolean) {
    selected = on;
    body.hidden = !on;
    const active = on ? book : lookup;
    (on ? lookup : book).removeAttribute('aria-current');
    active.setAttribute('aria-current', 'page');
  }

  function showList(returnTo?: StickerTheme, focus = true) {
    currentTheme = undefined;
    inHistory = false;
    const title = heading('모지 스티커북');
    const titleRow = element('div', 'moji-list-heading');
    const helpButton = button('moji-info-button', '?');
    helpButton.setAttribute('aria-label', '스티커북 사용법');
    const help = element('div', 'moji-help');
    help.id = 'moji-stickerbook-help';
    helpButton.setAttribute('aria-controls', help.id);
    const greeting = element('div', 'moji-help-greeting');
    const message = element('p', 'moji-help-message');
    message.append(
      element('strong', '', '안녕, 나는 모지야!'),
      element('span', '', '같이 단어를 주워볼래?'),
    );
    greeting.append(createMojiImage(doc, 8), message);
    const steps = element('ol', 'moji-help-steps');
    steps.setAttribute('aria-label', '스티커북 사용법');
    const check = element('li', '');
    check.append('테마에서 ', element('strong', '', '초성과 글자 수'), '를 확인해요.');
    const select = element('li', '');
    select.append('웹페이지에서 조건에 맞는 단어를 ', element('strong', '', '드래그'), '해요.');
    const pickup = element('li', '');
    pickup.append(element('strong', '', '단어 줍기'), '를 누르면 모지 스티커를 만나요.');
    steps.append(check, select, pickup);
    help.append(greeting, steps);
    const setHelpOpen = (on: boolean) => {
      helpOpen = on;
      help.hidden = !on;
      helpButton.setAttribute('aria-expanded', String(on));
    };
    setHelpOpen(helpOpen);
    helpButton.addEventListener('click', () => setHelpOpen(!helpOpen));
    helpButton.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setHelpOpen(false);
    });
    titleRow.append(title, helpButton);
    const list = element('ul', 'moji-themes');
    let returnButton: HTMLButtonElement | undefined;
    for (const [index, theme] of MOJI_THEMES.entries()) {
      const item = element('li', 'moji-theme');
      item.dataset.themeIndex = String(index);
      const row = button('moji-theme-button');
      if (theme === returnTo) returnButton = row;
      row.addEventListener('click', () => showTheme(theme));
      const cover = element('span', 'moji-theme-cover');
      cover.append(createMojiImage(doc, theme.cover));
      const summary = element('span', 'moji-theme-summary');
      const count = owned(theme);
      const complete = count === theme.stickers.length;
      const text = element('span', 'moji-theme-text');
      const condition = element('span', 'moji-theme-condition');
      condition.append(element('strong', 'moji-initials', theme.initial), '으로 시작하는 단어');
      text.append(element('strong', 'moji-theme-name', theme.name), condition);
      const status = element('span', 'moji-theme-status');
      status.append(element('span', 'moji-count', count + ' / ' + theme.stickers.length));
      if (complete) status.append(element('span', 'moji-completion-label', '수집 완료'));
      summary.append(text, status, themeMeter(theme, count));
      const arrow = element('span', 'moji-theme-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      row.append(cover, summary, arrow);
      if (complete) row.classList.add('moji-theme-complete');
      item.append(row);
      list.append(item);
    }
    const upcoming = element('p', 'moji-upcoming');
    upcoming.append(
      createMojiImage(doc, 8),
      element('span', '', '더 많은 모지 테마가 찾아올 예정이에요'),
    );
    body.replaceChildren(titleRow, help, list, upcoming);
    if (focus) (returnButton ?? title).focus({ preventScroll: true });
    body.scrollTop = 0;
  }

  function description(word: string) {
    const content = element('div', 'moji-definition');
    const definitions = dictionary[word] ?? [];
    for (const { definition, example } of definitions) {
      content.append(element('p', '', definition));
      if (example) content.append(element('p', 'moji-example', example));
    }
    if (!definitions.length) content.append(element('p', '', '뜻풀이를 찾을 수 없어요.'));
    return content;
  }

  function renderSticker(
    sticker: StickerTheme['stickers'][number],
    record: Discovery,
    recent: boolean,
  ) {
    const item = element('li', 'moji-sticker moji-flip');
    item.dataset.art = String(sticker.art);
    item.dataset.face = 'front';
    const stage = element('div', 'moji-flip-stage');
    const front = button('moji-face moji-front');
    front.setAttribute('aria-label', sticker.name + ' 뒷면 보기');
    front.append(createMojiImage(doc, sticker.art), element('strong', '', sticker.name));
    if (sticker.description) front.append(element('span', 'moji-description', sticker.description));
    const badge =
      recent && !viewed.has(sticker.art) ? element('span', 'moji-new', '방금 발견') : null;
    if (badge) front.append(badge);

    const back = element('div', 'moji-face moji-back-face');
    back.inert = true;
    back.tabIndex = 0;
    back.setAttribute('role', 'group');
    back.setAttribute('aria-label', sticker.name + ' 뒷면');
    const facts = element('dl', 'moji-facts');
    for (const [label, value] of [
      ['발견한 단어', record.word],
      ['발견한 날', date.format(record.collectedAt)],
    ]) {
      const pair = element('div', '');
      pair.append(element('dt', '', label), element('dd', '', value));
      facts.append(pair);
    }
    const meaning = button('moji-meaning-button', '뜻 보기');
    const popover = element('section', 'moji-meaning-popover');
    popover.id = 'moji-meaning-' + sticker.art;
    popover.setAttribute('popover', 'auto');
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', record.word);
    meaning.setAttribute('popovertarget', popover.id);
    const popoverHeader = element('header', '');
    const close = button('moji-meaning-close', '×');
    close.setAttribute('aria-label', '닫기');
    close.autofocus = true;
    const closeMeaning = () => {
      popover.hidePopover();
      meaning.focus({ preventScroll: true });
    };
    close.addEventListener('click', closeMeaning);
    popover.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      closeMeaning();
    });
    popoverHeader.append(element('h2', '', record.word), close);
    popover.append(popoverHeader, description(record.word));
    back.append(facts, meaning);

    function face(showBack: boolean, focus = true) {
      item.dataset.face = showBack ? 'back' : 'front';
      front.inert = showBack;
      back.inert = !showBack;
      if (showBack) {
        viewed.add(sticker.art);
        badge?.remove();
      }
      if (focus) (showBack ? back : front).focus({ preventScroll: true });
    }
    front.addEventListener('click', () => face(true));
    back.addEventListener('click', (event) => {
      if (!event.composedPath().includes(meaning)) face(false);
    });
    back.addEventListener('keydown', (event) => {
      if (event.target !== back || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      face(false);
    });
    item.addEventListener('moji-restore-back', () => face(true, false));
    stage.append(front, back);
    item.append(stage, popover);
    return item;
  }

  function showTheme(theme: StickerTheme, focus = true) {
    currentTheme = theme;
    inHistory = false;
    const title = heading(theme.name);
    const titleRow = element('div', 'moji-detail-nav');
    const back = button('moji-back');
    back.setAttribute('aria-label', '전체 테마');
    back.addEventListener('click', () => showList(theme));
    titleRow.append(back, title);
    const intro = element('div', 'moji-detail');
    const copy = element('div', 'moji-detail-summary');
    copy.append(
      element('strong', '', theme.name),
      element('span', 'moji-description', theme.description),
    );
    intro.append(createMojiImage(doc, theme.cover), copy);

    const list = element('ul', 'moji-stickers');
    list.setAttribute('aria-label', '스티커 목록');
    const words = history(theme);
    const nextIndex = theme.stickers.findIndex(
      ({ art }) => !words.some((word) => word.art === art),
    );
    const latest = words.findLast(({ art }) => art !== undefined);
    for (const [index, sticker] of theme.stickers.entries()) {
      const record = words.find(({ art }) => art === sticker.art);
      if (record) list.append(renderSticker(sticker, record, record === latest));
      else {
        const item = element('li', 'moji-sticker moji-empty-slot');
        const placeholder = element('span', 'moji-placeholder', '?');
        placeholder.setAttribute('role', 'img');
        placeholder.setAttribute('aria-label', '미수집 스티커');
        if (index === nextIndex) item.setAttribute('aria-current', 'step');
        const label = stickerWordLength(index).label + ' 단어';
        item.append(placeholder, element('span', 'moji-description', label));
        list.append(item);
      }
    }
    const rule = element('div', 'moji-theme-rule');
    const guidance = element('div', 'moji-rule-copy');
    if (nextIndex < 0) {
      guidance.append(element('strong', '', theme.name + '를 모두 모았어요!'));
    } else {
      const initial = theme.initial;
      const goal = element('strong', '');
      goal.append(
        initial + '으로 시작하는 ',
        element('b', 'moji-rule-length', stickerWordLength(nextIndex).label),
        ' 단어',
      );
      guidance.append(element('span', '', '다음 발견'), goal);
      const badge = element('strong', 'moji-initials', initial);
      badge.setAttribute('aria-hidden', 'true');
      rule.append(badge);
    }
    rule.append(guidance);
    const progress = element('div', 'moji-theme-progress');
    const progressRow = element('div', 'moji-detail-progress-row');
    const count = owned(theme);
    progressRow.append(element('strong', '', '수집 현황 ' + count + ' / ' + theme.stickers.length));
    const historyButton = button('moji-history-button', '발견한 단어 ' + words.length + '개 ›');
    historyButton.addEventListener('click', () => {
      const scroll = doc.scrollingElement?.scrollTop ?? 0;
      const faces = [...list.querySelectorAll<HTMLElement>('[data-face="back"]')].map(
        (card) => card.dataset.art,
      );
      showHistory(theme, () => {
        showTheme(theme, false);
        for (const art of faces) {
          body
            .querySelector('[data-art="' + art + '"]')
            ?.dispatchEvent(new Event('moji-restore-back'));
        }
        body.querySelector<HTMLElement>('.moji-history-button')?.focus({ preventScroll: true });
        if (doc.scrollingElement) doc.scrollingElement.scrollTop = scroll;
      });
    });
    progressRow.append(historyButton);
    progress.append(progressRow, meter(count, theme.stickers.length, theme.name + ' 수집 진행도'));
    body.replaceChildren(titleRow, intro, rule, progress, list);
    if (focus) title.focus({ preventScroll: true });
    if (focus && doc.scrollingElement) doc.scrollingElement.scrollTop = 0;
  }

  let returnToTheme: (() => void) | undefined;
  function showHistory(theme: StickerTheme, back = returnToTheme, focus = true) {
    inHistory = true;
    returnToTheme = back;
    const nav = element('div', 'moji-detail-nav');
    const backButton = button('moji-back');
    backButton.setAttribute('aria-label', '스티커로 돌아가기');
    backButton.addEventListener('click', () => back?.());
    const title = heading('발견한 단어');
    const copy = element('div', '');
    copy.append(title, element('span', 'moji-description', theme.name));
    nav.append(backButton, copy);
    const list = element('ul', 'moji-history');
    list.setAttribute('aria-label', '발견한 단어 목록');
    for (const record of history(theme).reverse()) {
      const item = element('li', '');
      const details = element('details', '');
      const row = element('summary', '');
      row.append(
        element('strong', '', record.word),
        element('span', 'moji-more', '뜻 보기'),
        element('span', 'moji-less', '접기'),
      );
      details.append(row, description(record.word));
      item.append(details);
      list.append(item);
    }
    body.replaceChildren(
      nav,
      list.children.length ? list : element('p', 'moji-description', '아직 발견한 단어가 없어요.'),
    );
    if (focus) title.focus({ preventScroll: true });
    if (focus && doc.scrollingElement) doc.scrollingElement.scrollTop = 0;
  }

  function open(art?: number) {
    setSelected(true);
    const theme = MOJI_THEMES.find(({ stickers }) =>
      stickers.some((sticker) => sticker.art === art),
    );
    if (theme) showTheme(theme);
    else showList();
  }

  return {
    open,
    setSelected,
    setRecords(next: readonly Discovery[]) {
      const canAnimate = receivedRecords;
      receivedRecords = true;
      if (
        next.length === records.length &&
        next.every((record, index) => {
          const previous = records[index];
          return (
            previous?.word === record.word &&
            previous.art === record.art &&
            previous.themeId === record.themeId &&
            previous.collectedAt === record.collectedAt
          );
        })
      )
        return;
      if (!next.length) viewed.clear();
      const completed = new Set(
        MOJI_THEMES.filter((theme) => owned(theme) === theme.stickers.length),
      );
      records = next;
      for (const theme of MOJI_THEMES) {
        if (owned(theme) < theme.stickers.length) pendingCelebrations.delete(theme.id);
        else if (canAnimate && !completed.has(theme)) pendingCelebrations.add(theme.id);
      }
      if (!selected || root.hidden) return;
      if (currentTheme && inHistory) showHistory(currentTheme, returnToTheme, false);
      else if (currentTheme) showTheme(currentTheme, false);
      else showList(undefined, false);
    },
  };
}
