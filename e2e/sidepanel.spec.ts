import { ARTICLE_URL, expect, test } from './fixtures';

declare const chrome: typeof import('wxt/browser').browser;

test('이전 보상을 보존하고 카드 뒤집기와 테마 단어 목록을 연다', async ({
  page,
  extensionId,
  serviceWorker,
}, testInfo) => {
  await serviceWorker.evaluate(async () => {
    const entries = [
      ['first', ['경제', '기자', '과정']],
      ['second', ['사과', '시간', '성공']],
      ['third', ['애국가', '야구공', '양고기']],
    ] as const;
    await chrome.storage.local.set({
      settings: { gameEnabled: true },
      'game-state': {
        schemaVersion: 1,
        revision: 11,
        missionId: 'third',
        slots: [null, null, null],
        words: entries.flatMap(([missionId, words]) =>
          words.map((word, index) => ({
            word,
            missionId,
            collectedAt: 1 + index,
            method: 'composition',
          })),
        ),
      },
    });
  });
  await page.setViewportSize({ width: 378, height: 680 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  for (const name of ['탐험 모지', '취미 모지']) {
    await expect(page.getByRole('progressbar', { name: name + ' 수집 진행도' })).toHaveAttribute(
      'value',
      '1',
    );
  }
  const sports = page.getByRole('progressbar', { name: '운동 모지 수집 진행도' });
  await expect(sports).toHaveAttribute('value', '1');
  await expect(sports).toHaveAttribute('max', '4');
  await page.getByRole('button', { name: /운동 모지/ }).click();
  const running = page.getByRole('button', { name: '달리기 모지 뒷면 보기' });
  const runningImage = running.locator('img');
  await expect(runningImage).toHaveAttribute('src', '/moji/reference-sticker-21.png');
  await expect
    .poll(() => runningImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await running.press('Enter');
  await expect(
    page.getByRole('group', { name: '달리기 모지 뒷면' }).getByText('양고기'),
  ).toBeVisible();
  await page.getByRole('button', { name: '전체 테마' }).click();
  await page.getByRole('button', { name: /탐험 모지/ }).click();
  await expect(page.locator('.moji-rule-copy')).toContainText('ㄱ으로 시작하는 2글자 단어');
  await expect(page.locator('[aria-current="step"]')).toHaveText('?2글자 단어');
  const sticker = page.getByRole('button', { name: '발견 모지 뒷면 보기' });
  const box = await sticker.boundingBox();
  await sticker.hover();
  await expect(sticker.locator('img')).toHaveCSS('animation-name', 'moji-small-motion');
  await expect(sticker).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('img', { name: '미수집 스티커' })).toHaveCount(3);
  await page.mouse.move(4, 10);
  await page.screenshot({ path: testInfo.outputPath('moji-extension-front-light.png') });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sticker.hover();
  await expect(sticker.locator('img')).toHaveCSS('animation-name', 'none');
  await sticker.press('Enter');
  const back = page.getByRole('group', { name: '발견 모지 뒷면' });
  await expect(back.getByText('과정', { exact: true })).toBeVisible();
  expect(await back.boundingBox()).toEqual(box);
  await page.screenshot({ path: testInfo.outputPath('moji-extension-back-light.png') });
  await back.getByRole('button', { name: '뜻 보기' }).click();
  await expect(page.getByRole('dialog', { name: '과정' })).toBeVisible();
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await expect(back.getByRole('button', { name: '뜻 보기' })).toBeFocused();
  const history = page.getByRole('button', { name: /발견한 단어 3개/ });
  await history.click();
  const words = page.getByRole('list', { name: '발견한 단어 목록' });
  await expect(words.locator('summary strong')).toHaveText(['과정', '기자', '경제']);
  const economy = words.locator('details').filter({ hasText: '경제' });
  await expect(economy.locator('.moji-definition')).toBeHidden();
  await economy.getByText('뜻 보기').click();
  await expect(economy.locator('.moji-definition')).toContainText('생산');
  await page.getByRole('button', { name: '스티커로 돌아가기' }).click();
  await expect(history).toBeFocused();
  await expect(back).toBeVisible();
  await page.setViewportSize({ width: 300, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await page.screenshot({ path: testInfo.outputPath('moji-extension-back-dark.png') });
});

test('테마 목록은 한 열이고 상세 도감은 두 열에 네 장을 표시한다', async ({
  page,
  extensionId,
}, testInfo) => {
  await page.setViewportSize({ width: 300, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const base = 'chrome-extension://' + extensionId;
  await page.goto(base + '/options.html');
  await expect(page.getByRole('switch', { name: '모지 스티커북과 단어 수집' })).toBeChecked();
  await page.goto(base + '/sidepanel.html');
  await expect(page.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();
  const helpButton = page.getByRole('button', { name: '스티커북 사용법' });
  const guide = page.getByRole('list', { name: '스티커북 사용법' });
  await expect(helpButton).toHaveAttribute('aria-expanded', 'false');
  await helpButton.press('Enter');
  await expect(guide.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByText('안녕, 나는 모지야!')).toBeVisible();
  const guideMoji = page.locator('.moji-help-greeting img');
  await expect
    .poll(() => guideMoji.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('moji-stickerbook-help-dark.png') });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 378, height: 680 });
  await page.screenshot({ path: testInfo.outputPath('moji-stickerbook-help-light.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 300, height: 680 });
  await helpButton.press('Escape');
  await expect(guide).not.toBeVisible();
  await expect(helpButton).toBeFocused();
  await expect(page.getByText('전체 수집', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(5);
  await expect(page.locator('.moji-themes > li')).toHaveCount(5);
  const upcoming = page.locator('.moji-themes + p');
  await expect(upcoming).toHaveText('더 많은 모지 테마가 찾아올 예정이에요');
  const upcomingMoji = upcoming.locator('img');
  await expect(upcomingMoji).toHaveAttribute('alt', '');
  await expect(page.locator('.moji-themes')).toHaveCSS('grid-template-columns', /^\S+$/);
  await expect(page.locator('.moji-theme-condition')).toHaveText([
    'ㄱ으로 시작하는 단어',
    'ㅅ으로 시작하는 단어',
    'ㄴ으로 시작하는 단어',
    'ㅈ으로 시작하는 단어',
    'ㅇ으로 시작하는 단어',
  ]);
  await page.screenshot({
    path: testInfo.outputPath('moji-extension-list-dark.png'),
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await upcoming.hover();
  await expect(upcomingMoji).toHaveCSS('animation-name', 'moji-upcoming-nod');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(upcomingMoji).toHaveCSS('animation-name', 'none');
  const theme = page.getByRole('button', { name: /탐험 모지/ });
  await expect(theme.locator('.moji-initials')).toHaveText('ㄱ');
  await theme.press('Enter');
  await expect(page.getByRole('heading', { name: '탐험 모지' })).toBeFocused();
  await expect(page.locator('.moji-rule-copy')).toContainText('ㄱ으로 시작하는 1~2글자 단어');
  await expect(page.locator('[aria-current="step"]')).toHaveText('?1~2글자 단어');
  await expect(page.locator('.moji-empty-slot .moji-description')).toHaveText([
    '1~2글자 단어',
    '2글자 단어',
    '3글자 단어',
    '4글자 단어',
  ]);
  await page.screenshot({
    path: testInfo.outputPath('moji-extension-first-initial-dark.png'),
    fullPage: true,
  });
  await expect(page.getByRole('list', { name: '스티커 목록' }).getByRole('listitem')).toHaveCount(
    4,
  );
  await expect(page.locator('.moji-stickers')).toHaveCSS('grid-template-columns', /^\S+ \S+$/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await page.getByRole('button', { name: /발견한 단어 0개/ }).click();
  await expect(page.getByText('아직 발견한 단어가 없어요.')).toBeVisible();
  await page.getByRole('button', { name: '스티커로 돌아가기' }).click();
  await page.getByRole('button', { name: '전체 테마' }).click();
  await expect(theme).toBeFocused();

  await page.getByRole('button', { name: /휴식 모지/ }).click();
  const stickers = page.getByRole('list', { name: '스티커 목록' });
  await expect(stickers.getByRole('listitem')).toHaveCount(4);
  await expect(page.locator('.moji-rule-copy')).toContainText('ㄴ으로 시작하는 1~2글자 단어');
  await expect(page.getByRole('progressbar', { name: '휴식 모지 수집 진행도' })).toHaveAttribute(
    'max',
    '4',
  );
  await page.screenshot({ path: testInfo.outputPath('moji-rest-detail-dark.png') });
  await page.setViewportSize({ width: 378, height: 680 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('button', { name: '전체 테마' }).click();
  await page.getByRole('button', { name: /일하는 모지/ }).click();
  await expect(stickers.getByRole('listitem')).toHaveCount(4);
  await expect(page.locator('.moji-rule-copy')).toContainText('ㅈ으로 시작하는 1~2글자 단어');
  await page.screenshot({ path: testInfo.outputPath('moji-work-detail-light.png') });
});

test('테마별 수집 칸을 채우고 마지막 칸의 별을 한 번만 움직인다', async ({
  page,
  extensionId,
  serviceWorker,
}, testInfo) => {
  const explorer = [
    { themeId: 'first', art: 1, word: '강', collectedAt: 1 },
    { themeId: 'first', art: 3, word: '기술', collectedAt: 2 },
    { themeId: 'first', art: 2, word: '가능성', collectedAt: 3 },
    { themeId: 'first', art: 8, word: '기념사진', collectedAt: 4 },
  ];
  const hobby = [
    { themeId: 'second', art: 13, word: '사과', collectedAt: 5 },
    { themeId: 'second', art: 5, word: '시간', collectedAt: 6 },
    { themeId: 'second', art: 15, word: '수영장', collectedAt: 7 },
    { themeId: 'second', art: 16, word: '생활용품', collectedAt: 8 },
  ];
  await serviceWorker.evaluate(
    (records) =>
      chrome.storage.local.set({
        settings: { gameEnabled: true },
        'moji-collection': records,
      }),
    [...explorer.slice(0, 3), ...hobby.slice(0, 3)],
  );
  await page.setViewportSize({ width: 378, height: 680 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  const explorerCard = page.getByRole('button', { name: /탐험 모지/ });
  const stars = page.locator('.moji-completion-star');
  await expect(stars).toHaveCount(0);
  const slots = explorerCard.locator('.moji-progress-slot');
  const filled = explorerCard.locator('.moji-progress-slot.is-filled');
  await expect(slots).toHaveCount(4);
  await expect(filled).toHaveCount(3);
  await expect(slots.last()).not.toHaveClass(/is-filled/);
  const emptyCard = page.getByRole('button', { name: /휴식 모지/ });
  await expect(emptyCard.locator('.moji-progress-slot')).toHaveCount(4);
  await expect(emptyCard.locator('.moji-progress-slot.is-filled')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('moji-clear-in-progress-light.png') });
  await page.locator('main').evaluate((host) => {
    host.dataset.completionAnimations = '0';
    host.shadowRoot?.addEventListener('animationstart', (event) => {
      if ((event as AnimationEvent).animationName === 'moji-star-settle') {
        host.dataset.completionAnimations = String(Number(host.dataset.completionAnimations) + 1);
      }
    });
  });
  const height = (await explorerCard.boundingBox())?.height;
  const cover = explorerCard.locator('.moji-theme-cover');
  const coverColor = await cover.evaluate((element) => getComputedStyle(element).backgroundColor);
  await serviceWorker.evaluate(
    (records) => chrome.storage.local.set({ 'moji-collection': records }),
    [...explorer, ...hobby.slice(0, 3)],
  );
  await expect(explorerCard.getByText('수집 완료', { exact: true })).toBeVisible();
  await expect(explorerCard.getByText('4 / 4', { exact: true })).toBeVisible();
  await expect(explorerCard.getByRole('progressbar')).toHaveAttribute('value', '4');
  await expect(page.locator('main')).toHaveAttribute('data-completion-animations', '1');
  expect((await explorerCard.boundingBox())?.height).toBe(height);
  await expect(page.locator('.moji-completion-celebrating')).toHaveCount(0);
  await expect(cover).toHaveCSS('filter', 'none');
  await expect(cover).toHaveCSS('background-color', coverColor);
  await expect(filled).toHaveCount(4);
  const star = slots.last().locator('.moji-completion-star');
  await expect(star).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('moji-clear-one-light.png') });

  await explorerCard.press('Enter');
  await expect(page.getByRole('heading', { name: '탐험 모지' })).toBeFocused();
  await page.getByRole('button', { name: '전체 테마' }).click();
  await expect(explorerCard).toBeFocused();
  await expect(page.locator('.moji-completion-celebrating')).toHaveCount(0);

  await page.setViewportSize({ width: 300, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await serviceWorker.evaluate(
    (records) => chrome.storage.local.set({ 'moji-collection': records }),
    [...explorer, ...hobby],
  );
  await expect(stars).toHaveCount(2);
  await expect(page.locator('.moji-completion-celebrating')).toHaveCount(0);
  await expect(page.locator('main')).toHaveAttribute('data-completion-animations', '1');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await expect(star).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('moji-clear-several-dark.png') });

  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.screenshot({ path: testInfo.outputPath('moji-clear-narrow-light.png') });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 378, height: 680 });
  await page.reload();
  await expect(stars).toHaveCount(2);
  await expect(page.locator('.moji-completion-celebrating')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('moji-clear-several-light.png') });
});

test('선택한 단어를 임시 저장하면 옆 패널에서 뜻을 조회한다', async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const tabId = await serviceWorker.evaluate(
    async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id,
  );
  expect(tabId).toBeDefined();

  await serviceWorker.evaluate(
    async ({ tabId }) => {
      await chrome.storage.session.set({ [`context-selection:${tabId}`]: '온보딩' });
    },
    { tabId },
  );

  await expect(page.locator('main [data-role="extract"]')).toContainText('신입 직원');
  await expect(page.locator('main [data-role="wiki-link"]')).toHaveAttribute(
    'href',
    'https://ko.wikipedia.org/wiki/%EC%98%A8%EB%B3%B4%EB%94%A9',
  );
});

test('웹페이지 조회 결과를 탭별로 패널에 표시하며 스티커북을 유지한다', async ({
  page: panel,
  context,
  extensionId,
}, testInfo) => {
  const article = await context.newPage();
  await article.goto(ARTICLE_URL);
  await panel.setViewportSize({ width: 378, height: 680 });
  await panel.emulateMedia({ colorScheme: 'light' });
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(panel.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();
  await article.bringToFront();

  let requests = 0;
  context.on('request', (request) => {
    if (request.url().startsWith('https://lookup.example.test/lookup')) requests += 1;
  });
  await article.locator('#known').dblclick();
  const lookup = article.getByRole('button', { name: '선택한 단어 찾기' });
  await expect(lookup).toBeVisible();
  expect(requests).toBe(0);
  await lookup.click();
  await expect(article.locator('[data-role="extract"]')).toContainText('신입 직원');
  await expect(panel.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();

  const requestsBeforePanel = requests;
  expect(requestsBeforePanel).toBeGreaterThan(0);
  await panel
    .getByRole('button', { name: '뜻 찾기', exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  const result = panel.locator('main [data-role="extract"]');
  await expect(result).toContainText('신입 직원');
  await panel.screenshot({ path: testInfo.outputPath('latest-lookup-light.png') });
  expect(requests).toBe(requestsBeforePanel);

  await panel.reload();
  await expect(result).toContainText('신입 직원');
  expect(requests).toBe(requestsBeforePanel);

  const other = await context.newPage();
  await other.goto(ARTICLE_URL);
  await other.bringToFront();
  await expect(panel.getByText('단어를 찾아보면 여기에 뜻이 표시돼요.')).toBeVisible();
  await expect(result).toHaveCount(0);
  const emptyMoji = panel.locator('main .empty img');
  await expect
    .poll(() => emptyMoji.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await panel.screenshot({ path: testInfo.outputPath('latest-lookup-empty-light.png') });
  await panel.setViewportSize({ width: 300, height: 680 });
  await panel.emulateMedia({ colorScheme: 'dark' });
  await panel.screenshot({ path: testInfo.outputPath('latest-lookup-empty-dark.png') });

  await article.bringToFront();
  await expect(result).toContainText('신입 직원');
  expect(requests).toBe(requestsBeforePanel);

  await article.locator('#naver-known').dblclick();
  await lookup.click();
  await expect(panel.locator('main [data-role="title"]')).toHaveText('인공지능');
  expect(requests).toBe(requestsBeforePanel + 1);
});

test('다른 창의 탭 전환은 현재 창의 조회 결과를 바꾸지 않는다', async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const tabId = await serviceWorker.evaluate(
    async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id,
  );
  expect(tabId).toBeDefined();
  await serviceWorker.evaluate(
    async ({ tabId }) => chrome.storage.session.set({ [`context-selection:${tabId}`]: '온보딩' }),
    { tabId },
  );
  await expect(page.locator('main [data-role="extract"]')).toContainText('신입 직원');

  const otherWindowId = await serviceWorker.evaluate(
    async () => (await chrome.windows.create({ url: 'https://example.test/article' }))?.id,
  );
  try {
    await expect(page.locator('main [data-role="extract"]')).toContainText('신입 직원');
  } finally {
    if (otherWindowId !== undefined) {
      await serviceWorker.evaluate((windowId) => chrome.windows.remove(windowId), otherWindowId);
    }
  }
});
