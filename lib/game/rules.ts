import { checkSelection } from '../selection';
import type { Mission } from './missions';

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

export function getInitial(syllable: string): string | undefined {
  return /^[가-힣]$/u.test(syllable)
    ? INITIALS[Math.floor((syllable.charCodeAt(0) - 0xac00) / 588)]
    : undefined;
}

export function getSelectionActions(text: string, mission: Mission) {
  const checked = checkSelection(text.normalize('NFC'));
  const letters: { syllable: string; indices: number[] }[] = [];
  if (checked.kind !== 'ok') return { directWord: null, letters };
  const { query } = checked;
  const directWord =
    query.length === mission.initials.length &&
    mission.initials.every((initial, index) => getInitial(query.charAt(index)) === initial)
      ? query
      : null;
  for (const syllable of new Set(query)) {
    const initial = getInitial(syllable);
    const indices = mission.initials.flatMap((candidate, index) =>
      candidate === initial ? [index] : [],
    );
    if (indices.length > 0) letters.push({ syllable, indices });
  }
  return { directWord, letters };
}
