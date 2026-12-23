# LazyCue Studio 3.0.0-alpha.5 · Windows x64

## Рівні 30 FPS для Meet, Zoom і Teams

- Якщо камера швидша за профіль, студія бере рівно кожен другий кадр за часом зйомки. Джерело 59,94 або 60 дає рівні 29,97 або 30.
- У «Статистиці» з’явилася відповідь «Чесні FPS»: так чи ні, і де губляться кадри. Вона оцінює шлях до програми дзвінка, а не картинку в глядача.
- «Фазова корекція» тепер має запас у третину кадру. Вона досі тестова й вимкнена за замовчуванням.
- Бітрейт LIVE залежить від профілю: 9 Мбіт/с для 1080p60, 6 для 1080p30. Його можна вибрати вручну. Для Twitch вибери 6 Мбіт/с.

Закрий студію та клієнти камери перед оновленням. Версія 2.6.0 залишається окремо. Перевір частоту на своєму обладнанні перед ефіром.

## Steady 30 FPS for Meet, Zoom and Teams

- When a camera is faster than the profile, Studio takes exactly every second frame by capture time. 59.94 or 60 FPS sources give an even 29.97 or 30.
- Statistics answers whether the call client receives real FPS and names the stage that loses frames. It does not measure the remote viewer.
- Phase correction now keeps a margin of one third of a frame. It stays experimental and off by default.
- LIVE bitrate follows the profile: 9 Mbps for 1080p60, 6 for 1080p30, with a manual choice. Select 6 Mbps for Twitch.

Close camera clients and Studio before upgrading in place. Stable 2.6.0 remains separate. Verify performance on your capture hardware before a show.

## Повний кадр Program і перемикання профілів

- Вікно Program зменшує всю текстуру D3D11 до розміру перегляду. Масштабування монітора не змінює кадр для віртуальної камери.
- Якщо прямий вхід 16∶9 вже покриває новий профіль, студія зберігає параметри захоплення й обмежує частоту малювання на виході. Для іншої роздільної здатності створюється нове полотно.
- Для однієї камери без корекції, PiP та переходів у розмірі виходу спрощено малювання й передачу кадру в «Репетицію». Віртуальна камера зберігає графіку Program.
- Статистика для одного клієнта розділяє частоту читання й кількість нових кадрів. Частоту на боці віддаленого учасника студія не вимірює.

Закрий студію та клієнти камери перед оновленням попередньої Alpha. Версія 2.6.0 залишається окремо. Перевір частоту на своєму обладнанні перед ефіром.

## Full Program frame and profile changes

- The Program monitor fits the complete D3D11 frame into its canvas. The monitor size does not change the virtual camera frame.
- A direct 16∶9 camera track can stay at its original resolution and rate when it covers a smaller output profile. The compositor samples it at the selected rate and replaces the drawing surface on resolution changes.
- An unmodified single camera matching the output size uses a shorter draw path and a cloned frame for Rehearsal. Program overlays remain on the virtual camera.
- Single-client telemetry distinguishes read FPS from new publications. Remote conferencing frame rates are outside this measurement.

Close camera clients and Studio before upgrading in place. Stable 2.6.0 remains separate. Verify performance on your capture hardware before a show.

### Перевірка / Validation

Перевір усі кути Program і «Репетиції» на тестовому сигналі. Вибери 1080p59.94 і підключи камеру. З вимкненими CAM та REC зміни профіль на 720p25, повернися до 1080p59.94 і перевір Render та Program. Увімкни CAM, зайди в Meet та порівняй лічильники «читання» і «нові» без графіки. Експортуй JSON до відключення клієнта.

Check all four corners on test bars. With a live camera and CAM and REC stopped, switch from 1080p59.94 to 720p25 and back. Compare Render and Program before and after connecting a client. In the JSON report, `inputs[].rateLimited` indicates that the studio samples a faster input at the lower output rate. `fastFrames` counts simple camera draws during each interval. `lut` indicates whether a lookup table is loaded. New publications need not contain different pixels.

## Вивід Program та діагностика

- В автоматичному режимі LazyCue чекає до 2,5 с на готовність GPU перед вибором способу передачі кадрів. Для Direct3D 11 залишається обов’язковою перевірка рухомої тестової текстури. Якщо перевірка не пройшла, студія запускається в сумісному режимі.
- Експорт JSON охоплює до 600 останніх вимірювань, приблизно 10 хвилин. Звіт показує рішення під час запуску, поточний стан GPU, тип заставки або ролика й лічильники програвача. Графік на екрані охоплює останню хвилину.
- Закрий клієнти камери та LazyCue після ефіру. Встанови оновлення в ту саму теку Alpha. Вибери «Відео → Вивід Program → Авто» і перезапусти студію, якщо змінив режим. Стабільна 2.6.0 встановлюється окремо. Реальна частота кадрів залежить від обладнання та навантаження.

## Program output and diagnostics

- Auto waits up to 2.5 s for GPU compositing before choosing the Program path. The moving D3D11 texture check and compatibility fallback remain in place.
- JSON reports include up to 600 recent samples, GPU startup and current status, slate and clip markers and playback counters. The graph retains its one-minute window.
- Close camera clients and Studio after the show and install over the previous Alpha. Select Video → Program output → Auto and restart if changed. Stable 2.6.0 remains separate. Check throughput on the actual capture hardware.

### Як читати звіт / Reading the report

`gpuStartup` фіксує рішення під час запуску. `history[].gpuCompositing` показує поточний стан Electron. `path` показує фактичний шлях Program. Пізніше ввімкнення GPU не перемикає вивід під час ефіру. Для порівняння запусти камеру без графіки, потім відлік із роликом і знову камеру. Перед експортом залиш клієнт підключеним.

