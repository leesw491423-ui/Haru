// =============================================
// 하루 — 공부 · 일정 통합 앱 (Scriptable)
// v0.8.0
// 이 파일은 자동 업데이트돼요. 직접 고치지 마세요.
// 소스: github.com/leesw491423-ui/haru (src/)
// =============================================

const APP = "하루";
const VERSION = "0.8.0";

// 공용 로직: Scriptable(알림·위젯)과 화면(웹뷰) 양쪽에서 같은 코드를 씀
function haruCore() {
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const CATS = {
    work: { name: "업무·개인", c: "#2563eb", bg: "#2563eb1f" },
    meet: { name: "약속", c: "#c2410c", bg: "#c2410c1f" },
    study: { name: "공부", c: "#059669", bg: "#0596691f" },
    exam: { name: "시험·마감", c: "#dc2626", bg: "#dc26261f" },
  };
  const ROUTINE_COLORS = ["#059669", "#2563eb", "#7c3aed", "#c2410c", "#0891b2", "#db2777"];
  // 운동 종류 (이름 → 색)
  const EX_TYPES = [
    { name: "러닝", c: "#0ea5e9" },
    { name: "탁구", c: "#f59e0b" },
    { name: "맨몸운동", c: "#8b5cf6" },
  ];
  const exColor = (name) => (EX_TYPES.find((t) => t.name === name) || { c: "#ec4899" }).c;

  // 대한민국 공휴일 (대체공휴일·선거일 포함). 출처: 우주항공청 월력요항, 인사혁신처
  const HOLIDAYS = {
    "2025-01-01": "신정", "2025-01-27": "임시공휴일", "2025-01-28": "설날 연휴", "2025-01-29": "설날", "2025-01-30": "설날 연휴",
    "2025-03-01": "삼일절", "2025-03-03": "대체공휴일", "2025-05-05": "어린이날·부처님오신날", "2025-05-06": "대체공휴일",
    "2025-06-03": "대통령 선거", "2025-06-06": "현충일", "2025-08-15": "광복절", "2025-10-03": "개천절",
    "2025-10-05": "추석 연휴", "2025-10-06": "추석", "2025-10-07": "추석 연휴", "2025-10-08": "대체공휴일", "2025-10-09": "한글날", "2025-12-25": "성탄절",
    "2026-01-01": "신정", "2026-02-16": "설날 연휴", "2026-02-17": "설날", "2026-02-18": "설날 연휴",
    "2026-03-01": "삼일절", "2026-03-02": "대체공휴일", "2026-05-01": "노동절", "2026-05-05": "어린이날",
    "2026-05-24": "부처님오신날", "2026-05-25": "대체공휴일", "2026-06-03": "지방선거", "2026-06-06": "현충일",
    "2026-07-17": "제헌절", "2026-08-15": "광복절", "2026-08-17": "대체공휴일",
    "2026-09-24": "추석 연휴", "2026-09-25": "추석", "2026-09-26": "추석 연휴",
    "2026-10-03": "개천절", "2026-10-05": "대체공휴일", "2026-10-09": "한글날", "2026-12-25": "성탄절",
    "2027-01-01": "신정", "2027-02-06": "설날 연휴", "2027-02-07": "설날", "2027-02-08": "설날 연휴", "2027-02-09": "대체공휴일",
    "2027-03-01": "삼일절", "2027-05-01": "노동절", "2027-05-03": "대체공휴일", "2027-05-05": "어린이날",
    "2027-05-13": "부처님오신날", "2027-06-06": "현충일", "2027-07-17": "제헌절", "2027-07-19": "대체공휴일",
    "2027-08-15": "광복절", "2027-08-16": "대체공휴일", "2027-09-14": "추석 연휴", "2027-09-15": "추석", "2027-09-16": "추석 연휴",
    "2027-10-03": "개천절", "2027-10-04": "대체공휴일", "2027-10-09": "한글날", "2027-10-11": "대체공휴일",
    "2027-12-25": "성탄절", "2027-12-27": "대체공휴일",
  };
  const holiday = (key) => HOLIDAYS[key] || "";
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
  // 알림 시간 글자: 0 → 정시, 90 → 1시간 30분 전, 1440 → 1일 전
  const alertLabel = (m, allDay) => {
    if (allDay) return m === 0 ? "당일" : m % 1440 === 0 ? (m === 10080 ? "1주 전" : `${m / 1440}일 전`) : `${fmtDur(m)} 전`;
    if (m === 0) return "정시";
    if (m % 1440 === 0) return `${m / 1440}일 전`;
    return `${fmtDur(m)} 전`;
  };
  const dateLabel = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;

  function emptyData() {
    return {
      schema: 2,
      events: [],
      routines: [],
      todos: [],
      done: {},   // { "YYYY-MM-DD": [id, "skip:id", ...] }
      study: {},  // { "YYYY-MM-DD": { routineId: 분 } }
      settings: {
        wrapupOn: true, wrapupTime: "22:30", goalMin: 120, focusMin: 25, breakMin: 5, wakeTime: "07:00", sleepTime: "24:00",
        workOn: false, workDays: [1, 2, 3, 4, 5], workStart: "09:00", workEnd: "18:00", commuteMin: 40,
        reviewOn: true, reviewTime: "21:00",
        exWeeklyGoal: 3,
      },
      exLog: {},    // { "YYYY-MM-DD": [{ id, name, min, memo }] } 루틴 없이 바로 기록한 운동
      exMin: {},    // { "YYYY-MM-DD": { 루틴id: 분 } } 운동 루틴을 실제로 한 시간
      notes: {},    // { "YYYY-MM-DD": [{ id, sid, text, at }] } 공부 메모
      reviews: [],  // [{ id, title, base, steps:[1,3,7], done:[날짜] }] 복습
      retros: {},   // { 주 시작일: { good, bad } } 주간 회고
      workOff: {},  // { "YYYY-MM-DD": true } 달잠 휴무 (기기에서 읽음)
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
    for (const k of ["events", "routines", "todos", "reviews"]) if (!Array.isArray(out[k])) out[k] = [];
    for (const k of ["done", "study", "notes", "retros", "workOff", "exLog", "exMin"]) if (!out[k] || typeof out[k] !== "object") out[k] = {};
    out.events = out.events.map((e) => {
      const x = { cat: "work", allDay: false, skip: [], place: "", memo: "", dday: false, travelMin: 0, alertTime: "09:00", ...e };
      if (!Array.isArray(x.alerts)) x.alerts = e.alertMin != null && e.alertMin >= 0 ? [e.alertMin] : [];
      delete x.alertMin;
      x.repeat = { type: "none", days: [], until: "", ...(e.repeat || {}) };
      return x;
    });
    out.routines = out.routines.map((r, i) => ({ type: "study", dur: 30, alertMin: 5, color: ROUTINE_COLORS[i % ROUTINE_COLORS.length], days: [0, 1, 2, 3, 4, 5, 6], ...r }));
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
    if (r.type === "monthly") {
      // 31일처럼 그 달에 없는 날이면 그 달 마지막 날에 보여줌
      const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return date.getDate() === Math.min(start.getDate(), last);
    }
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
        rep: e.parent ? "이번만 변경" : repeatLabel(e), place: e.place || "", done: done.includes(e.id), src: e,
      });
    }
    for (const r of data.routines) {
      if (!(r.days || []).includes(date.getDay())) continue;
      if (r.since && key < r.since) continue; // 만들기 전 날짜는 제외
      if (isPaused(r, key)) continue;
      if (r.type === "exercise") {
        // 운동: 시간을 안 정했으면 '언제든'으로 (하루 종일처럼 표시)
        const timed = !!r.start, sm = timed ? toMin(r.start) : -1;
        list.push({
          id: r.id, kind: "exercise", title: r.subject, c: r.color || exColor(r.subject), bg: (r.color || exColor(r.subject)) + "1f", tag: "운동",
          allDay: !timed, start: timed ? r.start : "", end: timed ? fromMin(sm + r.dur) : "", startMin: sm, endMin: timed ? sm + r.dur : -1,
          dur: r.dur, done: done.includes(r.id), skipped: done.includes("skip:" + r.id), src: r,
        });
        continue;
      }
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
  function freeSlots(data, date, dur, from, to) {
    // 기상 후 1시간 ~ 취침 1시간 전 사이에서만 찾음
    const st = data.settings || {};
    if (from == null) from = Math.max(6 * 60, toMin(st.wakeTime || "07:00") + 60);
    if (to == null) {
      let sl = toMin(st.sleepTime || "24:00");
      if (sl <= toMin(st.wakeTime || "07:00")) sl += 24 * 60; // 자정 넘어 자는 경우 (예: 01:00)
      to = Math.min(24 * 60, sl - 60);
    }
    const busy = itemsForDate(data, date).filter((it) => !it.allDay).map((it) => [it.startMin - (it.src && it.src.travelMin || 0), Math.max(it.endMin, it.startMin + 30)]);
    const wb = workBlock(data, date);
    if (wb) busy.push(wb);
    busy.sort((a, b) => a[0] - b[0]);
    const slots = [];
    let t = from;
    if (ymd(date) === ymd(new Date())) t = Math.max(t, Math.ceil((nowMin() + 10) / 10) * 10);
    for (const [s, e] of busy) {
      const end = Math.min(s, to);
      if (end - t >= dur) slots.push([t, end]);
      t = Math.max(t, e);
      if (t >= to) break;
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



  // 근무 시간 (출퇴근 포함) — 달잠 휴무인 날은 제외
  function workBlock(data, date) {
    const st = data.settings || {};
    if (!st.workOn) return null;
    if (!(st.workDays || []).includes(date.getDay())) return null;
    if ((data.workOff || {})[ymd(date)]) return null;
    if (HOLIDAYS[ymd(date)]) return null; // 공휴일은 쉬는 날
    const c = Number(st.commuteMin) || 0;
    return [toMin(st.workStart) - c, toMin(st.workEnd) + c];
  }
  function weekStart(d) { return addDays(d, -((d.getDay() + 6) % 7)); }
  function logMinutes(data, key, ids) {
    const log = data.study[key] || {};
    return Object.entries(log).filter(([k]) => !k.startsWith("auto:") && (!ids || !ids.length || ids.includes(k))).reduce((a, [, v]) => a + v, 0);
  }
  // 과목(루틴)별 이번 주 공부 시간
  function weekMinutes(data, id, today = new Date()) {
    const ws = weekStart(today); let t = 0;
    for (let i = 0; i < 7; i++) t += logMinutes(data, ymd(addDays(ws, i)), [id]);
    return t;
  }
  // 시험 모드: 남은 공부량 ÷ 남은 날 = 하루 필요량
  function examPlans(data, today = new Date()) {
    const key = ymd(today);
    return data.events.filter((e) => e.cat === "exam" && e.examGoalMin > 0 && e.date >= key).map((e) => {
      const from = e.examFrom || key;
      let studied = 0;
      for (let d = parseYmd(from); ymd(d) <= key; d = addDays(d, 1)) studied += logMinutes(data, ymd(d), e.examRoutines);
      const todayDone = logMinutes(data, key, e.examRoutines);
      const left = Math.max(0, e.examGoalMin - studied);
      const days = Math.max(1, daysBetween(today, parseYmd(e.date)));
      const perDay = Math.ceil((left + todayDone) / days);
      return { id: e.id, title: e.title, n: daysBetween(today, parseYmd(e.date)), goal: e.examGoalMin, studied, left, perDay, todayDone };
    }).sort((a, b) => a.n - b.n);
  }
  // 복습: 기준일 + 1·3·7일
  function reviewsDue(data, key) {
    const out = [];
    for (const r of data.reviews || []) {
      for (const st of r.steps || [1, 3, 7]) {
        const due = ymd(addDays(parseYmd(r.base), st));
        if (due <= key && !(r.done || []).includes(due)) { out.push({ ...r, due, step: st, overdue: due < key }); break; }
      }
    }
    return out;
  }


  // ----- 운동 -----
  // 그날 운동: 루틴 체크 + 바로 기록한 것
  function dayExercise(data, date) {
    const key = ymd(date);
    const items = itemsForDate(data, date).filter((it) => it.kind === "exercise");
    const logs = (data.exLog || {})[key] || [];
    const doneItems = items.filter((it) => it.done);
    const mins = (data.exMin || {})[key] || {};
    doneItems.forEach((it) => { it.exMin = mins[it.id] != null ? mins[it.id] : it.dur; });
    const names = doneItems.map((it) => it.title).concat(logs.map((l) => l.name));
    const minutes = doneItems.reduce((a, it) => a + (it.exMin || 0), 0) + logs.reduce((a, l) => a + (l.min || 0), 0);
    const perName = {};
    doneItems.forEach((it) => { perName[it.title] = (perName[it.title] || 0) + (it.exMin || 0); });
    logs.forEach((l) => { perName[l.name] = (perName[l.name] || 0) + (l.min || 0); });
    return { items, logs, count: doneItems.length + logs.length, names, minutes, perName, left: items.filter((it) => !it.done && !it.skipped) };
  }
  function exStreak(data, today = new Date()) {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const c = dayExercise(data, addDays(today, -i)).count;
      if (c > 0) n++; else if (i === 0) continue; else break;
    }
    return n;
  }
  // 주간 목표를 몇 주 연속 채웠는지 (이번 주는 채웠을 때만 셈)
  function exWeekStreak(data, today = new Date()) {
    const goal = (data.settings && data.settings.exWeeklyGoal) || 3;
    let n = 0;
    for (let w = 0; w < 104; w++) {
      const ws = addDays(weekStart(today), -7 * w);
      const c = exRange(data, ws, 7).count;
      if (c >= goal) n++; else if (w === 0) continue; else break;
    }
    return n;
  }
  function exRange(data, start, len) {
    let count = 0, days = 0, minutes = 0; const byName = {}, minByName = {};
    for (let i = 0; i < len; i++) {
      const d = addDays(start, i);
      if (ymd(d) > ymd(new Date())) break;
      const x = dayExercise(data, d);
      count += x.count; minutes += x.minutes; if (x.count) days++;
      for (const nm of x.names) byName[nm] = (byName[nm] || 0) + 1;
      for (const [nm, m] of Object.entries(x.perName)) minByName[nm] = (minByName[nm] || 0) + m;
    }
    return { count, days, minutes, byName, minByName };
  }

  function isPaused(r, key) {
    if (!r.paused) return false;
    if (r.pausedUntil) return key <= r.pausedUntil; // 이 날까지 멈춤
    return true;
  }

  // ----- 두 기기 동시 수정 합치기 (3-way) -----
  // base: 이 기기가 마지막으로 읽은 데이터, local: 이 기기에서 바꾼 것, remote: 지금 파일에 있는 것
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function mergeList(base = [], local = [], remote = []) {
    const B = new Map(base.map((x) => [x.id, x]));
    const L = new Map(local.map((x) => [x.id, x]));
    const out = new Map(remote.map((x) => [x.id, x]));
    for (const [id, l] of L) {
      const b = B.get(id);
      if (!b) out.set(id, l);                       // 이 기기에서 새로 추가
      else if (!same(b, l)) out.set(id, l);         // 이 기기에서 수정
    }
    for (const [id] of B) if (!L.has(id)) out.delete(id); // 이 기기에서 삭제
    // 순서: remote 순서 + 새로 생긴 것
    const order = remote.map((x) => x.id).concat(local.map((x) => x.id)).filter((id, i, a) => a.indexOf(id) === i);
    return order.filter((id) => out.has(id)).map((id) => out.get(id));
  }
  function mergeSet(base = [], local = [], remote = []) {
    const s = new Set(remote);
    for (const x of local) if (!base.includes(x)) s.add(x);
    for (const x of base) if (!local.includes(x)) s.delete(x);
    return [...s];
  }
  function mergeObj(base = {}, local = {}, remote = {}, deep) {
    const out = { ...remote };
    const keys = new Set([...Object.keys(base), ...Object.keys(local)]);
    for (const k of keys) {
      const b = base[k], l = local[k];
      if (same(b, l)) continue;                     // 이 기기에서 안 바뀜 → remote 그대로
      if (l === undefined) { delete out[k]; continue; }
      out[k] = deep ? deep(b, l, remote[k]) : l;
    }
    return out;
  }
  function merge3(base, local, remote) {
    if (!base) return local;
    const out = { ...remote };
    out.events = mergeList(base.events, local.events, remote.events);
    out.routines = mergeList(base.routines, local.routines, remote.routines);
    out.todos = mergeList(base.todos, local.todos, remote.todos);
    out.done = mergeObj(base.done, local.done, remote.done, (b, l, r) => mergeSet(b || [], l || [], r || []));
    out.study = mergeObj(base.study, local.study, remote.study, (b, l, r) => mergeObj(b || {}, l || {}, r || {}));
    out.settings = mergeObj(base.settings, local.settings, remote.settings);
    out.pomo = mergeObj(base.pomo || {}, local.pomo || {}, remote.pomo || {});
    out.reviews = mergeList(base.reviews, local.reviews, remote.reviews);
    out.notes = mergeObj(base.notes || {}, local.notes || {}, remote.notes || {});
    out.exMin = mergeObj(base.exMin || {}, local.exMin || {}, remote.exMin || {}, (b, l, r) => mergeObj(b || {}, l || {}, r || {}));
    out.exLog = mergeObj(base.exLog || {}, local.exLog || {}, remote.exLog || {}, (b, l, r) => mergeList(b || [], l || [], r || []));
    out.retros = mergeObj(base.retros || {}, local.retros || {}, remote.retros || {});
    out.workOff = local.workOff || remote.workOff || {};
    out.timer = same(base.timer, local.timer) ? remote.timer : local.timer;
    out.meta = remote.meta || local.meta;
    return out;
  }

  return {
    DOW, CATS, ROUTINE_COLORS, EX_TYPES, exColor, dayExercise, exStreak, exWeekStreak, exRange, HOLIDAYS, holiday, pad, ymd, parseYmd, addDays, toMin, fromMin, nowMin, daysBetween, newId,
    fmtDur, fmtHM, alertLabel, dateLabel, emptyData, normalize, occursOn, repeatLabel, itemsForDate, nowAndNext,
    dayStudy, streak, freeSlots, conflicts, upcomingDdays, isPaused, merge3, workBlock, weekStart, logMinutes, weekMinutes, examPlans, reviewsDue,
  };
}


const PAGE_CSS = ":root{--bg:#f4f5f8;--card:#fff;--text:#16181d;--sub:#5b6170;--line:#eef0f3;--btn:#eef0f3;--blue:#2563eb;--green:#059669;--orange:#c2410c;--red:#b91c1c;--chip:#e5e7eb}\n@media (prefers-color-scheme:dark){\n:root{--bg:#0b0d11;--card:#171a21;--text:#eef1f6;--sub:#9aa3b2;--line:#262b35;--btn:#232833;--chip:#2c323d;--blue:#4f86f7;--green:#10b981}\n.warn{background:#3a2a10;color:#fcd9a0}\n.hint{background:#16233f;color:#a9c3ff}\n.pill{background:#3a2a10;color:#fbbf24}\n.cal .today .n{background:#1d2b4d;color:#8fb2ff}\n.chip.on{background:#eef1f6;color:#0b0d11}\n.now{background:#2b5fd9}\n.toast{background:#eef1f6;color:#0b0d11}\n.night{background:#141236}\ninput[type=date],input[type=time],select{color-scheme:dark}\n}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--text);font:16px -apple-system,system-ui,\"Apple SD Gothic Neo\",sans-serif}\nbutton,input,select,textarea{font:inherit;color:inherit}\nbutton{cursor:pointer}\n#app{max-width:720px;margin:0 auto;padding:calc(56px + env(safe-area-inset-top)) 16px calc(100px + env(safe-area-inset-bottom))}\nh1{font-size:28px;font-weight:800;margin:2px 0 0}\nh2{font-size:17px;margin:0}\n.col{display:flex;flex-direction:column;gap:12px}\n.row{display:flex;align-items:center;gap:10px}\n.between{display:flex;justify-content:space-between;align-items:center;gap:10px}\n.sub{color:var(--sub);font-size:13px}\n.card{background:var(--card);border-radius:18px;padding:14px}\n.list{background:var(--card);border-radius:18px;padding:2px 14px}\n.item{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);min-height:48px}\n.item:last-child{border-bottom:none}\n.item.past{opacity:.5}\n.item .t{width:46px;font-size:13px;color:var(--sub);font-variant-numeric:tabular-nums;flex:none}\n.item .bar{width:4px;height:26px;border-radius:2px;flex:none}\n.item .title{flex:1;min-width:0;font-size:15px;overflow:hidden;text-overflow:ellipsis}\n.item.done .title{text-decoration:line-through;color:var(--sub)}\n.tag{font-size:11px;font-weight:700;padding:3px 7px;border-radius:6px;flex:none}\n.mini{font-size:12px;color:var(--sub)}\n.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n.now{background:var(--blue);color:#fff}\n.now .sub{color:rgba(255,255,255,.85)}\n.big{font-size:18px;font-weight:800;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.prog{height:6px;border-radius:3px;background:var(--line);margin-top:10px;overflow:hidden}\n.prog>div{height:100%;border-radius:3px}\n.pill{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;background:#fff4e6;color:#b45309}\n.chips{display:flex;gap:6px;flex-wrap:wrap}\n.chip{border:none;border-radius:999px;padding:8px 13px;font-size:14px;background:var(--btn)}\n.chip.on{background:var(--text);color:var(--bg);font-weight:700}\n.chip.blue.on{background:var(--blue);color:#fff}\n.btn{border:none;border-radius:12px;padding:11px 14px;font-size:15px;font-weight:700;background:var(--btn)}\n.btn.primary{background:var(--blue);color:#fff}\n.btn.green{background:var(--green);color:#fff}\n.btn.danger{color:#dc2626}\n.btn.danger.confirm{background:#dc2626;color:#fff}\n.btn.full{width:100%}\n.icon{width:44px;height:44px;border:none;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:var(--btn)}\n.check{width:30px;height:30px;border-radius:50%;border:2px solid var(--chip);background:transparent;flex:none;display:flex;align-items:center;justify-content:center;padding:0}\n.check.on{background:var(--green);border-color:var(--green);color:#fff}\n.field{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);min-height:48px}\n.field:last-child{border-bottom:none}\n.field>span:first-child{flex:none}\n.field input,.field select{border:none;background:var(--btn);border-radius:10px;padding:8px 10px;font-size:16px;max-width:62%;text-align:right;-webkit-appearance:none}\n.field input[type=text]{text-align:left;flex:1;max-width:none}\n.input{width:100%;border:2px solid var(--chip);background:var(--card);border-radius:12px;padding:11px 12px;font-size:16px}\n.input:focus{border-color:var(--blue);outline:none}\ntextarea.input{min-height:64px;resize:vertical}\n.switch{position:relative;width:50px;height:30px;flex:none}\n.switch input{opacity:0;position:absolute;inset:0;margin:0;z-index:1}\n.switch span{position:absolute;inset:0;border-radius:15px;background:var(--chip);transition:.2s}\n.switch span::after{content:\"\";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:.2s}\n.switch input:checked+span{background:var(--green)}\n.switch input:checked+span::after{left:23px}\n.warn{background:#fff4e6;color:#92400e;border-radius:14px;padding:11px 14px;font-size:14px;line-height:1.5}\n.hint{background:#e8efff;color:#1e40af;border-radius:14px;padding:10px 14px;font-size:13px;line-height:1.5}\n.top{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:44px}\n.link{background:none;border:none;color:var(--blue);font-size:16px;padding:8px 0}\n.link.b{font-weight:800}\n.nav{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding-bottom:env(safe-area-inset-bottom);z-index:5}\n.nav button{border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;color:var(--sub);padding:9px 0 8px}\n.nav button.on{color:var(--blue);font-weight:700}\n.fab{position:fixed;right:18px;bottom:calc(80px + env(safe-area-inset-bottom));width:58px;height:58px;border-radius:50%;border:none;background:var(--blue);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(37,99,235,.35);z-index:6}\n.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center}\n.cal .h{font-size:12px;color:var(--sub);padding-bottom:6px}\n.cal button{border:none;background:none;height:54px;color:inherit;display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 0 0}\n.cal .n{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px}\n.cal .sel .n{background:var(--text);color:var(--bg);font-weight:800}\n.cal .today .n{background:#e8efff;color:var(--blue);font-weight:800}\n.cal .dots{display:flex;gap:2px;height:5px}\n.cal .hol{font-size:9px;line-height:1;color:#e5484d;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:clip;margin-top:-1px}\n.cal .dots i{width:5px;height:5px;border-radius:50%}\n.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;text-align:center}\n.week .b{width:34px;height:34px;margin:0 auto 6px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;background:var(--line)}\n.bars{display:flex;align-items:flex-end;gap:8px;height:150px;border-bottom:1px solid var(--line);margin-top:14px}\n.bars>div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px;font-size:11px;color:var(--sub)}\n.bars i{display:block;width:100%;border-radius:6px 6px 0 0;min-height:2px}\n.timer{position:fixed;inset:0;background:#064e3b;color:#fff;z-index:20;overflow:auto;padding:calc(48px + env(safe-area-inset-top)) 18px 30px}\n.timer .inner{max-width:480px;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:18px}\n.ring{width:260px;height:260px;border-radius:50%;display:flex;align-items:center;justify-content:center}\n.ring>div{width:228px;height:228px;border-radius:50%;background:#064e3b;display:flex;flex-direction:column;align-items:center;justify-content:center}\n.clock{font-size:60px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-1px}\n.tseg{display:flex;gap:6px;background:rgba(255,255,255,.08);border-radius:12px;padding:4px}\n.tseg button{border:none;border-radius:9px;background:transparent;color:#d1fae5;padding:9px 16px;font-size:14px}\n.tseg button.on{background:#fff;color:#064e3b;font-weight:700}\n.tbtn{width:56px;height:56px;border-radius:50%;border:none;background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center}\n.tmain{width:128px;height:64px;border-radius:32px;border:none;background:#34d399;color:#064e3b;font-size:18px;font-weight:800}\n.tstats{width:100%;background:rgba(255,255,255,.07);border-radius:18px;padding:14px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));text-align:center}\n.tstats b{display:block;font-size:20px}\n.tstats span{font-size:12px;color:#a7f3d0}\n.night{background:#1e1b4b;color:#fff;min-height:100vh;margin:calc(-56px - env(safe-area-inset-top)) -16px 0;padding:calc(56px + env(safe-area-inset-top)) 16px 120px}\n.night .sub{color:#c7c9f0}\n.night .glass{background:rgba(255,255,255,.08);border-radius:16px;padding:12px 14px}\n.night .btn{background:rgba(255,255,255,.12);color:#e0e7ff}\n.night .btn.primary{background:#818cf8;color:#1e1b4b}\n.toast{position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);background:var(--text);color:var(--bg);padding:10px 16px;border-radius:12px;font-size:14px;z-index:30;opacity:0;transition:.25s;pointer-events:none;white-space:nowrap}\n.toast.show{opacity:1}\n.empty{color:var(--sub);text-align:center;padding:18px 0;font-size:14px;line-height:1.6}\n.err{color:#dc2626;font-size:14px;min-height:18px}\n\n.savewarn{position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));background:#dc2626;color:#fff;border-radius:14px;padding:12px 14px;font-size:14px;font-weight:700;z-index:40;text-align:center}\n";
const PAGE_JS = "// ===== 하루 화면 (웹뷰 안에서 실행) =====\nconst $app = document.getElementById(\"app\");\nlet data = BOOT.data;\nlet device = BOOT.device;\nconst { DOW, CATS, ROUTINE_COLORS, holiday, ymd, parseYmd, addDays, toMin, fromMin, nowMin, fmtDur, fmtHM, dateLabel, newId } = Core;\n\nwindow.HARU = {\n  data, device, onSaved: null,\n  // 다른 기기 변경을 합친 최신 데이터가 오면 반영\n  receive(next) {\n    data = next; window.HARU.data = data;\n    if (!(!S.screen || S.screen === \"wrapup\" || S.screen === \"search\")) return;\n    // 입력 중이면 다 쓰고 나서(포커스가 빠질 때) 다시 그림\n    const a = document.activeElement;\n    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.addEventListener(\"blur\", () => setTimeout(render, 50), { once: true }); return; }\n    render();\n  },\n};\n\n// ---------- Scriptable과 통신 (차례대로 하나씩) ----------\nconst outbox = [];\nlet sending = false;\nfunction go(a) {\n  if (a === \"save\" && outbox.includes(\"save\")) return;\n  outbox.push(a);\n  if (!sending) flush();\n}\nfunction flush() {\n  if (!outbox.length) { sending = false; return; }\n  sending = true;\n  const a = outbox.shift();\n  if (window.HARU_TEST) window.HARU_TEST.push(a); else location.href = \"haru://\" + encodeURIComponent(a);\n  setTimeout(flush, 150);\n}\n// 저장 확인: 4초 안에 Scriptable이 \"저장됨\"을 알려주지 않으면 경고 (스크립트가 꺼진 화면에서 저장하는 경우 등)\nlet ackTimer = null;\nfunction expectAck() {\n  clearTimeout(ackTimer);\n  ackTimer = setTimeout(() => {\n    let el = document.getElementById(\"saveWarn\");\n    if (!el) { el = document.createElement(\"div\"); el.id = \"saveWarn\"; el.className = \"savewarn\"; document.body.appendChild(el); }\n    el.innerHTML = \"⚠️ 저장이 안 되고 있어요. 하루를 X로 닫고 다시 열어주세요.\";\n  }, 8000);\n}\nwindow.HARU.ack = () => { clearTimeout(ackTimer); const el = document.getElementById(\"saveWarn\"); if (el) el.remove(); };\nfunction save(msg) { clearTimeout(saveSoonT); window.HARU.data = data; go(\"save\"); expectAck(); if (msg) toast(msg); }\n// 휠을 돌리는 동안 여러 번 바뀌는 값은 멈춘 뒤 한 번만 저장\nlet saveSoonT = null;\nfunction saveSoon(msg) { clearTimeout(saveSoonT); saveSoonT = setTimeout(() => save(msg), 900); }\nfunction saveTimer() { window.HARU.data = data; go(\"timer\"); expectAck(); }\nfunction saveDevice() { window.HARU.device = device; go(\"device\"); }\n\nlet toastT;\nfunction toast(msg) {\n  let el = document.getElementById(\"toast\");\n  if (!el) { el = document.createElement(\"div\"); el.id = \"toast\"; el.className = \"toast\"; document.body.appendChild(el); }\n  el.textContent = msg; el.classList.add(\"show\");\n  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove(\"show\"), 1600);\n}\n\n// ---------- 상태 ----------\nconst TABS = [\"today\", \"calendar\", \"study\", \"settings\"];\nconst S = {\n  tab: TABS.includes(BOOT.open) ? BOOT.open : BOOT.open === \"exercise\" || BOOT.open === \"report\" ? \"study\" : \"today\",\n  rview: BOOT.open === \"report\" ? \"record\" : \"today\", // 루틴 탭 안: 오늘 / 기록\n  screen: BOOT.open === \"wrapup\" ? \"wrapup\" : BOOT.open === \"timer\" ? \"timer\" : null,\n  sel: ymd(new Date()),\n  calMode: \"month\",\n  calMonth: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),\n  reportMode: \"week\",\n  edit: null, routine: null, search: \"\", timerMode: \"focus\", timerPick: null,\n  confirmDel: false, todoText: \"\", todoDue: \"\",\n  memo: null, planWeek: 1, move: null, exPick: \"러닝\", exMinPick: 30, rseg: BOOT.open === \"exercise\" ? \"exercise\" : \"study\",\n};\n\n// ---------- 도우미 ----------\nconst esc = (s) => String(s ?? \"\").replace(/[&<>\"']/g, (c) => ({ \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\", \"'\": \"&#39;\" }[c]));\nconst today = () => new Date();\nconst todayKey = () => ymd(new Date());\nconst I = {\n  plus: '<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\"><path d=\"M12 5v14M5 12h14\"/></svg>',\n  check: '<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m5 12 5 5 9-10\"/></svg>',\n  play: '<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M7 5v14l12-7z\"/></svg>',\n  pause: '<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M6 5h4v14H6zM14 5h4v14h-4z\"/></svg>',\n  reset: '<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><path d=\"M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4\"/></svg>',\n  search: '<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/></svg>',\n  flame: '<svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M12 3c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z\"/></svg>',\n  nav: {\n    today: '<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5\"/>',\n    calendar: '<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>',\n    study: '<path d=\"M3 6c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0zM21 6c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z\"/>',\n    settings: '<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2\"/>',\n  },\n};\nconst NAV_LABEL = { today: \"오늘\", calendar: \"일정\", study: \"루틴\", settings: \"설정\" };\n\nfunction dayLog(key) { return data.study[key] || (data.study[key] = {}); }\nfunction doneList(key) { return data.done[key] || (data.done[key] = []); }\nfunction isDone(key, id) { return (data.done[key] || []).includes(id); }\nfunction nameOf(id) {\n  const r = data.routines.find((x) => x.id === id); if (r) return r.subject;\n  const e = data.events.find((x) => x.id === id); if (e) return e.title;\n  return id === \"free\" ? \"자유 공부\" : \"기타\";\n}\nfunction colorOf(id, i) {\n  const r = data.routines.find((x) => x.id === id); if (r) return r.color;\n  return ROUTINE_COLORS[i % ROUTINE_COLORS.length];\n}\nfunction daysLabel(days) {\n  const s = days.slice().sort().join();\n  if (days.length === 7) return \"매일\";\n  if (s === \"1,2,3,4,5\") return \"평일\";\n  if (s === \"0,6\") return \"주말\";\n  return days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((i) => DOW[i]).join(\"·\");\n}\n// 시간 칸 글자: 하루 종일 일정은 \"종일\", 시간 안 정한 운동은 \"언제든\"\nfunction tLabel(it) { return it.allDay ? (it.kind === \"exercise\" ? \"언제든\" : \"종일\") : it.start; }\n// 일요일·공휴일 빨강, 토요일 파랑\nfunction dayColor(d) { const k = ymd(d); return d.getDay() === 0 || holiday(k) ? \"#e5484d\" : d.getDay() === 6 ? \"#3b82f6\" : \"\"; }\nfunction untilText(min) { if (min < 60) return `${min}분 후`; const h = Math.floor(min / 60), m = min % 60; return m ? `${h}시간 ${m}분 후` : `${h}시간 후`; }\n\n// 공부 완료 토글 (기록이 없으면 계획한 시간만큼 기록)\nfunction toggleStudyDone(key, id, dur) {\n  const list = doneList(key);\n  const log = dayLog(key);\n  const i = list.indexOf(id);\n  if (i >= 0) {\n    list.splice(i, 1);\n    if (log[\"auto:\" + id]) { log[id] = Math.max(0, (log[id] || 0) - log[\"auto:\" + id]); delete log[\"auto:\" + id]; if (!log[id]) delete log[id]; }\n  } else {\n    list.push(id);\n    const sk = list.indexOf(\"skip:\" + id); if (sk >= 0) list.splice(sk, 1);\n    const have = log[id] || 0;\n    if (dur && have < dur) { log[\"auto:\" + id] = dur - have; log[id] = dur; }\n  }\n  if (!Object.keys(log).length) delete data.study[key]; // 운동 체크 등으로 빈 기록이 생기지 않게\n}\nfunction studyMinutes(key) {\n  const log = data.study[key] || {};\n  return Object.entries(log).filter(([k]) => !k.startsWith(\"auto:\")).reduce((a, [, v]) => a + v, 0);\n}\n\n// ---------- 공통 조각 ----------\nfunction itemRow(it, opt = {}) {\n  const n = nowMin();\n  const past = opt.isToday && !it.allDay && Math.max(it.endMin, it.startMin + 1) <= n;\n  const right = it.kind === \"study\" || it.kind === \"exercise\" || it.cat === \"study\"\n    ? `<button class=\"check ${it.done ? \"on\" : \"\"}\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${opt.key}\" data-dur=\"${it.dur || 0}\" aria-label=\"완료\">${it.done ? I.check : \"\"}</button>`\n    : `<span class=\"tag\" style=\"color:${it.c};background:${it.bg}\">${esc(it.tag)}</span>`;\n  const meta = [it.rep, it.place, it.kind === \"study\" || (it.kind === \"exercise\" && !it.allDay) ? fmtDur(it.dur) : \"\"].filter(Boolean).join(\" · \");\n  return `<div class=\"item ${past ? \"past\" : \"\"} ${it.done ? \"done\" : \"\"}\" data-a=\"openItem\" data-id=\"${it.id}\" data-kind=\"${it.kind}\" data-key=\"${opt.key}\">\n    <div class=\"t\">${it.allDay ? (it.kind === \"exercise\" ? \"언제든\" : \"종일\") : esc(it.start)}</div>\n    <div class=\"bar\" style=\"background:${it.c}\"></div>\n    <div class=\"title\">${esc(it.title)}${meta ? `<div class=\"mini\">${esc(meta)}</div>` : \"\"}</div>\n    ${right}\n  </div>`;\n}\n\nfunction navBar() {\n  return `<nav class=\"nav\">${TABS.map((t) => `<button class=\"${S.tab === t ? \"on\" : \"\"}\" data-a=\"tab\" data-tab=\"${t}\"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\">${I.nav[t]}</svg>${NAV_LABEL[t]}</button>`).join(\"\")}</nav>`;\n}\n\n// ---------- 오늘 ----------\nfunction viewToday() {\n  const d = today(), key = ymd(d);\n  const items = Core.itemsForDate(data, d);\n  const { current, next } = Core.nowAndNext(items, d);\n  const st = Core.dayStudy(data, d);\n  const mins = studyMinutes(key);\n  const goal = data.settings.goalMin || 120;\n  const pct = Math.min(100, Math.round((mins / goal) * 100));\n  const streak = Core.streak(data, d);\n  const dd = Core.upcomingDdays(data, d)[0];\n  const n = nowMin();\n  const todos = data.todos.filter((t) => !t.done && t.due && t.due <= key);\n  const wrapSoon = n >= toMin(data.settings.wrapupTime) - 60;\n  const curPct = current ? Math.min(100, Math.round(((n - current.startMin) / Math.max(1, current.endMin - current.startMin)) * 100)) : 0;\n\n  return `<div class=\"col\">\n  <div class=\"between\" style=\"align-items:flex-end\">\n    <div><div class=\"sub\" style=\"font-size:14px;${dayColor(d) ? `color:${dayColor(d)}` : \"\"}\">${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일${holiday(key) ? ` · ${esc(holiday(key))}` : \"\"}</div><h1>오늘</h1></div>\n    ${streak ? `<span class=\"pill\">${I.flame} 공부 ${streak}일 연속</span>` : \"\"}\n  </div>\n  <div class=\"grid2\">\n    <div class=\"card ${current ? \"now\" : \"\"}\" ${current ? `data-a=\"openItem\" data-id=\"${current.id}\" data-kind=\"${current.kind}\" data-key=\"${key}\"` : \"\"}>\n      <div class=\"sub\" style=\"font-size:12px\">지금</div>\n      ${current ? `<div class=\"big\">${esc(current.title)}</div><div class=\"sub\" style=\"font-size:12px;margin-top:4px\">${current.start} – ${current.end} · ${Math.max(0, current.endMin - n)}분 남음</div>\n      <div class=\"prog\" style=\"background:rgba(255,255,255,.3)\"><div style=\"width:${curPct}%;background:#fff\"></div></div>` : `<div class=\"big\" style=\"font-size:15px;color:var(--sub);font-weight:600\">진행 중인 일 없음</div>`}\n    </div>\n    <div class=\"card\" ${next ? `data-a=\"openItem\" data-id=\"${next.id}\" data-kind=\"${next.kind}\" data-key=\"${key}\"` : \"\"}>\n      <div class=\"sub\" style=\"font-size:12px\">다음</div>\n      ${next ? `<div class=\"big\">${esc(next.title)}</div><div class=\"sub\" style=\"font-size:12px;margin-top:4px\">${next.start} · ${untilText(next.startMin - n)}</div>` : `<div class=\"big\" style=\"font-size:15px;color:var(--sub);font-weight:600\">남은 일정 없음</div>`}\n    </div>\n  </div>\n  <div class=\"card row\" data-a=\"tab\" data-tab=\"study\">\n    <div style=\"width:54px;height:54px;border-radius:50%;flex:none;background:conic-gradient(var(--green) 0 ${pct}%, var(--line) ${pct}% 100%);display:flex;align-items:center;justify-content:center\"><div style=\"width:40px;height:40px;border-radius:50%;background:var(--card);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800\">${pct}%</div></div>\n    <div style=\"flex:1;min-width:0\"><div style=\"font-size:15px;font-weight:700\">오늘 공부 ${fmtHM(mins)} / ${fmtHM(goal)}</div><div class=\"sub\" style=\"margin-top:3px\">완료 ${st.doneCount} · 남음 ${st.total - st.doneCount - st.skipCount} · 일정 ${items.filter((i) => i.kind === \"event\").length}개</div></div>\n    ${dd ? `<div style=\"background:#dc26261f;color:#dc2626;border-radius:10px;padding:6px 9px;font-size:12px;font-weight:800;text-align:center;max-width:84px\">${esc(dd.title)}<br>${dd.n === 0 ? \"D-day\" : \"D-\" + dd.n}</div>` : \"\"}\n  </div>\n  ${exTodayCard(d)}\n  ${examCards(d)}\n  ${reviewBlock(key)}\n  ${wrapSoon ? `<button class=\"btn full\" style=\"background:#1e1b4b;color:#fff\" data-a=\"screen\" data-s=\"wrapup\">${d.getDay() === 0 ? \"하루 마무리 · 주간 회고 →\" : \"하루 마무리하기 →\"}</button>` : \"\"}\n  ${todos.length ? `<h2>오늘까지 할 일</h2><div class=\"list\">${todos.map(todoRow).join(\"\")}</div>` : \"\"}\n  <div class=\"between\"><h2>타임라인</h2><button class=\"link\" data-a=\"tab\" data-tab=\"calendar\">달력 보기</button></div>\n  <div class=\"list\">${items.length ? items.map((it) => itemRow(it, { isToday: true, key })).join(\"\") : `<div class=\"empty\">오늘 등록된 일정이 없어요.<br>＋ 버튼으로 일정을, 공부 탭에서 루틴을 추가해 보세요.</div>`}</div>\n</div>`;\n}\n\n\n// 오늘 운동 카드\nfunction exTodayCard(d) {\n  const x = Core.dayExercise(data, d);\n  if (!x.items.length && !x.count && !data.routines.some((r) => r.type === \"exercise\")) return \"\";\n  const wk = Core.exRange(data, Core.weekStart(d), 7), goal = data.settings.exWeeklyGoal || 3;\n  const status = x.count ? `✓ ${x.names.join(\", \")} · ${fmtDur(x.minutes)}` : x.left.length ? x.left.map((it) => `${it.title}${it.allDay ? \"\" : \" \" + it.start}`).join(\", \") + \" 예정\" : \"오늘은 쉬는 날\";\n  return `<div class=\"card row\" data-a=\"openEx\">\n    <div style=\"width:44px;height:44px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;font-size:22px;background:${x.count ? \"#8b5cf6\" : \"#8b5cf61f\"}\">${x.count ? \"💪\" : \"🏃\"}</div>\n    <div style=\"flex:1;min-width:0\"><div style=\"font-size:15px;font-weight:700\">오늘 운동 ${x.count ? \"완료\" : x.left.length ? \"아직\" : \"\"}</div><div class=\"sub\" style=\"margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">${esc(status)}</div></div>\n    <div class=\"mini\" style=\"text-align:right;flex:none\">이번 주<br><b style=\"color:#8b5cf6;font-size:14px\">${wk.count}/${goal}회</b></div>\n  </div>`;\n}\n\n// 시험 모드 카드\nfunction examCards(d) {\n  const plans = Core.examPlans(data, d);\n  if (!plans.length) return \"\";\n  return plans.map((p) => {\n    const pct = Math.min(100, Math.round((p.studied / p.goal) * 100));\n    const todayPct = Math.min(100, Math.round((p.todayDone / Math.max(1, p.perDay)) * 100));\n    return `<div class=\"card\" style=\"border:2px solid #dc262633\" data-a=\"openEvent\" data-id=\"${p.id}\" data-key=\"\">\n      <div class=\"between\"><b>${esc(p.title)} ${p.n === 0 ? \"D-day\" : \"D-\" + p.n}</b><span class=\"tag\" style=\"color:#dc2626;background:#dc26261f\">시험 모드</span></div>\n      <div class=\"sub\" style=\"margin-top:4px\">${p.left ? `남은 공부 ${fmtDur(p.left)} · 하루 <b style=\"color:var(--text)\">${fmtDur(p.perDay)}</b> 필요` : \"목표 공부량을 다 채웠어요! 🎉\"}</div>\n      <div class=\"prog\"><div style=\"width:${pct}%;background:#dc2626\"></div></div>\n      <div class=\"mini\" style=\"margin-top:6px\">전체 ${fmtHM(p.studied)} / ${fmtHM(p.goal)} · 오늘 ${fmtHM(p.todayDone)} / ${fmtHM(p.perDay)} (${todayPct}%)</div>\n    </div>`;\n  }).join(\"\");\n}\n// 오늘 복습\nfunction reviewBlock(key) {\n  const due = Core.reviewsDue(data, key);\n  if (!due.length) return \"\";\n  return `<div class=\"between\"><h2>오늘 복습</h2><span class=\"sub\">${due.length}개</span></div>\n  <div class=\"list\">${due.map((r) => `<div class=\"item\">\n    <button class=\"check\" data-a=\"reviewDone\" data-id=\"${r.id}\" data-due=\"${r.due}\" aria-label=\"복습 완료\"></button>\n    <div class=\"title\">${esc(r.title)}<div class=\"mini\">${r.base.slice(5).replace(\"-\", \"/\")}에 공부 · ${r.step}일차 복습${r.overdue ? \" · 밀림\" : \"\"}</div></div>\n  </div>`).join(\"\")}</div>`;\n}\n\n\n// 비워둘 수 있는 날짜 칸: 비어 있으면 \"추가\" 버튼, 있으면 날짜 + ✕ 지우기\nfunction optDate(label, value, field, def, wrapStyle = \"\") {\n  return `<div class=\"field\" style=\"${wrapStyle}\"><span>${label}</span>${value\n    ? `<span class=\"row\" style=\"gap:6px\"><input type=\"date\" value=\"${value}\" data-in=\"${field}\" style=\"max-width:none\"><button class=\"icon\" style=\"width:34px;height:34px;font-size:15px\" data-a=\"optClear\" data-f=\"${field}\" aria-label=\"${label} 지우기\">✕</button></span>`\n    : `<button class=\"link\" data-a=\"optSet\" data-f=\"${field}\" data-v=\"${def}\">＋ 날짜 정하기</button>`}</div>`;\n}\nfunction setField(f, v) {\n  if (f === \"ev.endDate\") S.edit.ev.endDate = v;\n  else if (f === \"ev.until\") S.edit.ev.repeat.until = v;\n  else if (f === \"r.pausedUntil\") S.routine.pausedUntil = v;\n  else if (f === \"todoDue\") S.todoDue = v;\n}\n\nfunction todoRow(t) {\n  const over = t.due && t.due < todayKey() && !t.done;\n  return `<div class=\"item ${t.done ? \"done\" : \"\"}\">\n    <button class=\"check ${t.done ? \"on\" : \"\"}\" data-a=\"toggleTodo\" data-id=\"${t.id}\" aria-label=\"완료\">${t.done ? I.check : \"\"}</button>\n    <div class=\"title\">${esc(t.title)}</div>\n    ${t.due ? `<span class=\"mini\" style=\"${over ? \"color:#dc2626;font-weight:700\" : \"\"}\">${over ? \"지남 \" : \"마감 \"}${t.due.slice(5).replace(\"-\", \"/\")}</span>` : \"\"}\n    <button class=\"link\" style=\"color:var(--sub);font-size:13px\" data-a=\"delTodo\" data-id=\"${t.id}\" aria-label=\"삭제\">삭제</button>\n  </div>`;\n}\n\n// ---------- 일정 (달력) ----------\nfunction viewCalendar() {\n  const sel = parseYmd(S.sel);\n  const items = Core.itemsForDate(data, sel);\n  const todosSel = data.todos.filter((t) => t.due === S.sel);\n  const open = data.todos.filter((t) => !t.done).sort((a, b) => (a.due || \"9999\").localeCompare(b.due || \"9999\"));\n  const doneT = data.todos.filter((t) => t.done).slice(-3);\n  return `<div class=\"col\">\n  <div class=\"between\">\n    <h1>${S.calMode === \"month\" ? `${S.calMonth.getFullYear()}년 ${S.calMonth.getMonth() + 1}월` : \"이번 주\"}</h1>\n    <div class=\"row\" style=\"gap:6px\">\n      <button class=\"icon\" style=\"border-radius:12px;background:var(--card)\" data-a=\"screen\" data-s=\"search\" aria-label=\"검색\">${I.search}</button>\n      <button class=\"icon\" style=\"border-radius:12px;background:var(--card)\" data-a=\"calMove\" data-d=\"-1\" aria-label=\"이전\">‹</button>\n      <button class=\"icon\" style=\"border-radius:12px;background:var(--card)\" data-a=\"calMove\" data-d=\"1\" aria-label=\"다음\">›</button>\n    </div>\n  </div>\n  <div class=\"chips\">\n    <button class=\"chip\" data-a=\"openPlan\" data-w=\"1\" style=\"background:var(--blue);color:#fff;font-weight:700\">주간 계획</button>\n    <button class=\"chip ${S.calMode === \"week\" ? \"on\" : \"\"}\" data-a=\"calMode\" data-m=\"week\">주</button>\n    <button class=\"chip ${S.calMode === \"month\" ? \"on\" : \"\"}\" data-a=\"calMode\" data-m=\"month\">월</button>\n    <button class=\"chip\" data-a=\"calToday\">오늘로</button>\n  </div>\n  ${S.calMode === \"month\" ? monthGrid() : weekList()}\n  ${nextHolidayLine()}\n  <div class=\"between\"><h2 style=\"color:${dayColor(sel) || \"inherit\"}\">${dateLabel(sel)}${holiday(S.sel) ? ` · ${esc(holiday(S.sel))}` : \"\"}</h2><button class=\"link\" data-a=\"newEvent\" data-date=\"${S.sel}\">＋ 일정</button></div>\n  <div class=\"list\">${items.length || todosSel.length ? items.map((it) => itemRow(it, { isToday: S.sel === todayKey(), key: S.sel })).join(\"\") + todosSel.map(todoRow).join(\"\") : `<div class=\"empty\">이 날은 일정이 없어요.</div>`}</div>\n  <div class=\"between\"><h2>할 일</h2><span class=\"sub\">시간 없는 일 · 마감일</span></div>\n  <div class=\"card col\" style=\"gap:8px\">\n    <input class=\"input\" id=\"todoText\" placeholder=\"예: 건강검진 예약하기\" value=\"${esc(S.todoText)}\" data-in=\"todoText\">\n    <div class=\"row\"><div style=\"flex:1\">${optDate(\"마감일\", S.todoDue, \"todoDue\", todayKey(), \"border:none;padding:0;min-height:40px\")}</div><button class=\"btn primary\" data-a=\"addTodo\">추가</button></div>\n  </div>\n  ${open.length || doneT.length ? `<div class=\"list\">${open.map(todoRow).join(\"\")}${doneT.map(todoRow).join(\"\")}</div>` : \"\"}\n</div>`;\n}\n\nfunction nextHolidayLine() {\n  const k = todayKey();\n  const next = Object.keys(Core.HOLIDAYS).filter((x) => x > k).sort()[0];\n  if (!next) return \"\";\n  const n = Core.daysBetween(today(), parseYmd(next));\n  return `<div class=\"mini\" style=\"text-align:center\">다음 공휴일 · <b style=\"color:#e5484d\">${esc(Core.HOLIDAYS[next])}</b> ${dateLabel(parseYmd(next))} · ${n}일 뒤</div>`;\n}\nfunction dotsFor(d) {\n  const cs = [];\n  for (const it of Core.itemsForDate(data, d)) { const c = it.kind === \"study\" ? \"#059669\" : it.c; if (!cs.includes(c)) cs.push(c); }\n  if (data.todos.some((t) => !t.done && t.due === ymd(d)) && !cs.includes(\"#b91c1c\")) cs.push(\"#b91c1c\");\n  return cs.slice(0, 3);\n}\n\nfunction monthGrid() {\n  const m = S.calMonth;\n  const first = new Date(m.getFullYear(), m.getMonth(), 1);\n  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();\n  const cells = [];\n  for (let i = 0; i < first.getDay(); i++) cells.push(`<div></div>`);\n  for (let d = 1; d <= days; d++) {\n    const dt = new Date(m.getFullYear(), m.getMonth(), d);\n    const key = ymd(dt);\n    const dow = dt.getDay();\n    const color = dayColor(dt) || \"inherit\";\n    const hol = holiday(key);\n    cells.push(`<button class=\"${key === S.sel ? \"sel\" : key === todayKey() ? \"today\" : \"\"}\" data-a=\"pickDay\" data-key=\"${key}\" aria-label=\"${d}일${hol ? \" \" + hol : \"\"}\"><span class=\"n\" style=\"${key === S.sel || key === todayKey() ? \"\" : `color:${color}`}\">${d}</span>${hol ? `<span class=\"hol\">${esc(hol.replace(\" 연휴\", \"\").replace(\"대체공휴일\", \"대체\"))}</span>` : \"\"}<span class=\"dots\">${dotsFor(dt).map((c) => `<i style=\"background:${c}\"></i>`).join(\"\")}</span></button>`);\n  }\n  return `<div class=\"card\" style=\"padding:10px 8px\"><div class=\"cal\">${DOW.map((x, i) => `<div class=\"h\" style=\"${i === 0 ? \"color:#e5484d\" : i === 6 ? \"color:#3b82f6\" : \"\"}\">${x}</div>`).join(\"\")}${cells.join(\"\")}</div></div>`;\n}\n\nfunction weekList() {\n  const sel = parseYmd(S.sel);\n  const mon = addDays(sel, -((sel.getDay() + 6) % 7));\n  let html = \"\";\n  for (let i = 0; i < 7; i++) {\n    const d = addDays(mon, i), key = ymd(d);\n    const items = Core.itemsForDate(data, d);\n    html += `<div class=\"card\" style=\"padding:10px 14px;${key === S.sel ? \"outline:2px solid var(--blue)\" : \"\"}\" data-a=\"pickDay\" data-key=\"${key}\">\n      <div class=\"between\"><b style=\"color:${dayColor(d) || (key === todayKey() ? \"var(--blue)\" : \"inherit\")}\">${DOW[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}${key === todayKey() ? \" · 오늘\" : \"\"}${holiday(key) ? \" · \" + esc(holiday(key)) : \"\"}</b><span class=\"sub\">${items.length}개</span></div>\n      ${items.slice(0, 4).map((it) => `<div class=\"row\" style=\"gap:8px;margin-top:6px;font-size:14px\"><span style=\"width:4px;height:16px;border-radius:2px;background:${it.c}\"></span><span class=\"sub\" style=\"width:40px\">${tLabel(it)}</span><span style=\"overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">${esc(it.title)}</span></div>`).join(\"\")}\n      ${items.length > 4 ? `<div class=\"mini\" style=\"margin-top:4px\">외 ${items.length - 4}개</div>` : \"\"}\n    </div>`;\n  }\n  return `<div class=\"col\" style=\"gap:8px\">${html}</div>`;\n}\n\n// ---------- 공부 ----------\nfunction viewStudy() {\n  const d = today(), key = ymd(d);\n  const mon = addDays(d, -((d.getDay() + 6) % 7));\n  const week = [];\n  for (let i = 0; i < 7; i++) {\n    const dt = addDays(mon, i), k = ymd(dt);\n    const s = Core.dayStudy(data, dt);\n    const need = s.total - s.skipCount;\n    let mark = \"\", bg = \"var(--line)\", fg = \"var(--sub)\";\n    if (s.total === 0) mark = \"–\";\n    else if (s.doneCount >= need && need > 0) { mark = \"✓\"; bg = \"var(--green)\"; fg = \"#fff\"; }\n    else if (s.doneCount > 0) { mark = \"½\"; bg = \"#a7e3cb\"; fg = \"#065f46\"; }\n    week.push(`<div><div class=\"b\" style=\"background:${bg};color:${fg};${k === key ? \"outline:2px solid var(--green)\" : \"\"}\">${mark}</div><div class=\"mini\" style=\"${dayColor(dt) ? `color:${dayColor(dt)}` : \"\"}\">${DOW[dt.getDay()]}</div></div>`);\n  }\n  const st = Core.dayStudy(data, d);\n  const n = nowMin();\n  const missed = st.items.filter((it) => !it.done && !it.skipped && it.endMin <= n);\n  let suggest = \"\";\n  if (missed.length) {\n    const it = missed[0];\n    const tmr = addDays(d, 1);\n    const slot = Core.freeSlots(data, tmr, it.dur)[0];\n    if (slot) suggest = `<div class=\"warn\"><b>빈 시간 제안</b> · 오늘 「${esc(it.title)}」를 못 했어요. 내일 ${fromMin(slot[0])}–${fromMin(slot[0] + it.dur)}이 비어 있어요.\n      <div class=\"row\" style=\"margin-top:8px\"><button class=\"btn\" style=\"background:#f59e0b;color:#fff;padding:8px 12px;font-size:14px\" data-a=\"moveStudy\" data-id=\"${it.id}\" data-start=\"${slot[0]}\">내일로 넣기</button><button class=\"btn\" style=\"background:#fdecc8;color:#92400e;padding:8px 12px;font-size:14px\" data-a=\"skipStudy\" data-id=\"${it.id}\">건너뛰기</button></div></div>`;\n  }\n  const streak = Core.streak(data, d);\n  const rows = st.items.map((it) => {\n    const pct = Math.min(100, Math.round((it.studied / Math.max(1, it.dur)) * 100));\n    const status = it.done ? \"완료\" : it.skipped ? \"건너뜀\" : it.studied ? `${it.studied}분째` : it.endMin <= n ? \"놓침\" : \"\";\n    return `<div class=\"card row\" style=\"padding:12px 14px\">\n      <div style=\"width:44px;height:44px;border-radius:14px;background:${it.c}22;color:${it.c};display:flex;align-items:center;justify-content:center;font-weight:800;flex:none\">${esc(it.title.slice(0, 1))}</div>\n      <div style=\"flex:1;min-width:0\" data-a=\"editRoutine\" data-id=\"${it.id}\">\n        <div style=\"font-size:16px;font-weight:700;${it.done ? \"text-decoration:line-through;color:var(--sub)\" : \"\"}\">${esc(it.title)}</div>\n        <div class=\"mini\">${daysLabel(it.src.days)} ${it.start} · ${fmtDur(it.dur)}${status ? \" · \" + status : \"\"}${it.src.weeklyGoalMin ? ` · 이번 주 ${fmtHM(Core.weekMinutes(data, it.id, d))}/${fmtHM(it.src.weeklyGoalMin)}` : \"\"}</div>\n        ${(data.notes[key] || []).filter((n) => n.sid === it.id).map((n) => `<div class=\"mini\" style=\"margin-top:4px\">📝 ${esc(n.text)}</div>`).join(\"\")}\n        <div class=\"prog\" style=\"height:5px;margin-top:7px\"><div style=\"width:${it.done ? 100 : pct}%;background:${it.c}\"></div></div>\n      </div>\n      ${it.done ? `<button class=\"link\" style=\"font-size:13px\" data-a=\"memo\" data-id=\"${it.id}\">메모</button><button class=\"check on\" style=\"width:44px;height:44px\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${key}\" data-dur=\"${it.dur}\" aria-label=\"완료 취소\">${I.check}</button>`\n        : `<button class=\"icon\" style=\"background:#e3f6ee;color:#059669\" data-a=\"startTimer\" data-id=\"${it.id}\" aria-label=\"타이머\">${I.play}</button>\n           <button class=\"check\" style=\"width:44px;height:44px\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${key}\" data-dur=\"${it.dur}\" aria-label=\"완료\"></button>`}\n    </div>`;\n  }).join(\"\");\n  const studyRs = data.routines.filter((r) => r.type !== \"exercise\");\n  const paused = studyRs.filter((r) => Core.isPaused(r, key));\n  const others = studyRs.filter((r) => !(r.days || []).includes(d.getDay()) && !Core.isPaused(r, key));\n  return `<div class=\"col\">\n  ${routineHeader(\"공부\", `<button class=\"btn green\" data-a=\"newRoutine\">＋ 공부 루틴</button>`)}\n  <div class=\"card\">\n    <div class=\"between\"><b>이번 주 달성</b><span class=\"sub\">${streak ? `${streak}일 연속` : \"오늘부터 시작!\"}</span></div>\n    <div class=\"week\" style=\"margin-top:12px\">${week.join(\"\")}</div>\n  </div>\n  ${suggest}\n  ${reviewBlock(key)}\n  <div class=\"between\"><h2>오늘 루틴</h2><span class=\"sub\">${st.doneCount} / ${st.total} 완료 · ${fmtHM(studyMinutes(key))}</span></div>\n  ${rows || `<div class=\"card empty\">오늘은 공부 루틴이 없어요.<br>＋ 루틴으로 과목·요일·시간을 등록하면 매일 자동으로 나와요.</div>`}\n  <button class=\"btn full\" style=\"background:#064e3b;color:#fff\" data-a=\"startTimer\" data-id=\"\">자유 공부 타이머</button>\n  ${paused.length ? `<h2>멈춘 루틴</h2><div class=\"list\">${paused.map((r) => `<div class=\"item\" data-a=\"editRoutine\" data-id=\"${r.id}\"><div class=\"bar\" style=\"background:${r.color};opacity:.4\"></div><div class=\"title\" style=\"color:var(--sub)\">${esc(r.subject)}<div class=\"mini\">${r.pausedUntil ? `${r.pausedUntil.slice(5).replace(\"-\", \"/\")}까지 멈춤` : \"멈춤\"} · ${daysLabel(r.days)} ${r.start}</div></div><button class=\"link\" data-a=\"resumeRoutine\" data-id=\"${r.id}\">다시 시작</button></div>`).join(\"\")}</div>` : \"\"}\n  ${others.length ? `<h2>다른 날 루틴</h2><div class=\"list\">${others.map((r) => `<div class=\"item\" data-a=\"editRoutine\" data-id=\"${r.id}\"><div class=\"bar\" style=\"background:${r.color}\"></div><div class=\"title\">${esc(r.subject)}<div class=\"mini\">${daysLabel(r.days)} ${r.start} · ${fmtDur(r.dur)}</div></div><span class=\"mini\">수정</span></div>`).join(\"\")}</div>` : \"\"}\n</div>`;\n}\n\nfunction routineSeg() {\n  return `<div class=\"chips\"><button class=\"chip ${S.rseg === \"study\" ? \"on\" : \"\"}\" data-a=\"rseg\" data-v=\"study\" style=\"flex:1\">📚 공부</button><button class=\"chip ${S.rseg === \"exercise\" ? \"on\" : \"\"}\" data-a=\"rseg\" data-v=\"exercise\" style=\"flex:1\">💪 운동</button></div>`;\n}\n\n// ---------- 운동 ----------\nfunction viewExercise() {\n  const d = today(), key = ymd(d);\n  const ws = Core.weekStart(d);\n  const goal = data.settings.exWeeklyGoal || 3;\n  const wk = Core.exRange(data, ws, 7);\n  const streak = Core.exWeekStreak(data, d);\n  const week = [];\n  for (let i = 0; i < 7; i++) {\n    const dt = addDays(ws, i), k = ymd(dt), x = Core.dayExercise(data, dt);\n    const on = x.count > 0;\n    week.push(`<div><div class=\"b\" style=\"background:${on ? \"#8b5cf6\" : \"var(--line)\"};color:${on ? \"#fff\" : \"var(--sub)\"};${k === key ? \"outline:2px solid #8b5cf6\" : \"\"}\">${on ? (x.count > 1 ? x.count : \"✓\") : k > key ? \"\" : \"–\"}</div><div class=\"mini\" style=\"${dayColor(dt) ? `color:${dayColor(dt)}` : \"\"}\">${DOW[dt.getDay()]}</div></div>`);\n  }\n  const today_ = Core.dayExercise(data, d);\n  const exRs = data.routines.filter((r) => r.type === \"exercise\");\n  const rows = today_.items.map((it) => `<div class=\"card row\" style=\"padding:12px 14px\">\n      <div style=\"width:44px;height:44px;border-radius:14px;background:${it.c}22;color:${it.c};display:flex;align-items:center;justify-content:center;font-weight:800;flex:none\">${esc(it.title.slice(0, 1))}</div>\n      <div style=\"flex:1;min-width:0\" data-a=\"editRoutine\" data-id=\"${it.id}\">\n        <div style=\"font-size:16px;font-weight:700;${it.done ? \"text-decoration:line-through;color:var(--sub)\" : \"\"}\">${esc(it.title)}</div>\n        <div class=\"mini\">${daysLabel(it.src.days)} ${it.allDay ? \"언제든\" : it.start} · 목표 ${fmtDur(it.dur)}${it.done ? \" · 완료\" : it.skipped ? \" · 건너뜀\" : \"\"}</div>\n      </div>\n      ${it.done ? `<select class=\"input\" aria-label=\"운동한 시간\" data-in=\"exMin\" data-id=\"${it.id}\" style=\"width:auto;padding:8px 8px;font-size:15px\">${minOptions(it.exMin)}</select>` : \"\"}\n      <button class=\"check ${it.done ? \"on\" : \"\"}\" style=\"width:44px;height:44px\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${key}\" data-dur=\"0\" aria-label=\"${it.done ? \"완료 취소\" : \"운동 완료\"}\">${it.done ? I.check : \"\"}</button>\n    </div>`).join(\"\");\n  const logs = today_.logs.map((l) => `<div class=\"item\"><div class=\"bar\" style=\"background:${Core.exColor(l.name)}\"></div><div class=\"title\">${esc(l.name)} · ${fmtDur(l.min || 0)}${l.memo ? `<div class=\"mini\">${esc(l.memo)}</div>` : \"\"}</div><span class=\"tag\" style=\"color:#8b5cf6;background:#8b5cf61f\">기록</span><button class=\"link\" style=\"color:var(--sub);font-size:13px\" data-a=\"delExLog\" data-id=\"${l.id}\">삭제</button></div>`).join(\"\");\n  return `<div class=\"col\">\n  ${routineHeader(\"운동\", `<button class=\"btn\" style=\"background:#8b5cf6;color:#fff\" data-a=\"newExRoutine\">＋ 운동 루틴</button>`)}\n  <div class=\"card\">\n    <div class=\"between\"><b>이번 주 ${wk.count}회 / 목표 ${goal}회 · ${fmtHM(wk.minutes)}</b><span class=\"sub\">${streak ? `목표 ${streak}주 연속 달성` : wk.count >= goal ? \"이번 주 목표 달성! 🎉\" : `${goal - wk.count}회 남음`}</span></div>\n    <div class=\"prog\" style=\"height:8px\"><div style=\"width:${Math.min(100, Math.round((wk.count / goal) * 100))}%;background:#8b5cf6\"></div></div>\n    <div class=\"week\" style=\"margin-top:12px\">${week.join(\"\")}</div>\n  </div>\n  <div class=\"between\"><h2>오늘 운동</h2><span class=\"sub\">${today_.count ? `${today_.count}개 · ${fmtDur(today_.minutes)}` : \"아직 안 했어요\"}</span></div>\n  ${rows}\n  <div class=\"card col\" style=\"gap:10px\">\n    <div class=\"sub\">방금 한 운동 체크하기</div>\n    <div class=\"chips\">${Core.EX_TYPES.map((t) => `<button class=\"chip\" style=\"${S.exPick === t.name ? `background:${t.c};color:#fff;font-weight:700` : `background:${t.c}1f;color:${t.c}`}\" data-a=\"exPick\" data-name=\"${t.name}\">${t.name}</button>`).join(\"\")}</div>\n    <div class=\"sub\">운동한 시간</div>\n    <div class=\"chips\">${[10, 20, 30, 45, 60, 90].map((m) => `<button class=\"chip blue ${S.exMinPick === m ? \"on\" : \"\"}\" data-a=\"exMinPick\" data-m=\"${m}\">${fmtDur(m)}</button>`).join(\"\")}</div>\n    <label class=\"field\" style=\"padding:0;border:none;min-height:40px\"><span class=\"sub\">직접 고르기</span><select class=\"input\" data-in=\"exMinPick\" style=\"width:auto;padding:8px 10px\">${minOptions(S.exMinPick)}</select></label>\n    <input class=\"input\" id=\"exMemo\" placeholder=\"메모 (선택) 예: 5km, 팔굽혀펴기 3세트\" style=\"padding:9px 12px\">\n    <button class=\"btn full\" style=\"background:#8b5cf6;color:#fff;font-size:16px\" data-a=\"addExLog\">✓ ${esc(S.exPick)} ${fmtDur(S.exMinPick)} 했어요</button>\n  </div>\n  ${logs ? `<div class=\"list\">${logs}</div>` : \"\"}\n  ${exRs.length ? `<h2>운동 루틴</h2><div class=\"list\">${exRs.map((r) => `<div class=\"item\" data-a=\"editRoutine\" data-id=\"${r.id}\"><div class=\"bar\" style=\"background:${r.color}\"></div><div class=\"title\">${esc(r.subject)}<div class=\"mini\">${daysLabel(r.days)} ${r.start || \"언제든\"} · ${fmtDur(r.dur)}${Core.isPaused(r, key) ? \" · 멈춤\" : \"\"}</div></div><span class=\"mini\">수정</span></div>`).join(\"\")}</div>` : `<div class=\"card empty\">＋ 운동 루틴으로 러닝·탁구·맨몸운동을 요일별로 등록하면<br>그날 화면에 나오고 알림도 와요.</div>`}\n  <div class=\"list\"><label class=\"field\"><span>주간 목표</span><select data-in=\"set.exWeeklyGoal\">${[1, 2, 3, 4, 5, 6, 7, 10, 14].map((n) => `<option value=\"${n}\" ${n === goal ? \"selected\" : \"\"}>주 ${n}회</option>`).join(\"\")}</select></label></div>\n</div>`;\n}\n// 운동 시간 고르기 (스크롤 휠): 5분 ~ 3시간\nfunction minOptions(cur) {\n  const list = [];\n  for (let m = 5; m <= 180; m += 5) list.push(m);\n  if (cur && !list.includes(cur)) list.push(cur), list.sort((a, b) => a - b);\n  return list.map((m) => `<option value=\"${m}\" ${m === cur ? \"selected\" : \"\"}>${fmtDur(m)}</option>`).join(\"\");\n}\nfunction exHeatmap(d) {\n  const weeks = 16, start = addDays(Core.weekStart(d), -7 * (weeks - 1));\n  const lv = (n) => (n <= 0 ? \"var(--line)\" : n === 1 ? \"#c4b5fd\" : n === 2 ? \"#8b5cf6\" : \"#6d28d9\");\n  let cols = \"\", total = 0;\n  for (let w = 0; w < weeks; w++) {\n    let cells = \"\";\n    for (let i = 0; i < 7; i++) {\n      const dt = addDays(start, w * 7 + i), k = ymd(dt), n = k > todayKey() ? -1 : Core.dayExercise(data, dt).count;\n      if (n > 0) total++;\n      cells += `<i style=\"display:block;width:100%;aspect-ratio:1;border-radius:3px;background:${n < 0 ? \"transparent\" : lv(n)}\"></i>`;\n    }\n    cols += `<div style=\"display:grid;gap:3px\">${cells}</div>`;\n  }\n  return `<div class=\"card\"><div class=\"between\"><b>운동 잔디</b><span class=\"sub\">최근 16주 · ${total}일</span></div><div style=\"display:grid;grid-template-columns:repeat(${weeks},minmax(0,1fr));gap:3px;margin-top:12px\">${cols}</div></div>`;\n}\n\n// ---------- 공부 루틴 편집 ----------\nfunction viewRoutine() {\n  const r = S.routine;\n  const durs = [10, 15, 20, 25, 30, 40, 45, 50, 60, 90, 120, 180];\n  const alerts = [[-1, \"알림 없음\"], ...[0, 1, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120].map((m) => [m, Core.alertLabel(m)])];\n  if (r.alertMin != null && !alerts.some(([v]) => v === r.alertMin)) alerts.push([r.alertMin, Core.alertLabel(r.alertMin)]);\n  const ex = r.type === \"exercise\";\n  return `<div class=\"col\">\n  <div class=\"top\"><button class=\"link\" data-a=\"closeScreen\">취소</button><h2>${r.id ? (ex ? \"운동 루틴 수정\" : \"루틴 수정\") : ex ? \"새 운동 루틴\" : \"새 공부 루틴\"}</h2><button class=\"link b\" data-a=\"saveRoutine\">저장</button></div>\n  <input class=\"input\" id=\"rSubject\" placeholder=\"${ex ? \"운동 (예: 러닝)\" : \"과목 (예: 영어 단어)\"}\" value=\"${esc(r.subject)}\" data-in=\"r.subject\">\n  ${ex ? `<div class=\"chips\">${Core.EX_TYPES.map((t) => `<button class=\"chip\" style=\"${r.subject === t.name ? `background:${t.c};color:#fff;font-weight:700` : `background:${t.c}1f;color:${t.c}`}\" data-a=\"rExName\" data-name=\"${t.name}\">${t.name}</button>`).join(\"\")}</div>` : \"\"}\n  <div class=\"card col\" style=\"gap:10px\">\n    <div class=\"sub\">요일</div>\n    <div class=\"chips\">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class=\"chip blue ${r.days.includes(i) ? \"on\" : \"\"}\" data-a=\"rDay\" data-d=\"${i}\" style=\"flex:1;min-width:40px\">${DOW[i]}</button>`).join(\"\")}</div>\n    <div class=\"chips\"><button class=\"chip\" data-a=\"rDays\" data-set=\"1,2,3,4,5\">평일</button><button class=\"chip\" data-a=\"rDays\" data-set=\"0,6\">주말</button><button class=\"chip\" data-a=\"rDays\" data-set=\"0,1,2,3,4,5,6\">매일</button></div>\n  </div>\n  <div class=\"list\">\n    ${ex ? `<div class=\"field\"><span>시간 정하기<div class=\"mini\">끄면 '언제든' (알림 없음)</div></span><label class=\"switch\"><input type=\"checkbox\" ${r.start ? \"checked\" : \"\"} data-in=\"r.timed\"><span></span></label></div>` : \"\"}\n    ${!ex || r.start ? `<label class=\"field\"><span>시작</span><input type=\"time\" value=\"${r.start}\" data-in=\"r.start\"></label>` : \"\"}\n    <label class=\"field\"><span>${ex ? \"운동 시간\" : \"공부 시간\"}</span><select data-in=\"r.dur\">${durs.map((m) => `<option value=\"${m}\" ${m === r.dur ? \"selected\" : \"\"}>${fmtDur(m)}</option>`).join(\"\")}</select></label>\n    <label class=\"field\"><span>알림</span><select data-in=\"r.alertMin\">${alerts.map(([v, t]) => `<option value=\"${v}\" ${v === r.alertMin ? \"selected\" : \"\"}>${t}</option>`).join(\"\")}</select></label>\n    ${ex ? \"\" : `<label class=\"field\"><span>주간 목표</span><select data-in=\"r.weeklyGoalMin\">${[0, 60, 120, 180, 240, 300, 420, 600, 840].map((m) => `<option value=\"${m}\" ${m === (r.weeklyGoalMin || 0) ? \"selected\" : \"\"}>${m ? \"주 \" + fmtDur(m) : \"없음\"}</option>`).join(\"\")}</select></label>`}\n  </div>\n  <div class=\"card\"><div class=\"sub\" style=\"margin-bottom:10px\">색</div><div class=\"chips\">${(ex ? Core.EX_TYPES.map((t) => t.c).concat([\"#ec4899\", \"#10b981\"]) : ROUTINE_COLORS).map((c) => `<button data-a=\"rColor\" data-c=\"${c}\" aria-label=\"색\" style=\"width:40px;height:40px;border-radius:50%;border:${r.color === c ? \"3px solid var(--text)\" : \"none\"};background:${c}\"></button>`).join(\"\")}</div></div>\n  <div class=\"list\">\n    <div class=\"field\"><span>잠깐 멈추기<div class=\"mini\">시험 기간·휴가 때 지우지 않고 멈춰요</div></span><label class=\"switch\"><input type=\"checkbox\" ${r.paused ? \"checked\" : \"\"} data-in=\"r.paused\"><span></span></label></div>\n    ${r.paused ? optDate(\"이 날까지 (없으면 계속)\", r.pausedUntil || \"\", \"r.pausedUntil\", ymd(addDays(today(), 7))) : \"\"}\n  </div>\n  <div class=\"err\" id=\"err\"></div>\n  ${r.id ? `<button class=\"btn full danger ${S.confirmDel ? \"confirm\" : \"\"}\" data-a=\"delRoutine\">${S.confirmDel ? \"한 번 더 누르면 삭제돼요\" : \"루틴 삭제\"}</button>` : \"\"}\n</div>`;\n}\n\n// ---------- 일정 추가·수정 ----------\nconst ALERT_CHOICES = [0, 5, 10, 30, 60, 1440];\nconst ALERT_CHOICES_ALLDAY = [0, 1440, 2880, 10080];\nfunction viewEditor() {\n  const { ev, occDate } = S.edit;\n  const r = ev.repeat;\n  const isRepeat = r.type !== \"none\";\n  return `<div class=\"col\">\n  <div class=\"top\"><button class=\"link\" data-a=\"closeScreen\">취소</button><h2>${ev.id ? \"일정 수정\" : \"새 일정\"}</h2><button class=\"link b\" data-a=\"saveEvent\">저장</button></div>\n  ${ev.id ? \"\" : `<div class=\"col\" style=\"gap:6px\"><div class=\"sub\">빠른 추가</div><div class=\"row\"><input class=\"input\" id=\"quick\" placeholder=\"예: 내일 3시 치과 30분 전 알림\" data-in=\"quick\" style=\"flex:1\"><button class=\"btn primary\" data-a=\"quickFill\">채우기</button></div><div class=\"mini\" id=\"quickOut\"></div></div>`}\n  ${ev.id && isRepeat && occDate || S.edit.scope === \"once\" ? `<div class=\"card col\" style=\"gap:8px\"><div class=\"sub\">반복 일정 수정 범위</div><div class=\"chips\"><button class=\"chip ${S.edit.scope === \"once\" ? \"on\" : \"\"}\" data-a=\"evScope\" data-v=\"once\">${(occDate || \"\").slice(5).replace(\"-\", \"/\")} 이번만</button><button class=\"chip ${S.edit.scope !== \"once\" ? \"on\" : \"\"}\" data-a=\"evScope\" data-v=\"all\">반복 전체</button></div>${S.edit.scope === \"once\" ? `<div class=\"mini\">이날만 바뀌고 다른 날은 그대로예요. 날짜·시간을 바꿔 옮길 수도 있어요.</div>` : \"\"}</div>` : \"\"}\n  <div class=\"chips\">${Object.entries(CATS).map(([k, c]) => `<button class=\"chip\" data-a=\"evCat\" data-cat=\"${k}\" style=\"${ev.cat === k ? `background:${c.c};color:#fff;font-weight:700` : `background:${c.bg};color:${c.c}`}\">${c.name}</button>`).join(\"\")}</div>\n  <div class=\"list\">\n    <label class=\"field\"><span>제목</span><input type=\"text\" id=\"evTitle\" value=\"${esc(ev.title)}\" placeholder=\"예: 병원 예약\" data-in=\"ev.title\"></label>\n    <div class=\"field\"><span>하루 종일</span><label class=\"switch\"><input type=\"checkbox\" ${ev.allDay ? \"checked\" : \"\"} data-in=\"ev.allDay\"><span></span></label></div>\n    <label class=\"field\"><span>${isRepeat ? \"시작일\" : \"날짜\"}</span><input type=\"date\" value=\"${ev.date}\" data-in=\"ev.date\"></label>\n    ${ev.allDay && !isRepeat ? optDate(\"끝나는 날 (여러 날)\", ev.endDate || \"\", \"ev.endDate\", ymd(addDays(parseYmd(ev.date), 1))) : \"\"}\n    ${ev.allDay ? \"\" : `<label class=\"field\"><span>시작</span><input type=\"time\" value=\"${ev.start}\" data-in=\"ev.start\"></label><label class=\"field\"><span>종료 (선택)</span><input type=\"time\" value=\"${ev.end || \"\"}\" data-in=\"ev.end\"></label>`}\n    <label class=\"field\"><span>장소</span><input type=\"text\" value=\"${esc(ev.place)}\" placeholder=\"선택\" data-in=\"ev.place\"></label>\n    ${ev.allDay ? \"\" : `<label class=\"field\"><span>이동 시간 (출발 알림)</span><select data-in=\"ev.travelMin\">${[0, 10, 15, 20, 30, 45, 60, 90, 120].map((m) => `<option value=\"${m}\" ${m === (ev.travelMin || 0) ? \"selected\" : \"\"}>${m ? fmtDur(m) + \" 전 출발\" : \"없음\"}</option>`).join(\"\")}</select></label>`}\n  </div>\n  ${ev.cat === \"exam\" ? `<div class=\"card col\" style=\"gap:10px;border:2px solid #dc262633\">\n    <b>시험 모드</b>\n    <div class=\"mini\">목표 공부량을 정하면 남은 날짜로 나눠 하루에 필요한 공부 시간을 알려줘요.</div>\n    <label class=\"field\" style=\"padding:0;border:none\"><span>시험까지 목표 공부량</span><select data-in=\"ev.examGoalMin\">${[0, 300, 600, 900, 1200, 1800, 2400, 3000, 3600, 4800, 6000].map((m) => `<option value=\"${m}\" ${m === (ev.examGoalMin || 0) ? \"selected\" : \"\"}>${m ? fmtDur(m) : \"안 씀\"}</option>`).join(\"\")}</select></label>\n    ${data.routines.length ? `<div class=\"sub\">어떤 공부를 셀까요? (안 고르면 모든 공부)</div><div class=\"chips\">${data.routines.map((r) => `<button class=\"chip blue ${(ev.examRoutines || []).includes(r.id) ? \"on\" : \"\"}\" data-a=\"evExamR\" data-id=\"${r.id}\">${esc(r.subject)}</button>`).join(\"\")}</div>` : \"\"}\n  </div>` : \"\"}\n  <div id=\"conflict\">${conflictHtml()}</div>\n  <div class=\"card col\" style=\"gap:10px\">\n    <div class=\"sub\">반복</div>\n    <div class=\"chips\">${[[\"none\", \"안 함\"], [\"daily\", \"매일\"], [\"weekly\", \"요일\"], [\"biweekly\", \"격주\"], [\"monthly\", \"매월\"]].map(([v, t]) => `<button class=\"chip ${r.type === v ? \"on\" : \"\"}\" data-a=\"evRepeat\" data-v=\"${v}\">${t}</button>`).join(\"\")}</div>\n    ${r.type === \"weekly\" || r.type === \"biweekly\" ? `<div class=\"chips\">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class=\"chip blue ${r.days.includes(i) ? \"on\" : \"\"}\" data-a=\"evDay\" data-d=\"${i}\" style=\"flex:1;min-width:40px\">${DOW[i]}</button>`).join(\"\")}</div>` : \"\"}\n    ${isRepeat ? optDate(\"반복 끝나는 날\", r.until || \"\", \"ev.until\", ymd(addDays(parseYmd(ev.date), 30)), \"padding:0;border:none\") : \"\"}\n    <div class=\"sub\">알림 (여러 개 고를 수 있어요)</div>\n    ${alertPicker(ev)}\n    <div class=\"field\" style=\"padding:4px 0 0;border:none\"><span>홈에 D-day로 표시</span><label class=\"switch\"><input type=\"checkbox\" ${ev.dday ? \"checked\" : \"\"} data-in=\"ev.dday\"><span></span></label></div>\n  </div>\n  <textarea class=\"input\" placeholder=\"메모 (선택)\" data-in=\"ev.memo\">${esc(ev.memo)}</textarea>\n  <div class=\"err\" id=\"err\"></div>\n  ${ev.id && S.edit.scope !== \"once\" ? `<button class=\"btn full\" data-a=\"dupEvent\">복사해서 새 일정 만들기</button>` : \"\"}\n  ${ev.id && isRepeat && occDate ? `<button class=\"btn full\" data-a=\"skipOnce\">${occDate.slice(5).replace(\"-\", \"/\")} 이날만 건너뛰기</button>` : \"\"}\n  ${ev.id ? `<button class=\"btn full danger ${S.confirmDel ? \"confirm\" : \"\"}\" data-a=\"delEvent\">${S.confirmDel ? \"한 번 더 누르면 삭제돼요\" : isRepeat ? \"반복 일정 전체 삭제\" : \"일정 삭제\"}</button>` : \"\"}\n</div>`;\n}\n\n\n// 알림 고르기: 자주 쓰는 시간 + 직접 입력\nfunction alertPicker(ev) {\n  const presets = ev.allDay ? ALERT_CHOICES_ALLDAY : ALERT_CHOICES;\n  const custom = ev.alerts.filter((m) => !presets.includes(m));\n  const units = ev.allDay ? [[\"day\", \"일 전\"], [\"hour\", \"시간 전\"]] : [[\"min\", \"분 전\"], [\"hour\", \"시간 전\"], [\"day\", \"일 전\"]];\n  return `<div class=\"chips\">${presets.map((m) => `<button class=\"chip blue ${ev.alerts.includes(m) ? \"on\" : \"\"}\" data-a=\"evAlert\" data-m=\"${m}\">${Core.alertLabel(m, ev.allDay)}</button>`).join(\"\")}\n    ${custom.map((m) => `<button class=\"chip blue on\" data-a=\"evAlert\" data-m=\"${m}\" aria-label=\"${Core.alertLabel(m, ev.allDay)} 알림 빼기\">${Core.alertLabel(m, ev.allDay)} ✕</button>`).join(\"\")}</div>\n  <div class=\"row\" style=\"gap:6px\">\n    <input class=\"input\" type=\"number\" inputmode=\"numeric\" min=\"1\" max=\"999\" id=\"alertNum\" placeholder=\"직접\" style=\"width:76px;padding:9px 10px\">\n    <select class=\"input\" id=\"alertUnit\" style=\"width:auto;padding:9px 10px\">${units.map(([v, t]) => `<option value=\"${v}\">${t}</option>`).join(\"\")}</select>\n    <button class=\"btn\" data-a=\"addAlert\" style=\"padding:10px 12px\">알림 추가</button>\n  </div>\n  ${ev.allDay ? `<label class=\"field\" style=\"padding:0;border:none\"><span>알림 받을 시각</span><input type=\"time\" value=\"${ev.alertTime || \"09:00\"}\" data-in=\"ev.alertTime\"></label><div class=\"mini\">하루 종일 일정은 이 시각에 알려줘요 (예: 1일 전 → 전날 <span id=\"alertHint\">${ev.alertTime || \"09:00\"}</span>)</div>` : \"\"}`;\n}\n\nfunction conflictHtml() {\n  const ev = S.edit && S.edit.ev;\n  if (!ev || ev.allDay || !ev.date || !ev.start) return \"\";\n  const list = Core.conflicts(data, ev, parseYmd(ev.date));\n  if (!list.length) return \"\";\n  const c = list[0];\n  return `<div class=\"warn\"><b>시간이 겹쳐요</b> · ${c.start} 「${esc(c.title)}」${list.length > 1 ? ` 외 ${list.length - 1}개` : \"\"}와 겹쳐요.</div>`;\n}\n\n// 빠른 추가: \"내일 3시 치과 30분 전 알림\"\nfunction parseQuick(text, base = new Date()) {\n  let s = \" \" + text + \" \";\n  const r = {};\n  const take = (m) => { s = s.replace(m[0], \" \"); };\n  let m = s.match(/(\\d+)\\s*(분|시간|일)\\s*전\\s*(에\\s*)?(알림|알려줘)?/);\n  if (m) { r.alerts = [+m[1] * (m[2] === \"시간\" ? 60 : m[2] === \"일\" ? 1440 : 1)]; take(m); }\n  let date = null;\n  if ((m = s.match(/오늘/))) { date = base; take(m); }\n  else if ((m = s.match(/내일/))) { date = addDays(base, 1); take(m); }\n  else if ((m = s.match(/모레/))) { date = addDays(base, 2); take(m); }\n  if (!date && (m = s.match(/(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일/))) {\n    date = new Date(base.getFullYear(), +m[1] - 1, +m[2]); if (ymd(date) < ymd(base)) date.setFullYear(date.getFullYear() + 1); take(m);\n  }\n  if (!date && (m = s.match(/(\\d{1,2})\\s*\\/\\s*(\\d{1,2})/))) {\n    date = new Date(base.getFullYear(), +m[1] - 1, +m[2]); if (ymd(date) < ymd(base)) date.setFullYear(date.getFullYear() + 1); take(m);\n  }\n  if (!date && (m = s.match(/(다음\\s*주\\s*)?([월화수목금토일])요일/))) {\n    const target = DOW.indexOf(m[2]);\n    if (m[1]) { const mon = addDays(base, 7 - ((base.getDay() + 6) % 7)); date = addDays(mon, (target + 6) % 7); }\n    else date = addDays(base, (target - base.getDay() + 7) % 7);\n    take(m);\n  }\n  if (!date && (m = s.match(/\\s(\\d{1,2})\\s*일(?!\\s*전)/))) {\n    date = new Date(base.getFullYear(), base.getMonth(), +m[1]); if (ymd(date) < ymd(base)) date.setMonth(date.getMonth() + 1); take(m);\n  }\n  let hh = null, mm = 0;\n  if ((m = s.match(/(\\d{1,2}):(\\d{2})/))) { hh = +m[1]; mm = +m[2]; take(m); }\n  else if ((m = s.match(/(오전|오후|아침|저녁|밤|낮)?\\s*(\\d{1,2})\\s*시\\s*(반|(\\d{1,2})\\s*분)?/))) {\n    hh = +m[2]; mm = m[3] === \"반\" ? 30 : m[4] ? +m[4] : 0;\n    if ([\"오후\", \"저녁\", \"밤\"].includes(m[1]) && hh < 12) hh += 12;\n    if (m[1] === \"낮\" && hh < 6) hh += 12;\n    if (!m[1] && hh >= 1 && hh <= 7) hh += 12;\n    take(m);\n  }\n  if (date) r.date = ymd(date);\n  if (hh != null && hh < 24) { r.start = `${String(hh).padStart(2, \"0\")}:${String(mm).padStart(2, \"0\")}`; r.end = fromMin(Math.min(toMin(r.start) + 60, 23 * 60 + 59)); }\n  const title = s.replace(/\\s+(에|에서)\\s+/g, \" \").replace(/\\s+/g, \" \").trim();\n  if (title) r.title = title;\n  return r;\n}\n\n\n// ---------- 공부 메모 ----------\nfunction viewMemo() {\n  const m = S.memo;\n  return `<div class=\"col\">\n  <div class=\"top\"><button class=\"link\" data-a=\"closeMemo\">건너뛰기</button><h2>공부 메모</h2><button class=\"link b\" data-a=\"saveMemo\">저장</button></div>\n  <div class=\"card\"><b>${esc(m.title)}</b>${m.mins ? `<div class=\"sub\">${fmtDur(m.mins)} 기록했어요</div>` : \"\"}</div>\n  <textarea class=\"input\" id=\"memoText\" placeholder=\"오늘 한 범위 (예: 토익 RC Part 5, 30문제 · 오답 7개)\" style=\"min-height:110px\">${esc(m.text || \"\")}</textarea>\n  <div class=\"list\"><div class=\"field\"><span>복습 알림 만들기<div class=\"mini\">1일 · 3일 · 7일 뒤에 다시 보라고 알려줘요</div></span><label class=\"switch\"><input type=\"checkbox\" id=\"memoReview\" ${m.review !== false ? \"checked\" : \"\"}><span></span></label></div></div>\n</div>`;\n}\n\n// ---------- 주간 계획 ----------\nfunction viewPlan() {\n  const ws = addDays(Core.weekStart(today()), 7 * S.planWeek);\n  let html = \"\";\n  for (let i = 0; i < 7; i++) {\n    const d = addDays(ws, i), key = ymd(d);\n    const items = Core.itemsForDate(data, d);\n    const mins = items.filter((it) => it.kind === \"study\" || it.cat === \"study\").reduce((a, it) => a + (it.dur || (it.endMin - it.startMin) || 0), 0);\n    html += `<div class=\"card\" style=\"padding:10px 14px\">\n      <div class=\"between\"><b style=\"color:${dayColor(d) || (key === todayKey() ? \"var(--blue)\" : \"inherit\")}\">${DOW[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}${holiday(key) ? \" · \" + esc(holiday(key)) : \"\"}</b><span class=\"sub\">${items.length}개${mins ? ` · 공부 ${fmtHM(mins)}` : \"\"}${Core.workBlock(data, d) ? \" · 근무\" : \"\"}</span></div>\n      ${items.map((it) => {\n        const mv = S.move && S.move.id === it.id && S.move.from === key;\n        return `<div class=\"row\" style=\"gap:8px;margin-top:6px;font-size:14px;${mv ? \"background:var(--btn);border-radius:10px;padding:4px\" : \"\"}\" data-a=\"pickMove\" data-id=\"${it.id}\" data-kind=\"${it.kind}\" data-key=\"${key}\">\n        <span style=\"width:4px;height:18px;border-radius:2px;background:${it.c};flex:none\"></span><span class=\"sub\" style=\"width:40px;flex:none\">${tLabel(it)}</span><span style=\"flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">${esc(it.title)}</span><span class=\"mini\">옮기기</span></div>`;\n      }).join(\"\") || `<div class=\"mini\" style=\"margin-top:6px\">비어 있어요</div>`}\n    </div>`;\n  }\n  let panel = \"\";\n  if (S.move) {\n    const it = Core.itemsForDate(data, parseYmd(S.move.from)).find((x) => x.id === S.move.id);\n    if (it) panel = `<div class=\"card col\" style=\"gap:10px;position:sticky;bottom:calc(16px + env(safe-area-inset-bottom));box-shadow:0 8px 30px rgba(0,0,0,.18);border:2px solid var(--blue)\">\n      <div class=\"between\"><b>「${esc(it.title)}」 옮기기</b><button class=\"link\" data-a=\"cancelMove\">취소</button></div>\n      <div style=\"display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px\">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDays(ws, i), k = ymd(d); return `<button class=\"chip blue ${S.move.to === k ? \"on\" : \"\"}\" data-a=\"moveTo\" data-key=\"${k}\" style=\"padding:7px 0;border-radius:12px\">${DOW[d.getDay()]}<br>${d.getDate()}</button>`; }).join(\"\")}</div>\n      ${it.allDay ? \"\" : `<label class=\"field\" style=\"padding:0;border:none\"><span>시작 시각</span><input type=\"time\" id=\"moveTime\" value=\"${S.move.time || it.start}\"></label>`}\n      <div class=\"mini\">${it.kind === \"study\" ? \"공부 루틴은 이날만 옮겨지고 매주 반복은 그대로예요.\" : it.src.repeat && it.src.repeat.type !== \"none\" ? \"반복 일정은 이날만 옮겨져요.\" : \"\"}</div>\n      <button class=\"btn primary full\" data-a=\"applyMove\">옮기기</button>\n    </div>`;\n  }\n  const label = S.planWeek === 0 ? \"이번 주\" : S.planWeek === 1 ? \"다음 주\" : `${S.planWeek}주 뒤`;\n  return `<div class=\"col\">\n  <div class=\"top\"><button class=\"link\" data-a=\"closeScreen\">‹ 닫기</button><h2>주간 계획 · ${label}</h2><span style=\"width:50px\"></span></div>\n  <div class=\"chips\"><button class=\"chip ${S.planWeek === 0 ? \"on\" : \"\"}\" data-a=\"planWeek\" data-w=\"0\">이번 주</button><button class=\"chip ${S.planWeek === 1 ? \"on\" : \"\"}\" data-a=\"planWeek\" data-w=\"1\">다음 주</button></div>\n  <div class=\"hint\">항목을 누르고 요일·시간을 골라 옮겨요.</div>\n  ${html}\n  ${panel}\n</div>`;\n}\nfunction applyMove() {\n  const mv = S.move; if (!mv || !mv.to) { toast(\"옮길 날을 골라요\"); return; }\n  const tEl = document.getElementById(\"moveTime\");\n  const it = Core.itemsForDate(data, parseYmd(mv.from)).find((x) => x.id === mv.id); if (!it) return;\n  const newStart = tEl && tEl.value ? tEl.value : it.start;\n  const len = it.allDay ? 0 : Math.max(0, it.endMin - it.startMin);\n  const newEnd = it.allDay ? \"\" : (it.end ? fromMin(Math.min(toMin(newStart) + len, 23 * 60 + 59)) : \"\");\n  if (it.kind === \"study\") {\n    const list = doneList(mv.from); if (!list.includes(\"skip:\" + it.id)) list.push(\"skip:\" + it.id);\n    data.events.push({ id: newId(), title: it.title, cat: \"study\", date: mv.to, endDate: \"\", allDay: false, start: newStart, end: fromMin(toMin(newStart) + it.dur), place: \"\", memo: \"옮긴 공부\", repeat: { type: \"none\", days: [], until: \"\" }, alerts: [it.src.alertMin >= 0 ? it.src.alertMin : 5], skip: [], dday: false, travelMin: 0, parent: it.id });\n  } else {\n    const e = data.events.find((x) => x.id === it.id); if (!e) return;\n    if (e.repeat && e.repeat.type !== \"none\") {\n      e.skip = e.skip || []; if (!e.skip.includes(mv.from)) e.skip.push(mv.from);\n      data.events.push({ ...JSON.parse(JSON.stringify(e)), id: newId(), parent: e.id, date: mv.to, start: it.allDay ? e.start : newStart, end: it.allDay ? e.end : newEnd, repeat: { type: \"none\", days: [], until: \"\" }, skip: [] });\n    } else {\n      const shift = Core.daysBetween(parseYmd(mv.from), parseYmd(mv.to));\n      e.date = ymd(addDays(parseYmd(e.date), shift));\n      if (e.endDate) e.endDate = ymd(addDays(parseYmd(e.endDate), shift));\n      if (!it.allDay) { e.start = newStart; e.end = newEnd; }\n    }\n  }\n  S.move = null; save(\"옮겼어요\"); render();\n}\n\n// ---------- 하루 마무리 ----------\nfunction viewWrapup() {\n  const d = today(), key = ymd(d);\n  const st = Core.dayStudy(data, d);\n  const items = Core.itemsForDate(data, d);\n  const mins = studyMinutes(key);\n  const streak = Core.streak(data, d);\n  const left = st.items.filter((it) => !it.done && !it.skipped);\n  const exLeft = Core.dayExercise(data, d).left;\n  const todos = data.todos.filter((t) => !t.done && t.due && t.due <= key);\n  const tmr = Core.itemsForDate(data, addDays(d, 1));\n  const doneAll = items.filter((i) => i.done).length;\n  return `<div class=\"night\"><div class=\"col\" style=\"gap:14px\">\n  <div class=\"top\"><span class=\"sub\">${fromMin(nowMin())} · 하루 마무리</span><button class=\"link\" style=\"color:#c7c9f0\" data-a=\"closeScreen\">닫기</button></div>\n  <h1 style=\"font-size:26px;line-height:1.3;color:#fff\">오늘 수고했어요.<br>${st.total ? `공부 ${st.total}개 중 ${st.doneCount}개 끝냈어요.` : \"오늘은 공부 루틴이 없었어요.\"}</h1>\n  <div class=\"grid3\">\n    <div class=\"glass\" style=\"text-align:center\"><b style=\"font-size:20px\">${fmtHM(mins)}</b><div class=\"sub\" style=\"font-size:12px\">공부 시간</div></div>\n    <div class=\"glass\" style=\"text-align:center\"><b style=\"font-size:20px\">${doneAll} / ${items.length}</b><div class=\"sub\" style=\"font-size:12px\">완료</div></div>\n    <div class=\"glass\" style=\"text-align:center\"><b style=\"font-size:20px;color:#fbbf24\">${streak}일</b><div class=\"sub\" style=\"font-size:12px\">연속</div></div>\n  </div>\n  <h2 style=\"color:#fff\">못 끝낸 일</h2>\n  ${left.length || todos.length || exLeft.length ? exLeft.map((it) => `<div class=\"glass col\" style=\"gap:10px\"><div><b>💪 ${esc(it.title)}</b><div class=\"sub\" style=\"font-size:12px\">운동 · ${it.allDay ? \"언제든\" : it.start + \" 예정\"}</div></div>\n    <div class=\"row\" style=\"gap:8px\"><button class=\"btn primary\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${key}\" data-dur=\"0\">했어요</button><button class=\"btn\" data-a=\"skipStudy\" data-id=\"${it.id}\">오늘은 쉬기</button></div></div>`).join(\"\") + left.map((it) => `<div class=\"glass col\" style=\"gap:10px\"><div><b>${esc(it.title)}</b><div class=\"sub\" style=\"font-size:12px\">공부 · ${fmtDur(it.dur)} · ${it.start} 예정</div></div>\n    <div class=\"row\" style=\"gap:8px\"><button class=\"btn primary\" data-a=\"moveStudy\" data-id=\"${it.id}\">내일로 넘기기</button><button class=\"btn\" data-a=\"skipStudy\" data-id=\"${it.id}\">건너뛰기</button><button class=\"btn\" data-a=\"toggleDone\" data-id=\"${it.id}\" data-key=\"${key}\" data-dur=\"${it.dur}\">했어요</button></div></div>`).join(\"\")\n    + todos.map((t) => `<div class=\"glass col\" style=\"gap:10px\"><div><b>${esc(t.title)}</b><div class=\"sub\" style=\"font-size:12px\">할 일 · 마감 ${t.due.slice(5).replace(\"-\", \"/\")}</div></div>\n    <div class=\"row\" style=\"gap:8px\"><button class=\"btn primary\" data-a=\"todoTomorrow\" data-id=\"${t.id}\">내일로 넘기기</button><button class=\"btn\" data-a=\"toggleTodo\" data-id=\"${t.id}\">했어요</button></div></div>`).join(\"\")\n    : `<div class=\"glass\">다 끝냈어요! 🎉</div>`}\n  ${wrapRetro(d)}\n  <h2 style=\"color:#fff\">내일 미리보기</h2>\n  <div class=\"list\" style=\"color:var(--text)\">${tmr.length ? tmr.map((it) => `<div class=\"item\"><div class=\"t\">${tLabel(it)}</div><div class=\"bar\" style=\"background:${it.c}\"></div><div class=\"title\">${esc(it.title)}</div>${it.kind === \"event\" && it.src.alerts.length ? `<span class=\"mini\">알림 ${it.src.alerts.length}개</span>` : \"\"}</div>`).join(\"\") : `<div class=\"empty\">내일은 일정이 없어요.</div>`}</div>\n  <button class=\"btn full primary\" style=\"padding:15px;font-size:16px\" data-a=\"closeScreen\">확인했어요 · 잘 자요</button>\n</div></div>`;\n}\n\n// 주간 회고 (하루 마무리 화면): 일요일엔 크게, 다른 날엔 접어서\nfunction wrapRetro(d) {\n  const wk = ymd(Core.weekStart(d)), r = data.retros[wk] || {};\n  const sun = d.getDay() === 0;\n  const past = Object.keys(data.retros).filter((x) => x < wk && (data.retros[x].good || data.retros[x].bad)).sort().reverse().slice(0, 4);\n  const wkEx = Core.exRange(data, Core.weekStart(d), 7);\n  let wkMin = 0; for (let i = 0; i < 7; i++) wkMin += studyMinutes(ymd(addDays(Core.weekStart(d), i)));\n  const body = `<div class=\"col\" style=\"gap:8px\">\n    <div class=\"sub\">이번 주 · 공부 ${fmtHM(wkMin)} · 운동 ${wkEx.count}회 ${fmtHM(wkEx.minutes)}</div>\n    <textarea class=\"input\" style=\"background:rgba(255,255,255,.95);color:#16181d\" placeholder=\"이번 주 잘한 점\" data-in=\"retro.good\" data-week=\"${wk}\">${esc(r.good || \"\")}</textarea>\n    <textarea class=\"input\" style=\"background:rgba(255,255,255,.95);color:#16181d\" placeholder=\"아쉬운 점 · 다음 주에 바꿀 것\" data-in=\"retro.bad\" data-week=\"${wk}\">${esc(r.bad || \"\")}</textarea>\n    ${sun ? `<button class=\"btn\" data-a=\"openPlan\" data-w=\"1\">다음 주 계획 보기 →</button>` : \"\"}\n    ${past.length ? `<div class=\"glass col\" style=\"gap:6px\"><b style=\"font-size:14px\">지난 회고</b>${past.map((x) => `<div style=\"font-size:13px;line-height:1.5\"><span class=\"sub\">${x.slice(5).replace(\"-\", \"/\")} 주</span><br>👍 ${esc(data.retros[x].good || \"-\")}<br>🔧 ${esc(data.retros[x].bad || \"-\")}</div>`).join(\"\")}</div>` : \"\"}\n  </div>`;\n  return sun || r.good || r.bad || S.retroOpen\n    ? `<h2 style=\"color:#fff\">주간 회고${sun ? \" · 오늘은 일요일\" : \"\"}</h2>${body}`\n    : `<button class=\"btn full\" data-a=\"retroOpen\">📝 이번 주 회고 쓰기</button>`;\n}\n\n// ---------- 검색 ----------\nfunction viewSearch() {\n  const q = S.search.trim().toLowerCase();\n  let res = \"\";\n  if (q) {\n    const t0 = today();\n    const evs = data.events.filter((e) => [e.title, e.place, e.memo].some((x) => (x || \"\").toLowerCase().includes(q)));\n    const rows = evs.map((e) => {\n      let when = null;\n      for (let i = 0; i < 400; i++) { const dt = addDays(t0, i); if (Core.occursOn(e, dt)) { when = dt; break; } }\n      const label = when ? `${ymd(when) === todayKey() ? \"오늘\" : dateLabel(when)}${e.allDay ? \"\" : \" \" + e.start}` : `지난 일정 · ${e.date}`;\n      const cat = CATS[e.cat] || CATS.work;\n      return `<div class=\"item\" data-a=\"openEvent\" data-id=\"${e.id}\" data-key=\"${when ? ymd(when) : e.date}\"><div class=\"bar\" style=\"background:${cat.c}\"></div><div class=\"title\">${esc(e.title)}<div class=\"mini\">${esc(label)}${Core.repeatLabel(e) ? \" · \" + Core.repeatLabel(e) : \"\"}</div></div></div>`;\n    });\n    const tds = data.todos.filter((t) => t.title.toLowerCase().includes(q)).map(todoRow);\n    const rts = data.routines.filter((r) => r.subject.toLowerCase().includes(q)).map((r) => `<div class=\"item\" data-a=\"editRoutine\" data-id=\"${r.id}\"><div class=\"bar\" style=\"background:${r.color}\"></div><div class=\"title\">${esc(r.subject)}<div class=\"mini\">공부 루틴 · ${daysLabel(r.days)} ${r.start}</div></div></div>`);\n    const all = rows.concat(rts, tds);\n    res = all.length ? `<div class=\"list\">${all.join(\"\")}</div>` : `<div class=\"empty\">찾는 일정이 없어요.</div>`;\n  }\n  return `<div class=\"col\">\n  <div class=\"top\"><button class=\"link\" data-a=\"closeScreen\">‹ 닫기</button><h2>검색</h2><span style=\"width:50px\"></span></div>\n  <input class=\"input\" id=\"searchBox\" placeholder=\"일정·장소·메모·할 일 찾기\" value=\"${esc(S.search)}\" data-in=\"search\" autofocus>\n  <div id=\"searchRes\">${res}</div>\n</div>`;\n}\n\n// ---------- 리포트 ----------\n// 기록 기간 (주간/월간)\nfunction recordPeriod() {\n  const d = today();\n  const isWeek = S.reportMode === \"week\";\n  let start, len;\n  if (isWeek) { start = addDays(d, -((d.getDay() + 6) % 7)); len = 7; }\n  else { start = new Date(d.getFullYear(), d.getMonth(), 1); len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }\n  const prevStart = isWeek ? addDays(start, -7) : new Date(start.getFullYear(), start.getMonth() - 1, 1);\n  const prevLen = isWeek ? 7 : new Date(start.getFullYear(), start.getMonth(), 0).getDate();\n  const range = isWeek ? `${start.getMonth() + 1}월 ${start.getDate()}일 – ${addDays(start, 6).getMonth() + 1}월 ${addDays(start, 6).getDate()}일` : `${start.getFullYear()}년 ${start.getMonth() + 1}월`;\n  return { d, isWeek, start, len, prevStart, prevLen, range };\n}\nfunction periodBar(range, isWeek) {\n  return `<div class=\"between\"><span class=\"sub\">${range}</span><div class=\"chips\"><button class=\"chip ${isWeek ? \"on\" : \"\"}\" data-a=\"reportMode\" data-m=\"week\">주간</button><button class=\"chip ${!isWeek ? \"on\" : \"\"}\" data-a=\"reportMode\" data-m=\"month\">월간</button></div></div>`;\n}\n// 루틴 탭 맨 위: [공부][운동] + [오늘][기록]\nfunction routineHeader(title, btn) {\n  return `${routineSeg()}\n  <div class=\"between\"><h1>${title}</h1>${btn}</div>\n  <div class=\"chips\"><button class=\"chip ${S.rview === \"today\" ? \"on\" : \"\"}\" data-a=\"rview\" data-v=\"today\">오늘</button><button class=\"chip ${S.rview === \"record\" ? \"on\" : \"\"}\" data-a=\"rview\" data-v=\"record\">기록</button></div>`;\n}\n// 공부 › 기록\nfunction studyRecord() {\n  const { d, isWeek, start, len, prevStart, prevLen, range } = recordPeriod();\n  const sumRange = (s, n) => { let t = 0; for (let i = 0; i < n; i++) t += studyMinutes(ymd(addDays(s, i))); return t; };\n  const total = sumRange(start, len), prev = sumRange(prevStart, prevLen);\n  let need = 0, done = 0;\n  const subj = {};\n  const bars = [];\n  for (let i = 0; i < len; i++) {\n    const dt = addDays(start, i), k = ymd(dt);\n    const m = studyMinutes(k);\n    bars.push({ m, label: isWeek ? DOW[dt.getDay()] : (i % 5 === 0 ? String(i + 1) : \"\"), future: k > todayKey() });\n    if (k <= todayKey()) { const s = Core.dayStudy(data, dt); need += s.total - s.skipCount; done += s.doneCount; }\n    for (const [id, v] of Object.entries(data.study[k] || {})) if (!id.startsWith(\"auto:\")) subj[id] = (subj[id] || 0) + v;\n  }\n  const max = Math.max(30, ...bars.map((b) => b.m));\n  const rate = need ? Math.round((done / need) * 100) : 0;\n  const diff = total - prev;\n  const subs = Object.entries(subj).sort((a, b) => b[1] - a[1]);\n  const smax = subs.length ? subs[0][1] : 1;\n  return `<div class=\"col\">\n  ${routineHeader(\"공부\", `<button class=\"btn green\" data-a=\"newRoutine\">＋ 공부 루틴</button>`)}\n  ${periodBar(range, isWeek)}\n  <div class=\"grid3\">\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">총 공부 시간</div><div style=\"font-size:20px;font-weight:800;margin-top:4px\">${fmtHM(total)}</div></div>\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">달성률</div><div style=\"font-size:20px;font-weight:800;margin-top:4px\">${need ? rate + \"%\" : \"–\"}</div></div>\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">${isWeek ? \"지난주\" : \"지난달\"} 대비</div><div style=\"font-size:20px;font-weight:800;margin-top:4px;color:${diff >= 0 ? \"var(--green)\" : \"#dc2626\"}\">${diff >= 0 ? \"+\" : \"−\"}${fmtHM(Math.abs(diff))}</div></div>\n  </div>\n  <div class=\"card\">\n    <b>${isWeek ? \"요일별\" : \"날짜별\"} 공부 시간</b>\n    <div class=\"bars\" style=\"gap:${isWeek ? 8 : 2}px\">${bars.map((b) => `<div>${isWeek && b.m ? fmtHM(b.m) : \"\"}<i style=\"height:${Math.round((b.m / max) * 120)}px;background:${b.m === max && b.m ? \"var(--green)\" : \"#a7e3cb\"};${b.future ? \"opacity:.3\" : \"\"}\"></i></div>`).join(\"\")}</div>\n    <div style=\"display:flex;gap:${isWeek ? 8 : 2}px;margin-top:6px\">${bars.map((b) => `<div style=\"flex:1;text-align:center;font-size:11px;color:var(--sub)\">${b.label}</div>`).join(\"\")}</div>\n  </div>\n  ${isWeek ? goalBlock(d) : \"\"}\n  <div class=\"card col\">\n    <b>과목별</b>\n    ${subs.length ? subs.map(([id, v], i) => `<div><div class=\"between\" style=\"font-size:14px\"><span>${esc(nameOf(id))}</span><span class=\"sub\">${fmtDur(v)}</span></div><div class=\"prog\" style=\"height:8px;margin-top:6px\"><div style=\"width:${Math.round((v / smax) * 100)}%;background:${colorOf(id, i)}\"></div></div></div>`).join(\"\") : `<div class=\"empty\">아직 기록이 없어요. 공부를 완료하거나 타이머를 쓰면 쌓여요.</div>`}\n  </div>\n  ${heatmap(d)}\n  ${memoList()}\n</div>`;\n}\n// 운동 › 기록\nfunction exerciseRecord() {\n  const { d, isWeek, start, len, prevStart, prevLen, range } = recordPeriod();\n  const cur = Core.exRange(data, start, len), prev = Core.exRange(data, prevStart, prevLen);\n  const diff = cur.count - prev.count;\n  return `<div class=\"col\">\n  ${routineHeader(\"운동\", `<button class=\"btn\" style=\"background:#8b5cf6;color:#fff\" data-a=\"newExRoutine\">＋ 운동 루틴</button>`)}\n  ${periodBar(range, isWeek)}\n  <div class=\"grid3\">\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">운동 횟수</div><div style=\"font-size:20px;font-weight:800;margin-top:4px\">${cur.count}회</div></div>\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">운동 시간</div><div style=\"font-size:20px;font-weight:800;margin-top:4px\">${fmtHM(cur.minutes)}</div></div>\n    <div class=\"card\" style=\"padding:12px\"><div class=\"mini\">${isWeek ? \"지난주\" : \"지난달\"} 대비</div><div style=\"font-size:20px;font-weight:800;margin-top:4px;color:${diff >= 0 ? \"var(--green)\" : \"#dc2626\"}\">${diff >= 0 ? \"+\" : \"−\"}${Math.abs(diff)}회</div></div>\n  </div>\n  ${exReport(start, len, prevStart, prevLen, isWeek)}\n  ${exHeatmap(d)}\n</div>`;\n}\n\n\nfunction exReport(start, len, prevStart, prevLen, isWeek) {\n  const cur = Core.exRange(data, start, len), prev = Core.exRange(data, prevStart, prevLen);\n  if (!cur.count && !prev.count && !data.routines.some((r) => r.type === \"exercise\")) return \"\";\n  const names = Object.entries(cur.byName).sort((a, b) => b[1] - a[1]);\n  const max = names.length ? names[0][1] : 1;\n  const diff = cur.count - prev.count;\n  return `<div class=\"card col\"><div class=\"between\"><b>💪 운동</b><span class=\"sub\">${cur.count}회 · ${fmtHM(cur.minutes)} · ${isWeek ? \"지난주\" : \"지난달\"}보다 ${diff >= 0 ? \"+\" : \"\"}${diff}회</span></div>\n    ${names.length ? names.map(([nm, n]) => `<div><div class=\"between\" style=\"font-size:14px\"><span>${esc(nm)}</span><span class=\"sub\">${n}회 · ${fmtDur(cur.minByName[nm] || 0)}</span></div><div class=\"prog\" style=\"height:8px;margin-top:6px\"><div style=\"width:${Math.round((n / max) * 100)}%;background:${Core.exColor(nm)}\"></div></div></div>`).join(\"\") : `<div class=\"empty\">아직 운동 기록이 없어요.</div>`}\n  </div>`;\n}\nfunction goalBlock(d) {\n  const rs = data.routines.filter((r) => r.weeklyGoalMin > 0);\n  if (!rs.length) return \"\";\n  return `<div class=\"card col\"><b>과목별 주간 목표</b>${rs.map((r) => {\n    const m = Core.weekMinutes(data, r.id, d), pct = Math.min(100, Math.round((m / r.weeklyGoalMin) * 100));\n    return `<div><div class=\"between\" style=\"font-size:14px\"><span>${esc(r.subject)}</span><span class=\"sub\">${fmtHM(m)} / ${fmtHM(r.weeklyGoalMin)} · ${pct}%</span></div><div class=\"prog\" style=\"height:8px;margin-top:6px\"><div style=\"width:${pct}%;background:${r.color}\"></div></div></div>`;\n  }).join(\"\")}</div>`;\n}\nfunction heatmap(d) {\n  const weeks = 16, start = addDays(Core.weekStart(d), -7 * (weeks - 1));\n  const lv = (m) => (m <= 0 ? \"var(--line)\" : m < 30 ? \"#a7e3cb\" : m < 60 ? \"#6ee7b7\" : m < 120 ? \"#10b981\" : \"#047857\");\n  let cols = \"\";\n  let total = 0, days = 0;\n  for (let w = 0; w < weeks; w++) {\n    let cells = \"\";\n    for (let i = 0; i < 7; i++) {\n      const dt = addDays(start, w * 7 + i), k = ymd(dt), m = studyMinutes(k);\n      if (k <= todayKey() && m > 0) { total += m; days++; }\n      cells += `<i title=\"${k} ${fmtDur(m)}\" style=\"display:block;width:100%;aspect-ratio:1;border-radius:3px;background:${k > todayKey() ? \"transparent\" : lv(m)}\"></i>`;\n    }\n    cols += `<div style=\"display:grid;gap:3px\">${cells}</div>`;\n  }\n  return `<div class=\"card\"><div class=\"between\"><b>공부 잔디</b><span class=\"sub\">최근 16주 · ${days}일 · ${fmtHM(total)}</span></div>\n    <div style=\"display:grid;grid-template-columns:repeat(${weeks},minmax(0,1fr));gap:3px;margin-top:12px\">${cols}</div>\n    <div class=\"row\" style=\"justify-content:flex-end;gap:4px;margin-top:8px;font-size:11px;color:var(--sub)\">적게 ${[0, 20, 45, 90, 150].map((m) => `<i style=\"width:11px;height:11px;border-radius:3px;background:${lv(m)}\"></i>`).join(\"\")} 많이</div></div>`;\n}\nfunction memoList() {\n  const all = [];\n  for (const k of Object.keys(data.notes).sort().reverse()) for (const n of data.notes[k]) all.push({ ...n, k });\n  if (!all.length) return \"\";\n  return `<div class=\"card col\" style=\"gap:8px\"><b>최근 공부 메모</b>${all.slice(0, 8).map((n) => `<div style=\"font-size:14px\"><span class=\"mini\">${n.k.slice(5).replace(\"-\", \"/\")} · ${esc(nameOf(n.sid))}</span><div>${esc(n.text)}</div></div>`).join(\"\")}</div>`;\n}\n\n// ---------- 설정 ----------\nfunction viewSettings() {\n  const st = data.settings, m = data.meta;\n  const goals = [30, 60, 90, 120, 150, 180, 240, 300];\n  const fmt = (iso) => { if (!iso) return \"-\"; const x = new Date(iso); return `${ymd(x) === todayKey() ? \"오늘\" : `${x.getMonth() + 1}/${x.getDate()}`} ${fromMin(x.getHours() * 60 + x.getMinutes())}`; };\n  return `<div class=\"col\">\n  <h1>설정</h1>\n  <h2>이 기기</h2>\n  <div class=\"list\">\n    <label class=\"field\"><span>기기 이름</span><input type=\"text\" value=\"${esc(device.name)}\" data-in=\"device.name\" style=\"text-align:right\"></label>\n    <div class=\"field\"><span>이 기기에서 알림 받기</span><label class=\"switch\"><input type=\"checkbox\" ${device.notify ? \"checked\" : \"\"} data-in=\"device.notify\"><span></span></label></div>\n    <div class=\"field\"><span>하루 마무리 알림 받기</span><label class=\"switch\"><input type=\"checkbox\" ${device.wrapup !== false ? \"checked\" : \"\"} data-in=\"device.wrapup\"><span></span></label></div>\n    <div class=\"field\"><span>예약된 알림 목록</span><button class=\"link\" data-a=\"send\" data-cmd=\"notifycount\">보기</button></div>\n    <div class=\"field\"><span>테스트 알림 (10초 뒤)</span><button class=\"link\" data-a=\"send\" data-cmd=\"testnotif\">보내기</button></div>\n  </div>\n  <div class=\"hint\">아이폰·아이패드 둘 다 알림이 울리지 않게, 한쪽만 '알림 받기'를 켜두면 좋아요.</div>\n  <h2>공부</h2>\n  <div class=\"list\">\n    <label class=\"field\"><span>하루 목표</span><select data-in=\"set.goalMin\">${goals.map((g) => `<option value=\"${g}\" ${g === st.goalMin ? \"selected\" : \"\"}>${fmtDur(g)}</option>`).join(\"\")}</select></label>\n    <label class=\"field\"><span>집중 시간</span><select data-in=\"set.focusMin\">${[15, 20, 25, 30, 40, 45, 50, 60].map((g) => `<option value=\"${g}\" ${g === st.focusMin ? \"selected\" : \"\"}>${g}분</option>`).join(\"\")}</select></label>\n    <label class=\"field\"><span>휴식 시간</span><select data-in=\"set.breakMin\">${[3, 5, 10, 15].map((g) => `<option value=\"${g}\" ${g === st.breakMin ? \"selected\" : \"\"}>${g}분</option>`).join(\"\")}</select></label>\n  </div>\n  <h2>수면 시간</h2>\n  <div class=\"list\">\n    ${BOOT.daljam ? `<div class=\"field\"><span>Scriptable 달잠 계획 따라가기<div class=\"mini\">이 기기 Scriptable 달잠: 기상 ${BOOT.daljam.wake} · 목표 취침 ${BOOT.daljam.sleep === \"24:00\" ? \"00:00\" : BOOT.daljam.sleep}</div></span><label class=\"switch\"><input type=\"checkbox\" ${st.useDaljam === true ? \"checked\" : \"\"} data-in=\"set.useDaljam\"><span></span></label></div>` : \"\"}\n    <label class=\"field\"><span>기상</span><input type=\"time\" value=\"${st.wakeTime}\" data-in=\"set.wakeTime\" ${BOOT.daljam && st.useDaljam === true ? \"disabled\" : \"\"}></label>\n    <label class=\"field\"><span>취침</span><input type=\"time\" value=\"${st.sleepTime === \"24:00\" ? \"00:00\" : st.sleepTime}\" data-in=\"set.sleepTime\" ${BOOT.daljam && st.useDaljam === true ? \"disabled\" : \"\"}></label>\n  </div>\n  <div class=\"hint\">${BOOT.daljam ? (st.useDaljam === true ? \"달잠에서 기상·목표 취침 시각을 자동으로 가져와요. 달잠에서 계획을 바꾸면 하루를 열 때 같이 바뀌어요. \" : \"\") : \"이 기기에서 Scriptable 달잠을 찾지 못해 직접 입력해요. \"}${BOOT.daljam && st.useDaljam !== true ? \"웹 달잠 계획은 가져올 수 없어서, 웹 달잠을 쓰면 직접 입력하세요. \" : \"\"}빈 시간 제안은 기상 1시간 뒤부터 취침 1시간 전까지만 찾아요.</div>\n  <h2>근무 · 출퇴근</h2>\n  <div class=\"list\">\n    <div class=\"field\"><span>근무 시간 반영<div class=\"mini\">빈 시간 제안에서 근무·출퇴근 시간을 빼요</div></span><label class=\"switch\"><input type=\"checkbox\" ${st.workOn ? \"checked\" : \"\"} data-in=\"set.workOn\"><span></span></label></div>\n    ${st.workOn ? `<div class=\"field\" style=\"flex-wrap:wrap\"><span>근무 요일</span><div class=\"chips\">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class=\"chip blue ${st.workDays.includes(i) ? \"on\" : \"\"}\" data-a=\"workDay\" data-d=\"${i}\" style=\"padding:7px 10px\">${DOW[i]}</button>`).join(\"\")}</div></div>\n    <label class=\"field\"><span>출근</span><input type=\"time\" value=\"${st.workStart}\" data-in=\"set.workStart\"></label>\n    <label class=\"field\"><span>퇴근</span><input type=\"time\" value=\"${st.workEnd}\" data-in=\"set.workEnd\"></label>\n    <label class=\"field\"><span>출퇴근 이동</span><select data-in=\"set.commuteMin\">${[0, 15, 20, 30, 40, 50, 60, 90].map((m) => `<option value=\"${m}\" ${m === +st.commuteMin ? \"selected\" : \"\"}>${m ? m + \"분\" : \"없음\"}</option>`).join(\"\")}</select></label>` : \"\"}\n  </div>\n  ${st.workOn ? `<div class=\"hint\">Scriptable 달잠에서 '휴무'로 표시한 날은 근무가 없는 날로 계산해요.</div>` : \"\"}\n  <h2>복습</h2>\n  <div class=\"list\">\n    <div class=\"field\"><span>복습 알림</span><label class=\"switch\"><input type=\"checkbox\" ${st.reviewOn ? \"checked\" : \"\"} data-in=\"set.reviewOn\"><span></span></label></div>\n    <label class=\"field\"><span>알림 시각</span><input type=\"time\" value=\"${st.reviewTime}\" data-in=\"set.reviewTime\"></label>\n  </div>\n  <h2>하루 마무리</h2>\n  <div class=\"list\">\n    <div class=\"field\"><span>마무리 알림</span><label class=\"switch\"><input type=\"checkbox\" ${st.wrapupOn ? \"checked\" : \"\"} data-in=\"set.wrapupOn\"><span></span></label></div>\n    <label class=\"field\"><span>시각</span><input type=\"time\" value=\"${st.wrapupTime}\" data-in=\"set.wrapupTime\"></label>\n    <div class=\"field\"><span>지금 마무리 화면 보기</span><button class=\"link\" data-a=\"screen\" data-s=\"wrapup\">열기</button></div>\n  </div>\n  <h2>알림이 끊기지 않게</h2>\n  <div class=\"card col\" style=\"gap:8px;font-size:14px;line-height:1.6\">\n    <div>알림은 앞으로 7일 치를 예약해요. 앱을 오래 안 열어도 알림이 계속 오도록 단축어 자동화를 한 번만 만들어 두세요.</div>\n    <div class=\"sub\" style=\"font-size:13px\">단축어 앱 › 자동화 › ＋ › 특정 시간(매일 07:00, 즉시 실행) › 동작 'Run Script'에서 하루 선택 › <b>실행 시 열기 끄기</b></div>\n    <div class=\"mini\">마지막 알림 예약: ${device.lastSchedule ? fmt(new Date(device.lastSchedule).toISOString()) : \"-\"}</div>\n  </div>\n  <h2>동기화</h2>\n  <div class=\"list\">\n    <div class=\"field\"><span>상태</span><span class=\"sub\">${BOOT.usingCloud ? \"iCloud 사용 중\" : \"⚠️ iCloud 꺼짐 (이 기기만)\"}</span></div>\n    <div class=\"field\"><span>마지막 저장</span><span class=\"sub\">${esc(m.updatedBy || \"-\")} · ${fmt(m.updatedAt)}</span></div>\n    <div class=\"field\"><span>동기화 테스트</span><span class=\"row\" style=\"gap:8px\"><span class=\"sub\">${m.ping ? `${esc(m.ping.by)} · ${fmt(m.ping.at)}` : \"\"}</span><button class=\"link\" data-a=\"send\" data-cmd=\"ping\">기록</button></span></div>\n    <div class=\"field\"><span>다른 기기 변경 불러오기</span><button class=\"link\" data-a=\"send\" data-cmd=\"refresh:settings\">새로고침</button></div>\n  </div>\n  <h2>최근 삭제 (30일 보관)</h2>\n  <div class=\"list\">${BOOT.trash && BOOT.trash.length ? BOOT.trash.map((t) => {\n    const x = new Date(t.at), when = `${x.getMonth() + 1}/${x.getDate()} ${fromMin(x.getHours() * 60 + x.getMinutes())}`;\n    const name = t.item.title || t.item.subject || \"(이름 없음)\";\n    const kind = t.kind === \"events\" ? \"일정\" : t.kind === \"routines\" ? \"루틴\" : \"할 일\";\n    return `<div class=\"field\"><span>${esc(name)}<div class=\"mini\">${kind}${t.item.date ? \" · \" + t.item.date.slice(5).replace(\"-\", \"/\") : \"\"} · ${when} ${esc(t.by || \"\")} · ${esc(t.reason || \"\")}</div></span><button class=\"link\" data-a=\"send\" data-cmd=\"untrash:${esc(t.at + \"|\" + t.item.id)}\">되돌리기</button></div>`;\n  }).join(\"\") : `<div class=\"empty\">지워진 항목이 없어요.</div>`}</div>\n  <h2>백업 (자동)</h2>\n  <div class=\"hint\">저장하기 직전 상태를 1시간에 하나씩 최근 72개 보관해요. 일정이 사라졌다면 개수가 맞는 백업을 골라 복원하세요.</div>\n  <div class=\"list\">${BOOT.backups.length ? BOOT.backups.map((b) => { const name = b.name.replace(\".json\", \"\"); const label = name.length > 10 ? `${name.slice(5, 10).replace(\"-\", \"/\")} ${name.slice(11)}시` : name.slice(5).replace(\"-\", \"/\"); return `<div class=\"field\"><span>${label}<div class=\"mini\">${b.ok ? `일정 ${b.events} · 루틴 ${b.routines} · 할 일 ${b.todos}` : \"iCloud에서 내려받는 중\"}</div></span><button class=\"link\" data-a=\"send\" data-cmd=\"restore:${esc(b.name)}\">복원</button></div>`; }).join(\"\") : `<div class=\"empty\">아직 백업이 없어요. 저장하면 자동으로 만들어져요.</div>`}</div>\n  <h2>내보내기</h2>\n  <div class=\"list\"><div class=\"field\"><span>공부 기록·일정·할 일 CSV<div class=\"mini\">엑셀·Numbers에서 열 수 있어요</div></span><button class=\"link\" data-a=\"send\" data-cmd=\"export\">내보내기</button></div></div>\n  <h2>정보</h2>\n  <div class=\"list\">\n    <div class=\"field\"><span>버전</span><span class=\"sub\">v${BOOT.version}</span></div>\n    <div class=\"field\"><span>업데이트</span><button class=\"link\" data-a=\"send\" data-cmd=\"update\">확인</button></div>\n  </div>\n</div>`;\n}\n\n// ---------- 타이머 ----------\nlet tick = null;\nfunction timerElapsed(t) {\n  if (!t) return 0;\n  return (t.elapsedBefore || 0) + (t.running ? (Date.now() - t.startedAt) / 1000 : 0);\n}\nfunction viewTimer() {\n  const t = data.timer;\n  const st = data.settings;\n  const mode = t ? t.mode : S.timerMode;\n  const plan = t ? t.planMin : mode === \"break\" ? st.breakMin : mode === \"free\" ? 0 : st.focusMin;\n  const items = Core.dayStudy(data, today()).items;\n  const pick = t ? t.routineId : S.timerPick;\n  const title = t ? t.title : pick ? nameOf(pick) : \"자유 공부\";\n  const pomo = (data.pomo || {})[todayKey()] || 0;\n  return `<div class=\"timer\"><div class=\"inner\">\n  <div class=\"top\" style=\"width:100%\"><button class=\"link\" style=\"color:#a7f3d0\" data-a=\"closeScreen\">‹ 닫기</button><span style=\"font-size:13px;color:#a7f3d0\">오늘 뽀모도로 ${pomo}회</span></div>\n  <div style=\"text-align:center\"><div style=\"font-size:14px;color:#a7f3d0\">${t && t.running ? \"지금 공부 중\" : \"공부할 것\"}</div><h1 style=\"font-size:26px;color:#fff\">${esc(title)}</h1></div>\n  ${t ? \"\" : `<div class=\"chips\" style=\"justify-content:center\">${items.filter((i) => !i.done).map((i) => `<button class=\"chip\" style=\"${pick === i.id ? \"background:#fff;color:#064e3b;font-weight:700\" : \"background:rgba(255,255,255,.12);color:#d1fae5\"}\" data-a=\"timerPick\" data-id=\"${i.id}\">${esc(i.title)}</button>`).join(\"\")}<button class=\"chip\" style=\"${!pick ? \"background:#fff;color:#064e3b;font-weight:700\" : \"background:rgba(255,255,255,.12);color:#d1fae5\"}\" data-a=\"timerPick\" data-id=\"\">자유 공부</button></div>`}\n  <div class=\"tseg\">${[[\"focus\", `집중 ${st.focusMin}분`], [\"break\", `휴식 ${st.breakMin}분`], [\"free\", \"자유\"]].map(([v, l]) => `<button class=\"${mode === v ? \"on\" : \"\"}\" data-a=\"timerMode\" data-m=\"${v}\" ${t ? \"disabled\" : \"\"}>${l}</button>`).join(\"\")}</div>\n  <div class=\"ring\" id=\"ring\"><div><div class=\"clock\" id=\"clock\">00:00</div><div style=\"font-size:13px;color:#a7f3d0;margin-top:4px\" id=\"tstatus\"></div></div></div>\n  <div class=\"row\" style=\"gap:14px\">\n    <button class=\"tbtn\" data-a=\"timerReset\" aria-label=\"처음부터\">${I.reset}</button>\n    <button class=\"tmain\" data-a=\"timerToggle\">${t && t.running ? \"일시정지\" : t ? \"계속\" : \"시작\"}</button>\n    <button class=\"tbtn\" data-a=\"timerDone\" aria-label=\"완료로 기록\">${I.check}</button>\n  </div>\n  <div class=\"tstats\">\n    <div><b>${fmtHM(studyMinutes(todayKey()))}</b><span>오늘 공부</span></div>\n    <div><b>${pomo}</b><span>뽀모도로</span></div>\n    <div><b>${Core.streak(data)}일</b><span>연속</span></div>\n  </div>\n  <div style=\"font-size:13px;color:#a7f3d0;text-align:center;line-height:1.5\">시간이 끝나면 알림이 와요. 앱을 닫아도 괜찮아요.<br>✓를 누르면 공부 시간이 기록돼요.</div>\n</div></div>`;\n}\nfunction updateTimerUI() {\n  const el = document.getElementById(\"clock\"); if (!el) return;\n  const t = data.timer, st = data.settings;\n  const mode = t ? t.mode : S.timerMode;\n  const plan = (t ? t.planMin : mode === \"break\" ? st.breakMin : mode === \"free\" ? 0 : st.focusMin) * 60;\n  const el2 = timerElapsed(t);\n  let show, ratio, status;\n  if (mode === \"free\") { show = el2; ratio = (el2 % 3600) / 3600; status = t ? (t.running ? \"재는 중\" : \"일시정지됨\") : \"자유롭게 시간 재기\"; }\n  else {\n    const left = Math.max(0, plan - el2); show = left; ratio = plan ? el2 / plan : 0;\n    status = !t ? (mode === \"break\" ? \"잠깐 쉬어요\" : \"시작을 눌러요\") : left === 0 ? \"시간 끝! ✓를 눌러 기록해요\" : t.running ? (mode === \"break\" ? \"쉬는 중\" : \"집중하는 중\") : \"일시정지됨\";\n  }\n  const s = Math.floor(show);\n  el.textContent = `${String(Math.floor(s / 60)).padStart(2, \"0\")}:${String(s % 60).padStart(2, \"0\")}`;\n  document.getElementById(\"tstatus\").textContent = status;\n  const deg = Math.min(1, ratio) * 360;\n  document.getElementById(\"ring\").style.background = `conic-gradient(#34d399 0 ${deg}deg, rgba(255,255,255,.1) ${deg}deg 360deg)`;\n}\n\n// ---------- 그리기 ----------\nfunction render() {\n  clearInterval(tick); tick = null;\n  let html;\n  if (S.screen === \"editor\") html = viewEditor();\n  else if (S.screen === \"routine\") html = viewRoutine();\n  else if (S.screen === \"wrapup\") html = viewWrapup();\n  else if (S.screen === \"search\") html = viewSearch();\n  else if (S.screen === \"timer\") html = viewTimer();\n  else if (S.screen === \"memo\") html = viewMemo();\n  else if (S.screen === \"plan\") html = viewPlan();\n  else {\n    html = ({ today: viewToday, calendar: viewCalendar, study: () => (S.rseg === \"exercise\" ? (S.rview === \"record\" ? exerciseRecord() : viewExercise()) : (S.rview === \"record\" ? studyRecord() : viewStudy())), settings: viewSettings }[S.tab])();\n    html += navBar();\n    if (S.tab === \"today\") html += `<button class=\"fab\" data-a=\"newEvent\" data-date=\"${S.tab === \"calendar\" ? S.sel : todayKey()}\" aria-label=\"일정 추가\">${I.plus}</button>`;\n  }\n  $app.innerHTML = html;\n  if (S.screen === \"timer\") { updateTimerUI(); tick = setInterval(updateTimerUI, 1000); }\n}\n\n// ---------- 동작 ----------\nfunction blankEvent(date) {\n  const n = new Date();\n  const start = fromMin(Math.min(23 * 60, (n.getHours() + 1) * 60));\n  return { id: null, title: \"\", cat: \"work\", date: date || todayKey(), endDate: \"\", allDay: false, start, end: fromMin(Math.min(toMin(start) + 60, 23 * 60 + 59)), place: \"\", memo: \"\", repeat: { type: \"none\", days: [], until: \"\" }, alerts: [10], skip: [], dday: false };\n}\nfunction openEditor(ev, occDate) {\n  S.edit = { ev: JSON.parse(JSON.stringify(ev)), occDate: occDate || null, prevStart: ev.start, scope: \"all\", seriesDate: ev.date };\n  S.confirmDel = false; S.screen = \"editor\"; render(); window.scrollTo(0, 0);\n}\nfunction openRoutine(r) {\n  S.routine = r ? JSON.parse(JSON.stringify(r)) : { id: null, subject: \"\", days: [1, 2, 3, 4, 5], start: \"19:00\", dur: 30, alertMin: 5, color: ROUTINE_COLORS[data.routines.length % ROUTINE_COLORS.length] };\n  S.confirmDel = false; S.screen = \"routine\"; render(); window.scrollTo(0, 0);\n}\nfunction err(msg) { const e = document.getElementById(\"err\"); if (e) { e.textContent = msg; e.scrollIntoView({ block: \"center\" }); } }\n\nfunction moveStudyToTomorrow(id, startMin) {\n  const r = data.routines.find((x) => x.id === id); if (!r) return;\n  const tmr = addDays(today(), 1);\n  let s = startMin != null && startMin !== \"\" ? +startMin : null;\n  if (s == null) { const slot = Core.freeSlots(data, tmr, r.dur)[0]; s = slot ? slot[0] : toMin(r.start); }\n  data.events.push({ id: newId(), title: r.subject, cat: \"study\", date: ymd(tmr), endDate: \"\", allDay: false, start: fromMin(s), end: fromMin(s + r.dur), place: \"\", memo: \"어제 못 한 공부\", repeat: { type: \"none\", days: [], until: \"\" }, alerts: [r.alertMin >= 0 ? r.alertMin : 5], skip: [], dday: false });\n  const list = doneList(todayKey()); if (!list.includes(\"skip:\" + id)) list.push(\"skip:\" + id);\n  save(`내일 ${fromMin(s)}에 넣었어요`);\n}\n\nconst A = {\n  tab(el) { S.tab = el.dataset.tab; S.screen = null; render(); window.scrollTo(0, 0); },\n  screen(el) { S.screen = el.dataset.s; S.search = \"\"; render(); window.scrollTo(0, 0); if (S.screen === \"search\") setTimeout(() => { const b = document.getElementById(\"searchBox\"); b && b.focus(); }, 50); },\n  closeScreen() { S.screen = null; S.edit = null; S.routine = null; render(); },\n  send(el) { go(el.dataset.cmd); },\n  toggleDone(el) {\n    const key = el.dataset.key || todayKey(), id = el.dataset.id;\n    const ev = data.events.find((e) => e.id === id);\n    let dur = +el.dataset.dur || 0;\n    if (ev && ev.cat === \"study\" && ev.end) dur = toMin(ev.end) - toMin(ev.start);\n    const rr = data.routines.find((r) => r.id === id);\n    if (rr && rr.type === \"exercise\") dur = 0; // 운동은 공부 시간에 안 셈\n    toggleStudyDone(key, id, dur);\n    save(isDone(key, id) ? (rr && rr.type === \"exercise\" ? \"운동 완료! 💪\" : \"완료! 👏\") : \"완료 취소\");\n    render();\n  },\n  openItem(el) {\n    const id = el.dataset.id, key = el.dataset.key;\n    if (el.dataset.kind === \"study\" || el.dataset.kind === \"exercise\") { openRoutine(data.routines.find((r) => r.id === id)); return; }\n    const ev = data.events.find((e) => e.id === id); if (ev) openEditor(ev, key);\n  },\n  openEx() { S.tab = \"study\"; S.rseg = \"exercise\"; S.screen = null; render(); window.scrollTo(0, 0); },\n  openEvent(el) { const ev = data.events.find((e) => e.id === el.dataset.id); if (ev) openEditor(ev, el.dataset.key); },\n  newEvent(el) { openEditor(blankEvent(el.dataset.date)); },\n  // 달력\n  calMove(el) {\n    const d = +el.dataset.d;\n    if (S.calMode === \"month\") S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + d, 1);\n    else S.sel = ymd(addDays(parseYmd(S.sel), 7 * d));\n    render();\n  },\n  calMode(el) { S.calMode = el.dataset.m; render(); },\n  calToday() { S.sel = todayKey(); const d = new Date(); S.calMonth = new Date(d.getFullYear(), d.getMonth(), 1); render(); },\n  pickDay(el) { S.sel = el.dataset.key; render(); },\n  // 할 일\n  addTodo() {\n    const title = S.todoText.trim();\n    if (!title) { toast(\"할 일을 입력해 주세요\"); return; }\n    data.todos.push({ id: newId(), title, due: S.todoDue || \"\", done: false });\n    S.todoText = \"\"; S.todoDue = \"\";\n    save(\"할 일을 추가했어요\"); render();\n  },\n  toggleTodo(el) { const t = data.todos.find((x) => x.id === el.dataset.id); if (!t) return; t.done = !t.done; t.doneAt = t.done ? new Date().toISOString() : null; save(t.done ? \"완료! 👏\" : \"완료 취소\"); render(); },\n  delTodo(el) { data.todos = data.todos.filter((x) => x.id !== el.dataset.id); save(\"삭제했어요\"); render(); },\n  todoTomorrow(el) { const t = data.todos.find((x) => x.id === el.dataset.id); if (!t) return; t.due = ymd(addDays(today(), 1)); save(\"내일로 넘겼어요\"); render(); },\n  // 공부\n  newRoutine() { openRoutine(null); },\n  newExRoutine() { openRoutine({ id: null, type: \"exercise\", subject: \"러닝\", days: [1, 3, 5], start: \"20:00\", dur: 30, alertMin: 10, color: Core.exColor(\"러닝\") }); },\n  rseg(el) { S.rseg = el.dataset.v; render(); },\n  retroOpen() { S.retroOpen = true; render(); },\n  rview(el) { S.rview = el.dataset.v; render(); window.scrollTo(0, 0); },\n  rExName(el) { S.routine.subject = el.dataset.name; S.routine.color = Core.exColor(el.dataset.name); render(); },\n  exPick(el) { S.exPick = el.dataset.name; render(); },\n  exMinPick(el) { S.exMinPick = +el.dataset.m; render(); },\n  addExLog() {\n    const memoEl = document.getElementById(\"exMemo\");\n    const memo = memoEl ? memoEl.value.trim() : \"\";\n    const key = todayKey();\n    (data.exLog[key] = data.exLog[key] || []).push({ id: newId(), name: S.exPick, min: S.exMinPick, memo });\n    save(`${S.exPick} ${fmtDur(S.exMinPick)} 체크! 💪`); render();\n  },\n  delExLog(el) { const key = todayKey(); data.exLog[key] = (data.exLog[key] || []).filter((l) => l.id !== el.dataset.id); if (!data.exLog[key].length) delete data.exLog[key]; save(\"삭제했어요\"); render(); },\n  editRoutine(el) { openRoutine(data.routines.find((r) => r.id === el.dataset.id)); },\n  rDay(el) { const d = +el.dataset.d, a = S.routine.days; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); render(); },\n  rDays(el) { S.routine.days = el.dataset.set.split(\",\").map(Number); render(); },\n  rColor(el) { S.routine.color = el.dataset.c; render(); },\n  saveRoutine() {\n    const r = S.routine;\n    if (!r.subject.trim()) return err(\"과목을 입력해 주세요.\");\n    if (!r.days.length) return err(\"요일을 하나 이상 골라 주세요.\");\n    if (!r.start && r.type !== \"exercise\") return err(\"시작 시간을 골라 주세요.\");\n    delete r._lastStart; delete r.timed;\n    r.subject = r.subject.trim();\n    if (r.id) { const i = data.routines.findIndex((x) => x.id === r.id); data.routines[i] = r; }\n    else { r.id = newId(); r.since = todayKey(); data.routines.push(r); }\n    S.screen = null; S.routine = null; save(\"루틴을 저장했어요\"); render();\n  },\n  delRoutine() {\n    if (!S.confirmDel) { S.confirmDel = true; render(); setTimeout(() => { if (S.confirmDel) { S.confirmDel = false; if (S.screen === \"routine\") render(); } }, 3000); return; }\n    data.routines = data.routines.filter((x) => x.id !== S.routine.id);\n    S.screen = null; S.routine = null; S.confirmDel = false; save(\"루틴을 삭제했어요\"); render();\n  },\n  optSet(el) { setField(el.dataset.f, el.dataset.v); render(); },\n  optClear(el) { setField(el.dataset.f, \"\"); render(); },\n  reviewDone(el) {\n    const r = data.reviews.find((x) => x.id === el.dataset.id); if (!r) return;\n    r.done = r.done || []; if (!r.done.includes(el.dataset.due)) r.done.push(el.dataset.due);\n    save(\"복습 완료! 🧠\"); render();\n  },\n  memo(el) { const id = el.dataset.id; S.memo = { sid: id, title: nameOf(id), mins: 0 }; S.screen = \"memo\"; render(); setTimeout(() => { const t = document.getElementById(\"memoText\"); t && t.focus(); }, 50); },\n  closeMemo() { S.memo = null; S.screen = S.memoBack || null; S.memoBack = null; render(); },\n  saveMemo() {\n    const text = (document.getElementById(\"memoText\") || {}).value || \"\";\n    const review = (document.getElementById(\"memoReview\") || {}).checked;\n    const m = S.memo, key = todayKey();\n    if (text.trim()) {\n      (data.notes[key] = data.notes[key] || []).push({ id: newId(), sid: m.sid, text: text.trim(), at: new Date().toISOString() });\n      if (review) data.reviews.push({ id: newId(), title: `${m.title} · ${text.trim().slice(0, 40)}`, base: key, steps: [1, 3, 7], done: [] });\n      save(review ? \"메모 저장 · 복습 알림 만들었어요\" : \"메모를 저장했어요\");\n    }\n    S.memo = null; S.screen = S.memoBack || null; S.memoBack = null; render();\n  },\n  evScope(el) {\n    const v = el.dataset.v; S.edit.scope = v;\n    S.edit.ev.date = v === \"once\" ? S.edit.occDate : S.edit.seriesDate;\n    render();\n  },\n  evExamR(el) { const a = S.edit.ev.examRoutines = S.edit.ev.examRoutines || []; const i = a.indexOf(el.dataset.id); i >= 0 ? a.splice(i, 1) : a.push(el.dataset.id); render(); },\n  workDay(el) { const a = data.settings.workDays; const d = +el.dataset.d; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); save(\"저장했어요\"); render(); },\n  openPlan(el) { S.planWeek = +(el.dataset.w || 1); S.move = null; S.screen = \"plan\"; render(); window.scrollTo(0, 0); },\n  planWeek(el) { S.planWeek = +el.dataset.w; S.move = null; render(); },\n  pickMove(el) { S.move = { id: el.dataset.id, kind: el.dataset.kind, from: el.dataset.key, to: el.dataset.key, time: null }; render(); },\n  moveTo(el) { const t = document.getElementById(\"moveTime\"); if (t) S.move.time = t.value; S.move.to = el.dataset.key; render(); },\n  cancelMove() { S.move = null; render(); },\n  applyMove() { applyMove(); },\n  resumeRoutine(el) { const r = data.routines.find((x) => x.id === el.dataset.id); if (!r) return; r.paused = false; r.pausedUntil = \"\"; save(\"루틴을 다시 시작해요\"); render(); },\n  moveStudy(el) { moveStudyToTomorrow(el.dataset.id, el.dataset.start); render(); },\n  skipStudy(el) { const list = doneList(todayKey()); if (!list.includes(\"skip:\" + el.dataset.id)) list.push(\"skip:\" + el.dataset.id); save(\"건너뛰었어요\"); render(); },\n  // 일정 편집\n  evCat(el) { S.edit.ev.cat = el.dataset.cat; render(); },\n  evRepeat(el) {\n    const ev = S.edit.ev; ev.repeat.type = el.dataset.v;\n    if ((ev.repeat.type === \"weekly\" || ev.repeat.type === \"biweekly\") && !ev.repeat.days.length) ev.repeat.days = [parseYmd(ev.date).getDay()];\n    render();\n  },\n  evDay(el) { const d = +el.dataset.d, a = S.edit.ev.repeat.days; const i = a.indexOf(d); i >= 0 ? a.splice(i, 1) : a.push(d); render(); },\n  addAlert() {\n    const n = parseInt((document.getElementById(\"alertNum\") || {}).value, 10);\n    const unit = (document.getElementById(\"alertUnit\") || {}).value;\n    if (!n || n < 1) { toast(\"숫자를 넣어주세요\"); return; }\n    const m = n * (unit === \"day\" ? 1440 : unit === \"hour\" ? 60 : 1);\n    if (m > 60 * 24 * 60) { toast(\"60일 전까지만 돼요\"); return; }\n    const a = S.edit.ev.alerts; if (!a.includes(m)) a.push(m); a.sort((x, y) => y - x);\n    render(); toast(`${Core.alertLabel(m, S.edit.ev.allDay)} 알림을 넣었어요`);\n  },\n  evAlert(el) { const m = +el.dataset.m, a = S.edit.ev.alerts; const i = a.indexOf(m); i >= 0 ? a.splice(i, 1) : a.push(m); a.sort((x, y) => y - x); render(); },\n  quickFill() {\n    const q = document.getElementById(\"quick\"); if (!q || !q.value.trim()) return;\n    const r = parseQuick(q.value);\n    Object.assign(S.edit.ev, r);\n    if (r.start) S.edit.prevStart = r.start;\n    const ev = S.edit.ev;\n    render();\n    const out = document.getElementById(\"quickOut\");\n    if (out) out.textContent = `→ ${dateLabel(parseYmd(ev.date))} ${ev.allDay ? \"\" : ev.start} · ${ev.title || \"(제목 없음)\"}${r.alerts ? ` · ${r.alerts[0]}분 전 알림` : \"\"}로 채웠어요`;\n  },\n  saveEvent() {\n    const ev = S.edit.ev;\n    ev.title = (ev.title || \"\").trim();\n    if (!ev.title) return err(\"제목을 입력해 주세요.\");\n    if (!ev.date) return err(\"날짜를 골라 주세요.\");\n    if (!ev.allDay && !ev.start) return err(\"시작 시간을 골라 주세요.\");\n    if (!ev.allDay && ev.end && ev.end <= ev.start) return err(\"종료 시간이 시작보다 늦어야 해요.\");\n    if ((ev.repeat.type === \"weekly\" || ev.repeat.type === \"biweekly\") && !ev.repeat.days.length) return err(\"반복할 요일을 골라 주세요.\");\n    if (ev.repeat.until && ev.repeat.until < ev.date) return err(\"반복 끝나는 날이 시작일보다 늦어야 해요.\");\n    if (ev.endDate && ev.endDate < ev.date) ev.endDate = \"\";\n    if (ev.repeat.type !== \"weekly\" && ev.repeat.type !== \"biweekly\") ev.repeat.days = [];\n    if (ev.cat === \"exam\" && ev.examGoalMin && !ev.examFrom) ev.examFrom = todayKey();\n    if (S.edit.scope === \"once\" && ev.id) {\n      // 반복 일정의 이날만 바꾸기: 원래 날은 건너뛰고 따로 한 번짜리 일정을 만듦\n      const real = data.events.find((x) => x.id === ev.id);\n      if (real) { real.skip = real.skip || []; if (!real.skip.includes(S.edit.occDate)) real.skip.push(S.edit.occDate); }\n      const once = { ...ev, id: newId(), parent: ev.id, repeat: { type: \"none\", days: [], until: \"\" }, skip: [] };\n      data.events.push(once);\n      S.screen = null; S.edit = null; save(\"이날만 바꿨어요\"); render(); return;\n    }\n    if (ev.id) { const i = data.events.findIndex((x) => x.id === ev.id); data.events[i] = ev; }\n    else { ev.id = newId(); data.events.push(ev); }\n    S.screen = null; S.edit = null; save(\"일정을 저장했어요\"); render();\n  },\n  delEvent() {\n    if (!S.confirmDel) { S.confirmDel = true; render(); setTimeout(() => { if (S.confirmDel) { S.confirmDel = false; if (S.screen === \"editor\") render(); } }, 3000); return; }\n    data.events = data.events.filter((x) => x.id !== S.edit.ev.id);\n    S.screen = null; S.edit = null; S.confirmDel = false; save(\"일정을 삭제했어요\"); render();\n  },\n  dupEvent() {\n    const copy = JSON.parse(JSON.stringify(S.edit.ev));\n    copy.id = null; copy.skip = [];\n    if (S.edit.occDate) copy.date = S.edit.occDate;\n    openEditor(copy); toast(\"복사했어요 · 고쳐서 저장하세요\");\n  },\n  skipOnce() {\n    const { ev, occDate } = S.edit;\n    const real = data.events.find((x) => x.id === ev.id); if (!real) return;\n    real.skip = real.skip || []; if (!real.skip.includes(occDate)) real.skip.push(occDate);\n    S.screen = null; S.edit = null; save(\"이날만 건너뛰었어요\"); render();\n  },\n  // 리포트\n  reportMode(el) { S.reportMode = el.dataset.m; render(); },\n  // 타이머\n  startTimer(el) { S.timerPick = el.dataset.id || null; S.timerMode = \"focus\"; S.screen = \"timer\"; render(); },\n  timerPick(el) { S.timerPick = el.dataset.id || null; render(); },\n  timerMode(el) { if (data.timer) return; S.timerMode = el.dataset.m; render(); },\n  timerToggle() {\n    const t = data.timer, st = data.settings;\n    if (!t) {\n      const mode = S.timerMode;\n      data.timer = { routineId: mode === \"break\" ? null : S.timerPick, title: mode === \"break\" ? \"휴식\" : S.timerPick ? nameOf(S.timerPick) : \"자유 공부\", mode, planMin: mode === \"break\" ? st.breakMin : mode === \"free\" ? 0 : st.focusMin, startedAt: Date.now(), elapsedBefore: 0, running: true };\n    } else if (t.running) { t.elapsedBefore = timerElapsed(t); t.running = false; }\n    else { t.startedAt = Date.now(); t.running = true; }\n    if (data.timer.mode === \"free\") data.timer.planMin = 0;\n    saveTimer(); render();\n  },\n  timerReset() { data.timer = null; saveTimer(); render(); },\n  timerDone() {\n    const t = data.timer;\n    if (!t) { toast(\"먼저 시작을 눌러요\"); return; }\n    const mins = Math.round(timerElapsed(t) / 60);\n    const key = todayKey();\n    if (t.mode !== \"break\" && mins > 0) {\n      const id = t.routineId || \"free\";\n      const log = dayLog(key);\n      log[id] = (log[id] || 0) + mins;\n      if (t.routineId) {\n        const r = data.routines.find((x) => x.id === t.routineId);\n        if (r && log[id] >= r.dur && !isDone(key, r.id)) doneList(key).push(r.id);\n      }\n      if (t.mode === \"focus\" && mins >= t.planMin - 1) { data.pomo = data.pomo || {}; data.pomo[key] = (data.pomo[key] || 0) + 1; }\n      toast(`${mins}분 기록했어요`);\n    } else if (t.mode === \"break\") toast(\"휴식 끝! 다시 집중해요\");\n    else toast(\"1분 미만은 기록하지 않아요\");\n    const nextMode = t.mode === \"focus\" ? \"break\" : \"focus\";\n    S.timerPick = t.routineId || S.timerPick;\n    data.timer = null; S.timerMode = nextMode;\n    saveTimer();\n    if (t.mode !== \"break\" && mins > 0) { S.memo = { sid: t.routineId || \"free\", title: t.title, mins }; S.memoBack = \"timer\"; S.screen = \"memo\"; }\n    render();\n  },\n};\n\n// 입력값 반영 (다시 그리지 않아도 되는 것은 그대로 둠)\nfunction onInput(el, final) {\n  const k = el.dataset.in;\n  const v = el.type === \"checkbox\" ? el.checked : el.value;\n  if (k === \"todoText\") S.todoText = v;\n  else if (k === \"todoDue\") S.todoDue = v;\n  else if (k === \"search\") { S.search = v; const box = document.getElementById(\"searchRes\"); if (box) { const tmp = document.createElement(\"div\"); tmp.innerHTML = viewSearch(); box.innerHTML = tmp.querySelector(\"#searchRes\").innerHTML; } }\n  else if (k === \"quick\") { /* 채우기 누를 때 처리 */ }\n  else if (k === \"exMinPick\") { if (final) { S.exMinPick = +v; render(); } }\n  else if (k === \"exMin\") {\n    if (final) { const key = todayKey(); (data.exMin[key] = data.exMin[key] || {})[el.dataset.id] = +v; saveSoon(\"운동 시간을 고쳤어요\"); }\n  }\n  else if (k.startsWith(\"retro.\")) {\n    const w = el.dataset.week; const r = data.retros[w] = data.retros[w] || {};\n    r[k.slice(6)] = v;\n    if (final) saveSoon(\"회고를 저장했어요\");\n  }\n  else if (k.startsWith(\"r.\")) {\n    const f = k.slice(2);\n    S.routine[f] = f === \"dur\" || f === \"alertMin\" || f === \"weeklyGoalMin\" ? +v : v;\n    if (f === \"paused\" && final) { if (!v) S.routine.pausedUntil = \"\"; render(); }\n    if (f === \"timed\" && final) { S.routine.start = v ? (S.routine._lastStart || \"20:00\") : \"\"; if (!v) S.routine._lastStart = S.routine.start || \"20:00\"; delete S.routine.timed; render(); }\n  } else if (k.startsWith(\"ev.\")) {\n    const f = k.slice(3), ev = S.edit.ev;\n    if (f === \"until\") ev.repeat.until = v; else if (f === \"travelMin\" || f === \"examGoalMin\") ev[f] = +v; else ev[f] = v;\n    if (final && f === \"endDate\" && v && v < ev.date) { ev.endDate = \"\"; toast(\"끝나는 날은 시작 날짜보다 뒤여야 해요\"); render(); return; }\n    if (final && f === \"date\" && ev.endDate && ev.endDate < v) { ev.endDate = \"\"; render(); return; }\n    // 시간·날짜 휠을 돌리는 중에도 change가 계속 와서, 화면 전체를 다시 그리면 휠이 닫혀버림 → 필요한 부분만 바꿈\n    if (final && f === \"alertTime\") { const h = document.getElementById(\"alertHint\"); if (h) h.textContent = v || \"09:00\"; return; }\n    if (final && [\"allDay\", \"date\", \"start\", \"end\"].includes(f)) {\n      if (f === \"start\") {\n        // 시작을 옮기면 길이는 그대로 두고 종료도 같이 옮김\n        const prev = S.edit.prevStart || v;\n        const len = ev.end ? toMin(ev.end) - toMin(prev) : 0;\n        if (ev.end) ev.end = fromMin(Math.min(toMin(v) + (len > 0 ? len : 60), 23 * 60 + 59));\n        S.edit.prevStart = v;\n      }\n      if (f === \"allDay\") { ev.alerts = v ? (ev.alerts.filter((m) => m % 1440 === 0).length ? ev.alerts.filter((m) => m % 1440 === 0) : [0]) : [10]; render(); } else { const c = document.getElementById(\"conflict\"); if (c) c.innerHTML = conflictHtml(); if (f === \"start\" && ev.end) { const e = document.querySelector('[data-in=\"ev.end\"]'); if (e && e !== el) e.value = ev.end; } }\n    }\n  } else if (k.startsWith(\"device.\") && final) {\n    device[k.slice(7)] = el.type === \"checkbox\" ? v : String(v).trim() || device.name;\n    saveDevice(); toast(\"저장했어요\");\n  } else if (k.startsWith(\"set.\") && final) {\n    const f = k.slice(4);\n    data.settings[f] = el.type === \"checkbox\" ? v : [\"goalMin\", \"focusMin\", \"breakMin\", \"commuteMin\", \"exWeeklyGoal\"].includes(f) ? +v : v;\n    if (f === \"workOn\" || f === \"exWeeklyGoal\") render();\n    if (f === \"sleepTime\" && (v === \"00:00\" || !v)) data.settings.sleepTime = \"24:00\";\n    if (f === \"useDaljam\") {\n      if (v && BOOT.daljam) { data.settings.wakeTime = BOOT.daljam.wake; data.settings.sleepTime = BOOT.daljam.sleep; }\n      render();\n    }\n    if (el.type === \"checkbox\") save(\"저장했어요\"); else saveSoon(\"저장했어요\");\n  }\n}\n\ndocument.addEventListener(\"click\", (e) => {\n  const el = e.target.closest(\"[data-a]\");\n  if (!el || el.disabled) return;\n  const fn = A[el.dataset.a];\n  if (fn) { e.preventDefault(); fn(el); }\n});\ndocument.addEventListener(\"input\", (e) => { if (e.target.dataset && e.target.dataset.in) onInput(e.target, false); });\ndocument.addEventListener(\"change\", (e) => { if (e.target.dataset && e.target.dataset.in) onInput(e.target, true); });\ndocument.addEventListener(\"keydown\", (e) => {\n  if (e.key !== \"Enter\") return;\n  const k = e.target.dataset && e.target.dataset.in;\n  if (k === \"quick\") { e.preventDefault(); A.quickFill(); }\n  if (k === \"todoText\") { e.preventDefault(); A.addTodo(); }\n});\n// 앱을 떠날 때 기다리던 저장이 있으면 바로 보냄\ndocument.addEventListener(\"visibilitychange\", () => { if (document.visibilityState === \"hidden\" && saveSoonT) save(); });\n// 1분마다 오늘 화면 갱신 (지금/다음)\nsetInterval(() => { if (!S.screen && (S.tab === \"today\")) render(); }, 60000);\n\nrender();\nif (BOOT.toast) setTimeout(() => toast(BOOT.toast), 300);\n";

const C = haruCore();

// ---------- 파일 위치 ----------
const fmL = FileManager.local();
let fmC, usingCloud = true;
try { fmC = FileManager.iCloud(); fmC.documentsDirectory(); }
catch (e) { fmC = fmL; usingCloud = false; }
const cloudDir = fmC.joinPath(fmC.documentsDirectory(), "Haru");
const backupDir = fmC.joinPath(cloudDir, "backups");
const localDir = fmL.joinPath(fmL.documentsDirectory(), "Haru");
for (const [fm, dir] of [[fmC, cloudDir], [fmC, backupDir], [fmL, localDir]]) {
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
}
const DATA_PATH = fmC.joinPath(cloudDir, "data.json");
const DEVICE_PATH = fmL.joinPath(localDir, "device.json");

async function readCloud(path) {
  if (usingCloud && !fmC.isFileDownloaded(path)) await fmC.downloadFileFromiCloud(path);
  return fmC.readString(path);
}

// 데이터에 실제 내용이 있는지 (빈 데이터로 덮어쓰기 방지용)
function hasContent(d) {
  return !!d && ((d.events || []).length + (d.routines || []).length + (d.todos || []).length + Object.keys(d.study || {}).length) > 0;
}
let lastLoadFailed = false;

// 가장 최근의 내용 있는 백업
async function newestBackup() {
  for (const name of listBackups()) {
    try {
      const d = JSON.parse(await readCloud(fmC.joinPath(backupDir, name)));
      if (hasContent(d)) return { name, data: C.normalize(d) };
    } catch (_) {}
  }
  return null;
}

async function loadData() {
  lastLoadFailed = false;
  if (!fmC.fileExists(DATA_PATH)) {
    // 파일이 안 보이는데 백업이 있으면 (iCloud가 아직 안 내려받은 경우 등) 백업에서 불러옴
    const b = await newestBackup();
    if (b) { lastLoadFailed = true; return b.data; }
    return C.emptyData();
  }
  try {
    return C.normalize(JSON.parse(await readCloud(DATA_PATH)));
  } catch (e) {
    lastLoadFailed = true;
    try { fmC.copy(DATA_PATH, fmC.joinPath(cloudDir, `data-broken-${Date.now()}.json`)); } catch (_) {}
    const b = await newestBackup();
    if (!config.runsInWidget && config.runsInApp !== false && !(args.queryParameters || {}).bg) {
      const a = new Alert();
      a.title = "데이터를 읽지 못했어요";
      a.message = b ? `iCloud 파일을 읽지 못해 ${b.name.replace(".json", "")} 백업을 불러왔어요. 원래 파일은 따로 보관했어요.` : "원래 파일은 따로 보관했어요. 설정 › 백업에서 복원할 수 있어요.";
      a.addAction("확인");
      await a.present();
    }
    return b ? b.data : C.emptyData();
  }
}

// 저장 전에 지금 파일을 백업하고, 빈 데이터로 내용 있는 파일을 덮어쓰지 않음
function saveData(data, device, force, reason) {
  let current = null;
  try { if (fmC.fileExists(DATA_PATH) && (!usingCloud || fmC.isFileDownloaded(DATA_PATH))) current = JSON.parse(fmC.readString(DATA_PATH)); } catch (_) {}
  if (!force && !hasContent(data) && (hasContent(current) || lastLoadFailed)) {
    try { fmC.writeString(fmC.joinPath(cloudDir, `data-blocked-${Date.now()}.json`), JSON.stringify(data)); } catch (_) {}
    console.log("빈 데이터 저장을 막았어요");
    return false;
  }
  if (hasContent(current)) { snapshot(current); trashRemoved(current, data, device, reason || "save"); }
  data.meta.updatedAt = new Date().toISOString();
  data.meta.updatedBy = device.name;
  fmC.writeString(DATA_PATH, JSON.stringify(data));
  return true;
}

// ---------- 최근 삭제 (휴지통) ----------
// 저장할 때 파일에서 빠지는 일정·루틴·할 일을 30일 동안 따로 보관 → 실수든 오류든 되돌릴 수 있음
const TRASH_PATH = fmC.joinPath(cloudDir, "trash.json");
function readTrash() {
  try { if (fmC.fileExists(TRASH_PATH) && (!usingCloud || fmC.isFileDownloaded(TRASH_PATH))) return JSON.parse(fmC.readString(TRASH_PATH)) || []; } catch (_) {}
  return [];
}
function writeTrash(list) {
  const cut = Date.now() - 30 * 86400000;
  try { fmC.writeString(TRASH_PATH, JSON.stringify(list.filter((x) => new Date(x.at).getTime() > cut).slice(-200))); } catch (_) {}
}
function trashRemoved(before, after, device, reason) {
  const out = [];
  for (const kind of ["events", "routines", "todos"]) {
    const keep = new Set((after[kind] || []).map((x) => x.id));
    for (const item of before[kind] || []) if (!keep.has(item.id)) out.push({ kind, item, at: new Date().toISOString(), by: device.name, reason, v: VERSION });
  }
  if (out.length) writeTrash(readTrash().concat(out));
}

// 백업: 덮어쓰기 직전 내용을 1시간에 하나씩, 최근 72개 보관 (빈 데이터는 백업 안 함)
function snapshot(d) {
  try {
    const now = new Date();
    const name = `${C.ymd(now)}-${C.pad(now.getHours())}.json`;
    const path = fmC.joinPath(backupDir, name);
    if (!fmC.fileExists(path)) fmC.writeString(path, JSON.stringify(d));
    const files = fmC.listContents(backupDir).filter((f) => f.endsWith(".json")).sort();
    while (files.length > 72) fmC.remove(fmC.joinPath(backupDir, files.shift()));
  } catch (_) {}
}

// 설정 화면용: 최근 백업 10개와 각각 들어 있는 개수
function backupInfo() {
  return listBackups().slice(0, 10).map((name) => {
    const info = { name, events: 0, routines: 0, todos: 0, ok: false };
    try {
      const path = fmC.joinPath(backupDir, name);
      if (!usingCloud || fmC.isFileDownloaded(path)) {
        const d = JSON.parse(fmC.readString(path));
        info.events = (d.events || []).length; info.routines = (d.routines || []).length; info.todos = (d.todos || []).length; info.ok = true;
      }
    } catch (_) {}
    return info;
  });
}
function listBackups() {
  try { return fmC.listContents(backupDir).filter((f) => f.endsWith(".json")).sort().reverse(); }
  catch (_) { return []; }
}

function loadDevice() {
  const def = { name: Device.isPad() ? "아이패드" : "아이폰", notify: true, wrapup: true };
  if (!fmL.fileExists(DEVICE_PATH)) return def;
  try { return { ...def, ...JSON.parse(fmL.readString(DEVICE_PATH)) }; } catch (_) { return def; }
}
function saveDevice(device) { fmL.writeString(DEVICE_PATH, JSON.stringify(device)); }

// ---------- 달잠 연동 ----------
// 같은 기기 Scriptable 달잠이 Keychain에 저장한 수면 계획을 읽기만 함 (달잠 데이터는 바꾸지 않음)
function readDaljamPlan() {
  try {
    const k = "daljam.personal.v1.plan";
    if (!Keychain.contains(k)) return null;
    const p = JSON.parse(Keychain.get(k)) || {};
    const wake = p.wake || "08:00";
    const target = Number(p.target) || 480, buffer = Number(p.buffer) || 15;
    const bedMin = (((C.toMin(wake) - target - buffer) % 1440) + 1440) % 1440;
    return { wake, sleep: bedMin === 0 ? "24:00" : C.fromMin(bedMin), targetMin: target };
  } catch (_) { return null; }
}
// 달잠(Scriptable) 출근 기록에서 휴무로 표시한 날 읽기 (오늘~7일)
function readDaljamOff(data) {
  try {
    const off = {};
    for (let i = 0; i < 8; i++) {
      const key = C.ymd(C.addDays(new Date(), i));
      const k = "daljam.personal.v1.work." + key;
      if (Keychain.contains(k)) { const r = JSON.parse(Keychain.get(k)); if (r && r.off === true) off[key] = true; }
    }
    data.workOff = off;
  } catch (_) {}
}
// '달잠 따라가기'가 켜져 있으면 하루의 기상·취침 시각을 달잠 계획에 맞춤
function syncDaljam(data, device) {
  const dj = readDaljamPlan();
  readDaljamOff(data);
  if (!dj || data.settings.useDaljam !== true) return dj; // 직접 켰을 때만 따라감
  if (data.settings.wakeTime !== dj.wake || data.settings.sleepTime !== dj.sleep) {
    data.settings.wakeTime = dj.wake;
    data.settings.sleepTime = dj.sleep;
    saveData(data, device, false, "달잠 연동");
  }
  return dj;
}

// ---------- 알림 ----------
// 앞으로 7일 치를 가까운 순서로 최대 60개 예약 (iOS 한도 64개)
function buildNotifications(data, device) {
  const out = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const day = C.addDays(now, i);
    const key = C.ymd(day);
    for (const it of C.itemsForDate(data, day)) {
      if (it.done || it.skipped) continue;
      const base = C.parseYmd(key);
      if (it.kind === "event") {
        const startAt = new Date(base);
        // 하루 종일 일정은 '알림 시각'(기본 09:00)을 기준으로 당일·며칠 전에 알림
        if (it.allDay) startAt.setHours(0, C.toMin(it.src.alertTime || "09:00"), 0, 0); else startAt.setHours(0, it.startMin, 0, 0);
        for (const m of it.src.alerts || []) {
          const at = new Date(startAt.getTime() - m * 60000);
          if (at <= now) continue;
          const when = it.allDay ? (m === 0 ? "오늘" : m % 1440 === 0 ? `${m / 1440}일 뒤` : `${C.fmtDur(m)} 뒤`) : m === 0 ? "지금" : m % 1440 === 0 ? `${m / 1440}일 뒤` : `${C.fmtDur(m)} 뒤`;
          out.push({ id: `ev-${it.id}-${key}-${m}`, at, title: it.title, body: it.allDay ? `${when} · 하루 종일` : `${when} ${it.start}${it.place ? " · " + it.place : ""}`, snooze: m > 0 });
        }
        // 이동 시간이 있으면 출발 알림
        if (!it.allDay && it.src.travelMin > 0) {
          const at = new Date(startAt.getTime() - it.src.travelMin * 60000);
          if (at > now) out.push({ id: `go-${it.id}-${key}`, at, title: `출발할 시간이에요 · ${it.title}`, body: `${it.start} 시작${it.place ? " · " + it.place : ""} · 이동 ${it.src.travelMin}분`, snooze: true });
        }
      } else {
        if (it.allDay) continue; // 시간 안 정한 운동은 알림 없음
        const m = it.src.alertMin ?? 5;
        if (m < 0) continue;
        const at = new Date(base); at.setHours(0, it.startMin - m, 0, 0);
        if (at <= now) continue;
        const ex = it.kind === "exercise";
        out.push({ id: `${ex ? "ex" : "st"}-${it.id}-${key}`, at, title: ex ? `${it.title} 할 시간이에요 💪` : `${it.title} 시작할 시간이에요`, body: `${it.start} · ${C.fmtDur(it.dur)}${m ? ` · ${m}분 뒤 시작` : ""}`, doneId: it.id, doneKey: key, snooze: true, url: ex ? "exercise" : "study" });
      }
    }
    // 복습 알림
    if (data.settings.reviewOn) {
      const due = C.reviewsDue(data, key).filter((r) => r.due === key || i === 0);
      const at = new Date(day); at.setHours(0, C.toMin(data.settings.reviewTime), 0, 0);
      if (due.length && at > now) out.push({ id: `rv-${key}`, at, title: `복습할 것 ${due.length}개`, body: due.slice(0, 3).map((r) => r.title).join(", "), url: "study" });
    }
    // 하루 마무리 알림 (일요일엔 주간 회고도)
    if (data.settings.wrapupOn && device.wrapup !== false) {
      const at = new Date(day); const wm = C.toMin(data.settings.wrapupTime);
      at.setHours(0, wm, 0, 0);
      if (at > now) {
        const sun = day.getDay() === 0;
        out.push({ id: `wrap-${key}`, at, title: sun ? "하루 마무리 · 주간 회고" : "하루 마무리", body: sun ? "이번 주를 돌아보고 다음 주 계획을 확인해요." : "오늘 한 일을 확인하고 못 끝낸 일을 내일로 넘겨요.", url: "wrapup" });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 60);
}

// 바뀐 알림만 다시 예약 (전부 지우고 다시 넣지 않음 → 빠르고, 중간에 닫혀도 안전)
const sigOf = (x) => `${x.at.getTime()}|${x.title}|${x.body}|${x.doneId || ""}|${x.snooze ? 1 : 0}|${x.url || ""}`;
async function rescheduleNotifications(data, device) {
  try {
    const pending = await Notification.allPending();
    const isOurs = (id) => id && id !== "haru-timer" && !String(id).startsWith("snooze-");
    const list = device.notify ? buildNotifications(data, device) : [];
    const want = new Map(list.map((x) => [x.id, sigOf(x)]));
    const prev = device.notifSigs || {};
    const pendingIds = new Set(pending.map((n) => n.identifier));
    // 필요 없어진 것, 내용이 바뀐 것 지우기
    const remove = pending.map((n) => n.identifier).filter((id) => isOurs(id) && (!want.has(id) || prev[id] !== want.get(id)));
    if (remove.length) await Notification.removePending(remove);
    const sigs = {};
    for (const x of list) {
      const sig = want.get(x.id);
      if (pendingIds.has(x.id) && prev[x.id] === sig) { sigs[x.id] = sig; continue; } // 그대로면 건너뜀
      const n = new Notification();
      n.identifier = x.id;
      n.title = x.title;
      n.body = x.body;
      n.threadIdentifier = "haru";
      n.sound = "default";
      n.setTriggerDate(x.at);
      n.openURL = runURL(x.url ? { open: x.url } : null);
      addNotifActions(n, x);
      await n.schedule();
      sigs[x.id] = sig;
    }
    device.notifSigs = sigs;
    device.lastSchedule = Date.now();
    saveDevice(device);
    return list.length;
  } catch (e) {
    console.log("알림 예약 실패: " + e);
    return -1;
  }
}

// 하루를 여는 주소에 값 붙이기 ('?'가 이미 있으면 '&'로 이어 붙임)
function runURL(params) {
  const base = URLScheme.forRunningScript();
  const qs = Object.entries(params || {}).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return qs ? base + (base.includes("?") ? "&" : "?") + qs : base;
}
// 알림 버튼: 공부는 "완료"·"10분 뒤", 일정은 "10분 뒤"
function actionURL(params) { return runURL(params); }
function addNotifActions(n, x) {
  try {
    if (x.doneId) n.addAction("완료", actionURL({ act: "done", id: x.doneId, key: x.doneKey }));
    if (x.snooze) n.addAction("10분 뒤 다시", actionURL({ act: "snooze", t: x.title, b: x.body, id: x.doneId || "", key: x.doneKey || "" }));
  } catch (_) {}
}

async function scheduleTimerNotification(timer, device) {
  await Notification.removePending(["haru-timer"]);
  if (!timer || !timer.running || !device.notify) return;
  const at = new Date(timer.startedAt + timer.planMin * 60000 - (timer.elapsedBefore || 0) * 1000);
  if (at <= new Date()) return;
  const n = new Notification();
  n.identifier = "haru-timer";
  n.title = timer.mode === "break" ? "휴식 끝!" : "집중 시간 끝!";
  n.body = timer.mode === "break" ? "다시 공부를 시작해요." : `${timer.title} · ${timer.planMin}분 완료. 잠깐 쉬어요.`;
  n.sound = "default";
  n.setTriggerDate(at);
  n.openURL = runURL({ open: "timer" });
  await n.schedule();
}

// ---------- 위젯 ----------
function addLine(stack, text, size, color, bold) {
  const t = stack.addText(text);
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  return t;
}

function buildWidget(data) {
  const fam = config.widgetFamily || "medium";
  const now = new Date();
  const items = C.itemsForDate(data, now);
  const { current, next } = C.nowAndNext(items, now);
  const st = C.dayStudy(data, now);
  const goal = data.settings.goalMin || 120;
  const pct = Math.min(100, Math.round((st.minutes / goal) * 100));
  const w = new ListWidget();
  const dark = Color.dynamic(new Color("#16181d"), new Color("#f1f3f7"));
  const sub = Color.dynamic(new Color("#5b6170"), new Color("#9aa1ad"));
  w.url = URLScheme.forRunningScript();
  const nextChange = [current && current.endMin, next && next.startMin].filter((x) => x != null).sort((a, b) => a - b)[0];
  const refresh = new Date(now.getTime() + 15 * 60000);
  if (nextChange != null) { const t = new Date(now); t.setHours(0, nextChange, 0, 0); if (t > now && t < refresh) refresh.setTime(t.getTime() + 1000); }
  w.refreshAfterDate = refresh;

  if (fam === "accessoryInline") {
    w.addText(next ? `다음 ${next.title} ${next.start}` : current ? `지금 ${current.title}` : "오늘 남은 일 없음");
    return w;
  }
  if (fam === "accessoryCircular") {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    addLine(s, `${pct}%`, 16, Color.white(), true).centerAlignText();
    addLine(s, "공부", 10, Color.white(), false).centerAlignText();
    return w;
  }
  if (fam === "accessoryRectangular") {
    const it = current || next;
    addLine(w, current ? "지금" : "다음", 11, Color.white(), false);
    addLine(w, it ? it.title : "남은 일 없음", 15, Color.white(), true);
    addLine(w, it ? `${it.start}${it.end ? "–" + it.end : ""}` : `공부 ${C.fmtHM(st.minutes)}`, 11, Color.white(), false);
    return w;
  }

  w.backgroundColor = Color.dynamic(Color.white(), new Color("#1a1d24"));
  w.setPadding(14, 14, 14, 14);
  if (fam === "small") {
    const it = current || next;
    addLine(w, current ? "지금" : "다음", 12, new Color("#2563eb"), true);
    w.addSpacer(4);
    addLine(w, it ? it.title : "남은 일 없음", 17, dark, true).lineLimit = 2;
    if (it) addLine(w, current ? `~${it.end}` : `${it.start}`, 12, sub, false);
    w.addSpacer();
    const n2 = current && next ? `다음 · ${next.title} ${next.start}` : `공부 ${C.fmtHM(st.minutes)} / ${C.fmtHM(goal)}`;
    addLine(w, n2, 11, sub, false);
    return w;
  }
  // medium / large
  const head = w.addStack();
  addLine(head, "오늘 남은 일", 12, sub, true);
  head.addSpacer();
  addLine(head, `공부 ${pct}%`, 12, new Color("#059669"), true);
  w.addSpacer(6);
  const n = nowMin();
  const left = items.filter((it) => !it.done && !it.skipped && (it.allDay || Math.max(it.endMin, it.startMin + 1) > n));
  const max = fam === "large" ? 9 : 3;
  if (!left.length) addLine(w, "오늘 일정을 모두 마쳤어요", 14, dark, false);
  for (const it of left.slice(0, max)) {
    const row = w.addStack(); row.centerAlignContent(); row.spacing = 8;
    const bar = row.addStack(); bar.size = new Size(3, 16); bar.backgroundColor = new Color(it.c); bar.cornerRadius = 2;
    const tm = addLine(row, it.allDay ? (it.kind === "exercise" ? "언제든" : "종일") : it.start, 13, sub, false); tm.font = Font.regularMonospacedSystemFont(13);
    addLine(row, it.title, 13, dark, false);
    w.addSpacer(4);
  }
  w.addSpacer();
  const dd = C.upcomingDdays(data, now)[0];
  if (dd) addLine(w, `${dd.title} ${dd.n === 0 ? "D-day" : "D-" + dd.n}`, 11, new Color("#b91c1c"), true);
  return w;
  function nowMin() { return now.getHours() * 60 + now.getMinutes(); }
}

// ---------- CSV 내보내기 ----------
function csv(rows) {
  return "\ufeff" + rows.map((r) => r.map((v) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(",")).join("\n");
}
async function exportCSV(data) {
  const name = (id) => (data.routines.find((r) => r.id === id) || data.events.find((e) => e.id === id) || { subject: id === "free" ? "자유 공부" : "기타" });
  const label = (id) => { const x = name(id); return x.subject || x.title; };
  const study = [["날짜", "과목", "공부 시간(분)", "완료", "메모"]];
  for (const key of Object.keys(data.study).sort()) {
    const log = data.study[key];
    for (const [id, m] of Object.entries(log)) {
      if (id.startsWith("auto:")) continue;
      const memo = (data.notes[key] || []).filter((n) => n.sid === id).map((n) => n.text).join(" / ");
      study.push([key, label(id), m, (data.done[key] || []).includes(id) ? "O" : "", memo]);
    }
  }
  const events = [["제목", "분류", "날짜", "끝나는 날", "시작", "종료", "하루 종일", "반복", "장소", "메모"]];
  for (const e of data.events) events.push([e.title, (C.CATS[e.cat] || {}).name || "", e.date, e.endDate || "", e.allDay ? "" : e.start, e.allDay ? "" : e.end || "", e.allDay ? "O" : "", C.repeatLabel(e), e.place, e.memo]);
  const ex = [["날짜", "운동", "시간(분)", "방법", "메모"]];
  const dates = new Set([...Object.keys(data.done), ...Object.keys(data.exLog || {})]);
  for (const key of [...dates].sort()) {
    for (const id of data.done[key] || []) { const r = data.routines.find((x) => x.id === id && x.type === "exercise"); if (r) ex.push([key, r.subject, ((data.exMin || {})[key] || {})[id] ?? r.dur, "루틴 체크", ""]); }
    for (const l of (data.exLog || {})[key] || []) ex.push([key, l.name, l.min || "", "바로 기록", l.memo || ""]);
  }
  const todos = [["할 일", "마감", "완료"]];
  for (const t of data.todos) todos.push([t.title, t.due || "", t.done ? "O" : ""]);
  const fm = FileManager.local(), dir = fm.temporaryDirectory(), stamp = C.ymd(new Date());
  const files = [["하루-공부기록", study], ["하루-운동기록", ex], ["하루-일정", events], ["하루-할일", todos]].map(([n, rows]) => {
    const p = fm.joinPath(dir, `${n}-${stamp}.csv`); fm.writeString(p, csv(rows)); return p;
  });
  await ShareSheet.present(files);
}

// ---------- 알림 버튼 처리 ----------
async function handleAction(q, data, device) {
  if (q.act === "done" && q.id && q.key) {
    const list = data.done[q.key] || (data.done[q.key] = []);
    if (!list.includes(q.id)) {
      list.push(q.id);
      const r = data.routines.find((x) => x.id === q.id);
      const log = data.study[q.key] || (data.study[q.key] = {});
      if (r && r.type !== "exercise" && (log[q.id] || 0) < r.dur) { log["auto:" + q.id] = r.dur - (log[q.id] || 0); log[q.id] = r.dur; }
      saveData(data, device, false, "알림 완료");
    }
    return "완료로 기록했어요 👏";
  }
  if (q.act === "snooze") {
    const n = new Notification();
    n.identifier = "snooze-" + Date.now();
    n.title = q.t || "하루";
    n.body = (q.b || "") + " (10분 미룸)";
    n.sound = "default";
    n.setTriggerDate(new Date(Date.now() + 10 * 60000));
    n.openURL = URLScheme.forRunningScript();
    addNotifActions(n, { title: q.t, body: q.b, doneId: q.id || null, doneKey: q.key || null, snooze: true });
    await n.schedule();
    return "10분 뒤에 다시 알려줄게요";
  }
  return null;
}

// ---------- 자동 업데이트 ----------
const UPDATE_URL = "https://raw.githubusercontent.com/leesw491423-ui/haru/main/haru.js";
function newerThan(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
}
async function checkUpdate(manual, silent) {
  const say = async (title, msg) => {
    if (!manual) return;
    const a = new Alert(); a.title = title; a.message = msg || ""; a.addAction("확인"); await a.present();
  };
  try {
    const req = new Request(UPDATE_URL + "?t=" + Date.now());
    req.timeoutInterval = 6;
    const code = await req.loadString();
    if (req.response.statusCode !== 200) { await say("업데이트 서버에 연결하지 못했어요", `상태 ${req.response.statusCode}`); return false; }
    const m = code.match(/const VERSION = "([\d.]+)"/);
    const looksOk = m && code.includes('const APP = "하루"') && code.trim().endsWith("await main();");
    if (!looksOk) { await say("받은 코드가 올바르지 않아 건너뛰었어요"); return false; }
    if (!newerThan(m[1], VERSION)) { await say("최신 버전이에요", `v${VERSION}`); return false; }
    const fm = FileManager.iCloud().fileExists(module.filename) ? FileManager.iCloud() : FileManager.local();
    fm.writeString(module.filename, code);
    if (silent) return m[1]; // 다음에 열 때 적용
    const n = new Notification();
    n.title = `${APP} v${m[1]}로 업데이트했어요`;
    n.body = "새 버전으로 다시 열어요.";
    await n.schedule();
    Safari.open("scriptable:///run?scriptName=" + encodeURIComponent(Script.name()));
    Script.complete();
    return true;
  } catch (e) {
    await say("업데이트 확인 실패", "인터넷 연결을 확인해 주세요.\n" + e);
    return false;
  }
}

// ---------- 화면 ----------
function buildHTML(data, device, open, toastMsg) {
  const boot = {
    daljam: readDaljamPlan(),
    data, device, open: open || "today", version: VERSION, usingCloud, toast: toastMsg || null,
    backups: backupInfo(),
    trash: readTrash().slice(-30).reverse(),
  };
  const json = JSON.stringify(boot).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html lang="ko"><head>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1">
<style>${PAGE_CSS}</style></head><body>
<div id="app"></div>
<script>const BOOT = ${json};
const Core = (${haruCore.toString()})();
${PAGE_JS}</script>
</body></html>`;
}

async function confirm(title, msg, ok = "확인") {
  const a = new Alert(); a.title = title; a.message = msg || ""; a.addAction(ok); a.addCancelAction("취소");
  return (await a.present()) === 0;
}

// ---------- 실행 ----------
const clone = (x) => JSON.parse(JSON.stringify(x));
// 키 순서와 상관없이 같은 내용이면 같은 문자열
function stableJSON(v) {
  if (Array.isArray(v)) return "[" + v.map(stableJSON).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + stableJSON(v[k])).join(",") + "}";
  return JSON.stringify(v === undefined ? null : v);
}

async function main() {
  const device = loadDevice();
  let data;
  try { data = await loadData(); }
  catch (e) { if (config.runsInApp === false || config.runsInWidget) { Script.complete(); return; } throw e; }
  const q = args.queryParameters || {};

  // 위젯: 그리고 나서, 12시간 넘게 알림 예약이 안 됐으면 다시 예약 시도
  if (config.runsInWidget) {
    Script.setWidget(buildWidget(data));
    if (!device.lastSchedule || Date.now() - device.lastSchedule > 12 * 3600000) {
      try { await rescheduleNotifications(data, device); } catch (_) {}
    }
    Script.complete();
    return;
  }

  // 단축어에서 '실행 시 열기' 없이 돌리면: 화면 없이 알림만 다시 예약
  if (q.bg || config.runsInApp === false) {
    // 화면 없이 실행 (단축어 자동화): 잠금 상태 등으로 실패해도 오류를 내지 않고 조용히 끝냄
    try {
      if (!lastLoadFailed) syncDaljam(data, device);
      const n = lastLoadFailed ? -1 : await rescheduleNotifications(data, device);
      Script.setShortcutOutput(n >= 0 ? `하루 알림 ${n}개 예약` : "하루: 지금은 건너뜀 (다음에 다시 시도)");
    } catch (e) {
      try { Script.setShortcutOutput("하루: 지금은 건너뜀"); } catch (_) {}
    }
    Script.complete();
    return;
  }

  syncDaljam(data, device);
  let toastMsg = null;
  if (q.act) toastMsg = await handleAction(q, data, device);

  // v1 데이터였다면 v2로 저장
  if (!lastLoadFailed && hasContent(data) && fmC.fileExists(DATA_PATH)) {
    try { if ((await readCloud(DATA_PATH)).indexOf('"schema":2') < 0) saveData(data, device, false, "구조 변환"); } catch (_) {}
  }
  let base = clone(data);
  // 알림 예약은 한 번에 하나씩 (겹치면 중복 예약될 수 있음)
  let chain = Promise.resolve();
  const resched = () => (chain = chain.then(() => rescheduleNotifications(data, device)).catch(() => {}));

  const doneR = q.act === "done" ? data.routines.find((r) => r.id === q.id) : null;
  const open = q.open || (doneR ? (doneR.type === "exercise" ? "exercise" : "study") : "today");
  const wv = new WebView();
  // 화면 버튼 → haru://동작 주소 → 여기서 가로채 차례대로 처리
  let resolver = null;
  let isClosed = false;
  const queue = [];
  // 시간 제한이 있는 웹뷰 호출 (화면이 닫힌 뒤엔 응답이 안 올 수 있음)
  // Scriptable에는 setTimeout이 없어서 Timer를 씀
  const evalJS = (code, ms = 4000) => Promise.race([
    wv.evaluateJavaScript(code),
    new Promise((_, rej) => { try { Timer.schedule(ms, false, () => rej(new Error("화면 응답 없음"))); } catch (_) {} }),
  ]);
  wv.shouldAllowRequest = (req) => {
    const url = String(req.url || "");
    if (url.startsWith("haru://")) {
      const action = decodeURIComponent(url.slice("haru://".length));
      const item = { action };
      // 저장 요청이 오는 순간 바로 데이터를 받아둠 → 그 직후 화면을 닫아도 저장됨
      if (action === "save" || action === "timer") item.payload = evalJS("JSON.stringify(window.HARU.data)").catch(() => null);
      if (action === "device") item.payload = evalJS("JSON.stringify(window.HARU.device)").catch(() => null);
      if (resolver) { const r = resolver; resolver = null; r(item); } else queue.push(item);
      return false;
    }
    return true;
  };
  const nextItem = () => queue.length ? Promise.resolve(queue.shift()) : isClosed ? Promise.resolve(null) : new Promise((res) => (resolver = res));
  const pull = async (expr) => JSON.parse(await evalJS(`JSON.stringify(${expr})`));
  const run = async (code) => { if (isClosed) return; try { await evalJS(`(function(){ ${code} })(); 0`, 3000); } catch (_) {} };
  const reload = async (openTab) => { await wv.loadHTML(buildHTML(data, device, openTab)); };

  // 화면 이 기기 변경 + 다른 기기 변경을 합쳐서 저장
  async function mergeSave(reason, payload) {
    let raw = payload ? await payload : null;
    if ((!raw || raw === "null") && !isClosed) raw = await evalJS("JSON.stringify(window.HARU.data)");
    if (!raw || raw === "null") throw new Error("화면의 데이터를 받지 못해 저장하지 못했어요");
    const incoming = C.normalize(JSON.parse(raw));
    let remote = await loadData();
    if (!hasContent(remote) && hasContent(base)) remote = base; // 파일을 못 읽었으면 다른 기기 변경 없음으로 처리
    const merged = C.normalize(C.merge3(base, incoming, remote));
    const changedByOther = stableJSON({ ...merged, meta: null }) !== stableJSON({ ...C.normalize(incoming), meta: null });
    data = merged;
    saveData(data, device, false, reason || "화면 저장");
    base = clone(data);
    if (changedByOther) await run(`window.HARU.receive(${JSON.stringify(data).replace(/</g, "\\u003c")})`);
    await run("window.HARU.ack && window.HARU.ack()");
  }

  await wv.loadHTML(buildHTML(data, device, open, toastMsg));
  wv.present(true).then(() => { isClosed = true; if (resolver) { const r = resolver; resolver = null; r(null); } });

  // 화면을 먼저 띄우고 나서 알림 예약·업데이트 확인 (실행이 빨라짐)
  (async () => {
    await resched();
    if (!device.lastUpdateCheck || Date.now() - device.lastUpdateCheck > 6 * 3600000) {
      device.lastUpdateCheck = Date.now(); saveDevice(device);
      const v = await checkUpdate(false, true);
      if (v) await run(`toast("새 버전 v${v} 받음 · 다음에 열면 적용돼요")`);
    }
  })();

  // 화면을 닫아도 이미 들어온 요청(특히 저장)은 끝까지 처리
  while (true) {
    const item = await nextItem();
    if (!item) break;
    const action = item.action;
    const [cmd, ...rest] = action.split(":");
    if (isClosed && !["save", "timer", "device"].includes(cmd)) continue;
    const arg = rest.join(":");
    try {
      if (cmd === "close") {
        // (예전 버전 화면이 보내던 요청) 무시
      } else if (cmd === "save") {
        await mergeSave("화면 저장", item.payload);
        resched(); // 알림 예약은 뒤에서 (다음 저장을 기다리게 하지 않음)
      } else if (cmd === "timer") {
        await mergeSave("타이머", item.payload);
        await scheduleTimerNotification(data.timer, device);
        if (!data.timer || !data.timer.running) resched();
      } else if (cmd === "device") {
        const raw = await item.payload;
        if (raw) { const d = JSON.parse(raw); delete d.notifSigs; delete d.lastSchedule; delete d.lastUpdateCheck; Object.assign(device, d); }
        saveDevice(device);
        resched();
      } else if (cmd === "refresh") {
        data = await loadData(); base = clone(data);
        await reload(arg || "today");
      } else if (cmd === "ping") {
        data = await loadData();
        data.meta.ping = { by: device.name, at: new Date().toISOString() };
        saveData(data, device, false, "동기화 테스트"); base = clone(data);
        await reload("settings");
      } else if (cmd === "update") {
        device.lastUpdateCheck = Date.now(); saveDevice(device);
        if (await checkUpdate(true)) break;
      } else if (cmd === "restore") {
        const path = fmC.joinPath(backupDir, arg);
        if (fmC.fileExists(path) && await confirm("백업 복원", `${arg.replace(".json", "")} 백업으로 되돌릴까요?\n지금 데이터는 덮어써져요.`, "복원")) {
          const restored = C.normalize(JSON.parse(await readCloud(path)));
          fmC.writeString(fmC.joinPath(cloudDir, `before-restore-${Date.now()}.json`), JSON.stringify(data));
          data = restored;
          saveData(data, device, true, "백업 복원"); base = clone(data);
          await resched();
          await reload("settings");
        }
      } else if (cmd === "untrash") {
        const list = readTrash();
        const i = list.findIndex((x) => x.at + "|" + x.item.id === arg);
        if (i >= 0) {
          const t = list[i];
          data = await loadData();
          if (!(data[t.kind] || []).some((x) => x.id === t.item.id)) data[t.kind].push(t.item);
          saveData(data, device, true, "되돌리기"); base = clone(data);
          list.splice(i, 1); writeTrash(list);
          await resched();
          await reload("settings");
        }
      } else if (cmd === "export") {
        await exportCSV(data);
      } else if (cmd === "notifycount") {
        // 예약된 알림 목록: 가까운 순서로 10개
        const list = (await Notification.allPending()).sort((x, y) => (x.nextTriggerDate || 0) - (y.nextTriggerDate || 0));
        const fmt = (d) => d ? `${d.getMonth() + 1}/${d.getDate()} (${C.DOW[d.getDay()]}) ${C.pad(d.getHours())}:${C.pad(d.getMinutes())}` : "시각 미상";
        const a = new Alert();
        a.title = `예약된 알림 ${list.length}개`;
        a.message = list.length ? list.slice(0, 10).map((n) => `${fmt(n.nextTriggerDate)}  ${n.title}`).join("\n") + (list.length > 10 ? `\n… 외 ${list.length - 10}개` : "") : (device.notify ? "예약된 알림이 없어요. 일정·루틴에 알림을 넣어보세요." : "이 기기는 '알림 받기'가 꺼져 있어요.");
        a.addAction("확인"); await a.present();
      } else if (cmd === "testnotif") {
        const n = new Notification();
        n.identifier = "snooze-test-" + Date.now();
        n.title = "하루 테스트 알림";
        n.body = "이 알림이 보이면 알림이 잘 와요 👍";
        n.sound = "default";
        n.setTriggerDate(new Date(Date.now() + 10000));
        await n.schedule();
        const a = new Alert(); a.title = "10초 뒤에 알림이 와요"; a.message = "홈 화면으로 나가거나 화면을 잠가서 기다려 보세요.\n안 오면 iPad 설정 › 알림 › Scriptable에서 '알림 허용'을 켜주세요."; a.addAction("확인"); await a.present();
      }
    } catch (e) {
      const a = new Alert(); a.title = "문제가 생겼어요"; a.message = String(e); a.addAction("확인"); await a.present();
    }
  }
  try { await chain; } catch (_) {}
  Script.complete();
}


await main();
