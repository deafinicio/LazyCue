# LazyCue Studio 2.3.0 · Windows x64

## Налаштування студії

- **Відео**. Вибери камеру, екран або вікно. Налаштуй яскравість, контраст і насиченість. «Застосувати в ефірі» виводить вибране джерело з корекцією. LUT застосовується одразу. Тут також доступні профіль кадру, моніторинг і формат графіки. Для LIVE та експорту MP4 залиш матрицю входу WebM у режимі «Автоматично», якщо немає підстав вручну задати BT.601 або BT.709. Вихід H.264 залишається BT.709, віртуальна камера передає RGB.
- **Аудіо**. Входи A/B, рівні, затримка, буфер, канали, бітрейт Opus. «Перевірити рівні» вмикає вимірювання піків dBFS без запису та звуку в динаміках. Вихід із вкладки завершує тест. У Meet мікрофон обери окремо.
- **Запис і трансляція**. Папка зберігається на цьому ПК. Можна змінити якість WebM, обрати GPU, енкодер та адресу LIVE, експортувати останній запис у MP4. REC угорі запускає або зупиняє запис. Для зупинки REC + LIVE також використовуй кнопку вгорі.
- **Кадр у кадрі**. Обери іншу камеру, кут і ширину, натисни «Застосувати в ефірі». Ці параметри стосуються простого джерела. Відеосцени мають власні шари.
- **Підключення**. Увімкни LAN, вибери IP для посилань і QR, перевір доступність через /api/health з телефона. Вибір адаптера змінює посилання, сервер слухає всі IPv4-інтерфейси. «Перевірити LAN» показує результат на ПК, профіль Windows та порт правила інсталятора, якщо ці дані доступні. Знак ? означає, що даних немає. Стандартний TCP-порт 3000 можна змінити перед стартом. Після зміни натисни «Узгодити порт із брандмауером» та підтвердь дію в Windows. Потрібне правило інсталятора для приватної мережі та локальної підмережі. Після оновлення інсталятора перевір порт повторно. Кожне QR-запрошення та відповідний PIN дають один вхід оператора протягом двох хвилин.

У Quick Control натисни «Налаштувати», щоб змінити сітку чи додати кнопки. Медіатека і проєкти використовують вбудоване вікно введення. Перейменування зберігає адресу медіа та прив’язки.

## Studio settings

- **Video** combines inputs, colour controls, output profiles, graphics canvas and performance readings. Apply the selected source to Program to use the adjustments. LUT changes take effect immediately. Automatic WebM matrix detection can be overridden with BT.601 or BT.709 for H.264 encoding. LIVE and MP4 stay BT.709. Virtual camera output is RGB.
- **Audio** includes inputs, gain, delay, buffer, channels, Opus rate and peak meters. Test levels without recording or speaker playback. Leaving the tab ends the test. Meet has its own microphone selection.
- **Record & stream** includes a local folder picker, WebM bitrate, GPU, LIVE destination, encoder and MP4 export. Use the top REC button to start recording or stop REC / LIVE.
- **Picture in picture** controls the inset camera, corner and width. Apply on air to update the simple input. Video scenes keep their own layers.
- **Connections** includes device and LAN controls. Set a port before starting LAN, select the address for links and QR, then check /api/health from your phone. The server listens on all IPv4 interfaces. Local diagnostics report Windows profile and installer port when available. After changing port, update the installer rule with administrator confirmation. Private networks and LocalSubnet only. Check again after reinstalling. Each QR and PIN pair grants one operator sign-in within two minutes.

Use Configure to edit the Quick Control grid. Media and project naming now use an in-app dialog. Renaming keeps media URLs and bindings intact.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.3.0/STUDIO2.md)
