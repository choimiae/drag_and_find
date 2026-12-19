import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createController } from '../lib/content/controller';
import { createLookupClient } from '../lib/lookup/client';
import { isTriggerRequest } from '../lib/messages';
import { watchSettings } from '../lib/content/settings-watch';
import { SETTINGS_KEY, loadSettings } from '../lib/settings';
import { createOverlay } from '../lib/ui/overlay';
import { installAdminUsageControl } from '../lib/content/admin-usage-control';
import type { CollectionResponse } from '../lib/stickerbook/collection';
import { mojiImageUrl } from '../lib/stickerbook/art';
import { PICKUP_HINT_REQUEST } from '../lib/stickerbook/pickup-hint';
import { COLLECTION_KEY, readCollectionRecords } from '../lib/stickerbook/records';
import { GAME_STATE_KEY, isRecord } from '../lib/game/messages';
import { createDecorationOverlay } from '../lib/decoration/overlay';
import {
  DECORATION_KEY,
  isArt,
  loadDecoration,
  MOJI_DRAG_PREFIX,
  MOJI_DRAG_TYPE,
  websiteOrigin,
} from '../lib/decoration/state';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  main() {
    installAdminUsageControl(window, browser.storage.local);
    const overlay = createOverlay(document, window);
    const origin =
      window === window.top && document.contentType === 'text/html'
        ? websiteOrigin(location.href)
        : undefined;
    const decoration = origin
      ? createDecorationOverlay({
          win: window,
          origin,
          imageUrl: (art) => new URL(mojiImageUrl(art), browser.runtime.getURL('/')).href,
          request: (message) => browser.runtime.sendMessage(message),
        })
      : undefined;
    let decorationRevision = 0;
    async function refreshDecoration() {
      if (!decoration) return;
      const revision = ++decorationRevision;
      try {
        const [state, records] = await Promise.all([
          loadDecoration(browser.storage.local),
          readCollectionRecords(browser.storage.local),
        ]);
        if (revision === decorationRevision)
          decoration.setState(
            state,
            new Set(records.flatMap(({ art }) => (art === undefined ? [] : [art]))),
          );
      } catch {
        // 저장된 배치를 덮어쓰지 않는다.
      }
    }
    if (decoration) {
      browser.storage.onChanged.addListener((changes, area) => {
        if (
          area === 'local' &&
          (changes[DECORATION_KEY] || changes[COLLECTION_KEY] || changes[GAME_STATE_KEY])
        )
          void refreshDecoration();
      });
      void refreshDecoration();
    } else if (window !== window.top) {
      document.addEventListener(
        'dragover',
        (event) => {
          if (event.isTrusted && event.dataTransfer?.types.includes(MOJI_DRAG_TYPE))
            event.preventDefault();
        },
        true,
      );
      document.addEventListener(
        'drop',
        (event) => {
          const transfer = event.dataTransfer;
          if (
            event.isTrusted &&
            (transfer?.getData(MOJI_DRAG_TYPE) || transfer?.getData('text/plain') || '').startsWith(
              MOJI_DRAG_PREFIX,
            )
          ) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
        true,
      );
    }
    let gameEnabled = false;
    let pickupHintImage: Promise<string | undefined> | undefined;
    const openStickerbook = (art?: number): Promise<boolean> =>
      browser.runtime.sendMessage({ type: 'moji:open', art }).catch(() => false);
    const collectionNotice = (message: string) => ({
      message,
      action: { label: '스티커북 보기', open: () => openStickerbook() },
    });
    const controller = createController({
      win: window,
      overlay,
      requestLookup: createLookupClient((message) => browser.runtime.sendMessage(message)),
      isIconEnabled: async () => (await loadSettings(browser.storage.local)).showIcon,
      isCollectionEnabled: () => gameEnabled,
      getPickupHintImage: () =>
        (pickupHintImage ??= browser.runtime
          .sendMessage({ type: PICKUP_HINT_REQUEST })
          .then((show) =>
            show === true ? new URL(mojiImageUrl(8), browser.runtime.getURL('/')).href : undefined,
          )
          .catch(() => undefined)),
      collectWord: async (text) => {
        const result: CollectionResponse = await browser.runtime.sendMessage({
          type: 'moji:collect',
          text,
        });
        if (result?.status === 'ok' && 'record' in result) {
          return {
            message: `‘${result.record.word}’ 발견`,
            reward: {
              name: result.name,
              progress: `${result.theme} ${result.count}/${result.total}`,
              image: new URL(mojiImageUrl(result.record.art), browser.runtime.getURL('/')).href,
            },
            action: {
              label: '스티커북에서 보기',
              open: () => openStickerbook(result.record.art),
            },
          };
        }
        if (result?.status === 'select_word') {
          return collectionNotice(
            result.suggestion
              ? `‘${result.suggestion}’처럼 단어만 골라 주세요.`
              : '한글 단어 하나를 골라 주세요.',
          );
        }
        if (result?.status === 'no_theme') {
          return collectionNotice('스티커북에 이 초성의 테마가 없어요.');
        }
        if (result?.status === 'not_in_dictionary') {
          return collectionNotice('수집 사전에 없는 단어예요.');
        }
        if (result?.status === 'wrong_length') {
          return collectionNotice(`${result.initial}으로 시작하는 ${result.length} 단어를 주워요.`);
        }
        if (result?.status === 'duplicate') {
          return collectionNotice('이 테마에서 이미 발견한 단어예요.');
        }
        if (result?.status === 'complete') {
          return collectionNotice('이 테마의 모지를 모두 발견했어요.');
        }
        if (result?.status === 'disabled') return { message: '단어 수집이 꺼져 있어요.' };
        if (result?.status === 'invalid')
          return collectionNotice('수집할 수 있는 단어가 아니에요.');
        throw new Error('단어를 저장하지 못했습니다.');
      },
    });

    void watchSettings({
      loadSettings: () => loadSettings(browser.storage.local),
      onSettingsChanged: (listener) =>
        browser.storage.onChanged.addListener((changes, areaName) => {
          const change = changes[SETTINGS_KEY];
          if (areaName === 'local' && change) listener(change.newValue);
        }),
      applySettings: (settings) => {
        if (gameEnabled && (!settings.gameEnabled || !settings.showIcon)) overlay.hideIcon();
        gameEnabled = settings.gameEnabled;
        overlay.setTheme(settings.theme);
        decoration?.setTheme(settings.theme);
      },
    });

    document.addEventListener(
      'mouseup',
      (event) => {
        if (!decoration?.contains(event)) controller.handleMouseUp(event);
      },
      true,
    );
    document.addEventListener(
      'mousedown',
      (event) => {
        if (!decoration?.contains(event)) controller.handleMouseDown(event);
      },
      true,
    );
    document.addEventListener(
      'keydown',
      (event) => {
        if (!decoration?.contains(event)) controller.handleKeyDown(event);
      },
      true,
    );
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (isTriggerRequest(message)) controller.handleShortcut();
      if (!decoration || !isRecord(message)) return undefined;
      if (message.type === 'decor:probe') {
        sendResponse(origin);
        return true;
      }
      if (message.type === 'decor:session' && typeof message.active === 'boolean') {
        decoration.setActive(message.active);
        return undefined;
      }
      if (
        message.type === 'decor:drag' &&
        typeof message.token === 'string' &&
        message.origin === origin
      ) {
        decoration.setDrag(message.token);
        return undefined;
      }
      if (message.type === 'decor:drag-stop') {
        decoration.setDrag(undefined);
        return undefined;
      }
      if (message.type === 'decor:place' && isArt(message.art) && message.origin === origin) {
        void decoration.add(message.art).then(sendResponse);
        return true;
      }
      if (message.type === 'decor:clear-site' && message.origin === origin) {
        void decoration.clear().then(sendResponse);
        return true;
      }
      return undefined;
    });
  },
});
