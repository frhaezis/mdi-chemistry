import json, time, urllib.error, urllib.request

origin = 'https://mdi-elements.pages.dev'
for attempt in range(6):
    try:
        with urllib.request.urlopen(origin + '/', timeout=10) as r:
            html = r.read().decode('utf-8')
            assert 'Индивидуальный пароль' in html and 'id="view-table"' not in html, 'Unexpected home page'
        with urllib.request.urlopen(origin + '/api/session', timeout=10) as r:
            expected = {'signedIn': False, 'teacher': False, 'profile': None, 'subjects': []}
            assert json.load(r) == expected, 'Unexpected guest session'
        try:
            urllib.request.urlopen(origin + '/api/teacher/reports', timeout=10).close()
        except urllib.error.HTTPError as error:
            assert error.code == 401, f'Unexpected guest status: {error.code}'
        else:
            raise AssertionError('The reports endpoint allowed an anonymous request')
        for path in ('/data/elements.json', '/data/biology-atlas.js', '/physics/carousel/v2/cosmos/dawn.webp'):
            try:
                urllib.request.urlopen(origin + path, timeout=10).close()
            except urllib.error.HTTPError as error:
                assert error.code == 401, f'Unexpected guest status for {path}: {error.code}'
            else:
                raise AssertionError(f'Guest accessed {path}')
        print('The sign-in screen loads and materials and reports require signing in.')
        break
    except (AssertionError, ValueError, OSError):
        if attempt == 5:
            raise
        time.sleep(5)
