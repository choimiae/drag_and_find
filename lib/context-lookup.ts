import type { LookupResult } from './lookup/types';
import { isLookupResult, isRecord } from './messages';
import { checkSelection, normalizeQuery, MAX_QUERY_LENGTH } from './selection';

export interface TabLookupResult {
  query: string;
  result: LookupResult;
}

export function readTabLookupResult(value: unknown): TabLookupResult | undefined {
  if (!isRecord(value) || typeof value.query !== 'string' || !isLookupResult(value.result)) return;
  const selection = checkSelection(value.query);
  if (selection.kind === 'ok') return { query: selection.query, result: value.result };
}

export interface ContextLookupDeps {
  openPanel(tabId: number): Promise<void>;
  saveSelection(tabId: number, selection: string): Promise<void>;
}

export function createContextLookupHandler(deps: ContextLookupDeps) {
  return async (selection: string, tabId: number | undefined): Promise<void> => {
    if (tabId === undefined) return;
    const check = checkSelection(selection);
    if (check.kind === 'empty') return;
    const saved =
      check.kind === 'ok'
        ? check.query
        : Array.from(normalizeQuery(selection))
            .slice(0, MAX_QUERY_LENGTH + 1)
            .join('');
    // 패널이 시작할 때 새 선택을 읽을 수 있도록 저장을 요청하고, 기다리기 전에 패널을 연다.
    const saving = deps.saveSelection(tabId, saved);
    await Promise.all([saving, deps.openPanel(tabId)]);
  };
}
export const CONTEXT_LOOKUP_MENU_ID = 'lookup-selected-text';

export function contextSelectionKey(tabId: number): string {
  return `context-selection:${tabId}`;
}
