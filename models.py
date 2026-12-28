"""Loads MediaPipe and its models."""
import os
import sys
import types

# MediaPipe loads a sound library that crashes on a computer without a sound system. We only use pictures.
sys.modules.setdefault("sounddevice", types.ModuleType("sounddevice"))

# Hide MediaPipe's own INFO lines, but keep Python's error messages.
sys.stderr = os.fdopen(os.dup(2), "w", buffering=1)
os.dup2(os.open(os.devnull, os.O_WRONLY), 2)

import mediapipe as mp   # noqa: E402
from mediapipe.tasks.python import BaseOptions, vision   # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = {
    "hands": ("gesture_recognizer.task", vision.GestureRecognizer, vision.GestureRecognizerOptions, {"num_hands": 2}),
    "objects": ("efficientdet_lite0.tflite", vision.ObjectDetector, vision.ObjectDetectorOptions,
                {"score_threshold": 0.4, "max_results": 6}),
    "body": ("pose_landmarker_lite.task", vision.PoseLandmarker, vision.PoseLandmarkerOptions,
             {"min_pose_detection_confidence": 0.75, "min_pose_presence_confidence": 0.75}),
    "face": ("face_landmarker.task", vision.FaceLandmarker, vision.FaceLandmarkerOptions,
             {"output_face_blendshapes": True}),
}


class ModelError(Exception):
    pass


def check(*names):
    """Says which model files are missing, before anything starts."""
    missing = [MODELS[n][0] for n in names if not os.path.isfile(os.path.join(HERE, MODELS[n][0]))]
    if missing:
        raise ModelError("Missing: %s. Run start.py, which downloads the models." % ", ".join(missing))


def load(name):
    check(name)
    file, maker, options, extra = MODELS[name]
    with open(os.path.join(HERE, file), "rb") as f:   # read here: MediaPipe itself trips over some Windows folder names
        model = f.read()
    return maker.create_from_options(options(
        base_options=BaseOptions(model_asset_buffer=model), running_mode=vision.RunningMode.VIDEO, **extra))


def as_image(rgb):
    return mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
