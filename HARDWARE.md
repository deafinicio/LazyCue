# LazyCue · Local buttons / Локальні кнопки

Studio 2 · [Камера, ATEM, звук / camera, ATEM and audio](STUDIO2.md). HTTP / WebSocket only while LAN is on. Ключ локальних кнопок Studio 2 зберігається у %LOCALAPPDATA%\LazyCueStudio2\Data\deck.key.

**Stream Deck** → System → Hotkey. Match a Quick Control shortcut and focus LazyCue. MIDI Note On and nonzero CC trigger on the rising edge. Release with Note Off or CC 0. Web MIDI needs a compatible browser on localhost or HTTPS.

Для Stream Deck задайте ту саму комбінацію в Hotkey, що й у Quick Control. Вікно студії має бути активним. MIDI спрацьовує при натисканні. Відпустіть кнопку перед повтором. Для фонового керування з цього ж ПК можна надіслати запит із Companion або іншого клієнта.

## Local HTTP and WebSocket

Use a non-browser client on the server PC. Authentication uses the separate local key in `%LOCALAPPDATA%\OverlayStudio\Data\deck.key` (source build `data/deck.key`). Keep this file private. These commands execute the current numbered button immediately, including clearing output or recalling a scene. Button numbers start at 1. Update the port if needed.

Для запиту потрібен окремий ключ із файлу deck.key. Використовуйте лише локально, не публікуйте ключ. Нумерація кнопок починається з 1. Команди виконуються відразу, без підтвердження. Приклад запускає кнопку 3.

```powershell
$deckKey = (Get-Content -Raw "$env:LOCALAPPDATA\OverlayStudio\Data\deck.key").Trim()
Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/deck' -Method Post -Headers @{ Authorization = "Bearer $deckKey" } -ContentType 'application/json' -Body '{"pad":3}'
```

For Companion HTTP actions use POST, the same header and the JSON body above. For a WebSocket client use `ws://127.0.0.1:3000/api/deck` with the Authorization header on upgrade and send `{"pad":3}`. Browser Origin requests are excluded from hardware access. The Windows package includes ws. Install the dependencies when running from source.

## Unity 1.8.0 · Перевірка обладнання / Hardware checks

| З’єднання / Link | Призначення / Role | Перевірка / Check |
| --- | --- | --- |
| ATEM Mini Pro ISO · Ethernet | Команди, PGM і PVW, tally / commands and feedback | Змініть Preview на пульті й у браузері / switch Preview from both sides |
| ATEM USB-C → OBS | Поточний відеосигнал / current program feed | Перевірте кадр у OBS / verify framing in OBS |
| ATEM HDMI OUT | Фізичний Multiview / external Multiview | Залиште на моніторі / leave the monitor connected |
| OBS WebSocket | Кадри сцен і команди медіа / snapshots and audio commands | Порівняйте слайд і стрілку / align a marker on a slide |
| RØDECaster Pro II · USB 1 | HID Custom або MIDI / HID Custom or MIDI | Звірте вихід і канал до розблокування / check output and channel before unlocking |

**Рівень звуку.** У режимі HID головні фейдери доступні для читання. Кнопка M вимикає весь канал. Окреме вимкнення Custom діє лише на вибраний вихід. Щоб зберегти аудіопресет, розгорніть маршрутизацію і натисніть **Зберегти підмікс як кнопку**. Пресет містить рівень і стан вимкнення видимих доступних каналів Custom. Після зміни джерела або прив’язки повторно перевірте канал. Після збою посеред відновлення перевірте кожен канал окремо.

**Audio.** HID main levels are read-only. M mutes the entire strip, while send mute only affects the selected Custom output. Use **Save submix as pad** to snapshot visible writable sends. A recall does not change physical faders, routing, links or channel mutes. Inspect every send after a partial failure.

**Доступ.** QR-код відкриває операторський пульт у LAN. Використовуйте код оператора у спільній мережі. Перевіряйте команди запису та стримінгу на окремому тестовому призначенні. Перед записом ATEM перевірте фізичний носій. Якщо порт USB-C зайнятий відеосигналом на ПК, підключення диска потребує зміни схеми.

**Access.** The remote QR grants no credentials. Anyone signed in as operator can run shared pads. Test record and stream actions only with storage and a private destination you have verified. The branch does not reroute HDMI or require another capture card. See [Unity](UNITY.md) for the rehearsal sequence.

## Studio 2.2.4 · Діагностика / Diagnostics

- ATEM Mini Pro ISO. Перевірте поточну IPv4 у Setup. Поза ефіром перевірте з’єднання ATEM Software Control через Ethernet, від’єднавши USB від ATEM. Для керування LazyCue використовується UDP 9910. Сервер оператора TCP 3000 можна залишити вимкненим.
- RØDECaster Pro II. З’єднайте USB 1 з ПК кабелем даних. Поява аудіовходу не підтверджує наявність керування HID. Закрийте інші програми керування, повторіть підключення. MIDI є окремим режимом без зворотного зв’язку. Після з’єднання керування залишається заблокованим до явного розблокування.
- Якщо помилка повторюється, збережіть текст зі вкладки «Підключення» та відповідні рядки з %LOCALAPPDATA%\LazyCueStudio2\Data\diagnostics.log.
- Check the ATEM IPv4 address and test Ethernet separately from USB. ATEM uses UDP 9910 independently of the operator server. Use USB 1 for RØDE control, close other control apps and check the exact error. Audio detection alone does not verify HID. MIDI has no return state.

## Studio 2.3.0 · LAN

У «Налаштування → Підключення» вибери порт TCP 1024–65535 та увімкни LAN. Сервер використовує всі IPv4-інтерфейси. Обери адресу мережі телефона для посилань і QR. Перевір /api/health на телефоні до входу. У разі зміни порту узгодь правило інсталятора через окрему кнопку з підтвердженням адміністратора. Встановлення повертає правило до 3000. Чинні сеанси телефона завершуються після зупинки LAN.

In Settings → Connections, select TCP 1024–65535 before starting LAN. The selector chooses the advertised address, not a bind restriction. Check /api/health on the phone. Changing the installer firewall port requires separate administrator confirmation. Reinstalling restores the rule to 3000. Stopping LAN ends mobile sessions.
