# LazyCue-Unity · перевірка гілки / branch review

Для настільної версії див. [Studio 2](STUDIO2.md). Ця сторінка стосується 1.8.0.

Збірка 1.8.0 об’єднує виправлення 1.7.1 і керування студією. Номер збірки не свідчить про її публікацію. Перед роботою з обладнанням зробіть копію проєкту й налаштувань пульта та перевірте команди поза ефіром.

This branch combines the 1.7.1 stability and 1.8.0 studio work. The build version is 1.8.0. Check Releases for the published version. Back up your show and console settings before rehearsing with real hardware.

## Запуск і відновлення / Startup and recovery

- На комп’ютері сервера відкрийте **Підключення**. Для OBS, ATEM і USB окремо виберіть запуск разом із сервером та повторні спроби. Ручне відключення зупиняє спроби до наступного підключення чи запуску. Щоб вимкнути автозапуск, зніміть його прапорець.
- У Windows пароль OBS можна зберегти після успішного підключення. Захищений файл прив’язано до облікового запису Windows і порту. Зніміть прапорець збереження, щоб видалити його. У Windows **Показати подробиці** відкриває журнал. Зупиніть сервер і виберіть **Скинути підключення**, щоб зберегти резервну копію connections.json і видалити збережений пароль. Проєкти, медіа, пресети та ключі оператора залишаються.
- Under **Connections** on the server PC, set startup and retry independently. Disconnect stops the current session's retries. Disable startup separately. Existing remembered ATEM addresses and USB HID selections migrate with retry off. OBS passwords stay in memory by default. Windows can save one after a successful connection if explicitly selected. Unchecking removes the saved password.
- **Show Details** displays recent diagnostics. **Reset connection settings** is available when stopped. It moves connections.json to a timestamped backup and deletes obs.dpapi. It leaves projects, assets, presets, and access keys intact. The log is in the server data directory alongside connections.json.

## Quick Control · Multi Action

- На пульті перемикайте монітори до стану **Приховані**. Кнопки ATEM і RØDE згортають панелі окремо. Стрілки змінюють розташування. Для телефона відкрийте **Підключення → QR · Пульт**. Використовуйте довірену локальну мережу й код оператора.
- Додаючи відлік або ролик у Multi Action, перевірте автоматично доданий крок очікування. Щоб відтворити музику під час відліку, розташуйте її запуск і плавну зміну гучності перед очікуванням. Введіть точне ім’я наявного медіаджерела OBS. Після очікування додайте перемикання камери, мікрофон і паузу перед титром.
- In Quick Control cycle the panel button to **Hidden**. Toggle ATEM and RØDE independently. Use the arrows to move or stack hardware panels. Scan **Connections → QR · Remote** on a trusted LAN. The link contains no operator secret. The remote uses the shared project deck and has operator privileges.
- Adding a countdown or local clip inserts an editable wait step. Existing sequences keep their original timing. Place music restart and fades before the wait to overlap the countdown. Use the exact name of an existing OBS media input. Place switching, mic and graphic cues after the wait. Delays are relative. The wait uses server deadlines and clip metadata. Estimates omit network and device latency. Decoder completion is not acknowledged. Stop cancels future steps and interruptible fades. Already issued commands remain in effect.
- Select an available hardware action when configuring a pad, then assign a key or use MIDI Learn. Hardware state determines which actions appear. OBS continues to supply the operator video. ATEM Preview is a switcher bus. No Multiview routing command is sent.

## Репетиція запуску / Rehearsal

