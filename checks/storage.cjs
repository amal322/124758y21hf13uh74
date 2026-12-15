/*
 * Run: node checks/storage.cjs   (Node 18+, Python 3.10+ on PATH, or set PYTHON)
 *
 * Only an isolated temporary database and a loopback HTTP port are used.
 * Two server processes in succession exercise actual disk persistence.
 * Every "client" has a fresh VM and empty preferences, so a browser cache
 * cannot accidentally make a broken round trip look successful.
 */
'use strict';
const {execFileSync, spawn} = require('node:child_process');
const {once} = require('node:events');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os');
const path = require('node:path'), vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const serve = `
import sys, os, threading
sys.path.insert(0, os.getcwd())
from service.server import Orders, Server

# No external services or credentials. Open an OS-assigned local port.
app = Orders(cache=sys.argv[1])
with Server(app, 0) as server:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    print(server.server_port, flush=True)
    try:
        sys.stdin.buffer.readline()
    finally:
        server.shutdown()
        thread.join()
        app.close()
`;
const request = `
from http.client import HTTPConnection
import json, sys
method, path, headers, body = json.loads(sys.stdin.buffer.read())
with_body = body.encode("utf-8") if body is not None else None
conn = HTTPConnection("127.0.0.1", int(sys.argv[1]), timeout=10)
conn.request(method, path, body=with_body, headers=headers)
response = conn.getresponse()
sys.stdout.buffer.write(str(response.status).encode("ascii") + b"\\n" + response.read())
conn.close()
`;

async function withService(directory, run) {
  const proc = spawn(python, ['-I', '-B', '-u', '-c', serve, directory], {
    cwd: root, stdio: ['pipe', 'pipe', 'inherit']
  });
  const done = once(proc, 'close');
  const watchdog = setTimeout(() => proc.kill(), 15000);
  try {
    const port = await Promise.race([
      once(proc.stdout, 'data').then(([data]) => Number(data.toString().trim())),
      done.then(() => { throw Error('The service failed to start'); })
    ]);
    clearTimeout(watchdog);
    assert(Number.isInteger(port) && port > 0 && port < 65536, 'Invalid service port');
    run(port);
  } finally {
    clearTimeout(watchdog);
    proc.stdin.end();
    const guard = setTimeout(() => proc.kill(), 8000);
    try { assert.equal((await done)[0], 0, 'Temporary service exited abnormally'); }
    finally { clearTimeout(guard); }
  }
}

