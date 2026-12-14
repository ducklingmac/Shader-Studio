# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.3.0] - 2026-12-14

Music visualizers, a much stronger effect engine, and a logo.

### Added: new effects
- **Beamer Kaleido.** Neon beads and petals on a black background, in a 4, 6, 8 or 12-way mirror, seen through a slightly bulging lens. On a strong beat of the music (at least 1.5 seconds after the last one) a burst plays: thin lines at the edge, a star in the middle, a dense pattern with turning colours, then everything shrinks into tiny blue stars and fades to black. Where colours overlap they burn white. Small glowing particles drift around at random speeds and directions, and the beads pulse with the kick. Quiet music leaves long black gaps.
- **Spectrum Tunnel.** Frequency bars on the walls of a tunnel that rush toward you, faster with the bass. A bass hit sends a bright ring down the tunnel. Low notes sit at the top, high notes at the bottom, and left and right mirror each other.
- **Rotating Geometry.** Two neon wireframe cubes turning inside each other, ray-marched on the GPU. They swell and spin faster with the bass.
- The three new effects hide the video completely and turn black when the music stops. They need the page to be clicked once so the browser allows listening.

### Added: effect engine (for people who write their own effects)
- **Feedback:** `prev(uv)` and `trail(uv, keep)` give an effect the previous frame, for trails, tunnels and patterns that feed on themselves.
- **Full spectrum:** `spec(x)` returns the loudness of 64 pitch bands (about 40 Hz to 16 kHz), with automatic gain so quiet music still moves.
- **`uLevel`:** overall loudness, `0` in silence, so an effect can fade to black.
- **`uFlash`:** a full-screen flash with a built-in safety limit of at most 2 per second, followed by a rest of several seconds.
- **`uBurstAge`** and **`uBurstId`:** seconds since, and a counter of, beat-timed bursts (at least 1.5 seconds apart), for animations that play on the beat.
- **`uDt`:** seconds since the last frame, so speeds look the same at 30 and 60 fps.
- **`luma()`** and **`pickCell()`:** brightness of a colour, and the video colour at the middle of a grid cell (for ASCII or LED-wall looks).
- **The video can be fully hidden.** An effect that never calls `pick()` does not even upload the video to the graphics card.
- Existing effects, including your own, run exactly as before.

### Added: branding and documentation
- **Logo:** a six-petal flower icon in the toolbar, on the extensions page and in the popup header (`extension/icons/` in 16, 32, 48 and 128 pixels), plus `docs/images/logo.png` and `logo.svg`.
- **README redesigned for GitHub:** contents list, effect gallery at the top, flashing-light warning, an effects section split into video effects and music visualizers, a full reference for the new engine variables, a roadmap and an updated project layout.
- New banner with the logo, new popup screenshot and a new effect gallery.

### Changed
- **Built-in effects: 6.** Kaleidoscope, Concert LED Wall and Water Ripple stay as they were; Beamer Kaleido, Spectrum Tunnel and Rotating Geometry are new.
- **Smarter work-saving.** The page now only does the work an effect asks for: Kaleidoscope no longer starts the audio analyser at all, and the feedback buffer exists only while an effect uses `prev()` or `trail()`.
- **Better sound analysis.** The analyser has a finer frequency resolution. `uBass`, `uMid` and `uTreble` keep their old frequency ranges, so existing effects react the same way.
- **Saved effects are updated automatically.** New built-in effects appear in your list on update, and effects you edited are kept as you left them.

### Removed
- **Neon Edges** and **Glitch / VHS** are no longer built in. If you had them, an untouched copy simply disappears from the list. If you had edited one, your version stays as a normal effect named "Neon Edges (my version)" or "Glitch / VHS (my version)", and you can delete it yourself.

### Safety
- Full-screen flashes are rate-limited by the engine: at most 2 per second, with a rest of several seconds after each burst. Only Concert LED Wall (its own beat flash) and Beamer Kaleido (a soft pulse) flash at all.

### Security and privacy
- Unchanged and re-checked: the extension asks for a single permission (`storage`), runs only on `https://www.youtube.com/*`, makes no network calls, loads no remote code and uses no `eval` or `innerHTML`. Audio is analysed in memory only and is never recorded.

