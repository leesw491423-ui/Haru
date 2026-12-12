// =============================================
// 하루 — 공부 · 일정 통합 앱 (Scriptable)
// v0.2.1  기본 구조 + 일정 입력·보기 + 자동 업데이트
//   - iCloud 데이터 저장 (아이폰·아이패드 동기화)
//   - 기기별 설정 (기기 이름, 이 기기에서 알림 받기)
//   - 메인 화면 (지금 / 다음 / 오늘 일정)
// =============================================

const APP = "하루";
const VERSION = "0.2.1";

// ---------- 파일 위치 ----------
const fmL = FileManager.local();
let fmC, usingCloud = true;
try {
  fmC = FileManager.iCloud();
  fmC.documentsDirectory(); // iCloud 꺼져 있으면 여기서 오류
} catch (e) {
  fmC = fmL;
  usingCloud = false;
}
const cloudDir = fmC.joinPath(fmC.documentsDirectory(), "Haru");
const localDir = fmL.joinPath(fmL.documentsDirectory(), "Haru");
if (!fmC.fileExists(cloudDir)) fmC.createDirectory(cloudDir, true);
if (!fmL.fileExists(localDir)) fmL.createDirectory(localDir, true);

const DATA_PATH = fmC.joinPath(cloudDir, "data.json");     // 동기화되는 데이터
const DEVICE_PATH = fmL.joinPath(localDir, "device.json"); // 이 기기 전용 설정

// ---------- 데이터 구조 ----------
// events   : 날짜·시간이 있는 일정 (2단계에서 입력 기능 추가)
//   { id, title, date:"YYYY-MM-DD", start:"HH:MM", end:"HH:MM",
//     repeat:{ type:"none"|"daily"|"weekly", days:[0~6] }, alertMin, memo }
// routines : 매일 공부 루틴 (3단계)
//   { id, subject, days:[0~6], start:"HH:MM", end:"HH:MM", alertMin }
// done     : 완료 체크 (6단계)  { "YYYY-MM-DD": [id, ...] }
function emptyData() {
  return {
    schema: 1,
    events: [],
    routines: [],
    done: {},
    meta: { updatedAt: null, updatedBy: null, ping: null },
  };
}

async function loadData() {
  if (!fmC.fileExists(DATA_PATH)) return emptyData();
  try {
    if (usingCloud && !fmC.isFileDownloaded(DATA_PATH)) {
      await fmC.downloadFileFromiCloud(DATA_PATH);
    }
    const d = JSON.parse(fmC.readString(DATA_PATH));
    const base = emptyData();
    return { ...base, ...d, meta: { ...base.meta, ...(d.meta || {}) } };
  } catch (e) {
    // 파일이 깨졌으면 백업해 두고 새로 시작
    const backup = fmC.joinPath(cloudDir, `data-broken-${Date.now()}.json`);
    try { fmC.copy(DATA_PATH, backup); } catch (_) {}
    const a = new Alert();
    a.title = "데이터를 읽지 못했어요";
    a.message = "기존 파일은 백업해 두었어요.\n" + backup;
    a.addAction("확인");
    await a.present();
    return emptyData();
  }
}

function saveData(data, device) {
  data.meta.updatedAt = new Date().toISOString();
  data.meta.updatedBy = device.name;
  fmC.writeString(DATA_PATH, JSON.stringify(data, null, 2));
}

function loadDevice() {
  const def = { name: Device.isPad() ? "아이패드" : "아이폰", notify: true };
  if (!fmL.fileExists(DEVICE_PATH)) return def;
  try { return { ...def, ...JSON.parse(fmL.readString(DEVICE_PATH)) }; }
  catch (_) { return def; }
}

function saveDevice(device) {
  fmL.writeString(DEVICE_PATH, JSON.stringify(device, null, 2));
}

