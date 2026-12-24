# icons.js for the mock-ups, read from the app's own icon set. Run from frontend/: python3 prototypes/form-builder-2412/tools/icons.py
import re, json, os
src = open('src/ui/Icon.tsx', encoding='utf-8').read()
consts = {m[1]: m[2] for m in re.finditer(r'^const (\w+) = (g\(.*\))$', src, re.M)}
out = {}
for m in re.finditer(r"^  '?([a-z-]+)'?: (.+),$", src[src.index('const GLYPHS'):], re.M):
    v = consts.get(m[2], m[2])
    d = ''.join(re.findall(r'<(?:path|circle|rect|line|ellipse|polyline)[^>]*/>', v))
    if d: out[m[1]] = [d, v.rstrip().endswith('true)')]
own = {
 'grip': ['<circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/>', True],
 'copy': ['<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.500 6v8A1.500 1.500 0 0 0 6 15.500h2.500"/>', False],
 'link': ['<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>', False],
 'eye': ['<path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>', False],
 'print': ['<path d="M7 9V4.500h10V9"/><rect x="4" y="9" width="16" height="7.500" rx="1.500"/><path d="M7.500 14h9v5.500h-9z"/>', False],
 't-short': ['<path d="M4 12h9"/><path d="M17 7v10M15.300 7h3.400M15.300 17h3.400"/>', False],
 't-long': ['<path d="M4.500 7h15M4.500 12h15M4.500 17h9"/>', False],
 't-email': ['<rect x="3.500" y="6" width="17" height="12" rx="2"/><path d="M4.500 7.500L12 13l7.500-5.500"/>', False],
 't-phone': ['<path d="M6 4.500h3l1.500 4-2 1.500a11 11 0 0 0 5 5l1.500-2 4 1.500v3a1.500 1.500 0 0 1-1.500 1.500C11 19 5 13 4.500 6A1.500 1.500 0 0 1 6 4.500z"/>', False],
 't-number': ['<path d="M9.500 5L8 19M16 5l-1.500 14M5 9.500h14.500M4.500 14.500H19"/>', False],
 't-link': ['<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>', False],
 't-one': ['<circle cx="6.500" cy="7.500" r="2.800"/><circle cx="6.500" cy="7.500" r=".6"/><circle cx="6.500" cy="16.500" r="2.800"/><path d="M12.500 7.500h7.500M12.500 16.500h7.500"/>', False],
 't-many': ['<rect x="3.700" y="4.700" width="5.600" height="5.600" rx="1"/><path d="M5.200 7.500l1.100 1.100 1.700-2"/><rect x="3.700" y="13.700" width="5.600" height="5.600" rx="1"/><path d="M12.500 7.500h7.500M12.500 16.500h7.500"/>', False],
 't-drop': ['<rect x="3.500" y="7" width="17" height="10" rx="2"/><path d="M13.700 11l1.800 1.900 1.800-1.900"/>', False],
 't-yesno': ['<path d="M3.500 12.500l3 3 5-6.500"/><path d="M14.500 9l6 6M20.500 9l-6 6"/>', False],
 't-grid1': ['<path d="M4 5.500h16M4 12h16M4 18.500h16"/><circle cx="9.500" cy="8.800" r="1.200"/><circle cx="16" cy="15.200" r="1.200"/>', False],
 't-gridn': ['<path d="M4 5.500h16M4 12h16M4 18.500h16"/><rect x="8.300" y="7.700" width="2.300" height="2.300"/><rect x="14.800" y="7.700" width="2.300" height="2.300"/><rect x="14.800" y="14.200" width="2.300" height="2.300"/>', False],
 't-scale': ['<path d="M3.500 14h17M5 11.500v5M10 11.500v5M15 11.500v5M20 11.500v5"/><path d="M8 7l2 2.500L12 7z"/>', False],
 't-stars': ['<path d="M12 4.500l2.300 4.800 5.200.700-3.800 3.600.900 5.200L12 16.300l-4.600 2.500.900-5.200L4.500 10l5.200-.700z"/>', False],
 't-date': ['<rect x="4" y="5.500" width="16" height="14" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>', False],
 't-time': ['<circle cx="12" cy="12" r="8.300"/><path d="M12 7.300V12l3.200 2"/>', False],
 't-datetime': ['<path d="M11 19.500H6a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2V10M4 10h9M8.500 3.500v4M15.500 3.500v4"/><circle cx="17" cy="16.500" r="4"/><path d="M17 14.700v1.900l1.300.800"/>', False],
 't-file': ['<path d="M18.500 11.500l-6.700 6.700a4 4 0 0 1-5.700-5.700l7-7a2.700 2.700 0 0 1 3.800 3.800l-7 7a1.300 1.300 0 0 1-1.900-1.900l6.300-6.300"/>', False],
 't-sign': ['<path d="M3.500 16c3-1 4.500-9 6.500-9s-1.500 9 .500 9 2-4 3.500-4 .500 3 2 3 1.500-1 4.500-1"/><path d="M4 20h16"/>', False],
 't-section': ['<path d="M5 5v9M13 5v9M5 9.500h8"/><path d="M4 19h16"/>', False],
 't-text': ['<path d="M6 6h12M12 6v13M9.500 19h5"/>', False],
 't-image': ['<rect x="3.500" y="5" width="17" height="14" rx="2"/><circle cx="8.500" cy="10" r="1.500"/><path d="M4 17l4.500-4 3.500 3 3-2.500 5 4"/>', False],
 't-break': ['<path d="M6 4v5h12V4M6 20v-5h12v5"/><path d="M3 12h2.500M8.500 12H11M14 12h2.500M19.500 12H21"/>', False],
}
out.update(own)
open(os.path.join(os.path.dirname(__file__), '..', 'icons.js'), 'w', encoding='utf-8').write('window.ICONS = ' + json.dumps(out) + '\n')
print(len(out), 'icons')
