[Windows x64](https://github.com/deafinicio/LazyCue/releases/download/v1.7.0/LazyCue-Setup-1.7.0-x64.exe) · [SHA-256](https://github.com/deafinicio/LazyCue/releases/download/v1.7.0/SHA256SUMS.txt) · [Demo](https://deafinicio.github.io/LazyCue/?lang=en) · [Демо](https://deafinicio.github.io/LazyCue/?lang=uk)

## LazyCue 1.7.0 · Спільний пульт ефіру

- Відкрийте **Підключення** на комп’ютері із сервером для OBS WebSocket, ATEM Ethernet і RØDECaster USB. Фільтри залишаються в **OBS / LUT**. Для телефона або планшета відскануйте **QR · Пульт** у тій самій приватній мережі. За потреби введіть код оператора. Посилання і код дають операторський доступ.
- **Quick Control** показує одну розкладку на всіх пристроях. Увімкніть **Налаштувати** для перетягування кнопок. Спробуйте 6 колонок і розмір M або S. Праворуч можна показати ATEM і RØDE разом або окремо.
- Для наявної кнопки підготуйте заставку з роликом, натисніть **Пресети / Оновити**, оберіть кнопку й натисніть **Оновити кнопку**. Клавіша, MIDI, колір і позиція залишаться. Щоб змінювати кілька кнопок разом, збережіть і прив’яжіть іменований пресет.
- **＋ Multi** запускає до 32 кроків на сервері. Приклад сценарію — заставка з роликом → очікування відліку й ролика → камера Preview → AUTO → титр. Очікування враховує тривалість файлу. Зупинка скасовує наступні кроки, уже виконані команди залишаються в силі.
- **ATEM** підтримує підписи й клавіші Preview, CUT, AUTO, індикацію PGM/PVW, тип і темп переходу, PiP, ключі, FTB, макроси, MP1 і Fairlight за наявності відповідних функцій у мікшері.
- **RØDECaster Pro II · бета** потребує підключення USB 1 до сервера. Після підключення HID перевірте вихід і розблокуйте керування. Фейдери доступні для незалежних посилів Custom. Mute вимикає весь канал. MIDI підтримує Mute, Listen, банки і SMART Pads. Пряме керування RØDE за IP не реалізоване. Апаратні команди перевірено на імітаторах. Проведіть репетицію поза ефіром.

Перед оновленням закрийте LazyCue і збережіть резервну копію %LOCALAPPDATA%\OverlayStudio\Data. Стандартний інсталятор без цифрового підпису. Звірте SHA-256.

## LazyCue 1.7.0 · Shared production desk

- Connect OBS, ATEM and RØDE under **Connections**. Scan the Remote QR on a trusted LAN for the same deck without monitors. Anyone with operator access can control the show.
- Choose **Configure** to drag pads. Change pad size, columns and desk split per screen. **Presets / Update** replaces the action of an existing pad while preserving shortcuts. Linked presets update across the project.
- **＋ Multi** chains up to 32 server-side steps, including delays and timed countdown/opener waits. Stop cancels future steps only.
- ATEM controls include Preview shortcuts, tally, CUT, AUTO, transitions, PiP, keys, FTB, macro, MP1 and Fairlight where available.
- Experimental RØDECaster Pro II control requires USB 1 on the server. Unlock after checking the output. HID levels affect unlinked Custom sends only. Mute is channel-wide. MIDI supports Mute, Listen, banks and SMART Pads. Direct IP control is unavailable. Hardware tested with simulations only. Rehearse offline.

Close LazyCue and back up %LOCALAPPDATA%\OverlayStudio\Data before upgrading. The default installer is unsigned. Verify SHA-256.
