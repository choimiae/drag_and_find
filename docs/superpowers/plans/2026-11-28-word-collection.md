# 초성 미션과 단어 수집 구현 계획

> 구현할 때는 `superpowers:executing-plans`를 사용한다. 사용자가 병렬 위임을 선택하면 `superpowers:subagent-driven-development`를 사용한다. 커밋과 푸시는 사용자가 요청한 경우에만 한다.

**목표** 웹페이지에서 완성 단어를 수집하거나 두 음절을 조합해 두 개의 초성 미션을 진행한다.

**구조** 기존 콘텐츠 스크립트의 선택 위치에 `고르기` 버튼을 붙인다. 사이드 패널에 수집 후보, 미션과 조합판을 두고, 확장 백그라운드에서 표제어 판정과 저장을 처리한다. 뜻 확인은 기존 조회 메시지와 카드로 연결한다.

**기술** Node 22, pnpm 12, WXT, TypeScript, Chrome MV3, Vitest, Playwright.

## 공통 조건

- 설계 기준은 [초성 미션과 단어 수집 설계](../specs/2026-11-28-word-collection-design.md)다. 게임 기본값은 꺼짐이다. 기존 드래그 돋보기, 단축키, 직접 찾기, iframe 및 PDF 우클릭 조회를 보존한다.
- 수집과 조회 호출을 분리한다. 수집 흐름에서는 사용자가 `뜻 보기`를 눌렀을 때 기존 조회와 조회 통계가 발생한다. 현재 확장 권한으로 구현한다.
- 첫 미션은 `ㄱㅈ` 3개이며, 두 번째는 예문과 사전 검증을 통과한 서로 다른 초성 두 개로 만든다. 두 미션 모두 시간제한 없이 진행한다.
- 각 코드 작업에서 관련 테스트를 먼저 작성하고 실패를 확인한 후 구현한다. 아래의 단위 테스트 경로는 모두 저장소 루트 기준이다.

## 1. 사전 자료와 미션 확인

**작업 파일** `scripts/build-game-lexicon.py`, `lib/game/data/lexicon.json`, `lib/game/data/SOURCE.md`, `lib/game/missions.ts`, `tests/unit/game/service.test.ts`.

- [ ] 한국어기초사전 내려받기 자료에서 배포 조건, 버전 또는 추출 날짜, 추출할 필드, 출처 표시 방법을 확인한다. 일반 명사, 전문 용어, 고유명사의 분류와 허용 표제어 수를 사례별로 기록한다. 자료의 범위가 부족하면 다른 공개 사전 자료 후보를 같은 기준으로 비교한다. 외부 데이터의 재배포 조건을 확인한 뒤 배포 자료를 채택한다.
- [ ] 추출 도구에 자료 파일 경로와 출력 경로를 인자로 넘긴다. 채택한 자료의 품사·분야 필드에서 허용 항목을 추리고, NFC 두 음절 표제어만 남긴다. 동일 표제를 하나로 합쳐 일정한 순서로 출력한다. 링크를 제공할 경우 사전의 안정적인 항목 식별자로부터 공식 HTTPS 주소를 구성한다. `SOURCE.md`에는 실행 방법, 필터, 출처와 라이선스, 추출 결과의 개수와 파일 용량을 남긴다.
- [ ] 예문을 보며 직접 찾을 수 있는 단어와 별도 위치에서 조합할 수 있는 단어를 구분해 집계한다. 뉴스와 블로그를 각각 포함하고, `ㄱㅈ`과 `ㅅㄱ`에서 3개를 모을 수 있는지 확인한다. 여러 예문에서 후보를 찾기 어려우면 다음 초성 후보를 동일한 표본으로 비교해 더 쉽게 발견되는 쪽을 고른다. 일상 브라우징을 재현하는 예문 검증 결과를 `SOURCE.md`에 요약한다.
- [ ] 환경에 고정된 소형 자료를 입력한 테스트에서 중복과 허용하지 않는 형식이 제거되는지 확인한다. 실제 배포 파일에 대해서는 각 미션에 등록 가능한 표제어가 3개 이상이며 초성 두 개가 다르고, 산출물이 비어 있지 않은지 검사한다. 콘텐츠 스크립트 번들에 전체 목록이 중복 포함되지 않는지 이후 확장 빌드에서 확인한다.

