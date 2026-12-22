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

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.6.0/STUDIO2.md)
