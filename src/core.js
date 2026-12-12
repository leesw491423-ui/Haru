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
