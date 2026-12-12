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

async function loadData() {
  if (!fmC.fileExists(DATA_PATH)) return C.emptyData();
  try {
    return C.normalize(JSON.parse(await readCloud(DATA_PATH)));
  } catch (e) {
    const backup = fmC.joinPath(cloudDir, `data-broken-${Date.now()}.json`);
    try { fmC.copy(DATA_PATH, backup); } catch (_) {}
    if (!config.runsInWidget) {
      const a = new Alert();
      a.title = "데이터를 읽지 못했어요";
      a.message = "기존 파일은 백업해 두었어요. 설정 › 백업에서 복원할 수 있어요.";
      a.addAction("확인");
      await a.present();
    }
    return C.emptyData();
  }
}

function saveData(data, device) {
  data.meta.updatedAt = new Date().toISOString();
  data.meta.updatedBy = device.name;
  fmC.writeString(DATA_PATH, JSON.stringify(data));
  dailyBackup(data);
}

// 하루에 한 번 자동 백업, 최근 14개 보관
function dailyBackup(data) {
  try {
    const name = `${C.ymd(new Date())}.json`;
    fmC.writeString(fmC.joinPath(backupDir, name), JSON.stringify(data));
    const files = fmC.listContents(backupDir).filter((f) => f.endsWith(".json")).sort();
    while (files.length > 14) fmC.remove(fmC.joinPath(backupDir, files.shift()));
  } catch (_) {}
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
        if (it.allDay) startAt.setHours(9, 0, 0, 0); else startAt.setHours(0, it.startMin, 0, 0);
        for (const m of it.src.alerts || []) {
          const at = new Date(startAt.getTime() - m * 60000);
          if (at <= now) continue;
          const when = m === 0 ? "지금" : m >= 1440 ? `${Math.round(m / 1440)}일 뒤` : m >= 60 ? `${m / 60}시간 뒤` : `${m}분 뒤`;
          out.push({ id: `ev-${it.id}-${key}-${m}`, at, title: it.title, body: it.allDay ? `${when} · 하루 종일` : `${when} ${it.start}${it.place ? " · " + it.place : ""}` });
        }
      } else {
        const m = it.src.alertMin ?? 5;
        if (m < 0) continue;
        const at = new Date(base); at.setHours(0, it.startMin - m, 0, 0);
        if (at <= now) continue;
        out.push({ id: `st-${it.id}-${key}`, at, title: `${it.title} 시작할 시간이에요`, body: `${it.start} · ${C.fmtDur(it.dur)}${m ? ` · ${m}분 뒤 시작` : ""}` });
      }
    }
    // 하루 마무리 알림
    if (data.settings.wrapupOn && device.wrapup !== false) {
      const at = new Date(day); const wm = C.toMin(data.settings.wrapupTime);
      at.setHours(0, wm, 0, 0);
      if (at > now) {
        out.push({ id: `wrap-${key}`, at, title: "하루 마무리", body: "오늘 한 일을 확인하고 못 끝낸 일을 내일로 넘겨요.", url: "wrapup" });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 60);
}

async function rescheduleNotifications(data, device) {
  try {
    const pending = await Notification.allPending();
    const keepTimer = pending.filter((n) => n.identifier === "haru-timer").map((n) => n.identifier);
    const ours = pending.map((n) => n.identifier).filter((id) => !keepTimer.includes(id));
    if (ours.length) await Notification.removePending(ours);
    if (!device.notify) return 0;
    const list = buildNotifications(data, device);
    for (const x of list) {
      const n = new Notification();
      n.identifier = x.id;
      n.title = x.title;
      n.body = x.body;
      n.threadIdentifier = "haru";
      n.sound = "default";
      n.setTriggerDate(x.at);
      n.openURL = URLScheme.forRunningScript() + (x.url ? `?open=${x.url}` : "");
      await n.schedule();
    }
    return list.length;
  } catch (e) {
    console.log("알림 예약 실패: " + e);
    return -1;
  }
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
  n.openURL = URLScheme.forRunningScript() + "?open=timer";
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
    const tm = addLine(row, it.allDay ? "종일" : it.start, 13, sub, false); tm.font = Font.monospacedDigitSystemFont(13, 400);
    addLine(row, it.title, 13, dark, false);
    w.addSpacer(4);
  }
  w.addSpacer();
  const dd = C.upcomingDdays(data, now)[0];
  if (dd) addLine(w, `${dd.title} ${dd.n === 0 ? "D-day" : "D-" + dd.n}`, 11, new Color("#b91c1c"), true);
  return w;
  function nowMin() { return now.getHours() * 60 + now.getMinutes(); }
}

