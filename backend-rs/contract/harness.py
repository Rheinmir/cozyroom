"""Contract harness. Runs inside the cozy-testenv network.
  record  <base_url> <group>   write golden/<group>/<id>.json from base_url (the Go backend)
  compare <base_url> <group> [--only id,...]   replay cases against base_url, diff with golden
  diff    <go_url> <group> --rs <rs_url> [--only id,...]   call Go and Rust live on identical DB copies and diff them
                               (preferred: golden goes stale for time-window endpoints like /api/stats/plays)
Rules per case: exact (status + content-type + cache-control + body bytes),
json-set (as exact, but JSON compared with top-level arrays order-insensitive),
shape (status + content-type + JSON structure/types only; for random data),
deep-set (as json-set, but every nested array is order-insensitive: for endpoints whose
ORDER BY has ties that Postgres breaks non-deterministically, even in Go itself).
Optional "ignore": [keys] drops those keys everywhere before comparing (values Go picks
arbitrarily among ties, e.g. a genre's cover)."""
import json, sys, pathlib, hashlib, urllib.request, urllib.error

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None   # report 3xx as-is (smart stream redirects)

OPENER = urllib.request.build_opener(NoRedirect)
HERE = pathlib.Path(__file__).resolve().parent
KEEP = ("content-type", "cache-control", "retry-after", "content-range", "accept-ranges",
        "last-modified", "x-quality", "x-cache", "location", "content-length", "x-accel-buffering")

def fetch(base, case):
    data = None
    headers = dict(case.get("headers", {}))
    if "raw" in case:
        data = case["raw"].encode()
    elif "body" in case:
        data = json.dumps(case["body"]).encode()
        headers.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(base + case["path"], data=data, method=case.get("method", "GET"), headers=headers)
    try:
        r = OPENER.open(req, timeout=120)
        status, hdrs, body = r.status, r.headers, r.read()
    except urllib.error.HTTPError as e:
        status, hdrs, body = e.code, e.headers, e.read()
    h = {k: hdrs.get(k) for k in KEEP if hdrs.get(k) is not None}
    if case.get("rule") == "bin":
        return {"status": status, "headers": h, "body": {"len": len(body), "sha256": hashlib.sha256(body).hexdigest()}}
    if case.get("rule") == "jpeg":
        return {"status": status, "headers": h, "body": {"jpeg_size": jpeg_size(body)}}
    return {"status": status, "headers": h, "body": body.decode("utf-8", "replace")}

def jpeg_size(b):
    """(width, height) from the first SOFn marker, or None."""
    i = 2
    while i + 9 < len(b):
        if b[i] != 0xFF: i += 1; continue
        m = b[i + 1]
        if m in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            return [b[i + 7] << 8 | b[i + 8], b[i + 5] << 8 | b[i + 6]]
        i += 2 + (b[i + 2] << 8 | b[i + 3])
    return None

def shape(v):
    if isinstance(v, dict): return {k: shape(x) for k, x in sorted(v.items())}
    if isinstance(v, list): return [shape(v[0])] if v else []
    return type(v).__name__

def deep(v, ignore, sort=True):
    if isinstance(v, dict): return {k: deep(x, ignore, sort) for k, x in v.items() if k not in ignore}
    if isinstance(v, list):
        items = [deep(x, ignore, sort) for x in v]
        return sorted(items, key=lambda x: json.dumps(x, sort_keys=True, ensure_ascii=False)) if sort else items
    return v

def canon(case, resp):
    rule = case.get("rule", "exact")
    out = {"status": resp["status"], "headers": {k: v for k, v in resp["headers"].items() if k not in case.get("ignore_headers", [])}}
    body = resp["body"]
    if rule == "bin":
        out["body"] = body
        return out
    if rule == "status":   # outcome depends on the network (testenv has none): status + type only
        out["headers"] = {k: v for k, v in out["headers"].items() if k == "content-type"}
        out["body"] = None
        return out
    if rule == "jpeg":   # re-encoded images: bytes differ by encoder, compare the dimensions
        out["headers"].pop("content-length", None)
        out["body"] = body
        return out
    # Go sends small bodies with Content-Length and large ones chunked; irrelevant
    # for JSON/text clients, so it is only compared for binary content.
    out["headers"].pop("content-length", None)
    if rule == "exact":
        out["body"] = body
    else:
        try: j = json.loads(body)
        except ValueError: out["body"] = body; return out
        if rule == "json-set" and isinstance(j, list):
            j = sorted(j, key=lambda x: json.dumps(x, sort_keys=True, ensure_ascii=False))
        if rule == "deep-set":
            j = deep(j, set(case.get("ignore", [])))
        elif rule == "json":   # exact JSON (order kept) minus "ignore" keys, e.g. network error texts
            j = deep(j, set(case.get("ignore", [])), sort=False)
        out["body"] = shape(j) if rule == "shape" else j
    return out

def cases(group):
    return json.loads((HERE / "cases" / f"{group}.json").read_text(encoding="utf-8"))

def main():
    cmd, base, group = sys.argv[1], sys.argv[2].rstrip("/"), sys.argv[3]
    only = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
    gdir = HERE / "golden" / group
    gdir.mkdir(parents=True, exist_ok=True)
    diffs = 0
    for c in cases(group):
        if only and c["id"] not in only: continue
        got = canon(c, fetch(base, c))
        gf = gdir / f"{c['id']}.json"
        if cmd == "diff":
            rs = sys.argv[sys.argv.index("--rs") + 1].rstrip("/")
            want, got = got, canon(c, fetch(rs, c))
            if got != want:
                diffs += 1
                print(f"DIFF {c['id']} {c.get('method','GET')} {c['path']}")
                for k in ("status", "headers"):
                    if got[k] != want[k]: print(f"  {k}: go {want[k]!r} rs {got[k]!r}")
                if got["body"] != want["body"]:
                    a, b = json.dumps(want['body'], ensure_ascii=False), json.dumps(got['body'], ensure_ascii=False)
                    i = next((k for k in range(min(len(a), len(b))) if a[k] != b[k]), min(len(a), len(b)))
                    print(f"  body go @{i}: ...{a[max(0,i-150):i+250]}\n  body rs @{i}: ...{b[max(0,i-150):i+250]}")
            continue
        if cmd == "record":
            gf.write_text(json.dumps(got, indent=1, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
            print(f"recorded {c['id']}: {got['status']}")
            continue
        want = json.loads(gf.read_text(encoding="utf-8"))
        if got != want:
            diffs += 1
            print(f"DIFF {c['id']} {c.get('method','GET')} {c['path']}")
            for k in ("status", "headers"):
                if got[k] != want[k]: print(f"  {k}: want {want[k]!r} got {got[k]!r}")
            if got["body"] != want["body"]:
                w, g = json.dumps(want["body"], ensure_ascii=False)[:300], json.dumps(got["body"], ensure_ascii=False)[:300]
                print(f"  body want: {w}\n  body got : {g}")
    if cmd in ("compare", "diff"):
        print(f"{diffs} diff")
        sys.exit(1 if diffs else 0)

if __name__ == "__main__":
    main()
