"""Small, reproducible local experiment; reports actual measurements, never paper results."""
import argparse
import concurrent.futures
import json
import statistics
import time
import urllib.request
import urllib.error
import os
import math
from pathlib import Path

def call(url, body=None, headers=None):
    request=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json',**(headers or {})})
    with urllib.request.urlopen(request,timeout=20) as response:return json.load(response)

def set_fault(port,kind,token):
    service=('catalog','search','cart','order','payment','inventory','auth','notification','recommendation','analytics','review','shipping')[port-8100]
    return call('http://127.0.0.1:8080/api/admin/fault',{'service':service,'fault':kind},{'X-User-JWT':token})

def sample():
    started=time.perf_counter()
    try:
        data=call('http://127.0.0.1:8080/api/products')
        ok=bool(data.get('products')) and not data.get('fallback')
    except (urllib.error.URLError,TimeoutError):ok=False
    return (time.perf_counter()-started)*1000,ok

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--fault',choices=['none','hard','gradual','cascade','partition','spike','transient','simultaneous'],default='none');parser.add_argument('--requests',type=int,default=50);parser.add_argument('--concurrency',type=int,default=5);args=parser.parse_args()
    ports=[8100,8101] if args.fault=='simultaneous' else [8100]
    credentials=dict(line.split(': ',1) for line in (Path(__file__).resolve().parents[1]/'data/admin-credentials.txt').read_text().splitlines())
    session=call('http://127.0.0.1:8080/api/auth/login',{'email':credentials['Email'],'password':credentials['Password']});token=session['token'];headers={'X-User-JWT':token}
    try:
        if args.fault!='none':
            for port in ports:set_fault(port,'hard' if args.fault=='simultaneous' else args.fault,token)
        start=time.perf_counter()
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.concurrency) as executor:results=list(executor.map(lambda _:sample(),range(args.requests)))
        durations=sorted(x[0] for x in results);success=sum(ok for _,ok in results)
        print(json.dumps({'fault':args.fault,'requests':len(results),'successfulFreshResponses':success,'freshResponsePercent':100*success/len(results),'meanMs':statistics.mean(durations),'p99Ms':durations[math.ceil(len(durations)*.99)-1],'throughputPerSecond':len(results)/(time.perf_counter()-start),'circuitMetrics':call('http://127.0.0.1:8080/api/metrics',headers=headers)},indent=2))
    finally:
        if args.fault!='none':
            for port in ports:set_fault(port,'none',token)
        call('http://127.0.0.1:8080/api/auth/logout',{},headers)

if __name__=='__main__':main()
