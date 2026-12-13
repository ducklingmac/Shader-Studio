<div align="center">

<img src="docs/images/banner.svg" alt="Shader Studio for YouTube" width="100%">

<br>

[![Version](https://img.shields.io/github/v/release/ducklingmac/Shader-Studio?style=for-the-badge&color=7c5cff&label=version)](https://github.com/ducklingmac/Shader-Studio/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-19c8ff?style=for-the-badge)](LICENSE)
[![Browser extension](https://img.shields.io/badge/browser%20extension-Chrome%20%C2%B7%20Brave%20%C2%B7%20Edge-4f7cff?style=for-the-badge)](#-install)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-ff5fa2?style=for-the-badge)](extension/manifest.json)
[![Privacy](https://img.shields.io/badge/network%20requests-0-6fdc8c?style=for-the-badge)](#-privacy--security)

**Shader Studio is a browser extension that turns any YouTube video into a kaleidoscope, a concert LED wall or a rippling pool of water.**<br>
Pick an effect, add a soft ambient glow, or write your own shader in a few lines of GLSL.

[What is it?](#-what-is-shader-studio) · [Install](#-install) · [Features](#-features) · [Write your own effect](#-write-your-own-effect) · [Privacy](#-privacy--security) · [Troubleshooting](#-troubleshooting) · [Changelog](CHANGELOG.md)

</div>

---

## 🧩 What is Shader Studio?

Shader Studio is a **browser extension**: a small add-on that you install in your web browser, like an ad blocker or a dark-mode add-on. It is **not** a website, a phone app or a separate program.

Once it is installed:

- A **Shader Studio icon** appears in your browser's toolbar. Clicking it opens a small control panel (the *popup*).
- When you watch a video on **youtube.com**, the extension draws the chosen effect over the video, and an ambient glow behind it if you want one.
- On every other website it does nothing at all.

It needs a **desktop browser**. Phones and tablets are not supported.

| Browser | Status |
| --- | --- |
| **Brave** | ✅ Supported (this is where it is developed and tested, on Linux) |
| **Google Chrome**, **Microsoft Edge** | ✅ Supported (same engine as Brave; install steps below) |
| **Opera, Vivaldi** and other Chromium browsers | 🟡 Should work, not tested |
| **Firefox** and other Firefox-based browsers | ⏳ Not yet. Support is planned. |
| **Safari**, phone and tablet browsers | ❌ Not supported |

## ✨ Features

| | |
| --- | --- |
| 🎛️ **Four modes** | **Off**, **Ambient only**, **Effect only**, or **Effect + Ambient**. Switch from the popup or press `Alt`+`E` on YouTube. |
| 🎨 **6 built-in effects** | Kaleidoscope, Concert LED Wall, Water Ripple and three music visualizers: Beamer Kaleido, Spectrum Tunnel and Rotating Geometry. Edit any of them and reset it later. |
| 🧪 **Your own effects** | Every effect is one small function, `vec3 customEffect(vec2 uv)`. Write it in the popup and see it **live** on the video. |
| 🎵 **Music reactive** | Effects can react to bass, mids, treble and beats through ready-made variables such as `uBass` and `uBeat`. |
| 🌈 **Ambient light** | A soft glow behind the player that follows the picture. Three sliders: *Intensity*, *Size*, *Saturation*. |
| ⚡ **Light on your computer** | Three performance presets, and it does no work while the tab is hidden or the video is off screen. |
| 🔒 **Private by design** | Runs only on `youtube.com`, asks for one permission (`storage`) and makes **no network requests**. |

<div align="center">
<img src="docs/images/effects.png" alt="The built-in effects shown on a test image" width="860">
<br><sub>The original picture and the six built-in effects (rendered here on a test image with music playing).</sub>
</div>

## 📸 The popup

<div align="center">
<img src="docs/images/popup.png" alt="The Shader Studio popup" width="330">
</div>

Choose a mode, pick an effect chip, open **Edit code** to change it, and adjust the glow and the performance preset. Everything applies instantly to the open YouTube tab.

---

## 🚀 Install

> [!NOTE]
> Shader Studio is a browser extension for **desktop Brave, Google Chrome and Microsoft Edge** (and other Chromium browsers). It is not on the Chrome Web Store yet, so you install it as an *unpacked extension*. This takes about a minute. Firefox is not supported yet.

1. **Download** the latest `shader-studio-vX.Y.Z.zip` from the [Releases page](https://github.com/ducklingmac/Shader-Studio/releases) and unzip it.
   Or clone the repository: `git clone https://github.com/ducklingmac/Shader-Studio.git`
2. Open your browser's extensions page:
   - Brave: `brave://extensions`
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder that contains `manifest.json` (the `extension` folder if you cloned the repository).
5. Open any YouTube video and click the **Shader Studio** icon in the toolbar. Pin it with the puzzle-piece menu if you want it always visible.

<details>
<summary><b>Uninstalling</b></summary>

Open the extensions page, find **Shader Studio for YouTube**, and click **Remove**. Your saved effects and settings are deleted with it. To keep an effect, copy its code from the editor first.

</details>

<details>
<summary><b>Updating to a new version</b></summary>

Download the new release (or `git pull`), then open the extensions page and click the **reload** (circular arrow) button on the Shader Studio card. Your saved effects and settings are kept.

</details>

<details>
<summary><b>Using an older userscript or another ambient-light extension?</b></summary>

Turn them off while Shader Studio is on. Two scripts drawing on the same video fight each other, and two ambient glows stack on top of each other.

</details>

---

## 🎬 How to use it

1. Open a YouTube video.
2. Click the extension icon and choose a **mode**.
3. Click an **effect chip** to switch effects. The video changes immediately.
4. Tune the **Ambient light** sliders and the **Performance** preset.

### Modes

| Mode | What you get | Keyboard |
| --- | --- | --- |
| **Off** | Plain YouTube, nothing running | `Alt`+`E` cycles through the modes in this order: |
| **Ambient** | Only the soft glow behind the video | **Effect + Ambient** → **Effect only** → **Ambient only** → **Off** |
| **Effect** | Only the video effect | |
| **Both** | The effect, with the glow following it | |

A small label in the corner of the player shows the new mode when you press `Alt`+`E`.

### Performance

| Preset | Effect resolution | Effect frame rate | Glow updates | Best for |
| --- | --- | --- | --- | --- |
| **Light** | 50 % | 30 fps | 8 / second | Laptops on battery, older GPUs |
| **Balanced** *(default)* | 75 % | 60 fps | 12 / second | Most computers |
| **High** | 100 % | 60 fps | 20 / second | Strong GPUs, big screens |

It also saves work on its own: nothing is drawn while the tab is in the background or the video is scrolled out of view, a paused video refreshes slowly, and **Ambient only** never starts WebGL or the audio analyser.

---

## 🧪 Write your own effect

An effect is a single function. It receives a position `uv` on the screen (`0,0` is bottom-left, `1,1` is top-right) and returns a colour.

```glsl
// The simplest effect: show the video as it is.
vec3 customEffect(vec2 uv) {
    return pick(uv);
}
```

Open the popup, click **+ New**, open **Edit code**, paste your function, and the video changes as you type. Only code that compiles is saved, and errors appear under the editor with **your own line numbers**.

### Everything you can use

| Name | Type | Meaning |
| --- | --- | --- |
| `pick(vec2 uv)` | function | The video colour at `uv`. Outside `0..1` it mirrors, so it never goes black. |
| `uTime` | `float` | Seconds since the page loaded. |
| `uResolution` | `vec2` | Size of the picture in pixels. |
| `uBass` | `float` | Low sounds, `0..1`. |
| `uMid` | `float` | Middle sounds and voices, `0..1`. |
| `uTreble` | `float` | High sounds, `0..1`. |
| `uBeat` | `float` | Jumps to `1` on a kick drum, then fades back to `0`. |
| `uSpin` | `float` | A rotation angle that keeps growing and speeds up with the bass. |
| `PI` | constant | `3.14159265359` |

**For music visualizers** (all optional; older effects do not need them):

| Name | Type | Meaning |
| --- | --- | --- |
| `spec(float x)` | function | Loudness of one pitch, `0..1`. `x = 0` is the lowest note, `x = 1` the highest (64 bands, spaced like a piano). |
| `uLevel` | `float` | Overall loudness, `0..1`. It is `0` in silence, so an effect built on it goes black. |
| `uFlash` | `float` | A safe full-screen flash: jumps to `1` on a strong hit and fades in about a quarter of a second. At most 2 per second, then a rest of several seconds. |
| `prev(vec2 uv)` | function | The colour this pixel had in the **previous frame**. |
| `trail(vec2 uv, float keep)` | function | `prev(uv)` faded by `keep` (for example `0.94`). Lets shapes leave trails or sink into a tunnel. |
| `uBurstAge` | `float` | Seconds since the last strong beat that counts as a "burst" (at least 1.5 s apart; `99` before the first one). Lets an effect play a short animation on the beat. |
| `uBurstId` | `float` | A counter that goes up by one at every burst, handy for picking something new each time. |
| `uDt` | `float` | Seconds since the last frame. Multiply speeds by `uDt * 60` so they look the same at 30 and 60 fps. |
| `luma(vec3 c)` | function | Brightness of a colour, `0..1`. |
| `pickCell(vec2 uv, float cells)` | function | The video colour at the middle of a grid cell, `cells` cells across. Useful for ASCII or LED-wall looks. |

**How much of the video shows** is up to your effect: never call `pick()` and the video is fully hidden (and not even read), mix it in with a small weight for a faint ghost, or use it only as a colour source with `pickCell()`.

You can write helper functions above `customEffect`, and use any GLSL ES 1.00 function (`sin`, `mix`, `smoothstep`, `fract`, `length`, ...).

### Examples to try

<details>
<summary><b>Pixelate that gets chunkier on every beat</b></summary>

```glsl
// Pixelate: blocks get bigger on every beat
vec3 customEffect(vec2 uv) {
    float cells = mix(160.0, 40.0, uBeat);
    vec2 g = (floor(uv * cells) + 0.5) / cells;
    return pick(g);
}
```

</details>

<details>
<summary><b>Black and white that blooms into colour with the bass</b></summary>

```glsl
// Black and white that blooms into colour with the bass
vec3 customEffect(vec2 uv) {
    vec3 c = pick(uv);
    float grey = dot(c, vec3(0.299, 0.587, 0.114));
    return mix(vec3(grey), c, clamp(uBass * 2.0, 0.0, 1.0));
}
```

</details>

<details>
<summary><b>Mirror the left half onto the right half</b></summary>

```glsl
// Left half mirrored onto the right half
vec3 customEffect(vec2 uv) {
    uv.x = 0.5 - abs(uv.x - 0.5);
    return pick(uv);
}
```

</details>

### Tips

- **Start from a built-in effect.** Click **Duplicate**, then change numbers and watch what moves.
- **Aspect ratio:** `uv` is stretched to the video's shape. For round shapes, multiply `p.x` by `uResolution.x / uResolution.y`. The Kaleidoscope effect shows how.
- **Keep it light.** Fewer `pick()` calls per pixel means a smoother video. Eight is already plenty.
- **Broke something?** Select a built-in effect and press **Reset** to get the original code back. **Reset** and **Delete** ask you to click a second time to confirm, so nothing is lost by accident.

---

## 🎞️ The built-in effects

| Effect | What it does | Reacts to music |
| --- | --- | --- |
| **Kaleidoscope** | Six mirrored slices of the middle of the video that slowly turn around. | No |
| **Concert LED Wall** | Bass makes it zoom, beats flash and split the colours, and stage light beams sweep out from the centre. | Yes, strongly |
| **Water Ripple** | Circular waves spread from the middle and get stronger with the bass. | Yes |
| **Beamer Kaleido** | Neon beads and petals on black in a 4, 6, 8 or 12-way mirror, seen through a slightly bulging lens. A burst plays on a strong beat of the music (at least 1.5 seconds apart): thin lines at the edge, a star in the middle, a dense pattern with turning colours, then it shrinks into tiny blue stars and goes dark. Overlapping colours burn white. Between bursts small glowing particles drift around at random speeds and directions. Quiet music leaves long black gaps. | Yes, only with sound |
| **Spectrum Tunnel** | Frequency bars on the walls of a tunnel. The bars rush toward you, faster with the bass, and a bass hit sends a ring down the tunnel. | Yes, only with sound |
| **Rotating Geometry** | Two neon wireframe cubes turning inside each other (ray-marched on the GPU). They swell and spin faster with the bass. | Yes, only with sound |

The three music visualizers hide the video completely and go black when the music stops. Click the page once after YouTube loads so the browser lets the extension listen. Rotating Geometry is the heaviest effect; pick the **Light** performance preset if your computer struggles.

> [!WARNING]
> Concert LED Wall can **flash and strobe** on strong beats, and Beamer Kaleido adds a soft white pulse on strong hits (never more than 2 per second). Avoid them if you are sensitive to flashing lights.

---

## 🔒 Privacy & security

Shader Studio only changes how the video looks on your own screen. It has no server, no account and no tracking.

- **Only YouTube.** It runs on `https://www.youtube.com/*` and nowhere else.
- **One permission.** `storage`, used to remember your settings. It does **not** ask for tabs, history, cookies, browsing data or "all sites".
- **Settings stay on your device.** They use `chrome.storage.local`, which is not synced to your browser account.
- **No network.** The code contains no `fetch`, no WebSocket and no analytics. It loads no remote scripts and uses no `eval`.
- **Your sound is not recorded.** The audio is analysed in memory to find the beat, then discarded.
- **Effects are sandboxed by the GPU.** A custom effect is GLSL that runs on the graphics card. It can only compute colours. It cannot read the page, your cookies or the network.
- **Strict content security policy** on the extension's own pages (`script-src 'self'`).
- **Small and readable.** There is no build step and no dependencies. What you see in `extension/` is exactly what runs.

You can verify the claims yourself:

```bash
# should print nothing
grep -rnE "fetch\(|XMLHttpRequest|WebSocket|sendBeacon|eval\(|new Function|innerHTML" extension/
```

> [!NOTE]
> A very heavy custom effect can slow down your graphics card. If YouTube gets sluggish, switch to **Light** or **Off**.

---

## 🛠️ Troubleshooting

<details>
<summary><b>I installed it but nothing changes on YouTube</b></summary>

- Reload the YouTube tab after installing or updating the extension.
- Open the popup and check the mode is not **Off**.
- Make sure the extension is **enabled** on the extensions page.
- Press `F12`, open the **Console**, and filter for `Shader Studio`. You should see `loaded` and then `first frame drawn`.

</details>

<details>
<summary><b>The video is black or shows the normal picture</b></summary>

Some videos (DRM-protected films and rentals) cannot be read by WebGL. Shader Studio detects this, shows the normal video, and writes `Cannot read this video into WebGL` to the console. Ordinary videos work.

</details>

<details>
<summary><b>The effect does not react to the music</b></summary>

Click or press a key on the page once. The browser only lets extensions listen to the sound after you interact with the page, and Shader Studio waits so that it can never mute the video. Quiet or very bass-light songs also give weaker reactions.

</details>

<details>
<summary><b>My custom effect shows an error</b></summary>

The status line under the editor shows the compiler message with your own line number. Common causes:

- The function must be named exactly `vec3 customEffect(vec2 uv)`.
- GLSL needs decimal points: write `2.0`, not `2`, when a `float` is expected.
- Every statement ends with a semicolon.

</details>

<details>
<summary><b>The glow looks doubled</b></summary>

Another ambient-light extension is running too. Turn one of them off.

</details>

<details>
<summary><b>It feels slow</b></summary>

Choose the **Light** preset, use a lighter effect, or switch to **Ambient only**. Make sure your browser has hardware acceleration turned on (`brave://settings/system` or `chrome://settings/system`).

</details>

<details>
<summary><b>The glow does not appear in fullscreen</b></summary>

That is on purpose. In fullscreen the video fills the whole screen, so there is no room for a glow. The effect itself still works.

</details>

---

## ⚠️ Known limits

- Only `www.youtube.com` watch pages are supported (not YouTube Music, Shorts layouts or embedded players on other sites).
- DRM-protected videos cannot be processed (see above).
- YouTube changes its page structure from time to time. If the glow or the effect stops showing after a YouTube update, please [open an issue](https://github.com/ducklingmac/Shader-Studio/issues).
- It is a **desktop browser extension**. It was tested on Brave on Linux. Chrome and Edge use the same engine and should behave the same. **Firefox is not supported yet** (planned), and neither are Safari or phone browsers.

## 🗂️ Project layout

```text
shader-studio/
├── extension/
│   ├── manifest.json     # Manifest V3, one permission, YouTube only
│   ├── shared.js         # wraps your customEffect() in a full shader and compiles it
│   ├── defaults.js       # the 6 built-in effects (plain GLSL text)
│   ├── content.js        # runs on YouTube: renderer, audio analysis, ambient glow
│   ├── popup.html        # the popup
│   ├── popup.css
│   └── popup.js          # popup logic: modes, effect editor, settings
├── docs/images/          # banner and screenshots
├── CHANGELOG.md
├── LICENSE
└── README.md
```

### How it works

1. `content.js` finds YouTube's `<video>` and draws a WebGL canvas exactly on top of it.
2. Each frame, the video is uploaded as a texture. Your `customEffect()` runs once per pixel on the GPU.
3. A Web Audio analyser (in memory only) turns the sound into `uBass`, `uMid`, `uTreble`, `uBeat` and a 64-band spectrum. The page only does the work an effect asks for: no video upload if it never calls `pick()`, no audio analysis if it uses no sound variable, and no feedback buffer unless it uses `prev()` or `trail()`.
4. For ambient light, the result is copied into a tiny 64×36 canvas that CSS stretches and blurs behind the player.

## 🧑‍💻 Development

There is no build step. Edit files in `extension/`, then click **reload** on the extensions page and refresh YouTube.

```bash
# quick syntax check
for f in extension/*.js; do node --check "$f"; done
```

Contributions are welcome: new built-in effects, bug fixes and ideas. Please open an issue first for larger changes.

## 🗺️ Ideas for later

- Export and import effects as JSON to share them
- Per-effect speed and intensity sliders
- More music visualizers (particles, ring spectrum, ASCII)
- A Chrome Web Store release

## 📜 License

Released under the [MIT License](LICENSE). You may use, change and share it freely, as long as the copyright notice stays.

## ⚖️ Disclaimer

Shader Studio is an independent project. It is **not affiliated with, endorsed by or sponsored by YouTube or Google**. "YouTube" is a trademark of Google LLC.

<div align="center">
<br>
<sub>If you enjoy it, a ⭐ on the repository helps other people find it.</sub>
</div>
