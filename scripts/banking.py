"""Local external banking API simulator. No money is collected or moved."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import time

TOKEN=os.environ.get('INTERNAL_SERVICE_TOKEN','local-development-only')

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path not in ('/internal/authorize','/internal/probe') or self.headers.get('X-HeyBunni-Internal')!=TOKEN:
            self.send_error(403);return
        body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        time.sleep(.045)
        status=200 if self.path=='/internal/probe' or (isinstance(body.get('amount'),(int,float)) and body['amount']>0) else 400
        response=json.dumps({'status':'AUTHORIZED' if status==200 else 'DECLINED','mode':'SIMULATED'}).encode()
        self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(response)));self.end_headers();self.wfile.write(response)

if __name__=='__main__': ThreadingHTTPServer(('127.0.0.1',8120),Handler).serve_forever()
