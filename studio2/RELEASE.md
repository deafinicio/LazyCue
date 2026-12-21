# LazyCue Studio 2.0.4

**2.0.4** · Адреси LAN, QR, PIN і код оператора видно лише у вкладці «Підключення» з увімкненим LAN. Перемикання вкладок залишає підключення активним.

LAN addresses, QR, PIN and operator code appear only in Connections while LAN is enabled. Switching tabs keeps remote sessions active.

**2.0.3 · LAN**. Під час оновлення залиш позначку доступу для приватної мережі Windows, якщо потрібен телефон. Правило дозволяє вхід до LazyCue.exe на TCP 3000 лише з локальної підмережі у профілі Private. Зняття позначки під час оновлення або видалення програми прибирає це правило.

Увімкни «Оператор / телефон», відкрий «Підключення» й натисни «QR + PIN для телефона» біля адреси Wi-Fi ноутбука. Відскануй QR або відкрий адресу й введи PIN. Одне запрошення на пристрій, 2 хвилини. Нове запрошення скасовує попереднє невикористане. Підключені пристрої залишаються онлайн. Не показуй QR або PIN в ефірі. Вони дають повні права оператора.

Якщо немає сторінки входу, відкрий на телефоні наведену адресу /api/health через HTTP. Очікується JSON з ok=true. Якщо відповіді немає, перевір спільну приватну мережу без ізоляції клієнтів, чи не використовується гостьовий Wi-Fi або VPN і чи немає блокування програмою захисту. Не вимикай брандмауер.

**2.0.3 · LAN**. The installer offers an inbound Private-profile rule scoped to LazyCue.exe, TCP 3000 and the local subnet. Deselect on upgrade or uninstall to remove it. Enable LAN and open Connections. Generate a new QR + PIN per phone using the laptop Wi-Fi address. Each grants full operator rights once for two minutes. Keep it off air. If unreachable, check /api/health on the phone, network profile, guest Wi-Fi and client isolation.

**2.0.2** · Інсталятор більше не запускає студію автоматично. Збережи роботу та закрий LazyCue і програми, що використовують камеру, звичайним способом. Після завершення відкрий LazyCue Studio 2 через «Пуск». Якщо після помилки CallSpawnServer у 2.0.1 програма та камера працюють, можна залишити цю версію.

**2.0.2** · Setup no longer launches Studio or restarts closed applications. Close Studio and camera clients normally before updating. Open LazyCue Studio 2 from Start after setup. A working 2.0.1 installation does not need reinstallation.



Настільна студія Windows x64 з окремою віртуальною камерою, відео 1080p, графікою, PiP, корекцією кольору 3D LUT, записом WebM і передаванням RTMP(S) / SRT. Підключення оператора та Quick Control вмикаються за потреби. Для запису першим обирається Blackmagic, якщо цей вхід доступний і вибір ще не збережено. Мікрофон Meet вибери окремо.

Windows x64 desktop studio with a standalone DirectShow camera, 1080p composition, graphics, PiP, 3D LUT, two audio inputs, WebM recording and optional RTMP(S) / SRT output. Operator LAN and Quick Control are opt-in.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.0.4/STUDIO2.md)

Інсталятор без підпису, потрібні права адміністратора. Перед ефіром перевірте обладнання, затримку та трансляцію на своєму ПК. Unsigned installer, administrator required. Rehearse with your devices and destination before going live.
