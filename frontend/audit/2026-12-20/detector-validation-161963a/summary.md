# fe-check 2026-12-20 — http://localhost:30991

| route | vp | DOM | long tasks (n/total/max ms) | TBT | LCP ms | CLS | req (api/img/fail) | dup API | JS KB | CSS KB | contrast fail/checked | traps | unnamed | tap<24 / <44 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| tracks | desktop | 64910 | 2/1300/1028 | 1200 | 20188 | 0.0002 | 3013 (2943/59/1606) | 2938 | 644 | 28.5 | 6/25 | 0 | 0 | - |
| npo | desktop | 5684 | 2/216/121 | 116 | 968 | 0.0222 | 105 (12/79/0) | 2 | 644 | 28.5 | 4/24 | 18+18 | 0 | - |

## Now-playing overlay

- desktop: open → DOM 5668, long tasks 0 (max 0 ms), requests on open 1; closed → invisible hit traps 18

## Coverage (first-party, after load)

- tracks/desktop: JS used 330/2146 KB, CSS used 13/150 KB
- npo/desktop: JS used 355/2146 KB, CSS used 28/150 KB
- CSS /assets/index-C3XXu_bc.css: 31/150 KB used by at least one measured route → 79.4% never used

## Violations

- **FE-A01** (fail, text elements below WCAG AA contrast, max 0): tracks/desktop=6, npo/desktop=12
- **FE-D01** (fail, identical API GETs fired more than once on load, max 0): tracks/desktop=2938, npo/desktop=2
- **FE-D02** (fail, failed non-image requests (HTTP >= 400 or network error) on load, max 0): tracks/desktop=1606
- **FE-D04** (fail, write requests (POST/PUT/PATCH/DELETE) sent on load without a user action, max 0): npo/desktop=1
- **FE-D05** (warn, image requests that failed (a fallback is shown), max 0): tracks/desktop=27
- **FE-I03** (fail, <html lang> differs from the UI language, max 0): tracks/desktop=1, npo/desktop=1
- **FE-P01** (fail, DOM nodes after load, max 3000): tracks/desktop=64910, npo/desktop=5684
- **FE-P02** (fail, longest main-thread task during load (ms), max 200): tracks/desktop=1028
- **FE-P03** (fail, total blocking time during load (ms, sum of task time over 50 ms), max 300): tracks/desktop=1200
- **FE-P04** (fail, API requests on load, max 25): tracks/desktop=2943
- **FE-P05** (fail, JS transferred on cold load (KB, compressed), max 350): tracks/desktop=644, npo/desktop=644
- **FE-P07** (fail, Largest Contentful Paint (ms), max 2500): tracks/desktop=20188
- **FE-P10** (warn, infinite CSS/Web animations running while idle, max 0): tracks/desktop=2, npo/desktop=2
- **FE-P12** (fail, first-party JS/CSS >= 10 KB served without gzip/br by the origin, max 0): tracks/desktop=2, npo/desktop=2
- **FE-S01** (fail, probe points whose hit target is invisible (effective opacity < 0.05), max 0): npo/desktop=36
