"""Shared by papers-digest.py and news-digest.py: which agents write for Cozyroom Nhật Báo, and how their numbers are checked.

Order chosen by the owner: agy, then codex, then Claude Sonnet; the next one takes over when one fails, is out of credit,
takes over 6 minutes or answers in the wrong shape. What they read was written by strangers: each runs in an empty folder
without the tools it does not need, and its answer is only ever shown as text.
"""
import re, subprocess, tempfile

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
