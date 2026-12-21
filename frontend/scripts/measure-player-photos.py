"""Phase 7 - portrait measurements for build-player-photos.mjs (offline tool, NOT part of the app).

Reads the verified pictures in <cache>/pixels (list.json: [playerId, sourceIndex, url, file]) and writes
<cache>/providers/quality.json: { url: { w, h, f, x, y, s, n, bg } }, measured on the picture itself, never guessed:
  w, h   picture size             f     face height / side of the square the avatar shows (object-fit: cover)
  x, y   face centre in that square (0..1)       s     face detector score        n  number of faces
  bg     share of plain (transparent or uniform light) background along the top and upper sides

Needs Python with numpy, Pillow and onnxruntime, plus the YuNet face detector (OpenCV zoo, MIT) in
<cache>/models/yunet.onnx. Usage: python scripts/measure-player-photos.py <cache folder>
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import onnxruntime as ort
from PIL import Image

CACHE = sys.argv[1]
SIDE = 640
options = ort.SessionOptions()
options.intra_op_num_threads = 1  # one picture per thread instead
session = ort.InferenceSession(os.path.join(CACHE, 'models', 'yunet.onnx'), options, providers=['CPUExecutionProvider'])
names = [o.name for o in session.get_outputs()]


def faces(rgb):
    """YuNet on the picture scaled into a 640 px square; returns [score, x, y, w, h] in picture pixels."""
    h, w = rgb.shape[:2]
    # small pictures: at most 4x, a 120 px thumbnail holds no detail for more
    k = min(SIDE / max(h, w), 4)
    im = Image.fromarray(rgb).resize((max(1, round(w * k)), max(1, round(h * k))), Image.BILINEAR)
    canvas = np.zeros((SIDE, SIDE, 3), np.float32)
    canvas[:im.height, :im.width] = np.asarray(im, np.float32)
    out = dict(zip(names, session.run(None, {session.get_inputs()[0].name: canvas[:, :, ::-1].transpose(2, 0, 1)[None]})))
    found = []
    for st in (8, 16, 32):
        cols = SIDE // st
        score = np.sqrt(np.clip(out[f'cls_{st}'][0, :, 0], 0, 1) * np.clip(out[f'obj_{st}'][0, :, 0], 0, 1))
        for i in np.where(score > 0.6)[0]:
            b = out[f'bbox_{st}'][0, i]
            bw, bh = np.exp(b[2]) * st, np.exp(b[3]) * st
            found.append([float(score[i]), ((i % cols + b[0]) * st - bw / 2) / k, ((i // cols + b[1]) * st - bh / 2) / k, bw / k, bh / k])
    found.sort(reverse=True)
    keep = []
    for f in found:
        def iou(g):
            ix = max(0, min(f[1] + f[3], g[1] + g[3]) - max(f[1], g[1]))
            iy = max(0, min(f[2] + f[4], g[2] + g[4]) - max(f[2], g[2]))
            return ix * iy / (f[3] * f[4] + g[3] * g[4] - ix * iy)
        if all(iou(g) < 0.3 for g in keep):
            keep.append(f)
    return keep


def measure(path):
    im = Image.open(path)
    im.load()
    rgba = im.convert('RGBA')
    w, h = rgba.size
    a = np.asarray(rgba, np.float32)
    flat = Image.new('RGBA', rgba.size, (238, 240, 238, 255))
    flat.alpha_composite(rgba)
    rgb = np.asarray(flat.convert('RGB'))
    # the square shown by .ft-pavatar-img: object-fit cover, object-position 50% 18%
    side = min(w, h)
    left, top = (w - side) * 0.5, (h - side) * 0.18
    res = {'w': w, 'h': h}
    fs = faces(rgb)
    if fs:
        big = max(fs, key=lambda f: f[3] * f[4])
        res.update(f=round(float(big[4] / side), 3), x=round(float((big[1] + big[3] / 2 - left) / side), 3),
                   y=round(float((big[2] + big[4] / 2 - top) / side), 3), s=round(float(big[0]), 2),
                   n=int(sum(f[4] > 0.5 * big[4] for f in fs)))
    # plain background: transparent, or the same light colour, on the top edge and the upper third of both sides
    t, u = max(1, h // 40), h // 3
    edge = np.concatenate([a[:t].reshape(-1, 4), a[:u, :max(1, w // 40)].reshape(-1, 4), a[:u, -max(1, w // 40):].reshape(-1, 4)])
    clear = edge[:, 3] < 40
    med = np.median(edge[~clear][:, :3], axis=0) if (~clear).any() else np.zeros(3)
    plain = clear | ((np.abs(edge[:, :3] - med).max(axis=1) < 14) & (med.min() > 150))
    res['bg'] = round(float(plain.mean()), 2)
    return res


target = os.path.join(CACHE, 'providers', 'quality.json')
out = json.load(open(target, encoding='utf8')) if os.path.exists(target) else {}  # measured once per picture URL
todo = {}
for _, _, url, name in json.load(open(os.path.join(CACHE, 'pixels', 'list.json'), encoding='utf8')):
    path = os.path.join(CACHE, 'pixels', name + '.img')
    if url not in out and os.path.exists(path):
        todo[url] = path


def safe(path):
    try:
        return measure(path)
    except Exception as e:  # unreadable picture: no measurement, the verified order is kept
        return {'error': type(e).__name__}


with ThreadPoolExecutor(os.cpu_count() or 4) as pool:
    out.update(zip(todo, pool.map(safe, todo.values())))
json.dump(out, open(target + '.tmp', 'w', encoding='utf8'))
os.replace(target + '.tmp', target)
print(len(out), 'measured,', sum('f' in v for v in out.values()), 'with a face,', sum('error' in v for v in out.values()), 'unreadable')
