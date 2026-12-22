# LazyCue Studio 2.2.4 · Windows x64

## 2.2.4 · Камера та обладнання

- Фільтр DirectShow усереднює пікселі за площею, коли клієнт запитує менший кадр RGB24 або RGB32. Виправлено правий край. Масштаб 1:1 не змінено.
- ⚠ біля IN означає менший розмір або нижчу заявлену частоту джерела відносно профілю. Для PiP це може бути нормально. Автоматичного перемикання джерела немає.
- У «Підключеннях» додано окремі повідомлення для запуску процесу, UDP, USB HID, синхронізації та MIDI. Для ATEM одинична помилка розбору стану не завершує сеанс. Для RØDE уточнено вибір інтерфейсу USB 1.
- Збірка перевіряє імітацію ATEM на локальному UDP-порту та завантаження модулів RØDE без фізичних пультів.

## 2.2.4 · Camera and hardware

- DirectShow area downscaling for RGB24/32, corrected right boundary, unchanged 1:1 path. ⚠ marks input dimensions or reported rate below the output profile, including small PiP sources.
- Separate worker, UDP, USB HID, sync and MIDI errors. ATEM state parsing warnings no longer terminate the session. More precise selection of the USB 1 control collection.
- Windows tests use an ATEM loopback fixture, HID enumeration and MIDI module loading. Physical devices require on-site verification.

## 2.2.3 · Профілі та колір

- У «Формат виходу → Відеовихід студії» обери 720p або 1080p з 25, 30, 50 чи 60 FPS. Зупини CAM та REC / LIVE перед застосуванням. Профіль зберігається на ПК. Типовий режим — 1080p30. Для 50/60 FPS перевір значення IN, CAM та REC на своєму обладнанні. Програма відеозв’язку може вибрати іншу роздільну здатність та частоту.
- Макет графіки й координати сцен залишаються незалежними від профілю. Композиція формується на полотні 1920 × 1080. У режимі 720p готовий кадр зменшується до 1280 × 720. Для перевірки діапазону обери «Шкала кольорів та сірого» як джерело.
- Віртуальна камера отримує RGB з полотна sRGB. LIVE передає H.264 у BT.709 з телевізійним діапазоном. Для WebM із міткою BT.709 матриця зберігається. Для непозначеного VP8 використано припущення BT.601 limited за результатами тестів Chromium.
- Після завершення REC натисни «Створити MP4 · BT.709» у «Звук / PiP» до наступного запису. FFmpeg перекодує останній запис у H.264 з AAC за наявності звуку. Копія .bt709.mp4 створюється поруч із WebM. Дочекайся появи шляху до файлу перед закриттям студії.

## 2.2.3 · Profiles and colour

- Stop CAM and REC / LIVE, then use Output format → Studio video output to select 720p or 1080p at 25/30/50/60 fps. The selection persists locally. Default is 1080p30. Actual rates depend on inputs, hardware and client negotiation.
- The 1920 × 1080 composite is downscaled for 720p. Overlay dimensions remain independent. Use the colour and grey chart source to examine levels.
- The camera receives RGB from sRGB canvases. LIVE targets limited-range BT.709 H.264. Tagged BT.709 matrices are preserved. Untagged Chromium VP8 is treated as limited-range BT.601 based on software-renderer tests.
- After REC use Audio / PiP → Export MP4 · BT.709 before starting another recording. FFmpeg transcodes the last recording into a separate H.264 MP4 beside the original WebM with AAC when audio is present. Wait for the output path before exiting.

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

[Посібник / Guide](https://github.com/deafinicio/LazyCue/blob/v2.2.4/STUDIO2.md)
