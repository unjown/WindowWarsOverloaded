from pathlib import Path
import subprocess
from io import BytesIO
from PIL import Image, ImageFilter
from imageio_ffmpeg import get_ffmpeg_exe

work = Path('unveo-out/.work')
takes = work / 'takes'
# Take name, duration in frames, optional first and exclusive last source frames.
timeline = [
    [('boot', 178, 1, 47), ('boot', 62, 47, 48)],
    [('dialogue', 68), (90, 80), (2, 32), (3, 25), (4, 39), (5, 26, 0, 19)],
    [(5, 40, 19, 44), (7, 57, 0, 41), (8, 45), ('detail10', 47), (14, 41), (15, 42), (92, 148, 0, 127)],
    [('mission51', 42), (29, 52), (30, 54, 0, 46), (37, 54), (38, 46), (39, 45, 0, 28), (40, 40), (42, 57, 17, 74)],
    [(49, 45, 0, 45), (52, 32), (53, 45), (54, 57, 0, 55), ('detail93', 65, 12, 77), ('detail56', 64, 0, 30), ('detail57', 33, 0, 22), (61, 49, 10, 59)],
    [('choice', 100), (91, 110, 8, 92), (91, 55, 92, 107), (71, 65)],
    [(77, 41), (79, 72), (81, 28), (82, 36), (84, 38), (85, 62, 0, 53), (86, 113)],
    [('result6', 103), ('close', 107)]
]

def closingFrame():
    still = Image.open(takes / '4/0022.jpg').crop((225, 110, 1697, 938))
    still = still.resize((1920, 1080)).filter(ImageFilter.GaussianBlur(5))
    still = Image.blend(still, Image.new('RGB', still.size, '#041523'), 0.74)
    buffer = BytesIO()
    still.save(buffer, 'JPEG', quality=97)
    return buffer.getvalue()

def frames():
    for scene in timeline:
        for take, length, *trim in scene:
            if take == 'close':
                yield from [closingFrame()] * length
                continue
            folder = takes / str(take)
            files = sorted(folder.glob('*.jpg')) if folder.is_dir() else [folder.with_suffix('.jpg')]
            if trim:
                assert len(files) >= trim[1], take
                files = files[trim[0]:trim[1]]
            for frame in range(length):
                yield files[round((len(files)-1)*frame/(length-1))].read_bytes()

if __name__ == '__main__':
    assert [sum(clip[1] for clip in scene) for scene in timeline] == [240, 270, 420, 390, 390, 330, 390, 210]
    command = [get_ffmpeg_exe(), '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30',
               '-c:v', 'mjpeg', '-threads', '2', '-i', '-', '-pix_fmt', 'yuv420p', '-threads', '3',
               '-c:v', 'libx264', '-crf', '12', '-preset', 'ultrafast', str(work / 'picture.mp4')]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for data in frames():
            encoder.stdin.write(data)
        encoder.stdin.close()
        assert encoder.wait() == 0

