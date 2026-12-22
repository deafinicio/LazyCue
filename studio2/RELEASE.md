# LazyCue Studio 2.1.0 · Windows x64

## 2.1.0 · Відеорушій

- У **Звук / PiP** залиш увімкненим «GPU для кадрів REC». WebGL 2 перетворює кольори кадру для запису. Якщо цей режим недоступний під час запуску, програма використовує Canvas 2D. У разі втрати контексту GPU під час запису вимкни цю опцію та перезапусти запис.
- **LIVE · H.264** діє лише для REC + LIVE. «Авто» перевіряє AMD AMF, NVIDIA NVENC та Intel Quick Sync по черзі на трьох кадрах 1080p. Ручний вибір перевіряє один пристрій. Якщо перевірка не пройшла, запускається x264 на CPU. Під час ефіру автоматичного перемикання немає. Локальний файл залишається WebM VP8 з опційним звуком Opus.
- У тому ж меню видно загальне завантаження CPU, частоту передавання кадрів на віртуальну камеру та запис, активний режим і кодувальник. Пропуски за час роботи програми оцінюються за затримками таймера та зайнятістю виходів. Ці показники не вимірюють приймання в Meet чи на сервері трансляції.
- Незмінний кадр повторно використовується для запису. Віртуальна камера обробляє по чотири пікселі за операцію SSE2.

## 2.1.0 · Video engine

- **Audio / PiP** enables WebGL 2 channel conversion for REC with Canvas 2D fallback at startup. If the GPU context is lost, disable GPU for REC frames and restart recording.
- **LIVE · H.264** applies to REC + LIVE only. Auto tests AMD AMF, NVIDIA NVENC and Intel Quick Sync with three 1080p frames. Manual selection tests only that backend. Failed preflight falls back to CPU x264. No mid-stream switching. Local recording remains WebM VP8 with optional Opus.
- The panel shows system CPU, camera and recording delivery FPS, rendering mode and LIVE encoder. Missed output slots are estimates since launch based on timer delays and backpressure, not receiver statistics.
- Recording reuses unchanged frames. The DirectShow sender uses SSE2 to convert four pixels at once.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.1.0/STUDIO2.md)
