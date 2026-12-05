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
os.makedirs('raw',exist_ok=True)
only=sys.argv[1:]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':900,'height':1200})
    pg.goto('http://127.0.0.1:8775/draw/');pg.wait_for_timeout(2000)
    items=pg.evaluate("""()=>{var out=[];SBSETS.forEach(c=>c.cols.forEach(col=>{__sbx.printable(col).forEach(x=>{out.push({set:col.id,setName:col.n,theme:c.n,slot:x.s,key:x.p.key,t:x.p.t,lvl:x.p.lvl,steps:x.p.steps})})}));return out}""")
    print(len(items))
    json.dump(items,open('data.json','w'),indent=1)
    shot=b.new_page(viewport={'width':744,'height':1020},device_scale_factor=1.5)
    for i,it in enumerate(items):
        k=it['key']
        if only and k not in only: continue
        r=pg.evaluate("""async(k)=>{var it=null;SBSETS.forEach(c=>c.cols.forEach(col=>{__sbx.printable(col).forEach(x=>{if(x.p.key===k)it=x})}));
           var svg=await __sbx.sheet(it.p);var m=String(it.p.svg).match(/src="([^"]+)"/);return {svg:svg,thumb:m?m[1]:null}}""",k)
        if r['thumb']:
            im=Image.open(io.BytesIO(base64.b64decode(r['thumb'].split(',')[1]))).convert('RGB'); im.save('raw/%s-pic.png'%k)
        vb=[float(x) for x in r['svg'].split('viewBox="')[1].split('"')[0].split()]
        h=int(round(744*vb[3]/vb[2]))
        shot.set_viewport_size({'width':744,'height':h})
        shot.set_content('<body style="margin:0;background:#fff"><img id=i src="data:image/svg+xml;base64,%s" style="width:744px;display:block">'%base64.b64encode(r['svg'].encode()).decode())
        shot.wait_for_timeout(250);shot.screenshot(path='raw/%s-sheet.png'%k)
        if i%20==0:print(i,k,flush=True)