```ts
export type Mission = { id: string; initials: readonly [string, string]; goal: 3 };
export type LexiconData = {
  version: string;
  entries: Readonly<Record<string, number>>;
};
```

`MISSIONS`는 읽기 전용 미션 두 개다. `entries`의 키는 인정 표제어이고 값은 공식 사전 항목 번호다. `dictionaryUrl`에서 항목 번호로 공식 링크를 구성한다. 테스트는 `pnpm test tests/unit/game/service.test.ts`로 실행한다.

## 2. 게임 규칙과 로컬 저장

**작업 파일** `lib/game/rules.ts`, `lib/game/state.ts`, `lib/game/messages.ts`, `lib/game/service.ts`, `entrypoints/background.ts`, `tests/unit/game/{rules,service,messages}.test.ts`.

```ts
export type Slots = readonly [string | null, string | null];
export type CollectedWord = {
  word: string;
  missionId: string;
  collectedAt: number;
  method: 'selection' | 'composition';
};
export type GameState = {
  schemaVersion: 1;
  revision: number;
  missionId: string;
  slots: Slots;
  words: readonly CollectedWord[];
};
type Change = { missionId: string; revision: number };
export type GameRequest =
  | { type: 'game:get' }
  | ({ type: 'game:collect-selection'; text: string } & Change)
  | ({ type: 'game:place-syllable'; text: string; syllable: string } & Change)
  | ({ type: 'game:clear-slot'; index: 0 | 1 } & Change)
  | ({ type: 'game:collect-composition' | 'game:next' } & Change)
  | { type: 'game:reset'; revision: number };
```

`rules.ts`는 `getSelectionActions(text: string, mission: Mission)`으로 `{ directWord: string | null; letters: readonly { syllable: string; index: 0 | 1 }[] }`를 반환한다. `service.ts`는 `createGameService`에서 저장소, 미션, 사전, 게임 설정 읽기, 시계를 받아 `handle(request: GameRequest): Promise<GameResponse>`를 제공한다. `GameResponse`의 `status`는 `ok`, `disabled`, `stale`, `duplicate`, `not_in_lexicon`, `invalid`, `storage_error` 중 하나다. 읽기·정상 변경과 재동기화에 필요한 경우 `snapshot`에 `{ state, mission, count, complete, hasNext, composition, dictionaryUrls }`를 반환한다. `composition`은 빈 칸이 있으면 `null`이고, 두 칸이 차면 `{ word, status }`다. 조합 판정의 `status`는 `ok`, `duplicate`, `not_in_lexicon` 중 하나다. `dictionaryUrls`는 기록된 표제어에 대응하는 검증된 사전 URL을 자료에서 조회해 구성한다. `ok`로 수집을 승인한 응답에는 `{ word, dictionaryUrl }`을 함께 담는다.

