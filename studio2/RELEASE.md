# LazyCue Studio 3.0.0-alpha.3 · Windows x64

## Вивід Program та діагностика

- В автоматичному режимі LazyCue чекає до 2,5 с на готовність GPU перед вибором способу передачі кадрів. Для Direct3D 11 залишається обов’язковою перевірка рухомої тестової текстури. Якщо перевірка не пройшла, студія запускається в сумісному режимі.
- Експорт JSON охоплює до 600 останніх вимірювань, приблизно 10 хвилин. Звіт показує рішення під час запуску, поточний стан GPU, тип заставки або ролика й лічильники програвача. Графік на екрані охоплює останню хвилину.
- Закрий клієнти камери та LazyCue після ефіру. Встанови оновлення в ту саму теку Alpha. Вибери «Відео → Вивід Program → Авто» і перезапусти студію, якщо змінив режим. Стабільна 2.6.0 встановлюється окремо. Реальна частота кадрів залежить від обладнання та навантаження.

## Program output and diagnostics

- Auto waits up to 2.5 s for GPU compositing before choosing the Program path. The moving D3D11 texture check and compatibility fallback remain in place.
- JSON reports include up to 600 recent samples, GPU startup and current status, slate and clip markers and playback counters. The graph retains its one-minute window.
- Close camera clients and Studio after the show and install over the previous Alpha. Select Video → Program output → Auto and restart if changed. Stable 2.6.0 remains separate. Check throughput on the actual capture hardware.

[Інструкція / Guide](https://github.com/deafinicio/LazyCue/blob/v3.0.0-alpha.3/STUDIO2.md)
