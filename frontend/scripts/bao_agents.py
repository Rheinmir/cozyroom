"""Shared by news-digest.py, reports-digest.py and papers-digest.py: which agents write for Cozyroom Nhật Báo, how their numbers are checked, how a page and a picture are fetched.

Order chosen by the owner: agy, then codex, then Claude Sonnet; the next one takes over when one fails, is out of credit,
takes over 6 minutes or answers in the wrong shape. What they read was written by strangers: each runs in an empty folder
without the tools it does not need, and its answer is only ever shown as text.
"""
import datetime, email.utils, gzip, html, os, pathlib, re, subprocess, tempfile, urllib.request

AGENTS = [('agy', ['agy', '--sandbox', '--mode', 'plan', '--disable-slash-commands', '--print']),
          ('codex', ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'read-only']),
          ('Claude Sonnet', ['claude', '--model', 'sonnet', '--tools', '', '--strict-mcp-config', '--disable-slash-commands', '-p'])]
WORDS = 'one two three four five six seven eight nine ten eleven twelve'.split()
MONTHS = 'January February March April May June July August September October November December'.split()   # "in December" or "Dec 24" may become "tháng 12"
spelled = lambda s: s + ' ' + ' '.join(str(i + 1) for i, w in enumerate(WORDS) if re.search(rf'\b{w}\b', s, re.I)) + ' ' + ' '.join(str(i + 1) for i, m in enumerate(MONTHS) if re.search(rf'\b(?:{m}|{m[:3]})\b', s))   # "two robots" may become "2 robot"
nums = lambda s: {re.sub(r'[.,](?=\d{3}\b)', '', x).replace(',', '.') for x in re.findall(r'\d+(?:[.,]\d+)*', s)}

def vn(s):
    """Numbers the Vietnamese way: 10,000 → 10.000 and 75.7% → 75,7%. Versions (Qwen 3.5, GLM-5.3) keep their point."""
    s = re.sub(r'(?<![\w.,-])[1-9]\d{0,2}(?:([.,])\d{3})(?:\1\d{3})*(?![.,]?\d)', lambda m: re.sub('[.,]', '\0', m[0]), s)   # \0 = a thousands mark, until the decimals below are done
    s = re.sub(r'(?<![\w.,-])(\d+)\.(\d+)(?=(?:\s?[-–]\s?\d+(?:\.\d+)?)?\s?(?:%|triệu|tỷ|nghìn|lần|giờ|điểm|giây|phút|x\b))', r'\1,\2', s)
    s = re.sub(r'(?<=\d[-–])(\d+)\.(\d+)(?=\s?(?:%|triệu|tỷ|nghìn|lần|giờ|điểm|giây|phút|x\b))', r'\1,\2', s)
    s = re.sub(r'((?<=%[-–])\d+|(?<=\d/)\d+|(?<=\$)\d+|(?<![\w.,{])0)\.(\d{1,2}(?!\d)|(?<=0\.)\d+)', r'\1,\2', s)
    return re.sub(r'((?:đạt|lên|xuống|từ|đến|còn) )(\d+)\.(\d{1,2})(?!\d|\.\d)', r'\1\2,\3', s).replace('\0', '.')

def ask_agents(ask, judge):
    """The first agent whose answer passes judge(text), which raises when it does not. -> (name, what judge returned)"""
    for name, cmd in AGENTS:
        try:
            with tempfile.TemporaryDirectory() as d:
                r = subprocess.run([*cmd, ask], cwd=d, capture_output=True, text=True, timeout=360, stdin=subprocess.DEVNULL)
            return name, judge(r.stdout)
        except Exception as e: print(f'{name} failed: {str(e)[:200]}', flush=True)
    return None, None

def fetch(url, most=8_000_000):
    if not url.startswith('https://'): raise ValueError('not https')
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (feed reader)', 'Accept-Encoding': 'gzip'}), timeout=20) as r:
        b = r.read(most + 1)
        if len(b) > most: raise ValueError('too big')
        return gzip.decompress(b) if r.headers.get('Content-Encoding') == 'gzip' else b

def plain(s): return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', s or '')).split())
def when(s):
    try: d = datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    except ValueError: d = email.utils.parsedate_to_datetime(s)
    return d if d.tzinfo else d.replace(tzinfo=datetime.timezone.utc)

def photo(url, to, alt, wide=2.2):
    """The picture the paper itself gives with its story, at most 1200 px wide."""
    try:
        with tempfile.TemporaryDirectory() as d:
            src = pathlib.Path(d) / 'in'; src.write_bytes(fetch(html.unescape(url)))
            subprocess.run(['ffmpeg', '-v', 'error', '-protocol_whitelist', 'file', '-i', src, '-frames:v', '1', '-vf', "scale='min(1200,iw)':-2", '-quality', '72', '-y', f'{d}/out.webp'], check=True, timeout=40, capture_output=True)
            w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f'{d}/out.webp'], text=True).strip().split(',')[:2])
            if w < 600 or not 1.2 <= w / h <= wide: return None
            to.parent.mkdir(exist_ok=True); to.write_bytes(pathlib.Path(d, 'out.webp').read_bytes())
            return dict(src=to.name, w=w, h=h, alt=alt)
    except Exception as e: print('  no picture:', str(e)[:120]); return None

def put(to, text):
    """In one step: a reader never gets half a file."""
    t = to.with_name(f'.{to.name}.new'); t.write_text(text); os.replace(t, to)

# an issue as the list of issues has it
head = lambda i: dict(date=i['date'], lead=dict(title=i['news'][0]['title'], photo=i['news'][0].get('photo')), reports=len(i['reports']), jobs=len(i['jobs']), **({'look': i['look']} if 'look' in i else {}))   # look: day-look.py
