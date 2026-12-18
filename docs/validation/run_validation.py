"""Repeat the local validation suite from the project root. Writes measured evidence to data/validation-runs/latest.json."""
import sys, json, time, pathlib, statistics, math, urllib.request, urllib.error, concurrent.futures, subprocess, datetime
ROOT=pathlib.Path.cwd()
sys.path.insert(0,str(ROOT/'scripts'))
from compare import call
OUT=ROOT/'data/validation-runs/latest.json'
OUT.parent.mkdir(parents=True,exist_ok=True)
credentials=dict(line.split(': ',1) for line in (ROOT/'data/admin-credentials.txt').read_text().splitlines())
session=call('/auth/login',{'email':credentials['Email'],'password':credentials['Password']})
token=session['token']
assert session['user']['role']=='admin'
def admin(path,body=None):return call('/admin/'+path,body,token)
def save(): OUT.write_text(json.dumps(report,indent=2),encoding='utf8')
def stamp():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def log(msg):print(msg,flush=True)
def trial(target,fault,n,concurrency):
    start=admin('compare',{'target':target,'fault':fault,'requests':n,'concurrency':concurrency})
    log(f'RUN {target} / {fault}, {n} calls x 4 modes, {concurrency} concurrency, id {start["id"]}')
    last=''
    while True:
        state=admin('comparisons')
        if state['progress']!=last: last=state['progress'];log(last)
        if not state['running']:
            result=state['current']
            report['comparisons'].append(result);save()
            log(f'DONE {target} {fault}: {result["status"]}')
            return
        time.sleep(1.5)
def sample(index,paths):
    path=paths[index%len(paths)]
    started=time.perf_counter()
    req=urllib.request.Request('http://127.0.0.1:8080/api'+path,headers={'User-Agent':f'HeyBunny-Research-Agent/{index%100+1}','Accept':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=25) as resp:
            data=json.load(resp); code=resp.status
        available=not (data.get('available') is False) and code==200 and (('products' in data and len(data['products'])>0) if path.startswith('/products') and not path.startswith('/products/') else True)
        fallback=bool(data.get('fallback')); error=None
    except Exception as ex: available=False; fallback=False; code=getattr(ex,'code',0);error=type(ex).__name__
    return {'path':path,'ms':(time.perf_counter()-started)*1000,'available':available,'fresh':available and not fallback,'fallback':fallback,'status':code,'error':error}
def load(n,concurrency,paths,scenario):
    log(f'LOAD {scenario}: {n} calls, {concurrency} workers')
    t=time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool: rows=list(pool.map(lambda i:sample(i,paths),range(n)))
    seconds=time.perf_counter()-t; durations=sorted(r['ms'] for r in rows)
    result={'scenario':scenario,'requests':n,'concurrency':concurrency,'seconds':seconds,'throughput':n/seconds,'availabilityPercent':100*sum(r['available'] for r in rows)/n,'freshPercent':100*sum(r['fresh'] for r in rows)/n,'meanMillis':statistics.mean(durations),'p95Millis':durations[math.ceil(n*.95)-1],'p99Millis':durations[math.ceil(n*.99)-1],'byEndpoint':{}}
    for path in paths:
        subset=[r for r in rows if r['path']==path]
        if subset: result['byEndpoint'][path]={'requests':len(subset),'available':sum(r['available'] for r in subset),'fresh':sum(r['fresh'] for r in subset),'fallback':sum(r['fallback'] for r in subset),'errors':sum(not r['available'] for r in subset)}
    report['load'].append(result);save();log(json.dumps(result))
    return result
status=admin('status')
report={'startedAt':stamp(),'initialStatus':status,'comparisons':[],'load':[],'smoke':{},'errors':[]}
save()
prior={s['service']:s['fault'] for s in status['services']}
try:
    if status['benchmarkRunning']:raise RuntimeError('Another comparison is already running')
    for service,fault in prior.items():
        if fault!='none':admin('fault',{'service':service,'fault':'none'})
    # Actual local functional test; creates an isolated test customer/order, simulated payment.
    log('SMOKE: full local order workflow')
    proc=subprocess.run([sys.executable,'scripts/smoke.py'],capture_output=True,text=True,timeout=120)
    report['smoke']={'exitCode':proc.returncode,'stdout':proc.stdout,'stderr':proc.stderr};save();log(proc.stdout);log(proc.stderr)
    report['afterSmokeStatus']=admin('status');save()
    # Six comparisons faithful to local runner semantics; paper S6 simultaneous locally uses payment and catalog.
    for target,fault,n,c in [('payment','hard',24,8),('payment','gradual',36,12),('inventory','cascade',24,12),('payment','partition',24,12),('payment','spike',48,16),('payment','simultaneous',24,12),('catalog','hard',60,12)]:
        try:trial(target,fault,n,c)
        except Exception as e:report['errors'].append(f'{target}/{fault}: {type(e).__name__}: {e}');save();log(report['errors'][-1])
    # Gateway mixed workload, separate from internal read-only probes.
    paths=['/products','/products?q=iphone','/products/product-101','/recommendations?productId=product-101','/reviews?productId=product-101']
    for workers,n in [(10,200),(25,250),(50,300),(100,400)]:
        load(n,workers,paths,'healthy mixed storefront')
    # Paper S6 targets all three services. Manual actual application-layer hard faults; measure public browse/search isolation and safe recovery.
    for service in ['payment','inventory','search']:admin('fault',{'service':service,'fault':'hard'})
    try:load(150,25,paths,'S6 triple hard fault: payment + inventory + search')
    finally:
        for service in ['payment','inventory','search']:admin('fault',{'service':service,'fault':'none'})
    log('Waiting for search circuit recovery')
    time.sleep(4)
    load(100,10,paths,'post-fault recovery')
    report['finalHealthyStatus']=admin('status');save()
except Exception as e:report['errors'].append(f'{type(e).__name__}: {e}');save();log(report['errors'][-1])
finally:
    for service,fault in prior.items():
        try:admin('fault',{'service':service,'fault':fault})
        except Exception as e:report['errors'].append(f'restore {service}: {e}')
    try:report['restoredStatus']=admin('status')
    except Exception as e:report['errors'].append(str(e))
    report['finishedAt']=stamp();save()
    try:call('/auth/logout',{},token)
    except:pass
    log('VALIDATION COMPLETE')
