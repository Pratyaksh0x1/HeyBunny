"""Run an admin-authorized four-mode comparison and print measured results."""
from pathlib import Path
import argparse, json, time, urllib.request

BASE='http://127.0.0.1:8080/api'
def call(path,body=None,token=None):
    headers={'Content-Type':'application/json'}
    if token:headers['X-User-JWT']=token
    req=urllib.request.Request(BASE+path,data=json.dumps(body).encode() if body is not None else None,headers=headers)
    with urllib.request.urlopen(req,timeout=25) as response:return json.load(response)

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--target',default='catalog');parser.add_argument('--fault',default='hard');parser.add_argument('--requests',type=int,default=40);parser.add_argument('--concurrency',type=int,default=4);args=parser.parse_args()
    credentials=dict(line.split(': ',1) for line in (Path(__file__).resolve().parents[1]/'data/admin-credentials.txt').read_text().splitlines())
    session=call('/auth/login',{'email':credentials['Email'],'password':credentials['Password']});token=session['token'];assert session['user']['role']=='admin'
    run=call('/admin/compare',{'target':args.target,'fault':args.fault,'requests':args.requests,'concurrency':args.concurrency},token);print('Comparison started',run['id'],flush=True)
    last=None
    try:
        while True:
            state=call('/admin/comparisons',token=token)
            if last!=state['progress']:print(state['progress'],flush=True);last=state['progress']
            if not state['running']:
                result=state['current'];print(json.dumps({**result,'results':[{k:v for k,v in row.items() if k!='bffMetrics'} for row in result.get('results',[])]},indent=2));break
            time.sleep(2)
    except KeyboardInterrupt:call('/admin/cancel',{},token)
    finally:call('/auth/logout',{},token)
if __name__=='__main__':main()
