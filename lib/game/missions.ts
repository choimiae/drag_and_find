import lexicon from './data/lexicon.json';

export interface Mission {
  id: string;
  initials: readonly string[];
  goal: number;
}

export const MISSIONS: readonly [Mission, ...Mission[]] = [
  { id: 'first', initials: ['ㄱ', 'ㅈ'], goal: 3 },
  { id: 'second', initials: ['ㅅ', 'ㄱ'], goal: 3 },
  { id: 'third', initials: ['ㅇ', 'ㄱ', 'ㄱ'], goal: 3 },
];

const ids: Readonly<Record<string, number>> = lexicon.entries;

export function dictionaryUrl(word: string): string | null {
  return Object.hasOwn(ids, word)
    ? 'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=' + ids[word]
    : null;
}
