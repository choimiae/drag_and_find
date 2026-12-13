# Drag and Find 디자인 자료

구현 기준과 승인 범위는 [디자인 문서](../DESIGN.md)를 따른다. 이 목록에는 원본, 검토 시안, 화면 캡처의 위치를 기록한다.

## 승인 기록이 있는 레퍼런스

- [캐릭터 원본 시트](characters/sticker-character-sheet.jpg)는 공유 시안의 로컬 보관본이다. 초성 미션 설계 작업본에 사용자가 확인한 캐릭터를 스티커북에 사용한다고 기록돼 있다. 승인 범위는 원본의 캐릭터 그림에 적용한다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b0fffa7444481919911e7ee2ce14c36)
- [스티커 분리 이미지](characters/exports/)는 이전 로컬 시안에서 사용한 투명 PNG 15개다. 그림 원본과 함께 보관하며, 스티커 이름과 획득 조건은 기획을 승인할 때 연결한다.
- [모지 스티커북 확정 시안](mockups/moji-stickerbook-approved.jpg)의 승인 범위는 테마 목록과 탐험 모지 상세 화면이다. 수집 수는 화면 검수용 예시다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b169a0301dc8191bf72c4dee0c21b1a)
- [모지 스티커북 그리드 시안](mockups/moji-stickerbook-grid-approved.jpg)은 테마 목록의 2열 배치와 전체 진행률 영역에 적용한다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b169fe3921481918c0ce93ac2ff86a7)
- [테마 탐험 카드 시안](mockups/moji-theme-exploration-approved.png)은 테마 상세에서 대표 모지·초성·목표·탐험 시작을 한 카드에 모으는 구성에 적용한다. 수치는 검토용 예시다. [개편 검토안](../superpowers/plans/2026-12-08-moji-exploration.md)

## 검토 중인 화면 시안

- 최신 모지 스티커북 브라우저 시안은 초성에 따른 자동 수집, 테마당 최대 네 장, 제자리에서 뒤집는 카드, 테마별 발견 단어 목록을 기준으로 한다. 실제 확장 구현 검수용 기준은 [수집 콘텐츠 검토안](../superpowers/plans/2026-12-09-moji-collection-content.md)에 있다. [378px 라이트 시안](mockups/moji-collection-light.png) · [300px 다크 시안](mockups/moji-collection-dark.png)
- [단어 하나당 모지 하나](mockups/moji-discovery-word-preview.png)는 완성 단어를 주웠을 때의 웹페이지 발견 카드와 스티커북의 `방금 발견` 표시를 동시에 보여 주는 브라우저 시안이다. 적용 범위와 확인 후 표시가 사라지는 기준은 [개편 검토안](../superpowers/plans/2026-12-08-moji-exploration.md)에 있다.

## 모지 첫 단어 줍기와 사용법

[웹페이지의 첫 줍기 안내 · 라이트](review/moji-stickerbook/moji-first-pickup-light.png) · [다크](review/moji-stickerbook/moji-first-pickup-dark.png) · [모지가 소개하는 사용법 · 378px 라이트](review/moji-stickerbook/moji-stickerbook-help-light.png) · [300px 다크](review/moji-stickerbook/moji-stickerbook-help-dark.png)

## 사이드 패널 뜻 찾기 이어 보기

웹페이지에서 조회한 결과와 다른 탭으로 전환했을 때의 빈 상태를 Chromium 확장 패널에서 캡처했다. [378px 라이트 조회 결과](review/latest-lookup-light.png) · [378px 라이트 빈 상태](review/latest-lookup-empty-light.png) · [300px 다크 빈 상태](review/latest-lookup-empty-dark.png)

## 기존 화면 캡처

기존 스토어 자료에서 [기본 뜻 카드](../store/images/screenshot-1.png), [다른 뜻 목록](../store/images/screenshot-2.png), [어두운 테마](../store/images/screenshot-3.png), [설정 화면](../store/images/screenshot-4.png)을 확인할 수 있다. 스토어용 재생성 절차는 [스토어 제출 안내](../store/SUBMIT.md)를 따른다.

## 테마 확장 스티커

기존 모지 원본 시트를 참조로 내장 ImageGen에서 다섯 장을 생성했다. 각 캐릭터를 투명 배경에 한 장씩 생성하고 실제 패널 크기에 맞춰 내보냈다.

