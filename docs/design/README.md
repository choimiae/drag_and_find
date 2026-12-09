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

## 기존 화면 캡처

기존 스토어 자료에서 [기본 뜻 카드](../store/images/screenshot-1.png), [다른 뜻 목록](../store/images/screenshot-2.png), [어두운 테마](../store/images/screenshot-3.png), [설정 화면](../store/images/screenshot-4.png)을 확인할 수 있다. 스토어용 재생성 절차는 [스토어 제출 안내](../store/SUBMIT.md)를 따른다.

## 구현 검수 자료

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
