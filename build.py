import json, re
V = "0.5.6"
core = open("src/core.js").read()
app = open("src/app.js").read()
css = open("src/page.css").read()
js = open("src/page.js").read()
out = f'''// =============================================
// 하루 — 공부 · 일정 통합 앱 (Scriptable)
// v{V}
// 이 파일은 자동 업데이트돼요. 직접 고치지 마세요.
// 소스: github.com/leesw491423-ui/haru (src/)
// =============================================

const APP = "하루";
const VERSION = "{V}";

{core}

const PAGE_CSS = {json.dumps(css, ensure_ascii=False)};
const PAGE_JS = {json.dumps(js, ensure_ascii=False)};

{app}

await main();
'''
open("haru.js","w").write(out)
print(len(out))