### Upgrade notes
- Open the extensions page and press **reload** on Shader Studio, then refresh YouTube. Your settings and effects are kept.
- The music visualizers only react after you click or press a key on the page once.

## [1.2.1] - 2026-12-07

Bug fix and clearer documentation.

### Fixed
- **The Delete button did nothing** for custom effects. It asked for confirmation with the browser's `confirm()` dialog, which browsers can block or dismiss inside an extension popup, so the click was treated as "no". The **Reset** button had the same problem.
- Delete and Reset now confirm on the button itself: the first click turns it into **Confirm delete** / **Confirm reset**, a second click within a few seconds does the action, and it cancels by itself if you do nothing or pick another effect.

### Changed
- **README:** it now says up front that Shader Studio is a browser extension, explains what that means, lists which browsers are supported (Brave, Chrome and Edge now, Firefox planned) and adds uninstall steps.
- Banner now reads "A browser extension".

## [1.2.0] - 2026-12-06

Modes, performance control, a redesigned popup, and a privacy pass.

### Added
- **Four modes** that replace the two separate switches: **Off**, **Ambient only**, **Effect only**, **Effect + Ambient**.
- **Alt+E now cycles the modes** (Effect + Ambient, Effect only, Ambient only, Off) and shows a small label in the player.
- **Performance presets**: *Light* (50% resolution, 30 fps), *Balanced* (75%, 60 fps, default) and *High* (100%, 60 fps), each with its own glow update rate.
- **Privacy card** in the popup that explains what the extension does and does not do.
- Strict content security policy for the extension pages (`script-src 'self'; object-src 'self'`).
- Picking an effect while the mode is Off or Ambient switches the effect on automatically.

### Changed
- **Redesigned popup**: mode tiles with icons, effects as colour chips, a collapsible code editor, separate cards for Ambient and Performance. Cards that do not apply to the current mode are dimmed.
- Renders at the resolution of the chosen preset and never above 1920 pixels wide.
- Settings from v1.0.0 and v1.1.0 are migrated automatically: the old *effect* and *ambient* switches become the matching mode.

### Performance
- No drawing happens while the tab is in the background or the video is off screen.
- A paused video refreshes slowly (about 15 fps for the effect, 4 per second for the glow).
- WebGL is only created the first time an effect is shown, so **Ambient only** never starts WebGL or the audio analyser.

### Security and privacy
- Verified there are no network calls, remote scripts, `eval`, `innerHTML` or access to cookies, history or tabs.
- The extension still asks for a single permission, `storage`, and only runs on `https://www.youtube.com/*`.

## [1.1.0] - 2026-12-06

Ambient light.

### Added
- **Built-in ambient light**: a soft glow behind the player that follows whatever is on screen (the effect, or the original video when the effect is off).
- Popup controls for the glow: on/off, **Intensity**, **Size** and **Saturation**.
- The glow turns itself off in fullscreen and keeps YouTube's own light or dark page colour.

### Changed
- The extension description now mentions ambient light.

## [1.0.0] - 2026-12-06

First release: the effect "container".

### Added
- **Chrome / Brave extension** (Manifest V3) that runs GLSL fragment shaders over YouTube videos with WebGL.
- **Five built-in effects**: Kaleidoscope, Concert LED Wall, Water Ripple, Glitch / VHS, Neon Edges.
- **Write your own effects** in the form `vec3 customEffect(vec2 uv)`, using `pick(uv)` to read the video.
- **Music-reactive uniforms**: `uBass`, `uMid`, `uTreble`, `uBeat` and `uSpin`, taken from an in-memory audio analyser.
- **Popup editor** with live apply, effect list, **New / Duplicate / Reset / Delete**, and compile errors shown with your own line numbers.
- Alt+E toggle and an on/off switch.
- Settings are stored locally with `chrome.storage.local`.

### Background
The project began as a single userscript with one kaleidoscope shader. It grew into an extension so that effects can be edited, saved and switched without touching code files.

[Unreleased]: https://github.com/ducklingmac/Shader-Studio/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/ducklingmac/Shader-Studio/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/ducklingmac/Shader-Studio/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/ducklingmac/Shader-Studio/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ducklingmac/Shader-Studio/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/ducklingmac/Shader-Studio/releases/tag/v1.0.0
