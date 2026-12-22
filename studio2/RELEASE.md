# LazyCue Studio 2.2.2 · Windows x64

## 2.2.2 · DirectShow

- Віртуальна камера обмежує відповіді до цільових 30 кадрів/с. За частих запитів на момент передачі береться найновіший кадр. Лічильник повторів у «Звук / PiP» показує повторне використання кадру з моменту запуску застосунку. Для статичної сцени це нормально.
- Camera delivery now targets 30 fps even when clients request frames faster. The latest available frame wins. Audio / PiP counts frame reuse since launch, which is normal for static scenes.

## 2.2.1 · Якість відео й звуку

- У «Звук / PiP» перед REC обери запит Mono або Stereo, режим буфера та цільові бітрейти. Типові налаштування — Stereo, збалансований буфер, Opus 192 кбіт/с і VP8 8 Мбіт/с. Для деталізованого запису доступні 12 та 16 Мбіт/с. Більші значення збільшують розмір файлу й можуть підвищити навантаження. LIVE використовує AAC 192 кбіт/с.
- Під час REC / REC + LIVE індикатори A і B показують піки після підсилення. Наведи курсор, щоб побачити частоту й кількість каналів, які повідомив вхід. Запит 48 кГц і стерео не гарантує підтримки пристроєм. OUT показує суму після стереолімітера до кодування. LIM показує зниження рівня. Стеля −2 dBFS стосується піків відліків, не міжсемплових піків або декодованого файлу. Якщо LIM спрацьовує постійно, зменш підсилення.
- Віртуальна камера передає лише відео. У Meet вибери Blackmagic або інший мікрофон окремо. Регулятор затримки REC / LIVE, рівні та лімітер не змінюють цей мікрофон. Для перевірки синхронізації запиши плескання на стороні учасника та порівняй звук із моментом контакту долонь.
- IN показує розміри й заявлену частоту активних відеовходів. CAM показує відповіді на запити DirectShow, включно з повторами. Після стартового кадру без запиту повні кадри не передаються. Програма використовує події декодованих кадрів із резервним таймером, sRGB і високоякісне масштабування. Вихід залишається 1080p30.

## 2.2.1 · Video and audio quality

- In Audio / PiP choose a mono or stereo input preference, audio buffer and target rates before recording. Defaults are stereo, balanced, Opus 192 kbps and VP8 8 Mbps. Optional VP8 12/16 Mbps increases disk use and may cost more CPU. LIVE targets AAC 192 kbps.
- During REC / REC + LIVE, A and B show post-gain peaks. Hover for reported input sample rate and channel count. The 48 kHz stereo request is best effort. OUT measures the mix after the stereo-linked limiter, before encoding. The −2 dBFS sample ceiling does not guarantee true peaks or decoded levels. Reduce gain if LIM shows sustained reduction.
- The virtual camera carries video only. Choose Blackmagic or another microphone in Meet. Recording delay and protection do not affect that microphone. Check lip sync with a clap recorded on a receiving device.
- IN shows active input sizes and reported rates. CAM counts DirectShow deliveries including repeats. After initialization full frames travel on demand. Video uses decoded frame callbacks with a timer fallback, sRGB and high-quality scaling. Output remains 1080p30.

Закрий LazyCue та програми, що використовують віртуальну камеру. Інсталятор без цифрового підпису. Звір SHA-256 із SHA256SUMS.txt та запусти від адміністратора.

Close LazyCue and camera clients. Verify the unsigned installer against SHA256SUMS.txt and run as administrator.

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.2.2/STUDIO2.md)
