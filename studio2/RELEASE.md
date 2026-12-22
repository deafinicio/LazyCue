# LazyCue Studio 3.0.0-alpha.1 · Windows x64

## Українська

Тестова версія встановлюється поруч із 2.6.0. Використовуй окрему теку за замовчуванням. На першому запуску можна скопіювати проєкти й медіа. Параметри пристроїв, мережі та локальні налаштування інтерфейсу налаштуй окремо. Не запускай обидві студії одночасно з одним джерелом або портом LAN.

- У Meet вибери **LazyCue Virtual Camera 3 Alpha** та свій мікрофон. Для першого тесту залиш DirectShow RGB і профіль, що збігається з виходом ATEM.
- У «Статистиці» є графік, показники кожного клієнта й експорт JSON. Тестове джерело «Рух і номер кадру» відтворюється в ефірі після застосування.
- Доступні 29,97 та 59,94 FPS, резервна заставка й корекція синхронізації запису та LIVE. Додаткові режими Media Foundation для Windows 11, NV12/YUY2 та фазову корекцію вимкнено за замовчуванням.
- Потрібні перевірки на реальному відеоадаптері, з ATEM і у відеодзвінку. Для повернення закрий Alpha та відкрий 2.6.0 з її камерою.

## English

This test build installs alongside 2.6.0. Keep the separate default folder. Copy projects and media on first launch if desired. Reconfigure device, LAN and local UI preferences separately. Avoid sharing capture devices or a LAN port between running studios.

- Choose **LazyCue Virtual Camera 3 Alpha** and your microphone separately. Start with DirectShow RGB and the profile matching your source.
- Statistics includes per-client counters, a rolling graph and JSON export. Applying the moving test source publishes it on air.
- Added fractional rates, a signal-loss slate and signed REC / LIVE sync. Media Foundation on Windows 11, NV12/YUY2 and phase correction are experimental and off by default.
- Physical GPU, ATEM and conferencing tests remain necessary. To revert, close Alpha and reopen 2.6.0 with its camera.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v3.0.0-alpha.1/STUDIO2.md)
