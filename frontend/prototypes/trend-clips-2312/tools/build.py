# Builds every layout variant from the SAME data.json, with the app's real tokens. python3 tools/build.py
import json,html,pathlib
D=pathlib.Path(__file__).resolve().parents[1]; F=D.parents[1]
data=json.loads((D/'data.json').read_text()); C=data['claims']
base='\n'.join((F/p).read_text() for p in ['src/styles/tokens.css','src/styles/base.css','src/ui/Segmented.css','src/ui/PageHeader.css','src/pages/TrendingPage.css'])
e=html.escape
ic=lambda p,c='ic':f'<svg class="{c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
OUT=ic('<path d="M7 17 17 7M9 7h8v8"/>'); OK=ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>')
QUO=ic('<path d="M9.5 6.5C6.5 8 5 10.300 5 13.500V17h5v-5H7.300M18.500 6.500C15.500 8 14 10.300 14 13.500V17h5v-5h-2.700"/>','mk'); DOC=ic('<path d="M6 4h9l3 3v13H6zM9 11h6M9 15h6"/>','mk')
CLIP='<svg class="pin" viewBox="0 0 24 52" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M17 16v22a5.500 5.500 0 0 1-11 0V11a8 8 0 0 1 16 0v28"/></svg>'
KIND={'news':'Tin','quote':'Trích dẫn','number':'Con số'}
nsrc=lambda c:len({(x['src'],x.get('handle')) for x in c['ev']})
foot=lambda x:f'<span class="ft"><b>{x.get("handle") or x["src"]}{OUT}</b><time>{x["date"]}</time>{f"""<span class="ok">{OK}Khớp bản gốc</span>""" if x.get("ok") else ""}</span>'
body=lambda x:(f'<span class="q" lang="en">“{e(x["quote"])}”</span><span class="vi">{e(x["text"])}</span>' if x['kind']=='quote' else f'<span class="tx">{e(x["text"])}</span>')
A=lambda x,c,cls,inner:f'<a class="{cls} k-{x["kind"]}" data-ev="{c["id"]}" href="{e(x["url"])}" target="_blank" rel="noreferrer noopener">{inner}</a>'
mark=lambda x:f'<b class="val">{x["value"]}</b>' if x['kind']=='number' else QUO if x['kind']=='quote' else DOC

