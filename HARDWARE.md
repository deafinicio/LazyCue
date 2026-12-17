# Overlazy · Local buttons / Локальні кнопки

**Stream Deck** → System → Hotkey. Match a Quick Control shortcut and focus Overlazy. MIDI Note On and nonzero CC trigger on the rising edge. Release with Note Off or CC 0. Web MIDI needs a compatible browser on localhost or HTTPS.

Для Stream Deck задайте ту саму комбінацію в Hotkey, що й у Quick Control. Вікно студії має бути активним. MIDI спрацьовує при натисканні. Відпустіть кнопку перед повтором. Для фонового керування з цього ж ПК можна надіслати запит із Companion або іншого клієнта.

## Local HTTP and WebSocket

Use a non-browser client on the server PC. Authentication uses the separate local key in `%LOCALAPPDATA%\OverlayStudio\Data\deck.key` (source build `data/deck.key`). Keep this file private. These commands execute the current numbered button immediately, including clearing output or recalling a scene. Button numbers start at 1. Update the port if needed.

Для запиту потрібен окремий ключ із файлу deck.key. Використовуйте лише локально, не публікуйте ключ. Нумерація кнопок починається з 1. Команди виконуються відразу, без підтвердження. Приклад запускає кнопку 3.

```powershell
$deckKey = (Get-Content -Raw "$env:LOCALAPPDATA\OverlayStudio\Data\deck.key").Trim()
Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/deck' -Method Post -Headers @{ Authorization = "Bearer $deckKey" } -ContentType 'application/json' -Body '{"pad":3}'
```

For Companion HTTP actions use POST, the same header and the JSON body above. For a WebSocket client use `ws://127.0.0.1:3000/api/deck` with the Authorization header on upgrade and send `{"pad":3}`. Browser Origin requests are excluded from hardware access. The Windows package includes ws. Install the dependencies when running from source.
