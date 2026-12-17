from http.server import BaseHTTPRequestHandler,HTTPServer
from pathlib import Path
import json
out=Path(__file__).resolve().parent/'browser-results.json'
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_OPTIONS(self):
  self.send_response(204);self.send_header('Access-Control-Allow-Origin','http://[::1]:5173');self.send_header('Access-Control-Allow-Methods','POST,OPTIONS');self.send_header('Access-Control-Allow-Headers','Content-Type');self.end_headers()
 def do_POST(self):
  if self.path!='/report' or self.headers.get('Origin')!='http://[::1]:5173': self.send_error(403);return
  n=int(self.headers.get('Content-Length',0))
  if n>2000000:self.send_error(413);return
  data=json.loads(self.rfile.read(n));out.write_text(json.dumps(data,indent=2),encoding='utf-8');self.send_response(200);self.send_header('Access-Control-Allow-Origin','http://[::1]:5173');self.end_headers();self.wfile.write(b'ok')
HTTPServer(('127.0.0.1',8766),Handler).serve_forever()
