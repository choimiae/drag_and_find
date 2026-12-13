import { describe, it, expect, vi, beforeEach } from 'vitest';
import { initOptionsPage, type OptionsPageDeps } from '../../lib/options-page';
import { loadSettings, saveSettings } from '../../lib/settings';
import { memoryArea } from './memory-area';

const MARKUP = `
  <fieldset id="theme">
    <input type="radio" name="theme" value="auto" id="theme-auto" />
    <input type="radio" name="theme" value="light" id="theme-light" />
    <input type="radio" name="theme" value="dark" id="theme-dark" />
  </fieldset>
  <input id="show-icon" type="checkbox" role="switch" />
  <input id="game-enabled" type="checkbox" />
  <button id="open-game-panel"></button>
  <button id="reset-game"></button>
  <p id="game-options-status"></p>
  <span id="shortcut"></span>
  <button id="change-shortcut" type="button"></button>`;

function deps(overrides: Partial<OptionsPageDeps> = {}): OptionsPageDeps {
  return {
    area: memoryArea(),
    getShortcut: async () => '⌥⇧F',
    openShortcutSettings: vi.fn(async () => undefined),
    openGamePanel: vi.fn(async () => undefined),
    resetGame: vi.fn(async () => true),
    confirmReset: () => false,
    ...overrides,
  };
}

const checkbox = () => document.getElementById('show-icon') as HTMLInputElement;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  document.body.innerHTML = MARKUP;
});

describe('initOptionsPage', () => {
  it('단어 수집은 기본으로 켜고, 수집 기록 초기화는 확인한 경우에만 요청한다', async () => {
    const toggle = document.getElementById('game-enabled') as HTMLInputElement;
    const open = document.getElementById('open-game-panel') as HTMLButtonElement;
    let confirmed = false;
    const d = deps({ confirmReset: () => confirmed });
    await initOptionsPage(document, d);
    expect(toggle.checked).toBe(true);
    expect(open.disabled).toBe(false);
    open.click();
    toggle.click();
    await flush();
    expect((await loadSettings(d.area)).gameEnabled).toBe(false);
    expect(open.disabled).toBe(true);
    expect(d.openGamePanel).toHaveBeenCalledOnce();
    document.getElementById('reset-game')?.click();
    expect(d.resetGame).not.toHaveBeenCalled();
    confirmed = true;
    document.getElementById('reset-game')?.click();
    expect(d.resetGame).toHaveBeenCalledOnce();
  });
  it('shows the stored icon setting', async () => {
    const area = memoryArea();
    await saveSettings(area, { showIcon: false, theme: 'auto', gameEnabled: false });

    await initOptionsPage(document, deps({ area }));

    expect(checkbox().checked).toBe(false);
  });

  it('saves the icon setting when toggled', async () => {
    const area = memoryArea();
    await initOptionsPage(document, deps({ area }));

    checkbox().checked = false;
    checkbox().dispatchEvent(new Event('change'));
    await flush();

    expect(await loadSettings(area)).toEqual({
      showIcon: false,
      theme: 'auto',
      gameEnabled: true,
    });
  });

  it('shows the current shortcut', async () => {
    await initOptionsPage(document, deps());

    expect(document.getElementById('shortcut')?.textContent).toBe('⌥⇧F');
  });

  it('says when no shortcut is assigned', async () => {
    await initOptionsPage(document, deps({ getShortcut: async () => undefined }));

    expect(document.getElementById('shortcut')?.textContent).toBe('지정되지 않음');
  });

  it('opens the browser shortcut settings', async () => {
    const d = deps();
    await initOptionsPage(document, d);

    document.getElementById('change-shortcut')?.click();

    expect(d.openShortcutSettings).toHaveBeenCalledTimes(1);
  });

  it('shows the no-shortcut text and still opens settings when reading the shortcut fails', async () => {
    const d = deps({
      getShortcut: async () => {
        throw new Error('commands unavailable');
      },
    });

    await initOptionsPage(document, d);
    document.getElementById('change-shortcut')?.click();

    expect(document.getElementById('shortcut')?.textContent).toBe('지정되지 않음');
    expect(d.openShortcutSettings).toHaveBeenCalledTimes(1);
  });

  it('keeps the default setting and still saves when loading fails', async () => {
    const stored = memoryArea();
    const area = {
      get: async () => {
        throw new Error('read failed');
      },
      set: stored.set,
    };

    await initOptionsPage(document, deps({ area }));
    expect(checkbox().checked).toBe(true);

    checkbox().checked = false;
    checkbox().dispatchEvent(new Event('change'));
    await flush();

    expect(await loadSettings(stored)).toEqual({
      showIcon: false,
      theme: 'auto',
      gameEnabled: true,
    });
  });

  it('puts the checkbox back when saving fails', async () => {
    const area = {
      ...memoryArea(),
      set: async () => {
        throw new Error('write failed');
      },
    };
    await initOptionsPage(document, deps({ area }));
    expect(checkbox().checked).toBe(true);

    checkbox().checked = false;
    checkbox().dispatchEvent(new Event('change'));
    await flush();

    expect(checkbox().checked).toBe(true);
  });

  it('saves the icon setting again when toggled off and on', async () => {
    const area = memoryArea();
    await initOptionsPage(document, deps({ area }));

    checkbox().checked = false;
    checkbox().dispatchEvent(new Event('change'));
    await flush();
    checkbox().checked = true;
    checkbox().dispatchEvent(new Event('change'));
    await flush();

    expect(await loadSettings(area)).toEqual({
      showIcon: true,
      theme: 'auto',
      gameEnabled: true,
    });
  });

  it('fails clearly when the markup is missing', async () => {
    document.body.innerHTML = '';

    await expect(initOptionsPage(document, deps())).rejects.toThrow('#show-icon');
  });
});