// ---------- 날짜 도우미 ----------
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toMin = (hhmm) => { const [h, m] = (hhmm || "0:0").split(":").map(Number); return h * 60 + m; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

function fmtStamp(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  const sameDay = ymd(d) === ymd(new Date());
  const t = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return sameDay ? `오늘 ${t}` : `${d.getMonth() + 1}/${d.getDate()} ${t}`;
}

// 특정 날짜에 해당하는 일정 + 공부 루틴을 시간순으로
function itemsForDate(data, date) {
  const key = ymd(date);
  const dow = date.getDay();
  const list = [];

  for (const e of data.events) {
    const r = e.repeat || { type: "none" };
    const started = !e.date || e.date <= key;
    const hit =
      (r.type === "none" && e.date === key) ||
      (r.type === "daily" && started) ||
      (r.type === "weekly" && started && (r.days || []).includes(dow));
    if (hit) list.push({ id: e.id, kind: "event", title: e.title, start: e.start, end: e.end });
  }
  for (const s of data.routines) {
    if ((s.days || []).includes(dow)) {
      list.push({ id: s.id, kind: "study", title: s.subject, start: s.start, end: s.end });
    }
  }
  const done = data.done[key] || [];
  list.forEach((it) => (it.done = done.includes(it.id)));
  return list.sort((a, b) => toMin(a.start) - toMin(b.start));
}

function nowAndNext(items) {
  const n = nowMin();
  const current = items.find((it) => toMin(it.start) <= n && n < toMin(it.end || it.start) && !it.done);
  const next = items.find((it) => toMin(it.start) > n && !it.done);
  return { current, next };
}

// ---------- 화면 공통 ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const ALERT_OPTIONS = [
  [-1, "알림 없음"], [0, "정시"], [5, "5분 전"], [10, "10분 전"], [30, "30분 전"], [60, "1시간 전"],
];
const alertLabel = (m) => (ALERT_OPTIONS.find((o) => o[0] === m) || [0, `${m}분 전`])[1];

function repeatLabel(e) {
  const r = e.repeat || { type: "none" };
  if (r.type === "daily") return "매일";
  if (r.type === "weekly") {
    const d = (r.days || []).slice().sort();
    if (d.length === 7) return "매일";
    if (d.join() === "1,2,3,4,5") return "평일";
    if (d.join() === "0,6") return "주말";
    const monFirst = d.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    return "매주 " + monFirst.map((i) => DOW[i]).join("·");
  }
  return "";
}

