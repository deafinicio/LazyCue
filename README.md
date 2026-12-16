# CueWeft · Live stream overlays for OBS Studio

**English** · [Українська](README.uk.md)

[Try the interactive demo](https://deafinicio.github.io/Obs-weboverlay/?lang=en) · [Download for Windows x64](https://github.com/deafinicio/Obs-weboverlay/releases/latest) · [Report a problem](https://github.com/deafinicio/Obs-weboverlay/issues)

CueWeft is a free, local control panel for **OBS Studio overlays**. Start a countdown, introduce a speaker with a lower third, bring a viewer’s question on screen and reveal live poll results through one transparent OBS Browser Source. Run the show yourself or let a second operator control the graphics from another browser on your network.

Designed for live streams, webinars, video podcasts, interviews and online events. No account or subscription required. The interface is available in English and Ukrainian.

## Try a countdown in your browser

1. [Open the demo](https://deafinicio.github.io/Obs-weboverlay/?lang=en). Under **Starting screen**, choose a background, type a title and set the time.
2. Check **Preview**. Only the operator sees this rehearsal. Select **Show · Start countdown** to send the screen to **Overlay output**.
3. Select **Open output** to see the graphics in a separate tab. At zero the screen stays visible until you choose **Remove screen**. Use **Clear output** to hide all layers.

The interactive demo runs entirely in your browser. Try the editor, transitions, question queue, saved layouts, effects and a sample vote across tabs in the same browser profile. Demo content stays in that profile. **Use the local app for OBS, remote control over a LAN and voting from other devices.** OBS has its own browser profile.

## What you can put on screen

| Feature | How to use it |
| --- | --- |
| Starting screens and timers | Choose a full-screen countdown or a small corner timer. Use animated backgrounds, an image or a direct HTTPS MP4/WebM video. YouTube embeds support full-screen, side and bottom-bar layouts. |
| Lower thirds and Q&A | Save speakers, paste questions from chat, edit them in the queue and show one when the host is ready. Chat import is manual. |
| Live polls | Offer 2–6 options. Share the voting page or count chat votes manually. Keep results hidden until the reveal. |
| Branding and motion | Pin a logo, scroll a ticker, customize colors, type and transitions. Choose from 14 effects including arrows, focus rings, chat prompts and confetti. |
| Scenes and output formats | Recall a graphic layout without switching OBS scenes. Use 720p, 1080p, 1440p, 4K, portrait or square output. |

## Connect to OBS Studio

1. Download the **CueWeft Windows x64 installer** from [Releases](https://github.com/deafinicio/Obs-weboverlay/releases/latest). Node.js is included. The installer is unsigned. Compare its SHA-256 hash with the published `SHA256SUMS.txt` before running it.
2. Open **CueWeft**. The server starts automatically. Select **English** in the server window, then **Open studio in browser**. Keep the window open while streaming.
3. Select **Copy OBS URL**. In OBS, choose **Sources → + → Browser**, paste the URL and place the source above your video.
4. Match the source width and height to **Output format** in CueWeft. The default is **1920 × 1080**. Check the result in OBS before going live.

The overlay output shows what CueWeft sends to OBS. Starting or stopping the stream and mixing audio remain separate tasks in OBS. For video calls, select OBS Virtual Camera and configure your microphone separately.

## Language, network and privacy

- Switch languages at sign-in, in the top bar, on the voting page or in Windows server settings. The browser remembers your choice. Save unfinished edits before switching, as the page reloads. Switching does not rewrite saved text or stop the server.
- The overlay URL includes the language for system labels. To change those labels in an existing OBS source, copy its updated URL from **Connections**. Saved captions stay in their original language.
- For a second operator, share the LAN address and operator code privately. Use a trusted private network. Give viewers **only the voting link**. Votes are limited per browser, not by verified identity.
- To change the default port `3000`, stop the server, choose a free port from 1024 to 65535 and start it again. Update the OBS source and any shared links. Restarting clears the output but keeps your saved content in `%LOCALAPPDATA%\OverlayStudio\Data`.
- Optional **OBS / LUT** controls use local OBS WebSocket 5. Enable authentication in OBS and add an **Apply LUT** filter to your source first. The usual WebSocket port is `4455`, separate from CueWeft’s web port.

## Run from source

Install [Node.js](https://nodejs.org/) 22 or later. The local app has no third-party runtime dependencies. From the repository directory, run

```sh
npm start
```

On Windows you can also use `Start-Windows.cmd`. The source version keeps state, images and keys in `data/`. Keep that directory private. Set `PORT` before launch to override the web port. For remote voting, configure a secured HTTPS reverse proxy and set `PUBLIC_URL` to its origin. Setting the variable alone does not provide internet access. The Windows launcher runs in LAN mode.

## Troubleshooting and development

- If a background stalls on mobile, [open recovery mode](https://deafinicio.github.io/Obs-weboverlay/?lang=en&safe=1) or use `/control?safe=1` locally. Remove the screen, then open the lightweight panel. If disconnected during a stream, hide the source directly in OBS.
- YouTube controls playback availability and quality. For countdown digits directly over a moving background, use a direct MP4 or WebM URL. Check playback in OBS before the event.
- If effects are missing, check **Reduce motion** in Design and your operating system.
- Run `npm run check` and `npm test` for local checks. Regenerate the static demo with `npm run build:demo`. GitHub Actions also runs Chromium tests for the server and demo.

[OBS Browser Source guide](https://obsproject.com/kb/browser-source) · [Ukrainian guide](README.uk.md) · [All releases](https://github.com/deafinicio/Obs-weboverlay/releases)
