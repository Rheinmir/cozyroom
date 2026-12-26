// The gallery looks: one line each. build.mjs turns a line into /looks/<key>.css and tunes every colour until it can be read.
//   k key (g-…) · n name · c shelf · w words to search by (Vietnamese and English) · s scene (scenes/<slug>, or css: a drawn one)
//   m mode · bg page · a accent · b second colour · door kind (doors.mjs) · f title face · r radius of a door
//   y the part of the scene cut off at the top of Trang chủ (0 to 1): the look then opens with a band of the scene above the doors
//   x what stays in view on a phone (0 to 1) · plate door colour · pal one colour per door · duo our own drawings in two inks
//   caps titles in capitals · plaque the greeting stands on a plate of its own
export const SPECS = [
  // ── Danh thắng ──
  { k: 'halong', n: 'Hạ Long', c: 'places', w: 'vịnh hạ long việt nam biển thuyền buồm núi đá vietnam bay boat sea', s: 'ha-long', m: 'light', bg: '#e8f5f0', a: '#a8361d', b: '#1f6f73', door: 'glass', f: 'news', r: 14, y: .32, x: .5 },
  { k: 'fuji', n: 'Fuji', c: 'places', w: 'núi phú sĩ nhật bản hoa anh đào chùa japan mount cherry blossom pagoda', s: 'fuji-dawn', m: 'light', bg: '#fdf0e9', a: '#a52a44', b: '#2b2350', door: 'paper', f: 'news', r: 4, y: .3, x: .75 },
  { k: 'angkor', n: 'Angkor', c: 'places', w: 'angkor wat campuchia đền hoa sen hoàng hôn cambodia temple lotus sunset', s: 'angkor-lotus', m: 'dark', bg: '#2a1630', a: '#ffb866', b: '#e2654e', door: 'stone', f: 'alegreya', r: 6, y: .27, x: .5 },
  { k: 'giza', n: 'Giza', c: 'places', w: 'kim tự tháp ai cập đêm sao pyramid egypt night desert', s: 'giza-mirage', m: 'dark', bg: '#241a3c', a: '#ffb743', b: '#d2703a', door: 'deco', f: 'alegreya', r: 3, y: .26, x: .55 },
  { k: 'cappadocia', n: 'Cappadocia', c: 'places', w: 'khinh khí cầu thổ nhĩ kỳ balloon turkey', s: 'cappadocia', m: 'light', bg: '#fdefe8', a: '#a82f27', b: '#7f5a86', door: 'bubble', f: 'sys', r: 26, y: 0, x: .25 },
  { k: 'alpine', n: 'Alpine', c: 'places', w: 'núi alps thụy sĩ cáp treo tuyết switzerland cable car snow mountain ski', s: 'alpine-rail', m: 'light', bg: '#ecf6fa', a: '#a93a26', b: '#26506b', door: 'ticket', f: 'sys', r: 10, y: .3, x: .6 },
  { k: 'paris', n: 'Paris', c: 'places', w: 'tháp eiffel pháp đêm france tower night', s: 'paris-blue', m: 'dark', bg: '#1d1940', a: '#ffcba4', b: '#c6718f', door: 'deco', f: 'playfair', r: 2, y: .3, x: .52 },
  { k: 'london', n: 'London', c: 'places', w: 'big ben anh quốc tháp đồng hồ england clock tower', s: 'london-chimes', m: 'dark', bg: '#1c2242', a: '#ffbf94', b: '#8a90b8', door: 'panel', f: 'news', r: 4, y: .18, x: .66 },
  { k: 'dubai', n: 'Dubai', c: 'places', w: 'burj khalifa nhà chọc trời hoàng hôn skyscraper sunset uae', s: 'dubai-spire', m: 'dark', bg: '#291445', a: '#ffb463', b: '#c4487e', door: 'glass', f: 'sys', r: 12, y: .25, x: .45 },
  { k: 'seoul', n: 'Seoul', c: 'places', w: 'hàn quốc tháp namsan korea tower', s: 'seoul-tower', m: 'dark', bg: '#241d4c', a: '#ffa6c6', b: '#7d8cf0', door: 'neon', f: 'sys', r: 12, y: .05, x: .5 },
  { k: 'sydney', n: 'Sydney', c: 'places', w: 'nhà hát opera con sò úc australia harbour', s: 'sydney-sails', m: 'light', bg: '#edf6fb', a: '#1a5c80', b: '#ec9c86', door: 'leaf', f: 'sys', r: 26, y: .2, x: .5 },
  { k: 'rio', n: 'Rio', c: 'places', w: 'tượng chúa brazil bãi biển carnival christ redeemer beach', s: 'rio-heights', m: 'light', bg: '#f0f8ec', a: '#0b6156', b: '#e08a1e', door: 'poster', f: 'sys', r: 16, y: .12, x: .5, pal: ['#0f5f57', '#fff7dc', '#f2c14e', '#e4572e', '#17806d', '#f6d8a8', '#2b4a78', '#8bc6a2'] },
  { k: 'toronto', n: 'Toronto', c: 'places', w: 'tháp cn canada hồ thuyền buồm đêm tower lake night', s: 'toronto-sound', m: 'dark', bg: '#172046', a: '#ffa673', b: '#5a86c4', door: 'glass', f: 'sys', r: 8, y: .22, x: .35 },
  { k: 'tajmahal', n: 'Taj Mahal', c: 'places', w: 'ấn độ lăng đền tình yêu hồng india palace pink', s: 'taj-reflection', m: 'light', bg: '#fdf0f2', a: '#7b2c68', b: '#d98aa0', door: 'arch', f: 'alegreya', r: 8, y: .18, x: .5 },
  { k: 'sahara', n: 'Sahara', c: 'places', w: 'sa mạc ma rốc cổng vòm morocco desert gate arch', s: 'sahara-gate', m: 'dark', bg: '#2c1c33', a: '#ffbd86', b: '#8fc9a8', door: 'arch', f: 'alegreya', r: 8, y: .2, x: .5 },
  { k: 'santorini', n: 'Santorini', c: 'places', w: 'hy lạp nhà trắng mái xanh biển greece white blue sea island', s: 'santorini-steps', m: 'light', bg: '#f3f9fd', a: '#1a5596', b: '#e7b04a', door: 'panel', f: 'news', r: 14, y: .17, x: .7 },
  { k: 'newyork', n: 'New York', c: 'places', w: 'tượng nữ thần tự do mỹ manhattan đêm statue of liberty usa night', s: 'liberty-harbor', m: 'dark', bg: '#181f3e', a: '#93d9c4', b: '#e2946e', door: 'ticket', f: 'sys', r: 8, y: .06, x: .5 },

  // ── Vũ trụ ──
  { k: 'eventhorizon', n: 'Event Horizon', c: 'space', w: 'hố đen vũ trụ interstellar black hole', s: 'event-horizon', m: 'dark', bg: '#0b0706', a: '#ffb36e', b: '#b4481c', door: 'glass', f: 'chakra', r: 6, y: .22, x: .5 },
  { k: 'galaxy', n: 'Galaxy', c: 'space', w: 'thiên hà ngân hà vũ trụ sao milky way stars spiral', s: 'spiral-atlas', m: 'dark', bg: '#08070f', a: '#c0aeff', b: '#5b6ee6', door: 'glass', f: 'sys', r: 18, y: .24, x: .5 },
  { k: 'saturn', n: 'Saturn', c: 'space', w: 'sao thổ hành tinh vành đai planet ring', s: 'ring-world', m: 'dark', bg: '#0e1519', a: '#f2cc98', b: '#a9794e', door: 'deco', f: 'playfair', r: 2, y: .25, x: .5 },
  { k: 'solarflare', n: 'Solar Flare', c: 'space', w: 'mặt trời bão lửa sun fire', s: 'helio-flare', m: 'dark', bg: '#160504', a: '#ffa05c', b: '#e0381a', door: 'neon', f: 'chakra', r: 8, y: .38, x: .5 },
  { k: 'mars', n: 'Mars', c: 'space', w: 'sao hỏa hành tinh đỏ red planet', s: 'red-planet', m: 'dark', bg: '#2a0f1c', a: '#ffa680', b: '#b23f52', door: 'console', f: 'chakra', r: 4, y: .12, x: .8 },
  { k: 'zodiac', n: 'Zodiac', c: 'space', w: 'chiêm tinh cung hoàng đạo chòm sao trăng tarot astrology constellation moon', s: 'astral-map', m: 'dark', bg: '#0a0f1f', a: '#f3d79a', b: '#6d7fae', door: 'deco', f: 'grenze', r: 2, y: .02, x: .5 },
  { k: 'lostsignal', n: 'Lost Signal', c: 'space', w: 'phi hành gia lạc vũ trụ tím astronaut', s: 'lost-signal', m: 'dark', bg: '#140e30', a: '#9adfff', b: '#c866c9', door: 'console', f: 'chakra', r: 10, y: 0, x: 1 },
  { k: 'stardoor', n: 'Star Door', c: 'space', w: 'cánh cửa ánh sáng tím cổng portal gate purple', s: 'star-door', m: 'dark', bg: '#160a2c', a: '#eab4ff', b: '#e0609a', door: 'arch', f: 'sys', r: 10, y: .45, x: .75 },
  { k: 'lunarradar', n: 'Lunar Radar', c: 'space', w: 'radar mặt trăng quét màn hình xanh scan sonar', s: 'lunar-grid', m: 'dark', bg: '#050f13', a: '#66e4d4', b: '#1f8c86', door: 'console', f: 'chakra', r: 2, y: .3, x: .9, duo: ['#1d8f86', '#07343a'], caps: 1 },
  { k: 'eclipse', n: 'Eclipse', c: 'space', w: 'nhật thực vành lửa vũ trụ ring of fire', s: 'void-wake', m: 'dark', bg: '#0b0605', a: '#ff9e63', b: '#8a3416', door: 'metal', f: 'chakra', r: 6, y: .16, x: .5 },
  { k: 'nova', n: 'Nova', c: 'space', w: 'bình minh hành tinh tím sao mới sunrise planet purple', s: 'nova-header', m: 'dark', bg: '#0e0a18', a: '#cba8ff', b: '#6a35c9', door: 'panel', f: 'sys', r: 16, y: .42, x: .5 },
  { k: 'warpdrive', n: 'Warp Drive', c: 'space', w: 'tốc độ ánh sáng tàu vũ trụ xanh lá speed starship', s: 'warp-drive', m: 'dark', bg: '#070a04', a: '#c8ef6b', b: '#5e8a1e', door: 'neon', f: 'chakra', r: 4, x: .5, duo: ['#8cb83a', '#1d2c0a'], caps: 1 },

  // ── Thiên nhiên ──
  { k: 'aurora', n: 'Aurora', c: 'nature', w: 'cực quang bắc cực bầu trời đêm northern lights sky', s: 'polar-veil', m: 'dark', bg: '#04101c', a: '#78f0b4', b: '#3aa7c9', door: 'glass', f: 'sys', r: 16, y: .1, x: .4 },
  { k: 'deepsea', n: 'Deep Sea', c: 'nature', w: 'đáy biển đại dương nước xanh bong bóng ocean underwater blue', s: 'sunken-link', m: 'dark', bg: '#042439', a: '#8be6e8', b: '#1a86a6', door: 'bubble', f: 'sys', r: 28, y: 0, x: .5 },
  { k: 'trail', n: 'Trail', c: 'nature', w: 'bản đồ leo núi đường mòn dã ngoại topo map hiking outdoor', s: 'glacier-map', m: 'dark', bg: '#0f2f2a', a: '#d2f576', b: '#5f9a84', door: 'stitch', f: 'sys', r: 12, y: .26, x: .55 },
  { k: 'pinewood', n: 'Pinewood', c: 'nature', w: 'rừng thông đêm trăng xanh forest pine night moon', s: 'fir-trail', m: 'dark', bg: '#0a2b31', a: '#ffdd98', b: '#2f8f84', door: 'leaf', f: 'alegreya', r: 22, y: .52, x: .8 },
  { k: 'botanica', n: 'Botanica', c: 'nature', w: 'lá cây vườn nhiệt đới xanh hoa plant leaf garden green', s: 'bloom-otp', m: 'light', bg: '#f6f8e0', a: '#2b6437', b: '#86b04c', door: 'leaf', f: 'playfair', r: 26, y: .2, x: .5 },
  { k: 'lemon', n: 'Lemon', c: 'nature', w: 'chanh vàng trái cây nước ép fruit juice yellow', s: 'lemon-press', m: 'dark', bg: '#1e3c24', a: '#ffe04c', b: '#8fb53a', door: 'bubble', f: 'sys', r: 28, y: .3, x: .5 },
  { k: 'summit', n: 'Summit', c: 'nature', w: 'đỉnh núi mặt trời lặn cắm trại mountain sunset camp', s: 'summit-hero', m: 'dark', bg: '#14302f', a: '#ffd290', b: '#c97a4e', door: 'ticket', f: 'sys', r: 10, y: .14, x: .8 },
  { k: 'harbor', n: 'Harbor', c: 'nature', w: 'cảng biển hoàng hôn cam san hô sea sunset coral', s: 'harbor-sheet', m: 'light', bg: '#fff2e8', a: '#0f5a65', b: '#ee8d72', door: 'panel', f: 'sys', r: 20, y: .12, x: .8 },
  { k: 'dusk', n: 'Dusk', c: 'nature', w: 'chạng vạng hoàng hôn đồi tím twilight hills', s: 'solar-planner', m: 'dark', bg: '#201b32', a: '#ffc7a8', b: '#8c7ab8', door: 'glass', f: 'news', r: 14, y: .16, x: .7 },
  { k: 'tide', n: 'Tide', c: 'nature', w: 'thủy triều sóng biển xanh ngọc wave ocean turquoise', s: 'tide-lens', m: 'dark', bg: '#06314d', a: '#97f1f4', b: '#16a3bd', door: 'bubble', f: 'sys', r: 24, x: .5 },

  // ── Tiền sử & cổ xưa ──
  { k: 'jurassic', n: 'Jurassic', c: 'ancient', w: 'khủng long kỷ jura hoàng hôn dinosaur sunset', s: 'last-roar', m: 'dark', bg: '#3a1613', a: '#ffd078', b: '#d8562f', door: 'stone', f: 'alegreya', r: 10, y: .2, x: .85 },
  { k: 'iceage', n: 'Ice Age', c: 'ancient', w: 'kỷ băng hà voi ma mút tuyết mammoth snow', s: 'ice-age', m: 'light', bg: '#edf5f8', a: '#7a3a22', b: '#5d8ba6', door: 'snow', f: 'alegreya', r: 14, y: .42, x: .85 },
  { k: 'stoneage', n: 'Stone Age', c: 'ancient', w: 'thời đồ đá stonehenge cự thạch nhật thực megalith', s: 'stone-gate', m: 'dark', bg: '#18181e', a: '#f2be82', b: '#6d6a72', door: 'stone', f: 'alegreya', r: 8, y: .06, x: .5 },
  { k: 'cave', n: 'Cave', c: 'ancient', w: 'hang động tranh bàn tay nguyên thủy lửa painting hand fire', s: 'cave-echo', m: 'dark', bg: '#1e1009', a: '#f4b26d', b: '#8a4a22', door: 'stone', f: 'alegreya', r: 12, y: .1, x: .2, duo: ['#c67a3c', '#3a1c0c'] },
  { k: 'fossil', n: 'Fossil', c: 'ancient', w: 'hóa thạch vỏ ốc bảo tàng giấy cổ ammonite museum paper', s: 'fossil-file', m: 'light', bg: '#f3ecd6', a: '#8a3720', b: '#6f6a4e', door: 'paper', f: 'news', r: 2, y: .2, x: .72, duo: ['#b98f5e', '#5d4630'] },
  { k: 'rune', n: 'Rune', c: 'ancient', w: 'chữ rune phép thuật bắc âu viking magic norse', s: 'rune-dial', m: 'dark', bg: '#15100c', a: '#f2ba74', b: '#7a4a1e', door: 'metal', f: 'grenze', r: 4, y: .26, x: .5, duo: ['#b0733a', '#26160a'] },

  // ── Giáng sinh ──
  { k: 'wintercabin', n: 'Winter Cabin', c: 'xmas', w: 'giáng sinh noel nhà gỗ tuyết cực quang christmas snow lake', s: 'solstice-vale', m: 'dark', bg: '#062433', a: '#ffd384', b: '#2f9c8e', door: 'snow', f: 'sys', r: 14, y: .34, x: .4 },
  { k: 'midnightexpress', n: 'Midnight Express', c: 'xmas', w: 'giáng sinh noel tàu hỏa đêm trăng cầu train moon christmas', s: 'midnight-express', m: 'dark', bg: '#231645', a: '#ffd59a', b: '#c0658e', door: 'ticket', f: 'playfair', r: 8, y: .38, x: .65 },
  { k: 'baubles', n: 'Baubles', c: 'xmas', w: 'giáng sinh noel quả châu cây thông vàng ornament tree gold christmas', s: 'brass-noel', m: 'dark', bg: '#07291f', a: '#f3d187', b: '#b5322f', door: 'velvet', f: 'playfair', r: 6, y: .12, x: .5 },
  { k: 'gingerbread', n: 'Gingerbread', c: 'xmas', w: 'giáng sinh noel bánh gừng quế ngọt cookie christmas', s: 'cookie-crumb', m: 'dark', bg: '#5a0f1c', a: '#ffd9a0', b: '#c98a4a', door: 'stitch', f: 'sys', r: 26, x: .5, plate: '#7d3d16' },
  { k: 'northpole', n: 'North Pole Post', c: 'xmas', w: 'giáng sinh noel thư ông già noel bắc cực bưu điện santa letter mail christmas', s: 'css:snow', m: 'dark', bg: '#0f3b33', a: '#ffd98c', b: '#c8433a', door: 'mail', f: 'news', r: 4, x: .5, plate: '#fff6e2' },
  { k: 'giftbox', n: 'Gift Box', c: 'xmas', w: 'giáng sinh noel hộp quà nơ hồng sinh nhật present ribbon pink birthday', s: 'snow-parcel', m: 'light', bg: '#fff0f2', a: '#a5102e', b: '#e88ba0', door: 'paper', f: 'sys', r: 14, x: .75 },
  { k: 'hollyplaid', n: 'Holly Plaid', c: 'xmas', w: 'giáng sinh noel kẻ ca rô khăn len xanh tartan scarf christmas green', s: 'holly-market', m: 'dark', bg: '#0b3024', a: '#f5d886', b: '#a83232', door: 'stitch', f: 'news', r: 8, x: .5 },
  { k: 'stringlights', n: 'String Lights', c: 'xmas', w: 'giáng sinh noel dây đèn màu nhấp nháy christmas bulbs party', s: 'tangled-lights', m: 'dark', bg: '#100d26', a: '#ffd97c', b: '#ef5d7c', door: 'multi', f: 'sys', r: 16, y: 0, x: .5, pal: ['#ffd36e', '#7fe3a8', '#ff7f94', '#83b6ff', '#ffa35e', '#d59bff', '#6fe0dc', '#ff9fd0'] },

  // ── Hoài cổ ──
  { k: 'cassette', n: 'Cassette', c: 'retro', w: 'băng cát xét thập niên 80 90 nhạc cũ tape walkman mixtape', s: 'raked-sound', m: 'dark', bg: '#25231f', a: '#ff9d74', b: '#6b665c', door: 'metal', f: 'chakra', r: 6, y: .26, x: .5 },
  { k: 'vinyl', n: 'Vinyl', c: 'retro', w: 'đĩa than máy hát cam nhạc cũ record turntable orange', s: 'echo-hero', m: 'light', bg: '#fff1e9', a: '#a5320e', b: '#161616', door: 'slab', f: 'sys', r: 4, y: .28, x: .95 },
  { k: 'arcade', n: 'Arcade', c: 'retro', w: 'trò chơi điện tử thùng 8 bit pixel game thành phố', s: 'pixel-dive', m: 'dark', bg: '#180f34', a: '#86ffe4', b: '#ff4fa0', door: 'pixel', f: 'chakra', r: 0, y: .69, x: .5, caps: 1 },
  { k: 'testcard', n: 'Test Card', c: 'retro', w: 'tivi cũ sọc màu mất sóng tv colour bars', s: 'dead-air', m: 'dark', bg: '#111218', a: '#ffe35c', b: '#e94f37', door: 'console', f: 'chakra', r: 0, y: .3, x: .4, plaque: 1 },
  { k: 'flipclock', n: 'Flip Clock', c: 'retro', w: 'đồng hồ lật số cơ alarm', s: 'flip-clock', m: 'dark', bg: '#1e1b18', a: '#ffbb8a', b: '#575049', door: 'flip', f: 'chakra', r: 10, x: .5 },
  { k: 'theatre', n: 'Theatre', c: 'retro', w: 'nhà hát rèm nhung đỏ sân khấu curtain red velvet stage cinema', s: 'velvet-cue', m: 'dark', bg: '#2c0711', a: '#f5d28c', b: '#8c1c33', door: 'velvet', f: 'playfair', r: 4, x: .5 },

  // ── Ánh sáng & chất liệu ──
  { k: 'prism', n: 'Prism', c: 'material', w: 'lăng kính cầu vồng pink floyd rainbow light', s: 'prism-shift', m: 'dark', bg: '#07070d', a: '#c2d9ff', b: '#8a5cf0', door: 'panel', f: 'sys', r: 10, y: .3, x: .55, edge: 'linear-gradient(90deg, #ff4d4d, #ffb84d, #f4f060, #4fe08a, #4db4ff, #a56bff)' },
  { k: 'chrome', n: 'Chrome', c: 'material', w: 'kim loại bạc xoáy metal silver swirl', s: 'alloy-wave', m: 'dark', bg: '#0e1321', a: '#d9e2f2', b: '#7787a6', door: 'metal', f: 'sys', r: 12, y: .12, x: .5 },
  { k: 'acid', n: 'Acid', c: 'material', w: 'xanh chanh nõn chuối rave lime green', s: 'liquid-chrome', m: 'light', bg: '#f1ffcf', a: '#3c5800', b: '#8fd41c', door: 'slab', f: 'chakra', r: 14, x: .5 },
  { k: 'velour', n: 'Velour', c: 'material', w: 'vải nhung hồng đỏ lụa fabric silk pink red', s: 'velour', m: 'dark', bg: '#3b0b1e', a: '#ffbcc8', b: '#c13f5e', door: 'velvet', f: 'playfair', r: 14, x: .5 },
  { k: 'opal', n: 'Opal', c: 'material', w: 'đá opal bạc cầu vồng thẻ holo silver rainbow card', s: 'ripple-pass', m: 'light', bg: '#f1f2f5', a: '#46399f', b: '#e28bd0', door: 'glass', f: 'sys', r: 16, y: .2, x: .4 },
  { k: 'flux', n: 'Flux', c: 'material', w: 'dòng chảy ánh sáng xanh xoắn energy blue knot', s: 'flux-garden', m: 'dark', bg: '#061019', a: '#8ccfff', b: '#5a5be8', door: 'neon', f: 'sys', r: 14, y: .2, x: .5 },
  { k: 'plasma', n: 'Plasma', c: 'material', w: 'xanh điện chất lỏng phát sáng electric blue liquid glow', s: 'liquid-dock', m: 'dark', bg: '#060936', a: '#8edcff', b: '#2a5cff', door: 'glass', f: 'sys', r: 22, x: .1 },
  { k: 'magma', n: 'Magma', c: 'material', w: 'dung nham núi lửa đỏ lava volcano', s: 'magma-lock', m: 'dark', bg: '#170b09', a: '#ff9d70', b: '#a52a12', door: 'stone', f: 'chakra', r: 4, x: .5, duo: ['#c4401c', '#2a0c06'], caps: 1 },
  { k: 'ion', n: 'Ion', c: 'material', w: 'năng lượng tia sét tím lightning purple energy', s: 'ion-burst', m: 'dark', bg: '#0c0719', a: '#cc9dff', b: '#7a2ce0', door: 'neon', f: 'chakra', r: 999, y: .33, x: .5 },
  { k: 'laser', n: 'Laser', c: 'material', w: 'tia laser quang học thấu kính xanh optics beam lens', s: 'focal-point', m: 'dark', bg: '#030c13', a: '#7ae9f4', b: '#1e8f8a', door: 'console', f: 'chakra', r: 6, y: .34, x: .55 },
  { k: 'zipper', n: 'Zipper', c: 'material', w: 'khóa kéo áo khoác da xanh rêu jacket leather green', s: 'zip-trail', m: 'dark', bg: '#18372c', a: '#ffae66', b: '#58876e', door: 'stitch', f: 'sys', r: 12, y: .38, x: .5 },

  // ── In ấn & đồ họa ──
  { k: 'risograph', n: 'Risograph', c: 'print', w: 'in riso lệch màu hồng xanh áp phích poster print pink blue', s: 'css:riso', m: 'light', bg: '#ffeaf2', a: '#3238a0', b: '#ff5d9e', door: 'riso', f: 'sys', r: 0, x: .5 },
  { k: 'streetmap', n: 'Street Map', c: 'print', w: 'bản đồ đường phố ghim đi lạc map pin city', s: 'wrong-turn', m: 'light', bg: '#f7f4ea', a: '#a82f18', b: '#6fae83', door: 'paper', f: 'sys', r: 8, y: 0, x: .9 },
  { k: 'airmail', n: 'Airmail', c: 'print', w: 'thư máy bay phong bì bầu trời mây envelope letter sky', s: 'airfold-mail', m: 'light', bg: '#edf6fe', a: '#a3202a', b: '#1f4f8c', door: 'mail', f: 'news', r: 4, y: .69, x: 1 },
  { k: 'ghost', n: 'Ghost', c: 'print', w: 'ma giấy halloween tím dễ thương cute purple', s: 'paper-ghost', m: 'light', bg: '#f3edff', a: '#5628a8', b: '#ffe36e', door: 'paper', f: 'sys', r: 20, y: 0, x: .5 },
  { k: 'opart', n: 'Op Art', c: 'print', w: 'ảo giác sọc cong xanh lá illusion stripes green', s: 'seed-signup', m: 'light', bg: '#f0fbe0', a: '#1a6340', b: '#8fce4e', door: 'slab', f: 'sys', r: 18, x: .5 },
  { k: 'blueprint', n: 'Blueprint', c: 'print', w: 'bản vẽ kỹ thuật kiến trúc xanh lưới grid architect blue', s: 'css:blueprint', m: 'dark', bg: '#102c8a', a: '#d3e6ff', b: '#6f9bff', door: 'console', f: 'chakra', r: 0, x: .5, duo: ['#5f8bff', '#0d2580'] },
  { k: 'boardingpass', n: 'Boarding Pass', c: 'print', w: 'vé máy bay sân bay du lịch cam flight ticket airport travel orange', s: 'css:sunrise', m: 'light', bg: '#fff3ea', a: '#a8360b', b: '#2c3350', door: 'ticket', f: 'sys', r: 14, x: .5 },
  { k: 'runway', n: 'Runway', c: 'print', w: 'đường băng bảng giờ bay sân bay vàng đen airport departure board yellow', s: 'runway-otp', m: 'dark', bg: '#1c1d20', a: '#ffc04a', b: '#5b5d63', door: 'flip', f: 'chakra', r: 6, x: .5, plaque: 1, caps: 1 },
  { k: 'ballpit', n: 'Ball Pit', c: 'print', w: 'nhà bóng trẻ em nhiều màu vui kids colourful balls fun', s: 'gravity-well', m: 'light', bg: '#f8f5ee', a: '#1c49b0', b: '#f26a2a', door: 'poster', f: 'sys', r: 28, y: .67, x: .7, pal: ['#1f4fc4', '#ffffff', '#f7c548', '#e8432c', '#c7e04a', '#cba4f0', '#2fb598', '#f58a3c'] },
  { k: 'portico', n: 'Portico', c: 'print', w: 'cổng vòm art deco xanh kem khách sạn hotel arch green cream', s: 'portico-login', m: 'light', bg: '#f3ecdc', a: '#1c533c', b: '#c3a052', door: 'arch', f: 'playfair', r: 8, y: .2, x: .36 },

  // ── Phong cách thiết kế đồ họa ── (scenes: styles-art.py)
  { k: 'artnouveau', n: 'Art Nouveau', c: 'design', w: 'tân nghệ thuật mucha hoa lá uốn lượn cổ điển paris flower organic curve vintage', s: 'style-artnouveau', m: 'light', bg: '#f3ead2', a: '#2f5747', b: '#b5803a', door: 'nouveau', f: 'alegreya', r: 18, x: .5 },
  { k: 'liquidchrome', n: 'Liquid Chrome', c: 'design', w: 'crôm lỏng bạc kim loại chảy thủy ngân metal silver mercury', s: 'style-liquidchrome', m: 'light', bg: '#e6e8f0', a: '#23283a', b: '#8d96ad', door: 'mercury', f: 'sys', r: 26, x: .5 },
  { k: 'destijl', n: 'De Stijl', c: 'design', w: 'mondrian van doesburg hà lan lưới đỏ vàng xanh đường đen dutch grid primary', s: 'style-destijl', m: 'light', bg: '#f4f2ec', a: '#b3141a', b: '#1c3f94', door: 'stijl', f: 'sys', r: 0, x: .1, caps: 1 },
  { k: 'memphis', n: 'Memphis', c: 'design', w: 'thập niên 80 ngoằn ngoèo họa tiết sặc sỡ vui eighties squiggle confetti', s: 'style-memphis', m: 'light', bg: '#e2f8f1', a: '#3d2fb0', b: '#ff5f9a', door: 'confetti', f: 'sys', r: 18, x: 0, pal: ['#ff7fb5', '#ffd23f', '#6f5cff', '#ff8a4c'] },
  { k: 'psychedelic', n: 'Psychedelic', c: 'design', w: 'ảo giác thập niên 60 hippie hoa sóng màu woodstock sixties trippy flower', s: 'style-psychedelic', m: 'dark', bg: '#3b1160', a: '#ffc94a', b: '#e8357a', door: 'rings', f: 'playfair', r: 30, x: .5 },
  { k: 'vaporwave', n: 'Vaporwave', c: 'design', w: 'hoàng hôn neon tím hồng cột hy lạp cọ windows 95 synthwave retro sunset aesthetic', s: 'style-vaporwave', m: 'dark', bg: '#2a1258', a: '#7df3ff', b: '#ff6ad5', door: 'window', f: 'sys', r: 0, x: .5, plate: '#d6c6ff' },
  { k: 'steampunk', n: 'Steampunk', c: 'design', w: 'bánh răng đồng hơi nước máy móc da thuộc đồng hồ gear brass steam copper', s: 'style-steampunk', m: 'dark', bg: '#24160d', a: '#f2bd6a', b: '#a5602c', door: 'brass', f: 'alegreya', r: 10, x: 0 },
  { k: 'grunge', n: 'Grunge', c: 'design', w: 'bụi bặm rách mực loang băng dính rock thập niên 90 nirvana dirty torn ink nineties', s: 'style-grunge', m: 'dark', bg: '#24221d', a: '#f0c93c', b: '#a8382a', door: 'taped', f: 'chakra', r: 0, x: 0, plate: '#d8cdb0', caps: 1 },
  { k: 'papercut', n: 'Paper Cutout', c: 'design', w: 'cắt giấy nhiều lớp thủ công lá san hô paper layers craft coral', s: 'style-papercut', m: 'light', bg: '#fdeee0', a: '#93303c', b: '#e57f64', door: 'layers', f: 'sys', r: 24, x: .5 },
  { k: 'glitch', n: 'Glitch', c: 'design', w: 'lỗi nhiễu sóng lệch màu kỹ thuật số hacker rgb error digital noise', s: 'style-glitch', m: 'dark', bg: '#0b0b14', a: '#7dfcff', b: '#ff1f5a', door: 'glitch', f: 'chakra', r: 2, x: 0 },
  { k: 'antidesign', n: 'Anti-design', c: 'design', w: 'phá cách lộn xộn chói xấu mà đẹp nổi loạn ugly chaos rebel acid', s: 'style-antidesign', m: 'light', bg: '#f6ffb0', a: '#1a1ae0', b: '#ff2d00', door: 'anti', f: 'playfair', r: 0, x: 0, pal: ['#ffffff', '#ff8be4', '#00e676', '#ffb21a', '#a9c8ff'] },
  { k: 'inflated', n: '3D Inflated', c: 'design', w: 'bóng bay phồng căng tròn dễ thương balloon puffy glossy bubble', s: 'style-inflated', m: 'light', bg: '#ffeaf4', a: '#a8175f', b: '#ff7ab8', door: 'puffy', f: 'sys', r: 30, x: 0, pal: ['#ffb3d4', '#b9c8ff', '#ffe08a', '#a8ecd8', '#d6c4ff', '#ffffff'] },
  { k: 'isometric', n: 'Isometric', c: 'design', w: 'khối lập phương góc nghiêng thành phố tí hon 3d cube city block', s: 'style-isometric', m: 'light', bg: '#eef2fe', a: '#3a3da8', b: '#f08a4a', door: 'cube', f: 'sys', r: 5, x: 0, pal: ['#5a5fd8', '#f08a4a', '#4ab8a4', '#e8638a'] },
  { k: 'ukiyoe', n: 'Ukiyo-e', c: 'design', w: 'tranh khắc gỗ nhật sóng lớn hokusai phú sĩ edo japan woodblock great wave', s: 'style-ukiyoe', m: 'light', bg: '#f4e9cd', a: '#1f3f6e', b: '#c8452e', door: 'woodblock', f: 'news', r: 2, x: .02 },
  { k: 'brutalism', n: 'Brutalism', c: 'design', w: 'bê tông thô kiến trúc khối nặng xám concrete architecture raw slab', s: 'style-brutalism', m: 'light', bg: '#dedbd3', a: '#8f3208', b: '#6e6a62', door: 'concrete', f: 'sys', r: 0, x: 0, plate: '#cbc8c0', caps: 1 },
  { k: 'bauhaus', n: 'Bauhaus', c: 'design', w: 'đức hình tròn vuông tam giác đỏ vàng xanh weimar geometry circle square triangle', s: 'style-bauhaus', m: 'light', bg: '#f4ecda', a: '#b3241a', b: '#1f4e9c', door: 'shapes', f: 'sys', r: 0, x: 0, lower: 1, pal: ['#cf2f22', '#1f4e9c', '#efb21e'] },
  { k: 'midcentury', n: 'Mid-century', c: 'design', w: 'mid-century modern thập niên 50 gỗ tếch eames ghế sao nổ atomic teak fifties starburst', s: 'style-midcentury', m: 'light', bg: '#f5ead4', a: '#963c10', b: '#2f6f66', door: 'teak', f: 'news', r: 14, x: 0 },
  // drawn by hand after the Japanese sports posters of the sixties; no mark of the maker
  { k: 'onitsuka', n: 'Onitsuka Tiger', c: 'design', w: 'hổ cọp vằn giày thể thao nhật bản vàng đen chạy bộ đường chạy mexico tiger stripes sneakers japan running track yellow', s: 'style-onitsuka', m: 'light', bg: '#f8c41c', a: '#b3201a', b: '#17130f', door: 'tiger', f: 'sys', r: 14, x: .02, plate: '#fff8e6', caps: 1 },

  // ── Chuyển màu ── four blends, each by how it should feel; the colours are the owner's pick (26/12/2026), --g runs from the strong end to the pale one
  { k: 'peachrust', n: 'Peach Rust', c: 'blend', w: 'chuyển màu ấm áp đào san hô gỉ sắt cam đỏ kem warm gradient coral cream orange red', s: 'style-peachrust', m: 'light', bg: '#fff1e2', a: '#a83218', b: '#ff7b6b', door: 'blend', f: 'news', r: 16, x: .5, g: ['#c13b1e', '#ff7b6b', '#ffc6a8', '#fff1e2'] },
  { k: 'tealnavy', n: 'Teal Navy', c: 'blend', w: 'chuyển màu tin cậy ngọc lam xanh két xanh hải quân bạc hà trustworthy gradient turquoise mint blue', s: 'style-tealnavy', m: 'dark', bg: '#062a4a', a: '#7fe9da', b: '#0d7f7b', door: 'blend', f: 'news', r: 16, x: .1, g: ['#d3f8ee', '#36d9c6', '#0d7f7b', '#062a4a'] },
  { k: 'oatcharcoal', n: 'Oat Charcoal', c: 'blend', w: 'chuyển màu sang trọng yến mạch nâu xám than ngà đắt tiền expensive luxury gradient oatmeal taupe ivory muted', s: 'style-oatcharcoal', m: 'dark', bg: '#2f2c28', a: '#e6d8c8', b: '#a89a8c', door: 'blend', f: 'news', r: 16, x: .5, g: ['#f7f2e8', '#e6d8c8', '#a89a8c', '#3a3732'] },
  { k: 'skyelectric', n: 'Sky Electric', c: 'blend', w: 'chuyển màu tương lai xanh trời tím nhạt xanh điện băng futuristic gradient lilac electric blue ice', s: 'style-skyelectric', m: 'light', bg: '#eaf8fd', a: '#1d4fe0', b: '#c9a6ff', door: 'blend', f: 'sys', r: 16, x: .1, g: ['#2861ff', '#6fc8ff', '#c9a6ff', '#e6f7fc'] },
]
