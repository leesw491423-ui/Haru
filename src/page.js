// ===== 하루 화면 (웹뷰 안에서 실행) =====
const $app = document.getElementById("app");
let data = BOOT.data;
let device = BOOT.device;
const { DOW, CATS, ROUTINE_COLORS, holiday, ymd, parseYmd, addDays, toMin, fromMin, nowMin, fmtDur, fmtHM, dateLabel, newId } = Core;

window.HARU = {
  data, device, onSaved: null,
  // 다른 기기 변경을 합친 최신 데이터가 오면 반영
  receive(next) {
    data = next; window.HARU.data = data;
    if (!(!S.screen || S.screen === "wrapup" || S.screen === "search")) return;
    // 입력 중이면 다 쓰고 나서(포커스가 빠질 때) 다시 그림
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.addEventListener("blur", () => setTimeout(render, 50), { once: true }); return; }
    render();
  },
};

// ---------- Scriptable과 통신 (차례대로 하나씩) ----------
const outbox = [];
let sending = false;
function go(a) {
  if (a === "save" && outbox.includes("save")) return;
  outbox.push(a);
  if (!sending) flush();
}
function flush() {
  if (!outbox.length) { sending = false; return; }
  sending = true;
  const a = outbox.shift();
  if (window.HARU_TEST) window.HARU_TEST.push(a); else location.href = "haru://" + encodeURIComponent(a);
  setTimeout(flush, 150);
}
// 저장 확인: 4초 안에 Scriptable이 "저장됨"을 알려주지 않으면 경고 (스크립트가 꺼진 화면에서 저장하는 경우 등)
let ackTimer = null;
function expectAck() {
  clearTimeout(ackTimer);
  ackTimer = setTimeout(() => {
    let el = document.getElementById("saveWarn");
    if (!el) { el = document.createElement("div"); el.id = "saveWarn"; el.className = "savewarn"; document.body.appendChild(el); }
    el.innerHTML = "⚠️ 저장이 안 되고 있어요. 하루를 X로 닫고 다시 열어주세요.";
  }, 8000);
}
window.HARU.ack = () => { clearTimeout(ackTimer); const el = document.getElementById("saveWarn"); if (el) el.remove(); };
function save(msg) { clearTimeout(saveSoonT); window.HARU.data = data; go("save"); expectAck(); if (msg) toast(msg); }
// 휠을 돌리는 동안 여러 번 바뀌는 값은 멈춘 뒤 한 번만 저장
let saveSoonT = null;
function saveSoon(msg) { clearTimeout(saveSoonT); saveSoonT = setTimeout(() => save(msg), 900); }
function saveTimer() { window.HARU.data = data; go("timer"); expectAck(); }
function saveDevice() { window.HARU.device = device; go("device"); }

let toastT;
function toast(msg) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1600);
}

// ---------- 상태 ----------
const TABS = ["today", "calendar", "study", "settings"];
const S = {
  tab: TABS.includes(BOOT.open) ? BOOT.open : BOOT.open === "exercise" || BOOT.open === "report" ? "study" : "today",
  rview: BOOT.open === "report" ? "record" : "today", // 루틴 탭 안: 오늘 / 기록
  screen: BOOT.open === "wrapup" ? "wrapup" : BOOT.open === "timer" ? "timer" : null,
  sel: ymd(new Date()),
  calMode: "month",
  calMonth: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
  reportMode: "week",
  edit: null, routine: null, search: "", timerMode: "focus", timerPick: null,
  confirmDel: false, todoText: "", todoDue: "",
  memo: null, planWeek: 1, move: null, exPick: "러닝", exMinPick: 30, rseg: BOOT.open === "exercise" ? "exercise" : "study",
};

