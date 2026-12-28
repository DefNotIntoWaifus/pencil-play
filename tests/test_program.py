"""Runs the whole program with a made-up video instead of a camera, and tries every mode."""
import json
import os
import socket
import struct
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    import cv2
    import numpy as np
except ImportError as missing:
    raise unittest.SkipTest("run start.py first: %s" % missing)


@unittest.skipUnless(os.path.isfile(os.path.join(HERE, "face_landmarker.task")), "run start.py first: no models")
class ProgramTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        video = os.path.join(folder.name, "video.avi")
        out = cv2.VideoWriter(video, cv2.VideoWriter_fourcc(*"MJPG"), 30, (640, 480))
        for i in range(30):
            picture = np.full((480, 640, 3), 180, np.uint8)
            cv2.circle(picture, (100 + i * 10, 240), 60, (40, 90, 200), -1)
            out.write(picture)
        out.release()
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.page = "http://127.0.0.1:%d" % s.getsockname()[1]
        self.program = subprocess.Popen(
            [sys.executable, os.path.join(HERE, "camera_play.py"), "--no-browser", "--camera", video, "--port", self.page.rsplit(":", 1)[1]],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        self.addCleanup(self.program.stdout.close)
        self.addCleanup(self.program.wait)
        self.addCleanup(self.program.kill)

    def ask(self, path, method="GET"):
        with urllib.request.urlopen(urllib.request.Request(self.page + path, method=method), timeout=30) as answer:
            return answer.read()

    def test_every_mode(self):
        end = time.monotonic() + 60
        while True:
            try:
                self.assertIn(b"main.js", self.ask("/"))
                break
            except OSError:
                if self.program.poll() is not None or time.monotonic() > end:
                    self.program.kill()
                    self.fail("it did not start: " + self.program.stdout.read())
                time.sleep(0.2)
        n = 0
        for mode, part in dict(signs="hands", draw="hands", objects="objects", body="body", face="face", game="hands").items():
            self.ask("/mode/" + mode, "POST")
            end, seen, began = time.monotonic() + 30, 0, None
            while seen < 10:
                self.assertLess(time.monotonic(), end, mode + " sends no pictures")
                self.assertIsNone(self.program.poll(), mode + " stopped the program")
                frame = self.ask("/frame?after=%d" % n)
                if not frame:
                    continue
                size = struct.unpack(">I", frame[:4])[0]
                found = json.loads(frame[4:4 + size])
                n = found["n"]
                if found["mode"] == mode:
                    self.assertIn(part, found)
                    self.assertEqual(frame[4 + size:6 + size], b"\xff\xd8")
                    began = began or time.monotonic()
                    seen += 1
            print("%s: %.0f pictures per second" % (mode, 9 / (time.monotonic() - began)))


if __name__ == "__main__":
    unittest.main()
