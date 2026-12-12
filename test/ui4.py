from playwright.sync_api import sync_playwright
import json
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.add_init_script("window.HARU_TEST=[];")
    pg.goto('file:///tmp/haru-test/app.html')
    def shot(n): pg.screenshot(path=f'/tmp/haru-test/x_{n}.png', full_page=True)
    pg.click('[data-a=tab][data-tab=study]'); pg.click('[data-a=rseg][data-v=exercise]'); shot('empty')
    # 러닝 루틴 (오늘 포함 매일, 시간 있음)
    pg.click('[data-a=newExRoutine]'); pg.click('[data-a=rDays][data-set="0,1,2,3,4,5,6"]'); pg.click('[data-a=saveRoutine]')
    # 탁구 루틴 (언제든)
    pg.click('[data-a=newExRoutine]'); pg.click('[data-a=rExName][data-name="탁구"]'); pg.uncheck('[data-in="r.timed"]', force=True)
    pg.click('[data-a=rDays][data-set="0,6"]'); shot('editor'); pg.click('[data-a=saveRoutine]')
    # 러닝 체크 + 시간 조정
    pg.click('[data-a=toggleDone] >> nth=0')
    pg.select_option('[data-in="exMin"]','40'); pg.wait_for_timeout(1000)
    # 맨몸운동 바로 체크 20분
    pg.click('[data-a=exPick][data-name="맨몸운동"]'); pg.click('[data-a=exMinPick][data-m="20"]')
    pg.fill('#exMemo','팔굽혀펴기 3세트'); pg.click('[data-a=addExLog]')
    pg.select_option('[data-in="exMinPick"]','75'); print('wheel pick:', pg.evaluate("S.exMinPick"))
    shot('exercise')
    pg.click('[data-a=tab][data-tab=today]'); shot('today')
    pg.click('[data-a=tab][data-tab=study]'); pg.click('[data-a=rview][data-v=record]'); shot('report')
    pg.click('[data-a=tab][data-tab=study]'); print('seg kept:', pg.evaluate("S.rseg"))
    pg.click('[data-a=rseg][data-v=study]'); print('study list has exercise?', '러닝' in pg.inner_text('#app'))
    d=json.loads(pg.evaluate("JSON.stringify(window.HARU.data)"))
    print('routines', [(r['subject'], r.get('type'), r['start']) for r in d['routines']])
    print('done', d['done'], 'exMin', d['exMin'], 'exLog', d['exLog'], 'study', d['study'])
    print('dayExercise:', pg.evaluate("JSON.stringify((({count,minutes,names})=>({count,minutes,names}))(Core.dayExercise(data,new Date())))"))
    b.close()
print('ERRORS', errs)
