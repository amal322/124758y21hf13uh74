"""Loopback integration tests. All upstream Gmail / model calls are local doubles."""
import base64
import hashlib
import http.client
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit, parse_qs, urlencode

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import gmail_source as mail
import test_server as fixture


APP = {'clientId': '111-abc.apps.googleusercontent.com', 'clientSecret': 'test-desktop-value'}
ACCESS = 'offline-test-access'
REFRESH = 'offline-test-refresh'
CODE = 'test-authorization-code'
TOKENS = dict(access_token=ACCESS, expires_in=3600, refresh_token=REFRESH, scope=mail.SCOPE)
EMAIL = 'test+orders@example.org'
SUBJECT = 'Пример соглашения'
FILE = b'%PDF-1.3\xfe\xff'
BODY = 'Разрешено 200 часов.'


def encoded(value):
    raw = base64.urlsafe_b64encode(value).decode('ascii').rstrip('=')
    return {'size': len(value), 'data': raw}


MESSAGE = dict(id='123abc', snippet='A &amp; B', internalDate='1767211200000', payload=dict(
    headers=[dict(name='From', value=EMAIL), dict(name='Subject', value=SUBJECT)],
    parts=[dict(mimeType='multipart/alternative', parts=[
              dict(mimeType='text/plain', body=encoded(BODY.encode())),
              dict(mimeType='text/html', body=encoded(b'<p>html</p>'))]),
           dict(mimeType='application/pdf', filename='Order.pdf',
                body={'attachmentId': 'AA-b_3', 'size': len(FILE)}),
           dict(mimeType='text/plain', partId='0.9', filename='Contract.txt', body=encoded(b'attachment'))]))


