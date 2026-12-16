"""Local HTTP adapter. Request host, origin and client header are checked by Handler."""
from __future__ import annotations

import base64
import binascii
import re
from urllib.parse import parse_qs

if __package__:
    from .workspace import WorkspaceError, MAX_DATA
else:
    from workspace import WorkspaceError, MAX_DATA

BASE = "/api/workspace"
LIMITS = {BASE: MAX_DATA + 2048, BASE + "/photo": 8_001_024, BASE + "/backup": 1024}


def _invalid():
    raise WorkspaceError(400, "Проверьте параметры запроса к базе.")


def _one(query, name):
    if len(query.get(name, ())) != 1:
        _invalid()
    return query[name][0]


def _strict(obj, *fields):
    if set(obj) != set(fields):
        _invalid()


def route(store, method, url, read_json):
    try:
        q = parse_qs(url.query, keep_blank_values=True, strict_parsing=True, max_num_fields=4)
    except ValueError:
        _invalid()
    path = url.path
    if method == 'GET' and path in (BASE, BASE+'/history', BASE+'/head'):
        scope = _one(q, 'scope')
        if scope not in ('live', 'training'):
            _invalid()
        if path == BASE and 'revision' in q:
            _strict(q, 'scope', 'revision')
            rev = _one(q, 'revision')
            if not re.fullmatch(r'[1-9][0-9]{0,15}', rev):
                _invalid()
            return store.get(scope, int(rev))
        _strict(q, 'scope')
        if path == BASE:
            return store.get(scope)
        info = store.history(scope)
        if path == BASE+'/head':
            items = info['versions']
            return items[0] if items else {'revision': 0, 'updatedAt': 0, 'bytes': 0}
        return info
    if method == 'GET' and path == BASE+'/photo':
        _strict(q, 'key')
        mime, blob = store.get_photo(_one(q, 'key'))
        return {'mime': mime, 'content': base64.b64encode(blob).decode('ascii')}
    if method == 'POST' and path in LIMITS:
        _strict(q)
        body = read_json(LIMITS[path])
        if path == BASE+'/backup':
            _strict(body)
            return {'file': str(store.backup())}
        if path == BASE+'/photo':
            _strict(body, 'key', 'mime', 'content')
            if not all(isinstance(v, str) for v in body.values()):
                _invalid()
            try:
                blob = base64.b64decode(body['content'], validate=True)
            except (binascii.Error, ValueError):
                _invalid()
            return store.put_photo(body['key'], body['mime'], blob)
        _strict(body, 'scope', 'expected', 'data')
        if body['scope'] not in ('live','training') or type(body['expected']) is not int or not 0 <= body['expected'] < 2**53 - 1:
            _invalid()
        return store.put(body['scope'], body['expected'], body['data'])
    raise WorkspaceError(404, "Метод базы не найден.")