// ---------- 도우미 ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date();
const todayKey = () => ymd(new Date());
const I = {
  plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  play: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg>',
  pause: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  reset: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  flame: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z"/></svg>',
  nav: {
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    study: '<path d="M3 6c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0zM21 6c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  },
};
const NAV_LABEL = { today: "오늘", calendar: "일정", study: "루틴", settings: "설정" };

function dayLog(key) { return data.study[key] || (data.study[key] = {}); }
function doneList(key) { return data.done[key] || (data.done[key] = []); }
function isDone(key, id) { return (data.done[key] || []).includes(id); }
function nameOf(id) {
  const r = data.routines.find((x) => x.id === id); if (r) return r.subject;
  const e = data.events.find((x) => x.id === id); if (e) return e.title;
  return id === "free" ? "자유 공부" : "기타";
}
function colorOf(id, i) {
  const r = data.routines.find((x) => x.id === id); if (r) return r.color;
  return ROUTINE_COLORS[i % ROUTINE_COLORS.length];
}
function daysLabel(days) {
  const s = days.slice().sort().join();
  if (days.length === 7) return "매일";
  if (s === "1,2,3,4,5") return "평일";
  if (s === "0,6") return "주말";
  return days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((i) => DOW[i]).join("·");
}
// 시간 칸 글자: 하루 종일 일정은 "종일", 시간 안 정한 운동은 "언제든"
function tLabel(it) { return it.allDay ? (it.kind === "exercise" ? "언제든" : "종일") : it.start; }
// 일요일·공휴일 빨강, 토요일 파랑
function dayColor(d) { const k = ymd(d); return d.getDay() === 0 || holiday(k) ? "#e5484d" : d.getDay() === 6 ? "#3b82f6" : ""; }
function untilText(min) { if (min < 60) return `${min}분 후`; const h = Math.floor(min / 60), m = min % 60; return m ? `${h}시간 ${m}분 후` : `${h}시간 후`; }

// 공부 완료 토글 (기록이 없으면 계획한 시간만큼 기록)
function toggleStudyDone(key, id, dur) {
  const list = doneList(key);
  const log = dayLog(key);
  const i = list.indexOf(id);
  if (i >= 0) {
    list.splice(i, 1);
    if (log["auto:" + id]) { log[id] = Math.max(0, (log[id] || 0) - log["auto:" + id]); delete log["auto:" + id]; if (!log[id]) delete log[id]; }
  } else {
    list.push(id);
    const sk = list.indexOf("skip:" + id); if (sk >= 0) list.splice(sk, 1);
    const have = log[id] || 0;
    if (dur && have < dur) { log["auto:" + id] = dur - have; log[id] = dur; }
  }
  if (!Object.keys(log).length) delete data.study[key]; // 운동 체크 등으로 빈 기록이 생기지 않게
}
function studyMinutes(key) {
  const log = data.study[key] || {};
  return Object.entries(log).filter(([k]) => !k.startsWith("auto:")).reduce((a, [, v]) => a + v, 0);
}

// ---------- 공통 조각 ----------
function itemRow(it, opt = {}) {
  const n = nowMin();
  const past = opt.isToday && !it.allDay && Math.max(it.endMin, it.startMin + 1) <= n;
  const right = it.kind === "study" || it.kind === "exercise" || it.cat === "study"
    ? `<button class="check ${it.done ? "on" : ""}" data-a="toggleDone" data-id="${it.id}" data-key="${opt.key}" data-dur="${it.dur || 0}" aria-label="완료">${it.done ? I.check : ""}</button>`
    : `<span class="tag" style="color:${it.c};background:${it.bg}">${esc(it.tag)}</span>`;
  const meta = [it.rep, it.place, it.kind === "study" || (it.kind === "exercise" && !it.allDay) ? fmtDur(it.dur) : ""].filter(Boolean).join(" · ");
  return `<div class="item ${past ? "past" : ""} ${it.done ? "done" : ""}" data-a="openItem" data-id="${it.id}" data-kind="${it.kind}" data-key="${opt.key}">
    <div class="t">${it.allDay ? (it.kind === "exercise" ? "언제든" : "종일") : esc(it.start)}</div>
    <div class="bar" style="background:${it.c}"></div>
    <div class="title">${esc(it.title)}${meta ? `<div class="mini">${esc(meta)}</div>` : ""}</div>
    ${right}
  </div>`;
}

function navBar() {
  return `<nav class="nav">${TABS.map((t) => `<button class="${S.tab === t ? "on" : ""}" data-a="tab" data-tab="${t}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${I.nav[t]}</svg>${NAV_LABEL[t]}</button>`).join("")}</nav>`;
}

// ---------- 오늘 ----------
function viewToday() {
  const d = today(), key = ymd(d);
  const items = Core.itemsForDate(data, d);
  const { current, next } = Core.nowAndNext(items, d);
  const st = Core.dayStudy(data, d);
  const mins = studyMinutes(key);
  const goal = data.settings.goalMin || 120;
  const pct = Math.min(100, Math.round((mins / goal) * 100));
  const streak = Core.streak(data, d);
  const dd = Core.upcomingDdays(data, d)[0];
  const n = nowMin();
  const todos = data.todos.filter((t) => !t.done && t.due && t.due <= key);
  const wrapSoon = n >= toMin(data.settings.wrapupTime) - 60;
  const curPct = current ? Math.min(100, Math.round(((n - current.startMin) / Math.max(1, current.endMin - current.startMin)) * 100)) : 0;

  return `<div class="col">
  <div class="between" style="align-items:flex-end">
    <div><div class="sub" style="font-size:14px;${dayColor(d) ? `color:${dayColor(d)}` : ""}">${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일${holiday(key) ? ` · ${esc(holiday(key))}` : ""}</div><h1>오늘</h1></div>
    ${streak ? `<span class="pill">${I.flame} 공부 ${streak}일 연속</span>` : ""}
  </div>
  <div class="grid2">
    <div class="card ${current ? "now" : ""}" ${current ? `data-a="openItem" data-id="${current.id}" data-kind="${current.kind}" data-key="${key}"` : ""}>
      <div class="sub" style="font-size:12px">지금</div>
      ${current ? `<div class="big">${esc(current.title)}</div><div class="sub" style="font-size:12px;margin-top:4px">${current.start} – ${current.end} · ${Math.max(0, current.endMin - n)}분 남음</div>
      <div class="prog" style="background:rgba(255,255,255,.3)"><div style="width:${curPct}%;background:#fff"></div></div>` : `<div class="big" style="font-size:15px;color:var(--sub);font-weight:600">진행 중인 일 없음</div>`}
    </div>
    <div class="card" ${next ? `data-a="openItem" data-id="${next.id}" data-kind="${next.kind}" data-key="${key}"` : ""}>
      <div class="sub" style="font-size:12px">다음</div>
      ${next ? `<div class="big">${esc(next.title)}</div><div class="sub" style="font-size:12px;margin-top:4px">${next.start} · ${untilText(next.startMin - n)}</div>` : `<div class="big" style="font-size:15px;color:var(--sub);font-weight:600">남은 일정 없음</div>`}
    </div>
  </div>
  <div class="card row" data-a="tab" data-tab="study">
    <div style="width:54px;height:54px;border-radius:50%;flex:none;background:conic-gradient(var(--green) 0 ${pct}%, var(--line) ${pct}% 100%);display:flex;align-items:center;justify-content:center"><div style="width:40px;height:40px;border-radius:50%;background:var(--card);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800">${pct}%</div></div>
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">오늘 공부 ${fmtHM(mins)} / ${fmtHM(goal)}</div><div class="sub" style="margin-top:3px">완료 ${st.doneCount} · 남음 ${st.total - st.doneCount - st.skipCount} · 일정 ${items.filter((i) => i.kind === "event").length}개</div></div>
    ${dd ? `<div style="background:#dc26261f;color:#dc2626;border-radius:10px;padding:6px 9px;font-size:12px;font-weight:800;text-align:center;max-width:84px">${esc(dd.title)}<br>${dd.n === 0 ? "D-day" : "D-" + dd.n}</div>` : ""}
  </div>
  ${exTodayCard(d)}
  ${examCards(d)}
  ${reviewBlock(key)}
  ${wrapSoon ? `<button class="btn full" style="background:#1e1b4b;color:#fff" data-a="screen" data-s="wrapup">${d.getDay() === 0 ? "하루 마무리 · 주간 회고 →" : "하루 마무리하기 →"}</button>` : ""}
  ${todos.length ? `<h2>오늘까지 할 일</h2><div class="list">${todos.map(todoRow).join("")}</div>` : ""}
  <div class="between"><h2>타임라인</h2><button class="link" data-a="tab" data-tab="calendar">달력 보기</button></div>
  <div class="list">${items.length ? items.map((it) => itemRow(it, { isToday: true, key })).join("") : `<div class="empty">오늘 등록된 일정이 없어요.<br>＋ 버튼으로 일정을, 공부 탭에서 루틴을 추가해 보세요.</div>`}</div>
</div>`;
}


// 오늘 운동 카드
function exTodayCard(d) {
  const x = Core.dayExercise(data, d);
  if (!x.items.length && !x.count && !data.routines.some((r) => r.type === "exercise")) return "";
  const wk = Core.exRange(data, Core.weekStart(d), 7), goal = data.settings.exWeeklyGoal || 3;
  const status = x.count ? `✓ ${x.names.join(", ")} · ${fmtDur(x.minutes)}` : x.left.length ? x.left.map((it) => `${it.title}${it.allDay ? "" : " " + it.start}`).join(", ") + " 예정" : "오늘은 쉬는 날";
  return `<div class="card row" data-a="openEx">
    <div style="width:44px;height:44px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;font-size:22px;background:${x.count ? "#8b5cf6" : "#8b5cf61f"}">${x.count ? "💪" : "🏃"}</div>
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">오늘 운동 ${x.count ? "완료" : x.left.length ? "아직" : ""}</div><div class="sub" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(status)}</div></div>
    <div class="mini" style="text-align:right;flex:none">이번 주<br><b style="color:#8b5cf6;font-size:14px">${wk.count}/${goal}회</b></div>
  </div>`;
}

// 시험 모드 카드
function examCards(d) {
  const plans = Core.examPlans(data, d);
  if (!plans.length) return "";
  return plans.map((p) => {
    const pct = Math.min(100, Math.round((p.studied / p.goal) * 100));
    const todayPct = Math.min(100, Math.round((p.todayDone / Math.max(1, p.perDay)) * 100));
    return `<div class="card" style="border:2px solid #dc262633" data-a="openEvent" data-id="${p.id}" data-key="">
      <div class="between"><b>${esc(p.title)} ${p.n === 0 ? "D-day" : "D-" + p.n}</b><span class="tag" style="color:#dc2626;background:#dc26261f">시험 모드</span></div>
      <div class="sub" style="margin-top:4px">${p.left ? `남은 공부 ${fmtDur(p.left)} · 하루 <b style="color:var(--text)">${fmtDur(p.perDay)}</b> 필요` : "목표 공부량을 다 채웠어요! 🎉"}</div>
      <div class="prog"><div style="width:${pct}%;background:#dc2626"></div></div>
      <div class="mini" style="margin-top:6px">전체 ${fmtHM(p.studied)} / ${fmtHM(p.goal)} · 오늘 ${fmtHM(p.todayDone)} / ${fmtHM(p.perDay)} (${todayPct}%)</div>
    </div>`;
  }).join("");
}
// 오늘 복습
function reviewBlock(key) {
  const due = Core.reviewsDue(data, key);
  if (!due.length) return "";
  return `<div class="between"><h2>오늘 복습</h2><span class="sub">${due.length}개</span></div>
  <div class="list">${due.map((r) => `<div class="item">
    <button class="check" data-a="reviewDone" data-id="${r.id}" data-due="${r.due}" aria-label="복습 완료"></button>
    <div class="title">${esc(r.title)}<div class="mini">${r.base.slice(5).replace("-", "/")}에 공부 · ${r.step}일차 복습${r.overdue ? " · 밀림" : ""}</div></div>
  </div>`).join("")}</div>`;
}


// 비워둘 수 있는 날짜 칸: 비어 있으면 "추가" 버튼, 있으면 날짜 + ✕ 지우기
function optDate(label, value, field, def, wrapStyle = "") {
  return `<div class="field" style="${wrapStyle}"><span>${label}</span>${value
    ? `<span class="row" style="gap:6px"><input type="date" value="${value}" data-in="${field}" style="max-width:none"><button class="icon" style="width:34px;height:34px;font-size:15px" data-a="optClear" data-f="${field}" aria-label="${label} 지우기">✕</button></span>`
    : `<button class="link" data-a="optSet" data-f="${field}" data-v="${def}">＋ 날짜 정하기</button>`}</div>`;
}
function setField(f, v) {
  if (f === "ev.endDate") S.edit.ev.endDate = v;
  else if (f === "ev.until") S.edit.ev.repeat.until = v;
  else if (f === "r.pausedUntil") S.routine.pausedUntil = v;
  else if (f === "todoDue") S.todoDue = v;
}

function todoRow(t) {
  const over = t.due && t.due < todayKey() && !t.done;
  return `<div class="item ${t.done ? "done" : ""}">
    <button class="check ${t.done ? "on" : ""}" data-a="toggleTodo" data-id="${t.id}" aria-label="완료">${t.done ? I.check : ""}</button>
    <div class="title">${esc(t.title)}</div>
    ${t.due ? `<span class="mini" style="${over ? "color:#dc2626;font-weight:700" : ""}">${over ? "지남 " : "마감 "}${t.due.slice(5).replace("-", "/")}</span>` : ""}
    <button class="link" style="color:var(--sub);font-size:13px" data-a="delTodo" data-id="${t.id}" aria-label="삭제">삭제</button>
  </div>`;
}

// ---------- 일정 (달력) ----------
function viewCalendar() {
  const sel = parseYmd(S.sel);
  const items = Core.itemsForDate(data, sel);
  const todosSel = data.todos.filter((t) => t.due === S.sel);
  const open = data.todos.filter((t) => !t.done).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  const doneT = data.todos.filter((t) => t.done).slice(-3);
  return `<div class="col">
  <div class="between">
    <h1>${S.calMode === "month" ? `${S.calMonth.getFullYear()}년 ${S.calMonth.getMonth() + 1}월` : "이번 주"}</h1>
    <div class="row" style="gap:6px">
      <button class="icon" style="border-radius:12px;background:var(--card)" data-a="screen" data-s="search" aria-label="검색">${I.search}</button>
      <button class="icon" style="border-radius:12px;background:var(--card)" data-a="calMove" data-d="-1" aria-label="이전">‹</button>
      <button class="icon" style="border-radius:12px;background:var(--card)" data-a="calMove" data-d="1" aria-label="다음">›</button>
    </div>
  </div>
  <div class="chips">
    <button class="chip" data-a="openPlan" data-w="1" style="background:var(--blue);color:#fff;font-weight:700">주간 계획</button>
    <button class="chip ${S.calMode === "week" ? "on" : ""}" data-a="calMode" data-m="week">주</button>
    <button class="chip ${S.calMode === "month" ? "on" : ""}" data-a="calMode" data-m="month">월</button>
    <button class="chip" data-a="calToday">오늘로</button>
  </div>
  ${S.calMode === "month" ? monthGrid() : weekList()}
  ${nextHolidayLine()}
  <div class="between"><h2 style="color:${dayColor(sel) || "inherit"}">${dateLabel(sel)}${holiday(S.sel) ? ` · ${esc(holiday(S.sel))}` : ""}</h2><button class="link" data-a="newEvent" data-date="${S.sel}">＋ 일정</button></div>
  <div class="list">${items.length || todosSel.length ? items.map((it) => itemRow(it, { isToday: S.sel === todayKey(), key: S.sel })).join("") + todosSel.map(todoRow).join("") : `<div class="empty">이 날은 일정이 없어요.</div>`}</div>
  <div class="between"><h2>할 일</h2><span class="sub">시간 없는 일 · 마감일</span></div>
  <div class="card col" style="gap:8px">
    <input class="input" id="todoText" placeholder="예: 건강검진 예약하기" value="${esc(S.todoText)}" data-in="todoText">
    <div class="row"><div style="flex:1">${optDate("마감일", S.todoDue, "todoDue", todayKey(), "border:none;padding:0;min-height:40px")}</div><button class="btn primary" data-a="addTodo">추가</button></div>
  </div>
  ${open.length || doneT.length ? `<div class="list">${open.map(todoRow).join("")}${doneT.map(todoRow).join("")}</div>` : ""}
</div>`;
}

function nextHolidayLine() {
  const k = todayKey();
  const next = Object.keys(Core.HOLIDAYS).filter((x) => x > k).sort()[0];
  if (!next) return "";
  const n = Core.daysBetween(today(), parseYmd(next));
  return `<div class="mini" style="text-align:center">다음 공휴일 · <b style="color:#e5484d">${esc(Core.HOLIDAYS[next])}</b> ${dateLabel(parseYmd(next))} · ${n}일 뒤</div>`;
}
function dotsFor(d) {
  const cs = [];
  for (const it of Core.itemsForDate(data, d)) { const c = it.kind === "study" ? "#059669" : it.c; if (!cs.includes(c)) cs.push(c); }
  if (data.todos.some((t) => !t.done && t.due === ymd(d)) && !cs.includes("#b91c1c")) cs.push("#b91c1c");
  return cs.slice(0, 3);
}

function monthGrid() {
  const m = S.calMonth;
  const first = new Date(m.getFullYear(), m.getMonth(), 1);
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(`<div></div>`);
  for (let d = 1; d <= days; d++) {
    const dt = new Date(m.getFullYear(), m.getMonth(), d);
    const key = ymd(dt);
    const dow = dt.getDay();
    const color = dayColor(dt) || "inherit";
    const hol = holiday(key);
    cells.push(`<button class="${key === S.sel ? "sel" : key === todayKey() ? "today" : ""}" data-a="pickDay" data-key="${key}" aria-label="${d}일${hol ? " " + hol : ""}"><span class="n" style="${key === S.sel || key === todayKey() ? "" : `color:${color}`}">${d}</span>${hol ? `<span class="hol">${esc(hol.replace(" 연휴", "").replace("대체공휴일", "대체"))}</span>` : ""}<span class="dots">${dotsFor(dt).map((c) => `<i style="background:${c}"></i>`).join("")}</span></button>`);
  }
  return `<div class="card" style="padding:10px 8px"><div class="cal">${DOW.map((x, i) => `<div class="h" style="${i === 0 ? "color:#e5484d" : i === 6 ? "color:#3b82f6" : ""}">${x}</div>`).join("")}${cells.join("")}</div></div>`;
}

function weekList() {
  const sel = parseYmd(S.sel);
  const mon = addDays(sel, -((sel.getDay() + 6) % 7));
  let html = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i), key = ymd(d);
    const items = Core.itemsForDate(data, d);
    html += `<div class="card" style="padding:10px 14px;${key === S.sel ? "outline:2px solid var(--blue)" : ""}" data-a="pickDay" data-key="${key}">
      <div class="between"><b style="color:${dayColor(d) || (key === todayKey() ? "var(--blue)" : "inherit")}">${DOW[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}${key === todayKey() ? " · 오늘" : ""}${holiday(key) ? " · " + esc(holiday(key)) : ""}</b><span class="sub">${items.length}개</span></div>
      ${items.slice(0, 4).map((it) => `<div class="row" style="gap:8px;margin-top:6px;font-size:14px"><span style="width:4px;height:16px;border-radius:2px;background:${it.c}"></span><span class="sub" style="width:40px">${tLabel(it)}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.title)}</span></div>`).join("")}
      ${items.length > 4 ? `<div class="mini" style="margin-top:4px">외 ${items.length - 4}개</div>` : ""}
    </div>`;
  }
  return `<div class="col" style="gap:8px">${html}</div>`;
}

// ---------- 공부 ----------
function viewStudy() {
  const d = today(), key = ymd(d);
  const mon = addDays(d, -((d.getDay() + 6) % 7));
  const week = [];
  for (let i = 0; i < 7; i++) {
    const dt = addDays(mon, i), k = ymd(dt);
    const s = Core.dayStudy(data, dt);
    const need = s.total - s.skipCount;
    let mark = "", bg = "var(--line)", fg = "var(--sub)";
    if (s.total === 0) mark = "–";
    else if (s.doneCount >= need && need > 0) { mark = "✓"; bg = "var(--green)"; fg = "#fff"; }
    else if (s.doneCount > 0) { mark = "½"; bg = "#a7e3cb"; fg = "#065f46"; }
    week.push(`<div><div class="b" style="background:${bg};color:${fg};${k === key ? "outline:2px solid var(--green)" : ""}">${mark}</div><div class="mini" style="${dayColor(dt) ? `color:${dayColor(dt)}` : ""}">${DOW[dt.getDay()]}</div></div>`);
  }
  const st = Core.dayStudy(data, d);
  const n = nowMin();
  const missed = st.items.filter((it) => !it.done && !it.skipped && it.endMin <= n);
  let suggest = "";
  if (missed.length) {
    const it = missed[0];
    const tmr = addDays(d, 1);
    const slot = Core.freeSlots(data, tmr, it.dur)[0];
    if (slot) suggest = `<div class="warn"><b>빈 시간 제안</b> · 오늘 「${esc(it.title)}」를 못 했어요. 내일 ${fromMin(slot[0])}–${fromMin(slot[0] + it.dur)}이 비어 있어요.
      <div class="row" style="margin-top:8px"><button class="btn" style="background:#f59e0b;color:#fff;padding:8px 12px;font-size:14px" data-a="moveStudy" data-id="${it.id}" data-start="${slot[0]}">내일로 넣기</button><button class="btn" style="background:#fdecc8;color:#92400e;padding:8px 12px;font-size:14px" data-a="skipStudy" data-id="${it.id}">건너뛰기</button></div></div>`;
  }
  const streak = Core.streak(data, d);
  const rows = st.items.map((it) => {
    const pct = Math.min(100, Math.round((it.studied / Math.max(1, it.dur)) * 100));
    const status = it.done ? "완료" : it.skipped ? "건너뜀" : it.studied ? `${it.studied}분째` : it.endMin <= n ? "놓침" : "";
    return `<div class="card row" style="padding:12px 14px">
      <div style="width:44px;height:44px;border-radius:14px;background:${it.c}22;color:${it.c};display:flex;align-items:center;justify-content:center;font-weight:800;flex:none">${esc(it.title.slice(0, 1))}</div>
      <div style="flex:1;min-width:0" data-a="editRoutine" data-id="${it.id}">
        <div style="font-size:16px;font-weight:700;${it.done ? "text-decoration:line-through;color:var(--sub)" : ""}">${esc(it.title)}</div>
        <div class="mini">${daysLabel(it.src.days)} ${it.start} · ${fmtDur(it.dur)}${status ? " · " + status : ""}${it.src.weeklyGoalMin ? ` · 이번 주 ${fmtHM(Core.weekMinutes(data, it.id, d))}/${fmtHM(it.src.weeklyGoalMin)}` : ""}</div>
        ${(data.notes[key] || []).filter((n) => n.sid === it.id).map((n) => `<div class="mini" style="margin-top:4px">📝 ${esc(n.text)}</div>`).join("")}
        <div class="prog" style="height:5px;margin-top:7px"><div style="width:${it.done ? 100 : pct}%;background:${it.c}"></div></div>
      </div>
      ${it.done ? `<button class="link" style="font-size:13px" data-a="memo" data-id="${it.id}">메모</button><button class="check on" style="width:44px;height:44px" data-a="toggleDone" data-id="${it.id}" data-key="${key}" data-dur="${it.dur}" aria-label="완료 취소">${I.check}</button>`
        : `<button class="icon" style="background:#e3f6ee;color:#059669" data-a="startTimer" data-id="${it.id}" aria-label="타이머">${I.play}</button>
           <button class="check" style="width:44px;height:44px" data-a="toggleDone" data-id="${it.id}" data-key="${key}" data-dur="${it.dur}" aria-label="완료"></button>`}
    </div>`;
  }).join("");
  const studyRs = data.routines.filter((r) => r.type !== "exercise");
  const paused = studyRs.filter((r) => Core.isPaused(r, key));
  const others = studyRs.filter((r) => !(r.days || []).includes(d.getDay()) && !Core.isPaused(r, key));
  return `<div class="col">
  ${routineHeader("공부", `<button class="btn green" data-a="newRoutine">＋ 공부 루틴</button>`)}
  <div class="card">
    <div class="between"><b>이번 주 달성</b><span class="sub">${streak ? `${streak}일 연속` : "오늘부터 시작!"}</span></div>
    <div class="week" style="margin-top:12px">${week.join("")}</div>
  </div>
  ${suggest}
  ${reviewBlock(key)}
  <div class="between"><h2>오늘 루틴</h2><span class="sub">${st.doneCount} / ${st.total} 완료 · ${fmtHM(studyMinutes(key))}</span></div>
  ${rows || `<div class="card empty">오늘은 공부 루틴이 없어요.<br>＋ 루틴으로 과목·요일·시간을 등록하면 매일 자동으로 나와요.</div>`}
  <button class="btn full" style="background:#064e3b;color:#fff" data-a="startTimer" data-id="">자유 공부 타이머</button>
  ${paused.length ? `<h2>멈춘 루틴</h2><div class="list">${paused.map((r) => `<div class="item" data-a="editRoutine" data-id="${r.id}"><div class="bar" style="background:${r.color};opacity:.4"></div><div class="title" style="color:var(--sub)">${esc(r.subject)}<div class="mini">${r.pausedUntil ? `${r.pausedUntil.slice(5).replace("-", "/")}까지 멈춤` : "멈춤"} · ${daysLabel(r.days)} ${r.start}</div></div><button class="link" data-a="resumeRoutine" data-id="${r.id}">다시 시작</button></div>`).join("")}</div>` : ""}
  ${others.length ? `<h2>다른 날 루틴</h2><div class="list">${others.map((r) => `<div class="item" data-a="editRoutine" data-id="${r.id}"><div class="bar" style="background:${r.color}"></div><div class="title">${esc(r.subject)}<div class="mini">${daysLabel(r.days)} ${r.start} · ${fmtDur(r.dur)}</div></div><span class="mini">수정</span></div>`).join("")}</div>` : ""}
</div>`;
}

function routineSeg() {
  return `<div class="chips"><button class="chip ${S.rseg === "study" ? "on" : ""}" data-a="rseg" data-v="study" style="flex:1">📚 공부</button><button class="chip ${S.rseg === "exercise" ? "on" : ""}" data-a="rseg" data-v="exercise" style="flex:1">💪 운동</button></div>`;
}

// ---------- 운동 ----------
function viewExercise() {
  const d = today(), key = ymd(d);
  const ws = Core.weekStart(d);
  const goal = data.settings.exWeeklyGoal || 3;
  const wk = Core.exRange(data, ws, 7);
  const streak = Core.exWeekStreak(data, d);
  const week = [];
  for (let i = 0; i < 7; i++) {
    const dt = addDays(ws, i), k = ymd(dt), x = Core.dayExercise(data, dt);
    const on = x.count > 0;
    week.push(`<div><div class="b" style="background:${on ? "#8b5cf6" : "var(--line)"};color:${on ? "#fff" : "var(--sub)"};${k === key ? "outline:2px solid #8b5cf6" : ""}">${on ? (x.count > 1 ? x.count : "✓") : k > key ? "" : "–"}</div><div class="mini" style="${dayColor(dt) ? `color:${dayColor(dt)}` : ""}">${DOW[dt.getDay()]}</div></div>`);
  }
  const today_ = Core.dayExercise(data, d);
  const exRs = data.routines.filter((r) => r.type === "exercise");
  const rows = today_.items.map((it) => `<div class="card row" style="padding:12px 14px">
      <div style="width:44px;height:44px;border-radius:14px;background:${it.c}22;color:${it.c};display:flex;align-items:center;justify-content:center;font-weight:800;flex:none">${esc(it.title.slice(0, 1))}</div>
      <div style="flex:1;min-width:0" data-a="editRoutine" data-id="${it.id}">
        <div style="font-size:16px;font-weight:700;${it.done ? "text-decoration:line-through;color:var(--sub)" : ""}">${esc(it.title)}</div>
        <div class="mini">${daysLabel(it.src.days)} ${it.allDay ? "언제든" : it.start} · 목표 ${fmtDur(it.dur)}${it.done ? " · 완료" : it.skipped ? " · 건너뜀" : ""}</div>
      </div>
      ${it.done ? `<select class="input" aria-label="운동한 시간" data-in="exMin" data-id="${it.id}" style="width:auto;padding:8px 8px;font-size:15px">${minOptions(it.exMin)}</select>` : ""}
      <button class="check ${it.done ? "on" : ""}" style="width:44px;height:44px" data-a="toggleDone" data-id="${it.id}" data-key="${key}" data-dur="0" aria-label="${it.done ? "완료 취소" : "운동 완료"}">${it.done ? I.check : ""}</button>
    </div>`).join("");
  const logs = today_.logs.map((l) => `<div class="item"><div class="bar" style="background:${Core.exColor(l.name)}"></div><div class="title">${esc(l.name)} · ${fmtDur(l.min || 0)}${l.memo ? `<div class="mini">${esc(l.memo)}</div>` : ""}</div><span class="tag" style="color:#8b5cf6;background:#8b5cf61f">기록</span><button class="link" style="color:var(--sub);font-size:13px" data-a="delExLog" data-id="${l.id}">삭제</button></div>`).join("");
  return `<div class="col">
  ${routineHeader("운동", `<button class="btn" style="background:#8b5cf6;color:#fff" data-a="newExRoutine">＋ 운동 루틴</button>`)}
  <div class="card">
    <div class="between"><b>이번 주 ${wk.count}회 / 목표 ${goal}회 · ${fmtHM(wk.minutes)}</b><span class="sub">${streak ? `목표 ${streak}주 연속 달성` : wk.count >= goal ? "이번 주 목표 달성! 🎉" : `${goal - wk.count}회 남음`}</span></div>
    <div class="prog" style="height:8px"><div style="width:${Math.min(100, Math.round((wk.count / goal) * 100))}%;background:#8b5cf6"></div></div>
    <div class="week" style="margin-top:12px">${week.join("")}</div>
  </div>
  <div class="between"><h2>오늘 운동</h2><span class="sub">${today_.count ? `${today_.count}개 · ${fmtDur(today_.minutes)}` : "아직 안 했어요"}</span></div>
  ${rows}
  <div class="card col" style="gap:10px">
    <div class="sub">방금 한 운동 체크하기</div>
    <div class="chips">${Core.EX_TYPES.map((t) => `<button class="chip" style="${S.exPick === t.name ? `background:${t.c};color:#fff;font-weight:700` : `background:${t.c}1f;color:${t.c}`}" data-a="exPick" data-name="${t.name}">${t.name}</button>`).join("")}</div>
    <div class="sub">운동한 시간</div>
    <div class="chips">${[10, 20, 30, 45, 60, 90].map((m) => `<button class="chip blue ${S.exMinPick === m ? "on" : ""}" data-a="exMinPick" data-m="${m}">${fmtDur(m)}</button>`).join("")}</div>
    <label class="field" style="padding:0;border:none;min-height:40px"><span class="sub">직접 고르기</span><select class="input" data-in="exMinPick" style="width:auto;padding:8px 10px">${minOptions(S.exMinPick)}</select></label>
    <input class="input" id="exMemo" placeholder="메모 (선택) 예: 5km, 팔굽혀펴기 3세트" style="padding:9px 12px">
    <button class="btn full" style="background:#8b5cf6;color:#fff;font-size:16px" data-a="addExLog">✓ ${esc(S.exPick)} ${fmtDur(S.exMinPick)} 했어요</button>
  </div>
  ${logs ? `<div class="list">${logs}</div>` : ""}
  ${exRs.length ? `<h2>운동 루틴</h2><div class="list">${exRs.map((r) => `<div class="item" data-a="editRoutine" data-id="${r.id}"><div class="bar" style="background:${r.color}"></div><div class="title">${esc(r.subject)}<div class="mini">${daysLabel(r.days)} ${r.start || "언제든"} · ${fmtDur(r.dur)}${Core.isPaused(r, key) ? " · 멈춤" : ""}</div></div><span class="mini">수정</span></div>`).join("")}</div>` : `<div class="card empty">＋ 운동 루틴으로 러닝·탁구·맨몸운동을 요일별로 등록하면<br>그날 화면에 나오고 알림도 와요.</div>`}
  <div class="list"><label class="field"><span>주간 목표</span><select data-in="set.exWeeklyGoal">${[1, 2, 3, 4, 5, 6, 7, 10, 14].map((n) => `<option value="${n}" ${n === goal ? "selected" : ""}>주 ${n}회</option>`).join("")}</select></label></div>
</div>`;
}
// 운동 시간 고르기 (스크롤 휠): 5분 ~ 3시간
function minOptions(cur) {
  const list = [];
  for (let m = 5; m <= 180; m += 5) list.push(m);
  if (cur && !list.includes(cur)) list.push(cur), list.sort((a, b) => a - b);
  return list.map((m) => `<option value="${m}" ${m === cur ? "selected" : ""}>${fmtDur(m)}</option>`).join("");
}
function exHeatmap(d) {
  const weeks = 16, start = addDays(Core.weekStart(d), -7 * (weeks - 1));
  const lv = (n) => (n <= 0 ? "var(--line)" : n === 1 ? "#c4b5fd" : n === 2 ? "#8b5cf6" : "#6d28d9");
  let cols = "", total = 0;
  for (let w = 0; w < weeks; w++) {
    let cells = "";
    for (let i = 0; i < 7; i++) {
      const dt = addDays(start, w * 7 + i), k = ymd(dt), n = k > todayKey() ? -1 : Core.dayExercise(data, dt).count;
      if (n > 0) total++;
      cells += `<i style="display:block;width:100%;aspect-ratio:1;border-radius:3px;background:${n < 0 ? "transparent" : lv(n)}"></i>`;
    }
    cols += `<div style="display:grid;gap:3px">${cells}</div>`;
  }
  return `<div class="card"><div class="between"><b>운동 잔디</b><span class="sub">최근 16주 · ${total}일</span></div><div style="display:grid;grid-template-columns:repeat(${weeks},minmax(0,1fr));gap:3px;margin-top:12px">${cols}</div></div>`;
}

// ---------- 공부 루틴 편집 ----------
function viewRoutine() {
  const r = S.routine;
  const durs = [10, 15, 20, 25, 30, 40, 45, 50, 60, 90, 120, 180];
  const alerts = [[-1, "알림 없음"], ...[0, 1, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120].map((m) => [m, Core.alertLabel(m)])];
  if (r.alertMin != null && !alerts.some(([v]) => v === r.alertMin)) alerts.push([r.alertMin, Core.alertLabel(r.alertMin)]);
  const ex = r.type === "exercise";
  return `<div class="col">
  <div class="top"><button class="link" data-a="closeScreen">취소</button><h2>${r.id ? (ex ? "운동 루틴 수정" : "루틴 수정") : ex ? "새 운동 루틴" : "새 공부 루틴"}</h2><button class="link b" data-a="saveRoutine">저장</button></div>
  <input class="input" id="rSubject" placeholder="${ex ? "운동 (예: 러닝)" : "과목 (예: 영어 단어)"}" value="${esc(r.subject)}" data-in="r.subject">
  ${ex ? `<div class="chips">${Core.EX_TYPES.map((t) => `<button class="chip" style="${r.subject === t.name ? `background:${t.c};color:#fff;font-weight:700` : `background:${t.c}1f;color:${t.c}`}" data-a="rExName" data-name="${t.name}">${t.name}</button>`).join("")}</div>` : ""}
  <div class="card col" style="gap:10px">
    <div class="sub">요일</div>
    <div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class="chip blue ${r.days.includes(i) ? "on" : ""}" data-a="rDay" data-d="${i}" style="flex:1;min-width:40px">${DOW[i]}</button>`).join("")}</div>
    <div class="chips"><button class="chip" data-a="rDays" data-set="1,2,3,4,5">평일</button><button class="chip" data-a="rDays" data-set="0,6">주말</button><button class="chip" data-a="rDays" data-set="0,1,2,3,4,5,6">매일</button></div>
  </div>
  <div class="list">
    ${ex ? `<div class="field"><span>시간 정하기<div class="mini">끄면 '언제든' (알림 없음)</div></span><label class="switch"><input type="checkbox" ${r.start ? "checked" : ""} data-in="r.timed"><span></span></label></div>` : ""}
    ${!ex || r.start ? `<label class="field"><span>시작</span><input type="time" value="${r.start}" data-in="r.start"></label>` : ""}
    <label class="field"><span>${ex ? "운동 시간" : "공부 시간"}</span><select data-in="r.dur">${durs.map((m) => `<option value="${m}" ${m === r.dur ? "selected" : ""}>${fmtDur(m)}</option>`).join("")}</select></label>
    <label class="field"><span>알림</span><select data-in="r.alertMin">${alerts.map(([v, t]) => `<option value="${v}" ${v === r.alertMin ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${ex ? "" : `<label class="field"><span>주간 목표</span><select data-in="r.weeklyGoalMin">${[0, 60, 120, 180, 240, 300, 420, 600, 840].map((m) => `<option value="${m}" ${m === (r.weeklyGoalMin || 0) ? "selected" : ""}>${m ? "주 " + fmtDur(m) : "없음"}</option>`).join("")}</select></label>`}
  </div>
  <div class="card"><div class="sub" style="margin-bottom:10px">색</div><div class="chips">${(ex ? Core.EX_TYPES.map((t) => t.c).concat(["#ec4899", "#10b981"]) : ROUTINE_COLORS).map((c) => `<button data-a="rColor" data-c="${c}" aria-label="색" style="width:40px;height:40px;border-radius:50%;border:${r.color === c ? "3px solid var(--text)" : "none"};background:${c}"></button>`).join("")}</div></div>
  <div class="list">
    <div class="field"><span>잠깐 멈추기<div class="mini">시험 기간·휴가 때 지우지 않고 멈춰요</div></span><label class="switch"><input type="checkbox" ${r.paused ? "checked" : ""} data-in="r.paused"><span></span></label></div>
    ${r.paused ? optDate("이 날까지 (없으면 계속)", r.pausedUntil || "", "r.pausedUntil", ymd(addDays(today(), 7))) : ""}
  </div>
  <div class="err" id="err"></div>
  ${r.id ? `<button class="btn full danger ${S.confirmDel ? "confirm" : ""}" data-a="delRoutine">${S.confirmDel ? "한 번 더 누르면 삭제돼요" : "루틴 삭제"}</button>` : ""}
</div>`;
}

// ---------- 일정 추가·수정 ----------
const ALERT_CHOICES = [0, 5, 10, 30, 60, 1440];
const ALERT_CHOICES_ALLDAY = [0, 1440, 2880, 10080];
function viewEditor() {
  const { ev, occDate } = S.edit;
  const r = ev.repeat;
  const isRepeat = r.type !== "none";
  return `<div class="col">
  <div class="top"><button class="link" data-a="closeScreen">취소</button><h2>${ev.id ? "일정 수정" : "새 일정"}</h2><button class="link b" data-a="saveEvent">저장</button></div>
  ${ev.id ? "" : `<div class="col" style="gap:6px"><div class="sub">빠른 추가</div><div class="row"><input class="input" id="quick" placeholder="예: 내일 3시 치과 30분 전 알림" data-in="quick" style="flex:1"><button class="btn primary" data-a="quickFill">채우기</button></div><div class="mini" id="quickOut"></div></div>`}
  ${ev.id && isRepeat && occDate || S.edit.scope === "once" ? `<div class="card col" style="gap:8px"><div class="sub">반복 일정 수정 범위</div><div class="chips"><button class="chip ${S.edit.scope === "once" ? "on" : ""}" data-a="evScope" data-v="once">${(occDate || "").slice(5).replace("-", "/")} 이번만</button><button class="chip ${S.edit.scope !== "once" ? "on" : ""}" data-a="evScope" data-v="all">반복 전체</button></div>${S.edit.scope === "once" ? `<div class="mini">이날만 바뀌고 다른 날은 그대로예요. 날짜·시간을 바꿔 옮길 수도 있어요.</div>` : ""}</div>` : ""}
  <div class="chips">${Object.entries(CATS).map(([k, c]) => `<button class="chip" data-a="evCat" data-cat="${k}" style="${ev.cat === k ? `background:${c.c};color:#fff;font-weight:700` : `background:${c.bg};color:${c.c}`}">${c.name}</button>`).join("")}</div>
  <div class="list">
    <label class="field"><span>제목</span><input type="text" id="evTitle" value="${esc(ev.title)}" placeholder="예: 병원 예약" data-in="ev.title"></label>
    <div class="field"><span>하루 종일</span><label class="switch"><input type="checkbox" ${ev.allDay ? "checked" : ""} data-in="ev.allDay"><span></span></label></div>
    <label class="field"><span>${isRepeat ? "시작일" : "날짜"}</span><input type="date" value="${ev.date}" data-in="ev.date"></label>
    ${ev.allDay && !isRepeat ? optDate("끝나는 날 (여러 날)", ev.endDate || "", "ev.endDate", ymd(addDays(parseYmd(ev.date), 1))) : ""}
    ${ev.allDay ? "" : `<label class="field"><span>시작</span><input type="time" value="${ev.start}" data-in="ev.start"></label><label class="field"><span>종료 (선택)</span><input type="time" value="${ev.end || ""}" data-in="ev.end"></label>`}
    <label class="field"><span>장소</span><input type="text" value="${esc(ev.place)}" placeholder="선택" data-in="ev.place"></label>
    ${ev.allDay ? "" : `<label class="field"><span>이동 시간 (출발 알림)</span><select data-in="ev.travelMin">${[0, 10, 15, 20, 30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${m === (ev.travelMin || 0) ? "selected" : ""}>${m ? fmtDur(m) + " 전 출발" : "없음"}</option>`).join("")}</select></label>`}
  </div>
  ${ev.cat === "exam" ? `<div class="card col" style="gap:10px;border:2px solid #dc262633">
    <b>시험 모드</b>
    <div class="mini">목표 공부량을 정하면 남은 날짜로 나눠 하루에 필요한 공부 시간을 알려줘요.</div>
    <label class="field" style="padding:0;border:none"><span>시험까지 목표 공부량</span><select data-in="ev.examGoalMin">${[0, 300, 600, 900, 1200, 1800, 2400, 3000, 3600, 4800, 6000].map((m) => `<option value="${m}" ${m === (ev.examGoalMin || 0) ? "selected" : ""}>${m ? fmtDur(m) : "안 씀"}</option>`).join("")}</select></label>
    ${data.routines.length ? `<div class="sub">어떤 공부를 셀까요? (안 고르면 모든 공부)</div><div class="chips">${data.routines.map((r) => `<button class="chip blue ${(ev.examRoutines || []).includes(r.id) ? "on" : ""}" data-a="evExamR" data-id="${r.id}">${esc(r.subject)}</button>`).join("")}</div>` : ""}
  </div>` : ""}
  <div id="conflict">${conflictHtml()}</div>
  <div class="card col" style="gap:10px">
    <div class="sub">반복</div>
    <div class="chips">${[["none", "안 함"], ["daily", "매일"], ["weekly", "요일"], ["biweekly", "격주"], ["monthly", "매월"]].map(([v, t]) => `<button class="chip ${r.type === v ? "on" : ""}" data-a="evRepeat" data-v="${v}">${t}</button>`).join("")}</div>
    ${r.type === "weekly" || r.type === "biweekly" ? `<div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class="chip blue ${r.days.includes(i) ? "on" : ""}" data-a="evDay" data-d="${i}" style="flex:1;min-width:40px">${DOW[i]}</button>`).join("")}</div>` : ""}
    ${isRepeat ? optDate("반복 끝나는 날", r.until || "", "ev.until", ymd(addDays(parseYmd(ev.date), 30)), "padding:0;border:none") : ""}
    <div class="sub">알림 (여러 개 고를 수 있어요)</div>
    ${alertPicker(ev)}
    <div class="field" style="padding:4px 0 0;border:none"><span>홈에 D-day로 표시</span><label class="switch"><input type="checkbox" ${ev.dday ? "checked" : ""} data-in="ev.dday"><span></span></label></div>
  </div>
  <textarea class="input" placeholder="메모 (선택)" data-in="ev.memo">${esc(ev.memo)}</textarea>
  <div class="err" id="err"></div>
  ${ev.id && S.edit.scope !== "once" ? `<button class="btn full" data-a="dupEvent">복사해서 새 일정 만들기</button>` : ""}
  ${ev.id && isRepeat && occDate ? `<button class="btn full" data-a="skipOnce">${occDate.slice(5).replace("-", "/")} 이날만 건너뛰기</button>` : ""}
  ${ev.id ? `<button class="btn full danger ${S.confirmDel ? "confirm" : ""}" data-a="delEvent">${S.confirmDel ? "한 번 더 누르면 삭제돼요" : isRepeat ? "반복 일정 전체 삭제" : "일정 삭제"}</button>` : ""}
</div>`;
}


// 알림 고르기: 자주 쓰는 시간 + 직접 입력
function alertPicker(ev) {
  const presets = ev.allDay ? ALERT_CHOICES_ALLDAY : ALERT_CHOICES;
  const custom = ev.alerts.filter((m) => !presets.includes(m));
  const units = ev.allDay ? [["day", "일 전"], ["hour", "시간 전"]] : [["min", "분 전"], ["hour", "시간 전"], ["day", "일 전"]];
  return `<div class="chips">${presets.map((m) => `<button class="chip blue ${ev.alerts.includes(m) ? "on" : ""}" data-a="evAlert" data-m="${m}">${Core.alertLabel(m, ev.allDay)}</button>`).join("")}
    ${custom.map((m) => `<button class="chip blue on" data-a="evAlert" data-m="${m}" aria-label="${Core.alertLabel(m, ev.allDay)} 알림 빼기">${Core.alertLabel(m, ev.allDay)} ✕</button>`).join("")}</div>
  <div class="row" style="gap:6px">
    <input class="input" type="number" inputmode="numeric" min="1" max="999" id="alertNum" placeholder="직접" style="width:76px;padding:9px 10px">
    <select class="input" id="alertUnit" style="width:auto;padding:9px 10px">${units.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
    <button class="btn" data-a="addAlert" style="padding:10px 12px">알림 추가</button>
  </div>
  ${ev.allDay ? `<label class="field" style="padding:0;border:none"><span>알림 받을 시각</span><input type="time" value="${ev.alertTime || "09:00"}" data-in="ev.alertTime"></label><div class="mini">하루 종일 일정은 이 시각에 알려줘요 (예: 1일 전 → 전날 <span id="alertHint">${ev.alertTime || "09:00"}</span>)</div>` : ""}`;
}

function conflictHtml() {
  const ev = S.edit && S.edit.ev;
  if (!ev || ev.allDay || !ev.date || !ev.start) return "";
  const list = Core.conflicts(data, ev, parseYmd(ev.date));
  if (!list.length) return "";
  const c = list[0];
  return `<div class="warn"><b>시간이 겹쳐요</b> · ${c.start} 「${esc(c.title)}」${list.length > 1 ? ` 외 ${list.length - 1}개` : ""}와 겹쳐요.</div>`;
}

// 빠른 추가: "내일 3시 치과 30분 전 알림"
function parseQuick(text, base = new Date()) {
  let s = " " + text + " ";
  const r = {};
  const take = (m) => { s = s.replace(m[0], " "); };
  let m = s.match(/(\d+)\s*(분|시간|일)\s*전\s*(에\s*)?(알림|알려줘)?/);
  if (m) { r.alerts = [+m[1] * (m[2] === "시간" ? 60 : m[2] === "일" ? 1440 : 1)]; take(m); }
  let date = null;
  if ((m = s.match(/오늘/))) { date = base; take(m); }
  else if ((m = s.match(/내일/))) { date = addDays(base, 1); take(m); }
  else if ((m = s.match(/모레/))) { date = addDays(base, 2); take(m); }
  if (!date && (m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/))) {
    date = new Date(base.getFullYear(), +m[1] - 1, +m[2]); if (ymd(date) < ymd(base)) date.setFullYear(date.getFullYear() + 1); take(m);
  }
  if (!date && (m = s.match(/(\d{1,2})\s*\/\s*(\d{1,2})/))) {
    date = new Date(base.getFullYear(), +m[1] - 1, +m[2]); if (ymd(date) < ymd(base)) date.setFullYear(date.getFullYear() + 1); take(m);
  }
  if (!date && (m = s.match(/(다음\s*주\s*)?([월화수목금토일])요일/))) {
    const target = DOW.indexOf(m[2]);
    if (m[1]) { const mon = addDays(base, 7 - ((base.getDay() + 6) % 7)); date = addDays(mon, (target + 6) % 7); }
    else date = addDays(base, (target - base.getDay() + 7) % 7);
    take(m);
  }
  if (!date && (m = s.match(/\s(\d{1,2})\s*일(?!\s*전)/))) {
    date = new Date(base.getFullYear(), base.getMonth(), +m[1]); if (ymd(date) < ymd(base)) date.setMonth(date.getMonth() + 1); take(m);
  }
  let hh = null, mm = 0;
  if ((m = s.match(/(\d{1,2}):(\d{2})/))) { hh = +m[1]; mm = +m[2]; take(m); }
  else if ((m = s.match(/(오전|오후|아침|저녁|밤|낮)?\s*(\d{1,2})\s*시\s*(반|(\d{1,2})\s*분)?/))) {
    hh = +m[2]; mm = m[3] === "반" ? 30 : m[4] ? +m[4] : 0;
    if (["오후", "저녁", "밤"].includes(m[1]) && hh < 12) hh += 12;
    if (m[1] === "낮" && hh < 6) hh += 12;
    if (!m[1] && hh >= 1 && hh <= 7) hh += 12;
    take(m);
  }
  if (date) r.date = ymd(date);
  if (hh != null && hh < 24) { r.start = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; r.end = fromMin(Math.min(toMin(r.start) + 60, 23 * 60 + 59)); }
  const title = s.replace(/\s+(에|에서)\s+/g, " ").replace(/\s+/g, " ").trim();
  if (title) r.title = title;
  return r;
}


// ---------- 공부 메모 ----------
function viewMemo() {
  const m = S.memo;
  return `<div class="col">
  <div class="top"><button class="link" data-a="closeMemo">건너뛰기</button><h2>공부 메모</h2><button class="link b" data-a="saveMemo">저장</button></div>
  <div class="card"><b>${esc(m.title)}</b>${m.mins ? `<div class="sub">${fmtDur(m.mins)} 기록했어요</div>` : ""}</div>
  <textarea class="input" id="memoText" placeholder="오늘 한 범위 (예: 토익 RC Part 5, 30문제 · 오답 7개)" style="min-height:110px">${esc(m.text || "")}</textarea>
  <div class="list"><div class="field"><span>복습 알림 만들기<div class="mini">1일 · 3일 · 7일 뒤에 다시 보라고 알려줘요</div></span><label class="switch"><input type="checkbox" id="memoReview" ${m.review !== false ? "checked" : ""}><span></span></label></div></div>
</div>`;
}

// ---------- 주간 계획 ----------
function viewPlan() {
  const ws = addDays(Core.weekStart(today()), 7 * S.planWeek);
  let html = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), key = ymd(d);
    const items = Core.itemsForDate(data, d);
    const mins = items.filter((it) => it.kind === "study" || it.cat === "study").reduce((a, it) => a + (it.dur || (it.endMin - it.startMin) || 0), 0);
    html += `<div class="card" style="padding:10px 14px">
      <div class="between"><b style="color:${dayColor(d) || (key === todayKey() ? "var(--blue)" : "inherit")}">${DOW[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}${holiday(key) ? " · " + esc(holiday(key)) : ""}</b><span class="sub">${items.length}개${mins ? ` · 공부 ${fmtHM(mins)}` : ""}${Core.workBlock(data, d) ? " · 근무" : ""}</span></div>
      ${items.map((it) => {
        const mv = S.move && S.move.id === it.id && S.move.from === key;
        return `<div class="row" style="gap:8px;margin-top:6px;font-size:14px;${mv ? "background:var(--btn);border-radius:10px;padding:4px" : ""}" data-a="pickMove" data-id="${it.id}" data-kind="${it.kind}" data-key="${key}">
        <span style="width:4px;height:18px;border-radius:2px;background:${it.c};flex:none"></span><span class="sub" style="width:40px;flex:none">${tLabel(it)}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.title)}</span><span class="mini">옮기기</span></div>`;
      }).join("") || `<div class="mini" style="margin-top:6px">비어 있어요</div>`}
    </div>`;
  }
  let panel = "";
  if (S.move) {
    const it = Core.itemsForDate(data, parseYmd(S.move.from)).find((x) => x.id === S.move.id);
    if (it) panel = `<div class="card col" style="gap:10px;position:sticky;bottom:calc(16px + env(safe-area-inset-bottom));box-shadow:0 8px 30px rgba(0,0,0,.18);border:2px solid var(--blue)">
      <div class="between"><b>「${esc(it.title)}」 옮기기</b><button class="link" data-a="cancelMove">취소</button></div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDays(ws, i), k = ymd(d); return `<button class="chip blue ${S.move.to === k ? "on" : ""}" data-a="moveTo" data-key="${k}" style="padding:7px 0;border-radius:12px">${DOW[d.getDay()]}<br>${d.getDate()}</button>`; }).join("")}</div>
      ${it.allDay ? "" : `<label class="field" style="padding:0;border:none"><span>시작 시각</span><input type="time" id="moveTime" value="${S.move.time || it.start}"></label>`}
      <div class="mini">${it.kind === "study" ? "공부 루틴은 이날만 옮겨지고 매주 반복은 그대로예요." : it.src.repeat && it.src.repeat.type !== "none" ? "반복 일정은 이날만 옮겨져요." : ""}</div>
      <button class="btn primary full" data-a="applyMove">옮기기</button>
    </div>`;
  }
  const label = S.planWeek === 0 ? "이번 주" : S.planWeek === 1 ? "다음 주" : `${S.planWeek}주 뒤`;
  return `<div class="col">
  <div class="top"><button class="link" data-a="closeScreen">‹ 닫기</button><h2>주간 계획 · ${label}</h2><span style="width:50px"></span></div>
  <div class="chips"><button class="chip ${S.planWeek === 0 ? "on" : ""}" data-a="planWeek" data-w="0">이번 주</button><button class="chip ${S.planWeek === 1 ? "on" : ""}" data-a="planWeek" data-w="1">다음 주</button></div>
  <div class="hint">항목을 누르고 요일·시간을 골라 옮겨요.</div>
  ${html}
  ${panel}
</div>`;
}
function applyMove() {
  const mv = S.move; if (!mv || !mv.to) { toast("옮길 날을 골라요"); return; }
  const tEl = document.getElementById("moveTime");
  const it = Core.itemsForDate(data, parseYmd(mv.from)).find((x) => x.id === mv.id); if (!it) return;
  const newStart = tEl && tEl.value ? tEl.value : it.start;
  const len = it.allDay ? 0 : Math.max(0, it.endMin - it.startMin);
  const newEnd = it.allDay ? "" : (it.end ? fromMin(Math.min(toMin(newStart) + len, 23 * 60 + 59)) : "");
  if (it.kind === "study") {
    const list = doneList(mv.from); if (!list.includes("skip:" + it.id)) list.push("skip:" + it.id);
    data.events.push({ id: newId(), title: it.title, cat: "study", date: mv.to, endDate: "", allDay: false, start: newStart, end: fromMin(toMin(newStart) + it.dur), place: "", memo: "옮긴 공부", repeat: { type: "none", days: [], until: "" }, alerts: [it.src.alertMin >= 0 ? it.src.alertMin : 5], skip: [], dday: false, travelMin: 0, parent: it.id });
  } else {
    const e = data.events.find((x) => x.id === it.id); if (!e) return;
    if (e.repeat && e.repeat.type !== "none") {
      e.skip = e.skip || []; if (!e.skip.includes(mv.from)) e.skip.push(mv.from);
      data.events.push({ ...JSON.parse(JSON.stringify(e)), id: newId(), parent: e.id, date: mv.to, start: it.allDay ? e.start : newStart, end: it.allDay ? e.end : newEnd, repeat: { type: "none", days: [], until: "" }, skip: [] });
    } else {
      const shift = Core.daysBetween(parseYmd(mv.from), parseYmd(mv.to));
      e.date = ymd(addDays(parseYmd(e.date), shift));
      if (e.endDate) e.endDate = ymd(addDays(parseYmd(e.endDate), shift));
      if (!it.allDay) { e.start = newStart; e.end = newEnd; }
    }
  }
  S.move = null; save("옮겼어요"); render();
}

// ---------- 하루 마무리 ----------
function viewWrapup() {
  const d = today(), key = ymd(d);
  const st = Core.dayStudy(data, d);
  const items = Core.itemsForDate(data, d);
  const mins = studyMinutes(key);
  const streak = Core.streak(data, d);
  const left = st.items.filter((it) => !it.done && !it.skipped);
  const exLeft = Core.dayExercise(data, d).left;
  const todos = data.todos.filter((t) => !t.done && t.due && t.due <= key);
  const tmr = Core.itemsForDate(data, addDays(d, 1));
  const doneAll = items.filter((i) => i.done).length;
  return `<div class="night"><div class="col" style="gap:14px">
  <div class="top"><span class="sub">${fromMin(nowMin())} · 하루 마무리</span><button class="link" style="color:#c7c9f0" data-a="closeScreen">닫기</button></div>
  <h1 style="font-size:26px;line-height:1.3;color:#fff">오늘 수고했어요.<br>${st.total ? `공부 ${st.total}개 중 ${st.doneCount}개 끝냈어요.` : "오늘은 공부 루틴이 없었어요."}</h1>
  <div class="grid3">
    <div class="glass" style="text-align:center"><b style="font-size:20px">${fmtHM(mins)}</b><div class="sub" style="font-size:12px">공부 시간</div></div>
    <div class="glass" style="text-align:center"><b style="font-size:20px">${doneAll} / ${items.length}</b><div class="sub" style="font-size:12px">완료</div></div>
    <div class="glass" style="text-align:center"><b style="font-size:20px;color:#fbbf24">${streak}일</b><div class="sub" style="font-size:12px">연속</div></div>
  </div>
  <h2 style="color:#fff">못 끝낸 일</h2>
  ${left.length || todos.length || exLeft.length ? exLeft.map((it) => `<div class="glass col" style="gap:10px"><div><b>💪 ${esc(it.title)}</b><div class="sub" style="font-size:12px">운동 · ${it.allDay ? "언제든" : it.start + " 예정"}</div></div>
    <div class="row" style="gap:8px"><button class="btn primary" data-a="toggleDone" data-id="${it.id}" data-key="${key}" data-dur="0">했어요</button><button class="btn" data-a="skipStudy" data-id="${it.id}">오늘은 쉬기</button></div></div>`).join("") + left.map((it) => `<div class="glass col" style="gap:10px"><div><b>${esc(it.title)}</b><div class="sub" style="font-size:12px">공부 · ${fmtDur(it.dur)} · ${it.start} 예정</div></div>
    <div class="row" style="gap:8px"><button class="btn primary" data-a="moveStudy" data-id="${it.id}">내일로 넘기기</button><button class="btn" data-a="skipStudy" data-id="${it.id}">건너뛰기</button><button class="btn" data-a="toggleDone" data-id="${it.id}" data-key="${key}" data-dur="${it.dur}">했어요</button></div></div>`).join("")
    + todos.map((t) => `<div class="glass col" style="gap:10px"><div><b>${esc(t.title)}</b><div class="sub" style="font-size:12px">할 일 · 마감 ${t.due.slice(5).replace("-", "/")}</div></div>
    <div class="row" style="gap:8px"><button class="btn primary" data-a="todoTomorrow" data-id="${t.id}">내일로 넘기기</button><button class="btn" data-a="toggleTodo" data-id="${t.id}">했어요</button></div></div>`).join("")
    : `<div class="glass">다 끝냈어요! 🎉</div>`}
  ${wrapRetro(d)}
  <h2 style="color:#fff">내일 미리보기</h2>
  <div class="list" style="color:var(--text)">${tmr.length ? tmr.map((it) => `<div class="item"><div class="t">${tLabel(it)}</div><div class="bar" style="background:${it.c}"></div><div class="title">${esc(it.title)}</div>${it.kind === "event" && it.src.alerts.length ? `<span class="mini">알림 ${it.src.alerts.length}개</span>` : ""}</div>`).join("") : `<div class="empty">내일은 일정이 없어요.</div>`}</div>
  <button class="btn full primary" style="padding:15px;font-size:16px" data-a="closeScreen">확인했어요 · 잘 자요</button>
</div></div>`;
}

// 주간 회고 (하루 마무리 화면): 일요일엔 크게, 다른 날엔 접어서
function wrapRetro(d) {
  const wk = ymd(Core.weekStart(d)), r = data.retros[wk] || {};
  const sun = d.getDay() === 0;
  const past = Object.keys(data.retros).filter((x) => x < wk && (data.retros[x].good || data.retros[x].bad)).sort().reverse().slice(0, 4);
  const wkEx = Core.exRange(data, Core.weekStart(d), 7);
  let wkMin = 0; for (let i = 0; i < 7; i++) wkMin += studyMinutes(ymd(addDays(Core.weekStart(d), i)));
  const body = `<div class="col" style="gap:8px">
    <div class="sub">이번 주 · 공부 ${fmtHM(wkMin)} · 운동 ${wkEx.count}회 ${fmtHM(wkEx.minutes)}</div>
    <textarea class="input" style="background:rgba(255,255,255,.95);color:#16181d" placeholder="이번 주 잘한 점" data-in="retro.good" data-week="${wk}">${esc(r.good || "")}</textarea>
    <textarea class="input" style="background:rgba(255,255,255,.95);color:#16181d" placeholder="아쉬운 점 · 다음 주에 바꿀 것" data-in="retro.bad" data-week="${wk}">${esc(r.bad || "")}</textarea>
    ${sun ? `<button class="btn" data-a="openPlan" data-w="1">다음 주 계획 보기 →</button>` : ""}
    ${past.length ? `<div class="glass col" style="gap:6px"><b style="font-size:14px">지난 회고</b>${past.map((x) => `<div style="font-size:13px;line-height:1.5"><span class="sub">${x.slice(5).replace("-", "/")} 주</span><br>👍 ${esc(data.retros[x].good || "-")}<br>🔧 ${esc(data.retros[x].bad || "-")}</div>`).join("")}</div>` : ""}
  </div>`;
  return sun || r.good || r.bad || S.retroOpen
    ? `<h2 style="color:#fff">주간 회고${sun ? " · 오늘은 일요일" : ""}</h2>${body}`
    : `<button class="btn full" data-a="retroOpen">📝 이번 주 회고 쓰기</button>`;
}

// ---------- 검색 ----------
function viewSearch() {
  const q = S.search.trim().toLowerCase();
  let res = "";
  if (q) {
    const t0 = today();
    const evs = data.events.filter((e) => [e.title, e.place, e.memo].some((x) => (x || "").toLowerCase().includes(q)));
    const rows = evs.map((e) => {
      let when = null;
      for (let i = 0; i < 400; i++) { const dt = addDays(t0, i); if (Core.occursOn(e, dt)) { when = dt; break; } }
      const label = when ? `${ymd(when) === todayKey() ? "오늘" : dateLabel(when)}${e.allDay ? "" : " " + e.start}` : `지난 일정 · ${e.date}`;
      const cat = CATS[e.cat] || CATS.work;
      return `<div class="item" data-a="openEvent" data-id="${e.id}" data-key="${when ? ymd(when) : e.date}"><div class="bar" style="background:${cat.c}"></div><div class="title">${esc(e.title)}<div class="mini">${esc(label)}${Core.repeatLabel(e) ? " · " + Core.repeatLabel(e) : ""}</div></div></div>`;
    });
    const tds = data.todos.filter((t) => t.title.toLowerCase().includes(q)).map(todoRow);
    const rts = data.routines.filter((r) => r.subject.toLowerCase().includes(q)).map((r) => `<div class="item" data-a="editRoutine" data-id="${r.id}"><div class="bar" style="background:${r.color}"></div><div class="title">${esc(r.subject)}<div class="mini">공부 루틴 · ${daysLabel(r.days)} ${r.start}</div></div></div>`);
    const all = rows.concat(rts, tds);
    res = all.length ? `<div class="list">${all.join("")}</div>` : `<div class="empty">찾는 일정이 없어요.</div>`;
  }
  return `<div class="col">
  <div class="top"><button class="link" data-a="closeScreen">‹ 닫기</button><h2>검색</h2><span style="width:50px"></span></div>
  <input class="input" id="searchBox" placeholder="일정·장소·메모·할 일 찾기" value="${esc(S.search)}" data-in="search" autofocus>
  <div id="searchRes">${res}</div>
</div>`;
}

// ---------- 리포트 ----------
// 기록 기간 (주간/월간)
function recordPeriod() {
  const d = today();
  const isWeek = S.reportMode === "week";
  let start, len;
  if (isWeek) { start = addDays(d, -((d.getDay() + 6) % 7)); len = 7; }
  else { start = new Date(d.getFullYear(), d.getMonth(), 1); len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
  const prevStart = isWeek ? addDays(start, -7) : new Date(start.getFullYear(), start.getMonth() - 1, 1);
  const prevLen = isWeek ? 7 : new Date(start.getFullYear(), start.getMonth(), 0).getDate();
  const range = isWeek ? `${start.getMonth() + 1}월 ${start.getDate()}일 – ${addDays(start, 6).getMonth() + 1}월 ${addDays(start, 6).getDate()}일` : `${start.getFullYear()}년 ${start.getMonth() + 1}월`;
  return { d, isWeek, start, len, prevStart, prevLen, range };
}
function periodBar(range, isWeek) {
  return `<div class="between"><span class="sub">${range}</span><div class="chips"><button class="chip ${isWeek ? "on" : ""}" data-a="reportMode" data-m="week">주간</button><button class="chip ${!isWeek ? "on" : ""}" data-a="reportMode" data-m="month">월간</button></div></div>`;
}
// 루틴 탭 맨 위: [공부][운동] + [오늘][기록]
function routineHeader(title, btn) {
  return `${routineSeg()}
  <div class="between"><h1>${title}</h1>${btn}</div>
  <div class="chips"><button class="chip ${S.rview === "today" ? "on" : ""}" data-a="rview" data-v="today">오늘</button><button class="chip ${S.rview === "record" ? "on" : ""}" data-a="rview" data-v="record">기록</button></div>`;
}
// 공부 › 기록
function studyRecord() {
  const { d, isWeek, start, len, prevStart, prevLen, range } = recordPeriod();
  const sumRange = (s, n) => { let t = 0; for (let i = 0; i < n; i++) t += studyMinutes(ymd(addDays(s, i))); return t; };
  const total = sumRange(start, len), prev = sumRange(prevStart, prevLen);
  let need = 0, done = 0;
  const subj = {};
  const bars = [];
  for (let i = 0; i < len; i++) {
    const dt = addDays(start, i), k = ymd(dt);
    const m = studyMinutes(k);
    bars.push({ m, label: isWeek ? DOW[dt.getDay()] : (i % 5 === 0 ? String(i + 1) : ""), future: k > todayKey() });
    if (k <= todayKey()) { const s = Core.dayStudy(data, dt); need += s.total - s.skipCount; done += s.doneCount; }
    for (const [id, v] of Object.entries(data.study[k] || {})) if (!id.startsWith("auto:")) subj[id] = (subj[id] || 0) + v;
  }
  const max = Math.max(30, ...bars.map((b) => b.m));
  const rate = need ? Math.round((done / need) * 100) : 0;
  const diff = total - prev;
  const subs = Object.entries(subj).sort((a, b) => b[1] - a[1]);
  const smax = subs.length ? subs[0][1] : 1;
  return `<div class="col">
  ${routineHeader("공부", `<button class="btn green" data-a="newRoutine">＋ 공부 루틴</button>`)}
  ${periodBar(range, isWeek)}
  <div class="grid3">
    <div class="card" style="padding:12px"><div class="mini">총 공부 시간</div><div style="font-size:20px;font-weight:800;margin-top:4px">${fmtHM(total)}</div></div>
    <div class="card" style="padding:12px"><div class="mini">달성률</div><div style="font-size:20px;font-weight:800;margin-top:4px">${need ? rate + "%" : "–"}</div></div>
    <div class="card" style="padding:12px"><div class="mini">${isWeek ? "지난주" : "지난달"} 대비</div><div style="font-size:20px;font-weight:800;margin-top:4px;color:${diff >= 0 ? "var(--green)" : "#dc2626"}">${diff >= 0 ? "+" : "−"}${fmtHM(Math.abs(diff))}</div></div>
  </div>
  <div class="card">
    <b>${isWeek ? "요일별" : "날짜별"} 공부 시간</b>
    <div class="bars" style="gap:${isWeek ? 8 : 2}px">${bars.map((b) => `<div>${isWeek && b.m ? fmtHM(b.m) : ""}<i style="height:${Math.round((b.m / max) * 120)}px;background:${b.m === max && b.m ? "var(--green)" : "#a7e3cb"};${b.future ? "opacity:.3" : ""}"></i></div>`).join("")}</div>
    <div style="display:flex;gap:${isWeek ? 8 : 2}px;margin-top:6px">${bars.map((b) => `<div style="flex:1;text-align:center;font-size:11px;color:var(--sub)">${b.label}</div>`).join("")}</div>
  </div>
  ${isWeek ? goalBlock(d) : ""}
  <div class="card col">
    <b>과목별</b>
    ${subs.length ? subs.map(([id, v], i) => `<div><div class="between" style="font-size:14px"><span>${esc(nameOf(id))}</span><span class="sub">${fmtDur(v)}</span></div><div class="prog" style="height:8px;margin-top:6px"><div style="width:${Math.round((v / smax) * 100)}%;background:${colorOf(id, i)}"></div></div></div>`).join("") : `<div class="empty">아직 기록이 없어요. 공부를 완료하거나 타이머를 쓰면 쌓여요.</div>`}
  </div>
  ${heatmap(d)}
  ${memoList()}
</div>`;
}
// 운동 › 기록
function exerciseRecord() {
  const { d, isWeek, start, len, prevStart, prevLen, range } = recordPeriod();
  const cur = Core.exRange(data, start, len), prev = Core.exRange(data, prevStart, prevLen);
  const diff = cur.count - prev.count;
  return `<div class="col">
  ${routineHeader("운동", `<button class="btn" style="background:#8b5cf6;color:#fff" data-a="newExRoutine">＋ 운동 루틴</button>`)}
  ${periodBar(range, isWeek)}
  <div class="grid3">
    <div class="card" style="padding:12px"><div class="mini">운동 횟수</div><div style="font-size:20px;font-weight:800;margin-top:4px">${cur.count}회</div></div>
    <div class="card" style="padding:12px"><div class="mini">운동 시간</div><div style="font-size:20px;font-weight:800;margin-top:4px">${fmtHM(cur.minutes)}</div></div>
    <div class="card" style="padding:12px"><div class="mini">${isWeek ? "지난주" : "지난달"} 대비</div><div style="font-size:20px;font-weight:800;margin-top:4px;color:${diff >= 0 ? "var(--green)" : "#dc2626"}">${diff >= 0 ? "+" : "−"}${Math.abs(diff)}회</div></div>
  </div>
  ${exReport(start, len, prevStart, prevLen, isWeek)}
  ${exHeatmap(d)}
</div>`;
}


function exReport(start, len, prevStart, prevLen, isWeek) {
  const cur = Core.exRange(data, start, len), prev = Core.exRange(data, prevStart, prevLen);
  if (!cur.count && !prev.count && !data.routines.some((r) => r.type === "exercise")) return "";
  const names = Object.entries(cur.byName).sort((a, b) => b[1] - a[1]);
  const max = names.length ? names[0][1] : 1;
  const diff = cur.count - prev.count;
  return `<div class="card col"><div class="between"><b>💪 운동</b><span class="sub">${cur.count}회 · ${fmtHM(cur.minutes)} · ${isWeek ? "지난주" : "지난달"}보다 ${diff >= 0 ? "+" : ""}${diff}회</span></div>
    ${names.length ? names.map(([nm, n]) => `<div><div class="between" style="font-size:14px"><span>${esc(nm)}</span><span class="sub">${n}회 · ${fmtDur(cur.minByName[nm] || 0)}</span></div><div class="prog" style="height:8px;margin-top:6px"><div style="width:${Math.round((n / max) * 100)}%;background:${Core.exColor(nm)}"></div></div></div>`).join("") : `<div class="empty">아직 운동 기록이 없어요.</div>`}
  </div>`;
}
function goalBlock(d) {
  const rs = data.routines.filter((r) => r.weeklyGoalMin > 0);
  if (!rs.length) return "";
  return `<div class="card col"><b>과목별 주간 목표</b>${rs.map((r) => {
    const m = Core.weekMinutes(data, r.id, d), pct = Math.min(100, Math.round((m / r.weeklyGoalMin) * 100));
    return `<div><div class="between" style="font-size:14px"><span>${esc(r.subject)}</span><span class="sub">${fmtHM(m)} / ${fmtHM(r.weeklyGoalMin)} · ${pct}%</span></div><div class="prog" style="height:8px;margin-top:6px"><div style="width:${pct}%;background:${r.color}"></div></div></div>`;
  }).join("")}</div>`;
}
function heatmap(d) {
  const weeks = 16, start = addDays(Core.weekStart(d), -7 * (weeks - 1));
  const lv = (m) => (m <= 0 ? "var(--line)" : m < 30 ? "#a7e3cb" : m < 60 ? "#6ee7b7" : m < 120 ? "#10b981" : "#047857");
  let cols = "";
  let total = 0, days = 0;
  for (let w = 0; w < weeks; w++) {
    let cells = "";
    for (let i = 0; i < 7; i++) {
      const dt = addDays(start, w * 7 + i), k = ymd(dt), m = studyMinutes(k);
      if (k <= todayKey() && m > 0) { total += m; days++; }
      cells += `<i title="${k} ${fmtDur(m)}" style="display:block;width:100%;aspect-ratio:1;border-radius:3px;background:${k > todayKey() ? "transparent" : lv(m)}"></i>`;
    }
    cols += `<div style="display:grid;gap:3px">${cells}</div>`;
  }
  return `<div class="card"><div class="between"><b>공부 잔디</b><span class="sub">최근 16주 · ${days}일 · ${fmtHM(total)}</span></div>
    <div style="display:grid;grid-template-columns:repeat(${weeks},minmax(0,1fr));gap:3px;margin-top:12px">${cols}</div>
    <div class="row" style="justify-content:flex-end;gap:4px;margin-top:8px;font-size:11px;color:var(--sub)">적게 ${[0, 20, 45, 90, 150].map((m) => `<i style="width:11px;height:11px;border-radius:3px;background:${lv(m)}"></i>`).join("")} 많이</div></div>`;
}
function memoList() {
  const all = [];
  for (const k of Object.keys(data.notes).sort().reverse()) for (const n of data.notes[k]) all.push({ ...n, k });
  if (!all.length) return "";
  return `<div class="card col" style="gap:8px"><b>최근 공부 메모</b>${all.slice(0, 8).map((n) => `<div style="font-size:14px"><span class="mini">${n.k.slice(5).replace("-", "/")} · ${esc(nameOf(n.sid))}</span><div>${esc(n.text)}</div></div>`).join("")}</div>`;
}

// ---------- 설정 ----------
function viewSettings() {
  const st = data.settings, m = data.meta;
  const goals = [30, 60, 90, 120, 150, 180, 240, 300];
  const fmt = (iso) => { if (!iso) return "-"; const x = new Date(iso); return `${ymd(x) === todayKey() ? "오늘" : `${x.getMonth() + 1}/${x.getDate()}`} ${fromMin(x.getHours() * 60 + x.getMinutes())}`; };
  return `<div class="col">
  <h1>설정</h1>
  <h2>이 기기</h2>
  <div class="list">
    <label class="field"><span>기기 이름</span><input type="text" value="${esc(device.name)}" data-in="device.name" style="text-align:right"></label>
    <div class="field"><span>이 기기에서 알림 받기</span><label class="switch"><input type="checkbox" ${device.notify ? "checked" : ""} data-in="device.notify"><span></span></label></div>
    <div class="field"><span>하루 마무리 알림 받기</span><label class="switch"><input type="checkbox" ${device.wrapup !== false ? "checked" : ""} data-in="device.wrapup"><span></span></label></div>
    <div class="field"><span>예약된 알림 목록</span><button class="link" data-a="send" data-cmd="notifycount">보기</button></div>
    <div class="field"><span>테스트 알림 (10초 뒤)</span><button class="link" data-a="send" data-cmd="testnotif">보내기</button></div>
  </div>
  <div class="hint">아이폰·아이패드 둘 다 알림이 울리지 않게, 한쪽만 '알림 받기'를 켜두면 좋아요.</div>
  <h2>공부</h2>
  <div class="list">
    <label class="field"><span>하루 목표</span><select data-in="set.goalMin">${goals.map((g) => `<option value="${g}" ${g === st.goalMin ? "selected" : ""}>${fmtDur(g)}</option>`).join("")}</select></label>
    <label class="field"><span>집중 시간</span><select data-in="set.focusMin">${[15, 20, 25, 30, 40, 45, 50, 60].map((g) => `<option value="${g}" ${g === st.focusMin ? "selected" : ""}>${g}분</option>`).join("")}</select></label>
    <label class="field"><span>휴식 시간</span><select data-in="set.breakMin">${[3, 5, 10, 15].map((g) => `<option value="${g}" ${g === st.breakMin ? "selected" : ""}>${g}분</option>`).join("")}</select></label>
  </div>
  <h2>수면 시간</h2>
  <div class="list">
    ${BOOT.daljam ? `<div class="field"><span>Scriptable 달잠 계획 따라가기<div class="mini">이 기기 Scriptable 달잠: 기상 ${BOOT.daljam.wake} · 목표 취침 ${BOOT.daljam.sleep === "24:00" ? "00:00" : BOOT.daljam.sleep}</div></span><label class="switch"><input type="checkbox" ${st.useDaljam === true ? "checked" : ""} data-in="set.useDaljam"><span></span></label></div>` : ""}
    <label class="field"><span>기상</span><input type="time" value="${st.wakeTime}" data-in="set.wakeTime" ${BOOT.daljam && st.useDaljam === true ? "disabled" : ""}></label>
    <label class="field"><span>취침</span><input type="time" value="${st.sleepTime === "24:00" ? "00:00" : st.sleepTime}" data-in="set.sleepTime" ${BOOT.daljam && st.useDaljam === true ? "disabled" : ""}></label>
  </div>
  <div class="hint">${BOOT.daljam ? (st.useDaljam === true ? "달잠에서 기상·목표 취침 시각을 자동으로 가져와요. 달잠에서 계획을 바꾸면 하루를 열 때 같이 바뀌어요. " : "") : "이 기기에서 Scriptable 달잠을 찾지 못해 직접 입력해요. "}${BOOT.daljam && st.useDaljam !== true ? "웹 달잠 계획은 가져올 수 없어서, 웹 달잠을 쓰면 직접 입력하세요. " : ""}빈 시간 제안은 기상 1시간 뒤부터 취침 1시간 전까지만 찾아요.</div>
  <h2>근무 · 출퇴근</h2>
  <div class="list">
    <div class="field"><span>근무 시간 반영<div class="mini">빈 시간 제안에서 근무·출퇴근 시간을 빼요</div></span><label class="switch"><input type="checkbox" ${st.workOn ? "checked" : ""} data-in="set.workOn"><span></span></label></div>
    ${st.workOn ? `<div class="field" style="flex-wrap:wrap"><span>근무 요일</span><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class="chip blue ${st.workDays.includes(i) ? "on" : ""}" data-a="workDay" data-d="${i}" style="padding:7px 10px">${DOW[i]}</button>`).join("")}</div></div>
    <label class="field"><span>출근</span><input type="time" value="${st.workStart}" data-in="set.workStart"></label>
    <label class="field"><span>퇴근</span><input type="time" value="${st.workEnd}" data-in="set.workEnd"></label>
    <label class="field"><span>출퇴근 이동</span><select data-in="set.commuteMin">${[0, 15, 20, 30, 40, 50, 60, 90].map((m) => `<option value="${m}" ${m === +st.commuteMin ? "selected" : ""}>${m ? m + "분" : "없음"}</option>`).join("")}</select></label>` : ""}
  </div>
  ${st.workOn ? `<div class="hint">Scriptable 달잠에서 '휴무'로 표시한 날은 근무가 없는 날로 계산해요.</div>` : ""}
  <h2>복습</h2>
  <div class="list">
    <div class="field"><span>복습 알림</span><label class="switch"><input type="checkbox" ${st.reviewOn ? "checked" : ""} data-in="set.reviewOn"><span></span></label></div>
    <label class="field"><span>알림 시각</span><input type="time" value="${st.reviewTime}" data-in="set.reviewTime"></label>
  </div>
  <h2>하루 마무리</h2>
  <div class="list">
    <div class="field"><span>마무리 알림</span><label class="switch"><input type="checkbox" ${st.wrapupOn ? "checked" : ""} data-in="set.wrapupOn"><span></span></label></div>
    <label class="field"><span>시각</span><input type="time" value="${st.wrapupTime}" data-in="set.wrapupTime"></label>
    <div class="field"><span>지금 마무리 화면 보기</span><button class="link" data-a="screen" data-s="wrapup">열기</button></div>
  </div>
  <h2>알림이 끊기지 않게</h2>
  <div class="card col" style="gap:8px;font-size:14px;line-height:1.6">
    <div>알림은 앞으로 7일 치를 예약해요. 앱을 오래 안 열어도 알림이 계속 오도록 단축어 자동화를 한 번만 만들어 두세요.</div>
    <div class="sub" style="font-size:13px">단축어 앱 › 자동화 › ＋ › 특정 시간(매일 07:00, 즉시 실행) › 동작 'Run Script'에서 하루 선택 › <b>실행 시 열기 끄기</b></div>
    <div class="mini">마지막 알림 예약: ${device.lastSchedule ? fmt(new Date(device.lastSchedule).toISOString()) : "-"}</div>
  </div>
  <h2>동기화</h2>
  <div class="list">
    <div class="field"><span>상태</span><span class="sub">${BOOT.usingCloud ? "iCloud 사용 중" : "⚠️ iCloud 꺼짐 (이 기기만)"}</span></div>
    <div class="field"><span>마지막 저장</span><span class="sub">${esc(m.updatedBy || "-")} · ${fmt(m.updatedAt)}</span></div>
    <div class="field"><span>동기화 테스트</span><span class="row" style="gap:8px"><span class="sub">${m.ping ? `${esc(m.ping.by)} · ${fmt(m.ping.at)}` : ""}</span><button class="link" data-a="send" data-cmd="ping">기록</button></span></div>
    <div class="field"><span>다른 기기 변경 불러오기</span><button class="link" data-a="send" data-cmd="refresh:settings">새로고침</button></div>
  </div>
  <h2>최근 삭제 (30일 보관)</h2>
  <div class="list">${BOOT.trash && BOOT.trash.length ? BOOT.trash.map((t) => {
    const x = new Date(t.at), when = `${x.getMonth() + 1}/${x.getDate()} ${fromMin(x.getHours() * 60 + x.getMinutes())}`;
    const name = t.item.title || t.item.subject || "(이름 없음)";
    const kind = t.kind === "events" ? "일정" : t.kind === "routines" ? "루틴" : "할 일";
    return `<div class="field"><span>${esc(name)}<div class="mini">${kind}${t.item.date ? " · " + t.item.date.slice(5).replace("-", "/") : ""} · ${when} ${esc(t.by || "")} · ${esc(t.reason || "")}</div></span><button class="link" data-a="send" data-cmd="untrash:${esc(t.at + "|" + t.item.id)}">되돌리기</button></div>`;
  }).join("") : `<div class="empty">지워진 항목이 없어요.</div>`}</div>
  <h2>백업 (자동)</h2>
  <div class="hint">저장하기 직전 상태를 1시간에 하나씩 최근 72개 보관해요. 일정이 사라졌다면 개수가 맞는 백업을 골라 복원하세요.</div>
  <div class="list">${BOOT.backups.length ? BOOT.backups.map((b) => { const name = b.name.replace(".json", ""); const label = name.length > 10 ? `${name.slice(5, 10).replace("-", "/")} ${name.slice(11)}시` : name.slice(5).replace("-", "/"); return `<div class="field"><span>${label}<div class="mini">${b.ok ? `일정 ${b.events} · 루틴 ${b.routines} · 할 일 ${b.todos}` : "iCloud에서 내려받는 중"}</div></span><button class="link" data-a="send" data-cmd="restore:${esc(b.name)}">복원</button></div>`; }).join("") : `<div class="empty">아직 백업이 없어요. 저장하면 자동으로 만들어져요.</div>`}</div>
  <h2>내보내기</h2>
  <div class="list"><div class="field"><span>공부 기록·일정·할 일 CSV<div class="mini">엑셀·Numbers에서 열 수 있어요</div></span><button class="link" data-a="send" data-cmd="export">내보내기</button></div></div>
  <h2>정보</h2>
  <div class="list">
    <div class="field"><span>버전</span><span class="sub">v${BOOT.version}</span></div>
    <div class="field"><span>업데이트</span><button class="link" data-a="send" data-cmd="update">확인</button></div>
  </div>
</div>`;
}

// ---------- 타이머 ----------
let tick = null;
function timerElapsed(t) {
  if (!t) return 0;
  return (t.elapsedBefore || 0) + (t.running ? (Date.now() - t.startedAt) / 1000 : 0);
}
function viewTimer() {
  const t = data.timer;
  const st = data.settings;
  const mode = t ? t.mode : S.timerMode;
  const plan = t ? t.planMin : mode === "break" ? st.breakMin : mode === "free" ? 0 : st.focusMin;
  const items = Core.dayStudy(data, today()).items;
  const pick = t ? t.routineId : S.timerPick;
  const title = t ? t.title : pick ? nameOf(pick) : "자유 공부";
  const pomo = (data.pomo || {})[todayKey()] || 0;
  return `<div class="timer"><div class="inner">
  <div class="top" style="width:100%"><button class="link" style="color:#a7f3d0" data-a="closeScreen">‹ 닫기</button><span style="font-size:13px;color:#a7f3d0">오늘 뽀모도로 ${pomo}회</span></div>
  <div style="text-align:center"><div style="font-size:14px;color:#a7f3d0">${t && t.running ? "지금 공부 중" : "공부할 것"}</div><h1 style="font-size:26px;color:#fff">${esc(title)}</h1></div>
  ${t ? "" : `<div class="chips" style="justify-content:center">${items.filter((i) => !i.done).map((i) => `<button class="chip" style="${pick === i.id ? "background:#fff;color:#064e3b;font-weight:700" : "background:rgba(255,255,255,.12);color:#d1fae5"}" data-a="timerPick" data-id="${i.id}">${esc(i.title)}</button>`).join("")}<button class="chip" style="${!pick ? "background:#fff;color:#064e3b;font-weight:700" : "background:rgba(255,255,255,.12);color:#d1fae5"}" data-a="timerPick" data-id="">자유 공부</button></div>`}
  <div class="tseg">${[["focus", `집중 ${st.focusMin}분`], ["break", `휴식 ${st.breakMin}분`], ["free", "자유"]].map(([v, l]) => `<button class="${mode === v ? "on" : ""}" data-a="timerMode" data-m="${v}" ${t ? "disabled" : ""}>${l}</button>`).join("")}</div>
  <div class="ring" id="ring"><div><div class="clock" id="clock">00:00</div><div style="font-size:13px;color:#a7f3d0;margin-top:4px" id="tstatus"></div></div></div>
  <div class="row" style="gap:14px">
    <button class="tbtn" data-a="timerReset" aria-label="처음부터">${I.reset}</button>
    <button class="tmain" data-a="timerToggle">${t && t.running ? "일시정지" : t ? "계속" : "시작"}</button>
    <button class="tbtn" data-a="timerDone" aria-label="완료로 기록">${I.check}</button>
  </div>
  <div class="tstats">
    <div><b>${fmtHM(studyMinutes(todayKey()))}</b><span>오늘 공부</span></div>
    <div><b>${pomo}</b><span>뽀모도로</span></div>
    <div><b>${Core.streak(data)}일</b><span>연속</span></div>
  </div>
  <div style="font-size:13px;color:#a7f3d0;text-align:center;line-height:1.5">시간이 끝나면 알림이 와요. 앱을 닫아도 괜찮아요.<br>✓를 누르면 공부 시간이 기록돼요.</div>
</div></div>`;
}
function updateTimerUI() {
  const el = document.getElementById("clock"); if (!el) return;
  const t = data.timer, st = data.settings;
  const mode = t ? t.mode : S.timerMode;
  const plan = (t ? t.planMin : mode === "break" ? st.breakMin : mode === "free" ? 0 : st.focusMin) * 60;
  const el2 = timerElapsed(t);
  let show, ratio, status;
  if (mode === "free") { show = el2; ratio = (el2 % 3600) / 3600; status = t ? (t.running ? "재는 중" : "일시정지됨") : "자유롭게 시간 재기"; }
  else {
    const left = Math.max(0, plan - el2); show = left; ratio = plan ? el2 / plan : 0;
    status = !t ? (mode === "break" ? "잠깐 쉬어요" : "시작을 눌러요") : left === 0 ? "시간 끝! ✓를 눌러 기록해요" : t.running ? (mode === "break" ? "쉬는 중" : "집중하는 중") : "일시정지됨";
  }
  const s = Math.floor(show);
  el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  document.getElementById("tstatus").textContent = status;
  const deg = Math.min(1, ratio) * 360;
  document.getElementById("ring").style.background = `conic-gradient(#34d399 0 ${deg}deg, rgba(255,255,255,.1) ${deg}deg 360deg)`;
}

// ---------- 그리기 ----------
function render() {
  clearInterval(tick); tick = null;
  let html;
  if (S.screen === "editor") html = viewEditor();
  else if (S.screen === "routine") html = viewRoutine();
  else if (S.screen === "wrapup") html = viewWrapup();
  else if (S.screen === "search") html = viewSearch();
  else if (S.screen === "timer") html = viewTimer();
  else if (S.screen === "memo") html = viewMemo();
  else if (S.screen === "plan") html = viewPlan();
  else {
    html = ({ today: viewToday, calendar: viewCalendar, study: () => (S.rseg === "exercise" ? (S.rview === "record" ? exerciseRecord() : viewExercise()) : (S.rview === "record" ? studyRecord() : viewStudy())), settings: viewSettings }[S.tab])();
    html += navBar();
    if (S.tab === "today") html += `<button class="fab" data-a="newEvent" data-date="${S.tab === "calendar" ? S.sel : todayKey()}" aria-label="일정 추가">${I.plus}</button>`;
  }
  $app.innerHTML = html;
  if (S.screen === "timer") { updateTimerUI(); tick = setInterval(updateTimerUI, 1000); }
}

// ---------- 동작 ----------
function blankEvent(date) {
  const n = new Date();
  const start = fromMin(Math.min(23 * 60, (n.getHours() + 1) * 60));
  return { id: null, title: "", cat: "work", date: date || todayKey(), endDate: "", allDay: false, start, end: fromMin(Math.min(toMin(start) + 60, 23 * 60 + 59)), place: "", memo: "", repeat: { type: "none", days: [], until: "" }, alerts: [10], skip: [], dday: false };
}
function openEditor(ev, occDate) {
  S.edit = { ev: JSON.parse(JSON.stringify(ev)), occDate: occDate || null, prevStart: ev.start, scope: "all", seriesDate: ev.date };
  S.confirmDel = false; S.screen = "editor"; render(); window.scrollTo(0, 0);
}
function openRoutine(r) {
  S.routine = r ? JSON.parse(JSON.stringify(r)) : { id: null, subject: "", days: [1, 2, 3, 4, 5], start: "19:00", dur: 30, alertMin: 5, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length] };
  S.confirmDel = false; S.screen = "routine"; render(); window.scrollTo(0, 0);
}
function err(msg) { const e = document.getElementById("err"); if (e) { e.textContent = msg; e.scrollIntoView({ block: "center" }); } }

function moveStudyToTomorrow(id, startMin) {
  const r = data.routines.find((x) => x.id === id); if (!r) return;
  const tmr = addDays(today(), 1);
  let s = startMin != null && startMin !== "" ? +startMin : null;
  if (s == null) { const slot = Core.freeSlots(data, tmr, r.dur)[0]; s = slot ? slot[0] : toMin(r.start); }
  data.events.push({ id: newId(), title: r.subject, cat: "study", date: ymd(tmr), endDate: "", allDay: false, start: fromMin(s), end: fromMin(s + r.dur), place: "", memo: "어제 못 한 공부", repeat: { type: "none", days: [], until: "" }, alerts: [r.alertMin >= 0 ? r.alertMin : 5], skip: [], dday: false });
  const list = doneList(todayKey()); if (!list.includes("skip:" + id)) list.push("skip:" + id);
  save(`내일 ${fromMin(s)}에 넣었어요`);
}

const A = {
  tab(el) { S.tab = el.dataset.tab; S.screen = null; render(); window.scrollTo(0, 0); },
  screen(el) { S.screen = el.dataset.s; S.search = ""; render(); window.scrollTo(0, 0); if (S.screen === "search") setTimeout(() => { const b = document.getElementById("searchBox"); b && b.focus(); }, 50); },
  closeScreen() { S.screen = null; S.edit = null; S.routine = null; render(); },
  send(el) { go(el.dataset.cmd); },
  toggleDone(el) {
    const key = el.dataset.key || todayKey(), id = el.dataset.id;
    const ev = data.events.find((e) => e.id === id);
    let dur = +el.dataset.dur || 0;
    if (ev && ev.cat === "study" && ev.end) dur = toMin(ev.end) - toMin(ev.start);
    const rr = data.routines.find((r) => r.id === id);
    if (rr && rr.type === "exercise") dur = 0; // 운동은 공부 시간에 안 셈
    toggleStudyDone(key, id, dur);
    save(isDone(key, id) ? (rr && rr.type === "exercise" ? "운동 완료! 💪" : "완료! 👏") : "완료 취소");
    render();
  },
  openItem(el) {
    const id = el.dataset.id, key = el.dataset.key;
    if (el.dataset.kind === "study" || el.dataset.kind === "exercise") { openRoutine(data.routines.find((r) => r.id === id)); return; }
    const ev = data.events.find((e) => e.id === id); if (ev) openEditor(ev, key);
  },
  openEx() { S.tab = "study"; S.rseg = "exercise"; S.screen = null; render(); window.scrollTo(0, 0); },
  openEvent(el) { const ev = data.events.find((e) => e.id === el.dataset.id); if (ev) openEditor(ev, el.dataset.key); },
  newEvent(el) { openEditor(blankEvent(el.dataset.date)); },
  // 달력
  calMove(el) {
    const d = +el.dataset.d;
    if (S.calMode === "month") S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + d, 1);
    else S.sel = ymd(addDays(parseYmd(S.sel), 7 * d));
    render();
  },
  calMode(el) { S.calMode = el.dataset.m; render(); },
  calToday() { S.sel = todayKey(); const d = new Date(); S.calMonth = new Date(d.getFullYear(), d.getMonth(), 1); render(); },
  pickDay(el) { S.sel = el.dataset.key; render(); },
  // 할 일
  addTodo() {
    const title = S.todoText.trim();
    if (!title) { toast("할 일을 입력해 주세요"); return; }
    data.todos.push({ id: newId(), title, due: S.todoDue || "", done: false });
    S.todoText = ""; S.todoDue = "";
    save("할 일을 추가했어요"); render();
  },
  toggleTodo(el) { const t = data.todos.find((x) => x.id === el.dataset.id); if (!t) return; t.done = !t.done; t.doneAt = t.done ? new Date().toISOString() : null; save(t.done ? "완료! 👏" : "완료 취소"); render(); },
  delTodo(el) { data.todos = data.todos.filter((x) => x.id !== el.dataset.id); save("삭제했어요"); render(); },
  todoTomorrow(el) { const t = data.todos.find((x) => x.id === el.dataset.id); if (!t) return; t.due = ymd(addDays(today(), 1)); save("내일로 넘겼어요"); render(); },
  // 공부
  newRoutine() { openRoutine(null); },
  newExRoutine() { openRoutine({ id: null, type: "exercise", subject: "러닝", days: [1, 3, 5], start: "20:00", dur: 30, alertMin: 10, color: Core.exColor("러닝") }); },
  rseg(el) { S.rseg = el.dataset.v; render(); },
  retroOpen() { S.retroOpen = true; render(); },
  rview(el) { S.rview = el.dataset.v; render(); window.scrollTo(0, 0); },
  rExName(el) { S.routine.subject = el.dataset.name; S.routine.color = Core.exColor(el.dataset.name); render(); },
  exPick(el) { S.exPick = el.dataset.name; render(); },
  exMinPick(el) { S.exMinPick = +el.dataset.m; render(); },
  addExLog() {
    const memoEl = document.getElementById("exMemo");
    const memo = memoEl ? memoEl.value.trim() : "";
    const key = todayKey();
    (data.exLog[key] = data.exLog[key] || []).push({ id: newId(), name: S.exPick, min: S.exMinPick, memo });
    save(`${S.exPick} ${fmtDur(S.exMinPick)} 체크! 💪`); render();
  },
  delExLog(el) { const key = todayKey(); data.exLog[key] = (data.exLog[key] || []).filter((l) => l.id !== el.dataset.id); if (!data.exLog[key].length) delete data.exLog[key]; save("삭제했어요"); render(); },
  editRoutine(el) { openRoutine(data.routines.find((r) => r.id === el.dataset.id)); },
  rDay(el) { const d = +el.dataset.d, a = S.routine.days; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); render(); },
  rDays(el) { S.routine.days = el.dataset.set.split(",").map(Number); render(); },
  rColor(el) { S.routine.color = el.dataset.c; render(); },
  saveRoutine() {
    const r = S.routine;
    if (!r.subject.trim()) return err("과목을 입력해 주세요.");
    if (!r.days.length) return err("요일을 하나 이상 골라 주세요.");
    if (!r.start && r.type !== "exercise") return err("시작 시간을 골라 주세요.");
    delete r._lastStart; delete r.timed;
    r.subject = r.subject.trim();
    if (r.id) { const i = data.routines.findIndex((x) => x.id === r.id); data.routines[i] = r; }
    else { r.id = newId(); r.since = todayKey(); data.routines.push(r); }
    S.screen = null; S.routine = null; save("루틴을 저장했어요"); render();
  },
  delRoutine() {
    if (!S.confirmDel) { S.confirmDel = true; render(); setTimeout(() => { if (S.confirmDel) { S.confirmDel = false; if (S.screen === "routine") render(); } }, 3000); return; }
    data.routines = data.routines.filter((x) => x.id !== S.routine.id);
    S.screen = null; S.routine = null; S.confirmDel = false; save("루틴을 삭제했어요"); render();
  },
  optSet(el) { setField(el.dataset.f, el.dataset.v); render(); },
  optClear(el) { setField(el.dataset.f, ""); render(); },
  reviewDone(el) {
    const r = data.reviews.find((x) => x.id === el.dataset.id); if (!r) return;
    r.done = r.done || []; if (!r.done.includes(el.dataset.due)) r.done.push(el.dataset.due);
    save("복습 완료! 🧠"); render();
  },
  memo(el) { const id = el.dataset.id; S.memo = { sid: id, title: nameOf(id), mins: 0 }; S.screen = "memo"; render(); setTimeout(() => { const t = document.getElementById("memoText"); t && t.focus(); }, 50); },
  closeMemo() { S.memo = null; S.screen = S.memoBack || null; S.memoBack = null; render(); },
  saveMemo() {
    const text = (document.getElementById("memoText") || {}).value || "";
    const review = (document.getElementById("memoReview") || {}).checked;
    const m = S.memo, key = todayKey();
    if (text.trim()) {
      (data.notes[key] = data.notes[key] || []).push({ id: newId(), sid: m.sid, text: text.trim(), at: new Date().toISOString() });
      if (review) data.reviews.push({ id: newId(), title: `${m.title} · ${text.trim().slice(0, 40)}`, base: key, steps: [1, 3, 7], done: [] });
      save(review ? "메모 저장 · 복습 알림 만들었어요" : "메모를 저장했어요");
    }
    S.memo = null; S.screen = S.memoBack || null; S.memoBack = null; render();
  },
  evScope(el) {
    const v = el.dataset.v; S.edit.scope = v;
    S.edit.ev.date = v === "once" ? S.edit.occDate : S.edit.seriesDate;
    render();
  },
  evExamR(el) { const a = S.edit.ev.examRoutines = S.edit.ev.examRoutines || []; const i = a.indexOf(el.dataset.id); i >= 0 ? a.splice(i, 1) : a.push(el.dataset.id); render(); },
  workDay(el) { const a = data.settings.workDays; const d = +el.dataset.d; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); save("저장했어요"); render(); },
  openPlan(el) { S.planWeek = +(el.dataset.w || 1); S.move = null; S.screen = "plan"; render(); window.scrollTo(0, 0); },
  planWeek(el) { S.planWeek = +el.dataset.w; S.move = null; render(); },
  pickMove(el) { S.move = { id: el.dataset.id, kind: el.dataset.kind, from: el.dataset.key, to: el.dataset.key, time: null }; render(); },
  moveTo(el) { const t = document.getElementById("moveTime"); if (t) S.move.time = t.value; S.move.to = el.dataset.key; render(); },
  cancelMove() { S.move = null; render(); },
  applyMove() { applyMove(); },
  resumeRoutine(el) { const r = data.routines.find((x) => x.id === el.dataset.id); if (!r) return; r.paused = false; r.pausedUntil = ""; save("루틴을 다시 시작해요"); render(); },
  moveStudy(el) { moveStudyToTomorrow(el.dataset.id, el.dataset.start); render(); },
  skipStudy(el) { const list = doneList(todayKey()); if (!list.includes("skip:" + el.dataset.id)) list.push("skip:" + el.dataset.id); save("건너뛰었어요"); render(); },
  // 일정 편집
  evCat(el) { S.edit.ev.cat = el.dataset.cat; render(); },
  evRepeat(el) {
    const ev = S.edit.ev; ev.repeat.type = el.dataset.v;
    if ((ev.repeat.type === "weekly" || ev.repeat.type === "biweekly") && !ev.repeat.days.length) ev.repeat.days = [parseYmd(ev.date).getDay()];
    render();
  },
  evDay(el) { const d = +el.dataset.d, a = S.edit.ev.repeat.days; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); render(); },
  addAlert() {
    const n = parseInt((document.getElementById("alertNum") || {}).value, 10);
    const unit = (document.getElementById("alertUnit") || {}).value;
    if (!n || n < 1) { toast("숫자를 넣어주세요"); return; }
    const m = n * (unit === "day" ? 1440 : unit === "hour" ? 60 : 1);
    if (m > 60 * 24 * 60) { toast("60일 전까지만 돼요"); return; }
    const a = S.edit.ev.alerts; if (!a.includes(m)) a.push(m); a.sort((x, y) => y - x);
    render(); toast(`${Core.alertLabel(m, S.edit.ev.allDay)} 알림을 넣었어요`);
  },
  evAlert(el) { const m = +el.dataset.m, a = S.edit.ev.alerts; const i = a.indexOf(m); i >= 0 ? a.splice(i, 1) : a.push(m); a.sort((x, y) => y - x); render(); },
  quickFill() {
    const q = document.getElementById("quick"); if (!q || !q.value.trim()) return;
    const r = parseQuick(q.value);
    Object.assign(S.edit.ev, r);
    if (r.start) S.edit.prevStart = r.start;
    const ev = S.edit.ev;
    render();
    const out = document.getElementById("quickOut");
    if (out) out.textContent = `→ ${dateLabel(parseYmd(ev.date))} ${ev.allDay ? "" : ev.start} · ${ev.title || "(제목 없음)"}${r.alerts ? ` · ${r.alerts[0]}분 전 알림` : ""}로 채웠어요`;
  },
  saveEvent() {
    const ev = S.edit.ev;
    ev.title = (ev.title || "").trim();
    if (!ev.title) return err("제목을 입력해 주세요.");
    if (!ev.date) return err("날짜를 골라 주세요.");
    if (!ev.allDay && !ev.start) return err("시작 시간을 골라 주세요.");
    if (!ev.allDay && ev.end && ev.end <= ev.start) return err("종료 시간이 시작보다 늦어야 해요.");
    if ((ev.repeat.type === "weekly" || ev.repeat.type === "biweekly") && !ev.repeat.days.length) return err("반복할 요일을 골라 주세요.");
    if (ev.repeat.until && ev.repeat.until < ev.date) return err("반복 끝나는 날이 시작일보다 늦어야 해요.");
    if (ev.endDate && ev.endDate < ev.date) ev.endDate = "";
    if (ev.repeat.type !== "weekly" && ev.repeat.type !== "biweekly") ev.repeat.days = [];
    if (ev.cat === "exam" && ev.examGoalMin && !ev.examFrom) ev.examFrom = todayKey();
    if (S.edit.scope === "once" && ev.id) {
      // 반복 일정의 이날만 바꾸기: 원래 날은 건너뛰고 따로 한 번짜리 일정을 만듦
      const real = data.events.find((x) => x.id === ev.id);
      if (real) { real.skip = real.skip || []; if (!real.skip.includes(S.edit.occDate)) real.skip.push(S.edit.occDate); }
      const once = { ...ev, id: newId(), parent: ev.id, repeat: { type: "none", days: [], until: "" }, skip: [] };
      data.events.push(once);
      S.screen = null; S.edit = null; save("이날만 바꿨어요"); render(); return;
    }
    if (ev.id) { const i = data.events.findIndex((x) => x.id === ev.id); data.events[i] = ev; }
    else { ev.id = newId(); data.events.push(ev); }
    S.screen = null; S.edit = null; save("일정을 저장했어요"); render();
  },
  delEvent() {
    if (!S.confirmDel) { S.confirmDel = true; render(); setTimeout(() => { if (S.confirmDel) { S.confirmDel = false; if (S.screen === "editor") render(); } }, 3000); return; }
    data.events = data.events.filter((x) => x.id !== S.edit.ev.id);
    S.screen = null; S.edit = null; S.confirmDel = false; save("일정을 삭제했어요"); render();
  },
  dupEvent() {
    const copy = JSON.parse(JSON.stringify(S.edit.ev));
    copy.id = null; copy.skip = [];
    if (S.edit.occDate) copy.date = S.edit.occDate;
    openEditor(copy); toast("복사했어요 · 고쳐서 저장하세요");
  },
  skipOnce() {
    const { ev, occDate } = S.edit;
    const real = data.events.find((x) => x.id === ev.id); if (!real) return;
    real.skip = real.skip || []; if (!real.skip.includes(occDate)) real.skip.push(occDate);
    S.screen = null; S.edit = null; save("이날만 건너뛰었어요"); render();
  },
  // 리포트
  reportMode(el) { S.reportMode = el.dataset.m; render(); },
  // 타이머
  startTimer(el) { S.timerPick = el.dataset.id || null; S.timerMode = "focus"; S.screen = "timer"; render(); },
  timerPick(el) { S.timerPick = el.dataset.id || null; render(); },
  timerMode(el) { if (data.timer) return; S.timerMode = el.dataset.m; render(); },
  timerToggle() {
    const t = data.timer, st = data.settings;
    if (!t) {
      const mode = S.timerMode;
      data.timer = { routineId: mode === "break" ? null : S.timerPick, title: mode === "break" ? "휴식" : S.timerPick ? nameOf(S.timerPick) : "자유 공부", mode, planMin: mode === "break" ? st.breakMin : mode === "free" ? 0 : st.focusMin, startedAt: Date.now(), elapsedBefore: 0, running: true };
    } else if (t.running) { t.elapsedBefore = timerElapsed(t); t.running = false; }
    else { t.startedAt = Date.now(); t.running = true; }
    if (data.timer.mode === "free") data.timer.planMin = 0;
    saveTimer(); render();
  },
  timerReset() { data.timer = null; saveTimer(); render(); },
  timerDone() {
    const t = data.timer;
    if (!t) { toast("먼저 시작을 눌러요"); return; }
    const mins = Math.round(timerElapsed(t) / 60);
    const key = todayKey();
    if (t.mode !== "break" && mins > 0) {
      const id = t.routineId || "free";
      const log = dayLog(key);
      log[id] = (log[id] || 0) + mins;
      if (t.routineId) {
        const r = data.routines.find((x) => x.id === t.routineId);
        if (r && log[id] >= r.dur && !isDone(key, r.id)) doneList(key).push(r.id);
      }
      if (t.mode === "focus" && mins >= t.planMin - 1) { data.pomo = data.pomo || {}; data.pomo[key] = (data.pomo[key] || 0) + 1; }
      toast(`${mins}분 기록했어요`);
    } else if (t.mode === "break") toast("휴식 끝! 다시 집중해요");
    else toast("1분 미만은 기록하지 않아요");
    const nextMode = t.mode === "focus" ? "break" : "focus";
    S.timerPick = t.routineId || S.timerPick;
    data.timer = null; S.timerMode = nextMode;
    saveTimer();
    if (t.mode !== "break" && mins > 0) { S.memo = { sid: t.routineId || "free", title: t.title, mins }; S.memoBack = "timer"; S.screen = "memo"; }
    render();
  },
};

