# Where does the picture or chart go? Same data.json, app tokens, one file per layout. python3 tools/build.py
import json,html,pathlib
D=pathlib.Path(__file__).resolve().parents[1]; F=D.parents[1]; C=json.loads((D/'data.json').read_text())['claims']; e=html.escape
base='\n'.join((F/p).read_text() for p in ['src/styles/tokens.css','src/styles/base.css','src/ui/chart.css','src/ui/Segmented.css','src/ui/PageHeader.css','src/pages/TrendingPage.css'])
ic=lambda p,c='ic':f'<svg class="{c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
OUT=ic('<path d="M7 17 17 7M9 7h8v8"/>'); OK=ic('<path d="m5 12.500 4.500 4.500L19 7.500"/>')
MK={'number':ic('<path d="M9.500 4 7.500 20M16.500 4l-2 16M5 9h15M4 15h15"/>','mk'),'quote':ic('<path d="M9.500 6.500C6.500 8 5 10.300 5 13.500V17h5v-5H7.300M18.500 6.500C15.500 8 14 10.300 14 13.500V17h5v-5h-2.700"/>','mk'),'news':ic('<path d="M6 4h9l3 3v13H6zM9 11h6M9 15h6"/>','mk')}
CLIP='<svg class="pin" viewBox="0 0 24 52" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M17 16v22a5.500 5.500 0 0 1-11 0V11a8 8 0 0 1 16 0v28"/></svg>'
def row(x,c):
    t=f'<span class="q" lang="en">“{e(x["quote"])}”</span><span class="vi">{e(x["text"])}</span>' if x['kind']=='quote' else f'<span class="tx">{f"""<b class="val">{x["value"]}</b> """ if x["kind"]=="number" else ""}{e(x["text"])}</span>'
    ok=f'<span class="ok">{OK}Khớp bản gốc</span>' if x.get('ok') else ''
    return f'<a class="ev" data-ev="{c["id"]}" href="{e(x["url"])}" target="_blank" rel="noreferrer noopener">{MK[x["kind"]]}<span class="rt">{t}</span><span class="ft"><b>{x.get("handle") or x["src"]}{OUT}</b><time>{x["date"]}</time>{ok}</span></a>'
def vis(c):
    v=c['visual']
    if v['type']=='bars':
        body='<ul class="br">'+''.join(f'<li><span>{n}</span><i><b style="width:{y/v["max"]*100}%"></b></i><em>{y}{v["unit"]}</em></li>' for n,y in v['points'])+'</ul>'
    else: body=f'<button class="im" aria-label="Phóng to: {e(v["cap"])}"><img src="img/{v["file"]}" width="{v["w"]}" height="{v["h"]}" alt="{e(v["alt"])}"></button>'
    return f'<figure class="vs vs-{v["type"]}" data-visual="{c["id"]}">{body}<figcaption>{e(v["cap"])} · {v["src"]}</figcaption></figure>'
