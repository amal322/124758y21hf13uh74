"""Slack offline contract tests. All network calls are replaced, including auth."""
import io
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import slack_source as slack

BOT = "xoxb-" + "unit-test-placeholder"
NOW = 1_780_000_000
FIRST = "1779999800.000007"
SECOND = "1779999900.123451"
THIRD = "1779999910.123452"
TEAM = dict(ok=True, team="Test", team_id="T123", url="https://example.slack.com/", bot_id="B123")


def message(ts=SECOND, text="Auto Repair · 50 ч", **extra):
    return dict(type="message", user="U123", ts=ts, text=text, **extra)


def page(*messages, **extra):
    return dict(ok=True, messages=list(messages), **extra)


class FakeResponse(io.BytesIO):
    def __init__(self, data, status=200, retry=60):
        super().__init__(json.dumps(data).encode() if isinstance(data, dict) else data)
        self.status = status
        self.retry = retry

    def getheader(self, name, default):
        return str(self.retry) if name == "Retry-After" else default


class ConnectorTests(unittest.TestCase):
    def setUp(self):
        self.sleep = patch.object(slack.time, "sleep")
        self.sleep.start()
        self.addCleanup(self.sleep.stop)
        clock = patch.object(slack.time, "time", return_value=NOW)
        self.clock = clock.start()
        self.addCleanup(clock.stop)
        http = patch.object(slack.http.client, "HTTPSConnection")
        self.http = http.start()
        self.addCleanup(http.stop)
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.dbfile = os.path.join(fixture.name, "cache.sqlite")
        self.db = self.connect()
        slack.init(self.db)
        slack.bind(self.db, TEAM)

    def connect(self):
        db = sqlite3.connect(self.dbfile)
        db.row_factory = sqlite3.Row
        self.addCleanup(db.close)
        return db

    def reply(self, *data):
        self.http.return_value.getresponse.side_effect = [
            FakeResponse(payload) if isinstance(payload, dict) else payload for payload in data
        ]

    def params(self, n=-1):
        calls = self.http.return_value.request.call_args_list
        return {k: v[0] for k, v in parse_qs(urlsplit(calls[n].args[1]).query).items()}

    def pull(self, *channels, db=None, days=7):
        return slack.sync(db or self.db, BOT, list(channels or ["C123"]), days)

    def items(self, *channels):
        return slack.list_messages(self.db, list(channels or ["C123"]))

    def test_valid_identity_fixed_host_no_secret_in_body_or_url(self):
        self.reply(TEAM)
        identity = slack.verify(BOT)
        self.assertEqual(identity["team_id"], TEAM["team_id"])
        self.assertNotIn(BOT, str(identity))
        slack.bind(self.db, identity)
        self.http.assert_called_once_with("slack.com", timeout=12)
        request = self.http.return_value.request.call_args
        self.assertEqual(request.args, ("POST", "/api/auth.test"))
        self.assertEqual(request.kwargs["headers"]["Authorization"], "Bearer " + BOT)
        self.assertNotIn(BOT, "\n".join(self.db.iterdump()))

    def test_reject_non_bot_and_untrusted_origin(self):
        self.assertFalse(slack.verify("xoxp-unit-fixture")["ok"])
        self.http.assert_not_called()
        self.reply(dict(TEAM, bot_id=""), dict(TEAM, url="https://fake.slack.com.invalid/"),
                   FakeResponse(b"", 302))
        for _ in range(3):
            self.assertFalse(slack.verify(BOT)["ok"])

    def test_network_errors_and_credentials_redacted(self):
        self.reply(OSError(BOT), {"ok": False, "error": BOT}, FakeResponse(b"{bad"), FakeResponse(b"", 401))
        for _ in range(4):
            output = slack.verify(BOT)
            self.assertFalse(output["ok"])
            self.assertNotIn(BOT, str(output))

    def test_only_explicit_channels_and_valid_window(self):
        self.assertFalse(self.pull("D123")["ok"])
        self.assertFalse(self.pull("#channel")["ok"])
        self.assertFalse(self.pull("G123", days=0)["ok"])
        self.assertFalse(self.pull("G123", days=366)["ok"])
        self.assertFalse(slack.sync(self.db, BOT, [])["ok"])
        self.http.assert_not_called()

    def test_cursor_then_timestamp_pages_and_exact_ids(self):
        self.reply(page(message(THIRD), has_more=True, response_metadata={"next_cursor": "abc+="}),
                   page(message(SECOND), has_more=True), page(message(FIRST)))
        result = self.pull("C123", "C123", days=3)
        self.assertTrue(result["ok"])
        self.assertFalse(result["pending"])
        self.assertEqual(result["added"], 3)
        self.assertEqual(result["pages"], 3)
        self.assertEqual(self.params(0)["oldest"], f"{NOW - 3*86400}.000000")
        self.assertEqual(self.params(1)["cursor"], "abc+=")
        self.assertEqual(self.params()["latest"], SECOND)
        self.assertNotIn("cursor", self.params())
        self.assertEqual(self.items()[-1]["id"], f"T123:C123:{FIRST}")
        self.assertEqual(self.items()[-1]["url"], "https://example.slack.com/archives/C123/p1779999800000007")

    def test_dedupe_edits_and_preserve_microseconds(self):
        almost = "1779999900.123452"
        self.reply(page(message(SECOND)), page(message(SECOND)),
                   page(message(SECOND, text="New request", edited={"ts": THIRD}), message(almost)))
        self.assertEqual(self.pull()["added"], 1)
        self.assertEqual(self.pull()["added"], 0)
        result = self.pull(db=self.connect())
        self.assertEqual(self.params()["oldest"], "1779999780.123451")
        self.assertEqual((result["added"], result["updated"]), (1, 1))
        self.assertEqual(len(self.items()), 2)
        self.assertEqual(self.items()[1]["text"], "New request")
        self.assertEqual(self.items()[1]["edited"], THIRD)
        self.assertEqual(self.items()[0]["ts"], almost)

    def test_explicit_deletions_and_blank_edits_remove_stale_sources(self):
        self.reply(page(message(FIRST), message(SECOND), message(THIRD)),
                   page(message(FIRST, subtype='tombstone', hidden=True),
                        message(SECOND, text='', edited={'ts': THIRD})),
                   page(message('1779999912.000003', subtype='message_deleted', deleted_ts=THIRD, hidden=True)))
        self.assertEqual(self.pull()['added'], 3)
        self.assertEqual(self.pull()['updated'], 2)
        self.assertEqual([r["ts"] for r in self.items()], [THIRD])
        self.assertEqual(self.pull()['updated'], 1)
        self.assertFalse(self.items())

    def test_malformed_page_rolls_back_deletions(self):
        self.reply(page(message(SECOND)),
                   page(message(SECOND, subtype='tombstone'), message(THIRD, text='\ud800')), page())
        self.assertEqual(self.pull()['added'], 1)
        self.assertFalse(self.pull()['ok'])
        self.assertTrue(self.pull()['ok'])  # Confirm channel access again.
        self.assertEqual([r["ts"] for r in self.items()], [SECOND])

    def test_rate_limit_shared_by_workspace_and_survives_restart(self):
        self.reply(page(message()), FakeResponse(b"", 429, retry=95))
        result = self.pull("C123", "C456", "C789")
        self.assertFalse(result["ok"])
        self.assertEqual(result["retry_after"], 95)
        self.clock.return_value += 30
        retry = self.pull("C999", db=self.connect())
        self.assertEqual(retry["retry_after"], 65)
        self.assertEqual(self.http.call_count, 2)
        self.clock.return_value += 70
        self.reply(page(message()), page())
        self.assertTrue(self.pull("C123", "C456")["ok"])
        self.assertEqual(self.params(-2)["channel"], "C456")

    def test_rate_limit_mid_page_preserves_cursor(self):
        self.reply(page(message(THIRD), response_metadata={"next_cursor": "abc=="}),
                   FakeResponse(b"", 429, 25))
        self.assertTrue(self.pull()["pending"])
        self.clock.return_value += 26
        self.reply({"ok": False, "error": "invalid_cursor"}, page(message(SECOND)))
        self.assertTrue(self.pull(db=self.connect())["ok"])
        self.assertEqual(self.params(-2)["cursor"], "abc==")
        self.assertEqual(self.params()["latest"], THIRD)
        self.assertEqual(len(self.items()), 2)

    def test_channel_errors_do_not_block_other_channels(self):
        self.reply({"ok": False, "error": "not_in_channel"}, page(message()))
        result = self.pull("C123", "G456")
        self.assertFalse(result["ok"])
        self.assertIn("C123", result["errors"][0])
        self.assertEqual(self.items(), [])
        self.assertEqual(len(self.items("G456")), 1)

    def test_bounded_round_robin(self):
        with patch.object(slack, "_MAX_PAGES", 2):
            self.reply(page(message(THIRD), has_more=True), page(message(SECOND)))
            self.assertTrue(self.pull("C123", "G456")["pending"])
            self.assertEqual(self.params()["channel"], "G456")
        self.reply(page(message(FIRST)))
        self.assertTrue(self.pull()["ok"])
        self.assertEqual(self.params()["latest"], THIRD)

    def test_disconnect_stops_pagination(self):
        self.reply(page(message(), has_more=True))
        result = slack.sync(self.db, BOT, ["C123", "C456"],
                            cancelled=lambda: self.http.call_count > 0)
        self.assertTrue(result["pending"])
        self.assertEqual(self.http.call_count, 1)

    def test_same_hours_in_different_environments(self):
        brief = "Auto Repair\n50h\nPhone Repair Shop\n50h"
        self.reply(page(message(text=brief)))
        self.assertEqual(self.pull()["added"], 1)
        self.assertEqual(self.items()[0]["text"], brief)

    def test_blocks_attachments_and_skip_non_post_events(self):
        rich = [{"type": "rich_text", "elements": [
            {"type": "rich_text_section", "elements": [
                {"type": "text", "text": "Ремонт авто "}, {"type": "text", "text": "120 ч"}
            ]}]}]
        card = [{"type": "section", "text": {"type": "mrkdwn", "text": "*Auto Repair* 50h"},
                 "fields": [{"type": "plain_text", "text": "City &amp; area"}]}]
        self.reply(page(message(THIRD, subtype="channel_join"),
                        message(SECOND, text="Ремонт авто 120 ч", blocks=rich),
                        message(FIRST, text="Auto Repair 50h", subtype="bot_message", blocks=card,
                                attachments=[{"fields": [{"title": "Deadline", "value": "2027-02-19"}]}])))
        self.assertEqual(self.pull()["added"], 2)
        self.assertEqual(self.items()[0]["text"], "Ремонт авто 120 ч")
        self.assertEqual(self.items()[1]["text"], "*Auto Repair* 50h\nCity & area\nDeadline\n2027-02-19")

    def test_malformed_page_does_not_advance_progress(self):
        self.reply(page(message(), message("bad ts")), page(has_more=True), page(message()))
        self.assertFalse(self.pull()["ok"])
        self.assertEqual(self.items(), [])
        self.assertFalse(self.pull()["ok"])
        self.assertTrue(self.pull()["ok"])
        self.assertEqual(self.params()["oldest"], self.params(0)["oldest"])

    def test_bot_and_access_isolation(self):
        self.reply(page(message(SECOND)), page(message(FIRST)), {"ok": False, "error":"not_in_channel"})
        self.pull()
        self.assertEqual(len(self.items()), 1)
        slack.bind(self.db, dict(TEAM, bot_id="B987"))
        self.assertEqual(self.items(), [])
        self.pull()
        self.assertEqual(len(self.items()), 1)
        self.assertEqual(self.items()[0]["ts"], FIRST)
        self.pull()
        self.assertEqual(self.items(), [])

    def test_unauthorized_channel_cannot_starve_working_channel(self):
        self.reply({"ok":False, "error":"missing_scope"}, page(message()))
        with patch.object(slack, "_MAX_PAGES", 1):
            self.pull("G123", "C123")
            self.pull("G123", "C123")
        self.assertEqual(self.params()["channel"], "C123")
        self.assertEqual(len(self.items()), 1)

    def test_workspace_selection_page_offsets_and_clear(self):
        self.reply(page(message(SECOND), message(THIRD)), page(message(SECOND)))
        self.pull()
        self.assertEqual(slack.list_messages(self.db, ["C123"], 1, 1)[0]["ts"], SECOND)
        slack.bind(self.db, dict(TEAM, team_id="T321", url="https://second.slack.com/"))
        self.assertEqual(self.items(), [])
        self.pull(db=self.connect())
        self.assertEqual(self.items()[0]["id"], f"T321:C123:{SECOND}")
        slack.bind(self.db, TEAM)
        self.assertEqual(self.items(), [])
        self.reply(page())
        self.pull()
        self.assertEqual(len(self.items()), 2)
        slack.clear(self.db)
        self.assertFalse(self.pull()["ok"])
        slack.bind(self.db, TEAM)
        self.assertEqual(self.items(), [])


if __name__ == "__main__":
    unittest.main()
