# A new issue every day, old issues stay. Same data.json, one file per layout. python3 tools/build.py
import json,pathlib,datetime,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[2]/'trend-paper-2312/tools')); from paper import PAPER,mast,JOBCSS,JOBJS,SHEETS,jobof
M=pathlib.Path(__file__).resolve().parents[2]/'trend-media-2312/tools/build.py'
exec(M.read_text().split('def page(')[0])   # row, vis, head, common css come from the clip prototype; D, C are ours
I=json.loads((D/'data.json').read_text())['issues']
_vis=vis
def vis(c):
    v=c.get('visual')
    if not v: return ''
    if v['type']=='line':
        p=v['points']; ys=[y for _,y in p]; lo,hi=min(ys),max(ys); T=[datetime.date.fromisoformat(x).toordinal() for x,_ in p]; X=lambda i:4+(T[i]-T[0])/((T[-1]-T[0]) or 1)*392; Y=lambda y:104-(y-lo)/((hi-lo) or 1)*88
        d=''.join(('L' if i else 'M')+f'{X(i):.1f} {Y(y):.1f}' for i,(_,y) in enumerate(p)); k=lambda n:f'{n/1000:.0f}k'; dm=lambda s:f'{int(s[8:])}/{int(s[5:7])}'
        return f'<figure class="vs" data-visual="{c["id"]}"><div class="ln"><p><span>{k(ys[0])}<small> ngày {dm(p[0][0])}</small></span><span><b>{k(ys[-1])}</b><small> ngày {dm(p[-1][0])}</small></span></p><svg viewBox="0 0 400 112" preserveAspectRatio="none" role="img" aria-label="Số sao từ {ys[0]} lên {ys[-1]}"><path d="{d}" fill="none" stroke="var(--viz-1)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div><figcaption>{e(v["cap"])}, cozyroom tự đo</figcaption></figure>'
    h=_vis(c)
    if v.get('pre'): h=h.replace('class="br"','class="br w"'); 
    if v.get('pre'):
        for _,y in v['points']: h=h.replace(f'<em>{y}$</em>','<em>$'+f'{y:.2f}'.replace('.',',')+'</em>')
    return h
NEWS='''.ln{padding:12px 14px;border-radius:var(--r-s);background:var(--c-surface-2)}.ln p{display:flex;justify-content:space-between;font-size:var(--fs-small);font-weight:600}.ln small{color:var(--c-ink-2);font-weight:500}.ln svg{display:block;width:100%;height:84px;margin-top:6px}
.br.w li{grid-template-columns:112px minmax(0,1fr) 50px}
.tr-mode{max-width:520px;flex-basis:420px}.dh{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;margin:34px 0 14px;padding-top:14px;border-top:2px solid var(--c-ink)}.dh h3{font-size:26px;font-weight:var(--fw-heavy);letter-spacing:var(--ls-tight);line-height:1.2}.dh span{color:var(--c-ink-2);font-size:var(--fs-small)}.dh:first-child{margin-top:0}
.pp{padding-top:14px}.tp{padding-left:0}.art{min-width:0}.art .pp{height:100%}.days{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}.days a,.days button{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:22px;background:var(--c-surface-2);font-size:14px;font-weight:600}.days [aria-current]{background:var(--c-ink);color:var(--c-bg)}[id^=d]{scroll-margin-top:12px}
'''
SKIN='''.paper.tr-page{padding-top:20px}.paper .pp{padding:14px 0 6px;background:none;box-shadow:none;border-top:1px solid var(--c-line-2)}.paper .lead .pp{border-top:0;padding-top:0}.paper .art h2{font-weight:700;margin-top:4px}.paper .lead h2{font-weight:800}.paper .tp{font-style:italic;font-weight:400;font-size:15px}.paper .td{font-size:16px;line-height:1.45}.paper .tx,.paper .q{font-weight:500;font-size:16px}.paper .q{font-style:italic;font-weight:400;font-size:17px}.paper .val{font-family:var(--f-head);font-size:24px;letter-spacing:-.01em}.paper .im{background:#fff}.paper .im img{filter:grayscale(1) contrast(1.08)}.paper .days{justify-content:center}.paper .days a{background:none;font-style:italic;font-weight:400;font-size:16px;color:var(--c-ink-2)}.paper .days [aria-current]{background:none;color:var(--c-ink);text-decoration:underline;text-underline-offset:5px}.paper .dh h3{font-weight:800}.paper .cols{column-gap:40px;column-rule:1px solid var(--c-line-2)}@media(hover:hover){.paper .im:hover img{filter:none}}@media(max-width:899px){.paper .days{justify-content:flex-start}}'''
def page(n,t,css,inner,js=''):
    (D/f'{n}.html').write_text(f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t}</title><script>const q=new URLSearchParams(location.search).get('theme');if(q)document.documentElement.dataset.theme=q</script><style>{base}{common}{NEWS}{css}{PAPER}{SKIN}{JOBCSS}</style></head><body>
