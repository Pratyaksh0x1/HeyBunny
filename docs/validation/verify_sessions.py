"""Repeat the authenticated concurrency checks after run_validation.py creates the synthetic smoke account."""
import json,sqlite3,pathlib,time,concurrent.futures,urllib.request,urllib.error,statistics,math
p=pathlib.Path('data/validation-runs/latest.json');report=json.loads(p.read_text())
with sqlite3.connect('data/auth.db') as db:
 rows=db.execute("SELECT id,payload FROM records WHERE kind='user' ORDER BY rowid DESC").fetchall()
 selected=next((x for x in rows if json.loads(x[1]).get('email','').startswith('smoke-') and json.loads(x[1]).get('email','').endswith('@example.test')),None)
 assert selected, 'Run the functional smoke check first'
 user_id,user=selected[0],json.loads(selected[1])
assert user
def session(index):
    results=[]; token=None
    def request(path,body=None):
        start=time.perf_counter()
        req=urllib.request.Request('http://127.0.0.1:8080/api'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json','User-Agent':f'HeyBunny-Authenticated-Agent/{index+1}',**({'X-User-JWT':token} if token else {})})
        try:
            with urllib.request.urlopen(req,timeout=20) as res: value=json.load(res)
            ok=value.get('available',True) is not False
        except Exception as exc: value={};ok=False
        results.append({'path':path,'ms':(time.perf_counter()-start)*1000,'ok':ok})
        return value,ok
    login,ok=request('/auth/login',{'email':user['email'],'password':'LocalTest!2026'})
    token=login.get('token')
    if token:
        for path in ['/cart','/orders','/shipping','/notifications']:request(path)
        request('/auth/logout',{})
    return {'authenticated':bool(token),'complete':bool(token) and len(results)==6 and all(r['ok'] for r in results),'calls':results}
runs=[]
for n in (10,25):
    t=time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool: sessions=list(pool.map(session,range(n)))
    elapsed=time.perf_counter()-t;calls=[c for s in sessions for c in s['calls']];times=sorted(c['ms'] for c in calls)
    run={'workers':n,'sessionsAuthenticated':sum(s['authenticated'] for s in sessions),'sessionsComplete':sum(s['complete'] for s in sessions),'calls':len(calls),'successfulCalls':sum(c['ok'] for c in calls),'throughput':len(calls)/elapsed,'p95Millis':times[math.ceil(len(times)*.95)-1],'p99Millis':times[math.ceil(len(times)*.99)-1],'meanMillis':statistics.mean(times),'routes':{path:{'calls':sum(c['path']==path for c in calls),'successful':sum(c['path']==path and c['ok'] for c in calls)} for path in ['/auth/login','/cart','/orders','/shipping','/notifications','/auth/logout']}}
    runs.append(run);print(json.dumps(run),flush=True)
report['authenticatedSessions']=runs
expired=0
with sqlite3.connect('data/auth.db') as db:
 for rid,payload in db.execute("SELECT id,payload FROM records WHERE owner=? AND kind='session'",(user_id,)).fetchall():
  record=json.loads(payload)
  if int(record.get('expiresAt',0))>int(time.time()):
   record['expiresAt']=0
   db.execute('UPDATE records SET payload=? WHERE id=?',(json.dumps(record),rid))
   expired+=1
report['syntheticSessionsExpiredAfterTesting']=expired
p.write_text(json.dumps(report,indent=2),encoding='utf8')
print('Expired active synthetic test sessions:',expired)

