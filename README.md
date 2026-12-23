![LazyCue](brand/banner.png)

# LazyCue Studio 3 Alpha · Desktop studio for Windows

**3.0.0-alpha.4** · [Parallel installation, video settings and validation](STUDIO2.md). This preview is separate from stable 2.6.0.

[Studio 2.6.0 guide](STUDIO2.md#en) · [Windows installer](https://github.com/deafinicio/LazyCue/releases/tag/v2.6.0)

**2.6.0** · Direct3D 11 shared textures for Program with a startup test, compatibility mode and on-demand frame readback.

**2.5.0** · Local Program and Rehearsal monitors receive fresh frames directly. Video settings report Program FPS and panel transfer time.

**2.4.0** · Shared-memory virtual camera, native 720p composition, input and camera FPS diagnostics.

**2.3.0** · Video, audio, recording, PiP and LAN settings. Simplified Quick Control. Fixed media and project naming.

**2.2.4** · Virtual camera downscaling and ATEM / RØDECaster diagnostics.

**2.2.3** · 720p / 1080p profiles at 25–60 fps, test chart, BT.709 for LIVE and MP4 export.

**2.2.1** · Recording peak meters, stereo mix protection and on-demand virtual camera frames.

**2.2** · Multi-source video scenes with independent rehearsal, filters and Quick Control switching.

Compose ATEM, camera or screen capture with graphics, PiP, WebM recording and a virtual camera in one desktop app. LAN access is optional. The following instructions describe the separate OBS-based 1.x workflow.

## LazyCue 1.x · Live graphics for OBS Studio and ATEM control

*Less work. More show.*

**English** · [Українська](README.uk.md)

[Try the interactive demo](https://deafinicio.github.io/LazyCue/?lang=en) · [Download for Windows x64](https://github.com/deafinicio/LazyCue/releases/latest) · [Report a problem](https://github.com/deafinicio/LazyCue/issues)

LazyCue is a free, open-source control panel for **OBS Studio overlays and Blackmagic ATEM switchers**. Launch countdowns, lower thirds, questions and polls from one desk. Switch cameras and trigger graphics with Quick Control, keyboard shortcuts or MIDI. The overlay reaches OBS through a single transparent Browser Source. Run everything locally or invite a second operator on your network.

Designed for live streams, webinars, video podcasts, interviews and online events. No account or subscription required. The interface is available in English and Ukrainian.

![LazyCue countdown, lower third, viewer question, ticker and live results](brand/lazycue.gif)

## LazyCue 1.8.0 · Unity

This version combines the planned 1.7.1 stability work and the 1.8.0 studio controls. The download link above always goes to the latest published release. A branch build does not replace that release.

- **Connections** saves startup and retry separately per device. Start the server with the ATEM off. If a driver fails, check **Show Details** in the Windows manager. With the server stopped, **Reset connection settings** backs up connection preferences and removes the optional saved OBS password. It keeps projects, media, presets and keys.
- **Quick Control** remembers the monitor layout, panel order, split and visibility on this browser. The status row remains visible with the panels folded. OBS still supplies video for placing arrows and outlines over slides. HDMI Multiview remains independent.
- **Multi Action** checks device availability and referenced clip files before starting. Expand **Timeline** for step status and approximate durations. A new volume command overrides a running fade on that destination. Previous commands remain in effect after Stop.
- **ATEM** adds the T-Bar, capability-aware transitions, recording and streaming controls. **RØDECaster USB** adds Custom send presets, fades and explicit routing changes. Main faders are read-only. Test each physical function off air.

[Operator guide](UNITY.md) · [Hardware and shortcuts](HARDWARE.md) · [Changes](windows/release-1.8.0.md) · [Engineering review in Ukrainian](AUDIT.uk.md)

### Shared production desk

- Connect OBS, ATEM and RØDE under **Connections**. Scan the Remote QR on a trusted LAN for the same deck without monitors. Anyone with operator access can control the show.
- Choose **Configure** to drag pads. Change pad size, columns and desk split per screen. **Presets / Update** replaces the action of an existing pad while preserving shortcuts. Linked presets update across the project.
- **＋ Multi** chains up to 32 server-side steps, including delays and timed countdown/opener waits. Stop cancels future steps only.
- ATEM controls include Preview shortcuts, tally, CUT, AUTO, transitions, PiP, keys, FTB, macro, MP1 and Fairlight where available.
- Experimental RØDECaster Pro II control requires USB 1 on the server. Unlock after checking the output. HID levels affect unlinked Custom sends only. Mute is channel-wide. MIDI supports Mute, Listen, banks and SMART Pads. Direct IP control is unavailable. Hardware tested with simulations only. Rehearse offline.

Close LazyCue and back up %LOCALAPPDATA%\OverlayStudio\Data before upgrading. The default installer is unsigned. Verify SHA-256.

## Workspace and media library

The top-left button cycles through full navigation, icons and hidden navigation. Use ↔ for the panel split and ↕ for monitor height. The browser remembers your choices. On desktop the controls and live layers scroll independently below the monitors.

1. Open **Editor & media → Upload**. Search, rename and delete files in the table. Display names are independent of stable asset URLs. Older files without a recorded name use their ID.
2. Choose **＋ Preview** for a clip. **Play on output** replaces the starting screen, plays the clip once and restores the underlying layers. **＋ Layout** adds a silent looping video object instead. Images and GIFs work as individual layers or in layouts.
3. For an automatic opener choose **Starting screen → After countdown** and start the countdown. At zero the clip plays once. Removing the starting screen early cancels the cue. Prepare the camera under the overlay before starting. The cue leaves ATEM routing unchanged.
4. Enable sound separately for the OBS output. Operator monitors stay muted. Check codec support, autoplay and audio routing in OBS before the event. Configure your video and microphone separately in conferencing software.
5. Prepare a clip or countdown with a clip, select **＋ Quick Control** and save the button for repeat use.

All projects share the library. Before deleting a file, detach it from output, saved scenes, buttons and drafts. Check other operators’ local drafts too. Back up the entire Data folder, including assets and library.json.

## Try a countdown in your browser

1. [Open the demo](https://deafinicio.github.io/LazyCue/?lang=en). Under **Starting screen**, choose a background, type a title and set the time.
2. Check **Preview**. Only the operator sees this rehearsal. Select **Show · Start countdown** to send the screen to **Overlay output**.
3. Select **Open output** to see the graphics in a separate tab. For an automatic exit, select **Remove from output at zero** before starting. Otherwise the screen stays visible until you choose **Remove screen**.

The interactive demo runs entirely in your browser. Try the editor, transitions, question queue, saved layouts, effects and a sample vote across tabs in the same browser profile. Demo content stays in that profile. **Use the local app for OBS, remote control over a LAN and voting from other devices.** OBS has its own browser profile.

## Manage individual layers

- **Remove one item.** Choose **Remove** next to a layer below the output on any tab. Remove a timer and the ticker keeps moving. Use **Behind the starting screen** to remove hidden graphics before they return. **Clear all** and Esc clear the entire output.
- **Images.** Upload a photo, logo or QR code image. Pick a corner or a large left or right panel. Drag in Preview to position the image, pull a corner to resize and use the round handle to rotate. **↺ Reset** restores the default placement. Choose **Show · Image**, then **New image** to add another layer. Display up to 12 images. Keep the aspect ratio locked for QR codes.
- **Ticker.** Enter text, set the speed, name your preset and select **Save template**. Keep up to 60 presets under **My tickers** and send any of them straight to the output.
- **Countdowns.** Set automatic removal separately for the timer and starting screen. On the starting screen, enable **Countdown build-up** and choose the number of final seconds. The pulse, glow or both grow stronger as the countdown approaches zero.
- **Design → Entrance and exit.** Select a shared transition and duration. Fade changes opacity only.

## What you can put on screen

| Feature | How to use it |
| --- | --- |
| Starting screens and timers | Choose a full-screen countdown or a small corner timer. Use animated backgrounds, an image or a direct HTTPS MP4/WebM video. YouTube embeds support full-screen, side and bottom-bar layouts. |
| Lower thirds and Q&A | Save speakers, paste questions from chat, edit them in the queue and show one when the host is ready. Chat import is manual. |
| Live polls | Offer 2–6 options. Share the voting page or count chat votes manually. Keep results hidden until the reveal. |
| Branding and motion | Pin a logo, scroll a ticker, customize colors, type and transitions. Choose from 14 effects including arrows, focus rings, chat prompts and confetti. |
| Scenes and output formats | Recall a graphic layout without switching OBS scenes. Use 720p, 1080p, 1440p, 4K, portrait or square output. |

## Connect to OBS Studio

1. Download the **LazyCue Windows x64 installer** from [Releases](https://github.com/deafinicio/LazyCue/releases/latest). Node.js is included. The installer is unsigned. Compare its SHA-256 hash with the published `SHA256SUMS.txt` before running it.
2. Open **LazyCue**. Select **English**, choose **Server** on the OBS PC, click **Start**, then **Open studio in browser**. Keep the window open while streaming.
3. Select **Copy OBS URL**. In OBS, choose **Sources → + → Browser**, paste the URL and place the source above your video.
4. Match the source width and height to **Output format** in LazyCue. The default is **1920 × 1080**. Check the result in OBS before going live.

The overlay output shows what LazyCue sends to OBS. Starting or stopping the stream and mixing audio remain separate tasks in OBS. For video calls, select OBS Virtual Camera and configure your microphone separately.

## Language, network and privacy

- Switch languages at sign-in, in the top bar, on the voting page or in Windows server settings. The browser remembers your choice. Save unfinished edits before switching, as the page reloads. Switching does not rewrite saved text or stop the server.
- The overlay URL includes the language for system labels. To change those labels in an existing OBS source, copy its updated URL from **Connections**. Saved captions stay in their original language.
- For a second operator, share the LAN address and operator code privately. Use a trusted private network. Give viewers **only the voting link**. Votes are limited per browser, not by verified identity.
- To change the default port `3000`, stop the server, choose a free port from 1024 to 65535 and start it again. Update the OBS source and any shared links. Restarting clears the output but keeps your saved content in `%LOCALAPPDATA%\OverlayStudio\Data`.
- Optional **OBS / LUT** controls use local OBS WebSocket 5. Enable authentication in OBS and add an **Apply LUT** filter to your source first. The usual WebSocket port is `4455`, separate from LazyCue’s web port.

## Run from source

Install [Node.js](https://nodejs.org/) 22 or later. From the repository directory, run

```sh
npm ci --omit=dev
npm start
```

On Windows you can also use `Start-Windows.cmd`. The source version keeps state, images and keys in `data/`. Keep that directory private. Set `PORT` before launch to override the web port. For remote voting, configure a secured HTTPS reverse proxy and set `PUBLIC_URL` to its origin. Setting the variable alone does not provide internet access. The Windows launcher runs in LAN mode.

## Troubleshooting and development

- If a background stalls on mobile, [open recovery mode](https://deafinicio.github.io/LazyCue/?lang=en&safe=1) or use `/control?safe=1` locally. Remove the screen, then open the lightweight panel. If disconnected during a stream, hide the source directly in OBS.
- YouTube controls playback availability and quality. For countdown digits directly over a moving background, use a direct MP4 or WebM URL. Check playback in OBS before the event.
- If effects are missing, check **Reduce motion** in Design and your operating system.
- Run `npm run check` and `npm test` for local checks. Regenerate the static demo with `npm run build:demo`. GitHub Actions also runs Chromium tests for the server and demo.

## License and artwork

Official LazyCue releases are free of charge. [GNU GPL version 3](LICENSE) (GPL-3.0-only) permits use, modification and sale of copies. If you distribute a derivative program, keep it under GPLv3 and provide corresponding source as required by the license. The bundled Node.js runtime includes its own license in `runtime/LICENSE.txt`.

[Logo](public/icon.svg) · [Mascot](brand/mascot.svg) · [Banner](brand/banner.png) · [Windows icon](windows/lazycue.ico) · [Windows signing setup](windows/SIGNING.md)

[OBS Browser Source guide](https://obsproject.com/kb/browser-source) · [Ukrainian guide](README.uk.md) · [All releases](https://github.com/deafinicio/LazyCue/releases)

## Studio reference

**Join another PC.** Choose Client → Find in LAN, select the verified address or type a private IPv4 address with its port. Enter the operator code here or in the browser. Discovery on Windows uses UDP 49315. Manual entry only needs the server TCP port. The optional Private firewall action now adds a discovery rule too. Use a trusted LAN. The optional no-code mode grants every reachable device on the private subnet operator access, including connected switcher controls. Keep the code enabled on shared networks. Do not publish the control server. Paste the full server URL or enter IPv4:port and press **Connect** or Enter. The studio opens in the browser. Discovery also checks the last confirmed address over HTTP if UDP is blocked.

**Projects.** Create, rename, copy or delete inactive projects. Switching saves project data and clears live graphics for all operators. Copies reset poll counts. Projects share the local media library. Use Save draft to share the local Designer draft and Restore saved draft on another device. Before upgrading, stop LazyCue and back up `%LOCALAPPDATA%\OverlayStudio\Data`.

**ATEM (experimental).** On the server PC open the local studio at 127.0.0.1, choose Connections → ATEM and enter the switcher's private Ethernet IPv4. Check Preview before live operation. Program, CUT and AUTO affect M/E 1 on the physical switcher. USB video alone is insufficient. Confirm actual routing on a multiview monitor. Tested with simulated hardware only.

**Hotkeys.** Open Quick Control → Hotkeys, select a pad, learn a key combination and save. Configure lets you duplicate, reorder and remove any button. Choose Done to return to live control. Pad numbers used by Companion follow their position. After moving or deleting buttons, check external mappings before going live.


**Quick Control.** Prepare a timer, starting screen, lower third, image, effect, ticker or layout. Choose **＋ Quick Control**, name the pad, set its color and size and save it. Select **Configure** to edit an existing pad. Saved scenes, questions, speakers and ticker presets are available in the action picker. Up to 32 pads are shared by operators. Use **Pop out** for a dedicated control window and ⛶ for full screen.

**Designer.** Add up to 32 objects. Drag to move, use the lower corner to resize and the upper handle to rotate. Give objects the same group name to move them together. Ctrl+Z and Ctrl+Y work outside input fields. Drafts stay in this browser. **Show · Layout** replaces the previous layout while preserving other layers. To move a built-in timer, lower third, poll, ticker or question, open **Frame placement** on its tab, drag in Preview and apply the placement.

The library holds up to 100 files. MP4 and WebM clips up to 128 MB, PNG, JPG, GIF and WebP images up to 5 MB, SVG, vector-only Lottie JSON and WOFF2 fonts up to 10 MB. The demo accepts images and videos up to 1 MB within browser storage limits.

**Video return in the installed studio**

1. Enable OBS WebSocket and connect under **Connections**. In **Video return**, load inputs, select a clean source without overlays for Preview and select OBS Program for Program. Apply. OBS Preview requires Studio Mode.
2. Scene snapshots refresh up to four times per second. The time in ms measures request duration. Use WebRTC to see transitions. OBS meters show OBS input levels. Check any separate conferencing microphone in your meeting app.
3. On the OBS PC, start the OBS virtual camera in Program mode. Open LazyCue from the Windows launcher on 127.0.0.1. Choose **Video return → Find cameras**, grant permission, select **OBS Virtual Camera** and click **Send video**. Keep the tab open. Authorized operators can receive the feed.
4. On another computer select **Video return → Program → WebRTC · LAN → Apply**. This is a direct local video connection without audio. If the camera is busy or peer connectivity fails, use snapshots. Stop sending on the first PC when finished. This view precedes conferencing platform processing.

**Control surfaces.** Assign a shortcut in Quick Control and use the same Stream Deck Hotkey with the studio focused. On localhost or HTTPS, grant MIDI access, select MIDI Learn and press the desired control. Enable MIDI on one panel after reloading. See the [local API](HARDWARE.md) for background commands.

**Diagnostics.** Select the network address in Windows and open LAN diagnostics. With Windows approval, the optional private network rule allows all local subnet peers for the selected IP, program and TCP port on the Private profile. Skip it if an existing operator-specific rule is sufficient. The LAN QR contains the address only. Share the operator code separately. A rolling state.json.bak sits alongside state.json. Back up assets separately.
