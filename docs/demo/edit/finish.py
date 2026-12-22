from pathlib import Path
import sys
import json
import subprocess
import numpy as np
import soundfile as sf
from imageio_ffmpeg import get_ffmpeg_exe

sys.path.insert(0, str(Path.home() / '.agents/skills/unveo/scripts'))
import captions
import script
from picture import work, timeline

edit = Path(__file__).parent
speech = work / 'speech'
sampleRate = 24000
output = edit.parent / 'WindowWarsOverloaded-Demo.mp4'
ffmpeg = get_ffmpeg_exe()
events = []
mix = np.zeros(88 * sampleRate)
subtitles = []
brief = json.loads((edit / 'brief.json').read_text())
teal = '65ffca'
amber = 'ffbb56'
white = 'f9ffff'
header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Arial,52,&H00FFFFFF,&H00FFFFFF,&H160F0B06,&H160F0B06,-1,0,0,0,100,100,0,0,3,10,0,5,0,0,0,1
Style: Display,Arial Black,56,&H00FFFFFF,&H00FFFFFF,&H00160D06,&H40160D06,0,-1,0,0,100,100,0,0,1,0,0,4,0,0,0,1
Style: Label,Consolas,36,&H00FFFFFF,&H00FFFFFF,&H00160D06,&H40160D06,-1,0,0,0,100,100,2,0,1,0,0,4,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

def addEvent(start, end, style, text, layer=1):
    events.append(f'Dialogue: {layer},{captions.ass_time(start)},{captions.ass_time(end)},{style},,0,0,0,,{text}\n')

def title(start, end, x, y, text, size, color, style='Display'):
    tag = r'{\pos(%d,%d)\fad(140,140)\fs%d\1c%s&}' % (x, y, size, captions.ass_colour(color))
    addEvent(start, end, style, tag + text)

def box(start, end, x, y, w, h, color):
    points = f'm 0 0 l {w} 0 {w-18} {h} 0 {h}'
    tag = r'{\an7\pos(%d,%d)\p1\fad(140,140)\1c%s&}' % (x, y, captions.ass_colour(color))
    addEvent(start, end, 'Label', tag + points, 0)

def graphics(lines):
    title(0.2, 7.95, 1090, 372, 'LARPATHON   /   OPERATION SHIP', 34, amber, 'Label')
    title(0.4, 7.95, 1080, 460, 'TOO MANY TASKS.', 82, white)
    title(1.1, 7.95, 1080, 550, 'ONE DEADLINE.', 82, teal)
    for i, start in enumerate([10.35, 17.05, 31.02, 44.05, 57.05, 68.04], 1):
        text = lines[i][1]
        color = amber if i in [2, 5, 6] else teal
        end = start + 2.9
        width = [0, 476, 658, 485, 752, 709, 735][i]
        box(start, end, 55, 157, width, 77, '081722')
        box(start, end, 55, 157, 26, 77, color)
        title(start, end, 99, 193, text, 49, color)
    start = 84.43
    title(start, 88, 314, 277, 'LARPATHON   /   OPERATION SHIP', 41, amber, 'Label')
    title(start, 88, 300, 402, 'WINDOW WARS:', 155, white)
    title(start, 88, 300, 542, 'OVERLOADED', 155, teal)
    title(start, 88, 315, 711, 'PLAY NOW', 40, amber, 'Label')
    title(start, 88, 565, 711, brief['project']['app_url'].split('://')[1], 45, white, 'Label')

def play(start, samples, peak):
    offset = round(start * sampleRate)
    samples = samples[:len(mix)-offset]
    mix[offset:offset+len(samples)] += samples * peak / max(0.001, np.max(np.abs(samples)))

def tone(start, hz, length, volume, drop=0, decay=4):
    t = np.arange(round(sampleRate*length))/sampleRate
    wave = np.sin(2*np.pi*(hz*t + drop*(1-np.exp(-35*t))/35))
    play(start, wave * np.exp(-decay*t/length) * np.minimum(t*180,1) * np.minimum((length-t)*60,1), volume)

