"""Pre-generates the lesson example sentences with a Mandarin text-to-speech model.

No recordings of real speakers saying these sentences exist under a licence that allows reuse
(Tatoeba's Mandarin recordings may not be reused outside Tatoeba), so the sentences are read by
Kokoro v1.1-zh (Apache 2.0, https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh), a model trained for
Mandarin, run with sherpa-onnx. Voice 75 was chosen because a Chinese speech recogniser
(Paraformer-zh) understood it best: 1.6% character errors over all sentences, against 2.3% for
MeloTTS and 1.8-2.8% for six other Kokoro voices.

Setup (once):
  pip install sherpa-onnx soundfile
  curl -LO https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2
  # optional, for --check:
  curl -LO https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-paraformer-zh-2024-03-09.tar.bz2
Usage:
  npx tsx scripts/list-sentence-audio.ts > /tmp/sentences.tsv
  python scripts/build-sentence-audio.py /tmp/sentences.tsv <kokoro dir> public/data/audio/sentences [--check <paraformer dir>]
Needs ffmpeg on PATH. Writes <key>.mp3 per sentence and index.txt (one key per line).
"""
import os
import re
import subprocess
import sys
import tempfile

import sherpa_onnx
import soundfile as sf

VOICE = 75
SPEED = 0.9


def tts(d: str) -> sherpa_onnx.OfflineTts:
    kokoro = sherpa_onnx.OfflineTtsKokoroModelConfig(
        model=f'{d}/model.onnx', voices=f'{d}/voices.bin', tokens=f'{d}/tokens.txt',
        data_dir=f'{d}/espeak-ng-data', dict_dir=f'{d}/dict', lexicon=f'{d}/lexicon-zh.txt')
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(kokoro=kokoro, num_threads=3),
        rule_fsts=f'{d}/phone-zh.fst,{d}/date-zh.fst,{d}/number-zh.fst'))


def edit_distance(a: str, b: str) -> int:
    dp = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        prev, dp[0] = dp[0], i
        for j in range(1, len(b) + 1):
            cur = dp[j]
            dp[j] = min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] != b[j - 1]))
            prev = cur
    return dp[-1]


def main() -> None:
    args = sys.argv[1:]
    check = None
    if '--check' in args:
        i = args.index('--check')
        check = args[i + 1]
        del args[i:i + 2]
    listing, model_dir, out_dir = args
    os.makedirs(out_dir, exist_ok=True)
    rows = [l.split('\t', 1) for l in open(listing, encoding='utf8').read().splitlines() if l.strip()]
    engine = tts(model_dir)
    rec = None
    if check:
        rec = sherpa_onnx.OfflineRecognizer.from_paraformer(
            paraformer=f'{check}/model.int8.onnx', tokens=f'{check}/tokens.txt', num_threads=3)
    errors = chars = 0
    with tempfile.TemporaryDirectory() as tmp:
        for key, text in rows:
            audio = engine.generate(text, sid=VOICE, speed=SPEED)
            wav = os.path.join(tmp, f'{key}.wav')
            sf.write(wav, audio.samples, audio.sample_rate)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000',
                            '-b:a', '40k', os.path.join(out_dir, f'{key}.mp3')], check=True)
            if rec:
                s = rec.create_stream()
                s.accept_waveform(audio.sample_rate, audio.samples)
                rec.decode_stream(s)
                heard = re.sub(r'[^\u4e00-\u9fff]', '', s.result.text)
                said = re.sub(r'[^\u4e00-\u9fff]', '', text)
                e = edit_distance(said, heard)
                errors += e
                chars += len(said)
                if e:
                    print(f'  {text}  →  heard {heard}')
    with open(os.path.join(out_dir, 'index.txt'), 'w', encoding='utf8') as f:
        f.write(''.join(f'{key}\n' for key, _ in sorted(rows)))
    print(f'{len(rows)} sentences written to {out_dir}')
    if rec:
        print(f'speech recogniser character error rate: {errors / max(chars, 1):.3f}')


if __name__ == '__main__':
    main()
