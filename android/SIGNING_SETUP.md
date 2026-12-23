# Постоянная подпись Android 4.3.3

Ветка neopozdai-4.3-widget. Старые APK подписывались debug-ключами. Не удалять старое приложение до экспорта JSON и проверки резервной копии. Для первого перехода может понадобиться переустановка; персональный API-ключ придётся ввести заново. Последующие версии должны использовать тот же сертификат и больший versionCode. Другие ветки не предназначены для обновления этой линейки.

## Один раз на доверенном компьютере с JDK и GitHub CLI

Не создавайте ключ в Git, онлайн-генераторе или чате. Используйте PowerShell в Windows. Войдите в GitHub через gh auth login, убедитесь в правильном аккаунте. Выполните блок:

```powershell
$ErrorActionPreference = 'Stop'
$dir = Join-Path $HOME 'Neopozdai-signing'
New-Item -ItemType Directory -Force $dir | Out-Null
$ks = Join-Path $dir 'neopozdai.p12'
if (!(Test-Path $ks)) {
  keytool -genkeypair -keystore $ks -storetype PKCS12 -alias neopozdai -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Neopozdai"
  if ($LASTEXITCODE -ne 0) { throw 'Key creation failed' }
}
# Если файл уже есть, используйте существующий ключ. Не создавайте другой.
$cert = Join-Path $dir 'certificate.der'
keytool -exportcert -keystore $ks -storetype PKCS12 -alias neopozdai -file $cert
if ($LASTEXITCODE -ne 0) { throw 'Certificate export failed' }
$hash = (Get-FileHash -Algorithm SHA256 $cert).Hash.ToLowerInvariant()
[Convert]::ToBase64String([IO.File]::ReadAllBytes($ks)) | gh secret set NP_ANDROID_KEYSTORE_B64 --repo vgeor3783-svg/-
if ($LASTEXITCODE -ne 0) { throw 'Keystore upload failed' }
gh secret set NP_ANDROID_KEYSTORE_PASSWORD --repo vgeor3783-svg/-
if ($LASTEXITCODE -ne 0) { throw 'Password upload failed' }
$hash | gh secret set NP_ANDROID_CERT_SHA256 --repo vgeor3783-svg/-
if ($LASTEXITCODE -ne 0) { throw 'Fingerprint upload failed' }
```

Вводите пароль PKCS12 в интерактивные запросы keytool и gh, сохраните его в менеджере паролей. Создайте защищённую резервную копию файла neopozdai.p12 вне репозитория. Не отправляйте его по почте или в чат. Ограничьте доступ на запись к репозиторию: Actions repository secrets могут быть доступны доверенным workflow с правом запуска; перед масштабированием используйте защищённое release environment и проверенные действия. Не меняйте fingerprint для обхода ошибки несовпадения.

Затем запустите Android workflow на ветке neopozdai-4.3-widget. Он проверит сертификат, package ID, versionCode, наличие виджетов и не опубликует APK без ключа. Для проверки обновления: установить первый подписанный APK, создать тестовую задачу, запустить ещё одну сборку (новый запуск, не повтор старого), установить APK поверх и убедиться, что задача осталась. Не распространять сборки из старых веток как обновления. Публичный релиз требует отдельного аудита.
