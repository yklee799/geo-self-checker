/*!
 * geo-analyzer.js — AI 검색(GEO) 자가진단 엔진
 * ------------------------------------------------------------------
 * 외부 의존성 없음. 브라우저(window.GeoAnalyzer)와 Node(module.exports)
 * 양쪽에서 같은 코드로 돌아갑니다. 입력한 HTML은 이 파일 밖으로 나가지 않습니다.
 *
 *   GeoAnalyzer.analyzeHtml({ html, pageUrl, industry, crawlFiles })
 *   GeoAnalyzer.analyzeChecklist({ answers, industry, pageUrl })
 *   GeoAnalyzer.INDUSTRIES · RUBRIC · CHECKLIST · gradeOf(score)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GeoAnalyzer = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------------------------------------------------------
   * 1. 업종 정의 — 업종마다 기대하는 핵심 스키마가 다릅니다.
   * ------------------------------------------------------------- */
  var INDUSTRIES = {
    book: {
      label: '출판사 · 도서 판매',
      coreLabel: 'Book',
      coreTypes: ['book', 'bookseries', 'chapter', 'publicationissue'],
      coreExample: 'Book',
      coreFix: '책 상세마다 Book 스키마를 넣고 isbn·author·datePublished·offers(가격)를 채우세요. 가격이 화면에 있는데 스키마에 없으면 AI는 "얼마예요"에 답할 근거를 스스로 버린 셈입니다.'
    },
    product: {
      label: '쇼핑몰 · 스마트스토어',
      coreLabel: 'Product',
      coreTypes: ['product', 'productgroup', 'offer', 'itemlist'],
      coreExample: 'Product',
      coreFix: '상품 상세마다 Product 스키마를 넣고 image·description·brand·offers(price, availability)를 채우세요. 가격과 재고가 스키마에 있어야 AI가 "얼마인가요"에 답합니다.'
    },
    service: {
      label: '서비스 · 학원 · 매장',
      coreLabel: 'Service / LocalBusiness',
      coreTypes: ['service', 'localbusiness', 'restaurant', 'store', 'educationalorganization', 'course', 'professionalservice', 'medicalbusiness'],
      coreExample: 'Service',
      coreFix: '서비스 페이지마다 Service 스키마를, 매장·학원은 LocalBusiness(주소·전화·영업시간)를 넣으세요. 지역 질문("○○ 근처 학원")의 답 근거가 됩니다.'
    },
    content: {
      label: '콘텐츠 · 블로그 · 회사 소개',
      coreLabel: 'Article / BlogPosting / WebApplication',
      coreTypes: ['article', 'blogposting', 'newsarticle', 'techarticle', 'report', 'howto', 'webapplication', 'softwareapplication'],
      coreExample: 'Article 또는 WebApplication',
      coreFix: '글마다 Article 또는 BlogPosting 스키마를 넣고 headline·datePublished·dateModified·author를 채우세요. 도구·서비스 화면이면 WebApplication이 맞습니다. AI는 최신 글과 작성자를 근거로 인용합니다.'
    }
  };

  /* ---------------------------------------------------------------
   * 2. 채점표 — 합계 100점
   * ------------------------------------------------------------- */
  var RUBRIC = [
    { id: 'body-text',   cat: 'content', weight: 18, critical: true,  title: '크롤러가 읽는 본문' },
    { id: 'title',       cat: 'content', weight: 5,  critical: false, title: '페이지 제목(title)' },
    { id: 'h1',          cat: 'content', weight: 3,  critical: false, title: 'h1 제목' },
    { id: 'indexing',    cat: 'content', weight: 4,  critical: true,  title: '검색엔진 색인 허용' },
    { id: 'canonical',   cat: 'meta',    weight: 10, critical: true,  title: 'canonical 자기 주소' },
    { id: 'meta-desc',   cat: 'meta',    weight: 8,  critical: false, title: '메타 설명' },
    { id: 'og-title',    cat: 'meta',    weight: 5,  critical: false, title: 'og:title' },
    { id: 'og-desc',     cat: 'meta',    weight: 5,  critical: false, title: 'og:description' },
    { id: 'og-image',    cat: 'meta',    weight: 4,  critical: false, title: 'og:image' },
    { id: 'json-ld',     cat: 'schema',  weight: 6,  critical: false, title: 'JSON-LD 구조화 데이터' },
    { id: 'schema-org',  cat: 'schema',  weight: 6,  critical: false, title: 'Organization 스키마' },
    { id: 'schema-faq',  cat: 'schema',  weight: 6,  critical: false, title: 'FAQPage 스키마' },
    { id: 'schema-core', cat: 'schema',  weight: 6,  critical: false, title: '업종 핵심 스키마' },
    { id: 'schema-bc',   cat: 'schema',  weight: 4,  critical: false, title: 'BreadcrumbList 스키마' },
    { id: 'robots',      cat: 'files',   weight: 4,  critical: false, title: 'robots.txt' },
    { id: 'sitemap',     cat: 'files',   weight: 3,  critical: false, title: 'sitemap.xml' },
    { id: 'llms',        cat: 'files',   weight: 3,  critical: false, title: 'llms.txt' }
  ];

  var CATEGORIES = [
    { id: 'content', label: '본문·색인' },
    { id: 'meta',    label: '메타·공유' },
    { id: 'schema',  label: '구조화 데이터' },
    { id: 'files',   label: '크롤링 안내' }
  ];

  // 체크리스트(1분 모드) — 12문항, 문항 하나가 여러 항목을 대표합니다.
  var CHECKLIST = [
    { id: 'q1',  items: ['body-text'],                 weight: 18, q: '페이지 소스 보기(Ctrl+U)를 했을 때, 본문 글자가 2,000자 이상 보이나요?' },
    { id: 'q2',  items: ['title', 'h1'],               weight: 8,  q: '탭 제목(title)이 페이지마다 다르고, h1이 하나씩 있나요?' },
    { id: 'q3',  items: ['indexing'],                  weight: 4,  q: '소스에 noindex(검색 제외) 설정이 없나요?' },
    { id: 'q4',  items: ['canonical'],                 weight: 10, q: 'canonical 태그가 그 페이지의 주소를 가리키나요?' },
    { id: 'q5',  items: ['meta-desc'],                 weight: 8,  q: 'meta description이 50~160자로 페이지마다 다르게 들어 있나요?' },
    { id: 'q6',  items: ['og-title', 'og-desc'],       weight: 10, q: 'og:title과 og:description이 들어 있나요?' },
    { id: 'q7',  items: ['og-image'],                  weight: 4,  q: 'og:image가 https로 시작하는 절대 주소인가요?' },
    { id: 'q8',  items: ['json-ld'],                   weight: 6,  q: '소스에 application/ld+json 스크립트가 있나요?' },
    { id: 'q9',  items: ['schema-org'],                weight: 6,  q: 'Organization(회사·상호) 스키마가 있나요?' },
    { id: 'q10', items: ['schema-faq'],                weight: 6,  q: 'FAQPage 스키마가 있나요?' },
    { id: 'q11', items: ['schema-core', 'schema-bc'],  weight: 10, q: '업종 핵심 스키마(Book·Product·Service)와 BreadcrumbList가 있나요?' },
    { id: 'q12', items: ['robots', 'sitemap', 'llms'], weight: 10, q: 'robots.txt · sitemap.xml · llms.txt를 갖추고 있나요?' }
  ];

  /* ---------------------------------------------------------------
   * 3. HTML 파싱 도구 (정규식 기반 — 브라우저·Node 동일 동작)
   * ------------------------------------------------------------- */
  var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

  function decodeEntities(s) {
    if (!s) return '';
    return String(s)
      .replace(/&#(\d+);/g, function (_, n) { return safeChar(parseInt(n, 10)); })
      .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return safeChar(parseInt(n, 16)); })
      .replace(/&([a-z]+);/gi, function (m, name) {
        var key = name.toLowerCase();
        return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : m;
      });
  }

  function safeChar(code) {
    try { return String.fromCodePoint(code); } catch (e) { return ' '; }
  }

  function parseAttrs(tag) {
    var attrs = {};
    var body = String(tag).replace(/^<\s*\/?\s*[a-zA-Z0-9:_-]+/, '').replace(/\/?>$/, '');
    var re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    var m;
    while ((m = re.exec(body))) {
      var name = m[1].toLowerCase();
      if (name === '/') continue;
      var val = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
      if (!Object.prototype.hasOwnProperty.call(attrs, name)) attrs[name] = decodeEntities(val).trim();
    }
    return attrs;
  }

  function collectMeta(html) {
    var out = { names: {}, props: {}, httpEquiv: {} };
    var re = /<meta\b[^>]*>/gi, m;
    while ((m = re.exec(html))) {
      var a = parseAttrs(m[0]);
      var key = (a.name || a.property || a.itemprop || '').toLowerCase().trim();
      if (!key) continue;
      var content = a.content !== undefined ? a.content : '';
      if (a.property) { if (!(key in out.props)) out.props[key] = content; }
      else { if (!(key in out.names)) out.names[key] = content; }
      if (a['http-equiv'] && !(a['http-equiv'] in out.httpEquiv)) out.httpEquiv[a['http-equiv'].toLowerCase()] = content;
    }
    return out;
  }

  function getTitle(html) {
    var m = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return m ? decodeEntities(m[1]).replace(/\s+/g, ' ').trim() : '';
  }

  function getCanonical(html) {
    var re = /<link\b[^>]*>/gi, m;
    while ((m = re.exec(html))) {
      var a = parseAttrs(m[0]);
      var rel = (a.rel || '').toLowerCase();
      if (rel.split(/\s+/).indexOf('canonical') !== -1) return a.href || '';
    }
    return null; // 태그 자체가 없음
  }

  function countTag(html, tag) {
    var m = String(html).match(new RegExp('<' + tag + '\\b', 'gi'));
    return m ? m.length : 0;
  }

  function visibleText(html) {
    var body = String(html);
    var bm = body.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    if (bm) body = bm[1];
    body = body
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ');
    // block 요소는 띄어쓰기로 끊어 단어가 붙지 않게 합니다.
    body = body.replace(/<\/?(p|div|li|h[1-6]|tr|td|th|section|article|header|footer|nav|br|option|label)\b[^>]*>/gi, ' ');
    body = body.replace(/<[^>]+>/g, ' ');
    return decodeEntities(body).replace(/[\s\u200b\u00a0]+/g, ' ').trim();
  }

  function collectJsonLd(html) {
    var types = [], blocks = 0, errors = [], nodes = 0;
    var re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi, m;
    while ((m = re.exec(html))) {
      blocks += 1;
      var raw = String(m[1]).replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '').replace(/^\s*<!--|-->\s*$/g, '').trim();
      if (!raw) { errors.push('빈 스크립트'); continue; }
      try {
        walkJson(JSON.parse(raw));
      } catch (e) {
        errors.push(String((e && e.message) || e).slice(0, 90));
      }
    }
    function walkJson(node) {
      if (!node) return;
      if (Array.isArray(node)) { node.forEach(walkJson); return; }
      if (typeof node !== 'object') return;
      nodes += 1;
      var t = node['@type'];
      if (t) {
        (Array.isArray(t) ? t : [t]).forEach(function (v) {
          if (typeof v === 'string' && types.indexOf(v.toLowerCase()) === -1) types.push(v.toLowerCase());
        });
      }
      if (node['@graph']) walkJson(node['@graph']);
      if (node.mainEntity) walkJson(node.mainEntity);
    }
    return { blocks: blocks, types: types, errors: errors, nodes: nodes };
  }

  function hasAnyType(types, list) {
    for (var i = 0; i < types.length; i += 1) {
      if (list.indexOf(types[i]) !== -1) return true;
    }
    return false;
  }

  function cleanUrl(u) {
    return String(u || '').trim().replace(/\s+/g, '');
  }

  function normalizeForCompare(u, base) {
    try {
      var url = new URL(u, base || undefined);
      var path = url.pathname.replace(/\/+$/, '') || '/';
      return (url.hostname.replace(/^www\./, '') + path + (url.search || '')).toLowerCase();
    } catch (e) {
      return null;
    }
  }

  function escapeForSnippet(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }
  void escapeForSnippet;

  /* ---------------------------------------------------------------
   * 4. 항목별 문구 · 고치는 법
   * ------------------------------------------------------------- */
  function buildItems(ctx) {
    var it = ctx.industry;
    var pageUrl = ctx.pageUrl;
    var siteUrl = ctx.siteUrl || 'https://내주소';
    var T = {
      'body-text': {
        q: '페이지 소스 보기(Ctrl+U)에서 본문 글자가 2,000자 이상 보이나요?',
        why: '챗GPT·퍼플렉시티·네이버는 자바스크립트를 실행하지 않거나 아주 늦게 실행합니다. 서버가 보낸 HTML에 본문이 없으면, 화면에 아무리 잘 보여도 검색과 AI에게는 빈 페이지입니다.',
        fix: '서버가 HTML을 보낼 때 본문을 함께 보내야 합니다(SSR·프리렌더). 리액트·뷰로 만든 사이트는 Next.js 같은 서버 렌더링이나 프리렌더가 필요하고, 카페24·워드프레스·그누보드는 대개 이미 서버 렌더링입니다. 설정 한 줄로 끝나는 경우도 많으니 개발자에게 "봇이 받는 HTML에 본문이 있나"부터 물어보세요.'
      },
      'title': {
        q: '탭 제목이 페이지마다 다르고 10~60자로 들어 있나요?',
        why: 'AI 검색은 페이지 제목을 문서의 주제로 씁니다. 모든 페이지가 같은 제목이면 어느 페이지가 무엇인지 구분되지 않습니다.',
        fix: '페이지마다 "무엇을 파는지 + 누구를 위한 것인지"를 넣으세요. 예: 《즐거운 지혜》 니체 | 유아이북스.',
        snippet: '<title>《책 제목》 | 회사명</title>'
      },
      'h1': {
        q: '페이지마다 h1이 하나씩 있나요?',
        why: 'h1은 그 페이지의 대표 제목입니다. AI는 h1과 소제목(h2)을 목차처럼 읽습니다.',
        fix: '한 페이지에 h1 하나. 로고나 회사명만 넣기보다 "이 페이지가 파는 것"을 넣으면 클릭과 인용이 같이 늘어납니다.'
      },
      'indexing': {
        q: '소스에 noindex(검색 제외)가 없나요?',
        why: 'noindex가 있으면 구글·네이버가 페이지를 검색 결과에서 뺍니다. AI 검색도 대개 이 색인을 거치기 때문에, 이 한 줄이 있으면 나머지 점수는 의미가 없습니다.',
        fix: '검수용·임시 페이지가 아니라면 <meta name="robots" content="noindex"> 를 지우세요. 개발·스테이징 사이트에서 그대로 올라온 경우가 흔합니다.',
        snippet: '<!-- 지울 것 -->\n<meta name="robots" content="noindex">'
      },
      'canonical': {
        q: 'canonical이 그 페이지의 주소를 가리키나요?',
        why: 'canonical은 "이 페이지의 원본은 여기"라고 검색엔진에 선언하는 태그입니다. 전부 홈을 가리키면 검색엔진은 모든 페이지를 홈의 복사본으로 보고, 상세 페이지가 각각 검색에 걸리지 않습니다.',
        fix: '페이지마다 자기 주소를 넣으세요. 추적 파라미터(?utm_source=...)와 세션 값은 뺀 주소가 좋습니다.',
        snippet: '<link rel="canonical" href="{PAGE_URL}">'
      },
      'meta-desc': {
        q: 'meta description이 50~160자로 페이지마다 다르게 들어 있나요?',
        why: 'AI가 답을 만들 때 인용하는 문장 후보입니다. 없으면 페이지 첫 부분을 기계적으로 잘라 쓰기 때문에, 소개 문구나 메뉴 이름이 인용됩니다.',
        fix: '고객이 실제로 검색할 말을 넣어 한두 문장. 대상·가격·차별점이 들어가면 인용 확률이 올라갑니다.',
        snippet: '<meta name="description" content="50~160자. 이 페이지가 누구에게 무엇을 주는지 한두 문장으로.">'
      },
      'og-title': {
        q: 'og:title이 들어 있나요?',
        why: '공유 카드와 AI 요약에 쓰이는 제목입니다. 비어 있으면 링크만 덩그러니 붙어 클릭이 줄어듭니다.',
        fix: '페이지 제목과 같아도 되지만, 공유 화면에서 읽히도록 조금 더 사람 말로 쓰세요.',
        snippet: '<meta property="og:title" content="공유될 때 보일 제목">'
      },
      'og-desc': {
        q: 'og:description이 들어 있나요?',
        why: '카카오톡·문자·SNS 공유 카드의 두 줄 설명입니다. 여기가 비면 공유할 때 회사 소개나 저작권 문구가 대신 나옵니다.',
        fix: '한두 문장(약 80자). 가격이나 혜택 한 가지를 넣으면 반응이 다릅니다.',
        snippet: '<meta property="og:description" content="공유 카드에 보일 한두 문장">'
      },
      'og-image': {
        q: 'og:image가 https로 시작하는 절대 주소인가요?',
        why: '공유 카드 이미지가 클릭률을 좌우합니다. 상대 경로(/img.png)는 페이스북·링크드인·일부 메신저에서 깨지는 경우가 있습니다.',
        fix: '1200×630 크기, 절대 주소로 넣으세요.',
        snippet: '<meta property="og:image" content="https://내주소/share.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">'
      },
      'json-ld': {
        q: '소스에 application/ld+json 스크립트가 있나요?',
        why: '구조화 데이터는 기계가 읽는 사업 정보입니다. 없으면 AI는 화면 글자만 보고 추측합니다. 추측은 경쟁사 이름으로 채워지기 쉽습니다.',
        fix: '본문 맨 아래에 script 한 덩어리부터 넣으세요. Organization과 페이지 유형 스키마를 함께 넣으면 됩니다.',
        snippet: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "회사명",\n  "url": "https://내주소"\n}\n</script>'
      },
      'schema-org': {
        q: 'Organization(회사·상호) 스키마가 있나요?',
        why: '상호·주소·SNS를 묶어 AI가 "이 브랜드가 무엇인지" 알게 합니다. "○○는 어디 있는 회사야?" 같은 브랜드 질문의 답 근거가 됩니다.',
        fix: '이름·주소·전화·sameAs(블로그·인스타·유튜브 주소)를 채우세요. 푸터에만 있는 정보를 스키마로 옮기는 일입니다.',
        snippet: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "회사명",\n  "url": "https://내주소",\n  "logo": "https://내주소/logo.png",\n  "telephone": "02-000-0000",\n  "address": { "@type": "PostalAddress", "addressLocality": "서울", "streetAddress": "도로명 주소" },\n  "sameAs": ["https://blog.naver.com/...", "https://www.instagram.com/..."]\n}\n</script>'
      },
      'schema-faq': {
        q: 'FAQPage 스키마가 있나요?',
        why: 'AI 검색이 가장 좋아하는 형태가 질문과 답입니다. 페이지 아래에 FAQ를 이미 써 두었는데 스키마만 없다면, 그 내용은 AI에게 거의 보이지 않습니다.',
        fix: '화면에 실제로 보이는 질문·답만 옮겨 담으세요. 화면에 없는 내용을 넣으면 검색엔진 규정 위반입니다.',
        snippet: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [\n    {\n      "@type": "Question",\n      "name": "배송은 얼마나 걸리나요?",\n      "acceptedAnswer": { "@type": "Answer", "text": "결제 후 1~2일 안에 출고됩니다." }\n    }\n  ]\n}\n</script>'
      },
      'schema-core': {
        q: (it.label || '') + '에 맞는 대표 스키마가 있나요?',
        why: 'AI가 "가격이 얼마인가요", "저자가 누구인가요" 같은 질문에 답하려면 그 정보가 스키마 안에 있어야 합니다. 화면에만 있으면 절반은 버리는 셈입니다.',
        fix: it.coreFix,
        snippet: CORE_SNIPPETS[ctx.industryKey] || CORE_SNIPPETS.content
      },
      'schema-bc': {
        q: 'BreadcrumbList(경로) 스키마가 있나요?',
        why: '홈 › 도서 › 이 책처럼 사이트 구조를 알려 줍니다. 검색 결과에 경로가 표시되고, AI가 상위 주제를 이해하는 데도 쓰입니다.',
        fix: '화면의 빵부스러기 메뉴를 그대로 스키마로 옮기면 됩니다.',
        snippet: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "BreadcrumbList",\n  "itemListElement": [\n    { "@type": "ListItem", "position": 1, "name": "홈", "item": "https://내주소/" },\n    { "@type": "ListItem", "position": 2, "name": "도서", "item": "https://내주소/books" }\n  ]\n}\n</script>'
      },
      'robots': {
        q: 'robots.txt가 있고 GPTBot·ClaudeBot·PerplexityBot을 막지 않나요?',
        why: 'AI 크롤러를 막아 두면 아무리 잘 써도 읽히지 않습니다. 보안 플러그인이나 호스팅 기본 설정이 조용히 막아 둔 경우가 많습니다.',
        fix: '루트의 /robots.txt를 열어 확인하세요. 막는 규칙이 없다면 아래처럼 두 줄이면 충분합니다.',
        snippet: 'User-agent: *\nAllow: /\n\nSitemap: https://내주소/sitemap.xml'
      },
      'sitemap': {
        q: 'sitemap.xml이 있나요?',
        why: '새 페이지와 새 책을 검색엔진에 빨리 알리는 통로입니다. 없으면 발견이 몇 주 늦어집니다.',
        fix: '/sitemap.xml 주소를 만들고 robots.txt에 한 줄 적으세요. 카페24·워드프레스는 대개 자동 생성됩니다.',
        snippet: 'Sitemap: https://내주소/sitemap.xml'
      },
      'llms': {
        q: '/llms.txt 파일을 두고 있나요?',
        why: 'AI에게 "우리 사이트의 핵심 페이지는 이것"이라고 알려 주는 제안 표준입니다. 아직 선택 사항이지만, 붙여 두면 손해가 없고 AI 크롤러가 사이트 구조를 빠르게 파악합니다.',
        fix: '루트에 /llms.txt를 만들고 제목·한 줄 소개·주요 페이지 링크를 적으세요.',
        snippet: '# 회사명\n> 한 줄 소개\n\n## 주요 페이지\n- [도서 목록](https://내주소/books): 출간 도서 전체\n- [전자책 제작](https://내주소/ebook): 제작·유통 안내'
      }
    };
    return T;
  }

  var CORE_SNIPPETS = {
    book: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Book",\n  "name": "책 제목",\n  "author": { "@type": "Person", "name": "저자" },\n  "isbn": "9791100000000",\n  "datePublished": "2026-01-05",\n  "inLanguage": "ko",\n  "publisher": { "@type": "Organization", "name": "출판사명" },\n  "offers": { "@type": "Offer", "price": "18000", "priceCurrency": "KRW", "availability": "https://schema.org/InStock" }\n}\n</script>',
    product: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Product",\n  "name": "상품명",\n  "image": ["https://내주소/상품.jpg"],\n  "description": "상품 설명",\n  "brand": { "@type": "Brand", "name": "브랜드" },\n  "offers": { "@type": "Offer", "price": "29000", "priceCurrency": "KRW", "availability": "https://schema.org/InStock", "url": "https://내주소/상품" }\n}\n</script>',
    service: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Service",\n  "name": "서비스명",\n  "provider": { "@type": "Organization", "name": "상호" },\n  "areaServed": "KR",\n  "offers": { "@type": "Offer", "price": "150000", "priceCurrency": "KRW" }\n}\n</script>',
    content: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Article",\n  "headline": "글 제목",\n  "datePublished": "2026-01-05",\n  "dateModified": "2026-01-05",\n  "author": { "@type": "Person", "name": "작성자" },\n  "publisher": { "@type": "Organization", "name": "회사명" }\n}\n</script>'
  };

  /* ---------------------------------------------------------------
   * 5. 진단 실행 — HTML 모드
   * ------------------------------------------------------------- */
  function analyzeHtml(input) {
    input = input || {};
    var html = String(input.html || '');
    var industryKey = INDUSTRIES[input.industry] ? input.industry : 'content';
    var industry = INDUSTRIES[industryKey];
    var pageUrl = cleanUrl(input.pageUrl);
    var crawlFiles = input.crawlFiles || {};
    var snippetCtx = { industry: industry, industryKey: industryKey, pageUrl: pageUrl };

    if (!html.trim()) {
      return { empty: true, score: 0, max: 100, grade: 'D' };
    }

    var meta = collectMeta(html);
    var title = getTitle(html);
    var canonical = getCanonical(html);
    var text = visibleText(html);
    var textLen = text.length;
    var h1Count = countTag(html, 'h1');
    var ld = collectJsonLd(html);
    var types = ld.types;
    var robotsMeta = (meta.names.robots || '').toLowerCase();
    var desc = meta.names.description || '';
    var ogTitle = meta.props['og:title'] || '';
    var ogDesc = meta.props['og:description'] || '';
    var ogImage = meta.props['og:image'] || '';
    var items = [];
    var T = buildItems(snippetCtx);

    function push(id, earned, status, detail, extra) {
      var def = RUBRIC.find(function (r) { return r.id === id; });
      var patch = extra || {};
      items.push({
        id: def.id,
        cat: def.cat,
        title: def.title,
        weight: def.weight,
        critical: def.critical,
        question: patch.q || T[id].q,
        why: patch.why || T[id].why,
        fix: patch.fix || T[id].fix,
        snippet: patch.snippet !== undefined ? patch.snippet : (T[id].snippet || ''),
        earned: Math.max(0, Math.min(def.weight, Math.round(earned))),
        status: status,
        detail: detail || ''
      });
    }

    /* --- 본문 --- */
    var bodyScore, bodyStatus, bodyDetail;
    if (textLen >= 2000) { bodyScore = 18; bodyStatus = 'pass'; bodyDetail = '본문 ' + textLen.toLocaleString('ko-KR') + '자 — 크롤러가 그대로 읽습니다.'; }
    else if (textLen >= 1200) { bodyScore = 15; bodyStatus = 'warn'; bodyDetail = '본문 ' + textLen.toLocaleString('ko-KR') + '자 — 조금 얇습니다. 2,000자 안팎이 안전합니다.'; }
    else if (textLen >= 600) { bodyScore = 10; bodyStatus = 'warn'; bodyDetail = '본문 ' + textLen.toLocaleString('ko-KR') + '자 — 크롤러가 읽을 내용이 부족합니다.'; }
    else if (textLen >= 200) { bodyScore = 5; bodyStatus = 'fail'; bodyDetail = '본문 ' + textLen.toLocaleString('ko-KR') + '자 — 사실상 빈 페이지에 가깝습니다.'; }
    else {
      bodyScore = 0; bodyStatus = 'fail';
      var looksSpa = /<div[^>]+id\s*=\s*["'](root|app|__next|__nuxt)["']/i.test(html) || /<script[^>]+src=/i.test(html);
      bodyDetail = '본문 ' + textLen + '자' + (looksSpa ? ' — 자바스크립트가 화면을 그리는 빈 껍데기(CSR) 구조입니다.' : ' — 본문 텍스트가 거의 없습니다.');
    }
    push('body-text', bodyScore, bodyStatus, bodyDetail);

    /* --- title --- */
    if (!title) push('title', 0, 'fail', 'title 태그가 없습니다.');
    else if (title.length < 10) push('title', 2, 'warn', 'title ' + title.length + '자 — 너무 짧습니다. "' + clip(title, 40) + '"');
    else if (title.length > 60) push('title', 3, 'warn', 'title ' + title.length + '자 — 검색 결과에서 잘립니다. "' + clip(title, 40) + '…"');
    else push('title', 5, 'pass', 'title ' + title.length + '자 — "' + clip(title, 40) + '"');

    /* --- h1 --- */
    if (h1Count === 1) push('h1', 3, 'pass', 'h1 1개.');
    else if (h1Count === 0) push('h1', 0, 'fail', 'h1이 없습니다.');
    else push('h1', 1, 'warn', 'h1이 ' + h1Count + '개 — 하나만 쓰는 편이 좋습니다.');

    /* --- noindex --- */
    if (/noindex|none/.test(robotsMeta)) {
      push('indexing', 0, 'fail', 'meta robots="' + robotsMeta + '" — 검색에서 제외됩니다.');
    } else {
      push('indexing', 4, 'pass', robotsMeta ? 'meta robots="' + robotsMeta + '" — 색인 허용.' : 'noindex 없음.');
    }

    /* --- canonical --- */
    if (canonical === null) {
      push('canonical', 0, 'fail', 'canonical 태그가 없습니다.');
    } else if (!canonical) {
      push('canonical', 0, 'fail', 'canonical 태그는 있지만 주소가 비어 있습니다.');
    } else if (pageUrl) {
      var selfKey = normalizeForCompare(pageUrl);
      var canonKey = normalizeForCompare(canonical, pageUrl);
      if (!canonKey) push('canonical', 5, 'warn', 'canonical="' + clip(canonical, 60) + '" — 주소 형식을 읽지 못했습니다.');
      else if (canonKey === selfKey) push('canonical', 10, 'pass', '자기 주소를 가리킵니다.');
      else push('canonical', 3, 'fail', '다른 주소를 가리킵니다 — canonical="' + clip(canonical, 60) + '", 이 페이지="' + clip(pageUrl, 60) + '". 이대로면 이 페이지는 검색에서 "복사본"으로 처리됩니다.');
    } else if (!/^https?:\/\//i.test(canonical) && !/^\//.test(canonical)) {
      push('canonical', 4, 'warn', 'canonical="' + clip(canonical, 60) + '" — 상대 경로나 잘못된 형식입니다. 절대 주소로 쓰세요.');
    } else {
      push('canonical', 10, 'pass', 'canonical="' + clip(canonical, 60) + '" — 페이지 주소를 함께 넣으면 자기 주소인지까지 확인합니다.');
    }

    /* --- meta description --- */
    if (!desc) push('meta-desc', 0, 'fail', 'meta description이 없습니다.');
    else if (desc.length < 50) push('meta-desc', 4, 'warn', desc.length + '자 — 너무 짧습니다. 80~150자가 알맞습니다.');
    else if (desc.length > 160) push('meta-desc', 5, 'warn', desc.length + '자 — 검색 결과에서 잘립니다.');
    else push('meta-desc', 8, 'pass', desc.length + '자 — "' + clip(desc, 60) + '"');

    /* --- og --- */
    if (ogTitle) push('og-title', 5, 'pass', '"' + clip(ogTitle, 50) + '"');
    else push('og-title', 0, 'fail', 'og:title이 없습니다.');

    if (ogDesc) push('og-desc', 5, 'pass', ogDesc.length + '자');
    else push('og-desc', 0, 'fail', 'og:description이 없습니다.');

    if (!ogImage) push('og-image', 0, 'fail', 'og:image가 없습니다.');
    else if (/^https?:\/\//i.test(ogImage)) push('og-image', 4, 'pass', '절대 주소: ' + clip(ogImage, 60));
    else push('og-image', 2, 'warn', '상대 주소("' + clip(ogImage, 40) + '") — 일부 메신저에서 이미지가 깨집니다.');

    /* --- 구조화 데이터 --- */
    if (ld.blocks === 0) push('json-ld', 0, 'fail', 'JSON-LD 스크립트가 없습니다.');
    else if (types.length === 0) push('json-ld', 2, 'warn', ld.blocks + '개 블록이 있지만 @type을 찾지 못했습니다.' + (ld.errors.length ? ' (오류: ' + ld.errors[0] + ')' : ''));
    else push('json-ld', 6, 'pass', ld.blocks + '개 블록, 유형: ' + types.join(', '));

    if (hasAnyType(types, ['organization', 'localbusiness', 'onlineStore'.toLowerCase(), 'store', 'corporation', 'educationalorganization', 'restaurant', 'professionalservice'])) {
      push('schema-org', 6, 'pass', 'Organization 계열 스키마가 있습니다.');
    } else push('schema-org', 0, 'fail', 'Organization 스키마가 없습니다.');

    if (hasAnyType(types, ['faqpage', 'qapage'])) push('schema-faq', 6, 'pass', 'FAQPage 스키마가 있습니다.');
    else push('schema-faq', 0, 'fail', 'FAQPage 스키마가 없습니다.' + (/faq|질문|자주\s*묻/i.test(html) ? ' 화면에는 FAQ로 보이는 내용이 있는데 스키마가 없습니다 — 가장 값싼 개선입니다.' : ''));

    if (hasAnyType(types, industry.coreTypes)) {
      push('schema-core', 6, 'pass', industry.coreLabel + ' 스키마가 있습니다.');
    } else {
      push('schema-core', 0, 'fail', industry.coreLabel + ' 스키마가 없습니다. 기대 유형: ' + industry.coreExample);
    }

    if (hasAnyType(types, ['breadcrumblist'])) push('schema-bc', 4, 'pass', 'BreadcrumbList가 있습니다.');
    else push('schema-bc', 0, 'fail', 'BreadcrumbList 스키마가 없습니다.');

    /* --- 크롤링 안내 파일 (직접 확인 항목) --- */
    addCrawlItems(items, push, crawlFiles);

    return finish(items, {
      mode: 'html',
      industry: industryKey,
      industryLabel: industry.label,
      pageUrl: pageUrl,
      textLength: textLen,
      jsonLdTypes: types,
      jsonLdErrors: ld.errors,
      crawlFiles: crawlFiles
    });
  }

  /* ---------------------------------------------------------------
   * 6. 진단 실행 — 1분 체크리스트
   * ------------------------------------------------------------- */
  function analyzeChecklist(input) {
    input = input || {};
    var answers = input.answers || {};
    var industryKey = INDUSTRIES[input.industry] ? input.industry : 'content';
    var industry = INDUSTRIES[industryKey];
    var pageUrl = cleanUrl(input.pageUrl);
    var T = buildItems({ industry: industry, industryKey: industryKey, pageUrl: pageUrl });
    var items = [];

    function push(id, earned, status, detail, extra) {
      var def = RUBRIC.find(function (r) { return r.id === id; });
      var patch = extra || {};
      items.push({
        id: def.id, cat: def.cat, title: def.title, weight: def.weight, critical: def.critical,
        question: patch.q || T[id].q, why: patch.why || T[id].why, fix: patch.fix || T[id].fix,
        snippet: patch.snippet !== undefined ? patch.snippet : (T[id].snippet || ''),
        earned: earned, status: status, detail: detail || ''
      });
    }

    CHECKLIST.forEach(function (c) {
      var a = answers[c.id] || 'unknown';
      var status = a === 'yes' ? 'pass' : (a === 'no' ? 'fail' : 'unknown');
      var detail = a === 'yes' ? '체크리스트에서 "예"로 답했습니다.' : a === 'no' ? '체크리스트에서 "아니오"로 답했습니다.' : '아직 확인하지 않았습니다.';
      c.items.forEach(function (itemId) {
        var def = RUBRIC.find(function (r) { return r.id === itemId; });
        // 문항 하나가 여러 항목을 대표하므로, "예"면 항목 본래 배점을 그대로 줍니다.
        // (CHECKLIST의 문항 배점 = 소속 항목 배점의 합)
        push(itemId, status === 'pass' ? def.weight : 0, status, detail);
      });
    });

    return finish(items, {
      mode: 'checklist',
      industry: industryKey,
      industryLabel: industry.label,
      pageUrl: pageUrl,
      textLength: null,
      jsonLdTypes: [],
      crawlFiles: {}
    });
  }

  function addCrawlItems(items, push, crawlFiles) {
    var map = [
      { id: 'robots', key: 'robots', label: 'robots.txt' },
      { id: 'sitemap', key: 'sitemap', label: 'sitemap.xml' },
      { id: 'llms', key: 'llms', label: 'llms.txt' }
    ];
    map.forEach(function (m) {
      var def = RUBRIC.find(function (r) { return r.id === m.id; });
      var state = crawlFiles[m.key] || 'unknown';
      var status = state === 'yes' ? 'pass' : (state === 'no' ? 'fail' : 'unknown');
      var detail = state === 'yes' ? m.label + ' 있음 — 직접 확인했습니다.' : state === 'no' ? m.label + ' 없음 — 직접 확인했습니다.' : m.label + ' 확인하지 않았습니다.';
      push(m.id, state === 'yes' ? def.weight : 0, status, detail);
    });
  }

  /* ---------------------------------------------------------------
   * 7. 집계 · 등급 · 요약
   * ------------------------------------------------------------- */
  function finish(items, ctx) {
    var score = items.reduce(function (s, i) { return s + i.earned; }, 0);
    var max = items.reduce(function (s, i) { return s + i.weight; }, 0);
    var categories = CATEGORIES.map(function (c) {
      var own = items.filter(function (i) { return i.cat === c.id; });
      return {
        id: c.id,
        label: c.label,
        score: own.reduce(function (s, i) { return s + i.earned; }, 0),
        max: own.reduce(function (s, i) { return s + i.weight; }, 0)
      };
    });

    var unknown = items.filter(function (i) { return i.status === 'unknown'; });
    var loss = items
      .filter(function (i) { return i.status !== 'pass' && i.status !== 'unknown'; })
      .map(function (i) { return Object.assign({}, i, { lost: i.weight - i.earned }); })
      .sort(function (a, b) {
        if (a.critical !== b.critical) return a.critical ? -1 : 1;
        return b.lost - a.lost;
      });

    var top = loss.slice(0, 3);
    // 감점 항목이 3개보다 적으면 "확인하지 못한 항목"으로 채웁니다.
    // 아직 확인하지 않은 것이 다음에 할 일이기 때문입니다.
    if (top.length < 3) {
      var unk = items
        .filter(function (i) { return i.status === 'unknown'; })
        .sort(function (a, b) { return b.weight - a.weight; })
        .slice(0, 3 - top.length)
        .map(function (i) { return Object.assign({}, i, { lost: i.weight, unknown: true }); });
      top = top.concat(unk);
    }
    var g = gradeOf(score);

    return {
      mode: ctx.mode,
      score: score,
      max: max,
      grade: g.grade,
      gradeLabel: g.label,
      verdict: g.verdict,
      categories: categories,
      items: items,
      top: top,
      unknownCount: unknown.length,
      unknownPoints: unknown.reduce(function (s, i) { return s + i.weight; }, 0),
      industry: ctx.industry,
      industryLabel: ctx.industryLabel,
      pageUrl: ctx.pageUrl,
      textLength: ctx.textLength,
      jsonLdTypes: ctx.jsonLdTypes || [],
      jsonLdErrors: ctx.jsonLdErrors || [],
      crawlFiles: ctx.crawlFiles || {}
    };
  }

  function gradeOf(score) {
    if (score >= 90) return { grade: 'S', label: 'AI 검색 준비 완료', verdict: 'AI 검색이 읽기 좋은 상태입니다. 남은 것은 콘텐츠 싸움입니다. 어떤 질문에 답할 글을 더 쌓을지가 다음 과제입니다.' };
    if (score >= 75) return { grade: 'A', label: '거의 다 됐습니다', verdict: '기본은 갖췄습니다. 빠진 두세 곳만 채우면 AI가 인용할 수 있는 사이트가 됩니다.' };
    if (score >= 60) return { grade: 'B', label: '절반은 되어 있습니다', verdict: '뼈대는 있는데 구조화 데이터와 본문 노출에서 점수가 샙니다. 여기서 20점을 더 올리는 데 걸리는 시간이 가장 짧습니다.' };
    if (score >= 40) return { grade: 'C', label: 'AI에게 거의 안 보입니다', verdict: 'AI 검색에는 지금 거의 보이지 않는 상태입니다. 순서대로 고치면 한 달 안에 답이 달라집니다.' };
    return { grade: 'D', label: '읽을 수 없는 상태', verdict: '지금 AI와 검색엔진은 이 페이지를 거의 읽지 못합니다. 본문 노출과 canonical부터 손대야 나머지가 의미를 갖습니다.' };
  }

  function clip(s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  /* 결과를 문자로 복사할 때 쓰는 요약 (앱에서도 사용) */
  function toPlainText(r) {
    if (!r || r.empty) return '';
    var lines = [];
    lines.push('[AI 검색(GEO) 자가진단 결과]');
    lines.push('점수: ' + r.score + ' / ' + r.max + ' (' + r.grade + ' · ' + r.gradeLabel + ')');
    if (r.pageUrl) lines.push('대상: ' + r.pageUrl);
    lines.push('진단 방식: ' + (r.mode === 'checklist' ? '1분 체크리스트' : 'HTML 소스 분석') + ' / 업종: ' + r.industryLabel);
    lines.push('');
    lines.push('■ 먼저 고칠 것');
    r.top.forEach(function (i, n) {
      lines.push((n + 1) + '. ' + i.title + (i.unknown ? ' (미확인, ' + i.weight + '점)' : ' (-' + i.lost + '점)'));
      if (i.detail) lines.push('   ' + i.detail);
    });
    lines.push('');
    lines.push('■ 영역별 점수');
    r.categories.forEach(function (c) { lines.push('- ' + c.label + ': ' + c.score + '/' + c.max); });
    if (r.unknownCount) lines.push('※ 확인하지 못한 항목 ' + r.unknownCount + '개(' + r.unknownPoints + '점)는 0점으로 계산했습니다.');
    lines.push('');
    lines.push('■ 항목별');
    r.items.forEach(function (i) {
      var mark = i.status === 'pass' ? 'O' : i.status === 'warn' ? '△' : i.status === 'unknown' ? '?' : 'X';
      lines.push(mark + ' ' + i.title + ' ' + i.earned + '/' + i.weight + (i.detail ? ' — ' + i.detail : ''));
    });
    lines.push('');
    lines.push('진단: geo-self-checker · 1:1 정밀 진단은 크몽에서');
    return lines.join('\n');
  }

  return {
    INDUSTRIES: INDUSTRIES,
    RUBRIC: RUBRIC,
    CATEGORIES: CATEGORIES,
    CHECKLIST: CHECKLIST,
    analyzeHtml: analyzeHtml,
    analyzeChecklist: analyzeChecklist,
    gradeOf: gradeOf,
    visibleText: visibleText,
    toPlainText: toPlainText,
    _internal: { collectMeta: collectMeta, collectJsonLd: collectJsonLd, getCanonical: getCanonical, parseAttrs: parseAttrs }
  };
});
