import { chromium, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from './fixtures';

declare const chrome: typeof import('wxt/browser').browser;

async function send(page: Page, word: string) {
  await page.getByText(word, { exact: true }).dblclick();
  await page.getByRole('button', { name: '고르기', exact: true }).click();
}

test('고르기에서 직접 수집과 탭을 건넌 글자 조합을 진행한다', async ({
  page,
  context,
  extensionId,
  serviceWorker,
}) => {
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
        ['경제', '경험', '기존', '자료', '과정', '사과', '시간', '성공', '방문']
          .map((word) => '<p><span>' + word + '</span></p>')
          .join(''),
    }),
  );
  await page.goto('https://example.test/game/market');
  await page.getByText('경제', { exact: true }).dblclick();
  await expect(page.getByRole('button', { name: '선택한 단어 찾기' })).toBeVisible();
  await expect(page.getByRole('button', { name: '고르기', exact: true })).toHaveCount(0);
  await serviceWorker.evaluate(() => chrome.storage.local.set({ settings: { gameEnabled: true } }));
  const panel = await context.newPage();
  await panel.goto('chrome-extension://' + extensionId + '/sidepanel.html');

  await send(page, '방문');
  await expect(panel.getByText('미션에 맞는 글자가 없어요.')).toBeVisible();
  await send(page, '경제');
  await expect(panel.getByRole('progressbar', { name: '수집 진행도' })).toHaveAttribute(
    'value',
    '0',
  );
  await panel.getByRole('button', { name: '경제 단어 전체' }).click();
  await expect(panel.getByRole('status')).toContainText('경제 수집 완료');

  await send(page, '경험');
  await panel.getByRole('button', { name: '경 ㄱ 칸' }).click();
  const second = await context.newPage();
  await second.goto('https://example.test/game/library');
  await send(second, '기존');
  await panel.getByRole('button', { name: '기 경 → 기' }).click();
  await send(second, '자료');
  await panel.getByRole('button', { name: '자 ㅈ 칸' }).click();
  await panel.reload();
  await panel.getByRole('button', { name: '기자 수집' }).click();
  await expect(panel.getByRole('status')).toContainText('기자 수집 완료');
  await send(second, '과정');
  await panel.getByRole('button', { name: '과정 단어 전체' }).click();
  await panel.getByRole('button', { name: '다음 미션 시작' }).click();
  for (const word of ['사과', '시간', '성공']) {
    await send(second, word);
    await panel.getByRole('button', { name: word + ' 단어 전체' }).click();
  }
  await expect(panel.getByText('모든 미션을 완료했어요.')).toBeVisible();
  expect(lookups).toBe(0);
  expect(analytics).toBe(0);
  await panel.getByRole('button', { name: '기자 뜻 보기' }).click();
  await expect(panel.getByText('수집 완료', { exact: true })).toBeVisible();
  await expect(panel.getByText('네이버 백과와 위키백과에 결과가 없습니다')).toBeVisible();
  await expect(panel.getByRole('link', { name: /사전에서 뜻 보기/ })).toHaveAttribute(
    'href',
    'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=61280',
  );
  expect(lookups).toBe(1);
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
  await expect(page.getByRole('button', { name: '경제 단어 전체' })).toBeVisible();
  expect(lookups).toBe(0);
  await page.goto('about:blank');
  await serviceWorker.evaluate(async ({ id, windowId }) => {
    await chrome.storage.session.set({
      ['panel-intent:' + windowId]: { kind: 'lookup', requestId: 'lookup', tabId: id },
    });
  }, tab!);
  await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
  await expect(page.locator('[data-role="extract"]')).toContainText('신입 직원');
  await expect(page.getByRole('button', { name: '경제 단어 전체' })).toBeHidden();
  expect(lookups).toBe(1);
});
