import { chromium, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from './fixtures';

declare const chrome: typeof import('wxt/browser').browser;

async function send(page: Page, word: string) {
  await page.getByText(word, { exact: true }).dblclick();
  await page.getByRole('button', { name: '줍기', exact: true }).click();
}

async function fillSlots(panel: Page, word: string) {
  for (const letter of word) {
    await panel.getByRole('button', { name: letter, exact: true }).click();
  }
}

test('설정에서 시작해 모든 미션을 완료하고 수집한 단어의 뜻을 확인한다', async ({
  page,
  context,
  extensionId,
}, testInfo) => {
  test.slow();
  let lookups = 0;
  let analytics = 0;
  await context.route('https://lookup.example.test/lookup**', async (route) => {
    lookups++;
    await route.fulfill({ json: { status: 'not_found' } });
  });
  await context.route('https://lookup.example.test/telemetry**', async (route) => {
    analytics++;
    await route.fulfill({ status: 204 });
  });
  await context.route('https://example.test/game/*', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        '<h1>동네 소식</h1>' +
        [
          '경제',
          '경험',
          '기존',
          '자료',
          '과정',
          '사과',
          '시간',
          '성공',
          '방문',
          '갛잫',
          '애국가',
          '야구공',
          '양고기',
        ]
          .map((word) => '<p><span>' + word + '</span></p>')
          .join(''),
    }),
  );
  await page.goto('https://example.test/game/market');
  await page.getByText('경제', { exact: true }).dblclick();
  await expect(page.getByRole('button', { name: '선택한 단어 찾기' })).toBeVisible();
  await expect(page.getByRole('button', { name: '줍기', exact: true })).toHaveCount(0);
  const extensionUrl = 'chrome-extension://' + extensionId;
  const options = await context.newPage();
  await options.goto(extensionUrl + '/options.html');
  const gameToggle = options.getByRole('switch', { name: '초성 미션과 단어 수집' });
  const openPanel = options.getByRole('button', { name: '미션 패널 열기' });
  await expect(gameToggle).not.toBeChecked();
  await expect(openPanel).toBeDisabled();
  await gameToggle.check();
  await openPanel.click();
  await expect
    .poll(() =>
      options.evaluate(async () => {
        const { id } = await chrome.windows.getCurrent();
        const key = 'panel-intent:' + id;
        return (await chrome.storage.session.get(key))[key];
      }),
    )
    .toMatchObject({ kind: 'game' });

  const panel = await context.newPage();
  await panel.goto(extensionUrl + '/sidepanel.html');
  await expect(panel.getByRole('heading', { name: 'ㄱㅈ 미션' })).toBeVisible();
  await expect(panel.getByText('웹페이지에서 글을 드래그한 뒤 줍기를 눌러 보세요.')).toBeVisible();
  await expect(options.getByRole('status')).toBeEmpty();

  await send(page, '방문');
  await expect(panel.getByText('미션에 맞는 글자가 없어요.')).toBeVisible();
  await send(page, '경제');
  await expect(panel.getByRole('progressbar', { name: '수집 진행도' })).toHaveAttribute(
    'value',
    '0',
  );
  await expect(panel.locator('.game-panel > section').first()).toHaveClass(/game-selection/);
  const emptySlots = await panel.locator('.game-slots').boundingBox();
  await fillSlots(panel, '경제');
  await expect(panel.getByRole('progressbar', { name: '수집 진행도' })).toHaveAttribute(
    'value',
    '0',
  );
  const economy = panel.getByRole('button', { name: '경제 수집', exact: true });
  await expect(economy).toBeVisible();
  expect(await economy.boundingBox()).toEqual(emptySlots);
  await expect(panel.getByRole('button', { name: 'ㄱ 칸 비우기' })).toBeHidden();
  await panel.getByRole('button', { name: '조합 초기화' }).click();
  await expect(economy).toBeHidden();
  await expect(panel.getByRole('button', { name: '조합 초기화' })).toBeDisabled();
  await fillSlots(panel, '경제');
  await economy.click();
  await expect(panel.getByRole('status')).toContainText('경제 수집 완료');
  const firstWord = panel.getByRole('listitem').first();
  await expect(firstWord).toContainText('생산이나 소비');
  await firstWord.getByRole('button', { name: '경제 뜻 보기' }).click();
  await expect(firstWord.getByRole('button', { name: '경제 뜻 접기' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(firstWord.getByText('예문').first()).toBeVisible();
  await expect(panel.getByRole('heading', { name: '선택한 글' })).toBeVisible();
  await firstWord.getByRole('button', { name: '경제 뜻 접기' }).click();
  await expect(firstWord.getByText('예문')).toHaveCount(0);

  const compositionNotice = panel.locator('.game-composition + .game-notice');
  await fillSlots(panel, '경제');
  await expect(compositionNotice).toContainText('이미 모은 단어예요.');
  await expect(economy).toBeHidden();
  await panel.getByRole('button', { name: '조합 초기화' }).click();
  await send(page, '갛잫');
  await fillSlots(panel, '갛잫');
  await expect(compositionNotice).toContainText('이번 미션의 사전 목록에 없는 단어예요.');
  await panel.getByRole('button', { name: '조합 초기화' }).click();
  await expect(compositionNotice).toBeHidden();

  await send(page, '경험');
  await fillSlots(panel, '경');
  const second = await context.newPage();
  await second.goto('https://example.test/game/library');
  await send(second, '기존');
  await fillSlots(panel, '기');
  await send(second, '자료');
  await fillSlots(panel, '자');
  await panel.reload();
  await panel.getByRole('button', { name: '기자 수집' }).click();
  await expect(panel.getByRole('status')).toContainText('기자 수집 완료');
  await send(second, '과정');
  await fillSlots(panel, '과정');
  await panel.getByRole('button', { name: '과정 수집', exact: true }).click();
  const next = panel.getByRole('button', { name: '다음 미션 시작' });
  const completion = panel.locator('.game-completion');
  await expect(completion).toContainText('ㄱㅈ 미션을 완료했어요.');
  await expect(completion).toContainText('발견 모지');
  await expect(panel.locator('.game-composition')).toBeHidden();
  await expect(next).toBeFocused();
  const completionTitle = await completion.getByRole('heading').boundingBox();
  const nextButton = await next.boundingBox();
  expect(nextButton!.y - (completionTitle!.y + completionTitle!.height)).toBeGreaterThanOrEqual(8);
  await panel.setViewportSize({ width: 378, height: 720 });
  await panel.locator('.game-reward img').evaluate((img: HTMLImageElement) => img.decode());
  await panel.screenshot({ path: testInfo.outputPath('moji-reward.png'), fullPage: true });
  await panel.getByRole('button', { name: '스티커북에서 보기' }).click();
  await expect(panel.getByRole('heading', { name: '탐험 모지' })).toBeVisible();
  await expect(panel.getByRole('button', { name: '발견 모지', exact: true })).toBeVisible();
  await expect(panel.getByRole('progressbar', { name: '탐험 모지 수집 진행도' })).toHaveAttribute(
    'value',
    '1',
  );
  await panel
    .getByRole('button', { name: '발견 모지', exact: true })
    .locator('img')
    .evaluate((img: HTMLImageElement) => img.decode());
  await panel.screenshot({ path: testInfo.outputPath('moji-reward-detail.png'), fullPage: true });
  await panel.getByRole('button', { name: '미션으로 돌아가기' }).click();
  await next.click();
  for (const word of ['사과', '시간', '성공']) {
    await send(second, word);
    await fillSlots(panel, word);
    await panel.getByRole('button', { name: word + ' 수집', exact: true }).click();
  }
  await expect(panel.getByText('ㅅㄱ 미션을 완료했어요.')).toBeVisible();
  await expect(panel.getByText('그림 모지를 얻었어요!')).toBeVisible();
  await next.click();
  await expect(panel.getByRole('heading', { name: 'ㅇㄱㄱ 미션' })).toBeVisible();
  await send(second, '애국가');
  const last = panel.getByRole('button', { name: '마지막 ㄱ 칸', exact: true });
  const targets = panel.locator('.game-slot-target');
  await fillSlots(panel, '가');
  await expect(targets).toHaveCount(2);
  await expect(panel.locator('.game-slot[data-filled]')).toHaveCount(0);
  await panel.keyboard.press('Escape');
  await expect(targets).toHaveCount(0);
  await fillSlots(panel, '가');
  await last.click();
  await expect(panel.locator('[data-slot-index="2"] strong')).toHaveText('가');
  await fillSlots(panel, '애');
  await expect(targets).toHaveCount(0);
  await expect(panel.locator('[data-slot-index="0"] strong')).toHaveText('애');
  await fillSlots(panel, '국');
  await panel.getByRole('button', { name: '2번째 ㄱ 칸', exact: true }).click();
  await panel.getByRole('button', { name: '애국가 수집', exact: true }).click();
  await expect(panel.getByRole('listitem').first()).toContainText('애국가');
  for (const word of ['야구공', '양고기']) {
    await send(second, word);
    for (const [index, syllable] of [...word].entries()) {
      await fillSlots(panel, syllable);
      if (index > 0) {
        await panel.locator('.game-slot-target[data-slot-index="' + index + '"]').click();
      }
    }
    await panel.getByRole('button', { name: word + ' 수집', exact: true }).click();
  }
  await expect(panel.getByText('모든 미션을 완료했어요.')).toBeVisible();
  await expect(next).toBeHidden();
  await expect(panel.locator('.game-composition')).toBeHidden();
  await panel.reload();
  await expect(panel.getByText('모든 미션을 완료했어요.')).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(9);
  expect(lookups).toBe(0);
  expect(analytics).toBe(0);
  await panel.getByRole('button', { name: '기자 뜻 보기' }).click();
  await expect(panel.getByRole('button', { name: '기자 뜻 접기' })).toBeVisible();
  await expect(panel.getByRole('link', { name: /사전에서 뜻 보기/ })).toHaveAttribute(
    'href',
    'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=61280',
  );
  await panel.getByRole('button', { name: '스티커북에서 보기' }).click();
  await expect(panel.getByRole('button', { name: '반짝 모지', exact: true })).toBeVisible();
  await panel.getByRole('button', { name: '전체 테마' }).click();
  await expect(panel.getByText('수집한 모지 3 / 36')).toBeVisible();
  const confirmReset = options.waitForEvent('dialog').then((dialog) => dialog.accept());
  await options.getByRole('button', { name: '수집 기록 초기화' }).click();
  await confirmReset;
  await expect(panel.getByText('수집한 모지 0 / 36')).toBeVisible();
  expect(lookups).toBe(0);
});

test('같은 Chromium 프로필을 다시 열면 조합 칸과 수집 기록을 복원한다', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'drag-and-find-game-'));
  const extensionPath = resolve('.output/chrome-mv3-e2e');
  const launch = () =>
    chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
  let running: Awaited<ReturnType<typeof launch>> | undefined;
  try {
    running = await launch();
    const worker = running.serviceWorkers()[0] ?? (await running.waitForEvent('serviceworker'));
    const panelUrl = 'chrome-extension://' + new URL(worker.url()).host + '/sidepanel.html';
    await worker.evaluate(() => chrome.storage.local.set({ settings: { gameEnabled: true } }));
    const panel = await running.newPage();
    await panel.goto(panelUrl);
    await panel.evaluate(async () => {
      await chrome.runtime.sendMessage({
        type: 'game:collect-selection',
        text: '경제',
        missionId: 'first',
        revision: 0,
      });
      await chrome.runtime.sendMessage({
        type: 'game:place-syllable',
        text: '기존',
        syllable: '기',
        missionId: 'first',
        revision: 1,
      });
    });
    await expect(panel.getByRole('button', { name: 'ㄱ 칸 비우기' })).toBeVisible();
    await running.close();
    running = await launch();
    const restored = await running.newPage();
    await restored.goto(panelUrl);
    await expect(restored.getByRole('button', { name: 'ㄱ 칸 비우기' })).toBeVisible();
    await expect(restored.getByRole('button', { name: '경제 뜻 보기' })).toBeVisible();
    await expect(restored.getByRole('progressbar', { name: '수집 진행도' })).toHaveAttribute(
      'value',
      '1',
    );
  } finally {
    await running?.close();
    await rm(profile, { recursive: true, force: true });
  }
});