function page(body, extraCss = "") {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
  :root{--bg:#f4f5f8;--card:#fff;--text:#16181d;--sub:#6b7280;--line:#e5e7eb;
        --event:#3b82f6;--study:#10b981;--btn:#eef0f4;--danger:#ef4444}
  @media (prefers-color-scheme:dark){
    :root{--bg:#0f1115;--card:#1a1d24;--text:#f1f3f7;--sub:#9aa1ad;--line:#2a2e37;--btn:#232731}}
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  body{margin:0 auto;background:var(--bg);color:var(--text);
       font:16px -apple-system,system-ui,sans-serif;
       padding:calc(64px + env(safe-area-inset-top)) 16px 110px;max-width:760px}
  h1{font-size:26px;margin:4px 0 2px}
  h2{font-size:17px;margin:0 0 8px}
  .date{color:var(--sub);margin-bottom:16px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px}
  .card{background:var(--card);border-radius:16px;padding:14px;border-left:4px solid var(--line)}
  .card.event{border-left-color:var(--event)} .card.study{border-left-color:var(--study)}
  .label{font-size:13px;color:var(--sub);margin-bottom:6px}
  .big{font-size:18px;font-weight:700} .sub{font-size:13px;color:var(--sub);margin-top:4px}
  .empty{color:var(--sub);font-size:14px}
  .list{background:var(--card);border-radius:16px;padding:4px 14px;margin-bottom:16px}
  .row{display:flex;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid var(--line)}
  .row:last-child{border-bottom:none}
  .row.tap:active{opacity:.6}
  .row.past{opacity:.45} .row.done .title{text-decoration:line-through;color:var(--sub)}
  .time{width:48px;font-variant-numeric:tabular-nums;color:var(--sub);font-size:14px}
  .dot{width:8px;height:8px;border-radius:50%;flex:none} .dot.event{background:var(--event)} .dot.study{background:var(--study)}
  .title{flex:1} .tag{font-size:12px;color:var(--sub)}
  .none{color:var(--sub);text-align:center;padding:18px 0;line-height:1.6;font-size:14px}
  .sync{color:var(--sub);font-size:12px;margin-top:14px;text-align:center;line-height:1.6}
  .bar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));
       background:var(--bg);border-top:1px solid var(--line)}
  .bar button{flex:1;border:none;border-radius:12px;padding:12px 0;background:var(--btn);color:var(--text);font-size:14px}
  .bar button.primary{background:var(--event);color:#fff;font-weight:600}
  .bar button[disabled]{opacity:.4}
  .top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
  .link{background:none;border:none;color:var(--event);font-size:16px;padding:6px 0}
  ${extraCss}
</style></head><body>
${body}
<script>
  function go(a){ location.href = 'haru://' + encodeURIComponent(a); }
</script>
</body></html>`;
}

function rowHtml(it, n) {
  const tap = it.kind === "event" ? `class="row tap" onclick="go('edit:${it.id}')"` : `class="row"`;
  const past = n != null && toMin(it.end || it.start) < n ? "past" : "";
  return `<div ${tap.replace('class="row', `class="row ${past} ${it.done ? "done" : ""}`)}>
      <div class="time">${esc(it.start)}</div>
      <div class="dot ${it.kind}"></div>
      <div class="title">${esc(it.title)}${it.rep ? ` <span class="tag">· ${esc(it.rep)}</span>` : ""}</div>
      <div class="tag">${it.kind === "study" ? "공부" : "일정"}</div>
    </div>`;
}

// 반복 표시용 정보 붙이기
function withRepeat(data, items) {
  return items.map((it) => {
    if (it.kind !== "event") return it;
    const e = data.events.find((x) => x.id === it.id);
    return { ...it, rep: e ? repeatLabel(e) : "" };
  });
}

// ---------- 메인 화면 ----------
function renderHome(data, device) {
  const today = new Date();
  const items = withRepeat(data, itemsForDate(data, today));
  const { current, next } = nowAndNext(items);
  const n = nowMin();

  const card = (label, it, empty) => `
    <div class="card ${it ? it.kind : ""}">
      <div class="label">${label}</div>
      ${it
        ? `<div class="big">${esc(it.title)}</div>
           <div class="sub">${esc(it.start)}${it.end ? " – " + esc(it.end) : ""}
           ${label === "다음" ? ` · ${untilText(toMin(it.start) - n)}` : ""}</div>`
        : `<div class="empty">${empty}</div>`}
    </div>`;

  const rows = items.length
    ? items.map((it) => rowHtml(it, n)).join("")
    : `<div class="none">오늘 등록된 일정이 없어요.<br>아래 ＋ 버튼으로 추가해 보세요.</div>`;

  const m = data.meta;
  return page(`
  <h1>${APP}</h1>
  <div class="date">${today.getMonth() + 1}월 ${today.getDate()}일 (${DOW[today.getDay()]})</div>
  <div class="grid">
    ${card("지금", current, "진행 중인 일이 없어요")}
    ${card("다음", next, "남은 일정이 없어요")}
  </div>
  <h2>오늘</h2>
  <div class="list">${rows}</div>
  <div class="sync">
    ${usingCloud ? "iCloud 동기화 사용 중" : "⚠️ iCloud가 꺼져 있어 이 기기에만 저장돼요"}<br>
    마지막 저장: ${esc(m.updatedBy || "-")} · ${fmtStamp(m.updatedAt)}
    ${m.ping ? `<br>동기화 테스트: ${esc(m.ping.by)} · ${fmtStamp(m.ping.at)}` : ""}
    <br>이 기기: ${esc(device.name)} · 알림 ${device.notify ? "켜짐" : "꺼짐"} · v${VERSION}
  </div>
  <div class="bar">
    <button onclick="go('week')">일정</button>
    <button disabled>공부</button>
    <button class="primary" onclick="go('add')">＋</button>
    <button onclick="go('refresh')">새로고침</button>
    <button onclick="go('settings')">설정</button>
  </div>`);
}

function untilText(min) {
  if (min < 60) return `${min}분 후`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}시간 ${m}분 후` : `${h}시간 후`;
}

// ---------- 이번 주 (오늘부터 7일) ----------
function renderWeek(data) {
  const n = nowMin();
  let html = "";
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const items = withRepeat(data, itemsForDate(data, d));
    const head = i === 0 ? "오늘" : i === 1 ? "내일" : `${DOW[d.getDay()]}요일`;
    html += `<h2>${head} <span class="tag">${d.getMonth() + 1}/${d.getDate()}</span></h2>
      <div class="list">${items.length
        ? items.map((it) => rowHtml(it, i === 0 ? n : null)).join("")
        : `<div class="none">일정 없음</div>`}</div>`;
  }
  return page(`
  <div class="top"><button class="link" onclick="go('home')">‹ 홈</button><h2 style="margin:0">이번 주</h2><span style="width:40px"></span></div>
  ${html}
  <div class="bar">
    <button onclick="go('home')">홈</button>
    <button class="primary" onclick="go('add')">＋ 일정 추가</button>
  </div>`);
}

