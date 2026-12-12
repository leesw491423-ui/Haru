from playwright.sync_api import sync_playwright
import json
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.add_init_script("window.HARU_TEST=[];")
    pg.goto('file:///tmp/haru-test/app.html')
    def shot(n): pg.screenshot(path=f'/tmp/haru-test/n_{n}.png', full_page=True)
    # 1 과목 목표
    pg.click('[data-a=tab][data-tab=study]'); pg.click('[data-a=editRoutine]')
    pg.select_option('[data-in="r.weeklyGoalMin"]','300'); pg.click('[data-a=saveRoutine]')
    # 3/4 타이머 → 메모 → 복습
    pg.click('[data-a=startTimer][data-id="r1"]'); pg.click('[data-a=timerToggle]')
    pg.evaluate("data.timer.startedAt -= 25*60*1000"); pg.wait_for_timeout(300)
    pg.click('[data-a=timerDone]'); shot('memo')
    pg.fill('#memoText','RC Part5 30문제 오답 7개'); pg.click('[data-a=saveMemo]')
    pg.click('[data-a=closeScreen]')
    # 리뷰 확인: 기준일을 어제로 바꿔서 오늘 복습에 뜨게
    pg.evaluate("data.reviews[0].base = Core.ymd(Core.addDays(new Date(),-1)); render()")
    pg.click('[data-a=tab][data-tab=today]'); shot('today_review')
    # 2 시험 모드
    pg.click('.fab'); pg.click('[data-a=evCat][data-cat=exam]')
    pg.fill('#evTitle','토익'); pg.dispatch_event('#evTitle','input')
    pg.fill('[data-in="ev.date"]', pg.evaluate("Core.ymd(Core.addDays(new Date(),13))")); pg.dispatch_event('[data-in="ev.date"]','change')
    pg.select_option('[data-in="ev.examGoalMin"]','1800'); pg.click('[data-a=evExamR]')
    pg.check('[data-in="ev.dday"]', force=True)
    pg.select_option('[data-in="ev.travelMin"]','30')
    shot('exam_editor'); pg.click('[data-a=saveEvent]'); shot('today_exam')
    # 8 반복 이번만 변경: 출근(평일) → 다음 월요일 occurrence
    mon = pg.evaluate("Core.ymd(Core.addDays(Core.weekStart(new Date()),7))")
    pg.evaluate(f"A.openEvent({{dataset:{{id:'e1', key:'{mon}'}}}})")
    pg.click('[data-a=evScope][data-v=once]')
    pg.fill('[data-in="ev.start"]','10:00'); pg.dispatch_event('[data-in="ev.start"]','change')
    shot('scope'); pg.click('[data-a=saveEvent]')
    # 7 주간 계획 + 옮기기
    pg.click('[data-a=tab][data-tab=calendar]'); pg.click('[data-a=openPlan]')
    pg.click('[data-a=pickMove][data-id=r1] >> nth=0')
    pg.click('[data-a=moveTo] >> nth=5')
    pg.fill('#moveTime','14:00'); shot('plan_move'); pg.click('[data-a=applyMove]'); shot('plan_after')
    pg.click('[data-a=closeScreen]')
    # 9,10 리포트
    pg.click('[data-a=tab][data-tab=study]'); pg.click('[data-a=rview][data-v=record]')
    shot('report')
    pg.click('[data-a=tab][data-tab=settings]'); pg.click('[data-a=screen][data-s=wrapup]')
    if pg.query_selector('[data-a=retroOpen]'): pg.click('[data-a=retroOpen]')
    pg.fill('[data-in="retro.good"]','매일 영어 함'); pg.dispatch_event('[data-in="retro.good"]','change'); pg.wait_for_timeout(1000)
    shot('wrap_retro'); pg.click('[data-a=closeScreen]')
    # 5 근무, 12 export 버튼
    pg.click('[data-a=tab][data-tab=settings]'); pg.check('[data-in="set.workOn"]', force=True); shot('settings')
    pg.click('[data-a=send][data-cmd=export]')
    d=json.loads(pg.evaluate("JSON.stringify(window.HARU.data)"))
    print('events:', [(e['title'],e['date'],e.get('start'),e.get('parent'),e.get('skip')) for e in d['events']])
    print('reviews:', d['reviews']); print('notes:', d['notes']); print('retros', d['retros']); print('workOn', d['settings']['workOn'])
    print('exam plan:', pg.evaluate("JSON.stringify(Core.examPlans(data))"))
    print('free slots tomorrow (work on):', pg.evaluate("JSON.stringify(Core.freeSlots(data, Core.addDays(Core.weekStart(new Date()),7), 60).map(s=>Core.fromMin(s[0])+'-'+Core.fromMin(s[1])))"))
    print('sent tail:', pg.evaluate("window.HARU_TEST.slice(-3)"))
    b.close()
print('ERRORS', errs)