- [ ] 규칙 테스트에 `“경제”`와 NFD `경제`는 `ㄱㅈ` 수집 후보이고, `경제는`에는 직접 수집 후보가 없으며 `경`과 `제`는 담을 수 있다는 사례를 추가한다. 길이 초과, 영문, 역순 `제경`, 동일 음절 반복 선택도 확인한다. `normalizeQuery`를 활용해 경계를 정리하고 NFC를 적용한 뒤 `^[가-힣]{2}$`로 완성 단어 후보를 확인한다. 선택 범위에서 완성형 한글 음절을 추려 초성에 맞는 칸을 계산하고, 같은 음절은 한 번만 제안한다.
- [ ] 상태 테스트에서 두 요청이 한 저장소로 동시에 들어오게 한다. 동일 표제어의 직접 수집과 조합 수집은 합계 한 건이어야 한다. 무효한 표제어, 미션 종료 후 수집, 구버전 조합 확인 요청을 검증한다. 세 번째 단어를 저장하면 완료되고 `game:next`가 있어야 다음 미션으로 이동한다. 조합 실패 시 글자가 보존되고 성공 시 비워지는지 확인한다. 한 번 실패하는 저장소를 주입해 실패 응답에 성공 정보가 없고 같은 요청을 다시 실행하면 정상 저장되는지 확인한다.
- [ ] 메시지의 타입, 길이, 슬롯 번호, 미션 ID와 리비전의 형식을 검사한다. 글자 담기 요청에서 음절이 원본 선택 범위에 있고 현재 미션의 대상 음절인지 다시 확인한다. 미션 진행과 초기화는 패널과 설정에서 각각 제공하고, 초기화는 게임을 끈 상태에서도 설정에서 사용할 수 있게 한다.
- [ ] 백그라운드에서 게임 요청만 별도 처리하고 쓰기 큐로 직렬화한다. 큐 안에서 최신 설정과 `game-state` 키를 읽는다. 현재 미션·중복·리비전을 검증한 뒤 변경한 레코드를 한 번에 저장하고, 완료된 쓰기에만 성공을 응답한다. 오래된 요청에는 최신 스냅샷을 돌려준다. 초기화도 리비전을 증가시켜 초기화 전에 열린 조작이 뒤늦게 적용되는 것을 막는다. 기존 조회 메시지 분기와 응답 형식을 유지한다.
- [ ] `pnpm exec vitest run tests/unit/game tests/unit/lookup/message-handler.test.ts`와 `pnpm compile`을 실행한다.

## 3. 설정과 UI 시안 확인

**작업 파일** `lib/settings.ts`, `lib/options-page.ts`, `entrypoints/options/{index.html,main.ts}`, `wxt.config.ts`, `tests/unit/{settings,options-page}.test.ts`.

**UI 확인 시점** 브라우저 시안에서 돋보기 옆 `고르기`를 눌러 오른쪽 패널에 선택한 글을 보내고, 패널에서 `경험`의 `경` 고르기, 두 칸의 교체, `2/3` 성공 표시를 확인한다. 초성과 무관한 선택에서도 같은 버튼이 보이는지 확인한다. 시안은 예시 데이터로 채우고 화면이 확정되면 임시 HTML을 삭제한다.

- [ ] 설정 테스트에 `parseSettings({ showIcon: false, theme: 'dark' })` 결과는 기존 설정에 `gameEnabled: false`를 더한 값이라는 사례를 추가한다. 설정 화면에서 게임을 켰다가 끈 뒤에도 수집 기록 초기화 동작은 사용할 수 있게 하고, 초기화 확정 전에는 백그라운드 요청이 나가지 않는지 검사한다.
- [ ] `Settings`에 `gameEnabled: boolean`을 추가하고 기존 파서와 설정 저장 흐름을 사용한다. `미션 패널 열기`는 사용자 클릭에서 기존 `sidePanel` 기능으로 연결한다. 드래그 아이콘을 숨기면 수집 버튼도 가려진다는 설명, 그리고 게임을 꺼도 기록이 남고 초기화로 삭제된다는 설명을 설정에 적는다.
- [ ] `pnpm exec vitest run tests/unit/settings.test.ts tests/unit/options-page.test.ts`를 실행한다. 실제 Chromium에서 미션 패널 열기를 클릭해 Chrome의 사용자 동작 요건과 기존 우클릭 패널 동작을 확인한다.

## 4. 웹페이지에서 패널로 선택 전달

**작업 파일** `lib/game/{client,panel-selection}.ts`, `lib/content/controller.ts`, `entrypoints/{content,background}.ts`, `lib/ui/{overlay,styles}.ts`, `tests/unit/content/controller.test.ts`, `tests/unit/ui/overlay.test.ts`, `tests/unit/game/panel-selection.test.ts`.

`createGameClient(send)`는 `GameRequest`와 응답 형식을 검증하는 `request(message: GameRequest): Promise<GameResponse>`를 제공한다. 선택 전달 메시지 `GamePanelRequest = { type: 'game:open-selection'; text: string }`는 `createGamePanelSelectionHandler`에서 처리한다. `gamePanelSelectionKey(windowId: number)`의 세션 값은 `{ text: string; requestId: string }`이다. 같은 문자열을 다시 보내도 구분할 수 있게 클릭마다 `requestId`를 새로 만든다.