`cue` records the overlay state at sampling time. Values are `none` (no slate or clip), `slate`, `countdown` or `clip`. Other graphics may be present. `playback.total` and `playback.dropped` are cumulative counters for the current HTML video element and can reset on clip changes. The report omits filenames and overlay text. Very short transitions can fall between samples. Compare camera-only periods before and after the clip with the client still connected.

## Alpha 2 · Перевірка низької частоти кадрів

Інсталятор оновлює попередні збірки Alpha. Після ефіру закрий програми, що використовують камеру, та LazyCue. Збережи стандартну теку Alpha. У «Відео → Захоплення камери» залиш «Авто». Параметр «Вивід Program» окремо визначає передачу готового зображення. Пряме читання відеодоріжки працює й у сумісному режимі виводу.

Вибери камеру й профіль, близький до її виходу, наприклад 1080p59.94 для джерела 1920 × 1080 при 59,94 FPS. Застосуй джерело. Перевір «Статистику» під час руху до та після відкриття віртуальної камери у клієнті.

- **IN Track** показує налаштовану частоту після @ та кількість отриманих відеокадрів за секунду після /. **IN Video** рахує події показу відеоелемента. Без підтримки прямого читання або в разі помилки студія автоматично переходить на відеоелемент.
- Якщо Track близький до 1 FPS, порівняй з «Рух і номер кадру» до ефіру. За нормальної роботи тесту закрий LazyCue і перевір той самий Blackmagic Design напряму в іншій програмі. Якщо він працює плавно, додай звіт JSON і результати порівняння. Для ручного повернення до старого способу вибери «Захоплення камери → Сумісний» і перезапусти студію.
- Якщо Track і Render стабільні, а Program відстає, перевір «Вивід Program» та звіт JSON. Зміна режиму потребує перезапуску. Лічильник CAM включає повтори. Унікальні кадри відображаються окремо.

## Alpha 2 · Troubleshooting low input FPS

Close Studio and camera clients before upgrading an earlier Alpha in place. Camera capture defaults to Auto, independently of Program output. IN Track measures frames read from the camera stream. IN Video measures presentation callbacks in compatibility mode. Compare the configured rate after @ with observed updates after /. The report includes per-source values under inputs. Check motion before and after opening the virtual camera. If input is slow but the Motion and frame ID source runs smoothly, close Studio and test the device directly. Select Video → Camera capture → Compatibility and restart to use the previous path.

## Встановлення та перший тест

Alpha працює окремо від 2.6.0. Залиш стандартну теку встановлення **LazyCue Studio 3 Alpha**. Кожна версія має власний ярлик, камеру, профіль Electron, правило LAN та дані. На першому запуску можна скопіювати проєкти й медіа з 2.x або, якщо 2.x немає, з 1.x. Зміни копії залишаються в Alpha. Локальні чернетки браузера, паролі, налаштування обладнання й мережі потрібно налаштувати окремо. Для повернення закрий Alpha та вибери у програмі відеозв’язку попередню камеру. Не використовуй один пристрій захоплення або порт LAN у двох студіях одночасно.

1. У «Налаштування → Відео» вибери роздільну здатність і частоту виходу ATEM. Доступні 720p і 1080p з 25, 29,97, 30, 50, 59,94 і 60 FPS. Значення 29,97 і 59,94 відповідають 30000/1001 і 60000/1001. Для зміни профілю зупини CAM, REC і LIVE. Після зміни повторно відкрий камеру у клієнті.
2. До ефіру застосуй тестове джерело «Рух і номер кадру». Переконайся, що лічильники згори й знизу однакові. Увімкни CAM та вибери **LazyCue Virtual Camera 3 Alpha**. У Meet мікрофон вибирається окремо.
3. У «Статистиці» порівняй джерело, частоту перемальовування, Program і кожного клієнта камери. Повтори з відео ATEM, графікою та PiP. Збережи звіти JSON для порівняння однакових сцен. Статичний кадр може відтворюватися багато разів.
4. У разі втрати сигналу можна показувати чорний кадр або заставку. Камера без нових подій кадру понад 2,5 с вважається завислою. Цей поріг не застосовується до нерухомого захоплення екрана. Після фізичного від’єднання підключи пристрій, онови список та знову застосуй джерело.
5. Для REC / LIVE зроби запис оплеску. Якщо звук випереджає рух, задай додатну затримку звуку до 1500 мс. Якщо звук запізнюється, від’ємне значення затримає відео до 120 мс з точністю до кадру. У Meet ця корекція не діє. LIVE отримує запит на порції WebM кожні 250 мс, локальний запис кожну секунду. Фактичний час залежить від кодека та мережі.

## Settings and camera diagnostics

Alpha installs separately. Keep the default folder. It can copy projects and media once from the previous installation. Device, LAN, credential and browser preferences are separate. Close Alpha before switching back to Studio 2. Avoid concurrent use of the same capture device or port.

- Match the output profile to the source. Choose **Motion and frame ID** before a show, apply it on air, start CAM and open **LazyCue Virtual Camera 3 Alpha**. Check the counters at both edges. Reopen the client after a profile change. Try real footage with the same scene and overlays, then compare JSON reports under **Settings → Statistics**.
- DirectShow RGB remains available. Optional NV12 and YUY2 use BT.709 limited range at native HD sizes. DirectShow VideoInfo consumers may assume another matrix. Check the colour chart in the receiver before using YUV. For an unexpected tint, turn off YUV and reopen the camera. Phase adjustment is opt-in and limited to 0.25 ms per fresh frame. Keep it off unless repeated tests show an improvement.
- D3D11 startup checks compare animated markers at four heights. Direct publishing bypasses the main process pixel buffer for camera-only demand. Recording, LAN snapshots and compatibility modes retain a bitmap path. If you see artefacts, turn off direct publish. If needed, choose Compatibility and restart.
- Optional Windows 11 Media Foundation exposes a second, session-only camera. The helper relays NV12 through a per-session local pipe. The first frames compare D3D11 compute and CPU output. Mismatch, slower conversion or unavailable hardware selects CPU. A failed MF startup leaves DirectShow active. Never select a LazyCue camera as its own input.
- A missing signal can display black or a standby slate. After unplugging, refresh sources and reapply the input. Positive REC / LIVE sync delays audio up to 1500 ms. Negative values delay video up to 120 ms, quantized to frames. Use a recorded clap to calibrate. Conferencing apps use their own microphone input.

