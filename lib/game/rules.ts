import { checkSelection } from '../selection';
import type { Mission } from './missions';

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export type SlotIndex = 0 | 1;

export function getInitial(syllable: string): string | undefined {
  return /^[가-힣]$/u.test(syllable)
    ? INITIALS[Math.floor((syllable.charCodeAt(0) - 0xac00) / 588)]
    : undefined;
}

export function getSelectionActions(text: string, mission: Mission) {
  const checked = checkSelection(text.normalize('NFC'));
  const letters: { syllable: string; index: SlotIndex }[] = [];
  if (checked.kind !== 'ok') return { directWord: null, letters };
  const { query } = checked;
  const directWord =
    /^[가-힣]{2}$/u.test(query) &&
    getInitial(query[0]!) === mission.initials[0] &&
    getInitial(query[1]!) === mission.initials[1]
      ? query
      : null;
  for (const syllable of new Set(query)) {
    const index = mission.initials.findIndex((initial) => initial === getInitial(syllable));
    if (index === 0 || index === 1) letters.push({ syllable, index });
  }
  return { directWord, letters };
}
