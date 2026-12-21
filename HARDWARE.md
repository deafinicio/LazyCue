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