// Implement only the synchronous operations used by the private storage bridge.
// A separate HTTP client process keeps the application's original sync semantics.
function harness(port) {
  const origin = 'http://127.0.0.1:' + port;
  const responses = [];
  function send(method, route, headers = {}, body = null) {
    const url = new URL(route, origin);
    assert.equal(url.origin, origin);
    assert(url.pathname === '/' || /^\/api\/workspace(?:$|\/)/.test(url.pathname));
    assert(['GET', 'POST'].includes(method));
    const result = execFileSync(python, ['-I', '-B', '-c', request, String(port)], {
      cwd: root, encoding: 'utf8', timeout: 15000, maxBuffer: 48 * 1024 * 1024,
      input: JSON.stringify([method, url.pathname + url.search, {...headers, Origin: origin}, body])
    });
    const end = result.indexOf('\n');
    const status = Number(result.slice(0, end));
    const responseText = result.slice(end + 1);
    responses.push(status);
    return {status, responseText};
  }
  class XHR {
    open(method, route, async) {
      assert.equal(async, false);
      this.method = method;
      this.route = route;
      this.headers = {};
    }
    setRequestHeader(key, value) { this.headers[key] = value; }
    send(body) { Object.assign(this, send(this.method, this.route, this.headers, body)); }
  }
  const page = send('GET', '/');
  assert.equal(page.status, 200);
  const marker = page.responseText.match(/<meta name="egox-store" content="([^"]+)">/);
  assert.equal(marker?.[1], 'sqlite-v1', 'Missing SQLite marker on served HTML');
  const start = page.responseText.indexOf('const SEED=');
  const end = page.responseText.indexOf('</script>', start);
  assert(start > 0 && end > start);
  const app = new vm.Script('"use strict";\n' + page.responseText.slice(start,end)
    .replace(/\brender\(\);\s*$/, ''), {filename: 'bundled-app.js'});

  function read(scope) {
    const response = send('GET','/api/workspace?scope=' + scope, {'X-EGOX':'orders-v2'});
    assert.equal(response.status, 200);
    return JSON.parse(response.responseText);
  }
  function client(hash, memory = new Map()) {
    const notices = [];
    const location = new URL('/' + hash, origin);
    const document = {
      addEventListener(){}, querySelectorAll(){return [];},
      querySelector(selector) {
        if (selector === 'meta[name="egox-store"]') return {content: marker[1]};
        return ['#root', '#float'].includes(selector) ? {} : null;
      }
    };
    const localStorage = {
      getItem(key){return memory.get(key) ?? null;},
      setItem(key,value){memory.set(key,String(value));},
      removeItem(key){memory.delete(key);}
    };
    const window = {addEventListener(){}, location, document, localStorage, XMLHttpRequest:XHR};
    const ctx = vm.createContext({
      window, document, location, localStorage, XMLHttpRequest:XHR, notices,
      URL, TextEncoder, TextDecoder, Intl, console, assert, innerWidth:1440, innerHeight:900,
      setTimeout(){return 1;}, clearTimeout(){}
    });
    const run = code => vm.runInContext(code, ctx, {timeout:30000});
    app.runInContext(ctx, {timeout:30000});
    run(`render=()=>{}; toast=text=>notices.push(text);
         api8=()=>{throw Error('Unexpected connector request')};
         assert(onServer23 && !readError && storable && valid(db), 'Invalid workspace on startup');`);
    assert.equal(run('trainingMode16()'), hash === '#training');
    return run;
  }
  return {client, read, responses};
}

