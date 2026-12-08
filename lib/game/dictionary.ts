import lexicon from './data/lexicon.json';

const ids: Readonly<Record<string, number>> = lexicon.entries;

export function dictionaryUrl(word: string): string | null {
  return Object.hasOwn(ids, word)
    ? 'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=' + ids[word]
    : null;
}
