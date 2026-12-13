import type { CollectedWord } from '../game/messages';
import { MISSIONS } from '../game/missions';

type Sticker = { art: number; name: string; missionId?: string; description?: string };
export type StickerTheme = {
  id: string;
  initial: string;
  name: string;
  description: string;
  cover: number;
  stickers: readonly Sticker[];
};

export function stickerWordLength(index: number) {
  const max = Math.max(2, index + 1);
  return { min: index === 0 ? 1 : max, max, label: index === 0 ? '1~2글자' : `${max}글자` };
}

export const MOJI_THEMES: readonly StickerTheme[] = [
  {
    id: 'first',
    initial: 'ㄱ',
    name: '탐험 모지',
    description: '세상을 탐험하는 모지들',
    cover: 1,
    stickers: [
      { art: 1, name: '발견 모지', missionId: 'first', description: '작은 발견을 좋아해요.' },
      { art: 3, name: '탐험가 모지', description: '새로운 길을 찾아요.' },
      { art: 2, name: '책벌레 모지', description: '책 읽는 게 좋아요.' },
      { art: 8, name: '지식 모지', description: '모르는 게 궁금해요.' },
    ],
  },
  {
    id: 'second',
    initial: 'ㅅ',
    name: '취미 모지',
    description: '좋아하는 것에 푹 빠진 모지들',
    cover: 13,
    stickers: [
      { art: 13, name: '그림 모지', missionId: 'second', description: '그림 그리길 좋아해요.' },
      { art: 5, name: '음악 모지', description: '노래 부르길 좋아해요.' },
      { art: 15, name: '사진 모지', description: '좋은 순간을 찍어요.' },
      { art: 16, name: '게임 모지', description: '한 판 더 해볼까요?' },
    ],
  },
  {
    id: 'rest',
    initial: 'ㄴ',
    name: '휴식 모지',
    description: '느긋하게 쉬는 모지들',
    cover: 4,
    stickers: [
      { art: 4, name: '낮잠 모지', description: '낮잠을 즐겨요.' },
      { art: 7, name: '산책 모지', description: '느리게 걸어요.' },
      { art: 17, name: '쿠션 모지', description: '폭신한 쿠션을 안아요.' },
      { art: 18, name: '그늘 모지', description: '잎사귀 그늘에서 쉬어요.' },
    ],
  },
  {
    id: 'work',
    initial: 'ㅈ',
    name: '일하는 모지',
    description: '열심히 활동하는 모지들',
    cover: 14,
    stickers: [
      { art: 14, name: '요리사 모지', description: '맛있는 걸 만들어요.' },
      { art: 9, name: '연구원 모지', description: '궁금한 걸 실험해요.' },
      { art: 11, name: '정원사 모지', description: '식물을 돌봐요.' },
      { art: 6, name: '꽃집 모지', description: '꽃을 골라 묶어요.' },
    ],
  },
  {
    id: 'third',
    initial: 'ㅇ',
    name: '운동 모지',
    description: '몸을 움직이길 좋아하는 모지들',
    cover: 12,
    stickers: [
      { art: 12, name: '달리기 모지', missionId: 'third', description: '운동화를 신고 달려요.' },
      { art: 10, name: '줄넘기 모지', description: '줄을 넘으며 폴짝 뛰어요.' },
      { art: 19, name: '야구 모지', description: '글러브로 공을 받아요.' },
      { art: 20, name: '응원 모지', description: '작은 깃발을 흔들어요.' },
    ],
  },
];

const rewards = MOJI_THEMES.flatMap(({ stickers }) =>
  stickers.filter(({ missionId }) => missionId),
);

export function getMissionReward(missionId: string): Sticker | undefined {
  return rewards.find((sticker) => sticker.missionId === missionId);
}

export function getEarnedMoji(words: readonly CollectedWord[]): number[] {
  return MISSIONS.flatMap((mission) => {
    const reward = getMissionReward(mission.id);
    const count = words.filter(({ missionId }) => missionId === mission.id).length;
    return reward && count >= mission.goal ? [reward.art] : [];
  });
}
