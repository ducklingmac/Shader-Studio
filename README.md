# Shader Studio for YouTube

A container for GLSL video effects. It ships with 5 effects, you can edit them, and you can add your own.
Every effect is just one function:

```glsl
vec3 customEffect(vec2 uv) {
    return pick(uv);   // pick(uv) = the video colour at uv
}
```

## Install (Brave / Chrome)

1. Open `brave://extensions` (or `chrome://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. Open a YouTube video and click the extension icon.

## Using it

- **Dropdown:** choose the active effect. It applies to the open YouTube tab immediately.
- **+ New / Duplicate:** make your own. **Reset** restores a built-in effect. **Delete** removes your own.
- **Toggle switch** in the popup, or **Alt+E** on YouTube, turns the effect on and off.
- Only code that compiles is saved; errors show under the editor with your own line numbers.

## Ambient light

A soft glow behind the player that follows whatever the effect is showing (or the original video when the effect is off).
Three settings in the popup: **Intensity**, **Size**, **Saturation**, plus an on/off switch.
Turn off any other ambient-light extension while this one is on, otherwise the two glows stack.

## Available in your code

| Name | Meaning |
| --- | --- |
| `pick(vec2 uv)` | video colour at `uv` (0..1); outside the edges it mirrors |
| `uTime` | seconds since the page loaded |
| `uResolution` | canvas size in pixels |
| `uBass`, `uMid`, `uTreble` | music loudness, 0..1 |
| `uBeat` | jumps to 1 on a kick, then fades to 0 |
| `uSpin` | rotation angle that speeds up with the bass |
| `PI` | 3.14159265359 |

## Notes

- Music reactions start after you click or press a key on the page once (so the sound is never muted).
- DRM-protected videos can't be read by WebGL; the original video is shown for those.
