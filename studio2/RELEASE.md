# LazyCue Studio 2.4.0 · Windows x64

## Віртуальна камера та плавність відео

- Камера читає останній готовий кадр зі спільної пам’яті за власним таймером. Прибрано обмін запитами з Sender.exe і проміжну конвертацію кольорів.
- У 720p Program працює одразу на полотні 1280 × 720. Під час зміни профілю програма запитує в активних джерел нові розмір та частоту кадрів. Координати відеосцен збережено.
- Яскравість, контраст і насиченість активного окремого джерела змінюються в ефірі одразу. У відеосценах використовуй параметри шарів.
- Відкрий «Налаштування → Відео». IN показує розмір, заявлену частоту та кількість викликів за новими кадрами за секунду. CAM показує розмір і цільову частоту клієнта з урахуванням профілю та фактичний темп видачі DirectShow. Лічильники сумуються для всіх клієнтів. Повтори на статичному зображенні нормальні.
- Для першої перевірки зупини CAM і REC / LIVE, вибери 720p25 для входу 25/50 або 720p30 для 30/60, застосуй профіль, запусти CAM та знову відкрий камеру у браузері. Перевір рух. Прев’ю в студії обмежено до 10 FPS. Затримка до екрана співрозмовника залежить і від обладнання, браузера та зв’язку.

## Virtual camera and video pacing

- Independently paced DirectShow reads the latest complete BGRA frame from three shared slots. No per-frame pipe handshake, intermediate RGBA conversion or external OBS installation.
- The profile sets capture preferences and actual Program dimensions. 720p now composites at 1280 × 720. Scene coordinates remain unchanged. Active single-source corrections are live. Scene layers retain their own adjustments.
- Settings → Video shows the input track rate and observed video callbacks, client dimensions and effective target, actual aggregate camera deliveries, missed deadlines and repeats. Static repeats are expected. The 10 FPS monitors are separate. For comparison, use one client and reopen it after changing profiles. Counts do not measure end-to-end delay.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.4.0/STUDIO2.md)