// ---------- 자동 업데이트 ----------
const UPDATE_URL = "https://raw.githubusercontent.com/leesw491423-ui/haru/main/haru.js";
function newerThan(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
}
async function checkUpdate(manual) {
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
function buildHTML(data, device, open) {
  const boot = {
    data, device, open: open || "today", version: VERSION, usingCloud,
    backups: listBackups(),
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
async function main() {
  const device = loadDevice();
  let data = await loadData();

  if (config.runsInWidget) {
    Script.setWidget(buildWidget(data));
    Script.complete();
    return;
  }
  if (config.runsInNotification || config.runsInAccessoryWidget) { Script.complete(); return; }

  if (await checkUpdate(false)) return;

  // v1 데이터였다면 v2로 저장
  if (!fmC.fileExists(DATA_PATH) || (await readCloud(DATA_PATH)).indexOf('"schema":2') < 0) saveData(data, device);
  await rescheduleNotifications(data, device);

  const open = (args.queryParameters && args.queryParameters.open) || "today";
  const wv = new WebView();
  // 화면 버튼 → haru://동작 주소 → 여기서 가로채 차례대로 처리
  let resolver = null;
  const queue = [];
  wv.shouldAllowRequest = (req) => {
    const url = String(req.url || "");
    if (url.startsWith("haru://")) {
      const action = decodeURIComponent(url.slice("haru://".length));
      if (resolver) { const r = resolver; resolver = null; r(action); } else queue.push(action);
      return false;
    }
    return true;
  };
  const nextAction = () => queue.length ? Promise.resolve(queue.shift()) : new Promise((res) => (resolver = res));
  const pull = async (expr) => JSON.parse(await wv.evaluateJavaScript(`JSON.stringify(${expr})`));
  const reload = async (openTab) => wv.loadHTML(buildHTML(data, device, openTab));

  await wv.loadHTML(buildHTML(data, device, open));
  const closed = wv.present(true).then(() => null);

  while (true) {
    const action = await Promise.race([closed, nextAction()]);
    if (action === null) break;
    const [cmd, ...rest] = action.split(":");
    const arg = rest.join(":");
    try {
      if (cmd === "save") {
        // 화면이 바꾼 데이터를 받아 저장하고 알림 다시 예약
        const incoming = C.normalize(await pull("window.HARU.data"));
        incoming.meta = data.meta;
        data = incoming;
        saveData(data, device);
        await rescheduleNotifications(data, device);
        await wv.evaluateJavaScript("window.HARU.onSaved && window.HARU.onSaved()");
      } else if (cmd === "timer") {
        const incoming = C.normalize(await pull("window.HARU.data"));
        incoming.meta = data.meta;
        data = incoming;
        saveData(data, device);
        await scheduleTimerNotification(data.timer, device);
        if (!data.timer || !data.timer.running) await rescheduleNotifications(data, device);
      } else if (cmd === "device") {
        Object.assign(device, await pull("window.HARU.device"));
        saveDevice(device);
        await rescheduleNotifications(data, device);
      } else if (cmd === "refresh") {
        data = await loadData();
        await reload(arg || "today");
      } else if (cmd === "ping") {
        data = await loadData();
        data.meta.ping = { by: device.name, at: new Date().toISOString() };
        saveData(data, device);
        await reload("settings");
      } else if (cmd === "update") {
        if (await checkUpdate(true)) break;
      } else if (cmd === "restore") {
        const path = fmC.joinPath(backupDir, arg);
        if (fmC.fileExists(path) && await confirm("백업 복원", `${arg.replace(".json", "")} 백업으로 되돌릴까요?\n지금 데이터는 덮어써져요.`, "복원")) {
          const restored = C.normalize(JSON.parse(await readCloud(path)));
          fmC.writeString(fmC.joinPath(cloudDir, `before-restore-${Date.now()}.json`), JSON.stringify(data));
          data = restored;
          saveData(data, device);
          await rescheduleNotifications(data, device);
          await reload("settings");
        }
      } else if (cmd === "notifycount") {
        const n = (await Notification.allPending()).length;
        const a = new Alert(); a.title = "예약된 알림"; a.message = `${n}개가 예약돼 있어요 (앞으로 7일, 최대 60개).`; a.addAction("확인"); await a.present();
      }
    } catch (e) {
      const a = new Alert(); a.title = "문제가 생겼어요"; a.message = String(e); a.addAction("확인"); await a.present();
    }
  }
  Script.complete();
}
