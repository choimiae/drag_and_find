export const STICKERBOOK_OPENED = 'moji:stickerbook-opened';

export type StickerbookEvent =
  | { event: 'stickerbook_opened' }
  | { event: 'stickerbook_pickup_unsuccessful' }
  | { event: 'stickerbook_pickup_successful'; themeId: string; completed: boolean };