- [ ] 컨트롤러 테스트에서 게임이 꺼진 기존 선택, 게임 활성 상태의 `경제`, `경험`, `방문`, 편집 영역, 아이콘 숨김을 비교한다. 게임이 켜져 있으면 세 단어 모두 돋보기 옆에 같은 `고르기` 버튼이 보인다. 드래그로는 메시지가 나가지 않고 버튼을 눌렀을 때만 해당 선택 문자열이 패널로 전달되는지 확인한다.
- [ ] 기존 선택 스냅샷을 재사용해 돋보기와 높이를 맞춘 `고르기` 버튼을 배치한다. 사이드 패널 모양 아이콘과 `고르기`라는 글자를 함께 표시하고, 마우스를 올리면 `모을 단어나 글자 고르기`라고 안내한다. 클릭에서 `game:open-selection`을 바로 보내고, 패널 열기가 실패하면 해당 위치에서 다시 시도할 수 있게 한다. `Esc`와 연속 선택 뒤 도착한 이전 응답은 현재 UI에 반영하지 않는다.
- [ ] 백그라운드에서 메시지의 선택 길이와 `sender.tab.windowId`를 검사한다. 기존 우클릭 패널 열기처럼 사용자 동작을 유지하기 위해 비동기 대기 전에 `sidePanel.open({ windowId })`를 호출한다. 새 선택을 창별 세션 키에 쓰며 연속 클릭에서 마지막 선택을 표시한다. 열린 패널은 해당 키의 변경을 감지하고, 패널이 처음 열리면 세션 키의 현재 값을 읽는다. 창이 닫히거나 게임을 끄면 임시 선택을 지운다. 같은 문자열을 다시 보내도 패널이 미션을 표시하도록 확인한다.
- [ ] `pnpm exec vitest run tests/unit/content tests/unit/ui`와 `pnpm compile`을 실행한다.

## 5. 패널 조합판과 미션 전환

**작업 파일** `entrypoints/sidepanel/main.ts`, `lib/game/panel-view.ts`, `lib/sidepanel-view.ts`, `lib/ui/card.ts`, `tests/unit/game/panel-view.test.ts`, `tests/unit/sidepanel-view.test.ts`, `tests/unit/ui/card.test.ts`.

- [ ] 패널 테스트에 `slots: ['경', '제']`가 `경제` 미리보기로 보이고, 중복 상태에서는 `수집`이 비활성화되며, 정상 상태에서 클릭하면 현재 리비전으로 `game:collect-composition`을 보내는 사례를 만든다. 타 탭에서 상태가 바뀌어 `stale` 응답이 오면 최신 글자를 보여주고, 저장 실패 후에도 조합을 남기는지 확인한다.
- [ ] `선택한 글` 카드에서 `경제`를 받으면 `경제` 전체와 `경`·`제`를, `경험`을 받으면 `경`을 바로 표시한다. `방문`에는 선택할 대상이 없음을 안내한다. `getSelectionActions` 결과에 `단어 전체`, `ㄱ 칸`, `경 → 기`처럼 선택 효과를 함께 적고, 사용자가 후보를 눌렀을 때만 `game:collect-selection` 또는 `game:place-syllable`을 보낸다. 패널을 열 때 선택한 글 카드로 초점을 이동시키고 저장 전에는 진행도를 바꾸지 않는다.
- [ ] 직접 수집을 저장한 뒤 패널에서 `수집 완료 · 2/3`과 `뜻 보기`를 표시한다. 오류와 미션 갱신 필요는 해당 카드에서 알린다. 뜻 카드에 `CollectionNotice = { word: string; dictionaryUrl: string | null }`을 선택적으로 전달한다. 설명을 찾지 못하거나 재시도해도 같은 단어에는 수집 완료를 표시한다. 새 직접 찾기 검색에는 표시를 전달하지 않는다. 확인 가능한 공식 사전 링크를 표시한다.
- [ ] 미션 초성, `현재/목표` 진행도, 각 슬롯의 삭제, 합친 표제어의 미리보기, 최근 수집 기록을 표시한다. 최근 기록에는 `뜻 보기`를 제공한다. 조합 성공 알림을 보여주고 새 스냅샷의 빈 칸을 표시한다. 완료 상태에서만 다음 미션 동작을 제공하고, 칸에 글자가 있으면 전환 시 비워짐을 먼저 알린다. 두 번째 미션에는 전체 완료와 기록을 보여준다.
- [ ] 패널 시작 및 `storage.onChanged`의 게임 상태·설정 변경에서 스냅샷을 다시 읽는다. 이전 요청보다 최신 패널 상태가 우선하도록 리비전 또는 읽기 세대를 비교한다. 우클릭 뜻 찾기가 들어오면 기존 탭의 조회 화면을 우선한다. 사용자가 미션 화면에서 뜻을 열었을 때는 기존 카드 렌더러를 사용하고, 한 번의 클릭으로 미션 화면으로 돌아갈 수 있게 한다.
- [ ] `pnpm exec vitest run tests/unit/game/panel-view.test.ts tests/unit/sidepanel-view.test.ts`와 `pnpm compile`을 실행한다.

