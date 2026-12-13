from pathlib import Path
import shutil
import tempfile
temporary=tempfile.TemporaryDirectory()
folder=Path(temporary.name)/'science-preview'
folder.mkdir(exist_ok=True)
shutil.copytree('reports/dist/pages',folder/'dist/pages',dirs_exist_ok=True)
(folder/'cloudflare').mkdir(exist_ok=True)
for path in ['schema.sql','sqlite.mjs']:shutil.copy('reports/cloudflare/'+path,folder/'cloudflare')
s=Path('reports/test-server.mjs').read_text().replace("const pages=process.argv.includes('--pages');","const pages=true;").replace("const server=http.createServer", """const password=randomUUID().slice(0,12);
const secret=randomUUID();
const server=http.createServer""").replace("AUTH_SECRET:'test-only-key',TEACHER_PASSWORD:'teacher-test-90\\n'","AUTH_SECRET:secret,TEACHER_PASSWORD:password")
s=s[:s.index('server.listen(')]+"""server.listen(0,'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/');
  console.log('Teacher / Учитель — '+password);
});
"""
assert 'test-only' not in s and 'teacher-test' not in s
(folder/'preview.mjs').write_text(s)
(folder/'start.cmd').write_bytes(b'@echo off\r\ncd /d "%~dp0"\r\nnode preview.mjs\r\npause\r\n')
(folder/'README.txt').write_text('''science_sicktion · локальное превью
Распакуй архив целиком. Требуется Node.js 24. Установка пакетов не нужна.
Windows — запусти start.cmd. Другие системы — node preview.mjs из этой папки.
Открой напечатанный адрес http://127.0.0.1:… в Chrome или Edge на этом же компьютере.
Выбери «Я учитель» и введи временный пароль из строки Teacher.
Сервер доступен только на этом компьютере. База в памяти пуста и пропадёт после остановки.
Не используй настоящие пароли и данные учеников. Остановка — Ctrl+C.

Химия → поиск над таблицей → поваренная соль, пищевая сода, ляпис, SiO2, CuSO4.5H2O или C12H22O11.
Химия → Лаборатория → выбери опыт. В опыте с серебром подбери множители на вкладке «Электроны». Для NaCl есть отдельное растворение.
Биология → Клетка → кнопки процессов под разрезом.
Физика → Версия 3. С версии 2 можно сразу перейти на новую.
Физика → Атлас → Запас энергии катушки → Обратная задача.
Каждый предмет → Курс ЕГЭ → Олимпиадная лаборатория.

Учебная копия предназначена для личного просмотра. Не размещай её в публичном доступе.
''',encoding='utf-8-sig')
shutil.make_archive('../science_sicktion_preview','zip',temporary.name,'science-preview')