<div class="side"><b>cozyroom</b><span>Trang chủ</span><span>Thư viện</span><span>Phim</span><span>Sách</span><span class="on">Xu hướng</span></div>
<main class="tr-page paper">{mast('Báo cáo','Bài sâu, nhiều nguồn,<br>có hình và số liệu',f'{sum(len(i["claims"]) for i in I)} bài<br>trong 3 số gần nhất',['Báo cáo','Thứ Tư, 23 tháng 12, 2026'])}
{inner}</main><dialog id="z"><img alt=""><p></p></dialog><script>
document.querySelectorAll('.im').forEach(b=>b.onclick=()=>{{const i=b.querySelector('img');z.querySelector('img').src=i.src;z.querySelector('img').alt=i.alt;z.querySelector('p').textContent=b.nextElementSibling.textContent;z.showModal()}});z.onclick=()=>z.close();{js}</script>{SHEETS}<script>{JOBJS}</script></body></html>''')
rows=lambda c:''.join(row(x,c) for x in c['ev'])
def art(c,k=''): return f'<article class="art {k}" data-claim="{c["id"]}"><div class="pp">{head(c)}{vis(c)}<div class="es">{rows(c)}</div>{jobof(c["id"])}</div></article>'
day=lambda i,n:f'<div class="dh" id="d{n}"><h3>{["Hôm nay","Hôm qua"][n]+" · " if n<2 else ""}{i["name"]}</h3><span>{len(i["claims"])} bài</span></div>'
strip='<nav class="days" aria-label="Các số báo">'+''.join(f'<a href="#d{n}"{" aria-current=true" if not n else ""}>{["Hôm nay","Hôm qua"][n] if n<2 else i["name"]}</a>' for n,i in enumerate(I))+'</nav>'
# 1. front page: today's lead story wide, the rest beside and below; older issues follow in smaller columns
def lead(c): return f'<article class="art lead" data-claim="{c["id"]}"><div class="pp"><div class="lv">{vis(c)}</div><div class="lt">{head(c)}{jobof(c["id"])}</div><div class="es">{rows(c)}</div></div></article>'
page('1-trang-nhat','Trang nhất','''.g{display:grid;gap:16px;align-items:start}.dh{margin-top:34px}.lead h2{font-size:32px}.old h2{font-size:19px}.old .im img{max-height:190px}
@media(min-width:900px){.lead .pp{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:26px;padding:18px 22px}.lead .vs{margin:0}.lead .lt{align-self:center}.lead h2{font-size:clamp(30px,2.5vw,44px);line-height:1.15}.lead .td{font-size:17px;margin-top:10px}.lead .es{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 24px;margin-top:0}.lead .ev{align-content:start}.cols{columns:2;column-gap:16px}.old.cols{columns:3}.cols .art{break-inside:avoid;margin-bottom:16px}.cols .pp{height:auto}}@media(min-width:1500px){.cols{columns:4}}
@media(max-width:899px){.cols .art,.lead{margin-bottom:12px}.lead h2{font-size:25px}.lead .vs{margin-top:0}.lead .tp{margin-top:14px}}.lead{margin-bottom:16px}.days{margin-bottom:18px}.dh.first{margin-top:0}''',
 strip+''.join((day(i,n).replace('class="dh"','class="dh first"') if n==0 else day(i,n))+((lead(i['claims'][0])+'<div class="cols">'+''.join(art(c) for c in i['claims'][1:])+'</div>') if n==0 else '<div class="cols old">'+''.join(art(c) for c in i['claims'])+'</div>') for n,i in enumerate(I)))
# 2. one river, every story the same size, day headings in between
page('2-dong-chay','Dòng chảy','.rv{max-width:760px;margin:0 auto}.rv .art{margin-bottom:14px}.rv .dh:first-child{margin-top:0}','<div class="rv">'+''.join(day(i,n)+''.join(art(c) for c in i['claims']) for n,i in enumerate(I))+'</div>')
# 3. a shelf of issues on the left, one open issue on the right
page('3-ke-bao','Kệ báo','''.kb{display:grid;gap:18px}@media(min-width:900px){.kb{grid-template-columns:260px minmax(0,1fr)}.is{columns:2;column-gap:16px}.is .art{break-inside:avoid;margin-bottom:16px}}.is .pp{height:auto}.is[hidden]{display:none}.is .art{margin-bottom:14px}.sf{display:grid;gap:8px;align-content:start}.sf button{min-height:44px;padding:12px 14px;border-radius:var(--r-s);text-align:left;background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line)}.sf button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--c-ink)}.sf b,.sf span{display:block}.sf span{font-size:13px;color:var(--c-ink-2);line-height:1.4}''',
 '<div class="kb"><div class="sf">'+''.join(f'<button aria-pressed="{"false" if n else "true"}"><b>{i["name"]}</b><span>{e(i["claims"][0]["text"])}</span></button>' for n,i in enumerate(I))+'</div><div>'+''.join(f'<div class="is"{" hidden" if n else ""}>'+''.join(art(c) for c in i['claims'])+'</div>' for n,i in enumerate(I))+'</div></div>',
 "const B=[...document.querySelectorAll('.sf button')],S=[...document.querySelectorAll('.is')];B.forEach((b,i)=>b.onclick=()=>{B.forEach((x,j)=>x.setAttribute('aria-pressed',i===j));S.forEach((s,j)=>s.hidden=i!==j)})")
