"""Play with the camera: hand signs, drawing in the air, objects, body, face and a game.

This program finds the hands, objects, body or face in each picture. The page in play/ draws on top of it.
start.py runs this. It then waits at http://127.0.0.1:8765
Stop with Ctrl-C.
"""
import argparse
import glob
import json
import os
import struct
import sys
import threading
import time
import urllib.parse
import webbrowser

import cv2
import numpy as np

import models as mp_models
import web
from camera import CameraError, is_file, open_camera, wide
from models import HERE, ModelError

PORT = 8765
MODES = ("signs", "draw", "objects", "body", "face", "game")
WIDTH, HEIGHT = 960, 540   # of the picture on the page
FILES = {"/": ("index.html", "text/html"), **{
    "/" + os.path.basename(f): (os.path.basename(f), "text/javascript") for f in glob.glob(os.path.join(HERE, "play", "*.js"))}}

# The few face points the page needs, out of 478. Left and right are as seen on the picture.
FACE_POINTS = {"earL": 234, "earR": 454, "top": 10, "chin": 152, "nose": 1, "lip": 0, "mouth": 13}
EYES = {"eyeL": (33, 133), "eyeR": (362, 263)}


def rounded(points, *names):
    return [[round(getattr(p, n), 4) for n in names] for p in points]


def face_data(result):
    if not result.face_landmarks:
        return None
    marks = result.face_landmarks[0]
    s = {b.category_name: b.score for b in result.face_blendshapes[0]}
    points = {name: [marks[i].x, marks[i].y] for name, i in FACE_POINTS.items()}
    for name, (a, b) in EYES.items():
        points[name] = [(marks[a].x + marks[b].x) / 2, (marks[a].y + marks[b].y) / 2]
    points["mouth"][1] = (marks[13].y + marks[14].y) / 2
    return {
        "p": {k: [round(v, 4) for v in p] for k, p in points.items()},
        "s": {k: round(v, 2) for k, v in {
            "smile": (s["mouthSmileLeft"] + s["mouthSmileRight"]) / 2, "open": s["jawOpen"],
            # The model names the person's own left eye "Left"; on a mirrored picture that is the left one.
            "shutL": s["eyeBlinkRight"], "shutR": s["eyeBlinkLeft"],
            "up": s["browInnerUp"], "frown": (s["browDownLeft"] + s["browDownRight"]) / 2, "pucker": s["mouthPucker"],
        }.items()}}


class Models:
    """Loads each model the first time it is needed."""

    def __init__(self):
        self._loaded = {}
        self._last_ms = 0
        self._turn = 0

    def find(self, mode, picture):
        """picture: BGR. Returns what the page needs for this mode."""
        small = cv2.resize(picture, (640, 360), interpolation=cv2.INTER_AREA)
        image = mp_models.as_image(cv2.cvtColor(small, cv2.COLOR_BGR2RGB))
        self._last_ms = max(self._last_ms + 1, int(time.monotonic() * 1000))
        out = {}
        if mode in ("signs", "draw", "game"):
            r = self._model("hands").recognize_for_video(image, self._last_ms)
            out["hands"] = [{"p": rounded(p, "x", "y"), "w": rounded(w, "x", "y", "z")}
                            for p, w in zip(r.hand_landmarks, r.hand_world_landmarks)]
        if mode == "face" or (mode == "signs" and self._every_other()):
            out["face"] = face_data(self._model("face").detect_for_video(image, self._last_ms))
        if mode == "body":
            r = self._model("body").detect_for_video(image, self._last_ms)
            out["body"] = rounded(r.pose_landmarks[0], "x", "y", "visibility") if r.pose_landmarks else None
        if mode == "objects":
            out["objects"] = [{"name": d.categories[0].category_name, "box": [
                d.bounding_box.origin_x / 640, d.bounding_box.origin_y / 360,
                d.bounding_box.width / 640, d.bounding_box.height / 360]}
                for d in self._model("objects").detect_for_video(image, self._last_ms).detections]
        return out

    def _every_other(self):
        self._turn ^= 1
        return self._turn

    def _model(self, name):
        if name not in self._loaded:
            self._loaded[name] = mp_models.load(name)
        return self._loaded[name]


# Tables for as_pencil: how dark a line gets, how dark a shadow gets, and pencil grey on paper colour.
_step = np.arange(256) / 255
LINES = (np.clip((_step - 0.35) / 0.6, 0, 1) ** 1.6 * 255).astype(np.uint8)
SHADOWS = ((0.72 + 0.28 * np.minimum(np.arange(256) / 110, 1)) * 255).astype(np.uint8)
PAPER = np.stack([44 + (231 - 44) * _step, 38 + (242 - 38) * _step, 38 + (247 - 38) * _step], 1).astype(np.uint8)


def as_pencil(picture):
    """The whole picture as a pencil drawing on paper."""
    gray = cv2.cvtColor(picture, cv2.COLOR_BGR2GRAY)
    soft = cv2.blur(cv2.blur(gray, (7, 7)), (7, 7))
    lines = cv2.LUT(cv2.divide(gray, soft, scale=255), LINES)
    tone = cv2.multiply(lines, cv2.LUT(soft, SHADOWS), scale=1 / 255)
    return cv2.LUT(cv2.merge([tone] * 3), PAPER.reshape(256, 1, 3))


