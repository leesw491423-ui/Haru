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
