from pathlib import Path
import json
import sys

sys.path.insert(0, str(Path.home() / '.agents/skills/unveo/scripts'))
import voice
import onnxruntime

session = onnxruntime.InferenceSession

def localSession(model, **options):
    settings = onnxruntime.SessionOptions()
    settings.intra_op_num_threads = 3
    return session(model, sess_options=settings, **options)

onnxruntime.InferenceSession = localSession

work = Path('unveo-out/.work/speech')
work.mkdir(parents=True, exist_ok=True)
edit = Path(__file__).parent
scenes = []
for index, line in enumerate((edit / 'storyboard.txt').read_text('utf-8-sig').splitlines()):
    seconds, caption, narration = line.split('|')
    clip = work / f'line{index}.wav'
    text = narration.replace(' / ', ' ')
    words = voice.kokoro_clip(text.replace('roguelite', 'rogue-lite'), 'af_heart', ['+4%', '+8%', '-6%', '-10%', '-8%', '-7%', '-10%', '-3%'][index], clip)
    print(index, voice.duration(clip), words[:1], len(words), len(text.split()), flush=True)
    scenes.append(dict(seconds=int(seconds), caption=caption, phrases=narration.split(' / '), words=words))
(work / 'spoken.json').write_text(json.dumps(scenes, indent=4))


