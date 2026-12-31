"""Browser regression for the ordinary Earth. Run python tests/earth_research.py."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
import struct
import threading
from playwright.sync_api import sync_playwright, expect
from earth_syria import QuietHandler

TOPICS = dict(optics=3, systems=5, stress=5, ear=5, season=5, field=4, mapping=4, breeding=3)


def exercise(page, short=False):
    """Call after arriving at the flag leaf with reduced motion."""
    scope = page.locator('#microscope')
    study = scope.locator('#study')
    lesson = study.locator('.lesson')

    def check(key, tab=None):
        expect(study).to_be_visible()
        expect(study).to_have_attribute('data-experiment', key)
        if tab is not None:
            expect(study).to_have_attribute('data-chapter', str(tab))
        expect(lesson.locator('h2')).to_be_visible()
        expect(study.locator('.w-tabs button')).to_have_count(TOPICS[key])
        page.evaluate('() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
        assert study.evaluate("""root=>{
            const viewport=root.querySelector('.workstage').getBoundingClientRect();
            const p=root.querySelector('.study-panel');
            if(p.scrollWidth>p.clientWidth+4||viewport.width<180||viewport.height<64)return false;
            for(const canvas of root.querySelectorAll('canvas.w-plot')){
              if(canvas.width<150||canvas.height<45)return false;
            }
            return true
        }"""), (key,tab,study.evaluate("""root=>[root.querySelector('.study-panel').scrollWidth,root.querySelector('.study-panel').clientWidth,root.querySelector('.workstage').clientHeight]"""))

    def topic(key, tab=None):
        study.locator('.w-bar select').select_option(key)
        check(key,tab)

    def chapter(i):
        if study.locator('.w-compact').is_visible():
            study.locator('.w-compact').select_option(str(i))
        else:
            study.locator('.w-tabs button').nth(i).click()
        check(study.get_attribute('data-experiment'),i)

    def button(name):
        return lesson.get_by_role('button',name=name,exact=True)

    def click(name):
        button(name).click()

    def detail(name):
        lesson.locator('summary').get_by_text(name,exact=True).click()

    def graph():
        return study.locator(':scope > canvas.w-plot')

    def get(label):
        return study.get_by_label(label,exact=True)

    def slide(name,key='End'):
        study.get_by_role('slider',name=name,exact=True).press(key)

    def upload(label,name,data):
        get(label).set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':data})

    expect(page.locator('#wheat-entry')).to_be_visible()
    page.tap('#wheat-sun')
    check('optics',0)
    click('Один луч')
    click('Другой луч')
    chapter(1)
    click('800')
    ref=lesson.locator('dd').first.text_content()
    click('Заполнить водой')
    assert ref != lesson.locator('dd').first.text_content()
    click('Вернуть воздух')
    assert ref == lesson.locator('dd').first.text_content()
    click('670')
    click('К антенне ФСII')
    check('systems',0)
    expect(get('Начальный пигмент')).to_have_value('CLA')
    get('Начальный пигмент').select_option('CHL')
    click('Рассмотреть молекулу')
    expect(lesson).to_contain_text('C₅₅H₇₀MgN₄O₆')
    scope.locator('#up').click()
    click('Серия из 256')
    chapter(1)
    for i in [1,2,3]:
        click('Вспышка '+str(i))
    expect(lesson.locator('.w-large')).to_contain_text('S₀ + O₂')
    click('C¹⁸O₂')
    click('К переносу электрона')
    click('Циклический')
    expect(lesson).to_contain_text('2 по кругу')
    click('К Qᵢ')
    click('Три источника H⁺')
    check('systems',3)
    expect(lesson).to_contain_text('4 / 4')
    click('Линейный')
    expect(lesson).to_contain_text('12 / 12')
    get('Вода у ФСII · 4 H⁺').uncheck()
    expect(lesson).to_contain_text('8 / 12')
    click('К АТФ-синтазе')
    slide('Оборот ротора')
    expect(lesson).to_contain_text('14 / 14')
    click('Избыток света и qE')
    check('stress',1)
    chapter(0)
    click('На свету')
    chapter(2)
    slide('Баланс возбуждения','Home')
    chapter(3)
    for _ in range(3):
        click('Следующая стадия')
    expect(lesson).to_contain_text('Хлоропластная рибосома')
    chapter(4)
    if not short:
        get('Дальний красный').check()
        get('Формула показателя').select_option('qL')
        get('Индекс HSI').select_option('ndvi')
        get('Индекс HSI').select_option('pri')
        click('Камера HSI')
        check('optics',2)
        get('Формула').fill('R970/(R670-R670)')
        click('Рассчитать карту')
        expect(lesson).to_contain_text('знаменатель')
        get('Спектральный индекс').select_option('PRI')
        detail('Свой куб ENVI')
        header=b'ENVI\nsamples=2\nlines=3\nbands=7\ninterleave=bip\ndata type=12\nwavelength={480,531,550,570,665,670,800}\nreflectance scale factor=1000\n'
        upload('Заголовок .hdr','leaf.hdr',header)
        upload('Растр','leaf.raw',struct.pack('<7H',33,80,99,120,83,60,540)*6)
        click('Открыть куб')
        detail('Совместить с PAM')
        get('Область ROI').fill('S1')
        get('Время, с').fill('10')
        click('Сохранить измерение')
        expect(lesson).to_contain_text('NDVI 0,800')
        get('Время, с').fill('20')
        click('Сохранить измерение')
        click('К записи PAM')
        check('stress',4)
        detail('Своя запись PAM')
        upload('Таблица CSV','pam.csv',b'time;F0;Fm;F;Fmp;F0p;ROI\n15;2;10;4;8;1.6;S1\n30;2;10;3;7;1.8;S1\n10;1;9;3;8;;S2\n')
        click('Прочитать таблицу')
        expect(lesson).to_contain_text('ROI S1')
        get('Область PAM').select_option('S2')
        expect(lesson).to_contain_text('Нет кадра с той же меткой ROI')
        get('Область PAM').select_option('S1')
        get('Интерполяция HSI').check()
        expect(lesson).to_contain_text('Линейная интерполяция')
        expect(lesson).to_contain_text('0,250')
        click('Камера HSI')
        click('Вернуть учебный куб')
        topic('stress',4)
        click('Учебный сигнал')
    click('От листа к колосу')
    check('ear',0)
    click('Рассмотреть колосок')
    slide('Раздвинуть чешуи')
    click('Внутрь зерновки')
    check('season',4)
    click('Азот ¹⁵N')
    slide('Путь метки')
    expect(lesson).to_contain_text('глютенины')
    scope.locator('#up').click()
    check('ear',0)
    expect(get('Колосок')).to_have_value('7')
    click('Весь колос')
    chapter(1)
    click('Встряхнуть оба колоса')
    slide('Осыпание')
    chapter(2)
    click('Родство')
    get('Ветвь происхождения').select_option('3')
    expect(lesson).to_contain_text('Aegilops tauschii')
    get('Ветвь происхождения').select_option('4')
    click('Рассмотреть хромосомы')
    get('Пара хромосом').select_option('10')
    chapter(3)
    get('Стадия мейоза').select_option('5')
    click('Повторить посев')
    chapter(4)
    slide('Ветер')
    click('Проследить сезон')
    check('season',0)
    get('Фаза развития').select_option('5')
    chapter(1)
    click('Симпласт')
    chapter(2)
    click('Проследить деление')
    get('Фаза клеточного цикла').select_option('7')
    expect(lesson).to_contain_text('Клеточная пластинка')
    chapter(3)
    click('Оба')
    chapter(4)
    click('Измерить поле')
    check('field',0)
    click('К дрону')
    click('Всё поле')
    get('Линия на поле').select_option('18')
    get('Повторность').select_option('1')
    chapter(1)
    expect(lesson).to_contain_text('ЕФ-019')
    chapter(2)
    click('B05')
    expect(lesson).to_contain_text('пиксель 20 м')
    click('Сравнить на земле')
    check('field',3)
    if not short:
        get('Весь сезон на графике').check()
        slide('Дата','Home')
        expect(lesson).to_contain_text('02.01')
        chapter(0)
        chapter(3)
        expect(lesson).to_contain_text('02.01')
        click('От колошения')
        expect(lesson).to_contain_text('02.01')
        click('По дате')
        get('Весь сезон на графике').uncheck()
        slide('Дата','ArrowRight')
    click('От колошения')
    click('Картировать спад NDVI')
    check('mapping',0)
    expect(button('От колошения')).to_have_attribute('aria-pressed','true')
    chapter(1)
    expect(lesson).to_contain_text('128 удвоенных гаплоидов')
    chapter(0)
    click('Рассмотреть локус')
    click('Увеличить локус')
    click('Рассмотреть SNP')
    click('Сравнить группы')
    click('Выделить повторности на поле')
    check('field',1)
    expect(lesson).to_contain_text('Все повторности')
    click('Вернуться к маркеру')
    check('mapping',2)
    chapter(3)
    click('К решению селекционера')
    check('breeding',0)
    expect(button('Зафиксировать и открыть сезон 3')).to_be_disabled()
    chapter(1)
    expect(lesson).to_contain_text('Сначала зафиксируйте линии')
    chapter(0)
    get('Метод отбора').select_option('3')
    click('Взять первые 6 по прогнозу')
    click('Зафиксировать и открыть сезон 3')
    expect(lesson).to_contain_text('RMSE')
    get('Сравнить методы').select_option('4')
    chapter(2)
    click('От 6BS к белку')
    expect(lesson).to_contain_text('Xuhw89')
    click('К двузернянке')
    check('ear',1)
    chapter(0)
    click('В посев у Евфрата')
    expect(scope).to_be_hidden()
    expect(page.locator('h1')).to_have_text('Мягкая пшеница')
    page.tap('main #go')
    expect(page.locator('#wheat-entry')).to_be_visible()
    page.tap('#wheat-lab')
    expect(page.locator('#directory [data-key=optics]')).to_be_visible()
    page.locator('#directory [data-key=season]').click()
    check('season')
    chapter(1)
    click('От почвы к листу по ксилеме')
    expect(page.locator('h1')).to_have_text('Вода в почве')
    page.tap('main #back')
    expect(page.locator('#wheat-entry')).to_be_visible()

def native_links(page):
    """Round trips to the existing chloroplast and the isotope route."""
    scope=page.locator('#microscope')
    lesson=scope.locator('.lesson')
    study=scope.locator('#study')
    reaction=lesson.get_by_label('Выберите реакцию')
    def button(name):
        return lesson.get_by_role('button',name=name,exact=True)
    def ensure(**wanted):
        page.wait_for_function("""wanted=>{
            const state=journey.microscope?.context()
            return state && Object.entries(wanted).every(([k,v])=>state[k]===v)
        }""",arg=dict(cell='syria',**wanted))
    page.tap('#wheat-lab')
    page.locator('#directory [data-key=season]').click()
    expect(study).to_have_attribute('data-experiment','season')
    study.locator('.w-tabs button').nth(4).click()
    button('Углерод ¹³C').click()
    button('Войти через устьице').click()
    expect(page.locator('main')).to_have_attribute('data-isotope','13C')
    for title in ['Устьице','Подустьичная полость','Мезофилл']:
        page.tap('main #go')
        expect(page.locator('h1')).to_have_text(title)
    page.tap('main #go')
    follow=scope.locator('#wheat-follow')
    for _ in range(5):
        expect(follow).to_contain_text('¹³CO₂')
        follow.click()
    ensure(path='calvin',trace=27)
    reaction.select_option('4')
    button('Синтез крахмала').click()
    button('Путь ¹³C в зерно').click()
    expect(lesson.get_by_label('Через дневной крахмал')).to_be_checked()
    button('Азот ¹⁵N').click()
    button('Синтез полипептида').click()
    ensure(gene='translation')
    scope.locator('#up').click()
    expect(study).to_have_attribute('data-experiment','season')
    root=page.url.split('?')[0].split('#')[0]
    page.goto(root+'?path=cell/syria/part/chloroplast/path/light',wait_until='domcontentloaded')
    for i,tab in enumerate([1,2,2,2,4]):
        reaction.select_option(str(i))
        ensure(path='light',step=i)
        button('Исследователь').click()
        expect(study).to_have_attribute('data-experiment','systems')
        expect(study).to_have_attribute('data-chapter',str(tab))
        if tab==2:
            expect(lesson.get_by_label('Участок переноса')).to_have_value(str(2*i-1))
        scope.locator('#up').click()
        ensure(path='light',step=i)

def run():
    root=Path(__file__).resolve().parents[1]
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(root/'site')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--no-sandbox'])
            for mobile in [False,True]:
                errors=[]
                page=browser.new_page(viewport=dict(width=390,height=844) if mobile else dict(width=1280,height=800),reduced_motion='reduce',has_touch=True)
                def error(e):
                    errors.append(str(e))
                    print(str(e)[:320],flush=True)
                page.on('pageerror',error)
                page.on('console',lambda m:error(m.text) if m.type=='error' else None)
                page.on('response',lambda r:error(r.url) if r.status>=400 else None)
                page.set_default_timeout(15500)
                expect.set_options(timeout=19500)
                page.goto(f'http://127.0.0.1:{server.server_port}/physics/earth/scene.html?path=site/syria',wait_until='domcontentloaded')
                exercise(page,short=mobile)
                if not mobile:
                    native_links(page)
                assert not errors,errors[:3]
                print('Wheat III–X OK', 'mobile' if mobile else 'desktop',flush=True)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    run()