### Reading the measurements

The graph shows up to 60 one-second intervals. Each camera client has an anonymous ID. Unique FPS counts new publication serials, including new paints of identical pixels. CAM displays the highest client rate. A black count tracks missing frames while the bus is active, including startup. It does not inspect image brightness. Age measures publication to filter acquisition. Readback includes worker scheduling. Render measures CPU submission. GPU process CPU is host CPU usage, not GPU utilization. p50, p95 and maximum describe samples polled at 50 ms intervals. No metric implies glass-to-glass latency or automatic A/V drift correction.

### Validation and rollback

- Run npm test, npm run check, the compositor and video editor browser tests, and the Windows workflow. The Windows lane exercises concurrent readers, WARP, a DirectShow loopback, packaging, installation and removal. WARP validates shader output on a software device.
- Optional real-time endurance test on a dedicated Windows PC with Alpha installed and all camera clients closed. Run the command below in PowerShell. The test uses temporary projects, puts a moving pattern on the Alpha camera at 720p25, and samples delivery every five seconds. Inspect the log for stalls and memory growth. Also test a 90-minute real session with ATEM, overlays, recording and a separate Meet receiver at the target profile. Compare audio alignment near the beginning and end.
- Before promoting a release, confirm direct publishing on physical hardware, Windows 11 MF activation/removal, actual YUV negotiation, multi-client behaviour, colour, long-session memory and lip sync. Remove only Alpha to roll back. Its data is in %LOCALAPPDATA%\LazyCueStudio3Alpha\Data.

```powershell
& "$env:ProgramFiles\LazyCue Studio 3 Alpha\LazyCue.exe" --studio-test --soak-90
Get-Content "$env:TEMP\LazyCue-3-soak.log" -Wait
```

