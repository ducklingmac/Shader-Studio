# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added (branding)
- **Logo:** a six-petal flower icon for the toolbar, the extensions page and the popup header (`extension/icons/`), plus `docs/images/logo.png` and `logo.svg`.
- README redesigned for GitHub: contents list, effect gallery at the top, flashing-light warning, roadmap.

### Added (effects)
- **Beamer Kaleido:** neon beads and petals on black with 4, 6, 8 or 12-way symmetry and a lens-like bulge. A burst on a strong beat, at least 1.5 seconds apart (edge lines, centre star, dense turning colours, tiny blue stars, black), plus drifting particles with random speeds and directions. Overlapping colours turn white. Silent music leaves long black gaps.
- **Spectrum Tunnel:** frequency bars on a tunnel wall that rush toward you, faster with the bass.
- **Rotating Geometry:** ray-marched neon wireframe cubes that swell and spin with the bass.
- The three new effects hide the video and go black in silence. Only Beamer Kaleido uses the flash, and only softly.

### Added (engine)
- **Feedback:** `prev(uv)` and `trail(uv, keep)` give an effect the previous frame, for trails, tunnels and patterns that feed on themselves.
- **Full spectrum:** `spec(x)` returns the loudness of 64 pitch bands, with automatic gain so quiet music still moves.
- **`uLevel`:** overall loudness, `0` in silence, so an effect can fade to black.
- **`uFlash`:** a flash with a built-in safety limit of 2 per second followed by a rest of several seconds.
- **`uBurstAge`** and **`uBurstId`**: time since, and count of, beat-timed bursts.
- **`uDt`**, `luma()` and `pickCell()` helpers.
- The video can now be fully hidden: an effect that never calls `pick()` does not even upload it. Audio analysis and the feedback buffer likewise only run for effects that use them.
- Existing effects, including your own, run exactly as before.

### Removed
- **Neon Edges** and **Glitch / VHS** are no longer built in. If you had them, an untouched copy simply disappears from the list. If you had edited one, your version stays as a normal effect named "Neon Edges (my version)" or "Glitch / VHS (my version)", and you can delete it yourself.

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

[1.2.1]: https://github.com/ducklingmac/Shader-Studio/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/ducklingmac/Shader-Studio/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ducklingmac/Shader-Studio/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/ducklingmac/Shader-Studio/releases/tag/v1.0.0
