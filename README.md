# AI 검색(GEO) 자가진단 — 무료 웹 툴

챗GPT·퍼플렉시티·제미나이가 읽을 수 있는 사이트인지 100점으로 짚어 주는 정적 웹앱입니다.
크몽 [#890632](https://kmong.com/gig/890632) 「AI 검색 GEO/SEO 진단 + 상세페이지 카피」로 이어지는 무료 리드 도구로 만들었습니다.

- 서버·데이터베이스·빌드 없음. HTML/CSS/JS 파일만 있으면 동작합니다.
- 입력한 HTML은 브라우저 안에서만 분석되고 어디로도 전송되지 않습니다.
- 외부 요청은 두 가지뿐입니다. ① Pretendard 폰트 CDN(막혀도 시스템 폰트로 대체) ② 사용자가 주소를 넣었을 때 그 사이트로 보내는 읽기 요청.

---

## 1. 파일 구성

```
geo-self-checker/
├── index.html               화면(뼈대)
├── assets/
│   ├── style.css            디자인 — 화이트 + Pretendard + 형광펜
│   ├── analyzer.js          채점 엔진 (17항목 / 100점, 의존성 없음)
│   ├── app.js               화면 조작, 크몽 링크 설정(CONFIG)
│   └── samples.js           "예시로 보기"에 쓰는 데모 HTML 3종
├── geo-self-checker.html    단일 파일 빌드 결과 (선택, 생성물)
├── robots.txt               크롤러 허용 + Sitemap 안내 (AI 검색 크롤러 명시 허용)
├── sitemap.xml              사이트맵 (이 툴의 주소 1개)
├── llms.txt                 AI에게 사이트를 소개하는 파일 (서비스·17개 항목·유료 진단 안내)
├── tools/build-standalone.cjs  위 단일 파일을 만드는 스크립트
├── tests/analyzer.test.cjs  채점 엔진 단위 테스트 18개
├── preview.png              대표 화면 캡처(진단 결과)
├── preview-mobile.png       모바일 첫 화면 캡처
└── README.md                이 문서
```

## 2. 배포

### (1) GitHub Pages — 가장 간단

```bash
cd geo-self-checker
git init && git add . && git commit -m "GEO 자가진단 툴"
git remote add origin https://github.com/<계정>/geo-self-checker.git
git push -u origin main
```

저장소 **Settings → Pages → Source: Deploy from a branch → main / (root)** 로 지정하면
`https://<계정>.github.io/geo-self-checker/` 에서 열립니다. `index.html`이 루트에 있어 그대로 동작합니다.

### (2) 카페24 · 기존 웹호스팅

FTP로 폴더 **전체**를 올립니다. 예: `www/geo-check/` 에 `index.html`과 `assets/`를 함께 넣으면
`https://도메인/geo-check/` 로 열립니다. **`index.html`만 올리면 동작하지 않습니다**(CSS·JS를 `assets/`에서 읽습니다).

### (3) 파일 하나만 올려야 할 때

```bash
node tools/build-standalone.cjs      # → geo-self-checker.html (약 105KB)
```

CSS·JS가 모두 안에 들어간 단일 파일입니다. 이 파일 하나를 올리거나, 노션·블로그 첨부·이메일로 보내도 열립니다.

### 배포 후 10분 안에 할 일

1. **주소가 정해지면** `index.html`의 `<head>`에 자기 주소를 넣습니다.

```html
<link rel="canonical" href="https://uibooks.co.kr/geo-check/">
<meta property="og:url" content="https://uibooks.co.kr/geo-check/">
<meta property="og:image" content="https://uibooks.co.kr/geo-check/preview.png">
```

남의 사이트를 진단하는 도구인데 자기 canonical이 없으면 앞뒤가 맞지 않습니다.

2. **크몽 링크 확인** — `assets/app.js` 맨 위 한 곳입니다.

```js
var CONFIG = {
  KMONG_URL: 'https://kmong.com/gig/890632'
};
```

상품을 새로 만들면 이 값만 바꾸면 됩니다. 비워 두면 버튼이 검색 주소로 가지 않고 원래 링크를 유지합니다.

3. 구글 서치콘솔·네이버 서치어드바이저에 주소를 등록합니다. 이 도구 자체도 GEO 점검 대상입니다.

## 3. 화면과 진단 방식 3가지

| 탭 | 하는 일 | 특징 |
|---|---|---|
| **주소로 진단** | 브라우저가 페이지를 직접 읽어 분석 | 대부분의 사이트는 CORS로 막힙니다. 막히면 HTML 복사 안내로 자동 전환 |
| **HTML 붙여넣기** | `Ctrl+U` 페이지 소스를 붙여넣어 분석 | 가장 정확. 서버가 봇에게 보내는 그대로를 봅니다 |
| **1분 체크리스트** | 12문항 예/아니오/모름 | 소스를 열기 어려운 사람용. 같은 100점 체계로 계산 |

결과 아래에는 자주 묻는 질문 7개(무료 여부, CORS 안내, 채점 방식, 한계, 플랫폼 지원)를 두었습니다. 이 문답은 페이지 안 `FAQPage` 스키마와 같은 내용입니다(화면에 없는 문답은 넣지 않았습니다).

- 주소 진단이 성공하면 `/robots.txt`·`/sitemap.xml`·`/llms.txt`까지 자동으로 확인합니다.
  도메인 루트에서 없으면 그 페이지가 놓인 경로(예: `/geo-self-checker/`)에서도 찾아봅니다. GitHub Pages 프로젝트 사이트나 카페24 하위 폴더처럼 사이트를 경로 아래에 두는 경우가 흔하기 때문입니다. 찾은 파일이 루트가 아닌 경로에 있으면 결과에 그 경로를 적어 둡니다.
- 확인하지 못한 항목은 **미확인**으로 남고 결과 화면에서 바로 체크할 수 있습니다(누르면 점수가 다시 계산됩니다).
- 업종(출판사·쇼핑몰·서비스·콘텐츠)을 고르면 기대하는 핵심 스키마(Book / Product / Service / Article)가 달라집니다.

## 4. 채점 기준 (합계 100점)

| 영역 | 항목 | 배점 | 보는 법 |
|---|---|---|---|
| 본문·색인 (30) | 크롤러가 읽는 본문 | 18 | 서버 HTML의 본문 글자 수. 2,000자 이상 만점, 200자 미만은 0점 |
| | 페이지 제목(title) | 5 | 존재 여부 + 10~60자 |
| | h1 | 3 | 페이지당 1개 |
| | 검색엔진 색인 허용 | 4 | `noindex` 없음 |
| 메타·공유 (32) | canonical | 10 | 페이지 주소를 넣었으면 자기참조까지 대조 |
| | 메타 설명 | 8 | 50~160자 |
| | og:title / og:description | 10 | 존재 여부 |
| | og:image | 4 | 절대 주소인지 |
| 구조화 데이터 (28) | JSON-LD 존재 | 6 | `application/ld+json` 파싱 성공 |
| | Organization | 6 | 회사·상호 스키마 |
| | FAQPage | 6 | 질문·답 스키마 |
| | 업종 핵심 스키마 | 6 | Book / Product / Service / Article·WebApplication |
| | BreadcrumbList | 4 | 경로 스키마 |
| 크롤링 안내 (10) | robots.txt / sitemap.xml / llms.txt | 4 / 3 / 3 | 있음·없음·모름 |

등급: **S** 90점 이상 · **A** 75~89 · **B** 60~74 · **C** 40~59 · **D** 40점 미만.
감점이 큰 순서로 "먼저 고칠 세 가지"를 뽑고, 감점 항목이 3개보다 적으면 미확인 항목으로 채웁니다.

점수는 **공개된 HTML 구조만** 본 값입니다. 실제 AI 답변 노출은 질문을 던져 봐야 알 수 있고, 그 실측이 크몽 상품의 본체입니다.

## 5. 바꾸고 싶을 때

| 바꿀 것 | 위치 |
|---|---|
| 크몽 링크·상품명 | `assets/app.js`의 `CONFIG` |
| CTA 문구·가격 | `index.html`의 `#cta-section` |
| 채점 항목·배점·문구 | `assets/analyzer.js`의 `RUBRIC`, `CHECKLIST`, `buildItems()` |
| 색·글꼴·여백 | `assets/style.css` 맨 위 `:root` 변수 |
| 예시 페이지 3종 | `assets/samples.js` (가상의 출판사 "한결북스") |

배점을 바꾸면 합계가 100이 되도록 `RUBRIC`을 함께 고치고, `node --test tests/analyzer.test.cjs`로 확인하세요(첫 테스트가 합계 100을 검사합니다).

## 6. CORS 프록시 (선택)

"주소로 진단"이 실패하는 이유는 브라우저가 다른 사이트의 응답을 읽지 못하게 막기 때문입니다. 서버를 두고 싶다면
`{url}` 자리에 대상 주소가 들어가는 프록시를 만들어, 화면의 **CORS 프록시 주소(선택)** 칸에 넣으면 됩니다.
비워 두면 외부 프록시를 전혀 쓰지 않습니다. 무료 공개 프록시는 남의 서버를 거치는 만큼 권하지 않습니다.

## 7. 검증한 것

```bash
node --test tests/analyzer.test.cjs     # 18개 통과
node tools/build-standalone.cjs         # 단일 파일 생성
```

- 빈 껍데기(CSR) HTML → 본문 0점·치명 결함, D등급으로 잡히는지
- 잘 만든 페이지(2,240자 본문 + 메타 + 스키마 4종) → 90점 S등급
- `noindex`, canonical 오지정, 상대 경로 og:image, 깨진 JSON-LD, `@graph` 안의 유형
- 업종별 핵심 스키마 판정, 체크리스트 만점/모름 집계, 결과 요약문 생성
- 브라우저(Chromium 131) 실제 화면: 3개 탭 전환, 예시 3종 진단(90 / 52 / 6점), CORS 안내 전환, 클립보드 복사, 인쇄(PDF), 모바일 390px 레이아웃

## 8. 이 도구가 하지 않는 것

- 렌더링 후 화면(DOM)이 아니라 **서버가 보낸 HTML**만 봅니다. 그래서 "페이지 소스"로 복사해야 정확합니다.
- AI에게 실제로 질문해 보는 실측은 하지 않습니다. (그게 유료 진단입니다)
- 응답 속도·서버 헤더·모바일 사용성·백링크·콘텐츠 품질은 보지 않습니다.
- 점수를 올렸다고 AI 답변에 반드시 나오는 것은 아닙니다. 인용될 만한 내용이 있어야 합니다.
- robots.txt는 원래 도메인 루트(`https://도메인/robots.txt`)에 있는 것만 크롤러가 읽습니다. 이 툴은 하위 경로에 놓인 파일도 찾아 있음으로 세는데, 그런 파일은 검색엔진에게는 참고용이고 AI 크롤러의 허용 여부는 루트 파일이 정합니다. 하위 경로 배포(GitHub Pages 프로젝트 사이트 등)에서 루트를 손댈 수 없을 때의 안내로 봐 주세요.
