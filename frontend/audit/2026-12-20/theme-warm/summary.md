# fe-check 2026-12-20 — http://localhost:30080

| route | vp | DOM | long tasks (n/total/max ms) | TBT | LCP ms | CLS | req (api/img/fail) | dup API | JS KB | CSS KB | contrast fail/checked | traps | unnamed | tap<24 / <44 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | desktop | 293 | 1/66/66 | 16 | 27072 | 0.0006 | 21 (6/3/0) | 0 | 644.1 | 30.5 | 10/40 | 0 | 0 | - |
| home | mobile | 293 | 1/63/63 | 13 | 30836 | 0.0093 | 21 (6/3/0) | 0 | 644.1 | 30.5 | 7/20 | 0 | 0 | 0 / 1 |
| artists | desktop | 4314 | 1/74/74 | 24 | 1192 | 0.0055 | 120 (4/103/0) | 0 | 644.1 | 30.5 | 3/69 | 0 | 0 | - |
| artists | mobile | 4314 | 2/142/77 | 42 | 34804 | 0.0582 | 52 (4/36/0) | 0 | 644.1 | 30.5 | 0/10 | 0 | 0 | 0 / 3 |
| albums | desktop | 9917 | 3/236/101 | 86 | 23724 | 0.0213 | 81 (4/66/0) | 0 | 644.1 | 30.5 | 3/71 | 0 | 0 | - |
| albums | mobile | 9917 | 2/153/94 | 53 | 764 | 0 | 22 (4/8/0) | 0 | 644.1 | 30.5 | 0/6 | 0 | 0 | 0 / 2 |
| tracks | desktop | 64913 | 4/1932/795 | 1732 | 2008 | 0.0003 | 76 (5/60/0) | 0 | 644.1 | 30.5 | 3/115 | 0 | 0 | - |
| tracks | mobile | 64913 | 6/1785/670 | 1485 | 1836 | 0.0351 | 76 (5/61/0) | 0 | 644.1 | 30.5 | 0/43 | 0 | 0 | 0 / 29 |
| album | desktop | 255 | 0/0/0 | 0 | 548 | 0.0451 | 14 (5/1/0) | 0 | 644.1 | 30.5 | 3/29 | 0 | 0 | - |
| album | mobile | 255 | 0/0/0 | 0 | 1784 | 0 | 14 (5/1/0) | 0 | 644.1 | 30.5 | 0/7 | 0 | 0 | 0 / 3 |
| npo | desktop | 4656 | 4/319/119 | 119 | 964 | 0.0205 | 125 (11/100/0) | 1 | 644.1 | 30.5 | 4/73 | 0+0 | 0 | - |
| npo | mobile | 4656 | 4/371/125 | 171 | 31332 | 0.0582 | 63 (11/39/0) | 1 | 644.1 | 30.5 | 0/12 | 0+0 | 0 | 0 / 5 |
| playlists | desktop | 630 | 0/0/0 | 0 | 776 | 0.0043 | 114 (3/102/0) | 0 | 644.1 | 30.5 | 13/51 | 0 | 0 | - |
| playlists | mobile | 630 | 0/0/0 | 0 | 848 | 0 | 120 (9/102/0) | 6 | 644.1 | 30.5 | 1/4 | 0 | 0 | 0 / 0 |
| notes | desktop | 232 | 0/0/0 | 0 | 416 | 0.0002 | 10 (2/0/0) | 0 | 644.1 | 30.5 | 3/26 | 0 | 0 | - |
| notes | mobile | 232 | 1/71/71 | 21 | 34316 | 0 | 10 (2/0/0) | 0 | 644.1 | 30.5 | 0/6 | 0 | 0 | 0 / 3 |
| books | desktop | 1216 | 1/52/52 | 2 | 676 | 0.0012 | 50 (3/39/0) | 0 | 644.1 | 30.5 | 8/54 | 0 | 0 | - |
| books | mobile | 1216 | 0/0/0 | 0 | 760 | 0 | 17 (3/6/0) | 0 | 644.1 | 30.5 | 2/9 | 0 | 0 | 0 / 2 |

## Now-playing overlay

- desktop: open → DOM 4640, long tasks 0 (max 0 ms), requests on open 1; closed → invisible hit traps 0
- mobile: open → DOM 4640, long tasks 0 (max 0 ms), requests on open 1; closed → invisible hit traps 0

## Coverage (first-party, after load)