test('패널을 다시 열 때 마지막 명시적 동작의 화면만 표시한다', async ({
  page,
  context,
  serviceWorker,
  extensionId,
}) => {
  let lookups = 0;
  await context.route('https://lookup.example.test/lookup**', async (route) => {
    lookups += 1;
    await route.fallback();
  });
  const tab = await serviceWorker.evaluate(
    async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0],
  );
  expect(tab?.id).toBeDefined();
  await serviceWorker.evaluate(async ({ id, windowId }) => {
    await chrome.storage.local.set({ settings: { gameEnabled: true } });
    await chrome.storage.session.set({
      ['context-selection:' + id]: '온보딩',
      ['game-panel-selection:' + windowId]: { text: '경제', requestId: 'game' },
      ['panel-intent:' + windowId]: { kind: 'game', requestId: 'game' },
    });
  }, tab!);
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  await expect(page.getByRole('button', { name: '경', exact: true })).toBeVisible();
  expect(lookups).toBe(0);
  await page.goto('about:blank');
  await serviceWorker.evaluate(async ({ id, windowId }) => {
    await chrome.storage.session.set({
      ['panel-intent:' + windowId]: { kind: 'lookup', requestId: 'lookup', tabId: id },
    });
  }, tab!);
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  await expect(page.locator('[data-role="extract"]')).toContainText('신입 직원');
  await expect(page.getByRole('button', { name: '경', exact: true })).toBeHidden();
  expect(lookups).toBe(1);
});
