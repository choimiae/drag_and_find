import { checkSelection } from '../selection';
import { panelIntentKey } from '../panel-intent';
import type { KeyValueArea } from '../storage';
import { isGamePanelRequest, isRecord } from './messages';

const PREFIX = 'game-panel-selection:';
export const gamePanelSelectionKey = (windowId: number) => PREFIX + windowId;
export const isGamePanelSelectionKey = (key: string) => key.startsWith(PREFIX);

export type PanelSelection = { text: string; requestId: string };

export function readPanelSelection(value: unknown): PanelSelection | null {
  return isRecord(value) && typeof value.text === 'string' && typeof value.requestId === 'string'
    ? { text: value.text, requestId: value.requestId }
    : null;
}

export function createGamePanelSelectionHandler(
  area: KeyValueArea,
  open: (windowId: number) => Promise<void>,
  isEnabled: () => Promise<boolean>,
) {
  const latest = new Map<number, string>();
  const writes = new Set<Promise<void>>();
  function write(items: Record<string, unknown>): Promise<void> {
    const saving = area.set(items);
    writes.add(saving);
    return saving.finally(() => writes.delete(saving));
  }
  async function handle(message: unknown, windowId: number | undefined): Promise<boolean> {
    if (!isGamePanelRequest(message) || windowId === undefined || windowId < 0) return false;
    const selection =
      message.type === 'game:open-selection' ? checkSelection(message.text.normalize('NFC')) : null;
    if (selection && selection.kind !== 'ok') return false;
    const requestId = crypto.randomUUID();
    latest.set(windowId, requestId);
    try {
      // Register the route before the panel can boot, without delaying the user gesture.
      const intent = write({ [panelIntentKey(windowId)]: { kind: 'game', requestId } });
      await Promise.all([intent, open(windowId)]);
      if (!(await isEnabled()) || latest.get(windowId) !== requestId) return false;
      if (selection) {
        await write({ [gamePanelSelectionKey(windowId)]: { text: selection.query, requestId } });
      }
      return true;
    } catch {
      return false;
    } finally {
      if (latest.get(windowId) === requestId) latest.delete(windowId);
    }
  }
  async function invalidate(windowId?: number): Promise<void> {
    if (windowId === undefined) latest.clear();
    else latest.delete(windowId);
    await Promise.allSettled([...writes]);
  }
  return Object.assign(handle, { invalidate });
}