- home/desktop: JS used 324/2146 KB, CSS used 14/160 KB
- home/mobile: JS used 324/2146 KB, CSS used 16/160 KB
- artists/desktop: JS used 326/2146 KB, CSS used 16/160 KB
- artists/mobile: JS used 326/2146 KB, CSS used 17/160 KB
- albums/desktop: JS used 326/2146 KB, CSS used 14/160 KB
- albums/mobile: JS used 325/2146 KB, CSS used 15/160 KB
- tracks/desktop: JS used 330/2146 KB, CSS used 17/160 KB
- tracks/mobile: JS used 330/2146 KB, CSS used 18/160 KB
- album/desktop: JS used 329/2146 KB, CSS used 15/160 KB
- album/mobile: JS used 328/2146 KB, CSS used 16/160 KB
- npo/desktop: JS used 355/2146 KB, CSS used 32/160 KB
- npo/mobile: JS used 355/2146 KB, CSS used 39/160 KB
- playlists/desktop: JS used 322/2146 KB, CSS used 14/160 KB
- playlists/mobile: JS used 322/2146 KB, CSS used 14/160 KB
- notes/desktop: JS used 311/2146 KB, CSS used 13/160 KB
- notes/mobile: JS used 311/2146 KB, CSS used 14/160 KB
- books/desktop: JS used 326/2146 KB, CSS used 15/160 KB
- books/mobile: JS used 326/2146 KB, CSS used 16/160 KB
- CSS /assets/index-C5OgTcJF.css: 57/160 KB used by at least one measured route → 64.1% never used

## Violations

- **FE-A01** (fail, text elements below WCAG AA contrast, max 0): home/desktop=10, home/mobile=7, artists/desktop=3, albums/desktop=3, tracks/desktop=3, album/desktop=3, npo/desktop=12, npo/mobile=4, playlists/desktop=13, playlists/mobile=1, notes/desktop=3, books/desktop=8, books/mobile=2
- **FE-A05** (warn, tap targets smaller than 44x44 CSS px (mobile, Apple HIG), max 0): home/mobile=1, artists/mobile=3, albums/mobile=2, tracks/mobile=29, album/mobile=3, npo/mobile=5, notes/mobile=3, books/mobile=2
- **FE-D01** (fail, identical API GETs fired more than once on load, max 0): npo/desktop=1, npo/mobile=1, playlists/mobile=6
- **FE-D04** (fail, write requests (POST/PUT/PATCH/DELETE) sent on load without a user action, max 0): npo/desktop=1, npo/mobile=1
- **FE-D05** (warn, image requests that failed (a fallback is shown), max 0): albums/desktop=3, tracks/desktop=4, tracks/mobile=4, playlists/desktop=2, playlists/mobile=2
- **FE-I03** (fail, <html lang> differs from the UI language, max 0): home/desktop=1, home/mobile=1, artists/desktop=1, artists/mobile=1, albums/desktop=1, albums/mobile=1, tracks/desktop=1, tracks/mobile=1, album/desktop=1, album/mobile=1, npo/desktop=1, npo/mobile=1, playlists/desktop=1, playlists/mobile=1, notes/desktop=1, notes/mobile=1, books/desktop=1, books/mobile=1
- **FE-P01** (fail, DOM nodes after load, max 3000): artists/desktop=4314, artists/mobile=4314, albums/desktop=9917, albums/mobile=9917, tracks/desktop=64913, tracks/mobile=64913, npo/desktop=4656, npo/mobile=4656
- **FE-P02** (fail, longest main-thread task during load (ms), max 200): tracks/desktop=795, tracks/mobile=670
- **FE-P03** (fail, total blocking time during load (ms, sum of task time over 50 ms), max 300): tracks/desktop=1732, tracks/mobile=1485
- **FE-P05** (fail, JS transferred on cold load (KB, compressed), max 350): home/desktop=644.1, home/mobile=644.1, artists/desktop=644.1, artists/mobile=644.1, albums/desktop=644.1, albums/mobile=644.1, tracks/desktop=644.1, tracks/mobile=644.1, album/desktop=644.1, album/mobile=644.1, npo/desktop=644.1, npo/mobile=644.1, playlists/desktop=644.1, playlists/mobile=644.1, notes/desktop=644.1, notes/mobile=644.1, books/desktop=644.1, books/mobile=644.1
- **FE-P07** (fail, Largest Contentful Paint (ms), max 2500): home/desktop=27072, home/mobile=30836, artists/mobile=34804, albums/desktop=23724, npo/mobile=31332, notes/mobile=34316
- **FE-P10** (warn, infinite CSS/Web animations running while idle, max 0): home/desktop=2, home/mobile=2, artists/desktop=2, artists/mobile=2, albums/desktop=2, albums/mobile=2, tracks/desktop=2, tracks/mobile=2, album/desktop=2, album/mobile=2, npo/desktop=2, npo/mobile=6, playlists/desktop=2, playlists/mobile=2, notes/desktop=2, notes/mobile=2, books/desktop=2, books/mobile=2
- **FE-P11** (fail, slowest first-party JS/CSS download (ms) — high values point at the serving pod/network, max 3000): home/desktop=25263, home/mobile=29008, artists/mobile=25999, albums/desktop=22890, npo/mobile=30469, notes/mobile=32511
- **FE-P12** (fail, first-party JS/CSS >= 10 KB served without gzip/br by the origin, max 0): home/desktop=2, home/mobile=2, artists/desktop=2, artists/mobile=2, albums/desktop=2, albums/mobile=2, tracks/desktop=2, tracks/mobile=2, album/desktop=2, album/mobile=2, npo/desktop=2, npo/mobile=2, playlists/desktop=2, playlists/mobile=2, notes/desktop=2, notes/mobile=2, books/desktop=2, books/mobile=2