head=lambda c:f'<p class="tp">{c["topic"]}<span>{len({(x["src"],x.get("handle")) for x in c["ev"]})} nguồn</span></p><h2>{e(c["text"])}</h2><p class="td">{e(c["todo"])}</p>'
common='''
body{overflow:auto}.side{position:fixed;inset:0 auto 0 0;width:var(--side-w);padding:24px 14px;background:var(--c-surface-1);border-right:1px solid var(--c-line);font-size:15px;font-weight:600;color:var(--c-ink-2)}
.side b{display:block;padding:0 10px 18px;font-size:19px;color:var(--c-ink)}.side span{display:block;padding:10px;border-radius:12px}.side .on{background:var(--c-surface-2);color:var(--c-ink)}
@media(max-width:899px){.side{display:none}}@media(min-width:900px){main{margin-left:var(--side-w)}}
.tr-mode{max-width:420px;flex-basis:300px}.day{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:var(--r-m);background:var(--c-surface-2);font-weight:600}.tr-controls{margin-bottom:26px}
.ic{width:14px;height:14px;flex:none}.mk{width:20px;height:20px;margin-top:2px;color:var(--c-ink-2)}
.sh{position:relative;break-inside:avoid;padding-top:12px;margin-bottom:20px}.sh .pin{position:absolute;z-index:2;left:22px;top:0;width:22px;height:48px;color:var(--c-ink-3)}
.pp{container-type:inline-size;padding:16px 20px 6px;border-radius:var(--r-m);background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line-2),var(--sh-1)}
.tp{display:flex;padding-left:36px;color:var(--c-ink-2);font-size:13px;font-weight:600}.tp span{margin-left:auto;font-weight:500}
h2{margin-top:12px;font-size:23px;font-weight:var(--fw-heavy);line-height:var(--lh-title);letter-spacing:var(--ls-tight);text-wrap:pretty}.td{margin-top:3px;color:var(--c-ink-2);font-size:var(--fs-small)}
.es{margin-top:10px}.ev{display:grid;grid-template-columns:22px minmax(0,1fr);gap:2px 12px;padding:9px 0;min-height:44px;border-top:1px solid var(--c-line)}.ev .ft{grid-column:2}
.rt{min-width:0}.tx,.q{display:block;font-size:var(--fs-body);font-weight:600;line-height:1.4}.val{font-size:21px;font-weight:var(--fw-heavy);letter-spacing:-.035em;line-height:1;margin-right:2px}.vi{display:block;font-size:var(--fs-small);color:var(--c-ink-2);line-height:1.4}
.ft{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;color:var(--c-ink-2);font-size:var(--fs-caption);line-height:1.4}.ft b{display:inline-flex;align-items:center;gap:3px;font-weight:600}.ok{display:inline-flex;align-items:center;gap:3px;color:var(--c-accent);font-weight:600}
@media(hover:hover){.ev:hover .tx,.ev:hover .q{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px}}
.vs{margin:14px 0 4px;min-width:0}.im{display:block;width:100%;padding:0;border-radius:var(--r-s);overflow:hidden;background:var(--c-surface-2);cursor:zoom-in}.im img{display:block;width:100%;height:auto;max-height:300px;object-fit:cover;object-position:50% 62%}
figcaption{margin-top:6px;color:var(--c-ink-2);font-size:var(--fs-caption);line-height:1.4}
.br{list-style:none;padding:12px 14px;border-radius:var(--r-s);background:var(--c-surface-2)}.br li{display:grid;grid-template-columns:76px minmax(0,1fr) 38px;align-items:center;gap:10px;min-height:24px;font-size:var(--fs-caption);color:var(--c-ink-2)}.br i{display:block;height:12px}.br i b{display:block;height:100%;border-radius:0 4px 4px 0;background:var(--viz-1)}.br em{font-style:normal;font-weight:700;color:var(--c-ink);font-variant-numeric:tabular-nums;text-align:right}
@media(hover:hover){.br li:hover{color:var(--c-ink)}.br li:hover i b{filter:brightness(1.15)}}
dialog{margin:auto;max-width:min(1100px,94vw);padding:0;border:0;border-radius:var(--r-m);background:var(--c-surface-1);color:var(--c-ink)}dialog::backdrop{background:var(--c-scrim)}dialog img{display:block;max-width:100%;height:auto}dialog p{padding:12px 16px}
.two{columns:2;column-gap:24px}@media(max-width:1199px){.two{columns:1}}
@media(max-width:899px){.tr-controls{margin-bottom:14px}.pp{padding:14px 16px 6px}.sh{margin-bottom:12px}.sh .pin{left:14px}h2{font-size:20px;margin-top:10px}}
'''
FOLD='.mo{display:none}@media(max-width:899px){.sh:not(.op) .ev:nth-child(n+2){display:none}.mo{display:block;width:100%;min-height:44px;border-top:1px solid var(--c-line);color:var(--c-ink-2);font-size:14px;font-weight:600;text-align:left;padding-left:34px}.op .mo{display:none}}'
more=lambda c:f'<button class="mo">Xem thêm {len(c["ev"])-1} mẩu tin</button>' if len(c['ev'])>1 else ''
def page(n,t,css,inner):
    (D/f'{n}.html').write_text(f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t}</title><script>const q=new URLSearchParams(location.search).get('theme');if(q)document.documentElement.dataset.theme=q</script><style>{base}{common}{FOLD}{css}</style></head><body>
<div class="side"><b>cozyroom</b><span>Trang chủ</span><span>Thư viện</span><span>Phim</span><span>Sách</span><span class="on">Xu hướng</span></div>
<main class="tr-page"><div class="ui-ph"><div class="ui-ph-row"><h1 class="ui-ph-title ui-h1">Xu hướng</h1></div></div>
<div class="tr-controls"><div class="ui-seg tr-mode"><button class="ui-seg-btn" aria-pressed="false" onclick="location.href='../trend-bi-2312/3-ba-cot.html'+location.search"><span>Phân tích</span></button><button class="ui-seg-btn" aria-pressed="true"><span>Mẩu tin</span></button></div><span class="day">Th 4, 23/12/2026</span></div>
{inner}</main><dialog id="z"><img alt=""><p></p></dialog><script>
document.querySelectorAll('.mo').forEach(b=>b.onclick=()=>b.closest('.sh').classList.add('op'))
document.querySelectorAll('.im').forEach(b=>b.onclick=()=>{{const i=b.querySelector('img');z.querySelector('img').src=i.src;z.querySelector('img').alt=i.alt;z.querySelector('p').textContent=b.nextElementSibling.textContent;z.showModal()}});z.onclick=()=>z.close()</script></body></html>''')
rows=lambda c:''.join(row(x,c) for x in c['ev'])
S=lambda c,inner:f'<section class="sh" data-claim="{c["id"]}">{CLIP}<div class="pp">{inner}</div></section>'
# 1. picture under the claim, full width of the sheet, then the proof lines
page('1-hinh-duoi-y','Hình dưới ý chính','','<div class="two">'+''.join(S(c,head(c)+vis(c)+f'<div class="es">{rows(c)}</div>{more(c)}') for c in C)+'</div>')
# 2. one wide sheet per claim, words left, picture right
page('2-hinh-ben-phai','Hình bên phải','''@container(min-width:700px){.sp{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:28px}.sp .vs{margin:26px 0 10px}}''',''.join(S(c,f'<div class="sp"><div>{head(c)}<div class="es">{rows(c)}</div>{more(c)}</div>{vis(c)}</div>') for c in C))
# 3. a strip of pictures on top (contact sheet), the text sheets below
page('3-dai-hinh','Dải hình phía trên','''.str{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-bottom:22px;align-items:start}@media(max-width:899px){.str{grid-template-columns:repeat(4,78vw);overflow-x:auto;margin-inline:-16px;padding-inline:16px}}.str .br li{grid-template-columns:70px minmax(0,1fr) 36px}''','<div class="str">'+''.join(vis(c) for c in C)+'</div><div class="two">'+''.join(S(c,head(c)+f'<div class="es">{rows(c)}</div>{more(c)}') for c in C)+'</div>')
