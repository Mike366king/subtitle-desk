"""Browser acceptance for the self-contained editor; requires Playwright."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page=browser.new_page(viewport={'width':320,'height':730},accept_downloads=True)
    page.goto((Path(__file__).resolve().parent/'SubtitleDesk.html').as_uri())
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    expect(page.locator('#count')).to_contain_text('2 段')
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    sample=b'1\n00:00:01,000 --> 00:00:03,000\nBefore\n'
    page.locator('#source').set_input_files({'name':'sample.srt','mimeType':'text/plain','buffer':sample})
    expect(page.locator('#count')).to_contain_text('1 段')
    page.locator('#editor').get_by_label('字幕文字').fill('After')
    page.get_by_role('button',name='应用本段修改').click()
    page.locator('#delta').fill('-500')
    page.get_by_role('button',name='应用偏移').click()
    expect(page.locator('#editor').get_by_label('开始')).to_have_value('00:00:00.500')
    with page.expect_download() as receipt:
        page.locator('#vtt').click()
    assert '00:00:00.500 --> 00:00:02.500\nAfter' in Path(receipt.value.path()).read_text()
    page.locator('#undo').click()
    expect(page.locator('#editor').get_by_label('开始')).to_have_value('00:00:01.000')
    page.locator('#delta').fill('-5000')
    page.get_by_role('button',name='应用偏移').click()
    expect(page.locator('#editor').get_by_label('开始')).to_have_value('00:00:01.000')
    expect(page.locator('#status')).to_contain_text('超出')
    assert not errors
    browser.close()
print('Chromium offline import, edit, shift, export, undo, invalid shift and 320px layout passed.')
