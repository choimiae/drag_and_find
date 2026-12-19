import { ARTICLE_URL, expect, test } from './fixtures';

declare const chrome: typeof import('wxt/browser').browser;

test('스티커북 열람과 단어 줍기 결과를 활동 정보만으로 전송한다', async ({
  page,
  context,
  extensionId,
}) => {
  const events: unknown[] = [];
  await context.route('https://lookup.example.test/telemetry', async (route) => {
    events.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await context.route('https://example.test/stickerbook-stats', (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<p>경제</p>' }),
  );
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(panel.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();
  await expect.poll(() => events.length).toBe(1);
  await page.goto('https://example.test/stickerbook-stats');
  const word = page.getByText('경제', { exact: true });
  const pickup = page.getByRole('button', { name: '단어 줍기', exact: true });
  await word.dblclick();
  await pickup.click();
  await expect.poll(() => events.length).toBe(2);
  await word.dblclick();
  await pickup.click();
  await expect.poll(() => events.length).toBe(3);
  const base = {
    clientId: expect.stringMatching(/^\d+\.\d+$/),
    version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
  };
  expect(events).toEqual([
    { ...base, event: 'stickerbook_opened' },
    { ...base, event: 'stickerbook_pickup_successful', themeId: 'first', completed: false },
    { ...base, event: 'stickerbook_pickup_unsuccessful' },
  ]);
});

test('첫 단어 줍기 안내를 닫으면 다른 페이지에서 다시 표시하지 않는다', async ({
  page,
  serviceWorker,
}, testInfo) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(ARTICLE_URL);
  const hint = page.getByText('단어를 주워 모지 스티커를 모아보세요!', { exact: true });
  await expect(hint).toHaveCount(0);
  await page.locator('#known').dblclick();
  await expect(hint).toBeVisible();
  const hintMoji = page.locator('.collection-hint img');
  await expect
    .poll(() => hintMoji.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('moji-first-pickup-light.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.screenshot({ path: testInfo.outputPath('moji-first-pickup-dark.png') });
  const pickup = page.getByRole('button', { name: '단어 줍기', exact: true });
  await page.getByRole('button', { name: '단어 줍기 안내 닫기' }).press('Enter');
  await expect(hint).toHaveCount(0);
  await expect(pickup).toBeFocused();
  await expect(pickup).toBeEnabled();
  expect(
    await serviceWorker.evaluate(async () => chrome.storage.local.get('moji-pickup-hint-seen')),
  ).toEqual({ 'moji-pickup-hint-seen': true });

  await page.reload();
  await page.locator('#known').dblclick();
  await expect(pickup).toBeVisible();
  await expect(hint).toHaveCount(0);
});

test('단어를 주우면 패널 없이 테마별 스티커를 지급하고 기록을 되살린다', async ({
  page,
  context,
  extensionId,
  serviceWorker,
}, testInfo) => {
  test.slow();
  await context.route('https://example.test/game/market', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        '<h1>동네 소식</h1>' +
        ['경제', '경제가', '경험', '시간', '가능성', '기념사진', '기준', '바다', '나무', '작업']
          .map((word) => '<p><span>' + word + '</span></p>')
          .join(''),
    }),
  );
  await page.goto('https://example.test/game/market');
  const select = (word: string) => page.getByText(word, { exact: true }).dblclick();
  const pickup = page.getByRole('button', { name: '단어 줍기', exact: true });
  const notice = page.locator('.moji-discovery-notice');
  await select('경제');
  await expect(page.getByRole('button', { name: '선택한 단어 찾기' })).toBeVisible();
  await expect(pickup).toBeVisible();
  const base = 'chrome-extension://' + extensionId;
  const options = await context.newPage();
  await options.goto(base + '/options.html');
  const collectionSwitch = options.getByRole('switch', { name: '모지 스티커북과 단어 수집' });
  await expect(collectionSwitch).toBeChecked();
  await expect(options.getByRole('button', { name: '스티커북 열기' })).toBeEnabled();
  await collectionSwitch.uncheck();
  await expect(options.getByRole('button', { name: '스티커북 열기' })).toBeDisabled();
  await options.reload();
  await expect(collectionSwitch).not.toBeChecked();
  await page.bringToFront();
  await page.getByRole('heading', { name: '동네 소식' }).click();
  await select('경제');
  await expect(page.getByRole('button', { name: '선택한 단어 찾기' })).toBeVisible();
  await expect(pickup).toHaveCount(0);
  await options.bringToFront();
  await collectionSwitch.check();
  await expect(options.getByRole('button', { name: '스티커북 열기' })).toBeEnabled();
  await page.bringToFront();

  async function collect(word: string) {
    await page.getByRole('heading', { name: '동네 소식' }).click();
    await select(word);
    await pickup.click();
  }

  await select('바다');
  await expect(page.getByRole('button', { name: '선택한 단어 찾기' })).toBeVisible();
  await expect(pickup).toBeVisible();
  await expect(notice).toHaveCount(0);
  await pickup.click();
  await expect(notice).toContainText('스티커북에 이 초성의 테마가 없어요.');
  const openBook = notice.getByRole('button', { name: '스티커북 보기', exact: true });
  await expect(openBook).toBeVisible();
  await collect('경제가');
  await expect(notice).toContainText('‘경제’처럼 단어만 골라 주세요.');
  await expect(openBook).toBeVisible();
  await expect(notice.locator('img')).toHaveCount(0);
  await collect('경제');
  await expect(notice).toContainText('탐험 모지 1/4');
  await expect(notice.locator('img')).toHaveJSProperty('complete', true);
  expect(
    await notice.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  const tab = await serviceWorker.evaluate(
    async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0],
  );
  if (!tab) throw new Error('수집 페이지를 찾을 수 없습니다.');
  expect(
    await serviceWorker.evaluate(
      (id) => chrome.storage.session.get('panel-intent:' + id),
      tab.windowId,
    ),
  ).toEqual({});
  await page.getByRole('heading', { name: '동네 소식' }).click();
  await expect(notice).toHaveCount(0);

  await collect('시간');
  await expect(notice).toContainText('취미 모지 1/4');
  await collect('나무');
  await expect(notice).toContainText('휴식 모지 1/4');
  await collect('작업');
  await expect(notice).toContainText('일하는 모지 1/4');
  await collect('가능성');
  await expect(notice).toContainText('ㄱ으로 시작하는 2글자 단어를 주워요.');
  await expect(openBook).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('moji-pickup-condition-light.png') });
  await collect('경제');
  await expect(notice).toContainText('이미 발견한 단어');
  await expect(openBook).toBeVisible();
  await collect('경험');
  await expect(notice).toContainText('탐험 모지 2/4');
  await collect('가능성');
  await expect(notice).toContainText('탐험 모지 3/4');
  await collect('기념사진');
  await expect(notice).toContainText('탐험 모지 4/4');
  await notice.getByRole('button', { name: '스티커북에서 보기' }).click();
  const panel = await context.newPage();
  await panel.goto(base + '/sidepanel.html');
  await expect(panel.getByRole('heading', { name: '탐험 모지', exact: true })).toBeVisible();
  const stats = panel.getByRole('progressbar', { name: '탐험 모지 수집 진행도' });
  await expect(stats).toHaveAttribute('value', '4');
  await expect(panel.getByText('탐험 모지를 모두 모았어요!')).toBeVisible();
  await expect(panel.locator('[aria-current="step"]')).toHaveCount(0);
  await panel.reload();
  await expect(stats).toHaveAttribute('value', '4');
  await expect(panel.locator('.moji-detail-progress-row')).toHaveText('수집 현황 4 / 4');
  await expect(panel.getByRole('button', { name: /발견한 단어.*개/ })).toHaveCount(0);
  for (const [name, word] of [
    ['발견 모지', '경제'],
    ['탐험가 모지', '경험'],
    ['책벌레 모지', '가능성'],
    ['지식 모지', '기념사진'],
  ] as const) {
    await panel.getByRole('button', { name: `${name} 뒷면 보기` }).click();
    await expect(panel.getByRole('group', { name: `${name} 뒷면` })).toContainText(word);
  }
  await panel.getByRole('group', { name: '책벌레 모지 뒷면' }).getByText('뜻 보기').click();
  await expect(panel.getByRole('dialog', { name: '가능성' })).toContainText(
    /가능한|가능함|이루어질|될 수 있/,
  );

  await page.bringToFront();
  await collect('기준');
  await expect(notice).toContainText('모두 발견했어요');
  await expect(openBook).toBeVisible();
  await openBook.click();
  await panel.reload();
  await expect(panel.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();
  await options.bringToFront();
  options.once('dialog', (dialog) => void dialog.accept());
  await options.getByRole('button', { name: '수집 기록 초기화' }).click();
  await expect(options.getByRole('status')).toContainText('초기화했어요');
  await panel.reload();
  await panel.getByRole('button', { name: /탐험 모지/ }).click();
  await expect(stats).toHaveAttribute('value', '0');

  await page.bringToFront();
  await collect('바다');
  await openBook.click();
  await panel.reload();
  await expect(panel.getByRole('heading', { name: '모지 스티커북' })).toBeVisible();
});

test('마지막 명시적 동작의 스티커북 또는 뜻 찾기를 복원한다', async ({
  page,
  serviceWorker,
  extensionId,
}) => {
  const tab = await serviceWorker.evaluate(
    async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0],
  );
  expect(tab?.id).toBeDefined();
  await serviceWorker.evaluate(async ({ id, windowId }) => {
    await chrome.storage.local.set({ settings: { gameEnabled: true } });
    await chrome.storage.session.set({
      ['context-selection:' + id]: '온보딩',
      ['panel-intent:' + windowId]: { kind: 'game', requestId: 'game', art: 1 },
    });
  }, tab!);
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  await expect(page.getByRole('heading', { name: '탐험 모지', exact: true })).toBeVisible();
  await expect(page.locator('[data-role="extract"]')).toHaveCount(0);
  await page.goto('about:blank');
  await serviceWorker.evaluate(async ({ id, windowId }) => {
    await chrome.storage.session.set({
      ['panel-intent:' + windowId]: { kind: 'lookup', requestId: 'lookup', tabId: id },
    });
  }, tab!);
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  await expect(page.locator('[data-role="extract"]')).toContainText('신입 직원');
});
