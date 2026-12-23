# The digest printed like an old broadsheet. Same words as trend-digest-2312/data.json, one file per layout. python3 tools/build.py
import json,pathlib,sys
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from paper import PAPER,mast
P=pathlib.Path(__file__).resolve().parents[2]
exec((P/'trend-media-2312/tools/build.py').read_text().split('def row(')[0].replace("['claims']",".get('claims')").replace("(D/'data.json')","(P/'trend-digest-2312/data.json')"))
common=(P/'trend-media-2312/tools/build.py').read_text().split("common='''")[1].split("'''")[0].split('.tr-mode')[0]
I=json.loads((P/'trend-digest-2312/data.json').read_text())['issues']; A=I[0]['items']
BIG={'d230':(1200,675),'d237':(1200,800)}   # pictures the paper has in print size
mins=lambda i:max(1,round(sum(len((c['title']+' '+c['sum']).split()) for c in i['items'])/230))
CSS='''.paper.tr-page{padding-top:20px}.st{display:block;min-width:0;padding:14px 0;border-top:1px solid var(--c-line-2)}.st h3{font-size:21px;font-weight:700;line-height:1.24}.st p{margin-top:7px;font-size:16px;line-height:1.46;text-wrap:pretty}.kk{display:block;margin-bottom:2px;font-style:italic;font-weight:400;font-size:15px;line-height:1.4;color:var(--c-ink-2)}.by{display:block;margin-top:5px;font-size:13px;line-height:1.4;color:var(--c-ink-2)}.st .ph{margin-bottom:10px}
@media(hover:hover){.st:hover h3,.st:hover h2{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}}
.ld h2{font-size:clamp(30px,3.1vw,58px);font-weight:800;line-height:1.13;margin:0}.ld p{font-size:18px;line-height:1.5;margin-top:10px}.ld p::first-letter{float:left;font-family:var(--f-head);font-weight:800;font-size:3.7em;line-height:.74;padding:7px 9px 0 0}
.bk{margin-top:30px;border-top:4px double var(--c-ink);padding-top:12px}.bk>h2{font-size:24px;font-weight:800;line-height:1.3;text-align:center;margin:0 0 12px}.dy{min-width:0}.dt{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid var(--c-ink);border-bottom:1px solid var(--c-line-2)}.dt h3{font-size:18px;font-weight:800;line-height:1.3}.dt button{flex:none;min-height:44px;min-width:44px;font-style:italic;font-weight:400;font-size:15px;color:var(--c-ink-2)}.dy .st{padding:10px 0}.dy .st:first-child{border-top:0}.dy .st h4{font-size:17px;font-weight:700;line-height:1.3}.dy .st p{font-size:15px}.dy:not(.op) .st p{display:none}.dy .ls{break-inside:auto}.dy .st{break-inside:avoid}
'''
nb=lambda s:__import__('re').sub(r'[\w.]+(?:-[\w.]+)+',lambda m:'<span style="white-space:nowrap">'+m[0]+'</span>',e(s))
def st(c,k='',h='h3',pic=False):
    b=c['id'] in BIG and pic
    kk='' if h=='h4' else f'<span class="kk">{c["topic"]}</span>'; by=f'{c["topic"]}, theo {e(c["src"])}' if h=='h4' else f'Theo {e(c["src"])}'
    im=f'<span class="ph"><img data-visual="{c["id"]}" src="img/{c["id"]}.webp" width="{BIG[c["id"]][0]}" height="{BIG[c["id"]][1]}" alt="{e(c["title"])}"></span>' if b else ''
    return f'<a class="st {k}" data-claim="{c["id"]}" href="{e(c["url"])}" target="_blank" rel="noreferrer noopener">{im}{kk}<{h}>{nb(c["title"])}</{h}><p>{e(c["sum"])}</p><span class="by" data-ev="{c["id"]}">{by}</span></a>'
MORE='''<button aria-expanded="false" onclick="const o=this.closest('.dy').classList.toggle('op');this.setAttribute('aria-expanded',o);this.textContent=o?'Thu gọn':'Đọc tóm tắt'">Đọc tóm tắt</button>'''
back='<section class="bk"><h2>Các số báo trước</h2><div class="ds">'+''.join(f'<div class="dy"><div class="dt"><h3>{"Hôm qua, " if n==0 else ""}{i["name"]}</h3>{MORE}</div><div class="ls">{"".join(st(c,h="h4") for c in i["items"])}</div></div>' for n,i in enumerate(I[1:]))+'</div></section>'
def page(n,t,css,inner):
    (D/f'{n}.html').write_text(f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t}</title><script>const q=new URLSearchParams(location.search).get('theme');if(q)document.documentElement.dataset.theme=q</script><style>{base}{common}{PAPER}{CSS}{css}</style></head><body>
