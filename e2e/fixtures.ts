import { test as base, chromium, type BrowserContext, type Worker } from '@playwright/test';
import path from 'node:path';

const EXTENSION_PATH = path.resolve('.output/chrome-mv3-e2e');
export const ARTICLE_URL = 'https://example.test/article';

const ARTICLE_HTML = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>기사</title></head>
<body style="padding:40px;font-size:18px">
  <p>요즘 스타트업에서는 <span id="known">온보딩</span> 과정을 자동화하는 사례가 늘고 있다.</p>
  <p><span id="naver-known">인공지능</span> 기술을 살펴보자.</p>
  <p>젊은 세대 사이에서는 <span id="unknown">갓생</span> 이라는 말이 유행한다.</p>
  <p>주문 테이블에 행이 추가될 때마다 재고를 줄이도록 <span id="ambiguous">트리거</span> 기능을 걸어 두었다.</p>
  <p>프로젝트에서 <span id="task">Task</span>를 완료했다.</p>
  <p>여러 의미가 있는 <span id="many">다의어</span> 를 살펴본다.</p>
  <p>개발 과정에서 <span id="poc">POC</span> 를 확인했다.</p>
</body></html>`;

export const FRAME_HOST_URL = 'https://example.test/frame-host';

const FRAME_HOST_HTML = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>프레임 호스트</title></head>
<body><iframe src="https://example.test/frame-article" style="width:600px;height:300px"></iframe></body></html>`;

