# gather ready-made summaries from open feeds; one list per VN day
import re,html,json,sys,urllib.request,datetime as dt,email.utils as eu,concurrent.futures as cf,gzip
F={'AIHOT chọn':'https://aihot.news/en/feed.xml','AIHOT':'https://aihot.news/en/feed/all.xml','Techmeme':'https://www.techmeme.com/feed.xml','The Verge':'https://www.theverge.com/rss/index.xml','Ars Technica':'https://feeds.arstechnica.com/arstechnica/index','The New Stack':'https://thenewstack.io/feed/','Hacker News':'https://hnrss.org/best?count=40','Smashing Magazine':'https://www.smashingmagazine.com/feed/','VnExpress':'https://vnexpress.net/rss/khoa-hoc-cong-nghe.rss'}
cl=lambda s:re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',html.unescape(re.sub(r'<!\[CDATA\[|\]\]>','',s)))).strip()
VN=dt.timezone(dt.timedelta(hours=7))
def get(n):
    try:
        r=urllib.request.urlopen(urllib.request.Request(F[n],headers={'User-Agent':'feed reader','Accept-Encoding':'gzip'}),timeout=25);b=r.read()
        if r.headers.get('Content-Encoding')=='gzip': b=gzip.decompress(b)
        return n,b.decode('utf-8','replace')
    except Exception as x: return n,'ERR '+str(x)
out=[]
with cf.ThreadPoolExecutor(8) as p:
    for n,t in p.map(get,F):
        it=re.findall(r'<(?:item|entry)\b.*?</(?:item|entry)>',t,re.S); k=0
        for x in it:
            g=lambda t:(re.findall(rf'<{t}\b[^>]*>(.*?)</{t}>',x,re.S) or [''])[0]
            d=cl(g('pubDate') or g('published') or g('updated'))
            try: D=eu.parsedate_to_datetime(d) if ',' in d else dt.datetime.fromisoformat(d.replace('Z','+00:00'))
            except Exception: continue
            D=D.astimezone(VN); raw=g('description') or g('summary') or g('content')
            link=cl(g('link')) or (re.findall(r'<link[^>]*href="([^"]+)"',x) or [''])[0]
            if n=='Techmeme': link=(re.findall(r'<A HREF="(https?://(?!www\.techmeme)[^"]+)"',html.unescape(raw)) or [link])[0]
            if n=='Hacker News': link=(re.findall(r'Article URL: <a href="([^"]+)"',html.unescape(raw)) or [link])[0]
            im=(re.findall(r'<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"',x) or re.findall(r'<img[^>]*src="([^"]+)"',html.unescape(x),re.I) or [''])[0]
            out.append(dict(via=n,day=D.strftime('%Y-%m-%d'),at=D.strftime('%H:%M'),title=cl(g('title')),text=cl(raw)[:700],url=html.unescape(link),img=html.unescape(im)));k+=1
        print(n,len(it),k,t[:80] if not it else '',file=sys.stderr)
for i,o in enumerate(out): o['id']=i
json.dump(out,open('items.json','w'),ensure_ascii=False,indent=0)
from collections import Counter
for d in ('2026-12-23','2026-12-22','2026-12-21'): print(d,dict(Counter(o['via'] for o in out if o['day']==d)))
