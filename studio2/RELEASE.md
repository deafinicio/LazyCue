# LazyCue Studio 2.0.5 · Windows x64

**2.0.5 · Запис і трансляція**

- Поки відкривається файл або підключається мікрофон, старт можна скасувати. Порожній файл буде видалено.
- FFmpeg запускається після першого успішного запису відеоданих на диск. Якщо мережа відстає, черга обмежена 16 МіБ. Після переповнення або 15 секунд очікування звільнення буфера трансляція зупиняється, а локальний запис триває.
- У «Звук / PiP» з’являється причина збою без виведення адреси трансляції або ключа з журналу FFmpeg. Після зупинки перевір шлях до файлу. Якщо сталася помилка диска, файл може бути неповним.

**2.0.5 · Recording and streaming**

- Cancel startup while opening the file or waiting for microphone access. Empty recordings are removed.
- Streaming starts after the first successful local write. If the 16 MiB queue fills or the encoder input stalls for 15 seconds, streaming stops and local recording continues.
- Audio / PiP shows a diagnostic category without raw FFmpeg output. Check the saved path after stopping. Disk failures may leave a partial file.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.0.5/STUDIO2.md)
