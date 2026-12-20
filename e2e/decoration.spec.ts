import { ARTICLE_URL, expect, test } from './fixtures';
import type { DecorationState } from '../lib/decoration/state';

declare const chrome: typeof import('wxt/browser').browser;

test('획득한 모지를 배치하고 자동 편집과 전역 표시 및 사이트별 삭제를 관리한다', async ({
  page,
  serviceWorker,
  context,
  extensionId,
}, testInfo) => {
  const placedEvents: unknown[] = [];
  await context.route('https://lookup.example.test/telemetry', async (route) => {
    const event = route.request().postDataJSON();
    if (event.event === 'decoration_placed') placedEvents.push(event);
    await route.fulfill({ status: 204 });
  });
  await serviceWorker.evaluate(async () =>
    chrome.storage.local.set({
      'moji-collection': [
        { word: '경제', themeId: 'first', collectedAt: Date.UTC(2026, 11, 18), art: 1 },
        { word: '가방', themeId: 'first', collectedAt: Date.UTC(2026, 11, 18), art: 3 },
        { word: '계산기', themeId: 'first', collectedAt: Date.UTC(2026, 11, 18), art: 2 },
      ],
      'moji-web-decoration': {
        schemaVersion: 1,
        visible: true,
        locked: true,
        sites: {
          'https://github.com': [
            { id: 'github-placement', art: 3, x: 0.5, y: 0.7, size: 96, rotation: 0 },
          ],
          'https://velog.io': [
            { id: 'velog-placement', art: 2, x: 0.5, y: 0.7, size: 96, rotation: 0 },
          ],
        },
      },
    }),
  );
  await page.goto(ARTICLE_URL);
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 378, height: 680 });
  await panel.emulateMedia({ reducedMotion: 'no-preference' });
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await panel.getByRole('button', { name: /탐험 모지/ }).click();
  await page.bringToFront();
  const front = panel.getByRole('button', { name: '발견 모지 뒷면 보기' });
  await expect(front).toHaveAttribute('draggable', 'true');
  const attach = panel.getByRole('button', { name: '발견 모지 웹꾸하기' });
  const hintIcon = panel.locator('.moji-drag-hint .moji-attach-legend svg');
  await expect(hintIcon).toBeVisible();
  expect(
    await hintIcon
      .locator('path')
      .evaluateAll((paths) => paths.map((path) => path.getAttribute('d'))),
  ).toEqual(
    await attach
      .locator('svg path')
      .evaluateAll((paths) => paths.map((path) => path.getAttribute('d'))),
  );
  await expect(panel.locator('.moji-empty-slot .moji-attach-button')).toHaveCount(0);
  for (const width of [378, 300]) {
    await panel.setViewportSize({ width, height: 680 });
    await panel.emulateMedia({ colorScheme: width === 300 ? 'dark' : 'light' });
    const centers = await panel.locator('.moji-attach-instruction').evaluate((node) => {
      const center = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return rect.top + rect.height / 2;
      };
      return [
        center(node.querySelector('.moji-attach-legend')!),
        center(node.querySelector('svg')!),
        center(node.lastElementChild!),
      ];
    });
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(0.5);
    const card = panel.locator('.moji-sticker[data-art="1"]');
    const geometry = await card.evaluate((element) => {
      const stage = element.querySelector<HTMLElement>('.moji-flip-stage')!;
      const root = element.getRootNode() as ShadowRoot;
      const cards = [...root.querySelectorAll<HTMLElement>('.moji-stickers > li')];
      const read = () => ({
        height: stage.getBoundingClientRect().height,
        grid: cards.map((card) => {
          const box = card.getBoundingClientRect();
          return [box.y, box.height];
        }),
      });
      const before = read();
      element.querySelector<HTMLButtonElement>('.moji-front')!.click();
      // Extension test panel is a background tab. Advance the real CSS transition
      // explicitly instead of waiting for a throttled requestAnimationFrame.
      void getComputedStyle(stage).transform;
      const flip = stage
        .getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSTransition && animation.transitionProperty === 'transform',
        );
      if (!flip) throw new Error('카드 뒤집기 전환이 시작되지 않았습니다.');
      flip.pause();
      const frames = [];
      for (let time = 0; time <= 300; time += 15) {
        flip.currentTime = time;
        frames.push(read());
      }
      flip.finish();
      return { before, frames };
    });
    for (const frame of geometry.frames) {
      expect(Math.abs(frame.height - geometry.before.height)).toBeLessThan(0.5);
      expect(frame.grid).toEqual(geometry.before.grid);
    }
    await expect(attach).toBeHidden();
    await expect(
      panel.getByRole('group', { name: '발견 모지 뒷면' }).getByRole('button', { name: '뜻 보기' }),
    ).toBeVisible();
    await panel.screenshot({
      path: testInfo.outputPath(`web-decoration-icon-back-${width}.png`),
      animations: 'disabled',
      fullPage: true,
    });
    await panel
      .getByRole('group', { name: '발견 모지 뒷면' })
      .evaluate((node: HTMLElement) => node.click());
    await expect(attach).toBeVisible();
    await panel.screenshot({
      path: testInfo.outputPath(`web-decoration-icon-front-${width}.png`),
      animations: 'disabled',
      fullPage: true,
    });
  }
  await panel.setViewportSize({ width: 378, height: 680 });
  await panel.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const payload = await front.evaluate((node: HTMLElement) => {
    const transfer = new DataTransfer();
    node.dispatchEvent(
      new DragEvent('dragstart', {
        dataTransfer: transfer,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    return transfer.getData('text/plain');
  });
  expect(payload).toMatch(/^dnf-moji:/);
  const cdp = await context.newCDPSession(page);
  const dragData = { items: [{ mimeType: 'text/plain', data: payload }], dragOperationsMask: 1 };
  await page.evaluate(() =>
    window.addEventListener('dragover', (event) => {
      document.body.dataset.dragAccepted = String(event.defaultPrevented);
    }),
  );
  await cdp.send('Input.dispatchDragEvent', { type: 'dragEnter', x: 280, y: 400, data: dragData });
  await expect
    .poll(async () => {
      await cdp.send('Input.dispatchDragEvent', {
        type: 'dragOver',
        x: 280,
        y: 400,
        data: dragData,
      });
      return page.locator('body').getAttribute('data-drag-accepted');
    })
    .toBe('true');
  await cdp.send('Input.dispatchDragEvent', { type: 'drop', x: 280, y: 400, data: dragData });
  await cdp.detach();
  await front.evaluate((node: HTMLElement) =>
    node.dispatchEvent(new DragEvent('dragend', { bubbles: true, composed: true })),
  );
  const placements = page.locator('drag-and-find-decoration .placement');
  await expect(placements).toHaveCount(1);
  await expect(placements.first()).toHaveAttribute('data-selected', '');
  await expect(placements.first()).toHaveCSS('pointer-events', 'auto');
  await page.getByRole('button', { name: '편집 완료' }).click();
  await expect(placements.first()).toHaveCSS('pointer-events', 'none');
  await expect(attach).toBeEnabled();
  await attach.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(2);
  await expect.poll(() => placedEvents.length).toBe(2);
  expect(placedEvents).toEqual(
    Array.from({ length: 2 }, () => ({
      clientId: expect.stringMatching(/^\d+\.\d+$/),
      version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
      event: 'decoration_placed',
      themeId: 'first',
    })),
  );
  await expect(panel.locator('.moji-sticker[data-art="1"]')).toHaveAttribute('data-face', 'front');
  await expect(placements.last()).toHaveAttribute('data-selected', '');
  for (const name of ['스티커 회전', '스티커 삭제', '편집 완료']) {
    const button = page.getByRole('button', { name });
    await expect(button).toBeVisible();
    const bounds = await button.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const icon = node.querySelector('svg')!.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        dx: icon.x + icon.width / 2 - box.x - box.width / 2,
        dy: icon.y + icon.height / 2 - box.y - box.height / 2,
      };
    });
    expect(bounds).toEqual({ width: 27, height: 27, dx: 0, dy: 0 });
  }
  await page.screenshot({ path: testInfo.outputPath('web-decoration-auto-edit.png') });
  await page.getByRole('button', { name: '편집 완료' }).click();
  await expect(placements.first()).toHaveCSS('pointer-events', 'none');
  const initialBox = (await placements.first().boundingBox())!;
  await page.evaluate(({ x, y, width, height }) => {
    const button = document.createElement('button');
    button.textContent = '스티커 아래 버튼';
    Object.assign(button.style, {
      position: 'fixed',
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    button.onclick = () => {
      document.body.dataset.clicked = 'yes';
    };
    document.body.append(button);
  }, initialBox);
  await page.mouse.click(initialBox.x + initialBox.width / 2, initialBox.y + initialBox.height / 2);
  await expect(page.locator('body')).toHaveAttribute('data-clicked', 'yes');
  await page.reload();
  await expect(placements).toHaveCount(2);
  await panel
    .getByRole('button', { name: '웹꾸', exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(panel.getByText('example.test', { exact: true })).toBeVisible();
  const helpButton = panel.getByRole('button', { name: '웹꾸 사용법' });
  const guide = panel.getByRole('list', { name: '웹꾸 사용법' });
  await expect(helpButton).toHaveAttribute('aria-expanded', 'false');
  await expect(guide).toBeHidden();
  await helpButton.evaluate((button: HTMLButtonElement) => button.click());
  await expect(helpButton).toHaveAttribute('aria-expanded', 'true');
  await expect(guide.getByRole('listitem')).toHaveCount(3);
  await expect(guide.getByRole('img', { name: '웹꾸하기' })).toBeVisible();
  await expect(guide.getByRole('img', { name: '회전' })).toBeVisible();
  await expect(guide.getByRole('img', { name: '완료' })).toBeVisible();
  await expect(guide.getByRole('img', { name: '삭제' })).toBeVisible();
  await panel.screenshot({
    path: testInfo.outputPath('web-decoration-guide-light.png'),
    fullPage: true,
  });
  await panel.setViewportSize({ width: 300, height: 680 });
  await panel.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => panel.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await panel.screenshot({
    path: testInfo.outputPath('web-decoration-guide-dark.png'),
    fullPage: true,
  });
  await helpButton.press('Escape');
  await expect(helpButton).toHaveAttribute('aria-expanded', 'false');
  await expect(guide).toBeHidden();
  await panel.setViewportSize({ width: 378, height: 680 });
  await panel.emulateMedia({ colorScheme: 'light' });
  await page.bringToFront();
  await panel.screenshot({ path: testInfo.outputPath('web-decoration-light.png') });
  const visible = panel.getByRole('switch', { name: '스티커 표시' });
  await visible.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(0);
  await visible.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(2);
  const lock = panel.getByRole('switch', { name: '스티커 편집' });
  await expect(lock).toHaveAttribute('aria-checked', 'false');
  await lock.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements.first()).toHaveCSS('pointer-events', 'auto');
  await visible.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(0);
  await visible.evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(2);
  await placements.first().click();
  await expect(page.getByRole('button', { name: '스티커 삭제' })).toBeVisible();
  await page
    .getByRole('button', { name: '스티커 삭제' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(2);
  const beforeMove = (await placements.first().boundingBox())!;
  const placementId = await placements.first().getAttribute('data-id');
  const savedGeometry = () =>
    serviceWorker.evaluate(async (id) => {
      const { 'moji-web-decoration': state } =
        await chrome.storage.local.get('moji-web-decoration');
      return (state as DecorationState).sites['https://example.test']!.find(
        (placement) => placement.id === id,
      )!;
    }, placementId);
  const beforeGeometry = await savedGeometry();
  const movedNode = await placements.first().elementHandle();
  await page.mouse.move(beforeMove.x + beforeMove.width / 2, beforeMove.y + beforeMove.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    beforeMove.x + beforeMove.width / 2 + 60,
    beforeMove.y + beforeMove.height / 2 + 20,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await placements.first().boundingBox())?.x)
    .toBeGreaterThan(beforeMove.x + 40);
  await expect.poll(async () => (await savedGeometry()).x).not.toBe(beforeGeometry.x);
  await expect.poll(() => movedNode.evaluate((node) => node.isConnected)).toBe(false);
  const handle = page.locator('drag-and-find-decoration .placement[data-selected] .br');
  const resizedNode = await placements.first().elementHandle();
  const resizeBox = (await handle.boundingBox())!;
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    resizeBox.x + resizeBox.width / 2 + 25,
    resizeBox.y + resizeBox.height / 2 + 25,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await placements.first().boundingBox())?.width)
    .toBeGreaterThan(beforeMove.width + 10);
  await expect.poll(async () => (await savedGeometry()).size).toBeGreaterThan(beforeGeometry.size);
  await expect.poll(() => resizedNode.evaluate((node) => node.isConnected)).toBe(false);
  const rotateBox = (await page.getByRole('button', { name: '스티커 회전' }).boundingBox())!;
  const rotatedNode = await placements.first().elementHandle();
  await page.mouse.move(rotateBox.x + rotateBox.width / 2, rotateBox.y + rotateBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rotateBox.x + 55, rotateBox.y + 45, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(() => placements.first().evaluate((node: HTMLElement) => node.style.transform))
    .not.toContain('rotate(0deg)');
  await expect.poll(async () => (await savedGeometry()).rotation).not.toBe(0);
  await expect.poll(() => rotatedNode.evaluate((node) => node.isConnected)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('web-decoration-edit.png') });
  await page.getByRole('button', { name: '스티커 삭제' }).click();
  await expect(placements).toHaveCount(1);
  await page.getByRole('button', { name: '실행 취소' }).click();
  await expect(placements).toHaveCount(2);
  await panel.setViewportSize({ width: 300, height: 680 });
  await panel.emulateMedia({ colorScheme: 'dark' });
  await panel
    .getByRole('button', { name: '스티커 모두 삭제' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(panel.getByRole('dialog')).toBeVisible();
  await panel.screenshot({ path: testInfo.outputPath('web-decoration-delete-dark.png') });
  await panel
    .getByRole('button', { name: '모두 삭제', exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(placements).toHaveCount(0);
  await expect(panel.getByText('example.test', { exact: true })).toHaveCount(0);
  await expect(panel.getByText('github.com', { exact: true })).toBeVisible();
  await expect(panel.getByText('velog.io', { exact: true })).toBeVisible();
  const stored = await serviceWorker.evaluate(async () =>
    chrome.storage.local.get('moji-collection'),
  );
  expect(stored['moji-collection']).toHaveLength(3);
  expect(placedEvents).toHaveLength(2);
});
