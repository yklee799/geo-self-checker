/**
 * 단일 파일 빌드 — index.html + assets/*.css|js 를 geo-self-checker.html 하나로 합칩니다.
 *
 *   node tools/build-standalone.cjs
 *
 * 결과물은 카페24·노션·블로그 등에 "파일 하나만" 올려야 할 때 씁니다.
 * (일반 배포는 폴더째 올리면 되고, 이 빌드는 선택 사항입니다.)
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// CSS 인라인
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => {
  const css = fs.readFileSync(path.join(root, href), 'utf8');
  return '<style>\n' + css.trim() + '\n</style>';
});

// JS 인라인 (문자열 안의 </script> 가 태그를 닫지 않도록 이스케이프)
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const js = fs.readFileSync(path.join(root, src), 'utf8');
  const safe = js.replace(/<\/script/gi, '<\\/script');
  return '<script>\n' + safe.trim() + '\n</script>';
});

const leftover = html.match(/(src|href)="assets\//g);
if (leftover) {
  console.error('인라인되지 않은 assets 참조가 남았습니다:', leftover);
  process.exit(1);
}

const out = path.join(root, 'geo-self-checker.html');
fs.writeFileSync(out, html, 'utf8');
console.log('빌드 완료:', path.relative(process.cwd(), out), (Buffer.byteLength(html) / 1024).toFixed(1) + 'KB');
