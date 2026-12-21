# LazyCue 1.8.0 · Unity · Windows x64

## Українською

- Сервер запускається до підключення обладнання. Окремі параметри автозапуску й повторного підключення для OBS, ATEM і RØDECaster. Журнал і скидання налаштувань у Windows.
- Quick Control зберігає розкладку панелей. Спільні кнопки доступні на телефоні через QR. Застаріла команда після зміни розкладки відхиляється.
- Multi Action перевіряє доступність пристроїв і локальних роликів до першого кроку. Додано шкалу часу, очікування відліку й ролика, зупинку та плавне керування аудіо.
- ATEM отримала T-Bar і керування записом та стримінгом за наявності підтримки. RØDECaster USB HID залишається експериментальним. Зміни рівнів доступні для відв’язаних каналів Custom. Основний мікс доступний для читання.
- Виправлено посилання на голосування при копіюванні проєкту. Відновлення пошкодженого індексу медіатеки не видаляє медіафайли.

Закрийте LazyCue та скопіюйте `%LOCALAPPDATA%\OverlayStudio\Data` перед оновленням. Для повернення на попередню версію встановіть її після зупинки сервера та відновіть відповідну резервну копію. Звірте SHA-256, перевірте підпис і проведіть репетицію поза ефіром. Стоп не скасовує вже виконані дії.

## English

- Server-first startup, separate startup and retry settings per device, Windows diagnostics and connection reset.
- Persistent workspace layout and a shared LAN remote. Outdated browser presses after a deck edit are rejected.
- Multi Action checks device availability and local clips, shows step status and handles timed waits, cancellation and volume fades.
- Capability-aware ATEM T-Bar, recording and streaming controls. Experimental RØDECaster USB HID writes only unlinked Custom sends for volume changes. Main levels remain read-only.
- Copied projects retain poll bindings. Media index recovery keeps the underlying files.

Close LazyCue and back up `%LOCALAPPDATA%\OverlayStudio\Data` before upgrading. To roll back, stop the server, reinstall the previous build and restore its matching backup. Check SHA-256 and signing status. Rehearse off air. Stop does not undo dispatched commands.