// 입력값 반영 (다시 그리지 않아도 되는 것은 그대로 둠)
function onInput(el, final) {
  const k = el.dataset.in;
  const v = el.type === "checkbox" ? el.checked : el.value;
  if (k === "todoText") S.todoText = v;
  else if (k === "todoDue") S.todoDue = v;
  else if (k === "search") { S.search = v; const box = document.getElementById("searchRes"); if (box) { const tmp = document.createElement("div"); tmp.innerHTML = viewSearch(); box.innerHTML = tmp.querySelector("#searchRes").innerHTML; } }
  else if (k === "quick") { /* 채우기 누를 때 처리 */ }
  else if (k === "exMinPick") { if (final) { S.exMinPick = +v; render(); } }
  else if (k === "exMin") {
    if (final) { const key = todayKey(); (data.exMin[key] = data.exMin[key] || {})[el.dataset.id] = +v; saveSoon("운동 시간을 고쳤어요"); }
  }
  else if (k.startsWith("retro.")) {
    const w = el.dataset.week; const r = data.retros[w] = data.retros[w] || {};
    r[k.slice(6)] = v;
    if (final) saveSoon("회고를 저장했어요");
  }
  else if (k.startsWith("r.")) {
    const f = k.slice(2);
    S.routine[f] = f === "dur" || f === "alertMin" || f === "weeklyGoalMin" ? +v : v;
    if (f === "paused" && final) { if (!v) S.routine.pausedUntil = ""; render(); }
    if (f === "timed" && final) { S.routine.start = v ? (S.routine._lastStart || "20:00") : ""; if (!v) S.routine._lastStart = S.routine.start || "20:00"; delete S.routine.timed; render(); }
  } else if (k.startsWith("ev.")) {
    const f = k.slice(3), ev = S.edit.ev;
    if (f === "until") ev.repeat.until = v; else if (f === "travelMin" || f === "examGoalMin") ev[f] = +v; else ev[f] = v;
    if (final && f === "endDate" && v && v < ev.date) { ev.endDate = ""; toast("끝나는 날은 시작 날짜보다 뒤여야 해요"); render(); return; }
    if (final && f === "date" && ev.endDate && ev.endDate < v) { ev.endDate = ""; render(); return; }
    // 시간·날짜 휠을 돌리는 중에도 change가 계속 와서, 화면 전체를 다시 그리면 휠이 닫혀버림 → 필요한 부분만 바꿈
    if (final && f === "alertTime") { const h = document.getElementById("alertHint"); if (h) h.textContent = v || "09:00"; return; }
    if (final && ["allDay", "date", "start", "end"].includes(f)) {
      if (f === "start") {
        // 시작을 옮기면 길이는 그대로 두고 종료도 같이 옮김
        const prev = S.edit.prevStart || v;
        const len = ev.end ? toMin(ev.end) - toMin(prev) : 0;
        if (ev.end) ev.end = fromMin(Math.min(toMin(v) + (len > 0 ? len : 60), 23 * 60 + 59));
        S.edit.prevStart = v;
      }
      if (f === "allDay") { ev.alerts = v ? (ev.alerts.filter((m) => m % 1440 === 0).length ? ev.alerts.filter((m) => m % 1440 === 0) : [0]) : [10]; render(); } else { const c = document.getElementById("conflict"); if (c) c.innerHTML = conflictHtml(); if (f === "start" && ev.end) { const e = document.querySelector('[data-in="ev.end"]'); if (e && e !== el) e.value = ev.end; } }
    }
  } else if (k.startsWith("device.") && final) {
    device[k.slice(7)] = el.type === "checkbox" ? v : String(v).trim() || device.name;
    saveDevice(); toast("저장했어요");
  } else if (k.startsWith("set.") && final) {
    const f = k.slice(4);
    data.settings[f] = el.type === "checkbox" ? v : ["goalMin", "focusMin", "breakMin", "commuteMin", "exWeeklyGoal"].includes(f) ? +v : v;
    if (f === "workOn" || f === "exWeeklyGoal") render();
    if (f === "sleepTime" && (v === "00:00" || !v)) data.settings.sleepTime = "24:00";
    if (f === "useDaljam") {
      if (v && BOOT.daljam) { data.settings.wakeTime = BOOT.daljam.wake; data.settings.sleepTime = BOOT.daljam.sleep; }
      render();
    }
    if (el.type === "checkbox") save("저장했어요"); else saveSoon("저장했어요");
  }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.disabled) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.in) onInput(e.target, false); });
document.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.in) onInput(e.target, true); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const k = e.target.dataset && e.target.dataset.in;
  if (k === "quick") { e.preventDefault(); A.quickFill(); }
  if (k === "todoText") { e.preventDefault(); A.addTodo(); }
});
// 앱을 떠날 때 기다리던 저장이 있으면 바로 보냄
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && saveSoonT) save(); });
// 1분마다 오늘 화면 갱신 (지금/다음)
setInterval(() => { if (!S.screen && (S.tab === "today")) render(); }, 60000);

render();
if (BOOT.toast) setTimeout(() => toast(BOOT.toast), 300);
