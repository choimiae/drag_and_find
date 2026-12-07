# Drag and Find 디자인 자료

구현 기준과 승인 범위는 [디자인 문서](../DESIGN.md)를 따른다. 이 목록에는 원본, 검토 시안, 화면 캡처의 위치를 기록한다.

## 승인 기록이 있는 레퍼런스

- [캐릭터 원본 시트](characters/sticker-character-sheet.jpg)는 공유 시안의 로컬 보관본이다. 초성 미션 설계 작업본에 사용자가 확인한 캐릭터를 스티커북에 사용한다고 기록돼 있다. 승인 범위는 원본의 캐릭터 그림에 적용한다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b0fffa7444481919911e7ee2ce14c36)
- [스티커 분리 이미지](characters/exports/)는 이전 로컬 시안에서 사용한 투명 PNG 15개다. 그림 원본과 함께 보관하며, 스티커 이름과 획득 조건은 기획을 승인할 때 연결한다.
- [모지 스티커북 확정 시안](mockups/moji-stickerbook-approved.jpg)의 승인 범위는 테마 목록과 탐험 모지 상세 화면이다. 수집 수는 화면 검수용 예시다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b169a0301dc8191bf72c4dee0c21b1a)
- [모지 스티커북 그리드 시안](mockups/moji-stickerbook-grid-approved.jpg)은 테마 목록의 2열 배치와 전체 진행률 영역에 적용한다. [ChatGPT 공유 원본](https://chatgpt.com/s/m_6b169fe3921481918c0ce93ac2ff86a7)

## 기존 화면 캡처

기존 스토어 자료에서 [기본 뜻 카드](../store/images/screenshot-1.png), [다른 뜻 목록](../store/images/screenshot-2.png), [어두운 테마](../store/images/screenshot-3.png), [설정 화면](../store/images/screenshot-4.png)을 확인할 수 있다. 스토어용 재생성 절차는 [스토어 제출 안내](../store/SUBMIT.md)를 따른다.

## 구현 검수 자료

### 모지 스티커북

Chromium에 실제 확장 빌드를 로드하고 초성 미션 설정을 켠 뒤 사이드 패널의 **스티커북**을 열었다. 목록은 [그리드 시안](mockups/moji-stickerbook-grid-approved.jpg)과, 상세는 [상세 승인 시안](mockups/moji-stickerbook-approved.jpg)과 비교했다.

| 화면 | 너비와 테마 | 캡처 |
| --- | --- | --- |
| 전체 테마 5개, 15/36장 | 378px, 라이트 | [테마 목록](review/moji-stickerbook/moji-list.png) |
| 전체 테마 5개, 15/36장 | 300px, 다크 | [좁은 테마 목록](review/moji-stickerbook/moji-list-narrow-dark.png) |
| 탐험 모지 5/8장 | 378px, 라이트 | [테마 상세](review/moji-stickerbook/moji-detail.png) |
| 탐험 모지 5/8장 | 300px, 다크 | [좁은 다크 화면](review/moji-stickerbook/moji-detail-narrow-dark.png) |
| 발견 모지 애니메이션 중간 프레임과 키보드 초점 | 378px, 라이트 | [모션 검수 화면](review/moji-stickerbook/moji-motion.png) |

목록은 시안의 상단 전체 진행률과 카드 배치를 적용하고, 사이드 패널의 기존 탐색 메뉴와 테마 5개의 이름·이미지를 사용한다. 두 너비에서 대표 이미지·텍스트·진행 바와 2열 배치를 확인했다. 상세에서는 투명 에셋과 미수집 표시를 확인했다. 키보드로 테마를 열면 상세 제목에 초점이 가고, 전체 테마로 돌아오면 선택했던 테마에 초점이 돌아온다.

수집 스티커 15종의 마우스 모션, 키보드로 재생하는 동작, 모션 감소 설정에서 정지하는 동작을 Chromium에서 확인했다.
