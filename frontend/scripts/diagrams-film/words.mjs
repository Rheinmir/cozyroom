// What the film says, sentence by sentence. `say`: how the voice should read it. `part`: the scene. `lit`: the blocks that light up while it is said, one after the other.
export const WORDS = [
  { part: 'room', vi: 'Thẻ Sơ đồ nằm ở góc Cabinet. Nó cho bạn thấy căn nhà này chạy thế nào.', say: 'Thẻ sơ đồ nằm ở góc ca bi nét. Nó cho bạn thấy căn nhà này chạy thế nào.', en: 'The Diagrams card is in the Cabinet corner. It shows how this house works.' },
  { part: 'block', vi: 'Bắt đầu từ sơ đồ khối. Mỗi ô là một phần của nhà, có tên và một việc riêng.', en: 'Start with the block diagram. Each box is a part of the house, with a name and one job.' },
  { part: 'block', lit: ['user', 'tunnel', 'web'], vi: 'Bạn đi qua đường hầm để vào nhà, rồi tới trang cozyroom.', say: 'Bạn đi qua đường hầm để vào nhà, rồi tới trang cô di rum.', en: 'You come in through the tunnel and reach the cozyroom page.' },
  { part: 'block', lit: ['music', 'store', 'disk'], vi: 'Trang hỏi máy chủ nhạc. Máy chủ nhạc tìm bài trong kho dữ liệu, rồi mở tệp trên ổ đĩa.', en: 'The page asks the music server. It finds the song in the data store and opens the file on the disk.' },
  { part: 'block', lines: true, vi: 'Đường nối ghi rõ nó mang gì. Không có đường, nghĩa là hai ô không nói với nhau.', en: 'Each line says what it carries. No line means the two boxes do not talk.' },
  { part: 'block', all: true, vi: 'Tiêu chí ở đây: thứ gì đang chạy đều phải có mặt, và không ô nào đứng một mình.', en: 'What makes it right: everything that runs is there, and no box stands alone.' },
  { part: 'sequence', vi: 'Giờ lấy đúng những ô ấy, xếp thành một hàng. Đây là sơ đồ trình tự.', en: 'Now take those same boxes and put them in a row. This is the sequence diagram.' },
  { part: 'sequence', steps: [1, 5], vi: 'Nó kể một việc, đọc từ trên xuống. Bạn bấm phát, câu hỏi đi dần tới kho.', en: 'It tells one thing, from the top down. You press play, and the question travels to the store.' },
  { part: 'sequence', steps: [6, 12], vi: 'Câu trả lời đi về bằng nét đứt, cho tới khi bạn nghe thấy tiếng.', en: 'The answers come back as dashed lines, until you hear the sound.' },
  { part: 'sequence', stranger: true, vi: 'Luật quan trọng nhất: chỉ dùng ô và đường đã có trong sơ đồ khối. Cần ô mới thì vẽ vào sơ đồ khối trước.', en: 'The main rule: use only boxes and lines the block diagram has. A new box goes into the block diagram first.' },
  { part: 'deploy', vi: 'Sơ đồ triển khai vẫn là những ô ấy, lần này xếp theo máy.', en: 'The deployment diagram has the same boxes again, this time sorted by machine.' },
  { part: 'deploy', lit: ['web', 'spare', 'fetch'], vi: 'Trang cozyroom chạy ba bản ở máy chính. Kho dự phòng và máy lấy trang đứng ở máy phụ.', say: 'Trang cô di rum chạy ba bản ở máy chính. Kho dự phòng và máy lấy trang đứng ở máy phụ.', en: 'Three copies of the cozyroom page run on the main machine. The spare store and the page fetcher stand on the second one.' },
  { part: 'deploy', all: true, vi: 'Ô nào cũng có đúng một chỗ, và số bản phải đúng với bản đang chạy.', en: 'Every box has exactly one place, and the number of copies matches what runs.' },
  { part: 'end', vi: 'Nhớ thứ tự: khối trước, rồi trình tự, rồi triển khai. Sơ đồ khối đổi thì mấy hình kia phải đổi theo, kể cả phim này.', en: 'Remember the order: block, then sequence, then deployment. When the block diagram changes the others must follow, and so must this film.' },
  { part: 'end', pick: 'music', vi: 'Bây giờ bạn thử bấm một ô. Nó sáng lên ở cả ba hình.', en: 'Now press a box. It lights up in all three pictures.' },
]
