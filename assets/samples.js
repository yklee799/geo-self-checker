/*!
 * samples.js — "예시로 보기"에 쓰는 데모 HTML
 * 실제 사이트가 아니라 진단 결과를 보여 주기 위한 가상의 출판사(한결북스) 페이지입니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GEOSamples = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GOOD = [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8">',
    '<title>《천천히 읽는 세계사》 1권 | 한결북스</title>',
    '<meta name="description" content="한결북스가 펴낸 《천천히 읽는 세계사》 1권. 고대 문명부터 로마까지, 하루 20분씩 읽는 세계사 입문서. 18,000원, 전자책 동시 출간.">',
    '<link rel="canonical" href="https://han-gyeol.kr/books/1024">',
    '<meta property="og:title" content="《천천히 읽는 세계사》 1권 — 하루 20분 세계사 입문">',
    '<meta property="og:description" content="고대 문명부터 로마까지 3,000년을 30개 장으로. 중학생부터 성인까지 혼자 읽는 세계사.">',
    '<meta property="og:image" content="https://han-gyeol.kr/img/world-history-1.jpg">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"한결북스","url":"https://han-gyeol.kr","logo":"https://han-gyeol.kr/logo.png","telephone":"02-000-0000","sameAs":["https://blog.naver.com/hangyeolbooks","https://www.instagram.com/hangyeolbooks"]}</script>',
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Book","name":"천천히 읽는 세계사 1","author":{"@type":"Person","name":"김도현"},"isbn":"9791100001234","datePublished":"2026-10-20","inLanguage":"ko","numberOfPages":320,"publisher":{"@type":"Organization","name":"한결북스"},"offers":{"@type":"Offer","price":"18000","priceCurrency":"KRW","availability":"https://schema.org/InStock"}}</script>',
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"전자책도 있나요?","acceptedAnswer":{"@type":"Answer","text":"종이책과 같은 날 전자책도 출간했습니다."}},{"@type":"Question","name":"중학생이 읽을 수 있나요?","acceptedAnswer":{"@type":"Answer","text":"중학생부터 읽도록 썼습니다."}}]}</script>',
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"홈","item":"https://han-gyeol.kr/"},{"@type":"ListItem","position":2,"name":"도서","item":"https://han-gyeol.kr/books"},{"@type":"ListItem","position":3,"name":"천천히 읽는 세계사 1","item":"https://han-gyeol.kr/books/1024"}]}</script>',
    '</head>',
    '<body>',
    '<header><nav><a href="/">한결북스</a> <a href="/books">도서</a> <a href="/about">출판사 소개</a></nav></header>',
    '<main>',
    '<h1>천천히 읽는 세계사 1 — 고대 문명에서 로마까지</h1>',
    '<p>세계사는 외울 것이 많아서 어렵다고들 합니다. 이 책은 반대로 갑니다. 한 장에 한 사건, 하루 20분이면 한 장을 읽습니다. 서른 장을 넘기면 3,000년이 지나 있습니다.</p>',
    '<p>1권은 메소포타미아의 도시 국가부터 로마의 몰락까지 다룹니다. 연표를 외우게 하지 않고, 그때 사람들이 왜 그런 선택을 했는지에 집중했습니다. 중학생이 혼자 읽어도 막히지 않도록 어려운 말은 그 자리에서 풀어 썼습니다.</p>',
    '<h2>이 책을 만든 이유</h2>',
    '<p>한결북스는 2011년부터 청소년 교양서를 만들어 왔습니다. 현장에서 늘 같은 이야기를 들었습니다. 세계사 책은 두껍고, 읽다가 포기한다는 것입니다. 두꺼운 책을 얇게 줄이는 대신, 한 권을 얇게 나누기로 했습니다. 한 권에 한 시대, 한 장에 한 사건입니다.</p>',
    '<p>집필은 김도현 선생님이 맡았습니다. 고등학교에서 17년 동안 세계사를 가르쳤고, 지금은 교재를 만듭니다. 선생님은 원고를 쓸 때마다 "학생이 이 문장에서 멈추지 않을까"를 먼저 확인했습니다. 그래서 이 책에는 한 문장이 길게 이어지는 대목이 없습니다.</p>',
    '<h2>이런 분께 맞습니다</h2>',
    '<p>세계사가 늘 첫 장에서 멈추는 분, 아이에게 역사를 권하고 싶은데 어떤 책부터 줘야 할지 모르는 분, 뉴스에 나오는 국제 문제의 배경이 궁금한 분. 시험 대비용 요약집을 찾는 분께는 맞지 않습니다. 이 책에는 연표가 아니라 이야기가 있습니다.</p>',
    '<p>본문은 320쪽, 하루 20분씩 30일이면 한 번 다 읽습니다. 각 장 끝에는 그 시대를 한 장으로 정리한 지도가 하나씩 들어갑니다. 글만 읽고 지나가면 남지 않는 것이 있어서 지도를 붙였습니다.</p>',
    '<h2>차례</h2>',
    '<ul><li>1장 우루크의 벽돌 — 도시가 처음 생겼을 때</li><li>2장 함무라비의 법 — 글로 남긴 첫 약속</li><li>3장 나일의 달력 — 농사가 시간을 만들다</li><li>4장 아테네의 광장 — 처음으로 투표한 사람들</li><li>5장 로마의 길 — 제국을 이은 돌과 법</li><li>6장 마지막 황제 — 로마가 사라진 날</li></ul>',
    '<h2>가격과 구성</h2>',
    '<p>종이책 18,000원, 전자책 12,000원입니다. 종이책에는 시대별 지도 12장이 컬러로 들어가고, 전자책에는 확대해서 볼 수 있도록 지도 파일을 따로 넣었습니다. 두 판본 모두 부가세가 포함된 가격입니다.</p>',
    '<p>2권은 내년 봄에 나옵니다. 근대에서 현대까지, 이번에는 혁명과 전쟁이 중심입니다. 1권을 읽고 2권을 기다리는 분들이 계셔서 예약 판매를 준비하고 있습니다. 소식은 출판사 소식란과 뉴스레터로 먼저 알립니다.</p>',
    '<h2>먼저 읽은 분들</h2>',
    '<p>"아이가 중2인데 사흘 만에 다 읽었습니다. 다음 권이 언제 나오냐고 묻습니다." — 서점 구매 후기</p>',
    '<p>"연표가 없어서 처음엔 불안했는데, 읽고 나니 흐름이 남습니다. 출근길에 한 장씩 읽었습니다." — 독자 메일</p>',
    '<h2>교재로 쓰시는 분들</h2>',
    '<p>학교와 도서관에서 이 책을 함께 읽는 경우가 늘었습니다. 한 장이 짧아서 수업 한 시간에 두 장을 읽고 이야기하기에 맞습니다. 지도가 장마다 있어서, 읽고 나서 지도 위에 이름을 붙이는 활동을 하시는 선생님도 있습니다.</p>',
    '<p>독서 모임에서는 한 주에 두 장씩 읽고 만나는 방식을 권합니다. 열다섯 주면 1권이 끝납니다. 모임에서 나온 질문은 출판사로 보내 주시면 저자가 답을 적어 드립니다. 지금까지 열두 모임과 그렇게 했습니다.</p>',
    '<h2>책을 고르실 때</h2>',
    '<p>비슷한 책으로 두꺼운 세계사 통사가 있습니다. 시간이 넉넉하고 한 번에 흐름을 잡고 싶은 분께는 그쪽이 낫습니다. 이 책은 출퇴근길이나 잠들기 전처럼 짧게 읽는 시간을 가정합니다. 대신 읽는 동안 멈추지 않는 것을 목표로 했습니다.</p>',
    '<p>전자책은 스마트폰 화면에 맞춰 글자 크기와 줄 간격을 조정했습니다. 지도는 두 손가락으로 확대할 수 있고, 각 장 첫머리에 그 장의 시대를 한눈에 보는 짧은 연표가 들어갑니다.</p>',
    '<p>종이책은 손에 들고 다니기 좋은 판형으로 만들었습니다. 가방에 넣고 다니면서 한 장씩 읽기 좋은 크기입니다. 표지에는 책의 첫 장면인 우루크의 벽돌을 그린 그림을 썼습니다.</p>',
    '<h2>만든 사람들</h2>',
    '<p>기획 한결북스 편집부, 글 김도현, 지도 이서윤, 교정 김민아. 2025년 가을에 기획을 시작해 2026년 10월에 첫 인쇄를 찍었습니다. 초판 3,000부입니다.</p>',
    '<h2>자주 묻는 질문</h2>',
    '<p>전자책도 있나요? 네, 종이책과 같은 날 출간했습니다. 교보문고·예스24·리디에서 살 수 있습니다.</p>',
    '<p>아이가 중학생인데 읽을 수 있을까요? 중학생부터 읽도록 썼습니다. 초등 고학년이 읽어도 어렵지 않다는 서점 후기가 있습니다.</p>',
    '<p>환불은 어떻게 되나요? 종이책은 받은 날부터 7일 안에, 전자책은 열람 전에만 환불됩니다.</p>',
    '</main>',
    '<footer><p>한결북스 · 서울 마포구 · 사업자등록번호 000-00-00000</p></footer>',
    '</body>',
    '</html>'
  ].join('\n');

  var MID = [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8">',
    '<title>출판사 소개 | 한결북스</title>',
    '<meta name="description" content="한결북스는 2011년에 문을 연 출판사입니다. 청소년 교양서와 인문서를 만들고, 40종을 펴냈습니다. 원고 투고와 제작 문의를 받습니다.">',
    '<meta property="og:title" content="한결북스 — 청소년 교양서를 만드는 출판사">',
    '<meta property="og:description" content="2011년부터 청소년 교양서와 인문서를 만들어 왔습니다.">',
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"한결북스"}</script>',
    '</head>',
    '<body>',
    '<h1>한결북스</h1>',
    '<p>한결북스는 2011년에 문을 연 출판사입니다. 청소년 교양서와 인문서를 냅니다. 지금까지 40종을 펴냈고, 그중 절반이 세계사와 철학입니다. 책을 고를 때 가장 중요하게 보는 것은 "끝까지 읽히는가"입니다.</p>',
    '<p>좋은 내용도 끝까지 읽히지 않으면 독자에게 남지 않습니다. 그래서 원고를 받으면 편집자가 먼저 두 번 읽고, 멈추는 지점을 표시합니다. 그 지점을 저자와 함께 고치는 일이 편집의 절반입니다.</p>',
    '<h2>하는 일</h2>',
    '<p>기획부터 편집, 디자인, 인쇄까지 직접 맡습니다. 전자책 제작과 유통도 함께 합니다. 종이책을 낸 뒤 전자책으로 다시 만들 때, 지도나 도표를 다시 그리는 작업까지 포함합니다.</p>',
    '<p>강의와 원고를 쓰는 분들이 책을 내고 싶다고 연락을 주시면, 먼저 원고를 읽고 의견을 드립니다. 책으로 내는 것이 맞지 않으면 그렇게 말씀드립니다. 그 편이 서로에게 낫습니다.</p>',
    '<p>책을 낼 때는 독자를 먼저 정합니다. 중학생인지, 학부모인지, 교사인지에 따라 같은 내용도 쓰는 방식이 달라집니다. 정하지 않고 쓰면 누구에게도 맞지 않는 글이 됩니다.</p>',
    '<p>디자인은 외부 디자이너 두 분과 함께 합니다. 표지 시안은 세 번 받고, 서점에서 멀리서도 알아볼 수 있는지를 기준으로 고릅니다. 인쇄는 파주와 안성의 인쇄소를 씁니다.</p>',
    '<p>지난해에는 청소년 철학 시리즈를 시작했습니다. 3권까지 나왔고 내년에 4권이 나옵니다. 세계사 시리즈는 2권을 준비하고 있습니다.</p>',
    '<h2>연락</h2>',
    '<p>문의는 이메일로 받습니다. 원고 투고도 같은 주소로 보내 주세요. 답장은 보통 사흘 안에 드립니다. 출판사 주소는 서울 마포구이고, 방문 상담은 미리 약속을 잡아 주시면 됩니다.</p>',
    '</body>',
    '</html>'
  ].join('\n');

  var SHELL = [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8">',
    '<title>한결북스</title>',
    '<script src="/static/js/main.4f2a1c.js" defer></script>',
    '</head>',
    '<body>',
    '<div id="root"></div>',
    '<noscript>이 사이트를 보려면 자바스크립트를 켜 주세요.</noscript>',
    '</body>',
    '</html>'
  ].join('\n');

  return { good: GOOD, mid: MID, shell: SHELL };
});