| 파일 | 생성 요청의 캐릭터와 소품 |
| --- | --- |
| [게임 모지](characters/exports/reference-sticker-16.png) | Hobby collection: the coral headphone Moji with a compact retro handheld game console, held close and readable at icon size. Do not include headphones or musical notes in this variant. |
| [쿠션 모지](characters/exports/reference-sticker-17.png) | Rest collection: light sky-blue sleeping Moji gently hugging a small cream cushion, eyes closed. Remove the nightcap in this variant. |
| [그늘 모지](characters/exports/reference-sticker-18.png) | Rest collection: sage green walking Moji sitting under a small pastel leaf as a parasol, peaceful expression. Only one leaf above it. |
| [달빛 모지](characters/exports/reference-sticker-19.png) | Special collection: periwinkle Moji with a tiny crescent moon and one tiny star, with the moon beside its body. |
| [리본 모지](characters/exports/reference-sticker-20.png) | Special collection: pale lavender Moji proudly holding a tiny cream ribbon rosette, matched to the original winking purple character. No other accessories. |

공통 생성 프롬프트에서 `{concept}` 자리에 표의 문장을 넣었다.

```text
Use case: identity-preserve. Asset type: a single collectible sticker for the same Moji collection. Input Image 1 is the approved character sheet for identity, scale, and drawing style. {concept} Match the extremely simple squat blob shape, tiny dark eyes and mouth, soft blush, matte cream/pastel fills and thin smooth warm charcoal outlines from the source. Change only the pose/accessory as described and keep the same species and proportions. Die-cut white rim of even thickness with clean anti-aliased edges, isolated on a genuinely transparent alpha background. One centered sticker with small padding, no border around the canvas, no text, no letters or numbers, no watermark, no scenery, no gradient backgrounds, no extra objects.
```

## 구현 검수 자료

### 테마 완료 카드

Chromium에서 개발용 확장과 같은 한 줄 목록을 실행해 캡처했다. 이전 목록 시안의 왼쪽 썸네일과 오른쪽 안내·진행 정보의 흐름을 유지했다. 완료 카드와 일반 카드의 높이가 같고, 300px 너비에서도 도장과 수집 정보가 겹치지 않는 것을 확인했다. 완료 도장은 첨부 이미지를 확인할 수 없어 사용자 명세를 기준으로 검수했다.

| 화면 | 캡처 |
| --- | --- |
| 수집 중, 378px 라이트 | [수집 중인 목록](review/moji-stickerbook/moji-clear-in-progress-light.png) |
| 한 테마 완료, 378px 라이트 | [마지막 칸에 별이 표시된 카드 한 개](review/moji-stickerbook/moji-clear-one-light.png) |
| 여러 테마 완료, 378px 라이트 | [마지막 칸에 별이 표시된 카드 여러 개](review/moji-stickerbook/moji-clear-several-light.png) |
| 좁은 패널, 300px 라이트 | [좁은 라이트 화면](review/moji-stickerbook/moji-clear-narrow-light.png) |
| 여러 테마 완료, 300px 다크 | [좁은 다크 화면](review/moji-stickerbook/moji-clear-several-dark.png) |

### 운동 모지 원본

운동 테마는 달리기·줄넘기·야구·응원 모지로 구성한다. 기존 모지 원본 시트를 참조해 내장 ImageGen으로 생성한 투명 이미지를 사용한다.

| 파일 | 생성 요청의 캐릭터와 소품 |
| --- | --- |
| [달리기 모지](characters/exports/reference-sticker-21.png) | Running Moji: pastel sage green blob leaning forward to run, with two tiny cream running sneakers accented muted orange and two simple motion dashes. |
| [줄넘기 모지](characters/exports/reference-sticker-22.png) | Jump-rope Moji: muted peach-coral blob making a little hop, with a matte dusty-blue jump rope visibly looping above it and tiny handles. The rope curve forms part of the white cutout silhouette. |
| [야구 모지](characters/exports/reference-sticker-23.png) | Baseball Moji: pale yellow blob with a small dusty blue cap and a warm brown catcher's glove holding one tiny white baseball near the front. |
| [응원 모지](characters/exports/reference-sticker-24.png) | Cheering Moji: muted sky blue blob smiling wide and waving one small muted red triangular pennant on a wooden handle. The pennant is blank without lettering. |

