import { defineConfig } from 'wxt';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

export default defineConfig({
  imports: false,
  hooks: {
    'build:publicAssets': async (wxt, files) => {
      const source = resolve(wxt.config.root, 'docs/design/characters/exports');
      for (const name of await readdir(source)) {
        if (/^reference-sticker-\d+\.png$/u.test(name)) {
          files.push({ absoluteSrc: resolve(source, name), relativeDest: `moji/${name}` });
        }
      }
    },
  },
  manifest: ({ mode }) => {
    const workerUrl = import.meta.env.WXT_LOOKUP_API_URL;
    if (mode === 'production' && !workerUrl) {
      throw new Error('배포 빌드에는 WXT_LOOKUP_API_URL이 필요합니다.');
    }
    return {
      name: mode === 'development' ? 'Drag and Find [DEV]' : 'Drag and Find',
      description:
        '모르는 단어를 드래그하고 아이콘 또는 Alt+Shift+F를 누르면 네이버 백과 또는 위키백과 설명을 보여 줍니다.',
      homepage_url: 'https://github.com/choimiae/drag_and_find',
      permissions: ['storage', 'contextMenus', 'sidePanel'],
      web_accessible_resources: [
        { resources: ['moji/reference-sticker-*.png'], matches: ['<all_urls>'] },
      ],
      host_permissions: [
        ...(workerUrl ? [`${new URL(workerUrl).origin}/*`] : []),
        'https://ko.wikipedia.org/*',
        'https://en.wikipedia.org/*',
      ],
      commands: {
        'lookup-selection': {
          suggested_key: { default: 'Alt+Shift+F', mac: 'Alt+Shift+F' },
          description: '선택한 단어 찾기',
        },
      },
    };
  },
});
