"""Đọc từng câu bằng VieNeu-TTS (giọng nữ miền Nam mặc định "Thục Đoan"), ghi <out>/NNN.wav và <out>/lines.json (độ dài từng câu).
Chạy: <venv>/bin/python -I tts.py <lines.json> <out_dir> [giọng]
lines.json: [{"text": "chữ hiện", "say": "chữ đọc (tuỳ chọn)"}, ...]. GPU có thì VieNeu tự dùng PyTorch, không thì ONNX/CPU."""
import json, sys, os, time
import soundfile as sf
from vieneu import Vieneu

src, out = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv) > 3 else "Thục Đoan"
os.makedirs(out, exist_ok=True)
lines = json.load(open(src, encoding="utf-8"))
v = Vieneu()
sr = getattr(v, "sample_rate", 48000)
t0 = time.time(); total = 0.0
texts = [ln.get("say") or ln["text"] for ln in lines]
# GPU: infer_batch gộp mọi câu vào chung các lượt tính (song song); CPU/ONNX: VieNeu tự chạy lần lượt
try:
    wavs = v.infer_batch(texts, voice=voice); mode = "batch"
except Exception as e:
    print(f"infer_batch lỗi ({e}), đọc từng câu"); wavs = [v.infer(t, voice=voice) for t in texts]; mode = "từng câu"
for i, (ln, a) in enumerate(zip(lines, wavs)):
    p = os.path.join(out, f"{i:03d}.wav"); sf.write(p, a, sr)
    ln["wav"] = p; ln["sec"] = round(len(a) / sr, 3); total += ln["sec"]
json.dump(lines, open(os.path.join(out, "lines.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(lines)} câu, {total:.1f}s tiếng, {time.time() - t0:.1f}s máy ({mode}), giọng {voice}, {sr} Hz")
