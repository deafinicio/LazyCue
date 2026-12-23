# LazyCue Studio 3.0.0-alpha.2 · Windows x64

## Камера та Program

- У режимі «Авто» студія читає кадри камери безпосередньо з відеодоріжки. Це усуває залежність від частоти показу прихованого відеоелемента. Для непідтримуваних входів залишено автоматичний резервний режим.
- У «Статистиці» перевір рядок IN. Track означає пряме читання. Video означає сумісний режим. Перше число після @ показує налаштування доріжки, друге показує частоту фактичних оновлень. При тривалому падінні FPS з’явиться попередження.
- Alpha 2 оновлює Alpha 1 у тій самій теці. Закрий клієнти камери та студію перед встановленням. Стабільна 2.6.0 залишається окремо. Попередній спосіб захоплення доступний у «Відео → Захоплення камери → Сумісний» після перезапуску.
- Виправлення перевіряється на синтетичних джерелах. Потрібне окреме підтвердження на фізичному ATEM. Якщо сама відеодоріжка постачає 1 кадр/с, студія не створює штучні кадри.

## Camera and Program

- Auto reads the latest camera frame directly from the media track. It bypasses presentation callbacks on hidden video elements. Unsupported inputs fall back to video playback on the same stream.
- Check IN in Statistics for Track or Video, configured rate, observed updates and low-rate warnings. The JSON report includes per-source readings.
- Close all camera clients and Studio before updating Alpha 1 in place. Stable 2.6.0 remains separate. Settings → Video → Camera capture → Compatibility restores the previous input path after restart.
- Tests use synthetic inputs. Actual ATEM delivery still needs verification. The change cannot create missing frames when the input itself stalls.

[Інструкція / Guide](https://github.com/deafinicio/LazyCue/blob/v3.0.0-alpha.2/STUDIO2.md)
