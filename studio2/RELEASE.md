# LazyCue Studio 3.0.0-alpha.5 · Windows x64

## Рівні 30 FPS для Meet, Zoom і Teams

- Якщо камера швидша за профіль, студія бере рівно кожен другий кадр за часом зйомки. Джерело 59,94 або 60 дає рівні 29,97 або 30.
- У «Статистиці» з’явилася відповідь «Чесні FPS»: так чи ні, і де губляться кадри. Вона оцінює шлях до програми дзвінка, а не картинку в глядача.
- «Фазова корекція» тепер має запас у третину кадру. Вона досі тестова й вимкнена за замовчуванням.
- Бітрейт LIVE залежить від профілю: 9 Мбіт/с для 1080p60, 6 для 1080p30. Його можна вибрати вручну. Для Twitch вибери 6 Мбіт/с.

Закрий студію та клієнти камери перед оновленням. Версія 2.6.0 залишається окремо. Перевір частоту на своєму обладнанні перед ефіром.

## Steady 30 FPS for Meet, Zoom and Teams

- When a camera is faster than the profile, Studio takes exactly every second frame by capture time. 59.94 or 60 FPS sources give an even 29.97 or 30.
- Statistics answers whether the call client receives real FPS and names the stage that loses frames. It does not measure the remote viewer.
- Phase correction now keeps a margin of one third of a frame. It stays experimental and off by default.
- LIVE bitrate follows the profile: 9 Mbps for 1080p60, 6 for 1080p30, with a manual choice. Select 6 Mbps for Twitch.

Close camera clients and Studio before upgrading in place. Stable 2.6.0 remains separate. Verify performance on your capture hardware before a show.

[Інструкція / Guide](https://github.com/deafinicio/LazyCue/blob/v3.0.0-alpha.5/STUDIO2.md)