// ---------- 일정 추가 · 수정 ----------
function renderEditor(e) {
  const isNew = !e;
  const now = new Date();
  const defStart = `${pad((now.getHours() + 1) % 24)}:00`;
  const ev = e || {
    title: "", date: ymd(now), start: defStart, end: "",
    repeat: { type: "none", days: [] }, alertMin: 10, memo: "",
  };
  const r = ev.repeat || { type: "none", days: [] };

  const css = `
  .form{background:var(--card);border-radius:16px;padding:6px 14px;margin-bottom:14px}
  .f{padding:12px 0;border-bottom:1px solid var(--line)} .f:last-child{border-bottom:none}
  .f label{display:block;font-size:13px;color:var(--sub);margin-bottom:6px}
  input,select,textarea{width:100%;font-size:17px;border:none;background:var(--btn);color:var(--text);
    border-radius:10px;padding:10px 12px;font-family:inherit;-webkit-appearance:none}
  textarea{min-height:70px;resize:vertical}
  .two{display:flex;gap:10px} .two>div{flex:1}
  .seg{display:flex;gap:6px} .seg button,.days button{flex:1;border:none;border-radius:10px;padding:10px 0;
    background:var(--btn);color:var(--text);font-size:15px}
  .seg button.on,.days button.on{background:var(--event);color:#fff}
  .days{display:flex;gap:5px;margin-top:10px} .days button{padding:9px 0;font-size:14px}
  .err{color:var(--danger);font-size:14px;min-height:20px;margin:0 4px 8px}
  .del{width:100%;border:none;border-radius:12px;padding:13px;background:var(--btn);color:var(--danger);font-size:16px}
  .del.confirm{background:var(--danger);color:#fff}`;

  const alertOpts = ALERT_OPTIONS.map(([v, t]) =>
    `<option value="${v}" ${v === (ev.alertMin ?? 10) ? "selected" : ""}>${t}</option>`).join("");

  return page(`
  <div class="top"><button class="link" onclick="go('back')">취소</button>
    <h2 style="margin:0">${isNew ? "새 일정" : "일정 수정"}</h2><span style="width:40px"></span></div>

  <div class="form">
    <div class="f"><label>제목</label><input id="title" value="${esc(ev.title)}" placeholder="예: 병원 예약, 출근"></div>
    <div class="f"><label id="dateLabel">날짜</label><input id="date" type="date" value="${esc(ev.date)}"></div>
    <div class="f two">
      <div><label>시작</label><input id="start" type="time" value="${esc(ev.start)}"></div>
      <div><label>종료 (선택)</label><input id="end" type="time" value="${esc(ev.end || "")}"></div>
    </div>
    <div class="f"><label>반복</label>
      <div class="seg" id="seg">
        <button data-v="none">반복 없음</button><button data-v="daily">매일</button><button data-v="weekly">요일 지정</button>
      </div>
      <div class="days" id="days" style="display:none">
        ${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button data-d="${i}">${DOW[i]}</button>`).join("")}
      </div>
    </div>
    <div class="f"><label>알림</label><select id="alert">${alertOpts}</select></div>
    <div class="f"><label>메모 (선택)</label><textarea id="memo">${esc(ev.memo || "")}</textarea></div>
  </div>
  <div class="err" id="err"></div>
  ${isNew ? "" : `<button class="del" id="del">일정 삭제</button>`}

  <div class="bar">
    <button onclick="go('back')">취소</button>
    <button class="primary" onclick="save()">저장</button>
  </div>

