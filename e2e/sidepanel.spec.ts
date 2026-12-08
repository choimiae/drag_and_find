import { expect, test } from './fixtures';

declare const chrome: typeof import('wxt/browser').browser;

test('수집한 모지는 테마에 맞게 움직이고 모션 감소에서는 멈춘다', async ({
  page,
  extensionId,
  serviceWorker,
}, testInfo) => {
  await page.setViewportSize({ width: 378, height: 630 });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await page.getByRole('switch', { name: '초성 미션과 단어 수집' }).check();
  await serviceWorker.evaluate(async () => {
    const entries = [
      ['first', ['경제', '기자', '과정']],
      ['second', ['사과', '시간', '성공']],
      ['third', ['애국가', '야구공', '양고기']],
    ] as const;
    await chrome.storage.local.set({
      'game-state': {
        schemaVersion: 1,
        revision: 11,
        missionId: 'third',
        slots: [null, null, null],
        words: entries.flatMap(([missionId, words]) =>
          words.map((word) => ({ word, missionId, collectedAt: 1, method: 'composition' })),
        ),
      },
    });
  });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.getByRole('button', { name: '스티커북', exact: true }).click();
  const motions = new Set<string>();
  for (const theme of ['탐험 모지', '취미 모지', '특별한 모지']) {
    await page.getByRole('button', { name: new RegExp(theme) }).click();
    const grid = page.getByRole('list', { name: '스티커 목록' });
    const collected = grid.getByRole('button');
    await expect(collected.first()).toBeVisible();
    await expect(grid.getByRole('img', { name: '미수집 스티커' }).first()).toBeVisible();
    for (const sticker of await collected.all()) {
      await sticker.hover();
      const motion = await sticker
        .locator('img')
        .evaluate((image) => getComputedStyle(image).animationName);
      expect(motion).not.toBe('none');
      motions.add(motion);
    }
    await page.getByRole('button', { name: '전체 테마' }).click();
  }
  expect(motions.size).toBe(3);
  await page.getByRole('button', { name: /탐험 모지/ }).click();
  const sticker = page.getByRole('button', { name: '발견 모지' });
  await sticker.press('Enter');
  await expect(sticker.locator('img')).toHaveCSS('animation-name', 'moji-magnify');
  await sticker.locator('img').evaluate((image) => {
    const animation = image.getAnimations()[0];
    if (!animation) throw new Error('발견 모지 애니메이션이 시작되지 않았습니다.');
    animation.pause();
    animation.currentTime = 300;
  });
  await page.screenshot({ path: testInfo.outputPath('moji-motion.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sticker.press('Enter');
  await expect(sticker.locator('img')).toHaveCSS('animation-name', 'none');
});

test('모지 테마와 상세 화면을 오가고 기존 미션으로 돌아간다', async ({
  page,
  extensionId,
  serviceWorker,
}, testInfo) => {
  await page.setViewportSize({ width: 378, height: 630 });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await page.getByRole('switch', { name: '초성 미션과 단어 수집' }).check();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.getByRole('button', { name: '스티커북', exact: true }).click();
  await expect(page.getByRole('heading', { name: '모지 스티커북' })).toBeFocused();
  await expect(page.getByText('수집한 모지 0 / 36')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: '전체 수집 현황' })).toHaveAttribute(
    'max',
    '36',
  );
  await expect(page.locator('.moji-themes li')).toHaveCount(5);
  await expect(page.locator('.moji-themes')).toHaveCSS('grid-template-columns', /^\S+ \S+$/);
  await page
    .locator('.moji-themes img')
    .evaluateAll((images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    );
  await page.screenshot({ path: testInfo.outputPath('moji-list.png'), fullPage: true });
  const theme = page.getByRole('button', { name: /탐험 모지/ });
  await theme.press('Enter');
  await expect(page.getByRole('heading', { name: '탐험 모지' })).toBeFocused();
  await expect(page.getByRole('progressbar', { name: '탐험 모지 수집 진행도' })).toHaveAttribute(
    'value',
    '0',
  );
  await expect(page.getByRole('list', { name: '스티커 목록' }).getByRole('listitem')).toHaveCount(
    8,
  );
  await expect(page.getByRole('img', { name: '미수집 스티커' })).toHaveCount(8);
  await page.screenshot({ path: testInfo.outputPath('moji-detail.png') });
  await page.setViewportSize({ width: 300, height: 630 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await page.screenshot({ path: testInfo.outputPath('moji-detail-narrow-dark.png') });
  await page.getByRole('button', { name: '전체 테마' }).click();
  await expect(theme).toBeFocused();
  await expect(page.locator('.moji-themes')).toHaveCSS('grid-template-columns', /^\S+ \S+$/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await page.screenshot({ path: testInfo.outputPath('moji-list-narrow-dark.png'), fullPage: true });
  await page.getByRole('button', { name: '뜻 찾기', exact: true }).click();
  await page.getByRole('button', { name: '미션으로 돌아가기' }).click();
  await expect(page.getByRole('heading', { name: 'ㄱㅈ 미션' })).toBeVisible();
  await serviceWorker.evaluate(async () => {
    const tab = (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    if (tab?.id === undefined) throw new Error('현재 탭을 찾을 수 없습니다.');
    await chrome.storage.session.set({ [`context-selection:${tab.id}`]: '온보딩' });
  });
  await expect(page.locator('main [data-role="extract"]')).toContainText('신입 직원');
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