## 6. 실동작 검증과 공개 문서

**작업 파일** `e2e/game.spec.ts`, `e2e/fixtures.ts`, `README.md`, `PRIVACY.md`, `docs/store/listing.md`. 스토어 노출 화면을 바꾸는 경우 기존 스크립트로 스크린샷을 갱신한다.

- [ ] 기존 Chromium 확장 픽스처에 게임용 가짜 웹페이지와 응답을 추가한다. 선택 위치 검증에는 합성 메시지만 보내는 대신 `Range`로 선택한 뒤 기존 E2E의 마우스 이벤트를 사용한다. 직접 수집, 다른 탭에서 글자 담기와 교체, 조합 수집, `3/3` 완료, 다음 미션, 두 번째 미션 완료를 검증한다. 영속성은 동일 프로필에서 페이지와 패널을 다시 열어 자동 확인하고, 브라우저 재시작 후에도 남는지 실제 Chromium에서 확인한다.
- [ ] 고정된 조회 응답으로 백과 설명이 없는 카드에서도 `수집 완료`가 남는지 확인한다. E2E 네트워크 처리기에서 `/lookup`과 `/telemetry` 요청 수를 기록해 드래그·담기·수집 동안 증가하지 않고 뜻 보기 뒤 기존 경로만 호출되는지 확인한다. 같은 표제어를 두 탭에서 시도해 진행도가 한 번 증가하는지 확인한다.
- [ ] **실제 UI 확인** Chromium에 확장을 띄우고 좁은 화면, 밝은·어두운 테마, 글자 선택과 교체, `Esc`와 키보드 초점, 기존 PDF 우클릭 화면과 게임 패널 사이 전환을 살펴본다. 시안에서는 확인할 수 없는 선택 위치와 탭 사이 상태를 이 단계에서 확인한다.
- [ ] 공개 문서에 기기에 저장하는 단어와 조합, 비활성화와 초기화, 뜻 조회 때만 외부로 보내는 정보를 반영한다. 스토어 노출 화면이 변경되면 `pnpm store:images`를 실행하고 README 및 등록 이미지의 실제 화면을 확인한다.
- [ ] Node 22와 pnpm 12로 `pnpm format:check`, `pnpm lint`, `pnpm compile`, `pnpm test`, `pnpm test:e2e`를 실행한다. `WXT_LOOKUP_API_URL`을 지정해 배포 빌드의 manifest와 사전 자료 포함 여부를 확인한다. 외부 응답을 대체하는 E2E 결과와 배포 대상 Worker의 실동작 확인은 각각 기록한다. 실제 ZIP 제작과 스토어 제출은 요청이 있을 때 저장소 절차에 따라 진행한다.

사용자 검증은 두 수집 방식이 있는 빌드에서 진행한다. 평소 읽는 페이지를 이용해 첫 미션의 세 단어를 모으는 동안 글자 선택과 교체가 얼마나 필요한지, 성공 표시를 알아차리는지, 두 번째 미션을 시작하는지 관찰한다.
