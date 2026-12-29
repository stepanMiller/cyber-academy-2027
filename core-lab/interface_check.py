"""Optional W40 lesson. Uses a standalone synthetic page and an isolated context."""
from playwright.sync_api import sync_playwright, expect

from pathlib import Path

PAGE = Path(__file__).with_name('interface.html').read_text(encoding='utf-8')

def check():
    with sync_playwright() as engine:
        browser=engine.chromium.launch()
        for width in (390,1366):
            session=browser.new_context(offline=True,viewport={'width':width,'height':860})
            page=session.new_page()
            page.set_content(PAGE)
            report=page.get_by_role('region',name='Отчёт')
            expect(report.get_by_text('Запись 7')).to_be_hidden()
            report.get_by_role('button',name='Открыть').click()
            expect(report.get_by_text('Запись 7')).to_be_visible()
            print('Готово',width)
            session.close()
        browser.close()

if __name__=='__main__':
    check()
