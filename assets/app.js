/*!
 * app.js — 화면 조작
 * ---------------------------------------------------------------
 * 진단 로직은 analyzer.js에 있습니다. 이 파일은 입력·결과 표시만 맡습니다.
 */
(function () {
  'use strict';

  /* ▼▼ 여기만 바꾸면 됩니다 — 크몽 상품 주소 ▼▼ */
  var CONFIG = {
    KMONG_URL: 'https://kmong.com/gig/890632',
    // 상품이 내려가거나 주소가 바뀌면 위 값을 바꾸세요.
    KMONG_SEARCH: 'https://kmong.com/search?keyword=AI%20%EA%B2%80%EC%83%89%20GEO%20%EC%A7%84%EB%8B%A8'
  };

  var A = window.GeoAnalyzer;
  if (!A) return;

  var state = {
    mode: 'url',
    html: '',
    pageUrl: '',
    industry: 'book',
    crawl: { robots: 'unknown', sitemap: 'unknown', llms: 'unknown' },
    crawlPaths: {},
    answers: {},
    result: null
  };

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function setStatus(msg, kind) {
    var el = $('#panel-status');
    el.textContent = msg || '';
    el.className = 'panel-foot' + (kind ? ' is-' + kind : '');
  }

  /* ---------------------------------------------------------------
   * 탭
   * ------------------------------------------------------------- */
  function switchTab(mode) {
    state.mode = mode;
    $$('.tab')[0] && $$('.tab').forEach(function (btn) {
      var on = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['url', 'html', 'check'].forEach(function (m) {
      var panel = document.getElementById('tab-' + m);
      if (panel) panel.hidden = m !== mode;
    });
    setStatus('');
  }

  /* ---------------------------------------------------------------
   * 1분 체크리스트 그리기
   * ------------------------------------------------------------- */
  function renderChecklist() {
    var box = $('#checklist');
    box.innerHTML = A.CHECKLIST.map(function (c, i) {
      var v = state.answers[c.id] || 'unknown';
      return '<div class="check-row">' +
        '<p class="check-q"><span class="num">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.q) + '</p>' +
        '<div class="seg" role="group" aria-label="' + esc(c.q) + '">' +
          segBtn(c.id, 'yes', '예', v) +
          segBtn(c.id, 'no', '아니오', v) +
          segBtn(c.id, 'unknown', '모름', v) +
        '</div>' +
      '</div>';
    }).join('');
  }

  function segBtn(qid, value, label, current) {
    return '<button type="button" data-q="' + qid + '" data-v="' + value + '" aria-pressed="' + (current === value ? 'true' : 'false') + '">' + label + '</button>';
  }

  document.addEventListener('click', function (e) {
    var qb = e.target.closest('.seg button[data-q]');
    if (qb) {
      state.answers[qb.dataset.q] = qb.dataset.v;
      var group = qb.parentElement;
      Array.prototype.forEach.call(group.children, function (b) {
        b.setAttribute('aria-pressed', b === qb ? 'true' : 'false');
      });
      return;
    }
    var copyBtn = e.target.closest('.copy');
    if (copyBtn) {
      var code = copyBtn.parentElement.querySelector('pre');
      copyText(code ? code.textContent : '').then(function () {
        copyBtn.textContent = '복사됨';
        setTimeout(function () { copyBtn.textContent = '복사'; }, 1400);
      });
      return;
    }
    var openBtn = e.target.closest('[data-open]');
    if (openBtn) {
      var det = document.getElementById('item-' + openBtn.dataset.open);
      if (det) {
        det.open = true;
        det.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    var quick = e.target.closest('[data-crawl]');
    if (quick) {
      state.crawl[quick.dataset.crawl] = quick.dataset.v;
      // 손으로 고른 값이므로 자동 확인 때 적어 둔 경로는 지웁니다.
      delete state.crawlPaths[quick.dataset.crawl];
      if (state.mode === 'checklist') {
        // 체크리스트 12번 문항과 연동
        state.answers['q12'] = (state.crawl.robots === 'yes' && state.crawl.sitemap === 'yes' && state.crawl.llms === 'yes') ? 'yes' : 'no';
        renderChecklist();
        runChecklist(true);
      } else {
        runHtml(true);
      }
    }
  });

  /* ---------------------------------------------------------------
   * 입력 수집
   * ------------------------------------------------------------- */
  function currentIndustry() {
    var v = $('#industry').value;
    return A.INDUSTRIES[v] ? v : 'content';
  }

  function normalizeUrl(raw) {
    var v = String(raw || '').trim();
    if (!v) return null;
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    try {
      var u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) return null;
      if (!u.hostname.includes('.')) return null;
      return u.toString();
    } catch (e) { return null; }
  }

  /* ---------------------------------------------------------------
   * 주소 모드 — 브라우저가 직접 가져오기
   * ------------------------------------------------------------- */
  function proxyTemplate() {
    return ($('#proxy-input') && $('#proxy-input').value.trim()) || '';
  }

  function fetchTarget(url) {
    var tpl = proxyTemplate();
    if (tpl) return tpl.indexOf('{url}') !== -1 ? tpl.replace('{url}', encodeURIComponent(url)) : tpl + encodeURIComponent(url);
    return url;
  }

  function timeoutFetch(url, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 12000);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, redirect: 'follow', credentials: 'omit', headers: { 'Accept': 'text/html,text/plain,*/*' } })
      .finally(function () { clearTimeout(timer); });
  }

  function runUrl() {
    var url = normalizeUrl($('#url-input').value);
    if (!url) {
      setStatus('주소 형식을 확인해 주세요. 예: https://example.com/books/123', 'error');
      return;
    }
    $('#url-run').disabled = true;
    state.crawlPaths = {};
    setStatus('페이지를 가져오는 중입니다…', 'busy');
    timeoutFetch(fetchTarget(url), 15000).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      if (!text || text.length < 120) throw new Error('응답이 너무 짧습니다');
      state.html = text;
      state.pageUrl = url;
      $('#html-input').value = text.length > 60000 ? text.slice(0, 60000) : text;
      setStatus('가져왔습니다. robots.txt · sitemap.xml · llms.txt도 확인하는 중…', 'busy');
      return probeFiles(url).then(function (crawl) {
        state.crawl = crawl;
        runHtmlAnalysis({ html: state.html, pageUrl: url, crawlFiles: crawl });
        setStatus('');
        $('#url-run').disabled = false;
      });
    }).catch(function (err) {
      $('#url-run').disabled = false;
      showFetchGuide(url, err);
    });
  }

  /* robots.txt · sitemap.xml · llms.txt 자동 확인 (가져오기에 성공했을 때만)
   * 도메인 루트부터 보고, 없으면 페이지가 놓인 경로(예: /geo-self-checker/)도 봅니다.
   * GitHub Pages 프로젝트 사이트나 카페24 하위 폴더처럼 사이트를 경로 아래에 두는 경우가 흔합니다. */
  function probeFiles(url) {
    var origin, base = '';
    try {
      var u = new URL(url);
      origin = u.origin;
      if (/\/$/.test(u.pathname) && u.pathname !== '/') base = u.pathname;
    } catch (e) { return Promise.resolve(state.crawl); }
    var targets = [
      { key: 'robots', path: '/robots.txt', ok: function (t) { return /user-agent|sitemap/i.test(t) && !/<html/i.test(t.slice(0, 400)); } },
      { key: 'sitemap', path: '/sitemap.xml', ok: function (t) { return /<(urlset|sitemapindex)/i.test(t); } },
      { key: 'llms', path: '/llms.txt', ok: function (t) { return t.trim().length > 0 && !/<html/i.test(t.slice(0, 400)); } }
    ];
    function probeOne(t, prefix) {
      var target = prefix ? origin + prefix + t.path.replace(/^\//, '') : origin + t.path;
      return timeoutFetch(fetchTarget(target), 6000).then(function (res) {
        if (!res.ok) return 'no';
        return res.text().then(function (txt) { return t.ok(txt) ? 'yes' : 'no'; });
      }).catch(function () { return 'unknown'; });
    }
    return Promise.all(targets.map(function (t) {
      return probeOne(t, '').then(function (rootState) {
        if (rootState === 'yes' || !base) return { key: t.key, state: rootState };
        return probeOne(t, base).then(function (baseState) {
          if (baseState === 'yes') return { key: t.key, state: 'yes', found: base + t.path.replace(/^\//, '') };
          return { key: t.key, state: rootState === 'unknown' && baseState === 'unknown' ? 'unknown' : 'no' };
        });
      });
    })).then(function (rows) {
      var out = {};
      state.crawlPaths = {};
      rows.forEach(function (r) {
        out[r.key] = r.state;
        if (r.found) state.crawlPaths[r.key] = r.found;
      });
      return out;
    });
  }

  function showFetchGuide(url, err) {
    var box = $('#result');
    var msg = String((err && err.message) || '알 수 없는 오류');
    var isCors = /Failed to fetch|NetworkError|Load failed|aborted|The operation was aborted/i.test(msg) || (err && err.name === 'TypeError');
    setStatus('');
    $('#result-section').hidden = false;
    box.innerHTML =
      '<div class="result">' +
        '<div class="notice">' +
          '<h3>이 사이트는 다른 곳에서 HTML을 읽도록 열어 두지 않았습니다</h3>' +
          '<p>브라우저 보안 규칙(CORS) 때문입니다. 대부분의 사이트가 그렇고, 사이트 잘못은 아닙니다. 세 가지 방법 중 하나로 3분이면 진단됩니다.</p>' +
          '<ol>' +
            '<li><strong>페이지 소스 복사</strong> — 진단할 페이지에서 <kbd>Ctrl</kbd>+<kbd>U</kbd>(맥 <kbd>⌥</kbd><kbd>⌘</kbd><kbd>U</kbd>) → <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>C</kbd> → 위 <strong>HTML 붙여넣기</strong> 탭에 붙여넣기</li>' +
            '<li><strong>1분 체크리스트</strong> — 소스 열기가 어려우면 열두 문항에 답하기</li>' +
            '<li>같은 서버에 이 도구를 올렸다면 그 사이트는 주소만으로 진단됩니다</li>' +
          '</ol>' +
          '<p class="micro">받은 응답: ' + esc(msg) + (isCors ? ' — 브라우저가 응답을 읽지 못하게 막았습니다.' : '') + '</p>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-goto="html">HTML 붙여넣기로 이동</button> ' +
          '<button class="btn btn-ghost btn-sm" type="button" data-goto="check">체크리스트로 이동</button>' +
        '</div>' +
      '</div>';
    box.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () {
        switchTab(b.dataset.goto);
        $('#input-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    $('#result-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------------------------------------------------------
   * HTML 모드
   * ------------------------------------------------------------- */
  function runHtml(silent) {
    var html = $('#html-input').value;
    var trimmed = String(html || '').trim();

    // 주소만 붙여넣은 경우: 주소 모드로 넘깁니다.
    if (trimmed && trimmed.indexOf('<') === -1 && /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(trimmed)) {
      $('#url-input').value = trimmed;
      switchTab('url');
      setStatus('주소만 붙여넣으셨네요. 주소로 진단해 봅니다.', 'busy');
      runUrl();
      return;
    }
    if (!trimmed || trimmed.length < 40) {
      setStatus('페이지 소스를 붙여넣어 주세요. 너무 짧으면 진단할 수 없습니다.', 'error');
      return;
    }
    var url = normalizeUrl($('#url-input').value) || '';
    state.html = html;
    state.pageUrl = url || state.pageUrl;
    runHtmlAnalysis({ html: html, pageUrl: state.pageUrl, crawlFiles: state.crawl });
    if (!silent) setStatus('');
  }

  function runHtmlAnalysis(opts) {
    var r = A.analyzeHtml({
      html: opts.html,
      pageUrl: opts.pageUrl || '',
      industry: currentIndustry(),
      crawlFiles: opts.crawlFiles || state.crawl
    });
    // 도메인 루트가 아니라 페이지 경로에서 찾은 파일은 그 경로를 함께 적습니다.
    [r.items, r.top].forEach(function (list) {
      (list || []).forEach(function (it) {
        if (it.status === 'pass' && state.crawlPaths[it.id]) {
          it.detail = it.detail.replace(/\s*—\s*직접 확인했습니다\.?\s*$/, '') + ' — ' + state.crawlPaths[it.id] + '에서 확인했습니다.';
        }
      });
    });
    state.result = r;
    render(r);
  }

  function runChecklist(keepScroll) {
    var answered = Object.keys(state.answers).filter(function (k) { return state.answers[k] !== 'unknown'; }).length;
    var r = A.analyzeChecklist({
      answers: state.answers,
      industry: currentIndustry(),
      pageUrl: normalizeUrl($('#url-input').value) || ''
    });
    state.result = r;
    render(r);
    if (answered === 0) {
      setStatus('아직 답한 문항이 없습니다. 모르는 항목은 "모름"으로 두어도 됩니다.', 'error');
    } else if (answered < 6) {
      setStatus(answered + '문항만 답했습니다. 나머지는 "모름"으로 계산됩니다.', '');
    } else {
      setStatus('');
    }
  }

  /* ---------------------------------------------------------------
   * 결과 그리기
   * ------------------------------------------------------------- */
  function statusLabel(st) {
    return st === 'pass' ? '통과' : st === 'warn' ? '보완' : st === 'fail' ? '결함' : '미확인';
  }

  function gaugeColor(score) {
    if (score >= 75) return 'var(--ink)';
    if (score >= 60) return 'var(--warn)';
    return 'var(--bad)';
  }

  function render(r) {
    var box = $('#result');
    var circ = 2 * Math.PI * 52;
    var offset = circ * (1 - Math.max(0, Math.min(100, r.score)) / 100);

    var modeLine = r.mode === 'checklist' ? '1분 체크리스트 응답 기준' : 'HTML 소스 분석 기준';
    var metaBits = [modeLine, '업종: ' + r.industryLabel];
    if (r.pageUrl) metaBits.push('대상: ' + r.pageUrl);
    if (r.textLength !== null && r.textLength !== undefined) metaBits.push('읽은 본문: ' + r.textLength.toLocaleString('ko-KR') + '자');

    var html = '';
    html += '<div class="result">';

    /* 점수 */
    html += '<div class="score-card">' +
      '<div class="gauge">' +
        '<svg viewBox="0 0 120 120" role="img" aria-label="100점 만점에 ' + r.score + '점">' +
          '<circle class="track" cx="60" cy="60" r="52"></circle>' +
          '<circle class="value" cx="60" cy="60" r="52" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + circ.toFixed(1) + '" data-offset="' + offset.toFixed(1) + '" style="stroke:' + gaugeColor(r.score) + '"></circle>' +
        '</svg>' +
        '<div class="gauge-num"><strong>' + r.score + '</strong><span>/ 100</span></div>' +
      '</div>' +
      '<div>' +
        '<div class="score-head">' +
          '<span class="grade-badge">' + r.grade + '</span>' +
          '<h2 class="score-title">' + esc(r.gradeLabel) + '</h2>' +
        '</div>' +
        '<p class="score-verdict">' + esc(r.verdict) + '</p>' +
        '<p class="score-meta">' + esc(metaBits.join(' · ')) + '</p>' +
        '<div class="score-actions">' +
          '<button class="btn btn-ghost btn-sm" type="button" id="copy-summary">결과 텍스트 복사</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" id="print-result">PDF로 저장 / 인쇄</button>' +
        '</div>' +
      '</div>' +
    '</div>';

    /* 영역별 */
    html += '<div class="section-label"><h2>영역별 점수</h2><span>합계 100점</span></div><div class="bars">';
    r.categories.forEach(function (c) {
      var pct = c.max ? Math.round((c.score / c.max) * 100) : 0;
      html += '<div class="bar-row">' +
        '<span>' + esc(c.label) + '</span>' +
        '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="num">' + c.score + '/' + c.max + '</span>' +
      '</div>';
    });
    html += '</div>';

    if (r.unknownPoints > 0) {
      html += '<p class="micro">확인하지 못한 항목 ' + r.unknownCount + '개(' + r.unknownPoints + '점)는 0점으로 계산했습니다.' +
        (r.unknownPoints >= 20 ? ' 점수가 실제보다 낮게 나옵니다. 아래에서 확인해 주세요.' : ' 확인하면 점수가 올라갑니다.') + '</p>';
    }

    /* Top 3 */
    var allUnknown = r.top.length > 0 && r.top.every(function (i) { return i.unknown; });
    html += '<div class="section-label"><h2>' + (allUnknown ? '먼저 확인할 세 가지' : '먼저 고칠 세 가지') + '</h2><span>' +
      (allUnknown ? '아직 확인하지 못한 항목입니다' : '점수를 가장 많이 깎는 항목부터') + '</span></div>';
    if (r.top.length === 0) {
      html += '<p class="micro">감점 항목이 없습니다. 이 상태를 유지하면서 답할 콘텐츠를 늘리는 단계입니다.</p>';
    } else {
      html += '<div class="top3">';
      r.top.forEach(function (item, i) {
        html += '<article class="fix-card">' +
          '<span class="rank">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<h3>' + esc(item.title) +
            (item.unknown ? ' <span class="loss is-unknown">미확인</span>' : ' <span class="loss">-' + item.lost + '점</span>') +
            (item.critical ? '<span class="tag-critical">치명</span>' : '') +
          '</h3>' +
          '<p>' + esc(item.detail || item.question) + '</p>' +
          '<p class="micro">' + esc(item.why) + '</p>' +
          '<p class="micro"><button class="link-btn" type="button" data-open="' + item.id + '">고치는 법 보기 →</button></p>' +
        '</article>';
      });
      html += '</div>';
    }

    /* 항목별 */
    html += '<div class="section-label"><h2>항목별 점검</h2><span>제목을 누르면 근거와 고치는 법이 열립니다</span></div>';
    html += '<div class="items">';
    r.items.forEach(function (item) {
      html += '<details class="item" id="item-' + item.id + '">' +
        '<summary>' +
          '<span class="status ' + item.status + '">' + statusLabel(item.status) + '</span>' +
          '<span class="item-title">' + esc(item.title) + '</span>' +
          '<span class="item-score">' + item.earned + '/' + item.weight + '</span>' +
        '</summary>' +
        '<div class="item-body">' +
          '<p class="detail">' + esc(item.detail) + '</p>' +
          '<p class="why"><span class="label">왜 중요한가</span>' + esc(item.why) + '</p>' +
          '<p class="fix"><span class="label">고치는 법</span>' + esc(item.fix) + '</p>' +
          (item.snippet ? '<div class="code-block"><button class="copy" type="button">복사</button><pre>' + esc(item.snippet) + '</pre></div>' : '') +
        '</div>' +
      '</details>';
    });
    html += '</div>';

    /* 직접 확인 */
    var unknowns = r.items.filter(function (i) { return i.status === 'unknown'; });
    if (unknowns.length) {
      html += '<div class="unknown-box">' +
        '<h3>직접 확인할 것 ' + unknowns.length + '개</h3>' +
        '<p>브라우저에서는 다른 사이트의 파일을 읽을 수 없어 확인하지 못했습니다. 주소 끝에 붙여 열어 보세요.</p>';
      unknowns.forEach(function (item) {
        if (['robots', 'sitemap', 'llms'].indexOf(item.id) !== -1) {
          var path = item.id === 'robots' ? '/robots.txt' : item.id === 'sitemap' ? '/sitemap.xml' : '/llms.txt';
          html += '<div class="quick-row">' +
            '<span><strong>' + esc(item.title) + '</strong> <span class="micro">' + esc(path) + ' · ' + item.weight + '점</span></span>' +
            '<span class="seg" role="group" aria-label="' + esc(item.title) + '">' +
              '<button type="button" data-crawl="' + item.id + '" data-v="yes" aria-pressed="' + (state.crawl[item.id] === 'yes') + '">있음</button>' +
              '<button type="button" data-crawl="' + item.id + '" data-v="no" aria-pressed="' + (state.crawl[item.id] === 'no') + '">없음</button>' +
            '</span>' +
          '</div>';
        } else {
          html += '<div class="quick-row"><span><strong>' + esc(item.title) + '</strong> <span class="micro">' + item.weight + '점</span></span><span class="micro">체크리스트에서 답하기</span></div>';
        }
      });
      html += '<p class="micro">위 버튼을 누르면 점수가 바로 다시 계산됩니다.</p></div>';
    }

    html += '<p class="micro" style="margin-top:22px">자가진단은 공개된 HTML 구조만 봅니다. 실제 챗GPT·퍼플렉시티 답변에 나오는지는 질문을 직접 던져 봐야 알 수 있습니다. <a href="#cta-section">정밀 진단 안내 보기 →</a></p>';
    html += '</div>';

    box.innerHTML = html;
    $('#result-section').hidden = false;
    if (CONFIG.KMONG_URL) {
      var cta = $('#kmong-cta');
      if (cta) cta.href = CONFIG.KMONG_URL;
    }

    requestAnimationFrame(function () {
      var circle = box.querySelector('.gauge .value');
      if (circle) circle.style.strokeDashoffset = circle.dataset.offset;
    });

    var copyBtn = $('#copy-summary');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      copyText(A.toPlainText(r)).then(function () {
        copyBtn.textContent = '복사했습니다';
        setTimeout(function () { copyBtn.textContent = '결과 텍스트 복사'; }, 1600);
      });
    });
    var printBtn = $('#print-result');
    if (printBtn) printBtn.addEventListener('click', function () {
      // 인쇄물에는 항목별 '고치는 법'까지 담기도록 모두 펼칩니다.
      var closed = $$('.item').filter(function (d) { return !d.open; });
      closed.forEach(function (d) { d.open = true; });
      window.print();
      setTimeout(function () { closed.forEach(function (d) { d.open = false; }); }, 600);
    });

    $('#result-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Ctrl+P로 바로 인쇄해도 항목별 '고치는 법'까지 담기도록 합니다.
  var reopenAfterPrint = [];
  window.addEventListener('beforeprint', function () {
    reopenAfterPrint = $$('.item').filter(function (d) { return !d.open; });
    reopenAfterPrint.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    reopenAfterPrint.forEach(function (d) { d.open = false; });
    reopenAfterPrint = [];
  });

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* 무시 */ }
    document.body.removeChild(ta);
  }

  /* ---------------------------------------------------------------
   * 예시 HTML — assets/samples.js
   * ------------------------------------------------------------- */
  var SAMPLES = window.GEOSamples || { good: '', mid: '', shell: '' };

  /* ---------------------------------------------------------------
   * 이벤트 연결
   * ------------------------------------------------------------- */
  function init() {
    $$('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.mode); });
    });

    $('#industry').addEventListener('change', function () {
      if (state.mode === 'checklist' && state.result) runChecklist(true);
      else if (state.mode === 'html' && state.result) runHtml(true);
    });

    $('#url-run').addEventListener('click', runUrl);
    $('#url-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); runUrl(); }
    });

    $('#html-run').addEventListener('click', function () { runHtml(false); });

    $('#check-run').addEventListener('click', function () { runChecklist(false); });

    $$('[data-sample]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.dataset.sample;
        $('#html-input').value = key === 'good' ? SAMPLES.good : key === 'mid' ? SAMPLES.mid : SAMPLES.shell;
        $('#url-input').value = key === 'good' ? 'https://han-gyeol.kr/books/1024' : '';
        setStatus('');
        runHtml(false);
      });
    });

    renderChecklist();
    switchTab('url');

    if (window.location.hash === '#check') switchTab('check');
    if (window.location.hash === '#html') switchTab('html');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
