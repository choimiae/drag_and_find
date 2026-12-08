import { MOJI_THEMES, type StickerTheme } from './data';

const assets = import.meta.glob<string>(
  '../../docs/design/characters/exports/reference-sticker-*.png',
  {
    eager: true,
    import: 'default',
    query: '?url',
  },
);

const total = MOJI_THEMES.reduce((sum, theme) => sum + theme.total, 0);

export function createMojiImage(doc: Document, art: number): HTMLImageElement {
  const url = assets[`../../docs/design/characters/exports/reference-sticker-${art}.png`];
  if (!url) throw new Error(`모지 스티커 이미지가 없습니다 (${art}).`);
  const node = doc.createElement('img');
  node.className = 'moji-image';
  node.alt = '';
  node.src = url;
  return node;
}

export function createStickerbook(
  root: HTMLElement,
  openLookup: () => void,
  openMission: () => void,
) {
  const doc = root.ownerDocument;
  const reducedMotion = doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
  let earned = new Set<number>();
  let currentTheme: StickerTheme | undefined;
  let fromMission = false;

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

  function progress(value: number, max: number, label: string) {
    const node = element('progress', 'moji-progress');
    node.max = max;
    node.value = value;
    node.setAttribute('aria-label', label);
    return node;
  }

  function count(theme: StickerTheme): number {
    return theme.stickers.filter(({ art }) => earned.has(art)).length;
  }

  function percent(value: number, max: number) {
    return element('span', 'moji-percent', `${Math.round((value / max) * 100)}%`);
  }

  const header = element('header', 'moji-header');
  const brand = element('div', 'moji-brand', 'Drag and Find');
  const tabs = element('nav', 'moji-tabs');
  tabs.setAttribute('aria-label', '사이드 패널 보기');
  const lookup = button('moji-tab', '뜻 찾기');
  lookup.addEventListener('click', openLookup);
  const active = button('moji-tab', '스티커북');
  active.setAttribute('aria-current', 'page');
  active.addEventListener('click', () => showList());
  tabs.append(lookup, active);
  header.append(brand, tabs);
  const body = element('div', 'moji-body');
  root.className = 'moji-book';
  root.append(header, body);

  function showList(returnTo?: StickerTheme): void {
    currentTheme = undefined;
    const collected = earned.size;
    const intro = element('div', 'moji-intro');
    const heading = element('h1', 'moji-title', '모지 스티커북');
    heading.tabIndex = -1;
    const info = element('details', 'moji-info');
    const summary = element('summary', 'moji-info-button', 'i');
    summary.setAttribute('aria-label', '수집 현황 안내');
    info.append(summary, element('p', 'moji-info-text', '초성 미션을 완료하면 모지를 얻어요.'));
    const introCopy = element('div', 'moji-intro-copy');
    const introTitle = element('div', 'moji-intro-title');
    introTitle.append(heading, info);
    introCopy.append(
      introTitle,
      element('p', 'moji-description', '초성 미션을 완료하고 모지를 모아보세요!'),
    );
    intro.append(introCopy, createMojiImage(doc, 1));
    const overview = element('div', 'moji-overview');
    const overviewTitle = element('div', 'moji-overview-title');
    const overviewCount = element('span', 'moji-overview-count');
    overviewCount.append(
      element('span', 'moji-count', `수집한 모지 ${collected} / ${total}`),
      percent(collected, total),
    );
    overviewTitle.append(element('strong', '', '전체 수집 현황'), overviewCount);
    overview.append(overviewTitle, progress(collected, total, '전체 수집 현황'));
    const list = element('ul', 'moji-themes');
    let returnButton: HTMLButtonElement | undefined;
    for (const [index, theme] of MOJI_THEMES.entries()) {
      const item = element('li', 'moji-theme');
      item.dataset.themeIndex = String(index);
      const row = button('moji-theme-button');
      if (theme === returnTo) returnButton = row;
      row.addEventListener('click', () => showTheme(theme));
      const summary = element('span', 'moji-theme-summary');
      const meter = element('span', 'moji-meter');
      const collectedInTheme = count(theme);
      meter.append(
        element('span', 'moji-count', `${collectedInTheme} / ${theme.total}`),
        percent(collectedInTheme, theme.total),
      );
      summary.append(
        element('strong', 'moji-theme-name', theme.name),
        element('span', 'moji-description', theme.description),
        meter,
        progress(collectedInTheme, theme.total, `${theme.name} 수집 진행도`),
      );
      const cover = element('span', 'moji-theme-cover');
      cover.append(createMojiImage(doc, theme.cover));
      row.append(cover, summary);
      item.append(row);
      list.append(item);
    }
    body.replaceChildren(intro, overview, list);
    (returnButton ?? heading).focus();
  }

  function showTheme(theme: StickerTheme): void {
    currentTheme = theme;
    const nav = element('div', 'moji-detail-nav');
    const back = button('moji-back', '전체 테마');
    back.addEventListener('click', () => showList(theme));
    nav.append(back);
    if (fromMission) {
      const mission = button('moji-return', '미션으로 돌아가기');
      mission.addEventListener('click', openMission);
      nav.append(mission);
    }
    const intro = element('div', 'moji-detail');
    const summary = element('div', 'moji-detail-summary');
    const heading = element('h1', 'moji-title', theme.name);
    heading.tabIndex = -1;
    const collectedInTheme = count(theme);
    summary.append(
      heading,
      element('span', 'moji-count', `${collectedInTheme} / ${theme.total}`),
      progress(collectedInTheme, theme.total, `${theme.name} 수집 진행도`),
    );
    intro.append(createMojiImage(doc, theme.cover), summary);
    const list = element('ul', 'moji-stickers');
    list.setAttribute('aria-label', '스티커 목록');
    for (let index = 0; index < theme.total; index++) {
      const item = element('li', 'moji-sticker');
      const sticker = theme.stickers[index];
      if (sticker && earned.has(sticker.art)) {
        const control = button('moji-sticker-play');
        const artwork = createMojiImage(doc, sticker.art);
        control.dataset.art = String(sticker.art);
        control.append(artwork, element('span', 'moji-sticker-name', sticker.name));
        function play() {
          if (reducedMotion?.matches) return;
          control.classList.add('is-playing');
          for (const animation of artwork.getAnimations()) animation.currentTime = 0;
        }
        function finish() {
          control.classList.remove('is-playing');
        }
        control.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'mouse') play();
        });
        control.addEventListener('click', play);
        artwork.addEventListener('animationend', finish);
        artwork.addEventListener('animationcancel', finish);
        item.append(control);
      } else {
        const placeholder = element('span', 'moji-placeholder', '?');
        placeholder.setAttribute('role', 'img');
        placeholder.setAttribute('aria-label', '미수집 스티커');
        const label = element('span', 'moji-sticker-name', '?');
        label.setAttribute('aria-hidden', 'true');
        item.append(placeholder, label);
      }
      list.append(item);
    }
    body.replaceChildren(nav, intro, list);
    heading.focus();
  }

  return {
    open(rewardArt?: number) {
      fromMission = rewardArt !== undefined;
      const theme = MOJI_THEMES.find(({ stickers }) =>
        stickers.some(({ art }) => art === rewardArt),
      );
      if (theme) showTheme(theme);
      else showList();
    },
    setEarnedMoji(artIds: readonly number[]) {
      if (artIds.length === earned.size && artIds.every((art) => earned.has(art))) return;
      earned = new Set(artIds);
      if (root.hidden) return;
      if (currentTheme) showTheme(currentTheme);
      else showList();
    },
  };
}