공통 생성 프롬프트에서 `{concept}` 자리에 표의 문장을 넣었다.

```text
Use case: identity-preserve. Create one collectible transparent PNG sticker for the Moji extension. Input Image 1 is the existing approved sticker sheet for identity and drawing style. {concept} Same simple cute pebble-blob character as the reference: low, plump asymmetrical silhouette, tiny dark round eyes and mouth, soft blush, muted pastel fills with a hint of paper texture, smooth warm dark-brown linework and narrow matte white die-cut rim. The prop should read clearly at 60px without making the body look human. Keep sticker tightly framed and centered with generous clear padding. The background is truly transparent alpha outside the white rim, with no drop shadow, glow, scene, border, text, or isolated specks.
```

### 자동 수집 스티커북

최종 브라우저 시안과 같은 탐험 모지 3/4 상태로 실제 Chromium 확장을 캡처했다. 378px 라이트와 300px 다크에서 2열, 제자리 뒤집기, 카드 높이, 키보드 초점과 뜻 레이어를 확인했다. 300px에서는 발견 날짜가 좁으면 다음 줄로 내려간다. [라이트 앞면](review/moji-stickerbook/collection-front-light.png) · [라이트 뒷면](review/moji-stickerbook/collection-back-light.png) · [다크 앞면](review/moji-stickerbook/collection-front-dark.png) · [다크 뒷면](review/moji-stickerbook/collection-back-dark.png)

### 모지 스티커북

Chromium의 실제 확장에서 모지를 받기 전의 목록과 첫 미션 완료 화면, 보상으로 연 테마 상세를 확인했다. 목록은 [그리드 시안](mockups/moji-stickerbook-grid-approved.jpg)의 2열 배치와 전체 진행률을 유지하며, [상세 승인 시안](mockups/moji-stickerbook-approved.jpg)의 획득 예시 대신 실제 기록에 따라 받은 모지를 표시한다.

| 화면 | 너비와 테마 | 캡처 |
| --- | --- | --- |
| 첫 수집 전 테마 목록, 0/36개 | 378px, 라이트 | [테마 목록](review/moji-stickerbook/moji-empty-list.png) |
| 첫 수집 전 테마 목록, 0/36개 | 300px, 다크 | [좁은 테마 목록](review/moji-stickerbook/moji-empty-list-narrow-dark.png) |
| 첫 미션 완료와 발견 모지 획득 | 378px, 라이트 | [미션 보상](review/moji-stickerbook/moji-reward.png) |
| 보상에서 연 탐험 테마, 1/8개 | 378px, 라이트 | [보상 상세](review/moji-stickerbook/moji-reward-detail.png) |

아래는 예시 수집 현황으로 화면 배치와 애니메이션을 처음 검수할 때의 캡처다.

| 화면 | 너비와 테마 | 캡처 |
| --- | --- | --- |
| 전체 테마 5개, 15/36장 | 378px, 라이트 | [테마 목록](review/moji-stickerbook/moji-list.png) |
| 전체 테마 5개, 15/36장 | 300px, 다크 | [좁은 테마 목록](review/moji-stickerbook/moji-list-narrow-dark.png) |
| 탐험 모지 5/8장 | 378px, 라이트 | [테마 상세](review/moji-stickerbook/moji-detail.png) |
| 탐험 모지 5/8장 | 300px, 다크 | [좁은 다크 화면](review/moji-stickerbook/moji-detail-narrow-dark.png) |
| 발견 모지 애니메이션 중간 프레임과 키보드 초점 | 378px, 라이트 | [모션 검수 화면](review/moji-stickerbook/moji-motion.png) |

목록은 시안의 상단 전체 진행률과 카드 배치를 적용하고, 사이드 패널의 기존 탐색 메뉴와 테마 5개의 이름·이미지를 사용한다. 두 너비에서 대표 이미지·텍스트·진행 바와 2열 배치를 확인했다. 상세에서는 투명 에셋과 미수집 표시를 확인했다. 키보드로 테마를 열면 상세 제목에 초점이 가고, 전체 테마로 돌아오면 선택했던 테마에 초점이 돌아온다.

수집 스티커 15종의 마우스 모션, 키보드로 재생하는 동작, 모션 감소 설정에서 정지하는 동작을 Chromium에서 확인했다.
