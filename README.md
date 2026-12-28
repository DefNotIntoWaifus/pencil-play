# Pencil play

Make a sign with your hand and a pencil draws something around it, live, on top of the camera picture. A finger gun gets a gun that fires, a phone rings, a peace sign grows flowers. The drawings are not stored pictures: every one is made up on the spot and redrawn several times a second, so it moves like a hand-drawn cartoon.

![Nine hand signs and what they turn into](docs/signs.jpg)

It runs on your own computer with any webcam: Windows, Mac or Linux. [MediaPipe](https://github.com/google-ai-edge/mediapipe) finds hands, faces, bodies and objects; a web page does the drawing. The pictures stay on your computer.

## Start

You need a webcam and [Python](https://www.python.org/downloads/) 3.10 or newer. Download this project, open a terminal in its folder, and run:

**Mac and Linux**

```bash
python3 start.py
```

**Windows**

```bash
py start.py
```

The first time, it installs what it needs in this folder, which takes a few minutes. Then your browser opens with the camera. If it does not, open <http://127.0.0.1:8765>. Stop with Ctrl-C.

- **Mac:** it asks if the terminal may use the camera. Say yes. It needs a Mac with an Apple chip (M1 or newer), because MediaPipe is not made for Intel Macs.
- **Ubuntu and Debian:** if something is missing, run `sudo apt install python3-venv libgles2 libegl1 libgl1`.

| Option | What it does |
|---|---|
| `--camera 1` | Use another camera. A number, `/dev/video0` or a video file. |
| `--port 9000` | Use another port. |
| `--no-browser` | Do not open the page by itself. |

### Without a camera

The page has a demo with made-up hands, and needs nothing installed but Python:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory play
```

Open <http://127.0.0.1:8000/?demo> and press the buttons.

## What it can do

![Drawing, objects, body, face and the game](docs/modes.jpg)

| Mode | What happens |
|---|---|
| **Signs** | Hand signs become drawings. The list is below. |
| **Draw** | Pinch thumb and first finger to draw in the air, with both hands if you like. A circle becomes a sun, a square a house, a triangle a tree. Hearts, stars, zigzags, waves and spirals also come alive. |
| **Objects** | Cups, laptops, bananas and about 80 other things get eyes, legs and opinions. |
| **Body** | You become a dancing skeleton. Arms up: fireworks. Arms out: wings. Flex: muscles. Hands on hips: a cape. |
| **Face** | A new hat and moustache each time. Open your mouth to breathe fire, smile for sunglasses, and try a wink, a kiss, a frown or closed eyes. |
| **Game** | Copy the sign on the card. 45 seconds, one point each. |

**Paper** turns the camera picture into a pencil drawing too. **Save picture** and **Record video** put what you see in your downloads. **What can I do?** shows the help for each mode.

### All signs

| Sign | Drawing | How |
|---|---|---|
| 👉 | Gun | Thumb up, first finger out. Drop your thumb to fire. Aimed at a face, only a flower comes out. |
| 🤙 | Phone | Thumb and little finger out. Hold it to your ear to answer. |
| 🤘 | Rock | First and little finger up. Shake it. |
| 🤟 | Web | Thumb, first and little finger out. |
| ✌️ | Flowers | Two fingers apart. |
| 🤞 | Four-leaf clover | Cross your first two fingers. |
| 👌 | Bubbles | Make a ring. Pop them with a finger. |
| 🤏 | Balloon | Pinch, other fingers closed. Let go and it flies away. |
| 👍 | Applause | Thumb up. |
| 👎 | Rain | Thumb down. |
| 👍 sideways | A car drives by | Thumb to the side. |
| ✊ | Sword | Close your fist. Two swords can clash. |
| ✋ | Magic circle | Open hand. |
| 3 or 4 fingers | Candles | Blow them out. |
| ☝️ sideways | Magic wand | Point sideways and wave. |
| ☝️ | Spinning ball | One finger up. |
| Little finger up | Cup of tea | Only the little finger. |
| 🖖 | UFO | Split your fingers into a V. |
| 🖕 | Censored | You know this one. |
| 🤫 | Shhh | Finger on your lips. |
| 🫶 | Beating heart | Both hands in a heart. |
| Two open hands | Energy ball | Pull them apart to grow it, close them to let it blow. |
| Frame with both hands | Pencil photo | Hold it until it clicks. |
| 👌👌 on your eyes | Binoculars | A ring in front of each eye. |

## Problems

- **"Could not open the camera":** close other programs that use it, or try `--camera 1`. On a Mac, check System Settings, Privacy & Security, Camera.
- **"Port 8765 is in use":** the program is already running in another window.
- **A sign is not seen:** keep your whole hand in the picture, with light on it. Press **d** on the page to see which sign it reads.
- **Recording does not work:** try Chrome, Edge or Firefox.

## How it fits together

| File | What it does |
|---|---|
| `start.py` | Installs what is missing and starts the program. |
| `camera_play.py` | Reads the camera, finds things in it, and serves the page. |
| `camera.py`, `models.py`, `web.py` | Opening the camera, loading the models, the small web server. |
| `play/main.js` | Gets pictures and points and draws on top. |
| `play/pencil.js` | The pencil: wobbly lines, shading, lettering. |
| `play/signs.js` | Which sign is this hand making? |
| `play/doodles.js` | What each sign looks like. Add your own here. |
| `play/modes.js`, `play/game.js` | Draw, Objects, Body, Face and the game. |
| `play/save.js`, `play/tracking.js` | Saving pictures and videos; telling two hands apart. |
| `play/demo.js`, `play/testhand.js` | Made-up hands for the demo and the tests. |

To add your own sign, teach `play/signs.js` to read it and give it a drawing in `play/doodles.js`. Then run the tests, one for each half (on Windows, `.venv\Scripts\python`):

```bash
.venv/bin/python -m unittest
```

```bash
cd play && node --test
```

## License

[MIT](LICENSE). MediaPipe and its models are made by Google and have their own license (Apache 2.0). The models are downloaded by `start.py`; they are not part of this repository.
