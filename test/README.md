# 테스트

Scriptable과 같게 만든 가짜 환경 (setTimeout 없음, 비동기 웹뷰, 실제 Font 함수만).

- `node test/harness.mjs <모드>` — app, bg, act-done, act-snooze, merge, saveclose, missing, corrupt, emptysave, widget <크기>
- `node test/resched.mjs` — 알림 재예약(바뀐 것만)
- `python3 test/ui*.py` — 화면 흐름 (harness.mjs app 실행 후 생성되는 app.html 사용)