def score():
    rng = np.random.default_rng(42)
    for i in range(47):
        tone(0.12*i, 880+(i%4)*80, 0.04, 0.013)
    for t in [3.1, 3.35]:
        tone(t, 145, 0.24, 0.047, 70)
    for beat in range(152):
        t = 8+beat*0.5
        root = [55, 65.406, 49, 41.204][beat//8%4]
        if beat%2 == 0:
            tone(t, root, 0.9, 0.04, decay=2.5)
            tone(t, root*2, 0.85, 0.013)
        if beat%4 == 0 or 68 <= t < 81 or (beat%4 == 2 and t<57):
            tone(t, 51, 0.34, 0.047, 114)
        if t < 81:
            noise = rng.normal(size=3000)*np.exp(-np.arange(3000)/360)
            play(t+0.25, np.diff(noise), 0.013)
            tone(t+0.25, root*[6, 8, 12, 9][beat%4], 0.31, 0.009)
    for i, hz in enumerate([220, 330, 440, 554.365, 659.25]):
        tone(81+i*0.13, hz, 1.35, 0.029)
        tone(84.44+i*0.21, hz/2, 2.45, 0.026)
    for t in [21.7, 23.25, 25.85, 27.6, 34.1, 37.63, 39.12, 46.58, 54.2, 55.16, 61, 62.4, 64.07, 77.22]:
        tone(t, 640, 0.13, 0.038)
    for t in [75.2, 76.2, 77.2, 78.2, 79.2, 80.2]:
        tone(t, 392, 0.48, 0.022, 130, 1.2)
    for name, times in {
        'weapon_change': [11.28, 12.32, 30.42],
        'enemy_destroy': [19.96, 35.58, 74.64],
        'enemy_attack': [38.62, 71.7, 79.3],
        'land': [30.94, 77.24],
        'blaster_repeater': [start+i*gap for start,count,gap in [
            (18.34, 10, .15), (34.14, 6, .13), (40.81, 7, .135), (42.2, 7, .11),
            (44.05, 8, .10), (46.67, 5, .2), (48.1, 6, .10), (55.51, 7, .10),
            (65.91, 10, .12), (68.06, 9, .13), (69.6, 11, .094), (73.97, 6, .12)
        ] for i in range(count)]
    }.items():
        samples = np.frombuffer(subprocess.check_output([ffmpeg, '-v','error','-i', f'public/{name}.ogg',
                                '-ac','1','-ar',str(sampleRate),'-f','f32le','-']), np.float32)
        for t in times:
            play(t, samples, 0.067 if name == 'blaster_repeater' else 0.079)

def narrate():
    start = 0
    for i, scene in enumerate(json.loads((speech / 'spoken.json').read_text())):
        audio, rate = sf.read(speech / f'line{i}.wav')
        assert rate == sampleRate
        duration = scene['seconds']
        speed = max(1, len(audio)/rate/(duration-0.54))
        if speed > 1:
            cmd = [ffmpeg, '-v', 'error', '-i', str(speech / f'line{i}.wav'), '-af', f'atempo={speed}', '-f','f32le','-']
            audio = np.frombuffer(subprocess.check_output(cmd), np.float32)
        offset = start + min(0.55, (duration-len(audio)/rate)/2)
        print(i, round(offset,2), round(offset+len(audio)/rate,2), flush=True)
        play(offset, audio, min(.79, .141*np.max(np.abs(audio))/np.sqrt(np.mean(audio**2))))
        words = captions.align(' '.join(scene['phrases']), scene['words'], {}, len(audio)/rate)
        index = 0
        for phrase in scene['phrases']:
            begin = offset + words[index]['t0']/speed - .075
            index += len(phrase.split())
            end = offset + words[index-1]['t1']/speed + .21
            if index < len(words):
                end = min(end, offset + words[index]['t0']/speed - .075)
            end = min(end, start+duration)
            assert begin < end
            y = 169 if 8<=begin<10.26 else 881
            addEvent(begin, end, 'Sub', r'{\pos(960,%d)}'%y + phrase, 3)
            subtitles.append(f'{len(subtitles)+1}\n{captions.srt_time(begin)} --> {captions.srt_time(end)}\n{phrase}\n\n')
        assert index == len(words)
        start += duration
    assert start == 88
    (edit / 'captions.srt').write_text(''.join(subtitles), encoding='utf-8')

def build():
    lines = [line.split('|') for line in (edit / 'storyboard.txt').read_text('utf-8-sig').splitlines()]
    segments = ['hook', 'intro', 'demo', 'demo', 'demo', 'demo', 'demo', 'close']
    body = '\n'.join(f"## s{i+1:02d} · {segments[i]} · clip · {duration} s\nNarration: {text.replace(' / ', ' ')}\nOn screen: {caption}\n"
                     for i,(duration, caption, text) in enumerate(lines))
    assert len(script.parse(body)) == 8
    for path in [edit, work]:
        (path / 'script.md').write_text(body, encoding='utf-8')
    graphics(lines)
    preview = '--preview' in sys.argv
    if not preview:
        score()
        narrate()
        mix[-12000:] *= np.linspace(1, 0, 12000)
        sf.write(work / 'mix.wav', mix, sampleRate)
    else:
        for start, end, y in [(0, 8, 881), (8, 10.26, 169), (10.26, 88, 881)]:
            addEvent(start, end, 'Sub', r'{\pos(960,%d)}'%y + 'Window Wars: Overloaded turns that experience', 3)
    (work / 'titles.ass').write_text(header+''.join(events), encoding='utf-8')
    base = [ffmpeg, '-v', 'error', '-y', '-threads', '3', '-i', str(work / 'picture.mp4')]
    overlay = 'ass=unveo-out/.work/titles.ass'
    if preview:
        subprocess.run(base + ['-vf', overlay+',fps=1/2,scale=480:270', '-q:v', '2', str(work / 'preview%02d.jpg')], check=True)
        return
    subprocess.run(base + ['-i',str(work / 'mix.wav'), '-vf', overlay, '-c:v','libx264','-preset','veryfast',
                   '-crf','17','-pix_fmt','yuv420p','-threads','5','-c:a','aac','-b:a','160k','-ar','48000',
                   '-movflags','+faststart','-metadata','title=Window Wars: Overloaded — Operation Ship | LARPATHON',
                   str(output)], check=True)

if __name__ == '__main__':
    build()

