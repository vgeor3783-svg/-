# НеОпоздай — 3.3 Agent

Android-приложение и веб-планировщик: задачи, кольцо дня, учебное расписание, экзамены, пресеты, таймеры, статистика и помощник с проверяемыми командами.

## Актуальная версия

- Основная ветка: `main`.
- Последняя проверенная сборка до очистки: [3.3 Agent (APK)](https://github.com/vgeor3783-svg/-/releases/tag/gigachat-3.3-agent-12).
- Android application ID: `ru.neopozdai.gigacontrol`.
- Cloud.ru Foundation Models — действующий облачный провайдер для личного теста 18+. Ключ пользователь вводит сам; он хранится с шифрованием Android Keystore и не попадает в GitHub, APK или JavaScript. Планировщик работает без ИИ и интернета; облачный ИИ требует соединения и согласия.
- FunctionGemma / LiteRT-LM — следующий эксперимент; пока не интегрирован. Не добавлять веса моделей и ключи в Git.

## Структура

| Путь | Назначение |
| --- | --- |
| `neopozdai.html`, `index.html`, `css/` | Веб-интерфейс и оформление |
| `js/core.js`, `js/ui.js` | Данные, планирование, интерфейс |
| `js/ai-provider.js`, `js/app-control.js`, `js/ai-insights.js` | Провайдер, проверяемые действия, аналитика |
| `android/` | Android WebView, защищённое подключение GigaChat, уведомления |
| `tests/` | Тесты активной версии |
| `legal/`, `SECURITY.md` | Предварительные условия и безопасность |
| `.github/workflows/android.yml` | Проверки и сборка APK |

## Проверка и сборка

Требуются Node.js, JDK 17, Android SDK 35 и Gradle 8.9.

```sh
node tests/unified-home.test.cjs
node tests/school-skip.test.cjs
node tests/app-control.test.cjs
node tests/cloud-chat.test.cjs
bash android/prepare.sh
gradle -p android --no-daemon assembleDebug
```

GitHub Actions автоматически проверяет и собирает `main`. Публикация APK — через ручной запуск Android workflow, чтобы не создавать релиз на каждое изменение. Debug-подпись разных сборок может отличаться: перед переустановкой экспортировать данные. Тесты ИИ используют имитацию ответов, реальную модель проверять на устройстве.

## Ограничения

Закрытая тестовая версия; не вводить реальные персональные данные и не распространять общий API-ключ. Изменения расписания подтверждаются пользователем. Условия и лимиты Cloud.ru Foundation Models зависят от ключа. Публичный выпуск требует проверки лицензий, конфиденциальности и релизной подписи.
