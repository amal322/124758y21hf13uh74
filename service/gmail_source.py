"""Single-user, read-only Gmail adapter. No mail cache, browser token or disk secret."""
from __future__ import annotations

import base64
import concurrent.futures
import datetime
import hashlib
import html
import http.client
import json
import re
import secrets
import threading
import time
from email.header import decode_header, make_header
from email.errors import HeaderParseError
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, HTTPRedirectHandler, build_opener

AUTH = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN = 'https://oauth2.googleapis.com/token'
GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me/'
SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'
DEFAULT_QUERY = '{contract agreement NDA MSA SOW договор контракт соглашение}'
MAX_FILE = 8 * 1024 * 1024
MAX_RESPONSE = 12 * 1024 * 1024
ID = r'[A-Za-z0-9_-]{1,128}'
PART = 'partId,mimeType,filename,body(attachmentId,size)'
# Keep message and attachment data out of list requests.
FIELDS = 'id,threadId,snippet,internalDate,payload(headers,' + (PART + ',parts(')*6 + PART + ')' * 7


class GmailError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def _json(url, *, token='', form=None, limit=MAX_RESPONSE):
    headers = {'Accept': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    body = urlencode(form).encode('ascii') if form is not None else None
    try:
        req = Request(url, data=body, headers=headers)
        with build_opener(_NoRedirect()).open(req, timeout=20) as resp:
            data = resp.read(limit + 1)
        if len(data) > limit:
            raise GmailError(413, 'Слишком большой ответ Gmail. Откройте письмо в Gmail.')
        value = json.loads(data)
        if not isinstance(value, dict):
            raise ValueError()
        return value
    except HTTPError as e:
        e.close()
        if e.code == 429:
            raise GmailError(429, 'Gmail ограничил частоту запросов. Повторите позже.') from None
        if form is not None and e.code in (400, 401, 403):
            raise GmailError(401, 'Проверьте данные приложения Google и повторите подключение.') from None
        errors = {400: 'Проверьте запрос Gmail.', 401: 'Подключите Gmail повторно.',
                  403: 'Проверьте доступ приложения к Gmail API и разрешение на чтение.',
                  404: 'Письмо или вложение не найдено.'}
        raise GmailError(e.code if e.code in errors else 502,
                         errors.get(e.code, 'Сервис Gmail недоступен. Повторите позже.')) from None
    except (ValueError, OSError, RecursionError, http.client.HTTPException):
        raise GmailError(502, 'Нет ответа от Google. Проверьте соединение.') from None


def _string(s, pattern):
    if not isinstance(s, str) or not re.fullmatch(pattern, s):
        raise GmailError(400, 'Проверьте параметры запроса Gmail.')
    return s


def _get(token, path, params=None, limit=MAX_RESPONSE):
    return _json(GMAIL + path + ('?' + urlencode(params) if params else ''), token=token, limit=limit)


def _profile(token):
    email = _get(token, 'profile', {'fields': 'emailAddress'}, 65536).get('emailAddress')
    if not isinstance(email, str) or not re.fullmatch(r'[^\s@]{1,128}@[^\s@]{1,255}', email):
        raise GmailError(502, 'Не удалось получить адрес Gmail.')
    return email


def _decode(body):
    try:
        if int(body.get('size', 0)) > MAX_FILE:
            raise GmailError(413, 'Файл превышает 8 МБ.')
        text = body['data']
        raw = base64.b64decode(text + '=' * (-len(text) % 4), altchars=b'-_', validate=True)
        if len(raw) > MAX_FILE:
            raise GmailError(413, 'Файл превышает 8 МБ.')
        if 'size' in body and int(body['size']) != len(raw):
            raise ValueError()
        return raw
    except (ValueError, KeyError, TypeError):
        raise GmailError(502, 'Не удалось прочитать содержимое из Gmail.') from None


def _parts(part):
    yield part
    for child in part.get('parts', []):
        yield from _parts(child)


def _header(value):
    try:
        return str(make_header(decode_header(value)))[:600]
    except (ValueError, LookupError, HeaderParseError):
        return value[:600]


def _message(token, account, mid):
    mid = _string(mid, ID)
    msg = _get(token, 'messages/' + mid, {'format': 'full', 'fields': FIELDS}, 768 * 1024)
    root = msg.get('payload', {})
    headers = {h['name'].lower(): h.get('value', '') for h in root.get('headers', [])}
    stamp = int(msg.get('internalDate', 0)) / 1000
    dt = datetime.datetime.fromtimestamp(stamp, datetime.timezone.utc).isoformat() if stamp else ''
    files = []
    for part in _parts(root):
        if not part.get('filename'):
            continue
        body = part.get('body', {})
        aid = body.get('attachmentId') or 'inline:' + part.get('partId', '')
        files.append({'name': _header(part['filename']), 'mime': part.get('mimeType', ''),
                      'id': aid, 'size': int(body.get('size', 0))})
    link = 'https://mail.google.com/mail/?' + urlencode({'authuser': account}) + '#all/' + mid
    return {'id': mid, 'subject': _header(headers.get('subject', '')) or 'Без темы',
            'from': _header(headers.get('from', '')), 'url': link, 'date': dt,
            'snippet': html.unescape(msg.get('snippet', ''))[:450], 'attachments': files}


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values, self.hidden = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ('head', 'script', 'style'):
            self.hidden += 1
        elif tag in ('br', 'p', 'div', 'tr', 'li'):
            self.values.append('\n')

    def handle_endtag(self, tag):
        if tag in ('head', 'script', 'style'):
            self.hidden = max(0, self.hidden - 1)

    def handle_data(self, text):
        if not self.hidden:
            self.values.append(text)


def _body_parts(part):
    # An attached conversation can have its own text/plain descendants.
    # Never attribute those to the outer message or load them implicitly.
    mime = part.get('mimeType', '').lower()
    if (part.get('filename') or mime.startswith('message/')
            or any(h.get('name', '').lower() == 'content-disposition'
                   and h.get('value', '').split(';', 1)[0].strip().lower() == 'attachment'
                   for h in part.get('headers', []))):
        return
    if mime in ('text/plain', 'text/html'):
        yield mime, part
    for child in part.get('parts', []):
        yield from _body_parts(child)


def _body(root, load=None):
    plain, rich = [], []
    downloads = 0
    for mime, part in sorted(_body_parts(root), key=lambda p: p[0] == 'text/html'):
        if plain and mime == 'text/html':
            break
        body = part.get('body', {})
        if not body.get('data') and body.get('attachmentId') and load:
            downloads += 1
            if downloads > 4 or int(body.get('size', 0)) > MAX_FILE:
                raise GmailError(413, 'Письмо слишком большое. Откройте его в Gmail.')
            body = load(_string(body['attachmentId'], r'[a-zA-Z0-9_=-]{1,4096}'))
        elif not body.get('data'):
            continue
        raw = _decode(body)
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeError:
            content_type = next((h.get('value', '') for h in part.get('headers', [])
                                 if h.get('name', '').lower() == 'content-type'), '')
            charset = re.search(r'charset\s*=\s*["\x27]?([\w-]+)', content_type, re.I)
            name = charset[1].lower() if charset else 'utf-8'
            supported = {'windows-1251', 'cp1251', 'koi8-r', 'koi8-u', 'iso-8859-5',
                         'windows-1252', 'iso-8859-1', 'utf-16', 'utf-16le', 'utf-16be'}
            text = raw.decode(name if name in supported else 'utf-8', errors='replace')
        text = text.strip()
        if mime == 'text/html':
            parser = _Text()
            parser.feed(text)
            parser.close()
            rich.append(''.join(parser.values).strip())
        elif text:
            plain.append(text)
    text = '\n'.join(plain or rich).strip()
    if not text:
        raise GmailError(422, 'Текст письма недоступен. Проверьте вложения или откройте Gmail.')
    if len(text) > 100_000:
        raise GmailError(413, 'Письмо длиннее 100 000 символов. Вставьте нужную часть вручную.')
    return {'text': text}


class Gmail:
    def __init__(self):
        self.lock = threading.RLock()
        self.refresh_lock = threading.Lock()
        self.slots = threading.BoundedSemaphore(2)
        self.pending = self.session = None
        self.error = ''

    def disconnect(self):
        with self.lock:
            self.pending = self.session = None
            self.error = ''

    def status(self):
        with self.lock:
            if self.pending and time.monotonic() >= self.pending['until']:
                self.pending = None
                self.error = 'Время входа истекло. Повторите подключение Gmail.'
            return {'gmail': bool(self.session), 'gmailEmail': (self.session or {}).get('email', ''),
                    'gmailPending': bool(self.pending), 'gmailError': self.error}

    def connect(self, data, port):
        client = _string(data.get('clientId'), r'[a-zA-Z0-9_-]{1,260}\.apps\.googleusercontent\.com')
        secret = _string(data.get('clientSecret', ''), r'[!-~]{0,500}')
        state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(64)
        redirect = f'http://127.0.0.1:{port}/'
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
        params = dict(client_id=client, redirect_uri=redirect, scope=SCOPE, response_type='code',
                      access_type='offline', prompt='consent select_account', state=state,
                      code_challenge=challenge, code_challenge_method='S256')
        credentials = {'client_id': client}
        if secret:
            credentials['client_secret'] = secret
        with self.lock:
            if self.session:
                raise GmailError(409, 'Сначала отключите текущий аккаунт Gmail.')
            self.error = ''
            self.pending = dict(state=state, verifier=verifier, redirect=redirect,
                                credentials=credentials, until=time.monotonic() + 600)
        return {'url': AUTH + '?' + urlencode(params)}

    @staticmethod
    def _exchange(form):
        result = _json(TOKEN, form=form, limit=64 * 1024)
        token = result.get('access_token')
        refresh = result.get('refresh_token') or form.get('refresh_token')
        lifetime = result.get('expires_in', 3600)
        if (not isinstance(token, str) or not re.fullmatch(r'[\x21-\x7e]+', token)
                or refresh is not None and not isinstance(refresh, str)
                or not re.fullmatch(r'[1-9]\d{0,8}', str(lifetime))):
            raise GmailError(502, 'Google вернул некорректные данные доступа.')
        if (not isinstance(result.get('scope', SCOPE), str)
                or SCOPE not in result.get('scope', SCOPE).split()
                or str(result.get('token_type', 'Bearer')).lower() != 'bearer'):
            raise GmailError(403, 'Для поиска требуется доступ Gmail на чтение.')
        return dict(token=token, refresh=refresh, expiry=time.monotonic() + int(lifetime) - 60)

    def callback(self, query):
        with self.lock:
            pending = self.pending
            state = query.get('state', [])
            if (not self.status()['gmailPending'] or len(state) != 1 or not state[0].isascii()
                    or not pending.get('state') or not secrets.compare_digest(state[0], pending['state'])):
                raise GmailError(400, 'Ссылка входа устарела. Повторите подключение Gmail.')
            pending['state'] = None  # Single use, including concurrent callbacks.
        try:
            codes = query.get('code', [])
            if query.get('error') or len(codes) != 1 or not 1 <= len(codes[0]) <= 4096:
                raise GmailError(400, 'Вход в Google отменён или отклонён.')
            session = self._exchange(dict(pending['credentials'], grant_type='authorization_code',
                                          code=codes[0], code_verifier=pending['verifier'],
                                          redirect_uri=pending['redirect']))
            session['credentials'] = pending['credentials']
            session['email'] = _profile(session['token'])
        except Exception as exc:
            error = exc if isinstance(exc, GmailError) else GmailError(502, 'Не удалось подключить Gmail.')
            with self.lock:
                if pending is self.pending:
                    self.pending, self.error = None, str(error)
            raise error from None
        with self.lock:
            if self.pending is not pending:
                raise GmailError(409, 'Этот запрос входа уже отменён.')
            self.pending, self.session = None, session

    def _access(self):
        with self.refresh_lock:
            with self.lock:
                session = self.session
                if not session:
                    raise GmailError(409, 'Сначала подключите Gmail.')
            if time.monotonic() >= session['expiry']:
                if not session.get('refresh'):
                    raise GmailError(401, 'Срок доступа истёк. Подключите Gmail заново.')
                renewed = self._exchange(dict(session['credentials'], grant_type='refresh_token',
                                              refresh_token=session['refresh']))
                with self.lock:
                    if session is not self.session:
                        raise GmailError(409, 'Подключение Gmail изменилось.')
                    session.update(renewed)
            return session

    @staticmethod
    def _search(session, args):
        query = _string(args.get('query', ''), r'[^\x00-\x1f\ud800-\udfff]{0,1200}').strip()
        cursor = _string(args.get('pageToken', ''), r'[!-~]{0,2048}')
        params = {'q': query or DEFAULT_QUERY, 'maxResults': 12}
        if cursor:
            params['pageToken'] = cursor
        token = session['token']
        page = _get(token, 'messages', params)
        ids = [item['id'] for item in page.get('messages', [])][:12]
        def item(mid):
            try:
                return _message(token, session['email'], mid)
            except GmailError as e:
                if e.status != 404:
                    raise
                return None
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            messages = list(filter(None, pool.map(item, ids)))
        return {'messages': messages, 'nextPageToken': page.get('nextPageToken', '')}

    @staticmethod
    def _extract(session, args, action):
        mid = _string(args.get('id'), ID)
        path = 'messages/' + mid
        token = session['token']
        if action == 'body':
            return _body(_get(token, path, {'format': 'full'})['payload'],
                         load=lambda aid: _get(token, path + '/attachments/' + aid))
        aid = _string(args.get('attachmentId'), r'(?:[a-zA-Z0-9_=-]{1,4096}|inline:[0-9.]{0,120})')
        if aid.startswith('inline:'):
            root = _get(token, path, {'format': 'full'})['payload']
            body = next((p['body'] for p in _parts(root) if p.get('filename')
                         and p.get('partId', '') == aid[7:]), None)
            if not body:
                raise GmailError(404, 'Вложение не найдено.')
        else:
            body = _get(token, path + '/attachments/' + aid)
        return {'data': base64.b64encode(_decode(body)).decode('ascii')}

    def fetch(self, action, args):
        if action not in ('file', 'body', 'search', 'check'):
            raise GmailError(404, 'Метод не найден.')
        if not self.slots.acquire(blocking=False):
            raise GmailError(429, 'Дождитесь завершения запроса Gmail.')
        session = None
        try:
            with self.lock:
                session = self.session
            active = self._access()
            if active is not session:
                raise GmailError(409, 'Подключение Gmail изменилось.')
            if action == 'check':
                if _profile(active['token']).casefold() != active['email'].casefold():
                    raise GmailError(401, 'Аккаунт изменился. Подключите Gmail заново.')
                result = {'ok': True}
            else:
                result = self._search(active, args) if action == 'search' else self._extract(active, args, action)
            with self.lock:
                if active is not self.session:
                    raise GmailError(409, 'Подключение Gmail изменилось.')
            return result
        except GmailError as e:
            if e.status == 401:
                with self.lock:
                    if session is self.session:
                        self.session, self.error = None, str(e)
            raise
        except (ValueError, TypeError, AttributeError, KeyError, OverflowError, OSError, RecursionError):
            raise GmailError(502, 'Google вернул некорректные данные письма.') from None
        finally:
            self.slots.release()
