# LazyCue Studio 3.0.0-alpha.4 · Windows x64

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

[Інструкція / Guide](https://github.com/deafinicio/LazyCue/blob/v3.0.0-alpha.4/STUDIO2.md)