class GmailTests(unittest.TestCase):
    setUp_server = fixture.ServiceTests.setUp
    http = fixture.ServiceTests.http

    def setUp(self):
        self.setUp_server()
        api = patch.object(mail, '_json', side_effect=self.google_mock)
        self.addCleanup(api.stop)
        self.api = api.start()
        self.search_params = {}
        self.code_exchange = None
        self.used_refresh = False

    def google_mock(self, url, *, token='', form=None, **kwargs):
        if url == mail.TOKEN:
            self.assertEqual(form['client_id'], APP['clientId'])
            self.assertEqual(form['client_secret'], APP['clientSecret'])
            if form['grant_type'] == 'refresh_token':
                self.assertEqual(form['refresh_token'], REFRESH)
                self.used_refresh = True
                return {k: v for k, v in TOKENS.items() if k != 'refresh_token'}
            self.assertEqual(form['code'], CODE)
            self.code_exchange = form
            return TOKENS
        self.assertTrue(url.startswith(mail.GMAIL))
        self.assertEqual(token, ACCESS)
        endpoint = urlsplit(url[len(mail.GMAIL):])
        if endpoint.path == 'profile':
            return {'emailAddress': EMAIL}
        if endpoint.path == 'messages':
            self.search_params = parse_qs(endpoint.query)
            return {'messages': [{'id': MESSAGE['id']}], 'nextPageToken': 'cursor'}
        if endpoint.path == 'messages/123abc':
            return MESSAGE
        if endpoint.path == 'messages/123abc/attachments/AA-b_3':
            return encoded(FILE)
        raise AssertionError('Unexpected endpoint')

    def begin(self):
        reply = self.http('/api/gmail/connect', APP)
        self.assertTrue(reply['url'].startswith(mail.AUTH + '?'))
        self.assertNotIn(APP['clientSecret'], reply['url'])
        auth = parse_qs(urlsplit(reply['url']).query)
        self.assertEqual(auth['scope'], [mail.SCOPE])
        self.assertEqual(auth['redirect_uri'], [self.origin + '/'])
        self.assertEqual(auth['code_challenge_method'], ['S256'])
        self.assertTrue(self.http('/api/status')['gmailPending'])
        return auth

    def callback(self, state, denied=False):
        query = {'state': state, 'error': 'denied'} if denied else {'state': state, 'code': CODE}
        client = http.client.HTTPConnection(self.host, timeout=3)
        try:
            client.request('GET', '/?' + urlencode(query))
            response = client.getresponse()
            self.assertEqual(response.status, 200)
            self.assertEqual(response.getheader('Referrer-Policy'), 'no-referrer')
            text = response.read().decode('utf-8')
            for secret in (ACCESS, REFRESH, CODE, APP['clientSecret'], state):
                self.assertNotIn(secret, text)
            return text
        finally:
            client.close()

    def login(self):
        auth = self.begin()
        self.assertIn('Gmail подключён', self.callback(auth['state'][0]))
        v = self.code_exchange['code_verifier']
        self.assertEqual(auth['code_challenge'], [encoded(hashlib.sha256(v.encode()).digest())['data']])
        self.assertEqual(self.code_exchange['redirect_uri'], self.origin + '/')
        state = self.http('/api/status')
        self.assertEqual(state['gmailEmail'], EMAIL)
        self.assertTrue(state['gmail'])
        self.assertFalse(state['gmailPending'])
        for secret in (ACCESS, REFRESH, CODE, APP['clientSecret']):
            self.assertNotIn(secret, json.dumps(state))
        return auth

    def test_oauth_state_pkce_and_one_time_use(self):
        self.http('/api/gmail/search', {}, 409)
        self.http('/api/gmail/connect', {'clientId': 'wrong-client'}, 400)
        self.http('/api/gmail/connect', APP, 403, headers={'Origin': 'https://other.invalid'})
        self.http('/api/gmail/connect', APP, 403, headers={'X-EGOX': ''})
        auth = self.begin()
        self.assertIn('устарела', self.callback('stale-state'))
        self.assertTrue(self.http('/api/status')['gmailPending'])
        self.assertIn('отменён', self.callback(auth['state'][0], True))
        self.assertFalse(self.http('/api/status')['gmailPending'])
        self.api.assert_not_called()
        auth = self.login()
        self.http('/api/gmail/connect', APP, 409)
        self.assertIn('устарела', self.callback(auth['state'][0]))
        self.assertEqual(self.api.call_count, 2)

    def test_contract_mail_extraction_and_refresh(self):
        self.login()
        self.orders.gmail.session['expiry'] = 1
        page = self.http('/api/gmail/search', {})
        self.assertTrue(self.used_refresh)
        self.assertEqual(self.orders.gmail.session['refresh'], REFRESH)
        self.assertEqual(self.search_params['q'], [mail.DEFAULT_QUERY])
        self.assertEqual(page['nextPageToken'], 'cursor')
        message = page['messages'][0]
        self.assertEqual(message['from'], EMAIL)
        self.assertEqual(message['subject'], SUBJECT)
        self.assertEqual(message['snippet'], 'A & B')
        self.assertIn('test%2Borders%40example.org#all/123abc', message['url'])
        self.assertEqual(message['attachments'][0]['name'], 'Order.pdf')
        self.assertEqual(message['attachments'][1]['id'], 'inline:0.9')
        self.assertNotIn(BODY, json.dumps(message, ensure_ascii=False))
        self.http('/api/gmail/search', {'query': 'has:attachment', 'pageToken': 'next'})
        self.assertEqual(self.search_params['q'], ['has:attachment'])
        self.assertEqual(self.search_params['pageToken'], ['next'])
        self.assertEqual(self.http('/api/gmail/body', {'id': message['id']}), {'text': BODY})
        for item, original in zip(message['attachments'], (FILE, b'attachment')):
            result = self.http('/api/gmail/file', {'id': message['id'], 'attachmentId': item['id']})
            self.assertEqual(base64.b64decode(result['data']), original)
        self.assertFalse(self.http('/api/gmail/disconnect', {})['gmail'])
        self.assertIsNone(self.orders.gmail.session)
        self.http('/api/gmail/file', {'id': '123abc', 'attachmentId': 'AA-b_3'}, 409)
        for path in self.cache.rglob("*"):
            if not path.is_file(): continue
            for secret in (ACCESS, REFRESH, APP['clientSecret'], SUBJECT):
                self.assertNotIn(secret.encode(), path.read_bytes())

    def test_detached_body_does_not_include_forwarded_mail(self):
        self.login()
        parts = [
            dict(mimeType='message/rfc822', filename='forward.eml',
                 parts=[dict(mimeType='text/plain', body=encoded(b'other contract'))]),
            dict(mimeType='text/html', body={'attachmentId': 'unused-html'}),
            dict(mimeType='text/plain', body={'attachmentId': 'unnamed-file'},
                 headers=[{'name': 'Content-Disposition', 'value': 'attachment'}]),
            dict(mimeType='text/plain', body={'attachmentId': 'body-id'}),
            dict(mimeType='text/plain', filename='file.txt', body={'attachmentId': 'unused-file'}),
        ]
        self.api.reset_mock()
        self.api.side_effect = [{'payload': {'parts': parts}}, encoded(BODY.encode())]
        self.assertEqual(self.http('/api/gmail/body', {'id': '123abc'}), {'text': BODY})
        self.assertEqual(self.api.call_count, 2)
        self.assertEqual(self.api.call_args.args[0], mail.GMAIL + 'messages/123abc/attachments/body-id')

    def test_malformed_mail_and_refresh_are_provider_errors(self):
        self.login()
        self.api.side_effect = [{'payload': {'parts': [None]}}, {'size': 500, 'data': 'YQ=='},
                                {'access_token': ['broken']}]
        self.http('/api/gmail/body', {'id': '123abc'}, 502)
        self.http('/api/gmail/file', {'id': '123abc', 'attachmentId': 'AA-b_3'}, 502)
        self.orders.gmail.session['expiry'] = 1
        self.http('/api/gmail/search', {}, 502)
        self.assertEqual(self.orders.gmail.session['token'], ACCESS)

    def test_size_errors_and_invalid_paths(self):
        self.login()
        self.http('/api/gmail/body', {'id': '../profile'}, 400)
        self.http('/api/gmail/file', {'id': 'id', 'attachmentId': 'https://example.org/'}, 400)
        self.http('/api/gmail/search', {'query': 'Q'*1201}, 400)
        self.http('/api/gmail/send', {}, 404)
        self.assertEqual(self.api.call_count, 2)
        with patch.object(mail, 'MAX_FILE', 3):
            self.http('/api/gmail/file', {'id': '123abc', 'attachmentId': 'AA-b_3'}, 413)
        with patch.object(mail, '_json', side_effect=mail.GmailError(401, 'Повторите вход.')):
            self.http('/api/gmail/search', {}, 401)
        self.assertFalse(self.http('/api/status')['gmail'])

    def test_disconnect_cancels_pending_and_inflight_oauth(self):
        auth = self.begin()
        self.orders.gmail.pending['until'] = 1
        self.assertFalse(self.http('/api/status')['gmailPending'])
        self.assertIn('устарела', self.callback(auth['state'][0]))
        self.api.assert_not_called()
        auth = self.begin()
        def late(*args, **kwargs):
            self.orders.gmail.disconnect()
            return self.google_mock(*args, **kwargs)
        self.api.side_effect = late
        self.assertIn('отменён', self.callback(auth['state'][0]))
        self.assertFalse(self.http('/api/status')['gmail'])

    def test_html_is_plain_text_only(self):
        root = {'mimeType': 'text/html',
                'body': encoded(b'<head><title>no</title></head><script>no</script><p>Example &amp; terms</p>')}
        self.assertEqual(mail._body(root), {'text': 'Example & terms'})

    def test_cyrillic_legacy_email(self):
        root = {'mimeType': 'text/plain', 'headers': [{'name': 'Content-Type',
                 'value': 'text/plain; charset="windows-1251"'}], 'body': encoded(BODY.encode('cp1251'))}
        self.assertEqual(mail._body(root), {'text': BODY})

    def test_models_per_task_and_assist(self):
        body = {'kind': 'risks', 'data': {}}
        with patch.object(fixture.llm, 'assist', create=True, return_value={'summary':'ok'}) as mock:
            self.http('/api/assist', body, 409)
            for config in ({'other':'test'}, {'order':'invalid model'}, [], None):
                self.http('/api/model', {'key': fixture.KEY, 'models': config}, 400)
            key = {'key': fixture.KEY, 'model': 'general'}
            self.http('/api/model', {**key, 'models': {'order': 'orders', 'risks':'cost', 'brief':''}})
            self.assertEqual(self.http('/api/model', key)['models'], {'order': 'orders', 'risks':'cost'})
            self.assertEqual(self.http('/api/assist', body)['result'], {'summary':'ok'})
            mock.assert_called_with(body, fixture.KEY, 'cost')
            self.http('/api/assist', {'kind':'brief'})
            mock.assert_called_with({'kind':'brief'}, fixture.KEY, 'general')
            self.http('/api/assist', {'kind':'unsupported'}, 400)
            self.ai_mock.return_value = {}
            self.http('/api/parse', {'text': 'brief'})
            self.ai_mock.assert_called_with('brief', fixture.TAX, fixture.KEY, 'orders')
            changes = {'keepKey':True, 'model':'new-default', 'models':{'risks':'updated'}}
            self.assertTrue(self.http('/api/model', changes)['llm'])
            self.http('/api/assist', body)
            mock.assert_called_with(body, fixture.KEY, 'updated')
            self.http('/api/parse', {'text':'other'})
            self.ai_mock.assert_called_with('other', fixture.TAX, fixture.KEY, 'new-default')
            self.assertFalse(self.http('/api/model', {'key':'', 'keepKey':True})['models'])
            self.assertIn('ключ', self.http('/api/model', changes, 400)['error'])


if __name__ == '__main__':
    unittest.main()
