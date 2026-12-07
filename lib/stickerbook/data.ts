type Sticker = { art: number; name: string };
export type StickerTheme = {
  name: string;
  description: string;
  cover: number;
  total: number;
  collected: readonly Sticker[];
};

// 승인 시안의 수집 상태를 보여 주는 기기 내 예시 데이터.
export const MOJI_THEMES: readonly StickerTheme[] = [
  {
    name: '탐험 모지',
    description: '세상을 탐험하는 모지들',
    cover: 1,
    total: 8,
    collected: [
      { art: 1, name: '발견 모지' },
      { art: 3, name: '탐험가 모지' },
      { art: 2, name: '책벌레 모지' },
      { art: 8, name: '지식 모지' },
      { art: 10, name: '별빛 모지' },
    ],
  },
  {
    name: '취미 모지',
    description: '좋아하는 것에 푹 빠진 모지들',
    cover: 13,
    total: 6,
    collected: [
      { art: 13, name: '그림 모지' },
      { art: 5, name: '음악 모지' },
      { art: 15, name: '사진 모지' },
    ],
  },
  {
    name: '휴식 모지',
    description: '느긋하게 쉬는 모지들',
    cover: 4,
    total: 6,
    collected: [
      { art: 4, name: '낮잠 모지' },
      { art: 7, name: '산책 모지' },
    ],
  },
  {
    name: '일하는 모지',
    description: '열심히 활동하는 모지들',
    cover: 14,
    total: 8,
    collected: [
      { art: 14, name: '요리사 모지' },
      { art: 9, name: '연구원 모지' },
      { art: 11, name: '정원사 모지' },
      { art: 6, name: '꽃집 모지' },
    ],
  },
  {
    name: '특별한 모지',
    description: '특별한 이야기를 가진 모지들',
    cover: 10,
    total: 8,
    collected: [{ art: 12, name: '반짝 모지' }],
  },
];
