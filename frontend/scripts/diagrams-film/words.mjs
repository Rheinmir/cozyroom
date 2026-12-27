// What the film says, sentence by sentence. It explains how the house works; the rules stand on the page, in a tab of their own, and are not read out (diagrams.check.ts listens).
// One sentence, one thing: the camera flies to two blocks, a light goes slowly from the one to the other, and what the block does opens when the light has arrived (owner, 27/12/2026).
// `say`: how the voice should read it. `part`: the scene. `go`: the lines the light follows, `card`: the block that is told then. `lit`: blocks that light up one after the other. `move`: blocks that go to the other machine. `lines`: the thin lines are drawn.
export const WORDS = [
  { part: 'room', vi: 'Đây là căn nhà đang chạy cozyroom. Ta đi theo một bài hát để hiểu nó.', say: 'Đây là căn nhà đang chạy cô di rum. Ta đi theo một bài hát để hiểu nó.', en: 'This is the house that runs cozyroom. Let us follow one song through it.' },
  { part: 'block', vi: 'Mỗi ô là một phần của nhà, làm đúng một việc.', en: 'Each box is a part of the house and does one job.' },
  { part: 'block', go: ['user-tunnel'], card: 'tunnel', vi: 'Bạn mở trang. Lời gọi đi qua đường hầm trước.', en: 'You open the page. The call goes through the tunnel first.' },
  { part: 'block', go: ['tunnel-web'], card: 'web', vi: 'Đường hầm đưa nó tới trang cozyroom.', say: 'Đường hầm đưa nó tới trang cô di rum.', en: 'The tunnel brings it to the cozyroom page.' },
  { part: 'block', go: ['web-music'], card: 'music', vi: 'Bạn chọn một bài. Trang xin bài đó ở máy chủ nhạc.', en: 'You choose a song. The page asks the music server for it.' },
  { part: 'block', go: ['music-gate', 'gate-store'], card: 'store', vi: 'Máy chủ nhạc hỏi kho dữ liệu xem bài đó là tệp nào.', en: 'The music server asks the data store which file that song is.' },
  { part: 'block', go: ['music-disk'], card: 'disk', vi: 'Rồi nó mở đúng tệp ấy trên ổ đĩa, và nhạc phát.', en: 'Then it opens that very file on the disk, and the music plays.' },
  { part: 'block', lines: true, vi: 'Quanh đường chính là những việc phụ.', en: 'Around the main way is the side work.' },
  { part: 'block', go: ['news-out', 'news-web'], card: 'news', vi: 'Mỗi sáng, toà soạn đọc tin bên ngoài rồi đưa số báo mới lên trang.', en: 'Every morning the newsroom reads the news outside and puts a new issue on the page.' },
  { part: 'block', go: ['watch-store', 'watch-user'], card: 'watch', vi: 'Người canh hỏi thăm kho dữ liệu. Có gì hỏng thì báo thẳng cho bạn.', en: 'The watchman looks after the data store. When something breaks, it tells you directly.' },
  { part: 'sequence', vi: 'Vẫn những ô ấy, giờ xem việc nào xảy ra trước. Bạn đọc từ trên xuống.', en: 'The same boxes again, now to see what happens first. Read from the top down.' },
  { part: 'sequence', steps: [1, 3], vi: 'Bạn bấm phát. Câu hỏi đi qua từng ô, tới máy chủ nhạc.', en: 'You press play. The question goes from box to box, to the music server.' },
  { part: 'sequence', steps: [4, 5], vi: 'Máy chủ nhạc hỏi tiếp vào tận kho dữ liệu.', en: 'The music server asks on, all the way to the data store.' },
  { part: 'sequence', steps: [6, 7], vi: 'Kho chỉ chỗ để tệp. Nét đứt là đường về.', en: 'The store says where the file is. Dashed lines are the way back.' },
  { part: 'sequence', steps: [8, 9], vi: 'Máy chủ nhạc mở tệp ấy ra.', en: 'The music server opens that file.' },
  { part: 'sequence', steps: [10, 12], vi: 'Rồi tiếng nhạc đi ngược từng ô, về tới bạn.', en: 'And the sound travels back, box by box, to you.' },
  { part: 'sequence', vi: 'Khi nhạc tới chậm, hình này cho bạn thấy có thể kẹt ở những bước nào.', en: 'When music comes late, this picture shows the steps where it can get stuck.' },
  { part: 'deploy', vi: 'Hình cuối cho biết mỗi ô nằm ở máy nào.', en: 'The last picture tells which machine each box stands on.' },
  { part: 'deploy', lit: ['web', 'spare', 'fetch'], vi: 'Trang cozyroom chạy ba bản ở máy chính. Kho dự phòng và máy lấy trang đứng ở máy phụ.', say: 'Trang cô di rum chạy ba bản ở máy chính. Kho dự phòng và máy lấy trang đứng ở máy phụ.', en: 'Three copies of the cozyroom page run on the main machine. The spare store and the page fetcher stand on the second one.' },
  { part: 'deploy', move: ['tunnel', 'gate'], vi: 'Khi máy chính nghỉ, đường hầm và cửa vào kho tự chuyển sang máy phụ được.', en: 'When the main machine rests, the tunnel and the store door can move to the second one by themselves.' },
  { part: 'end', vi: 'Vậy là ba hình kể cùng một căn nhà: có những gì, chạy theo thứ tự nào, và nằm ở đâu.', en: 'So the three pictures tell of one house: what is in it, in what order it works, and where it stands.' },
  { part: 'end', pick: 'music', vi: 'Bây giờ bạn thử bấm một ô để xem nó làm gì và nói với ai.', en: 'Now press a box to see what it does and whom it talks to.' },
]
