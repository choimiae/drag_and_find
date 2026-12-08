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
