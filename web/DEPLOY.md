# Неопоздай Web 4.2
Изолированная локальная веб-версия. Не публиковать репозиторий или его историю: для хостинга предназначен только ZIP после успешного workflow Web preview.
Локальная сборка: node web/build.mjs. Локальный просмотр: python3 -m http.server 8000 --directory dist-web.
Размещение: скачайте Neopozdai-Web-Preview.zip из Releases приватного репозитория. В Cloudflare Workers & Pages создайте новый Direct Upload проект, загрузите ZIP, проверьте HTTPS и заголовки /_headers, проверьте импорт на тестовых данных. Передайте только URL опубликованного сайта друзьям. Не используйте ранее существовавший Git-connected проект без проверки настроек.
Гостевой вход, импорт и экспорт JSON, локальный планировщик. Данные не отправляются на сервер, но остаются в браузере; фото не включаются в JSON. Внешние музыкальные ссылки открываются отдельно. Облачные вызовы, QR-импорт, внешние iframe, аккаунты, синхронизация и Pro выключены. Серверный ИИ и платежи потребуют отдельного проекта и завершения аудита.
Проверить реальный импорт на телефоне, удаление данных, доступность HTTPS и заголовки. Не считать эту сборку production.

## Update 4.2.1
Upload the new verified ZIP to the existing Worker as a new deployment, not a new domain or project. The Android file is the pinned test APK from release 9-1, verified and scanned by CI; the public package contains the file itself so private GitHub access is not needed. Screens are captured by Chrome during CI. Prices are illustrative (149 RUB/month and 999 RUB/year from existing app copy); checkout is deliberately disabled. No payment or cloud credentials in the site. Return link navigates to the landing page without clearing local storage.