<div class="side"><b>cozyroom</b><span>Trang chủ</span><span>Thư viện</span><span>Phim</span><span>Sách</span><span class="on">Xu hướng</span></div>
<main class="tr-page paper">{mast('Điểm tin','Ra mỗi sáng,<br>lúc 6 giờ 30',f'{len(A)} tin,<br>đọc khoảng {mins(I[0])} phút',['Số 3','Thứ Tư, 23 tháng 12, 2026'])}
{inner}{back}</main></body></html>''')
DS='.ds{display:grid;gap:26px}@media(min-width:900px){.ds{grid-template-columns:1fr 1fr;gap:0 48px}.dy+.dy{position:relative}.dy+.dy::before{content:"";position:absolute;inset:0 auto 0 -24px;border-left:1px solid var(--c-line-2)}}@media(min-width:1500px){.ls{columns:2;column-gap:28px}.dy .ls .st:first-child{border-top:0}}'
# 1. broadsheet: the lead story with its picture in the wide middle column, shorter stories in ruled columns on both sides
page('1-kho-lon','Khổ lớn',DS+'''.fp{display:grid}.fp>div{min-width:0}.fp .st:first-child{border-top:0;padding-top:0}
@media(max-width:899px){.fp .st:first-child{padding-top:14px;border-top:1px solid var(--c-line-2)}.fp .ld.st:first-child{padding-top:0;border-top:0}}
@media(min-width:900px){.fp{grid-template-columns:minmax(0,1fr) minmax(0,2.05fr) minmax(0,1fr);gap:0 40px}.a{order:1}.l{order:0}.r{order:2}.fp>div{position:relative}.a::before,.r::before{content:"";position:absolute;top:0;bottom:0;left:-20px;border-left:1px solid var(--c-line-2)}.ld{text-align:center}.ld p{text-align:left}.tw{display:grid;grid-template-columns:1fr 1fr;gap:0 40px;position:relative;margin-top:4px;border-top:1px solid var(--c-line-2)}.tw .st{border-top:0}.tw .st:first-child{padding-top:14px}.tw::before{content:"";position:absolute;top:14px;bottom:14px;left:50%;border-left:1px solid var(--c-line-2)}}
@media(min-width:900px) and (max-width:1499px){.l .st h3,.r .st h3,.tw .st h3{font-size:19px}.l .st p,.r .st p{font-size:15px}}''',
 f'<div class="fp"><div class="a">{st(A[0],"ld","h2",True)}<div class="tw">{st(A[1])}{st(A[2])}</div></div><div class="l">{st(A[3])}{st(A[4])}</div><div class="r">{st(A[7],"","h3",True)}{st(A[5])}{st(A[6])}</div></div>'.replace(st(A[7],"","h3",True)+st(A[5])+st(A[6]),st(A[5])+st(A[7],"","h3",True)).replace(st(A[3])+st(A[4]),st(A[3])+st(A[4])+st(A[6])))
# 2. one banner headline over the whole sheet, every other story runs in even columns of small print
page('2-tit-lon','Tít lớn',DS+'''.ld{padding-top:0;border-top:0;margin-bottom:18px}.ld .ph{max-height:none}@media(min-width:900px){.ld{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px 32px;align-items:center}.ld h2{grid-column:1/-1;font-size:clamp(44px,5vw,92px);text-align:center;line-height:1.1}.ld .kk{grid-column:1/-1;text-align:center}.ld .ph{grid-row:3/5;margin:10px 0 0}.ld p{align-self:end;font-size:20px}.ld .by{align-self:start}.co{columns:4;column-gap:36px;column-rule:1px solid var(--c-line-2);border-top:1px solid var(--c-ink);padding-top:10px}.co .st{break-inside:avoid;padding-top:8px}}@media(min-width:900px) and (max-width:1499px){.co{columns:3}}@media(min-width:900px){.co .st{border-top:0;border-bottom:1px solid var(--c-line-2)}}''',
 f'{st(A[0],"ld","h2",True)}<div class="co">{"".join(st(c,"","h3",True) for c in A[1:])}</div>')
# 3. a weekly-review page: picture and lead on the left, the rest a numbered contents list on the right
page('3-muc-luc','Mục lục',DS+'''.ct{counter-reset:n}.ct .st{position:relative;padding-left:58px}.ct .st::before{counter-increment:n;content:counter(n);position:absolute;left:0;top:10px;font-family:var(--f-head);font-weight:400;font-size:44px;line-height:1.2}.ld{padding-top:0;border-top:0}.ct .st .ph{display:none}@media(min-width:900px){.mg{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:0 56px}.ld h2{font-size:clamp(36px,3.6vw,68px)}.ct .st:first-child{border-top:0;padding-top:0}.ct .st:first-child::before{top:-4px}}''',
 f'<div class="mg"><div>{st(A[0],"ld","h2",True)}</div><div class="ct">{"".join(st(c) for c in A[1:])}</div></div>')
