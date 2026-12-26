// What stands on which shelf of the chooser, and the words it is found by. The looks of the gallery bring their own (gallery.gen.ts).
import { GALLERY } from '../gallery.gen'
import { THEMES as TONES } from '../ui/coverColor'
import { themeName, type Classic, type Theme } from '../theme'

export const SHELVES = ['screen', 'places', 'xmas', 'space', 'nature', 'ancient', 'retro', 'material', 'print', 'design', 'blend', 'desktop', 'calm'] as const
export type Shelf = typeof SHELVES[number]

const CLASSIC: Record<Classic, [Shelf, string]> = {
  tron: ['screen', 'phim khoa học viễn tưởng neon xanh lưới sci-fi grid'], cyberpunk: ['screen', 'tương lai neon vàng hồng thành phố game future'],
  gothic: ['screen', 'nhà thờ lâu đài ma cà rồng trung cổ đêm cathedral castle vampire'], victoria: ['screen', 'cổ điển anh quốc bánh răng steampunk gỗ đồng classic brass gears'],
  dune: ['screen', 'xứ cát sa mạc phim hành tinh desert sand'], wuxia: ['screen', 'kiếm hiệp thủy mặc trung hoa tranh cuộn china ink scroll'], gta5: ['screen', 'game los angeles los santos cướp đường phố'],
  mediterranean: ['places', 'địa trung hải biển hoa giấy gạch men sea tiles'], european: ['places', 'châu âu paris phố cổ europe'], asian: ['places', 'châu á đèn lồng đỏ asia lantern'],
  american: ['places', 'châu mỹ art deco new york vàng gold'], african: ['places', 'châu phi hoàng hôn thảo nguyên africa savanna'], goldengate: ['places', 'cầu cổng vàng san francisco cầu đỏ bridge'], miami: ['places', 'biển nhiệt đới hồng cọ dừa beach palm pink'],
  gouache: ['print', 'tranh màu bột cọ vẽ minh hoạ thời trang phòng trà khách sạn nhung xanh ngọc cây cọ đèn chùm paint brush illustration fashion palm court emerald velvet tea'],
  baroque: ['ancient', 'ba rốc cung điện vàng son nhung đỏ nến đèn chùm versailles vatican palace gold velvet candle'], indochine: ['places', 'đông dương việt nam hà nội sài gòn huế thuộc địa gạch bông cửa chớp mây tre sen vietnam colonial rattan lotus tiles'],
  retro: ['retro', 'thập niên 70 cam nâu sọc seventies'], vernacularweb: ['retro', 'web cũ thập niên 90 geocities sao nineties'], y2k: ['retro', 'năm 2000 crom bóng xanh millennium chrome'],
  neomorphism: ['design', 'nổi mềm xám soft'], liquidglass: ['design', 'kính lỏng apple ios glass'], skeuomorphism: ['design', 'giống thật da gỗ sổ tay leather wood notebook'], glassmorphism: ['design', 'kính mờ tím frosted glass'],
  webbrutalism: ['design', 'thô mộc trắng đen gạch chân raw'], neobrutalism: ['design', 'viền đen màu sặc sỡ khối bold blocks'], frutigeraero: ['design', 'nước cỏ bóng xanh windows vista gloss'], modernism: ['design', 'hiện đại chủ nghĩa mondrian bauhaus de stijl lưới đỏ vàng xanh đen kiến trúc grid primary colours'], flatdesign: ['design', 'phẳng khối màu flat'], claymorphism: ['design', 'đất nặn pastel tím clay'],
  microsoft: ['desktop', 'windows ô vuông xanh tiles'], macos: ['desktop', 'apple mac máy tính'], gnome: ['desktop', 'linux ubuntu'], aqua: ['desktop', 'mac cũ apple nước xanh old mac'], windowsaero: ['desktop', 'windows 7 vista kính xanh glass'], youtube: ['desktop', 'video đỏ đen red'], atlas: ['desktop', 'quả cầu bản đồ học tập globe learn'],
  chill: ['calm', 'thư giãn mèo hoàng hôn relax cat'], noir: ['calm', 'đen đơn giản black plain'], minimalism: ['calm', 'tối giản trắng simple white'], navyline: ['calm', 'xanh navy trắng nét mảnh góc vuông thanh lịch văn phòng navy blue white thin lines square elegant office'], zen: ['calm', 'thiền vườn cát đá rêu nhật tĩnh lặng garden sand stone moss japan'],
}

/** Without accents and capitals, so "phu si" finds "Phú Sĩ". */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
export type Look = { key: Theme; name: string; shelf: Shelf; hay: string }
const look = (key: Theme, shelf: Shelf, words: string): Look =>
  ({ key, name: themeName(key), shelf, hay: ' ' + fold(`${themeName(key)} ${words} ${TONES[key].mode === 'dark' ? 'tối dark' : 'sáng light'}`) })
export const LOOKS: Look[] = [
  ...(Object.keys(CLASSIC) as Classic[]).map(k => look(k, ...CLASSIC[k])),
  ...GALLERY.map(([k, , shelf, words]) => look(k, shelf as Shelf, words)),
]

/** Every word typed must begin a word of the look (its name, its shelf, what it shows); names come first. */
export function find(q: string, shelfName: (s: Shelf) => string): Look[] {
  const words = fold(q).split(/\s+/).filter(Boolean)
  const named = (l: Look) => fold(l.name).startsWith(words[0]) ? 0 : 1
  return LOOKS.filter(l => { const hay = l.hay + ' ' + fold(shelfName(l.shelf)); return words.every(w => hay.includes(' ' + w)) }).sort((a, b) => named(a) - named(b))
}
