/**
 * analyzer.js 단위 테스트
 * 실행: node --test tests/analyzer.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../assets/analyzer.js');

function item(result, id) {
  return result.items.find((i) => i.id === id);
}

const GOOD_HTML = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<title>《테스트 북》 | 테스트출판</title>
<meta name="description" content="테스트출판이 펴낸 테스트 북. 청소년 교양서로 하루 20분이면 한 장을 읽습니다. 18,000원.">
<link rel="canonical" href="https://example.com/books/1">
<meta property="og:title" content="테스트 북">
<meta property="og:description" content="하루 20분 교양서">
<meta property="og:image" content="https://example.com/a.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"테스트출판"}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Book","name":"테스트 북"}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[]}</script>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>
</head><body>
<h1>테스트 북</h1>
${'<p>본문 문장입니다. 이 책은 청소년을 위한 교양서이고, 하루 이십 분이면 한 장을 읽습니다. 어려운 말은 그 자리에서 풀어 썼습니다.</p>'.repeat(30)}
</body></html>`;

test('채점표 합계는 100점', () => {
  const sum = A.RUBRIC.reduce((s, r) => s + r.weight, 0);
  assert.equal(sum, 100);
});

test('항목 ID가 중복되지 않는다', () => {
  const ids = A.RUBRIC.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('빈 껍데기(CSR)는 본문 0점 + 치명 결함으로 잡힌다', () => {
  const r = A.analyzeHtml({
    html: '<html><head><title>테스트</title><script src="/a.js"></script></head><body><div id="root"></div></body></html>',
    industry: 'book'
  });
  const body = item(r, 'body-text');
  assert.equal(body.earned, 0);
  assert.equal(body.critical, true);
  assert.match(body.detail, /빈 껍데기|본문 텍스트가 거의 없습니다/);
  assert.ok(r.score < 40, '점수는 40 미만이어야 한다: ' + r.score);
  assert.equal(r.top[0].id, 'body-text');
  assert.equal(r.grade, 'D');
});

test('잘 만든 페이지는 높은 점수를 받는다', () => {
  const r = A.analyzeHtml({
    html: GOOD_HTML,
    pageUrl: 'https://example.com/books/1',
    industry: 'book',
    crawlFiles: { robots: 'yes', sitemap: 'yes', llms: 'yes' }
  });
  assert.equal(item(r, 'body-text').status, 'pass');
  assert.equal(item(r, 'canonical').earned, 10);
  assert.equal(item(r, 'schema-core').earned, 6);
  assert.ok(r.score >= 90, '90점 이상이어야 한다: ' + r.score);
  assert.equal(r.grade, 'S');
});

test('noindex는 치명 결함으로 잡힌다', () => {
  const r = A.analyzeHtml({ html: '<html><head><meta name="robots" content="noindex,follow"><title>테스트 페이지 제목</title></head><body><h1>제목</h1><p>' + '본문 '.repeat(600) + '</p></body></html>', industry: 'content' });
  const idx = item(r, 'indexing');
  assert.equal(idx.earned, 0);
  assert.equal(idx.critical, true);
});

test('canonical이 다른 주소를 가리키면 감점', () => {
  const r = A.analyzeHtml({
    html: '<html><head><title>책 상세 페이지</title><link rel="canonical" href="https://example.com/"></head><body><h1>책</h1></body></html>',
    pageUrl: 'https://example.com/books/1',
    industry: 'book'
  });
  const c = item(r, 'canonical');
  assert.equal(c.earned, 3);
  assert.equal(c.status, 'fail');
  assert.match(c.detail, /다른 주소를 가리킵니다/);
});

test('페이지 주소를 주면 canonical 자기참조를 확인한다', () => {
  const r = A.analyzeHtml({
    html: '<html><head><title>책 상세 페이지</title><link rel="canonical" href="/books/1"></head><body><h1>책</h1></body></html>',
    pageUrl: 'https://example.com/books/1',
    industry: 'book'
  });
  assert.equal(item(r, 'canonical').earned, 10);
});

test('상대 경로 og:image는 경고', () => {
  const r = A.analyzeHtml({ html: '<html><head><title>페이지 제목 테스트</title><meta property="og:image" content="/img/a.jpg"></head><body></body></html>', industry: 'content' });
  const og = item(r, 'og-image');
  assert.equal(og.earned, 2);
  assert.equal(og.status, 'warn');
});

test('JSON-LD @graph 안의 유형도 읽는다', () => {
  const html = '<html><head><title>페이지 제목 테스트</title><script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'A' }, { '@type': 'FAQPage' }] }) +
    '</script></head><body></body></html>';
  const r = A.analyzeHtml({ html, industry: 'content' });
  assert.equal(item(r, 'schema-org').earned, 6);
  assert.equal(item(r, 'schema-faq').earned, 6);
});

test('깨진 JSON-LD는 오류로 기록하고 만점을 주지 않는다', () => {
  const html = '<html><head><title>페이지 제목 테스트</title><script type="application/ld+json">{ "@type": "Organization", }</script></head><body></body></html>';
  const r = A.analyzeHtml({ html, industry: 'content' });
  assert.ok(item(r, 'json-ld').earned <= 2);
  assert.ok(r.jsonLdErrors.length >= 1);
});

test('업종에 따라 핵심 스키마를 다르게 본다', () => {
  const html = '<html><head><title>페이지 제목 테스트</title><script type="application/ld+json">{"@type":"Product","name":"상품"}</script></head><body></body></html>';
  const asProduct = A.analyzeHtml({ html, industry: 'product' });
  const asBook = A.analyzeHtml({ html, industry: 'book' });
  assert.equal(item(asProduct, 'schema-core').earned, 6);
  assert.equal(item(asBook, 'schema-core').earned, 0);
});

test('확인하지 못한 크롤링 파일은 unknown으로 남고 0점 처리된다', () => {
  const r = A.analyzeHtml({ html: GOOD_HTML, pageUrl: 'https://example.com/books/1', industry: 'book' });
  assert.equal(item(r, 'robots').status, 'unknown');
  assert.equal(r.unknownCount, 3);
  assert.equal(r.unknownPoints, 10);
});

test('체크리스트 전부 "예"면 100점', () => {
  const answers = {};
  A.CHECKLIST.forEach((c) => { answers[c.id] = 'yes'; });
  const r = A.analyzeChecklist({ answers, industry: 'book' });
  assert.equal(r.score, 100);
  assert.equal(r.grade, 'S');
});

test('체크리스트 모름은 미확인으로 집계된다', () => {
  const answers = {};
  A.CHECKLIST.forEach((c) => { answers[c.id] = 'yes'; });
  answers.q12 = 'unknown';
  const r = A.analyzeChecklist({ answers, industry: 'book' });
  assert.equal(r.score, 90);
  assert.equal(r.unknownCount, 3);
  assert.equal(r.unknownPoints, 10);
});

test('본문 텍스트 추출은 script·style을 버린다', () => {
  const text = A.visibleText('<html><body><script>var a="본문아님";</script><style>.a{color:red}</style><h1>제목</h1><p>본문입니다.</p></body></html>');
  assert.equal(text, '제목 본문입니다.');
});

test('결과 요약문에 점수와 항목이 들어간다', () => {
  const r = A.analyzeHtml({ html: GOOD_HTML, pageUrl: 'https://example.com/books/1', industry: 'book' });
  const txt = A.toPlainText(r);
  assert.match(txt, /점수: \d+ \/ 100/);
  assert.match(txt, /먼저 고칠 것/);
  assert.match(txt, /크몽/);
});

test('빈 입력은 empty로 돌려준다', () => {
  const r = A.analyzeHtml({ html: '   ' });
  assert.equal(r.empty, true);
});

test('상위 3개는 치명 항목을 먼저 보여준다', () => {
  const r = A.analyzeHtml({
    html: '<html><head><meta name="robots" content="noindex"><title>x</title></head><body></body></html>',
    industry: 'content'
  });
  assert.equal(r.top.length, 3);
  assert.equal(r.top[0].critical, true);
});
