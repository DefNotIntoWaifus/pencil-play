"""Starts Pencil play on any computer. The first time, it also installs what is missing.

  python3 start.py        (on Windows:  py start.py)

Everything goes in this folder: the Python packages in .venv, and four MediaPipe models (25 MB).
Whatever you add after start.py is passed on to camera_play.py, for example: --camera 1
"""
import hashlib
import os
import ssl
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PYTHON = os.path.join(HERE, ".venv", *(("Scripts", "python.exe") if os.name == "nt" else ("bin", "python")))
DONE = os.path.join(HERE, ".venv", "installed.txt")   # a copy of requirements.txt, once it is all installed
SERVER = "https://storage.googleapis.com/mediapipe-models/"
MODELS = {
    "gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task": "97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482",
    "object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite": "4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993",
    "pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task": "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
    "face_landmarker/face_landmarker/float16/1/face_landmarker.task": "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
}


def read(path):
    try:
        with open(path, "rb") as f:
            return f.read()
    except OSError:
        return b""


def install_packages():
    wanted = read(os.path.join(HERE, "requirements.txt"))
    if os.path.isfile(PYTHON) and read(DONE) == wanted:
        return
    print("Installing the Python packages. This takes a few minutes, only this once.", flush=True)
    if not os.path.isfile(PYTHON) and subprocess.call([sys.executable, "-m", "venv", os.path.join(HERE, ".venv")]):
        sys.exit("Python could not make the .venv folder. On Ubuntu or Debian:  sudo apt install python3-venv")
    if subprocess.call([PYTHON, "-m", "pip", "install", "--disable-pip-version-check", "-r", os.path.join(HERE, "requirements.txt")]):
        sys.exit("The packages could not be installed. Is there internet? "
                 "Macs with an Intel chip and 32-bit systems do not work: MediaPipe is not made for them.")
    with open(DONE, "wb") as f:
        f.write(wanted)


def download_models():
    """Runs inside .venv, which brings its own list of trusted sites: Python on a Mac may not have one."""
    import certifi
    trusted = ssl.create_default_context(cafile=certifi.where())
    for path, checksum in MODELS.items():
        name = path.rsplit("/", 1)[1]
        file = os.path.join(HERE, name)
        if hashlib.sha256(read(file)).hexdigest() == checksum:
            continue
        print("Downloading " + name, flush=True)
        try:
            with urllib.request.urlopen(SERVER + path, timeout=60, context=trusted) as answer:
                data = answer.read()
        except OSError as problem:
            sys.exit("Could not download %s: %s" % (name, problem))
        if hashlib.sha256(data).hexdigest() != checksum:
            sys.exit("%s is not the file we expected, so it was thrown away." % name)
        with open(file + ".part", "wb") as f:
            f.write(data)
        os.replace(file + ".part", file)


def main():
    options = sys.argv[1:]
    if options == ["--models"]:
        return download_models()
    if sys.version_info < (3, 10):
        sys.exit("This needs Python 3.10 or newer, and this is %d.%d. Get it at https://www.python.org/downloads/" % sys.version_info[:2])
    install_packages()
    if subprocess.call([PYTHON, os.path.abspath(__file__), "--models"]):
        return 1
    if options == ["--install-only"]:
        return print("Ready.")
    program = subprocess.Popen([PYTHON, os.path.join(HERE, "camera_play.py")] + options)
    while True:
        try:
            return program.wait()
        except KeyboardInterrupt:
            pass   # Ctrl-C also reaches the program, which stops by itself


if __name__ == "__main__":
    sys.exit(main())