const order = "f={...blankFilters(), orderId:'train16_main'};";
function exercise(directory) {
  let approvedID, approvedSignature, savedRevision, savedEvents, liveRevision;
  return withService(directory, port => {
    const {read,client,responses} = harness(port);
    for (const scope of ['live', 'training']) {
      const fresh = read(scope);
      assert.equal(fresh.revision, 0);
      assert.equal(fresh.data, null);
    }
    const a = client('#training');
    a(`
      let panel23;
      modal=(key,title,contents)=>{panel23=contents};
      dataDialog();
      assert(panel23.includes('SQLite')&&panel23.includes('История версий'));
      assert(panel23.includes('ws23Download')&&panel23.includes('ws23Backup'));
      assert(rvPageFeed17().visits.length===0);
      rvInit22(); const isolated=rvPageFeed17();
      assert(isolated.prefs.fixture);
      const rev0=store23.revision;
      assert.equal(rvStore22(isolated,[isolated.items[0]],'ack'),'');
      assert.equal(store23.revision,rev0);
      f=blankFilters();
    `);
    a(order + `
      assert.equal(db.runs15.length, 0);
      assert(db.payroll21.length);
      assert(confirmShift16(currentShift16()), notices.join(' '));
      assert(storable);
      assert.equal(db.runs15.length, 0);`);
    approvedID = a('currentShift16().r.id');
    approvedSignature = a('currentShift16().p.signature');
    assert(approvedSignature);
    assert.equal(read('training').data.db.proposals16[0].signature, approvedSignature);

    // Independent clients compete over the same revision.
    const stale = client('#training');
    const b = client('#training');
    b(order);
    assert.equal(b('currentShift16().p.signature'), approvedSignature);
    assert.equal(b('currentShift16().r.id'), approvedID);
    b(`
      assert(launchShift16(currentShift16()), notices.join(' '));
      assert(storable);
      assert.equal(db.runs15.length, 1);
      const {r,o} = currentShift16();
      opSimulate15(o,r,'samsa');
      persist();
      assert(storable && valid(db));
      f=blankFilters();rvInit22();
      const model=rvModel22(rvPageFeed17());
      const issue=model.signals.find(s=>s.event?.type==='issue');
      assert(!model.feed.prefs.fixture && issue);
      assert.equal(rvStore22(model.feed,[issue],'resolved',{note:'Резерв подтверждён'}),'');
      assert(storable);`);
    savedEvents = b('db.runs15[0].events.length');
    assert(savedEvents > 0);
    const saved = read('training');
    savedRevision = saved.revision;
    assert.equal(saved.data.db.runs15[0].id, approvedID);
    assert.equal(saved.data.db.runs15[0].events.length, savedEvents);
    assert.equal(saved.data.reviews.entries[b('issue.id')].status, 'resolved');
    assert(responses.every(n => n === 200), 'Unexpected HTTP error before stale write');
    stale(`log('order','train16_main','test','stale entry');persist();assert.equal(storable,false);`);
    assert(responses.includes(409), 'Stale write must be rejected by the service');
    assert.equal(read('training').revision, savedRevision);

    const live = client('#workspace');
    live(`
      assert.equal(db.orders.length, 0);
      assert(!db.training16);
      assert.equal(rvHistory22(rvFeed17()).length, 0);
      log('loc',db.locs[0].id,db.locs[0].name,'Live test');
      persist();
      assert(storable);`);
    liveRevision = read('live').revision;
    assert(liveRevision > 0);
    assert.equal(read('training').revision, savedRevision);
  }).then(() => withService(directory, port => {
    // Fresh Python service, fresh browser state, same isolated SQLite file.
    const {read,client,responses} = harness(port);
    assert.equal(read('training').revision, savedRevision);
    assert.equal(read('live').revision, liveRevision);
    const t = client('#training');
    assert.equal(t('db.runs15[0].id'), approvedID);
    assert.equal(t('db.runs15[0].events.length'), savedEvents);
    t(`
      f=blankFilters();rvInit22();
      const model=rvModel22(rvPageFeed17());
      const issue=model.signals.find(s=>s.event?.type==='issue');
      assert.equal(issue.status,'resolved');
      assert.equal(issue.history[0].note,'Резерв подтверждён');
      assert(!db.events.some(e=>e.action==='Live test'||e.action==='stale entry'));`);
    const live = client('#workspace');
    live(`
      assert.equal(db.orders.length,0);
      assert.equal(db.events[0].action,'Live test');
      assert.equal(rvHistory22(rvFeed17()).length,0);`);
    assert(responses.every(n => n === 200));
  }));
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'egox-http-'));
  try {
    await exercise(dir);
    const next = path.join(dir,'migration');
    await withService(next,port=>{
      const {client,read}=harness(port);
      const prior=JSON.parse(fs.readFileSync(path.join(root,'frontend','data','seed.json'),'utf8'));
      prior.locs[0].name='Тест переноса v16';
      const memory=new Map([
        ['egox.network.01-16',JSON.stringify(prior)],
        ['egox.network.01-16-reviews17',JSON.stringify({entries:{item:{status:'ack'}}})]
      ]);
      const run=client('#workspace',memory);
      assert.equal(run('db.locs[0].name'),prior.locs[0].name);
      assert.equal(read('live').data.reviews.entries.item.status,'ack');
      assert.equal(memory.get('egox.network.01-16'),JSON.stringify(prior));
      run(`db.locs[0].name='Обновлено';persist();assert(storable)`);
      const r=client('#workspace',memory);
      assert.equal(r('db.locs[0].name'),'Обновлено');
      assert.equal(read('live').revision,2);
      r(`const data1=localCommit23(endpoint23()+'&revision=1').data;
        location.reload=()=>{};
        replace23(data1)`);
      assert.equal(read('live').revision,3);
      assert.equal(read('live').data.db.locs[0].name,prior.locs[0].name);
      assert.equal(read('training').revision,0);
    });
  }
  finally { fs.rmSync(dir,{recursive:true,force:true}); }
  console.log('PASS · SQLite HTTP persistence, shift signature, launch, Reviews, stale writes, restart, workspace isolation, v16 migration and restore');
})().catch(error => {
  console.error(String(error.stack || error).split('\n').map(s=>s.slice(0,220)).join('\n'));
  process.exitCode=1;
});
