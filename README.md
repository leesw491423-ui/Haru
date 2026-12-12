# 하루

공부 일정과 생활 스케줄을 합친 개인용 앱 (iPhone·iPad Scriptable).

- 앱은 이 저장소의 `haru.js`를 받아 자동 업데이트해요.
- 데이터는 iCloud Drive `Scriptable/Haru/data.json`에만 저장돼요 (이 저장소에는 올라가지 않아요).

## 소스 구조
- `src/core.js` — 날짜·반복·공부 통계 공용 로직 (Scriptable과 화면이 같이 씀)
- `src/app.js` — Scriptable 쪽: 저장, 백업, 알림 예약, 위젯, 자동 업데이트
- `src/page.js`, `src/page.css` — 웹뷰 화면
- `build.py` — 위 파일을 합쳐 `haru.js` 생성 (`python3 build.py`)
