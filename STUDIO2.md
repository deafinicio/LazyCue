# LazyCue Studio 2.0.0-alpha.3 · Windows x64

[Українська](#uk) · [English](#en) · [Windows builds](https://github.com/deafinicio/LazyCue/actions/workflows/studio2.yml)

<a id="uk"></a>

## Перший запуск

Це тестова настільна гілка. Для випробування візьми артефакт LazyCue-Studio-2.0.0-alpha.3-x64 з успішної збірки **LazyCue Studio 2** у GitHub Actions. Розпакуй ZIP. Закрий програми, що використовують камеру. Запусти EXE з правами адміністратора. Підпису видавця ще немає. Під час установлення реєструється окремий 64-бітний фільтр DirectShow **LazyCue Virtual Camera**. Системний компонент OBS не потрібен.

Застосунок працює поруч із 1.x і зберігає дані в %LOCALAPPDATA%\LazyCueStudio2\Data. За першого запуску, якщо знайдено збережений проєкт у %LOCALAPPDATA%\OverlayStudio\Data, можна скопіювати його разом з архівом проєктів, медіа й даними голосувань. Перед цим збережи чернетки й закрий стару програму. Копіювання потребує додаткового місця. Коди доступу, автоматичні підключення, стан браузера та його локальні чернетки залишаються в 1.x. Якщо обрано чистий старт, повторний запуск не замінить дані.

### Від ATEM до Meet

1. Підключи ATEM Mini Pro ISO до комп’ютера через USB-C. Залиш монітор на HDMI Out. Ethernet використовуй для керування мікшером у «Підключеннях». Додаткова карта захвату для програмного сигналу не потрібна.
2. Запусти **LazyCue Studio 2**. Угорі вибери відеопристрій ATEM, вікно або екран. Кнопка ↻ оновлює список. **В ефір →** змінює відео одразу, зокрема під час запису. Початкове джерело — кольорова тестова таблиця. Для презентації з цього ж ПК краще захоплювати окреме вікно. Спільний екран може показати панель і сповіщення.
3. **Звук / PiP** дозволяє додати іншу камеру в правий нижній кут, вибрати Cut або Fade (400 чи 900 мс). Для застосування натисни **В ефір →**. Для двох ракурсів одного ATEM використовуй його власний PiP. USB дає один зведений сигнал.
4. У «Репетиції» видно поточне відео під чернеткою графіки. Відкрий «Ефекти» і постав стрілку на слайді. Перевір, що вона з’являється в **Program** тільки після команди показу. Заставка на весь екран перекриває камеру. «Зняти все» прибирає графіку, відеоджерело працює далі.
5. Натисни **Віртуальна камера**. У Meet вибери **LazyCue Virtual Camera** та окремо мікрофон RØDECaster або аудіовхід ATEM. Перевір зображення й синхронізацію на другому пристрої з вимкненим мікрофоном. Program показує кадр до передавання у Meet.
6. **REC** пише Program у WebM у системній папці «Відео». Типово запис без звуку. Аудіовхід вибирається до старту в **Звук / PiP**. Повторне натискання завершує файл і показує шлях. Звук кліпів, системний звук і мікрофон автоматично не змішуються. Віртуальна камера передає тільки відео.
7. Заверши запис, зупини камеру. Якщо джерело зникло, перевір кабель і вибери вхід повторно. Для відкату закрий Studio 2, видали її через «Установлені програми» і запусти 1.x з попередніми налаштуваннями. Видалення знімає реєстрацію камери. Особисті дані залишаються окремо.

### Оператор і Quick Control

Мережевий порт під час звичайного запуску закритий. Для роботи з іншого пристрою натисни **Оператор / телефон** на студійному ПК. Вибери адресу потрібного адаптера та передай код довіреному оператору. Для телефона або планшета є окрема адреса Quick Control. Код надає повний доступ оператора. Спрощена панель не обмежує права. Студійні джерела, камера й REC керуються на головному ПК.

Доступ використовує HTTP на порту 3000 на всіх IPv4-інтерфейсах. Використовуй довірену приватну мережу. Не відкривай порт в інтернет. Голосування з інших пристроїв також потребує мережі. Учасникам передавай лише посилання голосування. **Вимкнути LAN** розриває мережеві сесії. Локальна панель продовжує роботу.

### Межі альфа-версії

Кадр 1280 × 720, цільова частота 30 кадрів/с. Розмір макета графіки не підвищує роздільну здатність відео. Прев’ю зменшені для економії ресурсів. Плавний перехід використовує останній кадр попереднього джерела. Збережені сцени містять графіку. Після запуску відеовхід слід обрати вручну. Команди, які керували самим OBS, не мають вбудованого відповідника. Власні LUT, багатоканальний мікшер, віртуальний мікрофон, кодування RTMP/SRT та сумісність із плагінами OBS до цієї збірки не входять.

Перед робочим ефіром проведи окрему репетицію на своєму обладнанні. Перевір 90 хвилин роботи, синхронізацію на початку й наприкінці, живий слайд з анотаціями, перепідключення USB, втрату LAN, керування ATEM і запис із потрібним мікрофоном. Автоматична перевірка на Windows використовує тестове зображення й локального споживача DirectShow.

<a id="en"></a>

## Windows desktop quick start

Download the artifact from a successful **LazyCue Studio 2** branch build. Extract and run the unsigned installer as administrator. It registers a separate x64 DirectShow camera. A first-run prompt can copy saved 1.x projects, library and ballots to %LOCALAPPDATA%\LazyCueStudio2\Data. Close 1.x and save browser drafts first. No passwords or hardware startup preferences are imported. To roll back, close and uninstall Studio 2, then reopen 1.x.

Select a USB camera, display or window and press **Take**. Start with bars, then try an ATEM program feed over USB. Ethernet controls the switcher. **Audio / PiP** offers a second camera, Cut or a frozen-frame fade, and a recording input. Rehearse graphics over clean video. Program shows the result. Start **Virtual camera**, select **LazyCue Virtual Camera** in Meet and select audio separately. **REC** writes WebM to Videos, silently unless you choose a microphone. Audio from clips is not mixed into the recording.

**Operator / phone** enables HTTP on port 3000. Use the separate Quick Control URL for mobile. Both interfaces have operator privileges. Use a trusted private network. Share only voting links with the audience. Disabling LAN revokes remote sessions. Physical hardware, conferencing compatibility and long-running A/V sync require a separate rehearsal.

## Architecture and build

- Electron hosts two sandboxed renderers. The offscreen renderer captures sources and composes video beneath the existing graphic layers. Only Program reaches the camera or WebM encoder. A bounded recording path drops frames under load. The local UI uses the existing HTTP handlers over in-memory duplex streams. A separate listening socket exists only in LAN mode.
- The native sender converts top-down BGRA to bottom-up RGBA. The build compiles a pinned [UnityCapture](https://github.com/schellingb/UnityCapture/tree/3ed54c325e0ad71afcf4f246c07e5e17b3d7f2d2) DirectShow filter with private class IDs, device name and shared-object names. Modified filter sources and notices ship in the camera directory. Electron notices ship alongside the runtime.
- Use Node 24, Windows x64, Visual Studio 2022 C++ tools and Inno Setup 6. From a clean checkout in an x64 Developer PowerShell 7 session run npm ci --ignore-scripts, npm run check, npm test, ./studio2/camera.ps1 and ./studio2/build.ps1, then compile studio2/setup.iss. Use a disposable machine for the device tests. See [.github/workflows/studio2.yml](.github/workflows/studio2.yml). The root npm start, Pages demo and legacy Windows manager remain the 1.x entry points.
- Current output targets 720p30. The layout setting controls graphics. This build does not provide full OBS feature parity, native LUT processing, a multibus audio mixer, virtual microphone, RTMP/SRT encoder or OBS plugin support.
