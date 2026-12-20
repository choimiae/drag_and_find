# 모지 웹꾸 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement the tasks. 체크박스로 검증 결과를 추적한다. 커밋과 배포는 사용자 요청 시에만 수행한다.

**Goal:** 획득한 모지를 스티커북에서 바로 배치하고 웹꾸 탭에서 표시·편집 및 사이트 목록을 관리한다.

**Architecture:** 백그라운드의 순차 저장 서비스가 획득 자격 및 배치 변경을 검증한다. 상위 문서의 Shadow DOM 레이어에서 모지를 표시하고, 열려 있는 활성 패널의 편집 세션 동안만 조작을 허용한다.

**Tech Stack:** TypeScript, WXT, Chrome MV3, chrome.storage.local, Vitest, Chromium E2E.

**Spec:** [모지 웹꾸 상세 설계](../specs/2026-12-19-moji-web-decoration-design.md)의 최신 승인 범위.

## 구현 순서

- [x] `lib/decoration/state.ts`와 `service.ts`에서 origin, 좌표·크기·회전, `art` 소유 자격, 배치 id와 전역 표시·잠금 상태를 검증한다. 스토리지 손상, 레거시 획득, 반복 배치, 다중 요청과 삭제 후 갱신을 단위 테스트한다.
- [x] `entrypoints/background.ts`에서 배치 서비스, 패널 세션과 드래그 토큰, 수집 초기화를 연결한다. 수집 초기화 확인 문구를 수정한다. 변경 요청의 origin은 최상위 콘텐츠 발신자에서 결정한다.
- [x] `lib/decoration/overlay.ts`, `entrypoints/content.ts`에서 스티커 렌더링, 드래그 수신 및 클릭 추가, 크기·회전·위치·삭제·실행 취소, 스크롤·크기 변경과 세션 종료를 처리한다. 평상시 포인터 통과와 기존 컨트롤러 이벤트를 검증한다.
- [x] `lib/decoration/panel.ts`, `lib/stickerbook/view.ts`, `lib/sidepanel-view.ts`, `entrypoints/sidepanel/main.ts`에서 세 탭, 글로벌 스위치, 꾸민 사이트 목록, 전체 삭제 확인 및 스티커북 직접 드래그/웹꾸하기를 연결한다. 탭 변경과 접근 제한 상태를 처리한다.
- [x] `e2e/decoration.spec.ts`에서 스티커 획득 자격, 배치 복원, 일반 모드 클릭·선택, 잠금과 숨김, 삭제, 사이트 다른 origin, 스티커북 유지 흐름을 검증한다.
- [x] 제품·디자인·개인정보 처리방침·스토어 설명과 진행 기록을 승인된 범위 및 실제 구현에 맞게 갱신한다. `pnpm compile`, `pnpm lint`, `pnpm test`, `pnpm test:e2e` 및 변경 파일 포맷을 확인하고 Chromium 화면을 캡처해 승인 시안과 비교한다.
- [x] 새 스티커를 배치하면 선택한 편집 상태로 전환한다. 편집 완료 체크, 전역 편집 스위치, 카드 앞면 아이콘과 안내를 연결한다. 별도 발견 단어 목록을 제거하고 카드 뒷면에서 뜻을 확인한다.
- [x] 배치 성공 및 테마를 기존 통계 경로에 연결한다. D1 `0003_decoration_usage.sql` 및 관리자 요약·일별·테마별 차트를 구현한다. [집계 설계](../specs/2026-11-12-live-usage-design.md#웹꾸-이용-통계)
- [x] 웹꾸 사용법 `?` 버튼과 스티커북 공통 말풍선·단계 안내를 구현한다. 실제 배치와 편집 버튼 SVG를 공유하고 378px 라이트, 300px 다크 및 닫기 동작을 검증한다.
- [x] 2026-12-20까지 승인된 기능을 `9aac1fe`, `04d3f22`, `5e3dff9`에 커밋하고 원격 추적 브랜치 반영을 확인한다.
- [ ] 출시 전 실제 Chrome 검수, 운영 D1 마이그레이션 적용과 조회·관리자 Worker 및 확장 배포. [진행 상황](../../PROGRESS.md)과 [제출 절차](../../store/SUBMIT.md)를 따른다.

최신 검증 결과: 2026-12-20 커밋 전 단위 테스트 519개, Chromium E2E 40개와 타입·린트·줄바꿈 자동 감지 포맷 검사 통과. 실제 사이드 패널 드롭 확인, 관리자 빌드, 운영 Worker 주소를 지정한 확장 빌드와 스토어 이미지 생성도 통과했다. 드래그는 최상위 웹페이지에서 지원하며 iframe 내부의 모지 드롭은 취소한다. 전체 표시가 꺼져 있을 때는 편집 상태에서도 스티커를 숨긴다. 웹꾸 기능과 통계의 운영 배포 및 웹스토어 출시는 별도 단계다.