describe('theme', () => {
  const radio = (theme: string) => document.getElementById(`theme-${theme}`) as HTMLInputElement;
  const choose = (theme: string) => {
    radio(theme).checked = true;
    radio(theme).dispatchEvent(new Event('change'));
  };

  it('selects "follow Chrome" when nothing is stored', async () => {
    await initOptionsPage(document, deps());

    expect(radio('auto').checked).toBe(true);
  });

  it('shows the stored theme', async () => {
    const area = memoryArea();
    await saveSettings(area, { showIcon: true, theme: 'dark', gameEnabled: false });

    await initOptionsPage(document, deps({ area }));

    expect(radio('dark').checked).toBe(true);
  });

  it('saves the chosen theme and keeps the icon setting', async () => {
    const area = memoryArea();
    await saveSettings(area, { showIcon: false, theme: 'auto', gameEnabled: false });
    await initOptionsPage(document, deps({ area }));

    choose('light');
    await flush();

    expect(await loadSettings(area)).toEqual({
      showIcon: false,
      theme: 'light',
      gameEnabled: false,
    });
  });

  it('puts the previous theme back when saving fails', async () => {
    const area = memoryArea();
    await saveSettings(area, { showIcon: true, theme: 'light', gameEnabled: false });
    const failing = { ...area, set: async () => Promise.reject(new Error('quota')) };
    await initOptionsPage(document, deps({ area: failing }));

    choose('dark');
    await flush();

    expect(radio('light').checked).toBe(true);
    expect(radio('dark').checked).toBe(false);
  });

  it('fails clearly when the theme choices are missing', async () => {
    document.getElementById('theme')?.remove();

    await expect(initOptionsPage(document, deps())).rejects.toThrow('#theme');
  });
});

it('검색 사이트 설정 없이 이전 저장값을 읽고 아이콘 변경을 저장한다', async () => {
  const area = memoryArea();
  await area.set({
    settings: { showIcon: true, theme: 'dark', gameEnabled: false, searchEngine: 'google' },
  });

  await initOptionsPage(document, deps({ area }));
  checkbox().checked = false;
  checkbox().dispatchEvent(new Event('change'));
  await flush();

  expect(await area.get('settings')).toEqual({
    settings: { showIcon: false, theme: 'dark', gameEnabled: false },
  });
});

it('exposes the icon toggle as a switch', async () => {
  await initOptionsPage(document, deps());

  expect(document.getElementById('show-icon')?.getAttribute('role')).toBe('switch');
});

describe('overlapping changes', () => {
  const radio = (theme: string) => document.getElementById(`theme-${theme}`) as HTMLInputElement;
  const chooseDark = () => {
    radio('dark').checked = true;
    radio('dark').dispatchEvent(new Event('change'));
  };
  const switchOff = () => {
    checkbox().checked = false;
    checkbox().dispatchEvent(new Event('change'));
  };

  it('keeps both changes when the switch is toggled right after the theme', async () => {
    const area = memoryArea();
    await initOptionsPage(document, deps({ area }));

    chooseDark();
    switchOff();
    await flush();

    expect(await loadSettings(area)).toEqual({
      showIcon: false,
      theme: 'dark',
      gameEnabled: true,
    });
  });

  it('keeps the newer switch value when only the earlier save fails', async () => {
    const stored = memoryArea();
    let calls = 0;
    const area = {
      get: stored.get,
      set: async (items: Record<string, unknown>) => {
        calls += 1;
        if (calls === 1) throw new Error('quota');
        await stored.set(items);
      },
    };
    await initOptionsPage(document, deps({ area }));

    chooseDark();
    switchOff();
    await flush();

    expect(checkbox().checked).toBe(false);
    expect(radio('dark').checked).toBe(true);
    expect(await loadSettings(stored)).toEqual({
      showIcon: false,
      theme: 'dark',
      gameEnabled: true,
    });
  });

  it('keeps a change made before loading finishes', async () => {
    const stored = memoryArea();
    await saveSettings(stored, { showIcon: true, theme: 'light', gameEnabled: false });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const area = {
      get: async (key: string) => {
        await gate;
        return stored.get(key);
      },
      set: stored.set,
    };
    const ready = initOptionsPage(document, deps({ area }));

    switchOff();
    release();
    await ready;
    await flush();

    expect(checkbox().checked).toBe(false);
    expect(await loadSettings(stored)).toEqual({
      showIcon: false,
      theme: 'light',
      gameEnabled: false,
    });
  });
});
