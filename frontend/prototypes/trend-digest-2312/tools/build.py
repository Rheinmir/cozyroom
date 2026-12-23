# The daily page as a short digest: one line of news, one or two sentences, one link. Same data.json, one file per layout. python3 tools/build.py
import json,pathlib
M=pathlib.Path(__file__).resolve().parents[2]/'trend-media-2312/tools/build.py'
exec(M.read_text().split('def row(')[0].replace("['claims']",".get('claims')"))   # tokens, app css, icons
common=M.read_text().split("common='''")[1].split("'''")[0]
I=json.loads((D/'data.json').read_text())['issues']
NAME=lambda n,i:f'{["Hôm nay","Hôm qua"][n]}, {i["name"]}' if n<2 else i['name']
words=lambda i:sum(len((c['title']+' '+c['sum']).split()) for c in i['items'])
CSS='''.tr-mode{max-width:520px;flex-basis:420px}h2,h3,h4{letter-spacing:var(--ls-tight);text-wrap:pretty}
.dh{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;padding-top:12px;border-top:2px solid var(--c-ink);margin-bottom:4px}.dh h2{margin:0;font-size:24px;line-height:1.25}.dh span{color:var(--c-ink-2);font-size:var(--fs-small)}
.it{display:grid;grid-template-columns:minmax(0,1fr);gap:0 16px;padding:14px 0;border-top:1px solid var(--c-line);min-height:44px}.it.wp{grid-template-columns:minmax(0,1fr) 104px}.dh+.it,.dh+.set>.it:first-child{border-top:0}
.it h3{font-size:18px;font-weight:var(--fw-heavy);line-height:1.3}.it p{margin-top:3px;font-size:15px;line-height:1.5;color:var(--c-ink)}.it .ft{margin-top:5px}.it .ft i{font-style:normal;font-weight:600;color:var(--c-ink)}
.it img{display:block;width:104px;height:78px;object-fit:cover;border-radius:var(--r-s);background:var(--c-surface-2);margin-top:3px}
@media(hover:hover){.it:hover h3{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px}}
@media(max-width:899px){.it.wp{grid-template-columns:minmax(0,1fr) 84px;gap:0 12px}.it img{width:84px;height:64px}.it h3{font-size:17px}.dh h2{font-size:21px}}
'''
def item(c,topic=True,pic=True,k=''):
    p=pic and c.get('img')
    tp='<i>'+c['topic']+'</i>' if topic else ''; im=f'<img data-visual="{c["id"]}" src="img/{c["img"]}" width="208" height="156" alt="{e(c["title"])}">' if p else ''
    return f'<a class="it {"wp" if p else ""} {k}" data-claim="{c["id"]}" href="{e(c["url"])}" target="_blank" rel="noreferrer noopener"><span><h3>{e(c["title"])}</h3><p>{e(c["sum"])}</p><span class="ft" data-ev="{c["id"]}">{tp}<b>{e(c["src"])}{OUT}</b></span></span>{im}</a>'
day=lambda n,i,more='':f'<div class="dh"><h2>{NAME(n,i)}</h2>{more}<span>{len(i["items"])} tin, đọc khoảng {max(1,round(words(i)/230))} phút</span></div>'
def page(n,t,css,inner):
    T=[('Điểm tin',''),('Báo cáo','../trend-news-2312/1-trang-nhat.html'),('Phân tích','../trend-bi-2312/3-ba-cot.html')]
    go=lambda u:f""" onclick="location.href='{u}'+location.search" """ if u else ''
    seg=''.join(f'<button class="ui-seg-btn" aria-pressed="{"false" if u else "true"}"{go(u)}><span>{x}</span></button>' for x,u in T)
    (D/f'{n}.html').write_text(f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t}</title><script>const q=new URLSearchParams(location.search).get('theme');if(q)document.documentElement.dataset.theme=q</script><style>{base}{common}{CSS}{css}</style></head><body>
<div class="side"><b>cozyroom</b><span>Trang chủ</span><span>Thư viện</span><span>Phim</span><span>Sách</span><span class="on">Xu hướng</span></div>
<main class="tr-page"><div class="ui-ph"><div class="ui-ph-row"><h1 class="ui-ph-title ui-h1">Xu hướng</h1></div></div>
<div class="tr-controls"><div class="ui-seg tr-mode">{seg}</div></div>
{inner}</main></body></html>''')
MORE='''<button class="mr" aria-expanded="false" onclick="const o=this.closest('section').classList.toggle('op');this.setAttribute('aria-expanded',o);this.textContent=o?'Thu gọn':'Tóm tắt'">Tóm tắt</button>'''
# 1. today wide on the left, the days before in a narrow column on the right: old issues are in sight from the start
page('1-hai-cot','Hôm nay và các ngày trước','''.gr{display:grid;gap:34px}@media(min-width:900px){.gr{grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:36px;align-items:start}}@media(min-width:1500px){.now .set{display:grid;grid-template-columns:1fr 1fr;gap:0 32px}.now .set>.it:nth-child(2){border-top:0}}
.old section+section{margin-top:26px}.old .dh{border-top-width:1px}.old .dh h2{font-size:18px}.old .it{padding:10px 0}.old .it h3{font-size:16px}.old .it p{font-size:14px;color:var(--c-ink-2)}.old section:not(.op) .it p{display:none}.old .dh{flex-wrap:nowrap;align-items:center;padding-top:4px}.old .dh span{display:none}.mr{flex:none;margin-left:auto;min-height:44px;padding:0 0 0 12px;color:var(--c-ink-2);font-size:14px;font-weight:600}@media(hover:hover){.mr:hover{color:var(--c-ink)}}''',
 f'<div class="gr"><section class="now">{day(0,I[0])}<div class="set">{"".join(item(c) for c in I[0]["items"])}</div></section><div class="old">'+''.join(f'<section>{day(n,i,MORE)}<div class="set">{"".join(item(c,pic=False) for c in i["items"])}</div></section>' for n,i in enumerate(I) if n)+'</div></div>')
# 2. one reading column, day after day
page('2-mot-cot','Một cột','.rv{max-width:720px}.rv section+section{margin-top:30px}','<div class="rv">'+''.join(f'<section>{day(n,i)}<div class="set">{"".join(item(c) for c in i["items"])}</div></section>' for n,i in enumerate(I))+'</div>')
# 3. sorted by subject inside each day
def topics(i):
    T={}
    for c in i['items']: T.setdefault(c['topic'],[]).append(c)
    return ''.join(f'<div class="tc"><h4>{t}</h4>{"".join(item(c,topic=False) for c in L)}</div>' for t,L in T.items())
page('3-theo-chu-de','Theo chủ đề','''section+section{margin-top:30px}.tg{columns:1}@media(min-width:900px){.tg{columns:2;column-gap:32px}}@media(min-width:1500px){.tg{columns:3}}.tc{break-inside:avoid;padding-top:12px}.tc h4{font-size:14px;font-weight:700;color:var(--c-ink-2);letter-spacing:0;margin-bottom:2px}.tc h4+.it{padding-top:4px;border-top:0}''',
 ''.join(f'<section>{day(n,i)}<div class="tg">{topics(i)}</div></section>' for n,i in enumerate(I)))