1. У **Моніторингу** виберіть повернення OBS для обох вікон. Для OBS Preview увімкніть Studio Mode. На слайді виберіть контрольну точку, розмістіть стрілку, потім перевірте її на тестовому виході. Згортання моніторів не змінює джерела.
2. У **Quick Control** додайте заставку з відліком і роликом. Розташуйте запуск музики та плавне зменшення перед кроком очікування, якщо вони мають відбутися під час відліку. Для плавного зменшення наприкінці спершу додайте відповідну паузу. Наприклад, для відліку 30 с і зменшення 2 с пауза становить 28 000 мс.
3. Після очікування додайте PVW потрібної камери, AUTO, увімкнення мікрофона, паузу й титр. Перевірте тривалість переходу на ATEM. Часова шкала враховує паузи й ролик за метаданими. Вона не підтверджує останній декодований кадр і завершення апаратного переходу.
4. Перевірте повідомлення про відсутній пристрій, зупинку, повторний запуск і заміну заставки. Якщо змінити гучність під час плавного переходу на тому самому каналі, нове значення матиме пріоритет. Перерваний сценарій зупиниться.
5. Якщо файл проєкту пошкоджений, перевірте журнал і резервну копію state.json.bak. Після відновлення пошкоджений оригінал має суфікс .unreadable. Якщо пошкоджено library.json, звірте назви та тривалість роликів. Якщо пошкоджено ballots.json, зупиніть сервер і відновіть файл з узгодженої копії, щоб відновити голосування.

Use a marked slide to verify Preview and Program before going live. For a 30-second countdown, put music restart, a 28,000 ms delay and a 2,000 ms fade **before** the wait. Place camera Preview, AUTO, microphone and title commands after it. The timeline uses media metadata and does not acknowledge the last decoded frame or a completed hardware transition. A superseding level change stops the interrupted cue. After index recovery, check clip names and durations. A broken ballots.json disables opening votes until restored from a matching backup.

## Фізична перевірка / Physical checks pending

1. **RØDECaster Pro II, USB 1, firmware 1.7.7.** Виберіть вихід Custom на пульті, перевірте канал і зніміть блокування в LazyCue. Покази Main доступні лише для читання. M діє на весь канал, L вмикає прослуховування. Окреме вимкнення й рівень Custom стосуються лише відв’язаного каналу вибраного виходу. Перевірте на слух і за показами пульта. Після зміни призначення або зв’язку пульт знову блокується.
2. **USB HID, experimental.** Check physical fader readback, mute and listen first. Compare an unlinked send with the main mix and another output during a fade. Verify the selected Custom output and routing on the console. Only explicitly requested link changes and source assignment are allowed from localhost, and they re-lock controls. Source selection is limited to available, unused USB tree entries. No physical fader writes. Save visible, writable Custom sends as a pad to recall levels and send mutes. The preset excludes main faders, channel mutes, assignments and links. A failed recall can leave partial changes. Verify each send before continuing. USB MIDI retains command-only behavior.
3. **ATEM Mini Pro ISO.** Поза ефіром перевірте зміни з обох боків, PGM/PVW, tally, CUT/AUTO, швидкість і стилі, T-Bar, FTB, PiP, USK/DSK, макроси й AFV. Перевірте запис на тестовий диск. Для трансляції використовуйте лише ізольований тестовий приймач. Не підключайтеся до публічної трансляції.
4. **ATEM and LAN.** Verify the switcher and browser agree in both directions, including transition rate, tally, T-Bar endpoints, keyers and macro slots. Check actual disk status and a private test streaming destination before relying on those controls. Verify the QR link, operator login and shared button order, names and colors on the physical phone. Rehearse reconnects and physical MIDI bindings off-air.

## Automated checks

Use Node.js 22 or later. Run `npm ci --ignore-scripts`, `npm run check` and `npm test`. Run `npm install --no-save --package-lock=false playwright@1.58.2` and `npx playwright install chromium` before `npm run test:unity`. The test starts windows/host.mjs with temporary data and mock devices. Windows CI also compiles and runs LazyCue.exe with `--smoke` in a temporary directory. Run `npm run build:demo` before committing UI changes. The separate Windows installer workflow uploads the branch artifact for seven days. Only main can publish a release.

Protocol references include the [RØDE routing guide](https://rode.com/en-si/user-guides/rodecaster-pro-ii/setting-up-the-mixer-and-assigning-channels), the [vendored USB protocol](lib/rodecaster/protocol/commands.js), [ATEM Mini Pro ISO specifications](https://www.blackmagicdesign.com/products/atemmini/techspecs/W-APS-15) and [OBS WebSocket protocol](https://github.com/obsproject/obs-websocket/blob/master/docs/generated/protocol.md).
