// 공용 로직: Scriptable(알림·위젯)과 화면(웹뷰) 양쪽에서 같은 코드를 씀
function haruCore() {
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const CATS = {
    work: { name: "업무·개인", c: "#2563eb", bg: "#e8efff" },
    meet: { name: "약속", c: "#c2410c", bg: "#fdeee4" },
    study: { name: "공부", c: "#059669", bg: "#e3f6ee" },
    exam: { name: "시험·마감", c: "#b91c1c", bg: "#fde8e8" },
  };
  const ROUTINE_COLORS = ["#059669", "#2563eb", "#7c3aed", "#c2410c", "#0891b2", "#db2777"];

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const toMin = (hhmm) => { if (!hhmm) return 0; const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
  const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
  const daysBetween = (a, b) => Math.round((parseYmd(ymd(b)) - parseYmd(ymd(a))) / 86400000);
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmtDur = (min) => {
    min = Math.round(min);
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return `${m}분`;
    return m ? `${h}시간 ${m}분` : `${h}시간`;
  };
  const fmtHM = (min) => `${Math.floor(min / 60)}:${pad(Math.round(min) % 60)}`;
  const dateLabel = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;

  function emptyData() {
    return {
      schema: 2,
      events: [],
      routines: [],
      todos: [],
      done: {},   // { "YYYY-MM-DD": [id, "skip:id", ...] }
      study: {},  // { "YYYY-MM-DD": { routineId: 분 } }
      settings: { wrapupOn: true, wrapupTime: "22:30", goalMin: 120, focusMin: 25, breakMin: 5 },
      timer: null,
      meta: { updatedAt: null, updatedBy: null, ping: null },
    };
  }

  // v1 → v2 변환, 빠진 값 채우기
  function normalize(d) {
    const base = emptyData();
    const out = { ...base, ...d };
    out.settings = { ...base.settings, ...(d.settings || {}) };
    out.meta = { ...base.meta, ...(d.meta || {}) };
    for (const k of ["events", "routines", "todos"]) if (!Array.isArray(out[k])) out[k] = [];
    for (const k of ["done", "study"]) if (!out[k] || typeof out[k] !== "object") out[k] = {};
    out.events = out.events.map((e) => {
      const x = { cat: "work", allDay: false, skip: [], place: "", memo: "", dday: false, ...e };
      if (!Array.isArray(x.alerts)) x.alerts = e.alertMin != null && e.alertMin >= 0 ? [e.alertMin] : [];
      delete x.alertMin;
      x.repeat = { type: "none", days: [], until: "", ...(e.repeat || {}) };
      return x;
    });
    out.routines = out.routines.map((r, i) => ({ dur: 30, alertMin: 5, color: ROUTINE_COLORS[i % ROUTINE_COLORS.length], days: [0, 1, 2, 3, 4, 5, 6], ...r }));
    out.schema = 2;
    return out;
  }

  // 이 일정이 그 날짜에 있는지
  function occursOn(e, date) {
    const key = ymd(date);
    if (!e.date) return false;
    if ((e.skip || []).includes(key)) return false;
    const r = e.repeat || { type: "none" };
    if (r.type === "none") {
      if (e.endDate && e.endDate > e.date) return key >= e.date && key <= e.endDate;
      return e.date === key;
    }
    if (key < e.date) return false;
    if (r.until && key > r.until) return false;
    const start = parseYmd(e.date);
    if (r.type === "daily") return true;
    if (r.type === "weekly") return (r.days || []).includes(date.getDay());
    if (r.type === "biweekly") {
      const weeks = Math.floor(daysBetween(addDays(start, -start.getDay()), addDays(date, -date.getDay())) / 7);
      return weeks % 2 === 0 && (r.days && r.days.length ? r.days : [start.getDay()]).includes(date.getDay());
    }
    if (r.type === "monthly") return date.getDate() === start.getDate();
    return false;
  }

  function repeatLabel(e) {
    const r = e.repeat || { type: "none" };
    const d = (r.days || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const dayStr = (arr) => {
      const s = arr.slice().sort().join();
      if (arr.length === 7) return "매일";
      if (s === "1,2,3,4,5") return "평일";
      if (s === "0,6") return "주말";
      return arr.map((i) => DOW[i]).join("·");
    };
    let t = "";
    if (r.type === "daily") t = "매일";
    if (r.type === "weekly") t = d.length === 7 ? "매일" : (["평일", "주말"].includes(dayStr(d)) ? dayStr(d) : "매주 " + dayStr(d));
    if (r.type === "biweekly") t = "격주 " + dayStr(d.length ? d : [parseYmd(e.date).getDay()]);
    if (r.type === "monthly") t = `매월 ${parseYmd(e.date).getDate()}일`;
    if (t && r.until) t += ` (~${r.until.slice(5).replace("-", "/")})`;
    return t;
  }

  // 그 날의 일정 + 공부 루틴 (시간순)
  function itemsForDate(data, date) {
    const key = ymd(date);
    const done = data.done[key] || [];
    const list = [];
    for (const e of data.events) {
      if (!occursOn(e, date)) continue;
      const cat = CATS[e.cat] || CATS.work;
      list.push({
        id: e.id, kind: "event", title: e.title, cat: e.cat, c: cat.c, bg: cat.bg, tag: cat.name,
        allDay: !!e.allDay, start: e.allDay ? "" : e.start, end: e.allDay ? "" : (e.end || ""),
        startMin: e.allDay ? -1 : toMin(e.start), endMin: e.allDay ? -1 : toMin(e.end || e.start) + (e.end ? 0 : 0),
        rep: repeatLabel(e), place: e.place || "", done: done.includes(e.id), src: e,
      });
    }
    for (const r of data.routines) {
      if (!(r.days || []).includes(date.getDay())) continue;
      if (r.since && key < r.since) continue; // 만들기 전 날짜는 제외
      const sm = toMin(r.start);
      const studied = ((data.study[key] || {})[r.id]) || 0;
      list.push({
        id: r.id, kind: "study", title: r.subject, c: r.color || "#059669", bg: "#e3f6ee", tag: "공부",
        allDay: false, start: r.start, end: fromMin(sm + r.dur), startMin: sm, endMin: sm + r.dur,
        dur: r.dur, studied, done: done.includes(r.id), skipped: done.includes("skip:" + r.id), src: r,
      });
    }
    return list.sort((a, b) => a.startMin - b.startMin);
  }

  function nowAndNext(items, d = new Date()) {
    const n = nowMin(d);
    const timed = items.filter((it) => !it.allDay && !it.done && !it.skipped);
    const current = timed.find((it) => it.startMin <= n && n < Math.max(it.endMin, it.startMin + 1));
    const next = timed.find((it) => it.startMin > n);
    return { current, next };
  }

  // 그날 공부 결과
  function dayStudy(data, date) {
    const items = itemsForDate(data, date).filter((it) => it.kind === "study");
    const key = ymd(date);
    const logs = data.study[key] || {};
    const minutes = Object.entries(logs).filter(([k]) => !k.startsWith("auto:")).reduce((a, [, v]) => a + v, 0);
    const doneCount = items.filter((it) => it.done).length;
    const skipCount = items.filter((it) => it.skipped).length;
    return { total: items.length, doneCount, skipCount, minutes, items };
  }

  // 연속 달성: 공부 루틴이 있는 날에 전부 완료(건너뛰기 제외)하면 성공. 루틴 없는 날은 건너뜀
  function streak(data, today = new Date()) {
    let count = 0;
    for (let i = 0; i < 400; i++) {
      const d = addDays(today, -i);
      const s = dayStudy(data, d);
      const need = s.total - s.skipCount;
      if (s.total === 0 || need <= 0) continue;
      if (s.doneCount >= need) count++;
      else if (i === 0) continue; // 오늘은 아직 진행 중이면 끊지 않음
      else break;
    }
    return count;
  }

  // 그 날의 빈 시간 찾기 (dur 분 이상, from~to 사이)
  function freeSlots(data, date, dur, from = 9 * 60, to = 23 * 60) {
    const busy = itemsForDate(data, date).filter((it) => !it.allDay).map((it) => [it.startMin, Math.max(it.endMin, it.startMin + 30)]).sort((a, b) => a[0] - b[0]);
    const slots = [];
    let t = from;
    if (ymd(date) === ymd(new Date())) t = Math.max(t, Math.ceil((nowMin() + 10) / 10) * 10);
    for (const [s, e] of busy) {
      if (s - t >= dur) slots.push([t, s]);
      t = Math.max(t, e);
    }
    if (to - t >= dur) slots.push([t, to]);
    return slots;
  }

  function conflicts(data, ev, date) {
    if (ev.allDay || !ev.start) return [];
    const s = toMin(ev.start), e = ev.end ? toMin(ev.end) : s + 30;
    return itemsForDate(data, date).filter((it) => it.id !== ev.id && !it.allDay && it.startMin < e && s < Math.max(it.endMin, it.startMin + 30));
  }

  function upcomingDdays(data, today = new Date()) {
    const key = ymd(today);
    return data.events.filter((e) => e.dday && e.date >= key).map((e) => ({ title: e.title, n: daysBetween(today, parseYmd(e.date)), date: e.date })).sort((a, b) => a.n - b.n);
  }

  return {
    DOW, CATS, ROUTINE_COLORS, pad, ymd, parseYmd, addDays, toMin, fromMin, nowMin, daysBetween, newId,
    fmtDur, fmtHM, dateLabel, emptyData, normalize, occursOn, repeatLabel, itemsForDate, nowAndNext,
    dayStudy, streak, freeSlots, conflicts, upcomingDdays,
  };
}