<script>
  const $ = (id) => document.getElementById(id);
  let rtype = ${JSON.stringify(r.type || "none")};
  let days = new Set(${JSON.stringify(r.days || [])});

  function paint(){
    document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.v === rtype));
    $('days').style.display = rtype === 'weekly' ? 'flex' : 'none';
    document.querySelectorAll('#days button').forEach(b => b.classList.toggle('on', days.has(+b.dataset.d)));
    $('dateLabel').textContent = rtype === 'none' ? '날짜' : '시작일';
  }
  document.querySelectorAll('#seg button').forEach(b => b.onclick = () => {
    rtype = b.dataset.v;
    if (rtype === 'weekly' && days.size === 0 && $('date').value) {
      days.add(new Date($('date').value + 'T00:00').getDay());
    }
    paint();
  });
  document.querySelectorAll('#days button').forEach(b => b.onclick = () => {
    const d = +b.dataset.d; days.has(d) ? days.delete(d) : days.add(d); paint();
  });
  paint();

  function save(){
    const title = $('title').value.trim();
    const date = $('date').value, start = $('start').value, end = $('end').value;
    if (!title) return $('err').textContent = '제목을 입력해 주세요.';
    if (!date) return $('err').textContent = '날짜를 골라 주세요.';
    if (!start) return $('err').textContent = '시작 시간을 골라 주세요.';
    if (end && end <= start) return $('err').textContent = '종료 시간이 시작보다 늦어야 해요.';
    if (rtype === 'weekly' && days.size === 0) return $('err').textContent = '반복할 요일을 하나 이상 골라 주세요.';
    const ev = {
      title, date, start, end,
      repeat: { type: rtype, days: rtype === 'weekly' ? [...days].sort() : [] },
      alertMin: +$('alert').value,
      memo: $('memo').value.trim(),
    };
    go('save:' + JSON.stringify(ev));
  }

  const del = $('del');
  if (del) del.onclick = () => {
    if (del.classList.contains('confirm')) return go('delete');
    del.classList.add('confirm'); del.textContent = '한 번 더 누르면 삭제돼요';
    setTimeout(() => { del.classList.remove('confirm'); del.textContent = '일정 삭제'; }, 3000);
  };
