"""Tests for the camera side. They need the packages from start.py, but no camera."""
import json
import os
import struct
import sys
import tempfile
import time
import unittest
from unittest import mock

try:
    import cv2
    import numpy as np
    import camera
    import camera_play
except ImportError as missing:
    raise unittest.SkipTest("run start.py first: %s" % missing)


class FakeSystem:
    """A folder that looks like /sys/class/video4linux."""
    def __init__(self, root):
        self.root = root

    def add(self, number, index, place):
        device = os.path.join(self.root, "devices", place)
        os.makedirs(device, exist_ok=True)
        entry = os.path.join(self.root, "video%d" % number)
        os.mkdir(entry)
        os.symlink(device, entry + "/device")
        if index is not None:
            with open(entry + "/index", "w") as f:
                f.write("%d\n" % index)


@unittest.skipUnless(sys.platform.startswith("linux"), "only for Linux")
class FindCameraTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.system = FakeSystem(folder.name)

    def test_takes_the_first_usb_picture(self):
        self.system.add(10, 0, "usb1/a")
        self.system.add(0, 0, "platform/decoder")
        self.system.add(2, 1, "usb1/b")
        self.system.add(1, 0, "usb1/b")
        self.assertEqual(camera.find_camera(self.system.root), "/dev/video1")

    def test_a_camera_that_vanishes_is_skipped(self):
        self.system.add(0, None, "usb1/a")
        with self.assertRaises(camera.CameraError):
            camera.find_camera(self.system.root)


class WideTest(unittest.TestCase):
    def test_cuts_instead_of_stretching(self):
        for size in ((480, 640), (720, 1280), (1080, 2560), (1280, 720)):
            picture = np.zeros((*size, 3), np.uint8)
            cv2.circle(picture, (size[1] // 2, size[0] // 2), 100, (255, 255, 255), -1)
            out = camera.wide(picture, 960, 540)
            self.assertEqual(out.shape, (540, 960, 3))
            ys, xs = np.nonzero(out[..., 0] > 128)
            self.assertAlmostEqual(np.ptp(xs) / np.ptp(ys), 1, delta=0.05)


class FakeCapture:
    def __init__(self, good):
        self.good = good

    def read(self):
        if self.good <= 0:
            return False, None
        self.good -= 1
        time.sleep(0.01)
        return True, np.zeros((720, 1280, 3), np.uint8)

    def set(self, *args):
        pass

    def release(self):
        pass


class ReconnectTest(unittest.TestCase):
    def test_survives_every_way_a_camera_can_disappear(self):
        comes = [FakeCapture(3), camera.CameraError("gone"), OSError("vanished"), FakeCapture(10000)]
        with mock.patch.object(camera_play, "open_camera", side_effect=comes), mock.patch("builtins.print"):
            c = camera_play.Camera()
            end = time.monotonic() + 8
            while len(comes) and time.monotonic() < end and c._camera is not comes[-1]:
                c.next()
            self.assertIs(c._camera, comes[-1])
            self.assertIsNotNone(c.next())
            c.close()


class PageTest(unittest.TestCase):
    def test_each_picture_says_mode_and_paper(self):
        page = camera_play.Page(0)
        self.addCleanup(page.close)
        page.paper = True
        page.show(np.zeros((540, 960, 3), np.uint8), {"mode": "body", "body": None})
        frame = page.wait(0)
        size = struct.unpack(">I", frame[:4])[0]
        text = json.loads(frame[4:4 + size])
        self.assertEqual((text["mode"], text["paper"], text["n"]), ("body", True, 1))
        self.assertEqual(frame[4 + size:4 + size + 2], b"\xff\xd8")
        self.assertIsNone(page.wait(1, 0.1))

    def test_every_script_the_page_uses_is_there(self):
        for name in ("main", "pencil", "signs", "doodles", "modes", "game", "save", "tracking", "demo", "testhand"):
            self.assertIn("/%s.js" % name, camera_play.FILES)


class ModelsTest(unittest.TestCase):
    def test_a_missing_model_is_a_plain_message(self):
        with mock.patch.object(camera_play.mp_models, "HERE", "/nowhere"):
            with self.assertRaisesRegex(camera_play.ModelError, "start.py"):
                camera_play.mp_models.check("hands")


if __name__ == "__main__":
    unittest.main()
