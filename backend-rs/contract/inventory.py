"""List every route registered in backend/internal/api/routes.go -> routes.json."""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
src = (root / "backend/internal/api/routes.go").read_text(encoding="utf-8")
pat = re.compile(r'(?:mux|api)\.Handle(?:Func)?\("(?:(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) )?([^"]+)",\s*(.+)\)\s*$', re.M)
routes = [{"method": m or "ANY", "path": p, "handler": h.strip()} for m, p, h in pat.findall(src)]
out = pathlib.Path(__file__).with_name("routes.json")
out.write_text(json.dumps(routes, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(len(routes), "routes ->", out.name)
