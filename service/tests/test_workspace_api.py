"""Real loopback API with isolated data. No provider contacts or real photos."""
import base64
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_server as fixture
from test_workspace import snapshot
from workspace import WorkspaceStore


class StorageRoutes(unittest.TestCase):
    setUp = fixture.ServiceTests.setUp
    http = fixture.ServiceTests.http
    path = '/api/workspace'

    def put(self, scope, rev, data, code=200):
        return self.http(self.path, {'scope':scope, 'expected':rev, 'data':data}, code)

    def test_history_round_trip(self):
        self.assertEqual(self.http('/api/health')['storage'], 'sqlite')
        for scope in ('live', 'training'):
            current = self.path+'?scope='+scope
            head = self.path+'/head?scope='+scope
            self.assertEqual(self.http(head)['revision'], 0)
            a, b = snapshot(scope), snapshot(scope, name='Другая смена')
            self.put(scope, 0, a)
            self.put(scope, 1, b)
            self.put(scope, 1, a, 409)
            self.assertEqual(self.http(current)['data'], b)
            self.assertEqual(self.http(head)['revision'], 2)
            self.assertNotIn('data', self.http(head))
            self.assertEqual(self.http(current+'&revision=1')['data'], a)
            self.put(scope, 2, a)
            self.assertEqual(self.http(current)['data'], a)
            versions = self.http(self.path+'/history?scope='+scope)['versions']
            self.assertEqual([row['revision'] for row in versions], [3,2,1])
            self.http(current+'&revision=4',status=404)

    def test_corrupt_or_wrong_scope(self):
        for suffix in ('','?scope=both','?scope=live&scope=training','?scope=live&revision=-1',
                       '?scope=training&revision=1&revision=1','?scope=live&revision=0','?scope=live&extra=1'):
            self.http(self.path+suffix,status=400)
        self.put('training',0,snapshot(),400)
        self.put('live',0,snapshot('training'),400)
        self.put('live',True,snapshot(),400)
        self.put('training',0,{},400)
        self.http(self.path+'/backup',{'path':'unsafe'},400)
        self.assertIsNone(self.http(self.path+'?scope=live')['data'])

    def test_request_guards(self):
        self.http(self.path+'?scope=live',status=403,headers={'X-EGOX':'bad'})
        self.http(self.path+'/backup',{},403,headers={'Origin':'http://example.invalid'})
        self.http(self.path+'/backup',{},415,headers={'Content-Type':'text/plain'})
        self.http(self.path+'/backup',{'x':'1'*4000},413)
        self.http(self.path+'/photo?key=local-one',status=403,headers={'Host':'other.invalid'})
        data=snapshot()
        data['db']['events']=[{'details':'a'*1_310_000}]
        self.http('/api/model',{},413,headers={'Content-Length':'1310000'})
        self.put('live',0,data)

    def test_photo_backup(self):
        key = 'local-photo-001'
        path = self.path+'/photo'
        blob = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
        payload={'mime':'image/png','content':base64.b64encode(blob).decode()}
        self.http(path+'?key='+key,status=404)
        self.http(path,dict(payload,key=key,content='!notbase64'),400)
        self.http(path,dict(payload,key=key,mime='image/jpeg'),400)
        self.assertTrue(self.http(path,dict(payload,key=key))['stored'])
        self.assertEqual(self.http(path+'?key='+key),payload)
        self.put('live',0,snapshot())
        self.put('training',0,snapshot('training'))
        saved=Path(self.http(self.path+'/backup',{})['file'])
        self.assertEqual(saved.parent, self.cache/'backups')
        copy=WorkspaceStore(saved)
        self.assertEqual(copy.get_photo(key),('image/png',blob))
        for scope in ('live','training'):
            self.assertEqual(copy.get(scope)['data'], snapshot(scope))
