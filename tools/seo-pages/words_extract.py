"""Writes drawings.json (every drawing's wording and picture) from the app page, for words.py."""
import json, threading, functools, http.server, socketserver, time,sys,base64,io,os
from playwright.sync_api import sync_playwright
from PIL import Image
pub='/home/claude/step-by-site/public'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def serve():
    socketserver.TCPServer.allow_reuse_address=True
    with socketserver.TCPServer(('127.0.0.1',8775),functools.partial(Q,directory=pub)) as s:s.serve_forever()
threading.Thread(target=serve,daemon=True).start();time.sleep(.5)

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);g=b.new_page(viewport={'width':402,'height':714})
    g.goto('http://127.0.0.1:8775/draw/');g.wait_for_timeout(3000)
    D=g.evaluate("""()=>{var o=[];SBSETS.forEach(c=>c.cols.forEach(col=>{__sbx.printable(col).forEach(x=>{var d=DX.get(x.p.key),m=String(x.p.svg).match(/src="([^"]+)"/);
      o.push({set:col.id,setName:col.n,theme:c.n,slot:x.s,key:x.p.key,t:x.p.t,time:x.p.time,desc:d.description,mat:d.materials.map(q=>[q.kind,q.name]),steps:d.steps.map(s=>[s.title,s.text]),pic:m[1]})})}));return o}""")
json.dump(D,open('drawings.json','w'));print(len(D))
