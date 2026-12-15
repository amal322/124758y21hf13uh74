"""Check actual API methods through a loopback server. Upstreams are fakes."""
import json
from pathlib import Path
import sys
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import server
import test_server as fixture
import gmail_source
import slack_source


class ConnectionTests(unittest.TestCase):
    start_local = fixture.ServiceTests.setUp
    http = fixture.ServiceTests.http
    wait_for_idle = fixture.ServiceTests.wait_for_idle

    def setUp(self):
        self.start_local()
        https = patch.object(server.http.client, 'HTTPSConnection')
        self.https = https.start()
        self.addCleanup(https.stop)
        self.client = self.https.return_value
        self.reply = self.client.getresponse.return_value
        self.reply.status = 200
        self.reply.read.return_value = json.dumps({'id': 'check', 'object': 'model'}).encode()
        google = patch.object(gmail_source, '_json', return_value={'emailAddress': 'test@example.org'})
        self.google = google.start()
        self.addCleanup(google.stop)

    def check(self, provider, status=200):
        response = self.http('/api/check', {'provider': provider}, status)
        if status == 200:
            self.assertTrue(response['ok'])
            self.assertEqual(provider, response['provider'])
            self.assertTrue(0 <= time.time() - response['checkedAt'] < 10)
            self.assertTrue(response['message'])
        return response

    def test_checks_require_existing_session_and_local_headers(self):
        for provider in ('gmail', 'slack', 'openai'):
            self.check(provider, 409)
        self.check('unknown', 400)
        self.http('/api/check', {'provider':'gmail'}, 403, headers={'X-EGOX':''})
        self.http('/api/check', {'provider':'openai'}, 403, headers={'Origin':'https://invalid.example'})
        self.http('/api/check', {'provider':'slack'}, 403, headers={'Host':'invalid.example'})
        self.slack_mock.assert_not_called()
        self.google.assert_not_called()
        self.https.assert_not_called()

    def test_check_gmail_profile_only_and_identity_change(self):
        self.orders.gmail.session = dict(email='test@example.org', token='dummy-oauth-token',
                                         expiry=time.monotonic() + 500)
        response = self.check('gmail')
        self.assertTrue(response['gmail'])
        self.assertNotIn('dummy-oauth-token', json.dumps(response))
        self.assertEqual(self.google.call_count, 1)
        self.assertEqual(self.google.call_args.args[0], gmail_source.GMAIL + 'profile?fields=emailAddress')
        self.google.side_effect = gmail_source.GmailError(502, 'Нет ответа от Google.')
        self.check('gmail', 502)
        self.assertTrue(self.http('/api/status')['gmail'])
        self.google.side_effect = None
        self.google.return_value = {'emailAddress': 'other@example.org'}
        self.check('gmail', 401)
        self.assertFalse(self.http('/api/status')['gmail'])

    def test_check_slack_reads_permissions_per_channel_without_sync(self):
        config = dict(fixture.SYNC, channels=['C123','G456'])
        self.http('/api/connect', config)
        self.wait_for_idle()
        before = self.http('/api/messages')
        self.slack_mock.reset_mock()
        self.assertEqual(self.check('slack')['channels'], ['C123','G456'])
        calls = self.slack_mock.call_args_list
        self.assertEqual([c.args[0] for c in calls],
                         ['auth.test', 'conversations.history', 'conversations.history'])
        for expected, call in zip(config['channels'], calls[1:]):
            self.assertEqual(call.kwargs, dict(channel=expected, limit=1, latest='1.000000'))
        self.assertEqual(self.http('/api/messages'), before)

    def test_slack_failed_change_preserves_session_and_removed_permissions_hide_cache(self):
        self.http('/api/connect', fixture.SYNC)
        self.wait_for_idle()
        before = self.http('/api/messages')
        self.assertTrue(before['messages'])
        def blocked(method, token, **kwargs):
            if method == 'auth.test':
                return fixture.TEAM
            raise slack_source._SlackError('not_in_channel')
        self.slack_mock.side_effect = blocked
        error = self.http('/api/connect', dict(token='xoxb-next-credentials', channels=['G555']), 400)
        self.assertIn('G555', error['error'])
        self.assertEqual(self.orders.token, fixture.TOKEN)
        self.assertEqual(self.http('/api/messages'), before)
        self.check('slack', 400)
        self.assertFalse(self.http('/api/messages')['messages'])
        self.assertEqual(self.http('/api/status')['channels'], ['C12345'])

    def test_slack_changes_without_key_and_disconnect(self):
        self.http('/api/connect', fixture.SYNC)
        self.wait_for_idle()
        config = dict(keepToken=True, channels=['C5678'], days=3)
        result = self.http('/api/connect', config)
        self.wait_for_idle()
        self.assertEqual(result['channels'], config['channels'])
        self.assertEqual(self.orders.token, fixture.TOKEN)
        self.assertEqual(self.http('/api/status')['days'], 3)
        self.http('/api/disconnect', {})
        self.assertFalse(self.orders.token)
        self.http('/api/connect', config, 400)
        self.check('slack', 409)

    def test_slack_check_honors_rate_limit_and_redacts_errors(self):
        self.http('/api/connect', fixture.SYNC)
        self.wait_for_idle()
        self.slack_mock.side_effect = [
            fixture.TEAM, slack_source._SlackError('ratelimited', 60)]
        self.check('slack', 429)
        n = self.slack_mock.call_count
        self.check('slack', 429)
        self.assertEqual(n, self.slack_mock.call_count)
        self.assertGreater(self.http('/api/status')['retryAfter'], 50)

    def test_openai_verify_preserves_choices_and_does_not_generate(self):
        config = dict(key=fixture.KEY, model='main', models={'order':'alt','risks':'alt'},
                      verify=True)
        self.assertTrue(self.http('/api/model', config)['ok'])
        self.assertEqual(self.client.request.call_count, 2)
        self.client.request.reset_mock()
        status = self.check('openai')
        self.assertEqual(status['models'], config['models'])
        calls = self.client.request.call_args_list
        self.assertEqual([c.args for c in calls], [('GET','/v1/models/main'),('GET','/v1/models/alt')])
        self.assertTrue(all(c.args[0]=='api.openai.com' for c in self.https.call_args_list))
        for c in calls:
            self.assertEqual(c.kwargs['headers']['Authorization'], 'Bearer '+fixture.KEY)
            self.assertNotIn('body',c.kwargs)
        self.assertEqual(self.orders.key, fixture.KEY)
        self.ai_mock.assert_not_called()
        self.http('/api/model', {'keepKey':True,'models':{'risks':'task-special'},'verify':True})
        self.assertEqual(self.http('/api/status')['model'], 'main')
        self.assertEqual(self.http('/api/status')['models'], {'risks':'task-special'})
        self.http('/api/model', {'key':''})
        self.check('openai', 409)
        self.assertFalse(self.orders.key)

    def test_openai_verified_replacement_atomic_and_error_body_never_disclosed(self):
        self.http('/api/model', {'key':fixture.KEY, 'model':'old'})
        proposed = {'key':'sk-next-credentials', 'model':'new', 'verify':True}
        self.reply.read.return_value = proposed['key'].encode()
        for failure in [401,403,404,429,301,502]:
            self.reply.status = failure
            result = self.http('/api/model', proposed, 502 if failure==301 else failure)
            self.assertNotIn(proposed['key'], result['error'])
            self.assertEqual(self.orders.key, fixture.KEY)
            self.assertEqual(self.http('/api/status')['model'], 'old')
        self.reply.read.assert_not_called()
        self.reply.status = 200
        self.check('openai', 502)
        self.client.request.side_effect = OSError(fixture.KEY)
        self.check('openai', 502)
        self.http('/api/model', {'keepKey':True, 'model':fixture.KEY}, 400)
        self.http('/api/model', {'key':fixture.KEY,'models':{'risks':'sk-other-secret'}}, 400)
        self.http('/api/model', {'key':fixture.KEY, 'model':'..'}, 400)

    def test_disconnect_wins_over_inflight_verification(self):
        self.http('/api/model', {'key':fixture.KEY})
        def disconnect(*args, **kwargs):
            self.orders.set_model({'key':''})
        self.client.request.side_effect = disconnect
        self.http('/api/model', {'keepKey':True,'model':'changed','verify':True}, 409)
        self.assertFalse(self.http('/api/status')['llm'])


if __name__ == '__main__':
    unittest.main()
