"""Finds and opens the camera, on Linux, Windows or a Mac."""
import glob
import os
import sys

import cv2


class CameraError(Exception):
    pass


def find_camera(system="/sys/class/video4linux"):
    """The first USB camera. One camera can have several entries; the one with index 0 carries the picture."""
    if not sys.platform.startswith("linux"):
        return 0
    for path in sorted(glob.glob(system + "/video*"), key=lambda p: int(p.rsplit("video", 1)[1])):
        try:
            with open(path + "/index") as f:
                first = f.read().strip() == "0"
        except OSError:
            continue   # it was unplugged while we were looking
        if first and "/usb" in os.path.realpath(path + "/device"):
            return "/dev/" + os.path.basename(path)
    raise CameraError("No USB camera found. Is it plugged in? You can also name it, for example: --camera 0")


# How to talk to cameras. Windows' own default can take half a minute to open one.
SYSTEM = {"linux": cv2.CAP_V4L2, "win32": cv2.CAP_DSHOW, "darwin": cv2.CAP_AVFOUNDATION}.get(sys.platform, cv2.CAP_ANY)


def open_camera(device=None):
    """device: a number, a path such as /dev/video0, a video file, or None to look for one."""
    device = find_camera() if device is None else device
    if isinstance(device, str) and device.isdecimal():
        device = int(device)
    if is_file(device):
        camera = cv2.VideoCapture(device)
    else:
        camera = cv2.VideoCapture(device, SYSTEM)
        camera.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
        camera.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
        camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
        camera.set(cv2.CAP_PROP_FPS, 30)
        camera.set(cv2.CAP_PROP_BUFFERSIZE, 3)   # with 1, some cameras only manage half their speed
    if not camera.isOpened():
        camera.release()
        raise CameraError("Could not open the camera %s. Is it plugged in, and is no other program using it?%s" % (device, (
            "\nA Mac also has to allow it: System Settings, Privacy & Security, Camera, and switch on your terminal."
            if sys.platform == "darwin" else "")))
    return camera


def is_file(device):
    return isinstance(device, str) and os.path.isfile(device)


def wide(picture, width, height):
    """Makes the picture this size. Cuts off what does not fit, so nothing gets stretched."""
    h, w = picture.shape[:2]
    if w * height > h * width:      # too wide
        keep = h * width // height
        picture = picture[:, (w - keep) // 2:(w - keep) // 2 + keep]
    elif w * height < h * width:    # too tall
        keep = w * height // width
        picture = picture[(h - keep) // 2:(h - keep) // 2 + keep]
    if picture.shape[1] == width and picture.shape[0] == height:
        return picture
    return cv2.resize(picture, (width, height), interpolation=cv2.INTER_AREA)