</script>`, css);
}

// ---------- 설정 ----------
async function openSettings(device) {
  while (true) {
    const a = new Alert();
    a.title = "설정";
    a.message = `이 기기: ${device.name}\n알림: ${device.notify ? "켜짐" : "꺼짐"}`;
    a.addAction("기기 이름 바꾸기");
    a.addAction(device.notify ? "이 기기 알림 끄기" : "이 기기 알림 켜기");
    a.addAction("동기화 테스트");
    a.addAction("업데이트 확인");
    a.addCancelAction("닫기");
    const i = await a.present();

    if (i === -1) return;
    if (i === 0) {
      const p = new Alert();
      p.title = "기기 이름";
      p.addTextField("예: 아이폰", device.name);
      p.addAction("저장");
      p.addCancelAction("취소");
      if ((await p.present()) === 0) {
        const v = p.textFieldValue(0).trim();
        if (v) { device.name = v; saveDevice(device); }
      }
    }
    if (i === 1) { device.notify = !device.notify; saveDevice(device); }
    if (i === 3) {
      if (await checkUpdate(true)) return "updated";
    }
    if (i === 2) {
      const data = await loadData();
      data.meta.ping = { by: device.name, at: new Date().toISOString() };
      saveData(data, device);
      const ok = new Alert();
      ok.title = "기록했어요";
      ok.message = "다른 기기에서 하루를 열고 화면 아래\n'동기화 테스트'에 이 기기 이름이 보이면 성공이에요. (몇 초~1분 걸릴 수 있어요)";
      ok.addAction("확인");
      await ok.present();
    }
  }
}

// ---------- 자동 업데이트 ----------
// GitHub 공개 저장소의 최신 코드를 받아 이 스크립트를 교체해요.
const UPDATE_URL = "https://raw.githubusercontent.com/leesw491423-ui/haru/main/haru.js";

function newerThan(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

// manual=true면 결과를 알려줘요. 교체했으면 true (다시 실행됨)
async function checkUpdate(manual) {
  const say = async (title, msg) => {
    if (!manual) return;
    const a = new Alert(); a.title = title; a.message = msg || ""; a.addAction("확인");
    await a.present();
  };
  try {
    const req = new Request(UPDATE_URL + "?t=" + Date.now());
    req.timeoutInterval = 6;
    const code = await req.loadString();
    if (req.response.statusCode !== 200) return (await say("업데이트 서버에 연결하지 못했어요", `상태 ${req.response.statusCode}`)), false;

    const m = code.match(/const VERSION = "([\d.]+)"/);
    // 받은 코드가 온전한지 확인 (중간에 잘렸으면 쓰지 않음)
    const looksOk = m && code.includes('const APP = "하루"') && code.trim().endsWith("await main();");
    if (!looksOk) return (await say("받은 코드가 올바르지 않아 건너뛰었어요")), false;
    if (!newerThan(m[1], VERSION)) return (await say("최신 버전이에요", `v${VERSION}`)), false;

    const fm = FileManager.iCloud().fileExists(module.filename) ? FileManager.iCloud() : FileManager.local();
    fm.writeString(module.filename, code);

    const n = new Notification();
    n.title = `${APP} v${m[1]}로 업데이트했어요`;
    n.body = "새 버전으로 다시 열어요.";
    await n.schedule();
    Safari.open("scriptable:///run?scriptName=" + encodeURIComponent(Script.name()));
    Script.complete();
    return true;
  } catch (e) {
    await say("업데이트 확인 실패", "인터넷 연결을 확인해 주세요.\n" + e);
    return false; // 오프라인이면 지금 버전으로 그냥 실행
  }
}

// ---------- 실행 ----------
async function main() {
  const device = loadDevice();

  if (config.runsInWidget) {
    // 위젯은 5단계에서 만들어요
    const w = new ListWidget();
    w.addText(`${APP} 위젯은 준비 중이에요`);
    Script.setWidget(w);
    Script.complete();
    return;
  }

  // 새 버전이 있으면 받아서 교체하고 다시 실행
  if (await checkUpdate(false)) return;

  const wv = new WebView();

  // 화면의 버튼은 haru://동작 주소로 이동 → 여기서 가로채서 처리
  let resolver = null;
  wv.shouldAllowRequest = (req) => {
    const url = String(req.url || "");
    if (url.startsWith("haru://")) {
      const action = decodeURIComponent(url.slice("haru://".length));
      if (resolver) { const r = resolver; resolver = null; r(action); }
      return false;
    }
    return true;
  };
  const nextAction = () => new Promise((res) => (resolver = res));

  // 화면 상태: home | week | edit
  let view = { name: "home" };
  let back = "home";
  let data = await loadData();

  const render = () => {
    if (view.name === "week") return renderWeek(data);
    if (view.name === "edit") return renderEditor(data.events.find((e) => e.id === view.id));
    return renderHome(data, device);
  };

  await wv.loadHTML(render());
  const closed = wv.present(true).then(() => null);

  while (true) {
    const action = await Promise.race([closed, nextAction()]);
    if (action === null) break;

    const [cmd, ...rest] = action.split(":");
    const arg = rest.join(":");

    if (cmd === "home" || cmd === "week") view = { name: cmd };
    else if (cmd === "add") { back = view.name; view = { name: "edit", id: null }; }
    else if (cmd === "edit") { back = view.name; view = { name: "edit", id: arg }; }
    else if (cmd === "back") view = { name: back };
    else if (cmd === "settings") {
      if ((await openSettings(device)) === "updated") break;
    }
    else if (cmd === "save") {
      const input = JSON.parse(arg);
      data = await loadData(); // 다른 기기 변경분을 먼저 받아오고 저장
      if (view.id) {
        const i = data.events.findIndex((e) => e.id === view.id);
        if (i >= 0) data.events[i] = { ...data.events[i], ...input };
        else data.events.push({ id: view.id, ...input });
      } else {
        data.events.push({ id: newId(), ...input });
      }
      saveData(data, device);
      view = { name: back };
    } else if (cmd === "delete" && view.id) {
      data = await loadData();
      data.events = data.events.filter((e) => e.id !== view.id);
      saveData(data, device);
      view = { name: back };
    }

    if (cmd !== "save" && cmd !== "delete") data = await loadData();
    await wv.loadHTML(render());
  }
  Script.complete();
}

await main();
