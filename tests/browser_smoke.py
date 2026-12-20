from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.goto('http://127.0.0.1:'+str(server.server_port))
        expect(page.locator('#rows li').first).to_be_visible(timeout=20000)
        suggestion=page.locator('#topics a').first
        count=suggestion.inner_text().split(' · ')[-1]
        suggestion.click()
        expect(page.locator('#status')).to_contain_text(count+(' match ·' if count=='1' else ' matches ·'))
        expect(page.locator('#rows li').first).to_be_visible()
        page.locator('#query').fill('zzzz-nonexistent-example')
        page.get_by_role('button',name='Search',exact=True).click()
        expect(page.locator('#status')).to_contain_text('No matches')
        page.locator('#broaden a').click()
        expect(page.locator('#group')).to_have_value('')
        expect(page.locator('#query')).to_have_value('zzzz-nonexistent-example')
        page.get_by_role('button',name='Clear',exact=True).click()
        expect(page.locator('#rows li').first).to_be_visible()
        if page.locator('#rows details').count():
            page.locator('#rows summary').first.click()
            expect(page.locator('#rows details table tbody tr').first).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        (ROOT/'browser-checks').mkdir(exist_ok=True)
        page.screenshot(path=str(ROOT/'browser-checks/mobile.png'))
        # Deterministic register, including a flag left open after its deadline.
        page.route('**/data/index.json',lambda route: route.fulfill(json={
            'checked_at':'2026-03-05T00:00:00Z',
            'groups':[{'label':'Accepting input','file':'demo.json','count':3}]}))
        page.route('**/data/demo.json',lambda route: route.fulfill(json=[
            ['Topic '+key+(' on the future of early learning and child care across Canada' if key=='one' else ''),
             'Accepting input','Dept','2026-01-01',end,'','Unspecified',
             'https://www.canada.ca/example/'+key,'',key] for key,end in
            [('one','2026-04-01'),('two','2026-05-01'),('old','2026-02-01')]]))
        page.clock.set_fixed_time('2026-03-06T00:00:00Z')
        page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
        choices=page.locator('.pick-deadline input')
        expect(choices).to_have_count(2)
        page.locator('[data-window="30"]').click()
        expect(page.locator('#rows li')).to_have_count(1)
        expect(page.locator('#rows')).to_contain_text('Topic one')
        assert 'deadline=30' in page.url
        page.reload()
        expect(page.locator('[data-window="30"]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('#rows li')).to_have_count(1)
        page.locator('[data-window="eligible"]').click()
        expect(page.locator('#rows li')).to_have_count(2)
        page.locator('[data-window=""]').click()
        expect(page.locator('#rows li')).to_have_count(3)
        assert 'deadline=' not in page.url
        choices.first.check()
        choices.last.check()
        expect(page.locator('#deadline-status')).to_contain_text('2 selected')
        for width in (320,390):
            page.set_viewport_size({'width':width,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert page.locator('#chosen button').first.evaluate('''button => {
                const label = document.createRange()
                label.selectNodeContents(button)
                return label.getClientRects().length === 1 && button.scrollWidth <= button.clientWidth
            }'''), 'Remove must fit on one line beside a long consultation title'
        with page.expect_download() as export:
            page.locator('#download-calendar').click()
        text=Path(export.value.path()).read_text()
        assert text.count('BEGIN:VEVENT')==2 and text.count('BEGIN:VALARM')==2
        assert 'Topic old' not in text and '20260401' in text
        page.locator('#topics a').first.click()
        expect(page.locator('#chosen li')).to_have_count(2)
        expect(page.locator('#rows li')).to_have_count(1)
        page.get_by_role('button',name='Clear',exact=True).click()
        expect(choices.first).to_be_checked()
        page.locator('#chosen button').first.click()
        expect(choices.first).not_to_be_checked()
        page.locator('#clear-calendar').click()
        expect(choices.last).not_to_be_checked()
        expect(page.locator('#calendar-tools')).to_be_hidden()
        assert not errors,errors
        browser.close()
finally:server.shutdown()
