import { isRecord } from '../game/messages';
import { MOJI_THEMES } from '../stickerbook/data';
import type { KeyValueArea } from '../storage';

export const DECORATION_KEY = 'moji-web-decoration';
export const MOJI_DRAG_TYPE = 'application/x-dnf-moji';
export const MOJI_DRAG_PREFIX = 'dnf-moji:';

export type PlacementGeometry = { x: number; y: number; size: number; rotation: number };
export type Placement = PlacementGeometry & { id: string; art: number };
export type DecorationState = {
  schemaVersion: 1;
  visible: boolean;
  locked: boolean;
  sites: Record<string, Placement[]>;
};

export type DecorationRequest =
  | { type: 'decor:get' }
  | { type: 'decor:settings'; visible?: boolean; locked?: boolean }
  | { type: 'decor:add'; art: number; geometry: PlacementGeometry; token?: string; undo?: true }
  | { type: 'decor:update'; id: string; geometry: PlacementGeometry }
  | { type: 'decor:remove'; id: string }
  | { type: 'decor:finish' }
  | { type: 'decor:clear' };

export type DecorationResponse =
  | { ok: true; state: DecorationState; placement?: Placement }
  | { ok: false; error: 'invalid' | 'unowned' | 'locked' | 'storage_error' };

const artIds = new Set(MOJI_THEMES.flatMap((theme) => theme.stickers.map(({ art }) => art)));
export const isArt = (art: unknown): art is number => typeof art === 'number' && artIds.has(art);

export function websiteOrigin(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin;
  } catch {
    return undefined;
  }
  return undefined;
}

function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function isGeometry(value: unknown): value is PlacementGeometry {
  return (
    isRecord(value) &&
    between(value.x, 0, 1) &&
    between(value.y, 0, 1) &&
    between(value.size, 40, 240) &&
    between(value.rotation, -180, 180)
  );
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 100;
}

function isPlacement(value: unknown): value is Placement {
  return isRecord(value) && isId(value.id) && isArt(value.art) && isGeometry(value);
}

export function parseDecorationState(value: unknown): DecorationState {
  if (value === undefined) return { schemaVersion: 1, visible: true, locked: true, sites: {} };
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    typeof value.visible !== 'boolean' ||
    typeof value.locked !== 'boolean' ||
    !isRecord(value.sites) ||
    !Object.entries(value.sites).every(
      ([origin, placements]) =>
        websiteOrigin(origin) === origin &&
        Array.isArray(placements) &&
        placements.every(isPlacement) &&
        new Set(placements.map(({ id }) => id)).size === placements.length,
    )
  ) {
    throw new Error('웹꾸 기록을 읽을 수 없습니다.');
  }
  return value as DecorationState;
}

export async function loadDecoration(area: KeyValueArea): Promise<DecorationState> {
  return parseDecorationState((await area.get(DECORATION_KEY))[DECORATION_KEY]);
}

export function isDecorationRequest(value: unknown): value is DecorationRequest {
  if (!isRecord(value)) return false;
  switch (value.type) {
    case 'decor:get':
    case 'decor:finish':
    case 'decor:clear':
      return true;
    case 'decor:settings':
      return (
        (value.visible === undefined || typeof value.visible === 'boolean') &&
        (value.locked === undefined || typeof value.locked === 'boolean')
      );
    case 'decor:add':
      return (
        isArt(value.art) &&
        isGeometry(value.geometry) &&
        (value.token === undefined || isId(value.token)) &&
        (value.undo === undefined || (value.undo === true && value.token === undefined))
      );
    case 'decor:update':
      return isId(value.id) && isGeometry(value.geometry);
    case 'decor:remove':
      return isId(value.id);
    default:
      return false;
  }
}
