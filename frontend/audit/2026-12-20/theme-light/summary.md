# fe-check 2026-12-20 — http://localhost:30080

| route | vp | DOM | long tasks (n/total/max ms) | TBT | LCP ms | CLS | req (api/img/fail) | dup API | JS KB | CSS KB | contrast fail/checked | traps | unnamed | tap<24 / <44 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | desktop | 294 | 0/0/0 | 0 | 588 | 0.0005 | 15 (6/3/0) | 0 | 644.1 | 30.5 | 8/40 | 0 | 0 | - |
| home | mobile | 294 | 0/0/0 | 0 | 772 | 0 | 15 (6/3/0) | 0 | 644.1 | 30.5 | 3/20 | 0 | 0 | 0 / 1 |
| artists | desktop | 4315 | 1/79/79 | 29 | 1000 | 0.0055 | 107 (4/97/0) | 0 | 644.1 | 30.5 | 5/69 | 0 | 0 | - |
| artists | mobile | 4315 | 2/134/83 | 34 | 688 | 0 | 45 (4/36/0) | 0 | 644.1 | 30.5 | 0/10 | 0 | 0 | 0 / 3 |
| albums | desktop | 9918 | 2/167/97 | 67 | 33544 | 0.0221 | 76 (4/66/0) | 0 | 644.1 | 30.5 | 6/71 | 0 | 0 | - |
| albums | mobile | 9918 | 2/158/105 | 58 | 752 | 0 | 17 (4/8/0) | 0 | 644.1 | 30.5 | 0/6 | 0 | 0 | 0 / 2 |
| tracks | desktop | 64914 | 3/1177/686 | 1027 | 1916 | 0.0002 | 72 (5/61/0) | 0 | 644.1 | 30.5 | 5/119 | 0 | 0 | - |
| tracks | mobile | 64914 | 3/1176/676 | 1026 | 1860 | 0.0336 | 71 (5/61/0) | 0 | 644.1 | 30.5 | 0/43 | 0 | 0 | 0 / 29 |
| album | desktop | 256 | 0/0/0 | 0 | 452 | 0.0552 | 11 (5/1/0) | 0 | 644.1 | 30.5 | 5/29 | 0 | 0 | - |
| album | mobile | 256 | 1/64/64 | 14 | 24128 | 0 | 11 (5/1/0) | 0 | 644.1 | 30.7 | 0/7 | 0 | 0 | 0 / 3 |
| npo | desktop | 4657 | 2/159/87 | 59 | 724 | 0.023 | 121 (11/100/0) | 1 | 644.1 | 30.5 | 4/73 | 0+0 | 0 | - |
| npo | mobile | 4657 | 2/160/80 | 60 | 656 | 0 | 59 (11/39/0) | 1 | 644.1 | 30.5 | 0/12 | 0+0 | 0 | 0 / 5 |
| playlists | desktop | 631 | 1/74/74 | 24 | 26536 | 0 | 113 (6/102/0) | 3 | 644.1 | 30.5 | 5/51 | 0 | 0 | - |
| playlists | mobile | 631 | 1/54/54 | 4 | 752 | 0 | 110 (3/102/0) | 0 | 644.1 | 30.5 | 0/4 | 0 | 0 | 0 / 0 |
| notes | desktop | 233 | 0/0/0 | 0 | 452 | 0 | 7 (2/0/0) | 0 | 644.1 | 30.5 | 6/26 | 0 | 0 | - |
| notes | mobile | 233 | 1/61/61 | 11 | 488 | 0 | 7 (2/0/0) | 0 | 644.1 | 30.5 | 1/6 | 0 | 0 | 0 / 3 |
| books | desktop | 1217 | 0/0/0 | 0 | 700 | 0 | 47 (3/39/0) | 0 | 644.1 | 30.5 | 15/54 | 0 | 0 | - |
| books | mobile | 1217 | 1/68/68 | 18 | 35304 | 0 | 14 (3/6/0) | 0 | 644.1 | 30.5 | 2/9 | 0 | 0 | 0 / 2 |

## Now-playing overlay

- desktop: open → DOM 4641, long tasks 0 (max 0 ms), requests on open 1; closed → invisible hit traps 0
- mobile: open → DOM 4641, long tasks 0 (max 0 ms), requests on open 1; closed → invisible hit traps 0

## Coverage (first-party, after load)