common='''
body{overflow:auto}.side{position:fixed;inset:0 auto 0 0;width:var(--side-w);padding:24px 14px;background:var(--c-surface-1);border-right:1px solid var(--c-line);font-size:15px;font-weight:600;color:var(--c-ink-2)}
.side b{display:block;padding:0 10px 18px;font-size:19px;color:var(--c-ink)}.side span{display:block;padding:10px;border-radius:12px}.side .on{background:var(--c-surface-2);color:var(--c-ink)}
@media(max-width:899px){.side{display:none}}@media(min-width:900px){main{margin-left:var(--side-w)}}
.tr-mode{max-width:420px;flex-basis:300px}.day{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:var(--r-m);background:var(--c-surface-2);font-weight:600}
.tr-controls{margin-bottom:26px}
.ic{width:14px;height:14px;flex:none}.mk{width:24px;height:24px;color:var(--c-ink-2)}
.pin{color:var(--c-ink-3)}
.ft{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;color:var(--c-ink-2);font-size:var(--fs-caption);line-height:1.4}.ft b{display:inline-flex;align-items:center;gap:3px;font-weight:600;color:var(--c-ink-2)}
.ok{display:inline-flex;align-items:center;gap:3px;color:var(--c-accent);font-weight:600}
.val{font-weight:var(--fw-heavy);letter-spacing:-.035em;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1}
h2{line-height:var(--lh-title);letter-spacing:var(--ls-tight);text-wrap:pretty}
'''
def page(name,title,css,inner):
    (D/f'{name}.html').write_text(f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><script>const q=new URLSearchParams(location.search).get('theme');if(q)document.documentElement.dataset.theme=q</script><style>{base}{common}{css}</style></head><body>
<div class="side"><b>cozyroom</b><span>Trang chủ</span><span>Thư viện</span><span>Phim</span><span>Sách</span><span class="on">Xu hướng</span></div>
<main class="tr-page"><div class="ui-ph"><div class="ui-ph-row"><h1 class="ui-ph-title ui-h1">Xu hướng</h1></div></div>
<div class="tr-controls"><div class="ui-seg tr-mode"><button class="ui-seg-btn" aria-pressed="true"><span>Mẩu tin</span></button><button class="ui-seg-btn" aria-pressed="false"><span>Biểu đồ</span></button><button class="ui-seg-btn" aria-pressed="false"><span>Lưới</span></button></div><span class="day">Th 4, 23/12/2026</span></div>
{inner}</main></body></html>''')

# 1. Bảng ghim: the first idea. Key points on top, every piece of evidence is its own card.
n=0; pts=''; cards=''
for c in C:
    refs=''
    for x in c['ev']:
        n+=1; refs+=f'<a class="ref" href="#e{n}">{n}</a>'
        cards+=f'<article class="cd" id="e{n}">{CLIP}<p class="mt"><b>{n}</b>{KIND[x["kind"]]} · {c["topic"]}</p>'+A(x,c,'cl',(mark(x) if x['kind']=='number' else '')+body(x)+foot(x))+'</article>'
    pts+=f'<li data-claim="{c["id"]}"><h2>{e(c["text"])}</h2><span class="refs">{refs}</span></li>'
page('1-bang-ghim','Bảng ghim','''
.pts{list-style:none;max-width:920px;margin-bottom:34px}.pts li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:4px 0;border-bottom:1px solid var(--c-line)}.pts h2{font-size:var(--fs-title);font-weight:600;letter-spacing:0}
.refs{display:flex}.ref{display:grid;place-items:center;min-width:44px;min-height:44px;font-size:13px;font-weight:700;text-decoration:underline}
.gd{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr));gap:30px 18px}.cd{position:relative;padding:20px 20px 14px;border-radius:var(--r-m);background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line-2)}
.cd .pin{position:absolute;right:22px;top:-13px;width:19px;height:42px}.mt{color:var(--c-ink-2);font-size:13px;font-weight:600;margin-bottom:10px}.mt b{margin-right:8px;color:var(--c-ink)}
.cl{display:flex;flex-direction:column;gap:8px;min-height:44px}.tx{font-size:var(--fs-lead);font-weight:700;line-height:1.3}.q{font-size:22px;font-weight:600;line-height:1.35}.vi{color:var(--c-ink-2)}.val{font-size:56px}''',
 f'<ol class="pts">{pts}</ol><div class="gd">{cards}</div>')

# 2. Dòng tin: a dense table, one line per piece of evidence.
rows=''
for c in C:
    rows+=f'<section data-claim="{c["id"]}"><h2>{e(c["text"])}</h2>'+''.join(A(x,c,'rw',f'<span class="kd">{KIND[x["kind"]]}</span><span class="bd">{(x.get("value","")+" ") if x["kind"]=="number" else ""}{e(x["text"])}</span><span class="sr">{x.get("handle") or x["src"]}</span><time>{x["date"]}</time>') for x in c['ev'])+'</section>'
page('2-dong-tin','Dòng tin','''
section{margin-bottom:22px}h2{font-size:var(--fs-lead);font-weight:700;padding-bottom:4px}
.rw{display:grid;grid-template-columns:84px minmax(0,1fr) 190px 52px;gap:14px;align-items:center;min-height:44px;border-top:1px solid var(--c-line)}.kd,.sr,time{color:var(--c-ink-2);font-size:13px}.sr{overflow:hidden;text-overflow:ellipsis}time{text-align:right}
@media(max-width:899px){.rw{grid-template-columns:minmax(0,1fr) auto;gap:0 12px;padding:8px 0}.kd{display:none}.bd{grid-column:1/-1}time{text-align:right}}''',rows)

# 3. Một ý, một kẹp: the paperclip holds one claim together with the clippings that prove it.
sh=''
for c in C:
    sh+=f'<section class="sh" data-claim="{c["id"]}">{CLIP}<div class="pp"><p class="tp">{c["topic"]}<span>{nsrc(c)} nguồn</span></p><h2>{e(c["text"])}</h2><p class="td">{e(c["todo"])}</p><div class="es">'+''.join(A(x,c,'ev',f'<span class="lf">{mark(x)}</span><span class="rt">{body(x)}{foot(x)}</span>') for x in c['ev'])+'</div></div></section>'
page('3-mot-y-mot-kep','Một ý, một kẹp','''
.bd2{columns:2;column-gap:26px}@media(max-width:1199px){.bd2{columns:1}}
.sh{position:relative;break-inside:avoid;padding-top:14px;margin-bottom:26px}
.sh .pin{position:absolute;z-index:2;left:26px;top:0;width:22px;height:48px}
.pp{position:relative;padding:22px 24px 8px;border-radius:var(--r-m);background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line-2),var(--sh-1)}
.tp{display:flex;gap:10px;padding-left:36px;color:var(--c-ink-2);font-size:13px;font-weight:600}.tp span{margin-left:auto;font-weight:500}
h2{margin-top:14px;font-size:25px;font-weight:var(--fw-heavy)}.td{margin-top:6px;color:var(--c-ink-2);font-size:var(--fs-body)}
.es{margin-top:14px}.ev{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:14px;padding:12px 0;border-top:1px solid var(--c-line)}
.lf{padding-top:2px;min-width:78px}.val{font-size:30px}.rt{display:flex;flex-direction:column;gap:4px;min-width:0}.tx,.q{font-size:var(--fs-title);font-weight:600;line-height:1.35}.vi{font-size:var(--fs-small);color:var(--c-ink-2)}
@media(hover:hover){.ev:hover .tx,.ev:hover .q{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px}}
@media(max-width:899px){.pp{padding:20px 16px 4px}.sh .pin{left:18px}h2{font-size:22px}.val{font-size:25px}}''',f'<div class="bd2">{sh}</div>')

# 4. Mở từng kẹp: a list of claims, one dossier open at a time.
its=''.join(f'<details class="it" name="d" data-claim="{c["id"]}"{" open" if i==0 else ""}><summary><h2>{e(c["text"])}</h2><span>{c["topic"]} · {len(c["ev"])} mẩu tin</span></summary><div class="ds">{CLIP}<p class="td">{e(c["todo"])}</p>'+''.join(A(x,c,'cl',mark(x)+body(x)+foot(x)) for x in c['ev'])+'</div></details>' for i,c in enumerate(C))
page('4-mo-tung-kep','Mở từng kẹp','''
.wrap{position:relative}summary{display:block;list-style:none;cursor:pointer;padding:16px 18px;border-radius:var(--r-m)}summary::-webkit-details-marker{display:none}summary span{display:block;margin-top:4px;color:var(--c-ink-2);font-size:13px}
h2{font-size:var(--fs-lead);font-weight:700}.it[open] summary{background:var(--c-surface-2)}
.ds{position:relative;display:grid;gap:14px;padding:26px 22px;border-radius:var(--r-m);background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line-2)}.ds .pin{position:absolute;right:24px;top:-13px;width:21px;height:46px}.td{padding-right:44px;font-size:var(--fs-title)}
.cl{display:flex;flex-direction:column;gap:6px;padding:14px 0 0;border-top:1px solid var(--c-line)}.tx,.q{font-size:var(--fs-lead);font-weight:600;line-height:1.35}.vi{color:var(--c-ink-2)}.val{font-size:44px}
@media(min-width:900px){.wrap{min-height:640px}.it summary{width:36%}.ds{position:absolute;top:0;right:0;width:61%}}@media(max-width:899px){.ds{margin:16px 0 20px}}''',f'<div class="wrap">{its}</div>')

# 5. Kẹp gọn: 3 (one clip = one claim + its proof) with the density of 2, and on the phone only the strongest proof is open.
NUM=ic('<path d="M9.500 4 7.500 20M16.500 4l-2 16M5 9h15M4 15h15"/>','mk')
def row(x,c):
    m=NUM if x['kind']=='number' else mark(x)
    t=f'<span class="tx"><b class="val">{x["value"]}</b> {e(x["text"])}</span>' if x['kind']=='number' else body(x)
    return A(x,c,'ev',f'{m}<span class="rt">{t}</span>{foot(x)}')
sh=''
for c in C:
    ev=[row(x,c) for x in c['ev']]
    more=f'<button class="mo" aria-expanded="false">Xem thêm {len(ev)-1} mẩu tin</button>'
    sh+=f'<section class="sh" data-claim="{c["id"]}">{CLIP}<div class="pp"><p class="tp">{c["topic"]}<span>{nsrc(c)} nguồn</span></p><h2>{e(c["text"])}</h2><p class="td">{e(c["todo"])}</p><div class="es">{"".join(ev)}</div>{more}</div></section>'
page('5-kep-gon','Kẹp gọn',"""
.bd2{columns:2;column-gap:24px}@media(max-width:1199px){.bd2{columns:1}}
.sh{position:relative;break-inside:avoid;padding-top:12px;margin-bottom:20px}.sh .pin{position:absolute;z-index:2;left:22px;top:0;width:22px;height:48px}
.pp{container-type:inline-size;padding:16px 20px 6px;border-radius:var(--r-m);background:var(--c-surface-1);box-shadow:inset 0 0 0 1px var(--c-line-2),var(--sh-1)}
.tp{display:flex;padding-left:36px;color:var(--c-ink-2);font-size:13px;font-weight:600}.tp span{margin-left:auto;font-weight:500}
h2{margin-top:12px;font-size:23px;font-weight:var(--fw-heavy)}.td{margin-top:3px;color:var(--c-ink-2);font-size:var(--fs-small)}
.es{margin-top:10px}.ev{display:grid;grid-template-columns:22px minmax(0,1fr);gap:2px 12px;padding:9px 0;min-height:44px;border-top:1px solid var(--c-line)}.ev .mk{width:20px;height:20px;margin-top:2px}
.rt{min-width:0}.tx,.q{display:block;font-size:var(--fs-body);font-weight:600;line-height:1.4}.val{font-size:21px;margin-right:2px}.vi{display:block;font-size:var(--fs-small);color:var(--c-ink-2);line-height:1.4}.ev .ft{grid-column:2}
@container(min-width:660px){.ev{grid-template-columns:22px minmax(0,1fr) 168px;gap:12px}.ev .ft{grid-column:3;flex-direction:column;align-items:flex-end;gap:0;padding-top:2px}.ev .ft b{order:0}}
.mo{display:none}@media(hover:hover){.ev:hover .tx,.ev:hover .q{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px}}
@media(max-width:899px){.tr-controls{margin-bottom:14px}.pp{padding:14px 16px 2px}.sh{margin-bottom:12px}.sh .pin{left:14px}h2{font-size:20px;margin-top:10px}.sh:not(.op) .ev:nth-child(n+2){display:none}.mo{display:block;width:100%;min-height:44px;border-top:1px solid var(--c-line);color:var(--c-ink-2);font-size:14px;font-weight:600;text-align:left;padding-left:34px}.op .mo{display:none}}
""",f'<div class="bd2">{sh}</div><script>document.querySelectorAll(".mo").forEach(b=>b.onclick=()=>b.closest(".sh").classList.add("op"))</script>')