The optional MF component adapts the [Microsoft Windows-Camera sample](https://github.com/microsoft/Windows-Camera/tree/626f8b19c5f367602f2e89c6b314573d3776c9df/Samples/VirtualCamera) under MIT. The installer carries the modified source and license. The source revision and WIL version are pinned in studio2/mf/build.ps1.

---

## Архів версій 2.x / Studio 2.x history

# LazyCue Studio 2.6.0 · Windows x64

## Прискорення Program у Windows

У «Налаштування → Відео → Вивід Program» доступні два режими. Зміни зберігаються на цьому ПК і діють після перезапуску студії.

- **Авто** перевіряє Direct3D 11 на тестовому зображенні. Якщо драйвер і відеоадаптер підтримують передачу спільних текстур, Program отримує кадр через GPU. Якщо запуск перевірки було перервано, діє сумісний режим. Щоб повторити перевірку, збережи «Сумісний», потім «Авто» та перезапусти застосунок.
- **Сумісний** залишає передачу через растрові кадри, як у 2.5.0. Вибери його, якщо бачиш артефакти чи проблеми з відеодрайвером.

Рядок статистики показує активний спосіб передачі. **D3D11 · GPU** означає спільні текстури для Program. **D3D11 · BGRA** означає резервну передачу пікселів на панель. **capturePage** використовується, якщо зчитування через D3D11 недоступне під час роботи. Пропуски зчитування GPU рахуються окремо від пропусків монітора.

Віртуальна камера зберігає сумісність із RGB. За потреби камера й запис використовують один результат зчитування кадру з відеопам’яті. Для порівняння режимів залиш незмінними профіль, джерело, сцену та клієнт камери. Порівняй IN, Program, CAM і навантаження CPU під час руху. Внутрішній час Program не показує повну затримку від об’єктива до екрана.

## Program acceleration on Windows

Settings → Video → Program output takes effect on restart. Auto checks Direct3D 11 with a known colour pattern before starting the studio. Compatibility uses the 2.5.0 bitmap transport. After an interrupted probe, select Compatibility and then Auto and restart to retry.

**D3D11 · GPU** shares the final texture with Program. **D3D11 · BGRA** uses the bitmap fallback for the panel. **capturePage** indicates a readback fallback. Virtual camera and recording share on-demand readback from a separate worker. Camera output remains RGB. The GPU readback skip count is separate from monitor skips. Compare modes with the same profile, source, motion and camera client. Panel timing excludes acquisition and physical display latency.

The Windows build uses the [Electron shared texture API](https://www.electronjs.org/docs/latest/api/shared-texture) and [ID3D11Device1::OpenSharedResource1](https://learn.microsoft.com/en-us/windows/win32/api/d3d11_1/nf-d3d11_1-id3d11device1-opensharedresource1). A worker matches the adapter by LUID and reuses a staging texture. For validation run npm test, test/video-editor-smoke.mjs and the Windows workflow. WARP tests cover pitch, channel order and profile changes. A real GPU and capture device are required for hardware latency measurements.

## 2.5.0 · Плавність Program і «Репетиції»

- Знято обмеження 10 FPS для обох локальних моніторів. Program одразу отримує готові кадри з графікою. Якщо панель зайнята, проміжні кадри пропускаються. Картинка підлаштовується під розмір вікна до 1280 пікселів завширшки. Роздільна здатність камери та запису визначається окремо профілем.
- «Репетиція» отримує відеокадри напряму з композитора. Чернетка залишається окремою від ефіру. JPEG формується лише за запитом віддаленого клієнта.
- У «Налаштування → Відео» показано частоту оновлення Program, середній та піковий час від готовності кадру до підтвердження малювання, кількість замінених кадрів за інтервал. Цей час не охоплює затримку камери, сканування дисплея чи передачу через Meet. На статичному кадрі нових оновлень може не бути.
- Для перевірки вибери профіль відповідно до джерела й подивись на рух у Program спочатку без відеодзвінка, потім з відкритою віртуальною камерою. Порівняй IN, Program і CAM.

## Program and Rehearsal monitors

- Removed the local 10 FPS cap and JPEG polling. Program receives complete paints including overlays. A single outstanding frame bounds the queue. Monitor width follows its viewport up to 1280 pixels independently of the camera and recording profile.
- Rehearsal uses a direct renderer channel for clean video or the draft scene. Remote operator snapshots are encoded on demand.
- Settings → Video displays Program updates per second, mean and peak time from paint to canvas acknowledgement and superseded frames per interval. Static content may generate no updates. These statistics exclude camera acquisition, display scanout and call latency. Compare IN, Program and CAM during motion with one camera client.

## 2.4.0 · Віртуальна камера та плавність відео

- Камера читає останній готовий кадр зі спільної пам’яті за власним таймером. Прибрано обмін запитами з Sender.exe і проміжну конвертацію кольорів.
- У 720p Program працює одразу на полотні 1280 × 720. Під час зміни профілю програма запитує в активних джерел нові розмір та частоту кадрів. Координати відеосцен збережено.
- Яскравість, контраст і насиченість активного окремого джерела змінюються в ефірі одразу. У відеосценах використовуй параметри шарів.
- Відкрий «Налаштування → Відео». IN показує розмір, заявлену частоту та кількість викликів за новими кадрами за секунду. CAM показує розмір і цільову частоту клієнта з урахуванням профілю та фактичний темп видачі DirectShow. Лічильники сумуються для всіх клієнтів. Повтори на статичному зображенні нормальні.
- Для першої перевірки зупини CAM і REC / LIVE, вибери 720p25 для входу 25/50 або 720p30 для 30/60, застосуй профіль, запусти CAM та знову відкрий камеру у браузері. Перевір рух. Затримка до екрана співрозмовника залежить і від обладнання, браузера та зв’язку.

## Virtual camera and video pacing

- Independently paced DirectShow reads the latest complete BGRA frame from three shared slots. No per-frame pipe handshake, intermediate RGBA conversion or external OBS installation.
- The profile sets capture preferences and actual Program dimensions. 720p now composites at 1280 × 720. Scene coordinates remain unchanged. Active single-source corrections are live. Scene layers retain their own adjustments.
- Settings → Video shows the input track rate and observed video callbacks, client dimensions and effective target, actual aggregate camera deliveries, missed deadlines and repeats. Static repeats are expected. For comparison, use one client and reopen it after changing profiles. Counts do not measure end-to-end delay.

Implementation reference: [OBS virtual camera shared queue](https://github.com/obsproject/obs-studio/blob/8057a2e642bd3700d3ace9dce987e12d3c99b0b8/plugins/win-dshow/shared-memory-queue.c). LazyCue has its own BGRA publisher and DirectShow reader. The per-slot lock protects complete frames. The writer skips busy slots. After a stall the reader resets its deadline. An expired publisher produces black. Client format reflects the last reader. The counter for missed frames includes failed writes and missed output periods.

## 2.3.0

## Налаштування студії

- **Відео**. Вибери камеру, екран або вікно. Налаштуй яскравість, контраст і насиченість. «Застосувати в ефірі» виводить вибране джерело з корекцією. LUT застосовується одразу. Тут також доступні профіль кадру, моніторинг і формат графіки. Для LIVE та експорту MP4 залиш матрицю входу WebM у режимі «Автоматично», якщо немає підстав вручну задати BT.601 або BT.709. Вихід H.264 залишається BT.709, віртуальна камера передає RGB.
- **Аудіо**. Входи A/B, рівні, затримка, буфер, канали, бітрейт Opus. «Перевірити рівні» вмикає вимірювання піків dBFS без запису та звуку в динаміках. Вихід із вкладки завершує тест. У Meet мікрофон обери окремо.
- **Запис і трансляція**. Папка зберігається на цьому ПК. Можна змінити якість WebM, обрати GPU, енкодер та адресу LIVE, експортувати останній запис у MP4. REC угорі запускає або зупиняє запис. Для зупинки REC + LIVE також використовуй кнопку вгорі.
- **Кадр у кадрі**. Обери іншу камеру, кут і ширину, натисни «Застосувати в ефірі». Ці параметри стосуються простого джерела. Відеосцени мають власні шари.
- **Підключення**. Увімкни LAN, вибери IP для посилань і QR, перевір доступність через /api/health з телефона. Вибір адаптера змінює посилання, сервер слухає всі IPv4-інтерфейси. «Перевірити LAN» показує результат на ПК, профіль Windows та порт правила інсталятора, якщо ці дані доступні. Знак ? означає, що даних немає. Стандартний TCP-порт 3000 можна змінити перед стартом. Після зміни натисни «Узгодити порт із брандмауером» та підтвердь дію в Windows. Потрібне правило інсталятора для приватної мережі та локальної підмережі. Після оновлення інсталятора перевір порт повторно. Кожне QR-запрошення та відповідний PIN дають один вхід оператора протягом двох хвилин.

У Quick Control натисни «Налаштувати», щоб змінити сітку чи додати кнопки. Медіатека і проєкти використовують вбудоване вікно введення. Перейменування зберігає адресу медіа та прив’язки.

## Studio settings

- **Video** combines inputs, colour controls, output profiles, graphics canvas and performance readings. Apply the selected source to Program to use the adjustments. LUT changes take effect immediately. Automatic WebM matrix detection can be overridden with BT.601 or BT.709 for H.264 encoding. LIVE and MP4 stay BT.709. Virtual camera output is RGB.
- **Audio** includes inputs, gain, delay, buffer, channels, Opus rate and peak meters. Test levels without recording or speaker playback. Leaving the tab ends the test. Meet has its own microphone selection.
- **Record & stream** includes a local folder picker, WebM bitrate, GPU, LIVE destination, encoder and MP4 export. Use the top REC button to start recording or stop REC / LIVE.
- **Picture in picture** controls the inset camera, corner and width. Apply on air to update the simple input. Video scenes keep their own layers.
- **Connections** includes device and LAN controls. Set a port before starting LAN, select the address for links and QR, then check /api/health from your phone. The server listens on all IPv4 interfaces. Local diagnostics report Windows profile and installer port when available. After changing port, update the installer rule with administrator confirmation. Private networks and LocalSubnet only. Check again after reinstalling. Each QR and PIN pair grants one operator sign-in within two minutes.

Use Configure to edit the Quick Control grid. Media and project naming now use an in-app dialog. Renaming keeps media URLs and bindings intact.

## Історія попередніх версій / Previous releases


## 2.2.4 · Камера та обладнання

- Фільтр DirectShow усереднює пікселі за площею, коли клієнт запитує менший кадр RGB24 або RGB32. Виправлено правий край. Масштаб 1:1 не змінено.
- ⚠ біля IN означає менший розмір або нижчу заявлену частоту джерела відносно профілю. Для PiP це може бути нормально. Автоматичного перемикання джерела немає.
- У «Підключеннях» додано окремі повідомлення для запуску процесу, UDP, USB HID, синхронізації та MIDI. Для ATEM одинична помилка розбору стану не завершує сеанс. Для RØDE уточнено вибір інтерфейсу USB 1.
- Збірка перевіряє імітацію ATEM на локальному UDP-порту та завантаження модулів RØDE без фізичних пультів.

## 2.2.4 · Camera and hardware

- DirectShow area downscaling for RGB24/32, corrected right boundary, unchanged 1:1 path. ⚠ marks input dimensions or reported rate below the output profile, including small PiP sources.
- Separate worker, UDP, USB HID, sync and MIDI errors. ATEM state parsing warnings no longer terminate the session. More precise selection of the USB 1 control collection.
- Windows tests use an ATEM loopback fixture, HID enumeration and MIDI module loading. Physical devices require on-site verification.

## 2.2.3 · Профілі та колір

- У «Налаштування → Відео» обери 720p або 1080p з 25, 30, 50 чи 60 FPS. Зупини CAM та REC / LIVE перед застосуванням. Профіль зберігається локально.
- Розмір Program залежить від профілю. Координати шарів залишаються у просторі 1920 × 1080. Для перевірки рівнів вибери тестову шкалу.
- Віртуальна камера отримує RGB з полотна sRGB. LIVE передає H.264 у BT.709 з телевізійним діапазоном. Для WebM із міткою BT.709 матриця зберігається. Для непозначеного VP8 використано припущення BT.601 limited за результатами тестів Chromium.
- Після завершення REC натисни «Створити MP4 · BT.709» у «Звук / PiP» до наступного запису. FFmpeg перекодує останній запис у H.264 з AAC за наявності звуку. Копія .bt709.mp4 створюється поруч із WebM. Дочекайся появи шляху до файлу перед закриттям студії.

## 2.2.3 · Profiles and colour

- Stop CAM and REC / LIVE, then use Settings → Video to select 720p or 1080p at 25/30/50/60 fps. The selection persists locally. Default is 1080p30. Actual rates depend on inputs, hardware and client negotiation.
- Program uses the selected dimensions. Overlay coordinates remain independent. Use the colour and grey chart source to examine levels.
- The camera receives RGB from sRGB canvases. LIVE targets limited-range BT.709 H.264. Tagged BT.709 matrices are preserved. Untagged Chromium VP8 is treated as limited-range BT.601 based on software-renderer tests.
- After REC use Audio / PiP → Export MP4 · BT.709 before starting another recording. FFmpeg transcodes the last recording into a separate H.264 MP4 beside the original WebM with AAC when audio is present. Wait for the output path before exiting.

## 2.2.2 · DirectShow

- Профіль обмежує частоту видачі. Лічильник повторів скидається при старті CAM.
- The profile limits delivery. Repeats reset on camera start.

## 2.2.1 · Якість відео й звуку

- У «Звук / PiP» перед REC обери запит Mono або Stereo, режим буфера та цільові бітрейти. Типові налаштування — Stereo, збалансований буфер, Opus 192 кбіт/с і VP8 8 Мбіт/с. Для деталізованого запису доступні 12 та 16 Мбіт/с. Більші значення збільшують розмір файлу й можуть підвищити навантаження. LIVE використовує AAC 192 кбіт/с.
- Під час REC / REC + LIVE індикатори A і B показують піки після підсилення. Наведи курсор, щоб побачити частоту й кількість каналів, які повідомив вхід. Запит 48 кГц і стерео не гарантує підтримки пристроєм. OUT показує суму після стереолімітера до кодування. LIM показує зниження рівня. Стеля −2 dBFS стосується піків відліків, не міжсемплових піків або декодованого файлу. Якщо LIM спрацьовує постійно, зменш підсилення.
- Віртуальна камера передає лише відео. У Meet вибери Blackmagic або інший мікрофон окремо. Регулятор затримки REC / LIVE, рівні та лімітер не змінюють цей мікрофон. Для перевірки синхронізації запиши плескання на стороні учасника та порівняй звук із моментом контакту долонь.
- IN показує розміри й заявлену частоту активних відеовходів. CAM показує відповіді на запити DirectShow, включно з повторами. Після стартового кадру без запиту повні кадри не передаються. Програма використовує події декодованих кадрів із резервним таймером, sRGB і високоякісне масштабування. Вихід залишається 1080p30.

## 2.2.1 · Video and audio quality

- In Audio / PiP choose a mono or stereo input preference, audio buffer and target rates before recording. Defaults are stereo, balanced, Opus 192 kbps and VP8 8 Mbps. Optional VP8 12/16 Mbps increases disk use and may cost more CPU. LIVE targets AAC 192 kbps.
- During REC / REC + LIVE, A and B show post-gain peaks. Hover for reported input sample rate and channel count. The 48 kHz stereo request is best effort. OUT measures the mix after the stereo-linked limiter, before encoding. The −2 dBFS sample ceiling does not guarantee true peaks or decoded levels. Reduce gain if LIM shows sustained reduction.
- The virtual camera carries video only. Choose Blackmagic or another microphone in Meet. Recording delay and protection do not affect that microphone. Check lip sync with a clap recorded on a receiving device.
- IN shows active input sizes and reported rates. CAM counts DirectShow deliveries including repeats. After initialization full frames travel on demand. Video uses decoded frame callbacks with a timer fallback, sRGB and high-quality scaling. Output remains 1080p30.

## 2.2.0 · Відеосцени

1. На студійному ПК відкрий **Сцени → + Відеосцена**. Введи назву. Додай камеру, USB-вихід ATEM, вікно, дисплей, чорний кадр або тестовий сигнал. Перше джерело займає весь кадр, наступні з’являються внизу праворуч. Кількість шарів залежить від ресурсів ПК.
2. У «Репетиції» перетягуй шар або змінюй розмір за нижній правий кут. Точні координати задаються в пікселях полотна 1920 × 1080. Обертання задається в градусах, обрізання з кожного боку у відсотках. Доступні прозорість, яскравість, контраст, насиченість і розмиття.
3. Стрілки змінюють порядок. Однакова назва групи дає змогу рухати шари разом. Закріплений учасник блокує спільний рух. Щоб змінити недоступний вхід, обери шар, онови список джерел, вибери новий вхід та натисни «Замінити».
4. Обери склейку, згасання або шторку. **Зберегти** оновлює проєкт. **В ефір** перемикає тільки відео. Графічні сцени, титри, таймери та звук керуються окремо. Під час переходу попередній кадр фіксується. Після перемикання можна продовжувати редагування у «Репетиції».
5. У **Quick Control → Налаштувати → + Кнопка → Відеосцена** признач збережену сцену. Оператор у LAN отримує назви й ідентифікатори сцен. Дозвіл на показ екрана або вікна діє до закриття програми. Після перезапуску відкрий таку сцену на ПК та перевір джерела перед керуванням з телефона. Видалення сцени потребує перепризначення її кнопок.

## 2.2.0 · Video scenes

1. In **Scenes → + Video scene**, name a scene and add cameras, ATEM USB video, windows, displays, black or bars. The first layer fills the frame. Additional layers start at the bottom right. Capacity depends on hardware.
2. Drag layers in Rehearsal or resize with the bottom-right handle. Set coordinates in 1920 × 1080 pixels, rotation in degrees and crop percentages. Adjust opacity, brightness, contrast, saturation and blur.
3. Reorder with arrows. Matching group names link movement. A locked member prevents group movement. Refresh and use Replace to rebind a missing source.
4. Choose Cut, Fade or Wipe. **Save** updates the project. **Take** changes the live video independently of graphics and audio. Transitions use a snapshot of the outgoing frame. Subsequent edits stay in Rehearsal.
5. Assign a saved video scene in **Quick Control → + Button → Video scene**. Remote controls receive scene names and IDs. Display permissions last until exit. Reopen and check display scenes on the PC after restarting. Reassign pads if their scene was deleted.

## 2.1.0 · Відеорушій

- У **Звук / PiP** залиш увімкненим «GPU для кадрів REC». WebGL 2 перетворює кольори кадру для запису. Якщо цей режим недоступний під час запуску, програма використовує Canvas 2D. У разі втрати контексту GPU під час запису вимкни цю опцію та перезапусти запис.
- **LIVE · H.264** діє лише для REC + LIVE. «Авто» перевіряє AMD AMF, NVIDIA NVENC та Intel Quick Sync по черзі на трьох кадрах 1080p. Ручний вибір перевіряє один пристрій. Якщо перевірка не пройшла, запускається x264 на CPU. Під час ефіру автоматичного перемикання немає. Локальний файл залишається WebM VP8 з опційним звуком Opus.
- У тому ж меню видно загальне завантаження CPU, частоту передавання кадрів на віртуальну камеру та запис, активний режим і кодувальник. Пропуски за час роботи програми оцінюються за затримками таймера та зайнятістю виходів. Ці показники не вимірюють приймання в Meet чи на сервері трансляції.
- Незмінний кадр повторно використовується для запису.

## 2.1.0 · Video engine

- **Audio / PiP** enables WebGL 2 channel conversion for REC with Canvas 2D fallback at startup. If the GPU context is lost, disable GPU for REC frames and restart recording.
- **LIVE · H.264** applies to REC + LIVE only. Auto tests AMD AMF, NVIDIA NVENC and Intel Quick Sync with three 1080p frames. Manual selection tests only that backend. Failed preflight falls back to CPU x264. No mid-stream switching. Local recording remains WebM VP8 with optional Opus.
- The panel shows system CPU, camera and recording delivery FPS, rendering mode and LIVE encoder. Missed output slots are estimates since launch based on timer delays and backpressure, not receiver statistics.
- Recording reuses unchanged frames.

**2.0.5 · Запис і трансляція**

- Поки відкривається файл або підключається мікрофон, старт можна скасувати. Порожній файл буде видалено.
- FFmpeg запускається після першого успішного запису відеоданих на диск. Якщо мережа відстає, черга обмежена 16 МіБ. Після переповнення або 15 секунд очікування звільнення буфера трансляція зупиняється, а локальний запис триває.
- У «Звук / PiP» з’являється причина збою без виведення адреси трансляції або ключа з журналу FFmpeg. Після зупинки перевір шлях до файлу. Якщо сталася помилка диска, файл може бути неповним.

**2.0.5 · Recording and streaming**

- Cancel startup while opening the file or waiting for microphone access. Empty recordings are removed.
- Streaming starts after the first successful local write. If the 16 MiB queue fills or the encoder input stalls for 15 seconds, streaming stops and local recording continues.
- Audio / PiP shows a diagnostic category without raw FFmpeg output. Check the saved path after stopping. Disk failures may leave a partial file.

**2.0.4** · Адреси LAN, QR, PIN і код оператора видно лише у вкладці «Підключення» з увімкненим LAN. Перемикання вкладок залишає підключення активним.

LAN addresses, QR, PIN and operator code appear only in Connections while LAN is enabled. Switching tabs keeps remote sessions active.

**2.0.3 · LAN**. Під час оновлення залиш позначку доступу для приватної мережі Windows, якщо потрібен телефон. Правило дозволяє вхід до LazyCue.exe на TCP 3000 лише з локальної підмережі у профілі Private. Зняття позначки під час оновлення або видалення програми прибирає це правило.

Увімкни «Оператор / телефон», відкрий «Підключення» й натисни «QR + PIN для телефона» біля адреси Wi-Fi ноутбука. Відскануй QR або відкрий адресу й введи PIN. Одне запрошення на пристрій, 2 хвилини. Нове запрошення скасовує попереднє невикористане. Підключені пристрої залишаються онлайн. Не показуй QR або PIN в ефірі. Вони дають повні права оператора.

Якщо немає сторінки входу, відкрий на телефоні наведену адресу /api/health через HTTP. Очікується JSON з ok=true. Якщо відповіді немає, перевір спільну приватну мережу без ізоляції клієнтів, чи не використовується гостьовий Wi-Fi або VPN і чи немає блокування програмою захисту. Не вимикай брандмауер.

**2.0.3 · LAN**. The installer offers an inbound Private-profile rule scoped to LazyCue.exe, TCP 3000 and the local subnet. Deselect on upgrade or uninstall to remove it. Enable LAN and open Connections. Generate a new QR + PIN per phone using the laptop Wi-Fi address. Each grants full operator rights once for two minutes. Keep it off air. If unreachable, check /api/health on the phone, network profile, guest Wi-Fi and client isolation.

**2.0.2** · Інсталятор більше не запускає студію автоматично. Збережи роботу та закрий LazyCue і програми, що використовують камеру, звичайним способом. Після завершення відкрий LazyCue Studio 2 через «Пуск». Якщо після помилки CallSpawnServer у 2.0.1 програма та камера працюють, можна залишити цю версію.

**2.0.2** · Setup no longer launches Studio or restarts closed applications. Close Studio and camera clients normally before updating. Open LazyCue Studio 2 from Start after setup. A working 2.0.1 installation does not need reinstallation.



[Українська](#uk) · [English](#en) · [Windows builds](https://github.com/deafinicio/LazyCue/releases/tag/v2.6.0)

<a id="uk"></a>

## Перший запуск

Завантаж LazyCue-Studio-2.6.0-x64.exe зі сторінки релізу v2.6.0. Закрий програми, що використовують камеру. Запусти EXE з правами адміністратора. Підпису видавця ще немає. Під час установлення реєструється окремий 64-бітний фільтр DirectShow **LazyCue Virtual Camera**. Системний компонент OBS не потрібен.

Застосунок працює поруч із 1.x і зберігає дані в %LOCALAPPDATA%\LazyCueStudio2\Data. За першого запуску, якщо знайдено збережений проєкт у %LOCALAPPDATA%\OverlayStudio\Data, можна скопіювати його разом з архівом проєктів, медіа й даними голосувань. Перед цим збережи чернетки й закрий стару програму. Копіювання потребує додаткового місця. Коди доступу, автоматичні підключення, стан браузера та його локальні чернетки залишаються в 1.x. Якщо обрано чистий старт, повторний запуск не замінить дані.

### Від ATEM до Meet

1. Підключи ATEM Mini Pro ISO до комп’ютера через USB-C. Залиш монітор на HDMI Out. Ethernet використовуй для керування мікшером у «Підключеннях». Додаткова карта захвату для програмного сигналу не потрібна.
2. Запусти **LazyCue Studio 2**. У «Налаштування → Відео» вибери відеопристрій ATEM, вікно або екран. Кнопка ↻ оновлює список. **Застосувати в ефірі →** змінює відео одразу, зокрема під час запису. Початкове джерело — кольорова тестова таблиця. Для презентації з цього ж ПК краще захоплювати окреме вікно. Спільний екран може показати панель і сповіщення.
3. **Кадр у кадрі** дозволяє додати іншу камеру у вибраний кут, вибрати Cut або Fade (400 чи 900 мс). Для застосування натисни **Застосувати в ефірі →**. Для двох ракурсів одного ATEM використовуй його власний PiP. USB дає один зведений сигнал.
4. У «Репетиції» видно поточне відео під чернеткою графіки. Відкрий «Ефекти» і постав стрілку на слайді. Перевір, що вона з’являється в **Program** тільки після команди показу. Заставка на весь екран перекриває камеру. «Зняти все» прибирає графіку, відеоджерело працює далі.
5. Натисни **Віртуальна камера**. У Meet вибери **LazyCue Virtual Camera** та окремо мікрофон RØDECaster або аудіовхід ATEM. Перевір зображення й синхронізацію на другому пристрої з вимкненим мікрофоном. Program показує кадр до передавання у Meet.
6. **REC** пише Program у WebM у вибраній папці (типово «Відео»). Якщо є вхід Blackmagic, його буде вибрано автоматично до першої ручної зміни. Аудіовхід вибирається до старту в **Аудіо**. Повторне натискання завершує файл і показує шлях. Звук кліпів, системний звук і мікрофон автоматично не змішуються. Віртуальна камера передає тільки відео.
7. Заверши запис, зупини камеру. Якщо джерело зникло, перевір кабель і вибери вхід повторно. Для відкату закрий Studio 2, видали її через «Установлені програми» і запусти 1.x з попередніми налаштуваннями. Видалення знімає реєстрацію камери. Особисті дані залишаються окремо.

### Оператор і Quick Control

Мережевий порт під час звичайного запуску закритий. Для роботи з іншого пристрою натисни **Підключення → Увімкнути LAN** на студійному ПК. Вибери адресу потрібного адаптера та передай код довіреному оператору. Для телефона або планшета є окрема адреса Quick Control. Код надає повний доступ оператора. Спрощена панель не обмежує права. Студійні джерела, камера й REC керуються на головному ПК.

Доступ використовує HTTP на вибраному порту (типово 3000) на всіх IPv4-інтерфейсах. Використовуй довірену приватну мережу. Не відкривай порт в інтернет. Голосування з інших пристроїв також потребує мережі. Учасникам передавай лише посилання голосування. **Вимкнути LAN** розриває мережеві сесії. Локальна панель продовжує роботу.

### Режими роботи й обмеження

Типовий профіль 1080p30. Розмір макета графіки не підвищує роздільну здатність відео. Прев’ю зменшені для економії ресурсів. Плавний перехід використовує останній кадр попереднього джерела. Збережені сцени містять графіку. Після запуску відеовхід слід обрати вручну. Команди, які керували самим OBS, не мають вбудованого відповідника. Віртуальний мікрофон і плагіни OBS не підтримуються.

- У «Аудіо» обери мікрофон A та за потреби другий вхід B. Ручний вибір A зберігається, включно з вимкненням. За відсутності збереженого пристрою вибери інший. Перед REC перевір обидва входи. Регулятори A/B задають підсилення, Delay додає затримку звуку до 1500 мс. Ці параметри діють на запис і трансляцію. У Meet обери Blackmagic Design або інший мікрофон окремо.
- LUT приймає 3D .cube з сіткою 2–65 і діапазоном 0–1. Потрібен WebGL 2. Корекція стосується основного відео, графіка та PiP зберігають свої кольори.
- Для передавання введи повну адресу RTMP, RTMPS або SRT у режимі caller. Натисни REC + LIVE. Локальний запис зберігається паралельно. Для зупинки натисни ■ REC. Перевір приймання на сервісі. Адреса з ключем потрапляє до командного рядка FFmpeg і може бути видимою локальним адміністраторам. Ключ у проєкті не зберігається. Під час трансляції заклади ресурс CPU на додаткове кодування H.264 і місце для WebM.

Перед робочим ефіром проведи окрему репетицію на своєму обладнанні. Перевір 90 хвилин роботи, синхронізацію на початку й наприкінці, живий слайд з анотаціями, перепідключення USB, втрату LAN, керування ATEM і запис із потрібним мікрофоном. Автоматична перевірка на Windows використовує тестове зображення й локального споживача DirectShow.

<a id="en"></a>

## Windows desktop quick start

Download the EXE from Releases and run the unsigned installer as administrator. It registers a separate x64 DirectShow camera. A first-run prompt can copy saved 1.x projects, library and ballots to %LOCALAPPDATA%\LazyCueStudio2\Data. Close 1.x and save browser drafts first. No passwords or hardware startup preferences are imported. To roll back, close and uninstall Studio 2, then reopen 1.x.

Select a USB camera, display or window and press **Take**. Start with bars, then try an ATEM program feed over USB. Ethernet controls the switcher. **Audio** and **Picture in picture** offer a second camera, Cut or a frozen-frame fade, and a recording input. Rehearse graphics over clean video. Program shows the result. Start **Virtual camera**, select **LazyCue Virtual Camera** in Meet and select audio separately. **REC** writes WebM to Videos, using Blackmagic when available until you select an input or disable A. Audio from clips is not mixed into the recording.

**Connections → Start LAN** enables HTTP on the selected port (default 3000). Use the separate Quick Control URL for mobile. Both interfaces have operator privileges. Use a trusted private network. Share only voting links with the audience. Disabling LAN revokes remote sessions. Physical hardware, conferencing compatibility and long-running A/V sync require a separate rehearsal.

## Architecture and build

- Electron hosts two sandboxed renderers. The offscreen renderer captures sources and composes video beneath the existing graphic layers. Only Program reaches the camera or WebM encoder. A bounded recording path drops frames under load. The local UI uses the existing HTTP handlers over in-memory duplex streams. A separate listening socket exists only in LAN mode.
- The native publisher shares top-down BGRA. The camera outputs bottom-up BGR24 or BGRA32. The build compiles a pinned [UnityCapture](https://github.com/schellingb/UnityCapture/tree/3ed54c325e0ad71afcf4f246c07e5e17b3d7f2d2) DirectShow filter with private class IDs, device name and shared-object names. Modified filter sources and notices ship in the camera directory. Electron notices ship alongside the runtime.
- Use Node 24, Windows x64, Visual Studio 2022 C++ tools and Inno Setup 6. From a clean checkout in an x64 Developer PowerShell 7 session run npm ci --ignore-scripts, npm run check, npm test, ./studio2/camera.ps1 and ./studio2/build.ps1, then compile studio2/setup.iss. Use a disposable machine for the device tests. See [.github/workflows/studio2.yml](.github/workflows/studio2.yml). The root npm start, Pages demo and legacy Windows manager remain the 1.x entry points.
- Output defaults to 1080p30. Load a 3D .cube LUT (2–65, normalized domain, WebGL 2) for the main video. Use inputs A/B with gain and shared audio delay. REC + LIVE sends the local WebM through the bundled [FFmpeg build](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) as H.264/AAC over RTMP(S) or SRT caller. Stop using REC. Verify reception at the destination. The URL is visible in the local encoder process arguments. OBS plugins and virtual microphone are unsupported.