- home/desktop: JS used 324/2146 KB, CSS used 15/160 KB
- home/mobile: JS used 324/2146 KB, CSS used 18/160 KB
- artists/desktop: JS used 326/2146 KB, CSS used 17/160 KB
- artists/mobile: JS used 326/2146 KB, CSS used 19/160 KB
- albums/desktop: JS used 326/2146 KB, CSS used 16/160 KB
- albums/mobile: JS used 325/2146 KB, CSS used 17/160 KB
- tracks/desktop: JS used 330/2146 KB, CSS used 19/160 KB
- tracks/mobile: JS used 330/2146 KB, CSS used 21/160 KB
- album/desktop: JS used 328/2146 KB, CSS used 16/160 KB
- album/mobile: JS used 329/2146 KB, CSS used 18/160 KB
- npo/desktop: JS used 355/2146 KB, CSS used 34/160 KB
- npo/mobile: JS used 355/2146 KB, CSS used 41/160 KB
- playlists/desktop: JS used 322/2146 KB, CSS used 15/160 KB
- playlists/mobile: JS used 322/2146 KB, CSS used 16/160 KB
- notes/desktop: JS used 311/2146 KB, CSS used 14/160 KB
- notes/mobile: JS used 311/2146 KB, CSS used 16/160 KB
- books/desktop: JS used 326/2146 KB, CSS used 16/160 KB
- books/mobile: JS used 326/2146 KB, CSS used 18/160 KB
- CSS /assets/index-C5OgTcJF.css: 59/160 KB used by at least one measured route → 62.8% never used

## Violations

- **FE-A01** (fail, text elements below WCAG AA contrast, max 0): home/desktop=8, home/mobile=3, artists/desktop=5, albums/desktop=6, tracks/desktop=5, album/desktop=5, npo/desktop=12, npo/mobile=4, playlists/desktop=5, notes/desktop=6, notes/mobile=1, books/desktop=15, books/mobile=2
- **FE-A05** (warn, tap targets smaller than 44x44 CSS px (mobile, Apple HIG), max 0): home/mobile=1, artists/mobile=3, albums/mobile=2, tracks/mobile=29, album/mobile=3, npo/mobile=5, notes/mobile=3, books/mobile=2
- **FE-D01** (fail, identical API GETs fired more than once on load, max 0): npo/desktop=1, npo/mobile=1, playlists/desktop=3
- **FE-D04** (fail, write requests (POST/PUT/PATCH/DELETE) sent on load without a user action, max 0): npo/desktop=1, npo/mobile=1
- **FE-D05** (warn, image requests that failed (a fallback is shown), max 0): albums/desktop=3, tracks/desktop=4, tracks/mobile=4, playlists/desktop=2, playlists/mobile=5
- **FE-I03** (fail, <html lang> differs from the UI language, max 0): home/desktop=1, home/mobile=1, artists/desktop=1, artists/mobile=1, albums/desktop=1, albums/mobile=1, tracks/desktop=1, tracks/mobile=1, album/desktop=1, album/mobile=1, npo/desktop=1, npo/mobile=1, playlists/desktop=1, playlists/mobile=1, notes/desktop=1, notes/mobile=1, books/desktop=1, books/mobile=1
- **FE-P01** (fail, DOM nodes after load, max 3000): artists/desktop=4315, artists/mobile=4315, albums/desktop=9918, albums/mobile=9918, tracks/desktop=64914, tracks/mobile=64914, npo/desktop=4657, npo/mobile=4657
- **FE-P02** (fail, longest main-thread task during load (ms), max 200): tracks/desktop=686, tracks/mobile=676
- **FE-P03** (fail, total blocking time during load (ms, sum of task time over 50 ms), max 300): tracks/desktop=1027, tracks/mobile=1026
- **FE-P05** (fail, JS transferred on cold load (KB, compressed), max 350): home/desktop=644.1, home/mobile=644.1, artists/desktop=644.1, artists/mobile=644.1, albums/desktop=644.1, albums/mobile=644.1, tracks/desktop=644.1, tracks/mobile=644.1, album/desktop=644.1, album/mobile=644.1, npo/desktop=644.1, npo/mobile=644.1, playlists/desktop=644.1, playlists/mobile=644.1, notes/desktop=644.1, notes/mobile=644.1, books/desktop=644.1, books/mobile=644.1
- **FE-P07** (fail, Largest Contentful Paint (ms), max 2500): albums/desktop=33544, album/mobile=24128, playlists/desktop=26536, books/mobile=35304
- **FE-P10** (warn, infinite CSS/Web animations running while idle, max 0): home/desktop=2, home/mobile=2, artists/desktop=2, artists/mobile=2, albums/desktop=2, albums/mobile=2, tracks/desktop=2, tracks/mobile=2, album/desktop=2, album/mobile=2, npo/desktop=2, npo/mobile=6, playlists/desktop=2, playlists/mobile=2, notes/desktop=2, notes/mobile=2, books/desktop=2, books/mobile=2
- **FE-P11** (fail, slowest first-party JS/CSS download (ms) — high values point at the serving pod/network, max 3000): albums/desktop=32709, album/mobile=23564, playlists/desktop=25535, books/mobile=32652
- **FE-P12** (fail, first-party JS/CSS >= 10 KB served without gzip/br by the origin, max 0): home/desktop=2, home/mobile=2, artists/desktop=2, artists/mobile=2, albums/desktop=2, albums/mobile=2, tracks/desktop=2, tracks/mobile=2, album/desktop=2, album/mobile=2, npo/desktop=2, npo/mobile=2, playlists/desktop=2, playlists/mobile=2, notes/desktop=2, notes/mobile=2, books/desktop=2, books/mobile=2
