# LazyCue Studio 2.5.0 · Windows x64

## Плавність Program і «Репетиції»

- Знято обмеження 10 FPS для обох локальних моніторів. Program одразу отримує готові кадри з графікою. Якщо панель зайнята, проміжні кадри пропускаються. Картинка підлаштовується під розмір вікна до 1280 пікселів завширшки. Роздільна здатність камери та запису визначається окремо профілем.
- «Репетиція» отримує відеокадри напряму з композитора. Чернетка залишається окремою від ефіру. JPEG формується лише за запитом віддаленого клієнта.
- У «Налаштування → Відео» показано частоту оновлення Program, середній та піковий час від готовності кадру до підтвердження малювання, кількість замінених кадрів за інтервал. Цей час не охоплює затримку камери, сканування дисплея чи передачу через Meet. На статичному кадрі нових оновлень може не бути.
- Для перевірки вибери профіль відповідно до джерела й подивись на рух у Program спочатку без відеодзвінка, потім з відкритою віртуальною камерою. Порівняй IN, Program і CAM.

## Program and Rehearsal monitors

- Removed the local 10 FPS cap and JPEG polling. Program receives complete paints including overlays. A single outstanding frame bounds the queue. Monitor width follows its viewport up to 1280 pixels independently of the camera and recording profile.
- Rehearsal uses a direct renderer channel for clean video or the draft scene. Remote operator snapshots are encoded on demand.
- Settings → Video displays Program updates per second, mean and peak time from paint to canvas acknowledgement and superseded frames per interval. Static content may generate no updates. These statistics exclude camera acquisition, display scanout and call latency. Compare IN, Program and CAM during motion with one camera client.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.5.0/STUDIO2.md)