const FRAME_ARTICLE_HTML = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>프레임 기사</title></head>
<body style="padding:40px;font-size:18px"><span id="known">온보딩</span></body></html>`;

const SUMMARIES: Record<string, object> = {
  온보딩: {
    type: 'standard',
    title: '온보딩',
    extract: '온보딩은 신입 직원이 조직에 적응하도록 돕는 과정이다.',
    content_urls: {
      desktop: { page: 'https://ko.wikipedia.org/wiki/%EC%98%A8%EB%B3%B4%EB%94%A9' },
    },
  },
  트리거: {
    type: 'disambiguation',
    title: '트리거',
    extract: '트리거(Trigger)는 다음 뜻으로 쓰인다.',
    content_urls: {
      desktop: { page: 'https://ko.wikipedia.org/wiki/%ED%8A%B8%EB%A6%AC%EA%B1%B0' },
    },
  },
  '데이터베이스 트리거': {
    type: 'standard',
    title: '데이터베이스 트리거',
    extract: '데이터베이스 트리거는 테이블에 행이 추가되거나 바뀔 때 자동으로 실행되는 절차이다.',
    content_urls: { desktop: { page: 'https://ko.wikipedia.org/wiki/x' } },
  },
  방아쇠: {
    type: 'standard',
    title: '방아쇠',
    extract: '방아쇠는 총의 격발 장치이다.',
    content_urls: {
      desktop: { page: 'https://ko.wikipedia.org/wiki/%EB%B0%A9%EC%95%84%EC%87%A0' },
    },
  },
  '뜻 10': {
    type: 'standard',
    title: '뜻 10',
    extract: '열 번째 뜻의 상세 설명이다.',
    content_urls: { desktop: { page: 'https://ko.wikipedia.org/wiki/뜻_10' } },
  },
};

const PARSE_HTML = `<div class="mw-parser-output"><p>트리거(Trigger)는 다음 뜻으로 쓰인다.</p>
<div class="mw-heading mw-heading2"><h2 id="기본_의미">기본 의미</h2></div>
<ul><li>트리거는 총의 <a href="/wiki/%EB%B0%A9%EC%95%84%EC%87%A0" title="방아쇠">방아쇠</a>를 뜻하는 사격용어이다.</li></ul>
<div class="mw-heading mw-heading2"><h2 id="컴퓨터_과학">컴퓨터 과학</h2></div>
<ul><li><a href="/wiki/%EB%8D%B0%EC%9D%B4%ED%84%B0%EB%B2%A0%EC%9D%B4%EC%8A%A4_%ED%8A%B8%EB%A6%AC%EA%B1%B0" title="데이터베이스 트리거">데이터베이스 트리거</a></li></ul>
<div class="mw-heading mw-heading2"><h2 id="기업">기업</h2></div>
<ul><li><a href="/wiki/%ED%8A%B8%EB%A6%AC%EA%B1%B0_(%EC%95%A0%EB%8B%88%EB%A9%94%EC%9D%B4%EC%85%98_%EC%A0%9C%EC%9E%91%EC%82%AC)" title="트리거 (애니메이션 제작사)">트리거 (애니메이션 제작사)</a>: 일본의 애니메이션 제작사</li></ul>
<div class="mw-heading mw-heading2"><h2 id="사격">사격</h2></div>
<ul><li><a href="/wiki/%EB%B0%A9%EC%95%84%EC%87%A0" title="방아쇠">트리거</a>(trigger)는 총의 방아쇠를 가리킨다.</li></ul>
<div class="mw-heading mw-heading2"><h2 id="같이_보기">같이 보기</h2></div>
<ul><li><a href="/wiki/%EB%B0%A9%EC%95%84%EC%87%A0_(%EB%8F%99%EC%9D%8C%EC%9D%B4%EC%9D%98)" title="방아쇠 (동음이의)">방아쇠 (동음이의)</a></li></ul></div>`;

const PARSE: Record<string, object> = {
  트리거: {
    parse: {
      title: '트리거',
      pageid: 1,
      text: PARSE_HTML,
      links: [
        '방아쇠',
        '데이터베이스 트리거',
        '트리거 (애니메이션 제작사)',
        '방아쇠 (동음이의)',
      ].map((title) => ({ ns: 0, title, exists: true })),
    },
  },
};

const LINKED: Record<string, object> = {
  트리거: {
    query: {
      pages: {
        '2': {
          title: '데이터베이스 트리거',
          extract:
            '데이터베이스 트리거는 테이블에 행이 추가되거나 바뀔 때 자동으로 실행되는 절차이다.',
        },
        '3': { title: '트리거 (애니메이션 제작사)', extract: '일본의 애니메이션 제작사이다.' },
        '4': { title: '방아쇠', extract: '방아쇠는 총의 격발 장치이다.' },
      },
    },
  },
};

async function routeFakeNetwork(context: BrowserContext): Promise<void> {
  await context.route('https://lookup.example.test/telemetry', (route) =>
    route.fulfill({ status: 204 }),
  );
  await context.route('https://example.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: ARTICLE_HTML }),
  );
  // Playwright는 나중에 등록한 라우트를 먼저 적용하므로, 프레임 라우트는 위 와일드카드 뒤에 등록한다.
  await context.route(FRAME_HOST_URL, (route) =>
    route.fulfill({ contentType: 'text/html', body: FRAME_HOST_HTML }),
  );
  await context.route('https://example.test/frame-article', (route) =>
    route.fulfill({ contentType: 'text/html', body: FRAME_ARTICLE_HTML }),
  );
  await context.route('https://lookup.example.test/lookup**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('query') ?? '';
    if (query === 'POC')
      return route.fulfill({
        json: {
          status: 'found',
          source: 'wikidata',
          title: 'POC',
          extract: '',
          url: 'https://www.wikidata.org/w/index.php?search=POC',
          isDisambiguation: true,
          disambiguation: {
            basic: [],
            meanings: [
              {
                label: 'POC',
                description: '개념 증명',
                title: null,
                sourceUrl: 'https://www.wikidata.org/wiki/Q101',
              },
              {
                label: 'POC',
                description: '다른 분야의 약어',
                title: null,
                sourceUrl: 'https://www.wikidata.org/wiki/Q202',
              },
            ],
            candidates: [],
          },
        },
      });
    if (query === '인공지능')
      return route.fulfill({
        json: {
          status: 'found',
          source: 'naver',
          title: '인공지능',
          extract: '컴퓨터가 학습과 추론을 하는 기술',
          url: 'https://terms.naver.com/entry.naver?docId=1',
          isDisambiguation: false,
          alternatives: [
            {
              source: 'wikipedia',
              title: '인공지능',
              extract: '사람의 지능을 모방하는 기술',
              url: 'https://ko.wikipedia.org/wiki/인공지능',
              isDisambiguation: false,
            },
          ],
        },
      });
    if (query === '트리거')
      return route.fulfill({
        json: {
          status: 'found',
          source: 'wikipedia',
          title: '트리거',
          extract: '',
          url: 'https://ko.wikipedia.org/wiki/%ED%8A%B8%EB%A6%AC%EA%B1%B0',
          isDisambiguation: true,
          disambiguation: {
            basic: ['총의 방아쇠를 뜻하는 사격용어이다.'],
            meanings: [
              { label: '데이터베이스 트리거', title: '데이터베이스 트리거' },
              { label: '트리거 (애니메이션 제작사)', title: '트리거 (애니메이션 제작사)' },
              { label: '총의 방아쇠를 가리킨다', title: '방아쇠' },
            ],
            candidates: [
              {
                title: '데이터베이스 트리거',
                extract:
                  '데이터베이스 트리거는 테이블에 행이 추가되거나 바뀔 때 자동으로 실행되는 절차이다.',
                url: 'https://ko.wikipedia.org/wiki/x',
              },
              {
                title: '방아쇠',
                extract: '방아쇠는 총의 격발 장치이다.',
                url: 'https://ko.wikipedia.org/wiki/%EB%B0%A9%EC%95%84%EC%87%A0',
              },
            ],
          },
        },
      });
    if (query === 'Task')
      return route.fulfill({
        json: {
          status: 'found',
          source: 'wikipedia',
          title: '태스크 (동음이의)',
          extract: '',
          url: 'https://ko.wikipedia.org/wiki/태스크_(동음이의)',
          isDisambiguation: true,
          disambiguation: {
            basic: [],
            meanings: [
              { label: '태스크', description: '컴퓨팅에서의 명령 실행 문맥', title: '태스크' },
              { label: '태스크', description: '미국 드라마', title: '태스크 (드라마)' },
            ],
            candidates: [],
          },
        },
      });
    if (query === '다의어')
      return route.fulfill({
        json: {
          status: 'found',
          source: 'wikipedia',
          title: '다의어',
          extract: '',
          url: 'https://ko.wikipedia.org/wiki/다의어',
          isDisambiguation: true,
          disambiguation: {
            basic: [],
            meanings: Array.from({ length: 10 }, (_, index) => ({
              label: `뜻 ${index + 1}`,
              description: `${index + 1}번째 한국어 설명`,
              title: `뜻 ${index + 1}`,
            })),
            candidates: [],
          },
        },
      });
    const summary = SUMMARIES[query];
    if (summary)
      return route.fulfill({
        json: {
          status: 'found',
          source: 'wikipedia',
          title: query,
          extract: (summary as { extract: string }).extract,
          url: (summary as { content_urls: { desktop: { page: string } } }).content_urls.desktop
            .page,
          isDisambiguation: false,
        },
      });
    return route.fulfill({ json: { status: 'not_found' } });
  });
  await context.route('https://ko.wikipedia.org/api/rest_v1/page/summary/**', (route) => {
    const title = decodeURIComponent(
      new URL(route.request().url()).pathname.split('/').pop() ?? '',
    );
    const body = SUMMARIES[title];
    return body
      ? route.fulfill({ json: body })
      : route.fulfill({ status: 404, json: { type: 'not_found' } });
  });
  await context.route(/ko\.wikipedia\.org\/w\/api\.php/, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const title = params.get('titles') ?? '';
    if (params.get('action') === 'parse')
      return route.fulfill({ json: PARSE[params.get('page') ?? ''] ?? { parse: {} } });
    if (params.get('generator') === 'links')
      return route.fulfill({ json: LINKED[title] ?? { query: {} } });
    return route.fulfill({ json: { query: { search: [] } } });
  });
  // 정상 Worker 응답을 사용하는 기존 E2E에서는 불필요한 직접 위키백과 호출을 막는다.
  await context.route('https://ko.wikipedia.org/**', (route) => route.abort());
  await context.route('https://www.wikidata.org/wiki/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>위키데이터 원문</p>' }),
  );
  await context.route(/^https:\/\/(www\.google\.com|search\.naver\.com)\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>search</p>' }),
  );
}

export const test = base.extend<{
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
}>({
  // eslint-disable-next-line no-empty-pattern -- Playwright 픽스처는 첫 인자를 구조 분해 형태로 요구한다
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await routeFakeNetwork(context);
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')));
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
});

export const expect = test.expect;