class Camera:
    """Reads the camera all the time, so the newest picture is always ready."""

    def __init__(self, device=None):
        self._device = device
        self._camera = open_camera(device)   # CameraError if there is no camera at the start
        self._new = threading.Condition()
        self._picture = None
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._read, daemon=True)
        self._thread.start()

    def _read(self):
        failures = 0
        while not self._stop.is_set():
            ok, picture = self._camera.read() if self._camera else (False, None)
            if ok:
                if failures >= 5:
                    print("The camera is back.", flush=True)
                failures = 0
                with self._new:
                    self._picture = picture
                    self._new.notify_all()
                if is_file(self._device):
                    self._stop.wait(1 / 30)   # a video file has no speed of its own
                continue
            failures += 1
            if is_file(self._device):   # the end of the video: play it again
                failures = 0
                self._camera.release()
                self._stop.wait(0.1)
                self._reopen()
                continue
            if failures == 5:
                print("The camera stopped sending pictures. Trying again until it is back.", flush=True)
            if failures >= 5:   # a camera can drop off USB and return under another name
                if self._camera:
                    self._camera.release()
                self._stop.wait(1)
                self._reopen()

    def _reopen(self):
        try:
            self._camera = open_camera(self._device)
        except (CameraError, OSError, cv2.error):
            self._camera = None

    def next(self):
        with self._new:
            if self._picture is None:
                self._new.wait(1)
            picture, self._picture = self._picture, None
            return picture

    def close(self):
        self._stop.set()
        self._thread.join(12)
        if self._camera and not self._thread.is_alive():
            self._camera.release()


class Page:
    def __init__(self, port=PORT):
        self.mode, self.paper = MODES[0], False
        self._new = threading.Condition()
        self._n, self._frame = 0, None
        page = self

        class Handler(web.Handler):
            def _state(self):
                self.reply(json.dumps({"mode": page.mode, "paper": page.paper}).encode())

            def do_POST(self):
                self.close_connection = True   # whatever else was sent along is not read
                what, _, value = self.path.strip("/").partition("/")
                if what == "mode" and value in MODES:
                    page.mode = value
                elif what == "paper" and value in ("on", "off"):
                    page.paper = value == "on"
                else:
                    return self.reply(b"unknown", "text/plain", 404)
                self._state()

            def do_GET(self):
                url = urllib.parse.urlsplit(self.path)
                if url.path == "/frame":
                    after = urllib.parse.parse_qs(url.query).get("after", ["0"])[0]
                    frame = page.wait(int(after) if after.isdecimal() else 0)
                    return self.reply(frame or b"", "application/octet-stream", 200 if frame else 204)
                if url.path == "/state":
                    return self._state()
                if url.path not in FILES:
                    return self.reply(b"not found", "text/plain", 404)
                name, kind = FILES[url.path]
                with open(os.path.join(HERE, "play", name), "rb") as f:
                    self.reply(f.read(), kind + "; charset=utf-8")

        self._server = web.serve(Handler, port)
        self.port = self._server.server_address[1]

    def close(self):
        self._server.shutdown()
        self._server.server_close()

    def wait(self, after, seconds=5):
        with self._new:
            if not self._new.wait_for(lambda: self._frame and self._n != after, seconds):
                return None
            return self._frame

    def show(self, picture, found):
        """One message: length of the text, the text (JSON), then the picture (JPEG)."""
        ok, jpeg = cv2.imencode(".jpg", picture, [cv2.IMWRITE_JPEG_QUALITY, 78])
        if not ok:
            return
        with self._new:
            self._n += 1
            text = json.dumps({"n": self._n, "paper": self.paper, **found}, separators=(",", ":")).encode()
            self._frame = struct.pack(">I", len(text)) + text + jpeg.tobytes()
            self._new.notify_all()


def has_screen():
    """False on a Linux computer without a desktop: there is no browser to open."""
    return sys.platform in ("win32", "darwin") or bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"))


def main():
    parser = argparse.ArgumentParser(description="Play with the camera: signs, drawing, objects, body, face and a game.")
    parser.add_argument("--camera", help="a number, /dev/video0, or a video file; the default is the first camera")
    parser.add_argument("--port", type=int, default=PORT, help="default %d" % PORT)
    parser.add_argument("--no-browser", action="store_true", help="do not open the page by itself")
    args = parser.parse_args()

    page = camera = None
    try:
        mp_models.check(*mp_models.MODELS)
        page = Page(args.port)
        camera = Camera(args.camera)
        print("Open http://127.0.0.1:%d   Ctrl-C to stop." % args.port, flush=True)
        if has_screen() and not args.no_browser:
            webbrowser.open("http://127.0.0.1:%d" % args.port)
        run(camera, Models(), page)
    except (CameraError, ModelError, web.PortError) as problem:
        sys.exit(str(problem))
    except KeyboardInterrupt:
        print()
    finally:
        if camera:
            camera.close()
        if page:
            page.close()
    print("Stopped.")


def run(camera, models, page):
    shown, count, began = None, 0, time.monotonic()
    while True:
        picture = camera.next()
        if picture is None:
            continue
        mode = page.mode
        if mode != shown:
            if shown:
                print("%s: %.0f pictures per second" % (shown, count / (time.monotonic() - began)), flush=True)
            shown, count, began = mode, 0, time.monotonic()
        picture = wide(picture, WIDTH, HEIGHT)
        if mode != "objects":
            picture = cv2.flip(picture, 1)   # like a mirror; not for objects, so writing stays readable
        found = models.find(mode, picture)
        page.show(as_pencil(picture) if page.paper else picture, {"mode": mode, **found})
        count += 1


if __name__ == "__main__":
    main()
