export type PanelIntent =
  | { kind: 'game'; requestId: string; art?: number }
  | { kind: 'lookup'; requestId: string; tabId: number };

export function panelIntentKey(windowId: number): string {
  return 'panel-intent:' + windowId;
}

export function readPanelIntent(input: unknown): PanelIntent | null {
  if (
    typeof input !== 'object' ||
    input === null ||
    !('requestId' in input) ||
    typeof input.requestId !== 'string' ||
    !('kind' in input)
  )
    return null;
  const { requestId } = input;
  if (input.kind === 'game')
    return {
      kind: 'game',
      requestId,
      ...('art' in input && typeof input.art === 'number' ? { art: input.art } : {}),
    };
  if (input.kind === 'lookup' && 'tabId' in input && typeof input.tabId === 'number') {
    return { kind: 'lookup', requestId, tabId: input.tabId };
  }
  return null;
}
