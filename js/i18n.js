/* i18n.js: переводы. Три языка: русский, English, Español.
   t('ключ', {имя: значение}) вставляет значения вместо {имя}; te() делает то же, но экранирует значения для HTML.
   Нет перевода на выбранном языке: берём русский, нет и его: показываем сам ключ. */
(function (global) {
  'use strict';
  var NP = global.NP = global.NP || {};
  var LANGS = ['ru', 'en', 'es'];
  var LOCALES = { ru: 'ru-RU', en: 'en-GB', es: 'es-ES' };

  var D = {};

  D.ru = {
    "app.tag": "Твой план. Твой ритм.",
    "lang.name": "русский",
    "common.cancel": "Отмена", "common.save": "Сохранить", "common.done": "Готово",
    "unit.min": "{n} мин", "unit.h": "{n} ч",

    "cat.school": "Школа", "cat.homework": "Домашнее задание", "cat.rest": "Отдых", "cat.exam": "Экзамены", "cat.other": "Другое",
    "tpl.t1": "Уроки в школе", "tpl.t2": "Домашнее задание по алгебре", "tpl.t3": "Прогулка", "tpl.t4": "Подготовка к экзаменам",

    "hi.night": "Доброй ночи, {name}", "hi.morning": "Доброе утро, {name}", "hi.day": "Добрый день, {name}", "hi.evening": "Добрый вечер, {name}",
    "chip.bed": "Отбой в {time}", "chip.leave": "Выйти в {time}", "chip.shifted": "Сдвинуто: {n}",
    "ring.aria": "Кольцо дня: выполнено {done} из {total}", "ring.done": "готово",

    "week.title": "Твоя неделя", "week.sum": "выполнено {done} из {total}", "week.none": "история появится завтра", "week.bar": "{date}: {done} из {total}",

    "ai.title.claude": "Спроси Claude", "ai.title.local": "Составь день словами",
    "ai.lead": "Напиши дела своими словами, план сложится сам.",
    "ai.label": "Что ты хочешь сделать сегодня", "ai.ph": "Например: школа с 8:40 до 15:25, потом физика и прогулка",
    "ai.send": "Составить план", "ai.working": "Составляю план", "ai.stop": "Остановить",
    "ai.mode.claude": "Работает через Claude: понимает сложные формулировки.",
    "ai.mode.own": "Свой ИИ: {prov}. Ключ хранится на этом устройстве.",
    "ai.mode.nokey": "Сервис ИИ выбран, но ключ не сохранён: Настройки → Свой ИИ.",
    "ai.mode.local": "Локальный режим. Умный ИИ: Claude или свой API-ключ в настройках.",
    "ai.err.empty": "Напиши, что хочешь успеть сегодня.",
    "ai.err.noplan": "Не получилось составить план. Попробуй описать дела подробнее.",
    "ai.err.generic": "Не получилось составить план.",
    "ai.err.catch": "Ошибка при составлении плана. Попробуй ещё раз.",
    "ai.err.rate": "Слишком много запросов или закончился лимит Claude. Попробуй позже.",
    "ai.err.session": "Нужно заново войти в Claude и повторить.",
    "ai.err.claude": "Не получилось составить план через Claude. Попробуй ещё раз или опиши дела проще.",
    "ai.err.fallback": "ИИ: {msg}. Пробую локальный план…",
    "ai.err.badjson": "ИИ ответил в неожиданном формате. Попробуй ещё раз или упрости текст.",
    "ai.err.unavail": "ИИ недоступен: {msg}. Можно выключить «Свой ИИ» в настройках, тогда сработает локальный план.",
    "ai.err.localonly": "Локальный режим понимает только русский текст. Подключи Claude или свой ИИ в настройках либо добавляй задачи кнопкой «Задача».",
    "ai.err.unknown": "ошибка", "ai.err.network": "ошибка сети",

    "plan.title": "План на день",
    "plan.empty.claude": "На сегодня задач нет. Попроси Claude разложить день или нажми «Задача».",
    "plan.empty.plain": "На сегодня задач нет. Напиши дела в поле выше или нажми «Задача».",
    "banner.late": "«{title}» заканчивается в {end}, а отбой в {bed}. Подумай, что можно убрать или перенести.",
    "fab": "Задача", "fab.aria": "Добавить задачу",

    "chip.now": "Сейчас", "chip.shift": "Сдвинуто на {n} мин", "chip.late": "Время прошло",
    "task.delete": "Удалить задачу", "task.undone": "Вернуть в план", "task.done": "Готово", "task.more": "Нужно больше времени",

    "sec.feel": "Как ты себя чувствуешь", "face.group": "Уровень усталости", "face.hint": "Отметь, как ты себя чувствуешь",
    "face.0": "Бодро", "face.1": "Хорошо", "face.2": "Средний", "face.3": "Устал", "face.4": "Совсем без сил",
    "sec.evening": "Вечерний итог",
    "stat.done": "Выполнено задач", "stat.of": "{a} из {b}", "stat.shifted": "Сдвинуто задач",
    "sub.none": "Задач на сегодня не было", "sub.all": "Всё выполнено, отличный день!", "sub.half": "Сегодня ты молодец!", "sub.zero": "День ещё впереди", "sub.some": "Главное, что ты двигаешься дальше",
    "tip.shifted": "Ты сдвинул {n} {tasks} за день. Завтра добавить запас по времени или убрать одну задачу?",
    "tip.tired": "Ты устал. Завтра можно добавить запас по времени или убрать одну задачу.",
    "tip.ok": "Сегодня всё идёт ровно. Запас на завтра можно не добавлять, но если хочешь, он под рукой.",
    "buf.add": "Добавить запас на завтра", "buf.on": "Запас добавлен. Убрать", "remove.btn": "Убрать задачу из завтра",
    "toast.buf.on": "Запас на завтра добавлен", "toast.buf.off": "Запас на завтра убран",
    "sec.tomorrow": "План на завтра · {date}", "tomorrow.empty": "Завтра задач нет.",
    "tomorrow.buffer": "К домашнему заданию и подготовке добавлено по 15 минут.", "tomorrow.removed": "Убрано задач: {n}.",
    "tomorrow.restore": "Вернуть все", "toast.restored": "Все задачи возвращены",

    "sec.remind": "Напоминания",
    "rem.eve.card": "Вечернее напоминание", "rem.eve.text": "Через 30 минут отбой ({bed}). Собери сумку сейчас, утром поспишь на 10 минут дольше.",
    "rem.morn.card": "Утреннее напоминание", "rem.morn.text": "Подъём в {wake}. На сон отведено {sleep} ч.", "rem.morn.leave": " Выходи в {time}, чтобы не опоздать.",
    "notif.title": "Уведомления браузера", "notif.unsupported": "Этот браузер их не поддерживает", "notif.denied": "Заблокированы в настройках сайта",
    "notif.on": "Включены: придут, пока приложение открыто", "notif.off": "Выключены", "notif.enable": "Включить", "notif.disable": "Выключить",
    "notif.cal": "Добавить в календарь (.ics)",
    "notif.note": "Пока приложение открыто, напоминания приходят сюда. Когда оно закрыто, их заменяет календарь телефона: добавь файл один раз.",
    "credit": "Сделано вместе с Claude", "toast.credit": "Сделано вместе с Claude. Хорошего дня!",

    "reg.title": "Давай познакомимся",
    "reg.lead": "Имя, возраст и режим сна: чтобы план и отбой были под тебя. Рост и вес не спрашиваем. Данные хранятся в этом браузере.",
    "field.name": "Имя", "ph.name": "Как тебя зовут", "field.nick": "Ник", "ph.nick": "например, alex_09", "field.age": "Возраст", "ph.age": "например, 15",
    "field.wake": "Подъём", "field.sleep": "Сколько нужно сна", "reg.sleepnote": "От этого считается отбой. Потом всё можно поменять в настройках.",
    "reg.create": "Создать профиль", "reg.import": "У меня есть файл с данными",
    "reg.note": "Новый телефон или браузер? Загрузи файл, который ты скачивал раньше: прогресс вернётся.",
    "err.name": "Напиши своё имя.", "err.nick": "Ник: от 3 до 20 символов, буквы, цифры, точка, дефис или подчёркивание, без пробелов.",
    "err.age": "Возраст должен быть от 5 до 99.", "err.wake": "Укажи время подъёма.", "err.sleep": "Сон: выбери от 6 до 12 часов.",
    "toast.hello": "Привет, {name}!",
    "store.note": "Прогресс сохраняется только в этом браузере. Если очистить данные браузера или открыть ссылку на другом устройстве, он не сохранится. Чтобы перенести его, скачай файл в разделе «Мои данные». Облачное сохранение между устройствами работает только внутри Claude.",

    "done.title": "Задача выполнена?", "done.sub": "«{title}». Закончил вовремя или раньше?", "done.ontime": "Закончил вовремя", "done.early": "Закончил на {n} минут раньше",
    "freed.title": "Освободилось {n} {minutes}", "freed.sub": "{start}–{end}. Чем занять?", "freed.rest": "Отдохнуть", "freed.next": "Следующая задача", "freed.at": "в {time}",
    "freed.custom": "Своё", "freed.keep": "Оставить свободным", "freed.resttitle": "Отдых",
    "custom.title": "Чем займёшься?", "field.title": "Название", "custom.ph": "Например, почитать", "custom.add": "Добавить", "err.title": "Напиши название.",
    "more.title": "На сколько?", "more.sub": "«{title}» закончится в {end}. Продлить:", "more.opt": "{n} минут",
    "confirm.title": "«{title}» продлится до {end}", "confirm.sub": "Сдвигаются:", "confirm.warn": "После этого «{title}» закончится в {end}, позже отбоя ({bed}).",
    "confirm.yes": "Да, сдвинуть", "toast.shifted": "Задачи сдвинуты",
    "add.title": "Новая задача", "add.sub": "Появится в плане на сегодня.", "add.ph": "Например, физика, параграф 12", "add.start": "Начало", "add.end": "Конец", "add.type": "Тип", "add.save": "Добавить в план",
    "err.addtitle": "Напиши название задачи.", "err.addtime": "Укажи время начала и конца.", "err.addorder": "Конец должен быть позже начала.",
    "toast.added": "Добавлено: {title}", "toast.deleted": "Удалено: {title}", "toast.rest": "Добавлен отдых в {time}", "toast.moved": "«{title}» теперь в {time}", "toast.taskdone": "Задача выполнена",
    "toast.undone": "Отменено",
    "remove.title": "Что убрать из завтра?", "remove.sub": "Выбранная задача не попадёт в план на завтра.", "remove.none": "Убирать больше нечего.", "toast.removed": "Убрано из завтра: {title}",
    "aiplan.title": "Вот план на сегодня", "aiplan.note": "Проверь время и добавь в план.",
    "aiplan.conflict": "{n} из них пересекаются с задачами, которые уже есть в плане. Если выберешь «Добавить к плану», проверь время.",
    "aiplan.late": "«{title}» заканчивается в {end}, позже отбоя ({bed}).", "aiplan.add": "Добавить к плану", "aiplan.replace": "Заменить мои задачи (уроки и выполненное останутся)", "toast.planupdated": "План обновлён",
    "profile.title": "Твои данные", "profile.sub": "Эти данные видны только тебе.", "toast.saved": "Данные сохранены",
    "logout.title": "Удалить профиль?", "logout.sub": "Профиль, задачи, история и настройки будут удалены с этого устройства без возможности вернуть. Если хочешь сохранить прогресс, сначала скачай файл в настройках.",
    "logout.yes": "Да, удалить всё", "logout.export": "Сначала скачать данные",
    "reset.title": "Начать день заново?", "reset.sub": "Задачи вернутся к исходному плану, добавленные тобой пропадут. Настройки и история останутся.", "reset.yes": "Да, начать заново", "toast.reset": "День начат заново",

    "import.title": "Загрузить данные?", "import.sub": "Профиль «{name}» (@{nick}). Дней в истории: {days}.", "import.date": " Файл от {date}.",
    "import.warn": "Профиль, настройки и сегодняшний план на этом устройстве будут заменены данными из файла. История дней объединится.", "import.yes": "Да, загрузить",
    "toast.imported": "Данные загружены. С возвращением, {name}!",
    "import.err.unreadable": "Это не файл НеОпоздай: он не читается.", "import.err.notfile": "Это не файл НеОпоздай.", "import.err.newer": "Файл создан в более новой версии приложения.",
    "import.err.noprofile": "В файле нет профиля.", "import.err.size": "Файл слишком большой для НеОпоздай.", "import.err.read": "Не получилось прочитать файл.",

    "cal.title": "Напоминания в календарь", "cal.sub": "Файл откроется в календаре телефона. Сигналы будут приходить, даже когда НеОпоздай закрыт.",
    "cal.daily": "Каждый день: подъём и отбой", "cal.daily.sub": "утреннее и вечернее напоминания",
    "cal.school": "Будни: пора выходить в школу", "cal.school.sub": "за 10 минут до выхода",
    "cal.tasks": "Сегодняшние задачи", "cal.tasks.sub": "за 5 минут до начала",
    "cal.note": "Календарь не узнает, если ты сдвинешь задачу в приложении. Скачай файл ещё раз: события обновятся, а не задвоятся.",
    "cal.download": "Скачать файл календаря", "err.calnone": "Выбери хотя бы одно напоминание.", "toast.icsdl": "Файл скачивается. Открой его, чтобы добавить напоминания в календарь.",

    "toast.notif.off": "Уведомления выключены", "toast.notif.unsupported": "Этот браузер не поддерживает уведомления. Используй календарь.",
    "toast.notif.denied": "Браузер заблокировал уведомления для этого сайта. Разреши их в настройках сайта.", "toast.notif.on": "Уведомления включены",
    "toast.notif.refused": "Без разрешения уведомления не работают. Календарь работает и без него.", "toast.notif.test": "Тестовое уведомление отправлено",

    "set.title": "Настройки", "btn.edit": "Изменить",
    "set.mode": "Режим", "set.wake": "Подъём", "set.wake.sub": "утреннее напоминание придёт в это время", "set.sleep": "Сколько нужно сна",
    "sleep.kid": "для твоего возраста обычно 9–11 ч", "sleep.teen": "для твоего возраста обычно 8–10 ч",
    "set.travel": "Дорога до школы", "set.school.start": "Начало уроков", "set.school.end": "Конец уроков", "set.bed": "Отбой", "set.bed.sub": "вечернее напоминание в {time}",
    "err.school": "Конец уроков должен быть позже начала.",
    "set.look": "Внешний вид", "set.lang": "Язык", "set.color": "Цвет", "set.hue": "Свой оттенок",
    "pal.ocean": "Океан", "pal.violet": "Лаванда", "pal.rose": "Роза", "pal.sunset": "Закат", "pal.mint": "Мята",
    "set.sound.title": "Звук", "set.sound": "Звуки и вибрация", "set.sound.sub": "тихие сигналы при нажатиях",
    "set.notif": "Уведомления", "set.notif.tasks": "Напоминать о задачах", "set.notif.tasks.sub": "за 5 минут до начала",
    "set.notif.test": "Проверить уведомление", "set.notif.test.on": "Покажем тестовое сообщение", "set.notif.test.off": "Сначала включи уведомления на главном экране", "btn.test": "Проверить",
    "set.data": "Мои данные", "data.export": "Скачать прогресс", "data.export.sub": "Файл с профилем, настройками, сегодняшним планом и историей за выбранный период",
    "period.group": "Период", "period.7": "7 дней", "period.30": "30 дней", "period.all": "Всё", "data.export.btn": "Скачать мои данные", "toast.exported": "Файл скачивается. Ищи его в папке «Загрузки».",
    "data.import": "Загрузить из файла", "data.import.sub": "Для нового телефона или после очистки браузера. История объединится с текущей", "data.import.btn": "Выбрать файл",
    "data.note": "API-ключ в файл не попадает: его надёжнее вводить заново на каждом устройстве.",
    "set.ai": "Свой ИИ", "ai.model": "Модель / сервис", "ai.off": "Выкл",
    "key.label": "API-ключ", "key.sub": "Хранится только на этом устройстве. Не отправляй его никому.", "key.ph": "вставь ключ", "key.saved": "•••••••• (сохранён)",
    "model.label": "Модель (необязательно)", "model.sub": "Пусто = модель по умолчанию для сервиса", "model.ph": "например llama-3.3-70b-versatile",
    "key.save": "Сохранить ключ", "key.clear": "Удалить ключ", "toast.key.saved": "Ключ сохранён на этом устройстве", "toast.key.empty": "Вставь ключ в поле", "toast.key.cleared": "Ключ удалён",
    "ai.nokey": "Без ключа план собирается локально. Внутри Claude может работать встроенный ИИ. Чтобы умный ИИ был в браузере, выбери сервис и вставь свой API-ключ.",
    "set.help": "Помощь", "guide.row": "Гид по приложению", "guide.row.sub": "Claude покажет, что где находится", "btn.show": "Показать",
    "set.soon": "Скоро", "soon.health": "Apple Health, Google Fit", "soon.school": "Дневник.ру, Моя школа", "pill.soon": "Скоро",
    "pro.title": "НеОпоздай Pro", "pro.sub": "Базово приложение бесплатное. Pro: для тех, кому нужен умный разбор и спокойствие родителей.",
    "pro.1": "Умный ИИ без своего API-ключа", "pro.2": "Разбор: почему снова опоздал", "pro.3": "История дней и привычек сна", "pro.4": "Режим родителя: план ребёнка по ссылке",
    "pro.price": "Ориентир: ~149 ₽/мес или ~999 ₽/год · оплату пока не берём", "pro.btn.off": "Хочу Pro, когда запустите", "pro.btn.on": "Ты в списке: спасибо",
    "toast.pro": "Записали интерес к Pro", "toast.pro.already": "Уже в списке",
    "set.danger": "Осторожно", "btn.reset": "Начать день заново", "btn.delete": "Удалить профиль",
    "me.age": "{age} {years}",

    "rem.wake.title": "Доброе утро", "rem.wake.body": "Пора вставать.", "rem.wake.leave": " Выходи в {time}, чтобы не опоздать.", "rem.wake.plan": " План дня уже ждёт тебя.",
    "rem.leave.title": "Пора собираться", "rem.leave.body": "Через 10 минут выходи в школу (в {time}).",
    "rem.evening.title": "Скоро отбой", "rem.evening.body": "Через 30 минут отбой ({bed}). Собери сумку сейчас.",
    "rem.bed.title": "Пора спать", "rem.bed.body": "Отбой. Утром ты скажешь себе спасибо.",
    "rem.task.body": "Начало через 5 минут (в {time}).", "rem.test.body": "Проверка: уведомления работают.",
    "ics.wake": "подъём", "ics.wake.desc": "Доброе утро! Открой НеОпоздай и посмотри план дня.",
    "ics.evening": "скоро отбой", "ics.evening.desc": "Через 30 минут отбой ({bed}). Собери сумку.",
    "ics.bed": "отбой", "ics.bed.desc": "Пора спать.",
    "ics.school": "пора выходить в школу", "ics.school.desc": "Выходи в {leave}, уроки в {start}.",
    "ics.task.desc": "Задача из плана на сегодня.",

    "tour.skip": "Пропустить", "tour.next": "Дальше", "tour.back": "Назад", "tour.finish": "Поехали!", "tour.aria": "Гид по приложению",
    "tour.hi.title": "Привет! Я Claude", "tour.hi.text": "Точнее, его маленькая пиксельная копия. Я быстро покажу, где что лежит в НеОпоздай. Это займёт минуту.",
    "tour.ring.title": "Твой день по кругу", "tour.ring.text": "Каждая дуга на кольце — одна задача, а длина дуги — сколько она идёт. Яркие дуги уже сделаны, бледные ещё впереди, точка показывает «сейчас».",
    "tour.week.title": "Твоя неделя", "tour.week.text": "Столбики показывают, сколько дел ты выполнил за последние 7 дней. Заходи каждый день, и они будут расти.",
    "tour.ai.title": "Скажи словами", "tour.ai.text": "Напиши, что хочешь успеть, например «физика в 17:30, потом прогулка». Я разложу всё по времени, а ты проверишь и добавишь в план.",
    "tour.tasks.title": "Отмечай дела", "tour.tasks.text": "«Готово» освобождает время, если закончил раньше. «Нужно больше времени» сдвигает остальные задачи, чтобы ничего не наползало. Любое действие можно отменить.",
    "tour.add.title": "Новая задача", "tour.add.text": "Эта кнопка всегда под рукой: добавь своё дело в любое время дня.",
    "tour.evening.title": "Вечером подведи итог", "tour.evening.text": "Отметь, как себя чувствуешь, посмотри совет и подготовь завтра: добавь запас по времени или убери лишнее.",
    "tour.remind.title": "Напоминания", "tour.remind.text": "Включи уведомления, и я напомню про подъём, школу и отбой, пока приложение открыто. А файл календаря напомнит, даже когда оно закрыто.",
    "tour.settings.title": "Настройки и данные", "tour.settings.text": "Здесь язык, цвет, режим сна, школа и свой ИИ. А ещё прогресс можно скачать файлом и загрузить на другом телефоне.",
    "tour.bye.title": "Готово! Нас тут целая компания", "tour.bye.text": "Если что-то забудешь, гид всегда можно открыть снова в настройках. Удачного дня!"
  };

  D.en = {
    "app.tag": "Your plan. Your rhythm.",
    "lang.name": "English",
    "common.cancel": "Cancel", "common.save": "Save", "common.done": "Done",
    "unit.min": "{n} min", "unit.h": "{n} h",

    "cat.school": "School", "cat.homework": "Homework", "cat.rest": "Rest", "cat.exam": "Exams", "cat.other": "Other",
    "tpl.t1": "School lessons", "tpl.t2": "Algebra homework", "tpl.t3": "Walk", "tpl.t4": "Exam prep",

    "hi.night": "Good night, {name}", "hi.morning": "Good morning, {name}", "hi.day": "Good afternoon, {name}", "hi.evening": "Good evening, {name}",
    "chip.bed": "Bedtime {time}", "chip.leave": "Leave at {time}", "chip.shifted": "Shifted: {n}",
    "ring.aria": "Day ring: {done} of {total} done", "ring.done": "done",

    "week.title": "Your week", "week.sum": "{done} of {total} done", "week.none": "history appears tomorrow", "week.bar": "{date}: {done} of {total}",

    "ai.title.claude": "Ask Claude", "ai.title.local": "Plan your day in words",
    "ai.lead": "Write your tasks in your own words and the plan builds itself.",
    "ai.label": "What do you want to do today", "ai.ph": "For example: school 8:40 to 15:25, then physics and a walk",
    "ai.send": "Build the plan", "ai.working": "Building the plan", "ai.stop": "Stop",
    "ai.mode.claude": "Powered by Claude: understands complex phrasing.",
    "ai.mode.own": "Your own AI: {prov}. The key stays on this device.",
    "ai.mode.nokey": "An AI service is selected but no key is saved: Settings → Your own AI.",
    "ai.mode.local": "Local mode. For smart AI use Claude or your own API key in settings.",
    "ai.err.empty": "Write what you want to get done today.",
    "ai.err.noplan": "Could not build a plan. Try describing your tasks in more detail.",
    "ai.err.generic": "Could not build a plan.",
    "ai.err.catch": "Something went wrong while planning. Try again.",
    "ai.err.rate": "Too many requests or the Claude limit is used up. Try again later.",
    "ai.err.session": "Please sign in to Claude again and retry.",
    "ai.err.claude": "Claude could not build the plan. Try again or describe the tasks more simply.",
    "ai.err.fallback": "AI: {msg}. Trying the local plan…",
    "ai.err.badjson": "The AI replied in an unexpected format. Try again or simplify the text.",
    "ai.err.unavail": "AI unavailable: {msg}. You can switch off Your own AI in settings to use the local plan.",
    "ai.err.localonly": "Local mode only understands Russian text. Connect Claude or your own AI in settings, or add tasks with the Task button.",
    "ai.err.unknown": "error", "ai.err.network": "network error",

    "plan.title": "Today's plan",
    "plan.empty.claude": "No tasks for today. Ask Claude to plan your day or tap Task.",
    "plan.empty.plain": "No tasks for today. Write your tasks in the box above or tap Task.",
    "banner.late": "“{title}” ends at {end}, but bedtime is {bed}. Think about what you can drop or move.",
    "fab": "Task", "fab.aria": "Add a task",

    "chip.now": "Now", "chip.shift": "Shifted by {n} min", "chip.late": "Time has passed",
    "task.delete": "Delete task", "task.undone": "Put back in plan", "task.done": "Done", "task.more": "Need more time",

    "sec.feel": "How do you feel", "face.group": "Tiredness level", "face.hint": "Tell us how you feel",
    "face.0": "Energetic", "face.1": "Good", "face.2": "So-so", "face.3": "Tired", "face.4": "Exhausted",
    "sec.evening": "Evening summary",
    "stat.done": "Tasks done", "stat.of": "{a} of {b}", "stat.shifted": "Tasks shifted",
    "sub.none": "No tasks today", "sub.all": "Everything done, great day!", "sub.half": "You did well today!", "sub.zero": "The day is still ahead", "sub.some": "What matters is that you keep moving",
    "tip.shifted": "You shifted {n} {tasks} today. Add a time buffer tomorrow or drop one task?",
    "tip.tired": "You are tired. Tomorrow you can add a time buffer or drop one task.",
    "tip.ok": "Everything is steady today. No need for a buffer tomorrow, but it is there if you want it.",
    "buf.add": "Add a buffer for tomorrow", "buf.on": "Buffer added. Remove", "remove.btn": "Remove a task from tomorrow",
    "toast.buf.on": "Buffer for tomorrow added", "toast.buf.off": "Buffer for tomorrow removed",
    "sec.tomorrow": "Tomorrow's plan · {date}", "tomorrow.empty": "No tasks tomorrow.",
    "tomorrow.buffer": "15 minutes added to homework and exam prep.", "tomorrow.removed": "Tasks removed: {n}.",
    "tomorrow.restore": "Restore all", "toast.restored": "All tasks restored",

    "sec.remind": "Reminders",
    "rem.eve.card": "Evening reminder", "rem.eve.text": "Bedtime in 30 minutes ({bed}). Pack your bag now and sleep 10 minutes longer in the morning.",
    "rem.morn.card": "Morning reminder", "rem.morn.text": "Wake up at {wake}. {sleep} h are set aside for sleep.", "rem.morn.leave": " Leave at {time} so you are not late.",
    "notif.title": "Browser notifications", "notif.unsupported": "This browser does not support them", "notif.denied": "Blocked in the site settings",
    "notif.on": "On: they arrive while the app is open", "notif.off": "Off", "notif.enable": "Turn on", "notif.disable": "Turn off",
    "notif.cal": "Add to calendar (.ics)",
    "notif.note": "While the app is open, reminders arrive here. When it is closed, your phone calendar takes over: add the file once.",
    "credit": "Made together with Claude", "toast.credit": "Made together with Claude. Have a great day!",

    "reg.title": "Let's get acquainted",
    "reg.lead": "Name, age and sleep routine, so the plan and bedtime fit you. We do not ask for height or weight. Data is stored in this browser.",
    "field.name": "Name", "ph.name": "What is your name", "field.nick": "Nickname", "ph.nick": "for example, alex_09", "field.age": "Age", "ph.age": "for example, 15",
    "field.wake": "Wake-up time", "field.sleep": "Hours of sleep needed", "reg.sleepnote": "Bedtime is calculated from this. You can change everything later in settings.",
    "reg.create": "Create profile", "reg.import": "I have a data file",
    "reg.note": "New phone or browser? Load the file you downloaded earlier and your progress comes back.",
    "err.name": "Write your name.", "err.nick": "Nickname: 3 to 20 characters, letters, digits, dot, dash or underscore, no spaces.",
    "err.age": "Age must be between 5 and 99.", "err.wake": "Set your wake-up time.", "err.sleep": "Sleep: choose 6 to 12 hours.",
    "toast.hello": "Hi, {name}!",
    "store.note": "Progress is saved only in this browser. If you clear browser data or open the link on another device it will not be there. To move it, download the file in the My data section. Cloud saving between devices works only inside Claude.",

    "done.title": "Task done?", "done.sub": "“{title}”. Finished on time or early?", "done.ontime": "Finished on time", "done.early": "Finished {n} minutes early",
    "freed.title": "{n} {minutes} freed up", "freed.sub": "{start}–{end}. What to do with it?", "freed.rest": "Rest", "freed.next": "Next task", "freed.at": "at {time}",
    "freed.custom": "Something else", "freed.keep": "Leave it free", "freed.resttitle": "Rest",
    "custom.title": "What will you do?", "field.title": "Title", "custom.ph": "For example, read", "custom.add": "Add", "err.title": "Write a title.",
    "more.title": "For how long?", "more.sub": "“{title}” ends at {end}. Extend by:", "more.opt": "{n} minutes",
    "confirm.title": "“{title}” will run until {end}", "confirm.sub": "These move:", "confirm.warn": "After this “{title}” ends at {end}, later than bedtime ({bed}).",
    "confirm.yes": "Yes, shift", "toast.shifted": "Tasks shifted",
    "add.title": "New task", "add.sub": "It will appear in today's plan.", "add.ph": "For example, physics, chapter 12", "add.start": "Start", "add.end": "End", "add.type": "Type", "add.save": "Add to plan",
    "err.addtitle": "Write a task title.", "err.addtime": "Set the start and end time.", "err.addorder": "The end must be later than the start.",
    "toast.added": "Added: {title}", "toast.deleted": "Deleted: {title}", "toast.rest": "Rest added at {time}", "toast.moved": "“{title}” is now at {time}", "toast.taskdone": "Task done",
    "toast.undone": "Undone",
    "remove.title": "What to remove from tomorrow?", "remove.sub": "The chosen task will not be in tomorrow's plan.", "remove.none": "Nothing left to remove.", "toast.removed": "Removed from tomorrow: {title}",
    "aiplan.title": "Here is today's plan", "aiplan.note": "Check the times and add it to your plan.",
    "aiplan.conflict": "{n} of them overlap tasks already in your plan. If you choose Add to plan, check the times.",
    "aiplan.late": "“{title}” ends at {end}, later than bedtime ({bed}).", "aiplan.add": "Add to plan", "aiplan.replace": "Replace my tasks (lessons and finished ones stay)", "toast.planupdated": "Plan updated",
    "profile.title": "Your details", "profile.sub": "Only you can see these.", "toast.saved": "Details saved",
    "logout.title": "Delete profile?", "logout.sub": "Your profile, tasks, history and settings will be deleted from this device and cannot be restored. To keep your progress, download the file in settings first.",
    "logout.yes": "Yes, delete everything", "logout.export": "Download my data first",
    "reset.title": "Start the day over?", "reset.sub": "Tasks go back to the original plan and the ones you added disappear. Settings and history stay.", "reset.yes": "Yes, start over", "toast.reset": "Day restarted",

    "import.title": "Load data?", "import.sub": "Profile “{name}” (@{nick}). Days in history: {days}.", "import.date": " File from {date}.",
    "import.warn": "The profile, settings and today's plan on this device will be replaced with the data from the file. Day history will be merged.", "import.yes": "Yes, load it",
    "toast.imported": "Data loaded. Welcome back, {name}!",
    "import.err.unreadable": "This is not a НеОпоздай file: it cannot be read.", "import.err.notfile": "This is not a НеОпоздай file.", "import.err.newer": "The file was made in a newer version of the app.",
    "import.err.noprofile": "There is no profile in the file.", "import.err.size": "The file is too big for НеОпоздай.", "import.err.read": "Could not read the file.",

    "cal.title": "Reminders to calendar", "cal.sub": "The file opens in your phone calendar. Alerts arrive even when НеОпоздай is closed.",
    "cal.daily": "Every day: wake-up and bedtime", "cal.daily.sub": "morning and evening reminders",
    "cal.school": "Weekdays: time to leave for school", "cal.school.sub": "10 minutes before leaving",
    "cal.tasks": "Today's tasks", "cal.tasks.sub": "5 minutes before the start",
    "cal.note": "The calendar will not know if you shift a task in the app. Download the file again: events update instead of doubling.",
    "cal.download": "Download calendar file", "err.calnone": "Choose at least one reminder.", "toast.icsdl": "The file is downloading. Open it to add the reminders to your calendar.",

    "toast.notif.off": "Notifications turned off", "toast.notif.unsupported": "This browser does not support notifications. Use the calendar.",
    "toast.notif.denied": "The browser blocked notifications for this site. Allow them in the site settings.", "toast.notif.on": "Notifications turned on",
    "toast.notif.refused": "Notifications do not work without permission. The calendar works without it.", "toast.notif.test": "Test notification sent",

    "set.title": "Settings", "btn.edit": "Edit",
    "set.mode": "Routine", "set.wake": "Wake-up", "set.wake.sub": "the morning reminder arrives at this time", "set.sleep": "Hours of sleep needed",
    "sleep.kid": "usually 9–11 h at your age", "sleep.teen": "usually 8–10 h at your age",
    "set.travel": "Trip to school", "set.school.start": "Lessons start", "set.school.end": "Lessons end", "set.bed": "Bedtime", "set.bed.sub": "evening reminder at {time}",
    "err.school": "Lessons must end later than they start.",
    "set.look": "Appearance", "set.lang": "Language", "set.color": "Color", "set.hue": "Custom shade",
    "pal.ocean": "Ocean", "pal.violet": "Lavender", "pal.rose": "Rose", "pal.sunset": "Sunset", "pal.mint": "Mint",
    "set.sound.title": "Sound", "set.sound": "Sounds and vibration", "set.sound.sub": "quiet signals when you tap",
    "set.notif": "Notifications", "set.notif.tasks": "Remind about tasks", "set.notif.tasks.sub": "5 minutes before the start",
    "set.notif.test": "Test notification", "set.notif.test.on": "We will show a test message", "set.notif.test.off": "Turn on notifications on the main screen first", "btn.test": "Test",
    "set.data": "My data", "data.export": "Download progress", "data.export.sub": "A file with your profile, settings, today's plan and history for the chosen period",
    "period.group": "Period", "period.7": "7 days", "period.30": "30 days", "period.all": "All", "data.export.btn": "Download my data", "toast.exported": "The file is downloading. Look in your Downloads folder.",
    "data.import": "Load from file", "data.import.sub": "For a new phone or after clearing the browser. History is merged with the current one", "data.import.btn": "Choose file",
    "data.note": "The API key is not in the file: it is safer to enter it again on each device.",
    "set.ai": "Your own AI", "ai.model": "Model / service", "ai.off": "Off",
    "key.label": "API key", "key.sub": "Stored only on this device. Do not send it to anyone.", "key.ph": "paste the key", "key.saved": "•••••••• (saved)",
    "model.label": "Model (optional)", "model.sub": "Empty = the service default model", "model.ph": "for example llama-3.3-70b-versatile",
    "key.save": "Save key", "key.clear": "Delete key", "toast.key.saved": "Key saved on this device", "toast.key.empty": "Paste the key into the field", "toast.key.cleared": "Key deleted",
    "ai.nokey": "Without a key the plan is built locally. Inside Claude the built-in AI can work. For smart AI in the browser pick a service and paste your own API key.",
    "set.help": "Help", "guide.row": "App guide", "guide.row.sub": "Claude shows what is where", "btn.show": "Show",
    "set.soon": "Coming soon", "soon.health": "Apple Health, Google Fit", "soon.school": "School diary apps", "pill.soon": "Soon",
    "pro.title": "НеОпоздай Pro", "pro.sub": "The app is free at its core. Pro is for those who want smart analysis and parents' peace of mind.",
    "pro.1": "Smart AI without your own API key", "pro.2": "Review: why you were late again", "pro.3": "History of days and sleep habits", "pro.4": "Parent mode: your child's plan by link",
    "pro.price": "Guide price: ~$2/month or ~$13/year · no payments yet", "pro.btn.off": "I want Pro when you launch", "pro.btn.on": "You are on the list: thanks",
    "toast.pro": "Noted your interest in Pro", "toast.pro.already": "Already on the list",
    "set.danger": "Careful", "btn.reset": "Start the day over", "btn.delete": "Delete profile",
    "me.age": "{age} {years}",

    "rem.wake.title": "Good morning", "rem.wake.body": "Time to get up.", "rem.wake.leave": " Leave at {time} so you are not late.", "rem.wake.plan": " Your day plan is waiting.",
    "rem.leave.title": "Time to get ready", "rem.leave.body": "Leave for school in 10 minutes (at {time}).",
    "rem.evening.title": "Bedtime soon", "rem.evening.body": "Bedtime in 30 minutes ({bed}). Pack your bag now.",
    "rem.bed.title": "Time to sleep", "rem.bed.body": "Bedtime. You will thank yourself in the morning.",
    "rem.task.body": "Starts in 5 minutes (at {time}).", "rem.test.body": "Test: notifications work.",
    "ics.wake": "wake-up", "ics.wake.desc": "Good morning! Open НеОпоздай and check your day plan.",
    "ics.evening": "bedtime soon", "ics.evening.desc": "Bedtime in 30 minutes ({bed}). Pack your bag.",
    "ics.bed": "bedtime", "ics.bed.desc": "Time to sleep.",
    "ics.school": "time to leave for school", "ics.school.desc": "Leave at {leave}, lessons at {start}.",
    "ics.task.desc": "Task from today's plan.",

    "tour.skip": "Skip", "tour.next": "Next", "tour.back": "Back", "tour.finish": "Let's go!", "tour.aria": "App guide",
    "tour.hi.title": "Hi! I'm Claude", "tour.hi.text": "Well, a tiny pixel copy of it. I will quickly show you what is where in НеОпоздай. It takes a minute.",
    "tour.ring.title": "Your day in a circle", "tour.ring.text": "Each arc on the ring is one task and its length is how long it lasts. Bright arcs are done, pale ones are still ahead, and the dot shows now.",
    "tour.week.title": "Your week", "tour.week.text": "The bars show how many tasks you finished over the last 7 days. Come back every day and they will grow.",
    "tour.ai.title": "Say it in words", "tour.ai.text": "Write what you want to get done, for example “physics at 17:30, then a walk”. I will lay it out in time and you check it and add it to your plan.",
    "tour.tasks.title": "Check off tasks", "tour.tasks.text": "Done frees up time if you finished early. Need more time shifts the other tasks so nothing overlaps. Any action can be undone.",
    "tour.add.title": "New task", "tour.add.text": "This button is always at hand: add your own task at any time of the day.",
    "tour.evening.title": "Sum up the evening", "tour.evening.text": "Tell us how you feel, read the tip and prepare tomorrow: add a time buffer or drop something.",
    "tour.remind.title": "Reminders", "tour.remind.text": "Turn on notifications and I will remind you about wake-up, school and bedtime while the app is open. The calendar file reminds you even when it is closed.",
    "tour.settings.title": "Settings and data", "tour.settings.text": "Language, color, sleep routine, school and your own AI live here. You can also download your progress as a file and load it on another phone.",
    "tour.bye.title": "Done! There is a whole crew of us", "tour.bye.text": "If you forget something, you can open the guide again in settings. Have a great day!"
  };

  D.es = {
    "app.tag": "Tu plan. Tu ritmo.",
    "lang.name": "español",
    "common.cancel": "Cancelar", "common.save": "Guardar", "common.done": "Listo",
    "unit.min": "{n} min", "unit.h": "{n} h",

    "cat.school": "Escuela", "cat.homework": "Deberes", "cat.rest": "Descanso", "cat.exam": "Exámenes", "cat.other": "Otro",
    "tpl.t1": "Clases en la escuela", "tpl.t2": "Deberes de álgebra", "tpl.t3": "Paseo", "tpl.t4": "Preparación de exámenes",

    "hi.night": "Buenas noches, {name}", "hi.morning": "Buenos días, {name}", "hi.day": "Buenas tardes, {name}", "hi.evening": "Buenas noches, {name}",
    "chip.bed": "A dormir a las {time}", "chip.leave": "Salir a las {time}", "chip.shifted": "Movidas: {n}",
    "ring.aria": "Anillo del día: {done} de {total} hechas", "ring.done": "hecho",

    "week.title": "Tu semana", "week.sum": "{done} de {total} hechas", "week.none": "el historial aparece mañana", "week.bar": "{date}: {done} de {total}",

    "ai.title.claude": "Pregunta a Claude", "ai.title.local": "Planea tu día con palabras",
    "ai.lead": "Escribe tus tareas con tus palabras y el plan se arma solo.",
    "ai.label": "Qué quieres hacer hoy", "ai.ph": "Por ejemplo: escuela de 8:40 a 15:25, luego física y paseo",
    "ai.send": "Armar el plan", "ai.working": "Armando el plan", "ai.stop": "Detener",
    "ai.mode.claude": "Funciona con Claude: entiende frases complejas.",
    "ai.mode.own": "Tu propia IA: {prov}. La clave se queda en este dispositivo.",
    "ai.mode.nokey": "Hay un servicio de IA elegido pero no hay clave guardada: Ajustes → Tu propia IA.",
    "ai.mode.local": "Modo local. Para una IA inteligente usa Claude o tu propia clave API en ajustes.",
    "ai.err.empty": "Escribe qué quieres hacer hoy.",
    "ai.err.noplan": "No se pudo armar el plan. Intenta describir las tareas con más detalle.",
    "ai.err.generic": "No se pudo armar el plan.",
    "ai.err.catch": "Algo falló al planear. Inténtalo de nuevo.",
    "ai.err.rate": "Demasiadas solicitudes o se acabó el límite de Claude. Inténtalo más tarde.",
    "ai.err.session": "Vuelve a iniciar sesión en Claude e inténtalo otra vez.",
    "ai.err.claude": "Claude no pudo armar el plan. Inténtalo de nuevo o describe las tareas más simple.",
    "ai.err.fallback": "IA: {msg}. Probando el plan local…",
    "ai.err.badjson": "La IA respondió en un formato inesperado. Inténtalo de nuevo o simplifica el texto.",
    "ai.err.unavail": "IA no disponible: {msg}. Puedes apagar Tu propia IA en ajustes para usar el plan local.",
    "ai.err.localonly": "El modo local solo entiende texto en ruso. Conecta Claude o tu propia IA en ajustes, o añade tareas con el botón Tarea.",
    "ai.err.unknown": "error", "ai.err.network": "error de red",

    "plan.title": "Plan del día",
    "plan.empty.claude": "Hoy no hay tareas. Pide a Claude que planee tu día o pulsa Tarea.",
    "plan.empty.plain": "Hoy no hay tareas. Escribe tus tareas en el cuadro de arriba o pulsa Tarea.",
    "banner.late": "«{title}» termina a las {end}, pero la hora de dormir es {bed}. Piensa qué puedes quitar o mover.",
    "fab": "Tarea", "fab.aria": "Añadir tarea",

    "chip.now": "Ahora", "chip.shift": "Movida {n} min", "chip.late": "Ya pasó la hora",
    "task.delete": "Eliminar tarea", "task.undone": "Volver al plan", "task.done": "Hecho", "task.more": "Necesito más tiempo",

    "sec.feel": "Cómo te sientes", "face.group": "Nivel de cansancio", "face.hint": "Marca cómo te sientes",
    "face.0": "Con energía", "face.1": "Bien", "face.2": "Regular", "face.3": "Cansado", "face.4": "Sin fuerzas",
    "sec.evening": "Resumen de la tarde",
    "stat.done": "Tareas hechas", "stat.of": "{a} de {b}", "stat.shifted": "Tareas movidas",
    "sub.none": "Hoy no hubo tareas", "sub.all": "¡Todo hecho, gran día!", "sub.half": "¡Hoy lo hiciste muy bien!", "sub.zero": "El día aún está por delante", "sub.some": "Lo importante es que sigues avanzando",
    "tip.shifted": "Hoy moviste {n} {tasks}. ¿Añadir margen de tiempo mañana o quitar una tarea?",
    "tip.tired": "Estás cansado. Mañana puedes añadir margen de tiempo o quitar una tarea.",
    "tip.ok": "Hoy todo va tranquilo. No hace falta margen para mañana, pero ahí lo tienes si quieres.",
    "buf.add": "Añadir margen para mañana", "buf.on": "Margen añadido. Quitar", "remove.btn": "Quitar una tarea de mañana",
    "toast.buf.on": "Margen para mañana añadido", "toast.buf.off": "Margen para mañana quitado",
    "sec.tomorrow": "Plan de mañana · {date}", "tomorrow.empty": "Mañana no hay tareas.",
    "tomorrow.buffer": "Se añadieron 15 minutos a los deberes y a la preparación.", "tomorrow.removed": "Tareas quitadas: {n}.",
    "tomorrow.restore": "Devolver todas", "toast.restored": "Todas las tareas devueltas",

    "sec.remind": "Recordatorios",
    "rem.eve.card": "Recordatorio de la tarde", "rem.eve.text": "A dormir en 30 minutos ({bed}). Prepara la mochila ahora y mañana dormirás 10 minutos más.",
    "rem.morn.card": "Recordatorio de la mañana", "rem.morn.text": "Despertar a las {wake}. Se reservan {sleep} h para dormir.", "rem.morn.leave": " Sal a las {time} para no llegar tarde.",
    "notif.title": "Notificaciones del navegador", "notif.unsupported": "Este navegador no las admite", "notif.denied": "Bloqueadas en los ajustes del sitio",
    "notif.on": "Activadas: llegan mientras la app está abierta", "notif.off": "Desactivadas", "notif.enable": "Activar", "notif.disable": "Desactivar",
    "notif.cal": "Añadir al calendario (.ics)",
    "notif.note": "Mientras la app está abierta, los recordatorios llegan aquí. Si está cerrada, los envía el calendario del teléfono: añade el archivo una vez.",
    "credit": "Hecho junto con Claude", "toast.credit": "Hecho junto con Claude. ¡Que tengas un gran día!",

    "reg.title": "Vamos a conocernos",
    "reg.lead": "Nombre, edad y rutina de sueño, para que el plan y la hora de dormir sean tuyos. No preguntamos estatura ni peso. Los datos se guardan en este navegador.",
    "field.name": "Nombre", "ph.name": "Cómo te llamas", "field.nick": "Apodo", "ph.nick": "por ejemplo, alex_09", "field.age": "Edad", "ph.age": "por ejemplo, 15",
    "field.wake": "Hora de despertar", "field.sleep": "Horas de sueño necesarias", "reg.sleepnote": "De aquí se calcula la hora de dormir. Luego puedes cambiar todo en ajustes.",
    "reg.create": "Crear perfil", "reg.import": "Tengo un archivo de datos",
    "reg.note": "¿Teléfono o navegador nuevo? Carga el archivo que descargaste antes y vuelve tu progreso.",
    "err.name": "Escribe tu nombre.", "err.nick": "Apodo: de 3 a 20 caracteres, letras, números, punto, guion o guion bajo, sin espacios.",
    "err.age": "La edad debe estar entre 5 y 99.", "err.wake": "Indica la hora de despertar.", "err.sleep": "Sueño: elige de 6 a 12 horas.",
    "toast.hello": "¡Hola, {name}!",
    "store.note": "El progreso se guarda solo en este navegador. Si borras los datos del navegador o abres el enlace en otro dispositivo, no estará. Para llevarlo, descarga el archivo en la sección Mis datos. El guardado en la nube entre dispositivos solo funciona dentro de Claude.",

    "done.title": "¿Tarea hecha?", "done.sub": "«{title}». ¿Terminaste a tiempo o antes?", "done.ontime": "Terminé a tiempo", "done.early": "Terminé {n} minutos antes",
    "freed.title": "Se liberaron {n} {minutes}", "freed.sub": "{start}–{end}. ¿En qué lo usas?", "freed.rest": "Descansar", "freed.next": "Siguiente tarea", "freed.at": "a las {time}",
    "freed.custom": "Otra cosa", "freed.keep": "Dejarlo libre", "freed.resttitle": "Descanso",
    "custom.title": "¿Qué vas a hacer?", "field.title": "Título", "custom.ph": "Por ejemplo, leer", "custom.add": "Añadir", "err.title": "Escribe un título.",
    "more.title": "¿Cuánto más?", "more.sub": "«{title}» termina a las {end}. Alargar:", "more.opt": "{n} minutos",
    "confirm.title": "«{title}» durará hasta las {end}", "confirm.sub": "Se mueven:", "confirm.warn": "Después «{title}» termina a las {end}, más tarde que la hora de dormir ({bed}).",
    "confirm.yes": "Sí, mover", "toast.shifted": "Tareas movidas",
    "add.title": "Nueva tarea", "add.sub": "Aparecerá en el plan de hoy.", "add.ph": "Por ejemplo, física, capítulo 12", "add.start": "Inicio", "add.end": "Fin", "add.type": "Tipo", "add.save": "Añadir al plan",
    "err.addtitle": "Escribe el título de la tarea.", "err.addtime": "Indica la hora de inicio y de fin.", "err.addorder": "El fin debe ser después del inicio.",
    "toast.added": "Añadido: {title}", "toast.deleted": "Eliminado: {title}", "toast.rest": "Descanso añadido a las {time}", "toast.moved": "«{title}» ahora a las {time}", "toast.taskdone": "Tarea hecha",
    "toast.undone": "Deshecho",
    "remove.title": "¿Qué quitar de mañana?", "remove.sub": "La tarea elegida no estará en el plan de mañana.", "remove.none": "Ya no queda nada que quitar.", "toast.removed": "Quitado de mañana: {title}",
    "aiplan.title": "Este es el plan de hoy", "aiplan.note": "Revisa las horas y añádelo al plan.",
    "aiplan.conflict": "{n} se solapan con tareas que ya están en el plan. Si eliges Añadir al plan, revisa las horas.",
    "aiplan.late": "«{title}» termina a las {end}, más tarde que la hora de dormir ({bed}).", "aiplan.add": "Añadir al plan", "aiplan.replace": "Reemplazar mis tareas (las clases y lo hecho se quedan)", "toast.planupdated": "Plan actualizado",
    "profile.title": "Tus datos", "profile.sub": "Solo tú ves estos datos.", "toast.saved": "Datos guardados",
    "logout.title": "¿Eliminar el perfil?", "logout.sub": "El perfil, las tareas, el historial y los ajustes se borrarán de este dispositivo y no se podrán recuperar. Si quieres guardar tu progreso, primero descarga el archivo en ajustes.",
    "logout.yes": "Sí, borrar todo", "logout.export": "Primero descargar mis datos",
    "reset.title": "¿Empezar el día de nuevo?", "reset.sub": "Las tareas vuelven al plan original y las que añadiste desaparecen. Los ajustes y el historial se quedan.", "reset.yes": "Sí, empezar de nuevo", "toast.reset": "Día reiniciado",

    "import.title": "¿Cargar los datos?", "import.sub": "Perfil «{name}» (@{nick}). Días en el historial: {days}.", "import.date": " Archivo del {date}.",
    "import.warn": "El perfil, los ajustes y el plan de hoy de este dispositivo se reemplazarán con los datos del archivo. El historial de días se combinará.", "import.yes": "Sí, cargar",
    "toast.imported": "Datos cargados. ¡Bienvenido de nuevo, {name}!",
    "import.err.unreadable": "Este no es un archivo de НеОпоздай: no se puede leer.", "import.err.notfile": "Este no es un archivo de НеОпоздай.", "import.err.newer": "El archivo se creó con una versión más nueva de la app.",
    "import.err.noprofile": "El archivo no tiene perfil.", "import.err.size": "El archivo es demasiado grande para НеОпоздай.", "import.err.read": "No se pudo leer el archivo.",

    "cal.title": "Recordatorios al calendario", "cal.sub": "El archivo se abre en el calendario del teléfono. Las alertas llegan aunque НеОпоздай esté cerrada.",
    "cal.daily": "Cada día: despertar y dormir", "cal.daily.sub": "recordatorios de la mañana y de la tarde",
    "cal.school": "Días de clase: hora de salir a la escuela", "cal.school.sub": "10 minutos antes de salir",
    "cal.tasks": "Tareas de hoy", "cal.tasks.sub": "5 minutos antes del inicio",
    "cal.note": "El calendario no sabrá si mueves una tarea en la app. Descarga el archivo otra vez: los eventos se actualizan en lugar de duplicarse.",
    "cal.download": "Descargar archivo de calendario", "err.calnone": "Elige al menos un recordatorio.", "toast.icsdl": "El archivo se está descargando. Ábrelo para añadir los recordatorios al calendario.",

    "toast.notif.off": "Notificaciones desactivadas", "toast.notif.unsupported": "Este navegador no admite notificaciones. Usa el calendario.",
    "toast.notif.denied": "El navegador bloqueó las notificaciones de este sitio. Permítelas en los ajustes del sitio.", "toast.notif.on": "Notificaciones activadas",
    "toast.notif.refused": "Sin permiso las notificaciones no funcionan. El calendario funciona sin él.", "toast.notif.test": "Notificación de prueba enviada",

    "set.title": "Ajustes", "btn.edit": "Cambiar",
    "set.mode": "Rutina", "set.wake": "Despertar", "set.wake.sub": "el recordatorio de la mañana llega a esta hora", "set.sleep": "Horas de sueño necesarias",
    "sleep.kid": "a tu edad suelen ser 9–11 h", "sleep.teen": "a tu edad suelen ser 8–10 h",
    "set.travel": "Camino a la escuela", "set.school.start": "Inicio de clases", "set.school.end": "Fin de clases", "set.bed": "Hora de dormir", "set.bed.sub": "recordatorio de la tarde a las {time}",
    "err.school": "El fin de las clases debe ser después del inicio.",
    "set.look": "Apariencia", "set.lang": "Idioma", "set.color": "Color", "set.hue": "Tono propio",
    "pal.ocean": "Océano", "pal.violet": "Lavanda", "pal.rose": "Rosa", "pal.sunset": "Atardecer", "pal.mint": "Menta",
    "set.sound.title": "Sonido", "set.sound": "Sonidos y vibración", "set.sound.sub": "señales suaves al pulsar",
    "set.notif": "Notificaciones", "set.notif.tasks": "Recordar las tareas", "set.notif.tasks.sub": "5 minutos antes del inicio",
    "set.notif.test": "Probar notificación", "set.notif.test.on": "Mostraremos un mensaje de prueba", "set.notif.test.off": "Primero activa las notificaciones en la pantalla principal", "btn.test": "Probar",
    "set.data": "Mis datos", "data.export": "Descargar progreso", "data.export.sub": "Un archivo con el perfil, los ajustes, el plan de hoy y el historial del periodo elegido",
    "period.group": "Periodo", "period.7": "7 días", "period.30": "30 días", "period.all": "Todo", "data.export.btn": "Descargar mis datos", "toast.exported": "El archivo se está descargando. Búscalo en la carpeta Descargas.",
    "data.import": "Cargar desde archivo", "data.import.sub": "Para un teléfono nuevo o tras borrar el navegador. El historial se combina con el actual", "data.import.btn": "Elegir archivo",
    "data.note": "La clave API no va en el archivo: es más seguro escribirla de nuevo en cada dispositivo.",
    "set.ai": "Tu propia IA", "ai.model": "Modelo / servicio", "ai.off": "Apagado",
    "key.label": "Clave API", "key.sub": "Se guarda solo en este dispositivo. No se la envíes a nadie.", "key.ph": "pega la clave", "key.saved": "•••••••• (guardada)",
    "model.label": "Modelo (opcional)", "model.sub": "Vacío = modelo por defecto del servicio", "model.ph": "por ejemplo llama-3.3-70b-versatile",
    "key.save": "Guardar clave", "key.clear": "Borrar clave", "toast.key.saved": "Clave guardada en este dispositivo", "toast.key.empty": "Pega la clave en el campo", "toast.key.cleared": "Clave borrada",
    "ai.nokey": "Sin clave el plan se arma en local. Dentro de Claude puede funcionar la IA integrada. Para una IA inteligente en el navegador elige un servicio y pega tu clave API.",
    "set.help": "Ayuda", "guide.row": "Guía de la app", "guide.row.sub": "Claude te muestra qué hay y dónde", "btn.show": "Mostrar",
    "set.soon": "Próximamente", "soon.health": "Apple Health, Google Fit", "soon.school": "Diarios escolares", "pill.soon": "Pronto",
    "pro.title": "НеОпоздай Pro", "pro.sub": "La app es gratis en lo básico. Pro es para quien quiere análisis inteligente y tranquilidad para los padres.",
    "pro.1": "IA inteligente sin tu propia clave API", "pro.2": "Análisis: por qué llegaste tarde otra vez", "pro.3": "Historial de días y hábitos de sueño", "pro.4": "Modo padres: el plan del hijo por enlace",
    "pro.price": "Precio orientativo: ~2 €/mes o ~13 €/año · aún no se cobra", "pro.btn.off": "Quiero Pro cuando lo lancéis", "pro.btn.on": "Estás en la lista: gracias",
    "toast.pro": "Anotamos tu interés en Pro", "toast.pro.already": "Ya estás en la lista",
    "set.danger": "Cuidado", "btn.reset": "Empezar el día de nuevo", "btn.delete": "Eliminar perfil",
    "me.age": "{age} {years}",

    "rem.wake.title": "Buenos días", "rem.wake.body": "Hora de levantarse.", "rem.wake.leave": " Sal a las {time} para no llegar tarde.", "rem.wake.plan": " El plan del día ya te espera.",
    "rem.leave.title": "Hora de prepararse", "rem.leave.body": "Sal a la escuela en 10 minutos (a las {time}).",
    "rem.evening.title": "Pronto a dormir", "rem.evening.body": "A dormir en 30 minutos ({bed}). Prepara la mochila ahora.",
    "rem.bed.title": "Hora de dormir", "rem.bed.body": "A dormir. Por la mañana te lo agradecerás.",
    "rem.task.body": "Empieza en 5 minutos (a las {time}).", "rem.test.body": "Prueba: las notificaciones funcionan.",
    "ics.wake": "despertar", "ics.wake.desc": "¡Buenos días! Abre НеОпоздай y mira el plan del día.",
    "ics.evening": "pronto a dormir", "ics.evening.desc": "A dormir en 30 minutos ({bed}). Prepara la mochila.",
    "ics.bed": "a dormir", "ics.bed.desc": "Hora de dormir.",
    "ics.school": "hora de salir a la escuela", "ics.school.desc": "Sal a las {leave}, las clases son a las {start}.",
    "ics.task.desc": "Tarea del plan de hoy.",

    "tour.skip": "Saltar", "tour.next": "Siguiente", "tour.back": "Atrás", "tour.finish": "¡Vamos!", "tour.aria": "Guía de la app",
    "tour.hi.title": "¡Hola! Soy Claude", "tour.hi.text": "Bueno, una copia pixelada y pequeñita. Te enseño rápido qué hay y dónde en НеОпоздай. Solo un minuto.",
    "tour.ring.title": "Tu día en círculo", "tour.ring.text": "Cada arco del anillo es una tarea y su largo es lo que dura. Los arcos vivos están hechos, los pálidos aún están por venir y el punto marca el ahora.",
    "tour.week.title": "Tu semana", "tour.week.text": "Las barras muestran cuántas tareas hiciste en los últimos 7 días. Vuelve cada día y crecerán.",
    "tour.ai.title": "Dilo con palabras", "tour.ai.text": "Escribe lo que quieres hacer, por ejemplo «física a las 17:30, luego paseo». Yo lo reparto en el tiempo y tú lo revisas y lo añades al plan.",
    "tour.tasks.title": "Marca las tareas", "tour.tasks.text": "Hecho libera tiempo si terminaste antes. Necesito más tiempo mueve las demás tareas para que nada se solape. Cualquier acción se puede deshacer.",
    "tour.add.title": "Nueva tarea", "tour.add.text": "Este botón siempre está a mano: añade tu tarea a cualquier hora del día.",
    "tour.evening.title": "Resume la tarde", "tour.evening.text": "Marca cómo te sientes, mira el consejo y prepara mañana: añade margen de tiempo o quita algo.",
    "tour.remind.title": "Recordatorios", "tour.remind.text": "Activa las notificaciones y te aviso del despertar, la escuela y la hora de dormir mientras la app está abierta. El archivo de calendario avisa incluso cuando está cerrada.",
    "tour.settings.title": "Ajustes y datos", "tour.settings.text": "Aquí están el idioma, el color, la rutina de sueño, la escuela y tu propia IA. Además puedes descargar tu progreso en un archivo y cargarlo en otro teléfono.",
    "tour.bye.title": "¡Listo! Somos toda una pandilla", "tour.bye.text": "Si olvidas algo, puedes abrir la guía otra vez en ajustes. ¡Que tengas un gran día!"
  };

  /* формы слов с числом: русский (1 / 2-4 / 5+), английский и испанский (1 / остальное) */
  var PL = {
    ru: { task_acc: ['задачу', 'задачи', 'задач'], minute: ['минута', 'минуты', 'минут'], year: ['год', 'года', 'лет'] },
    en: { task_acc: ['task', 'tasks'], minute: ['minute', 'minutes'], year: ['year', 'years'] },
    es: { task_acc: ['tarea', 'tareas'], minute: ['minuto', 'minutos'], year: ['año', 'años'] }
  };

  var cur = 'ru';

  function detect() {
    var l = String((global.navigator && navigator.language) || 'ru').slice(0, 2).toLowerCase();
    return l === 'es' ? 'es' : l === 'en' ? 'en' : 'ru';
  }
  function raw(key) {
    var s = D[cur][key];
    if (s == null) s = D.ru[key];
    return s == null ? key : s;
  }
  function fill(s, vars, escFn) {
    return s.replace(/\{(\w+)\}/g, function (m, k) {
      if (!vars || vars[k] == null) return m;
      return escFn ? escFn(vars[k]) : String(vars[k]);
    });
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var I18N = NP.i18n = {
    langs: LANGS,
    get lang() { return cur; },
    get locale() { return LOCALES[cur]; },
    detect: detect,
    setLang: function (l) {
      cur = LANGS.indexOf(l) >= 0 ? l : 'ru';
      if (global.document && document.documentElement) document.documentElement.lang = cur;
    },
    /* текст как есть (для сообщений, их экранирует сам вывод) */
    t: function (key, vars) { return fill(raw(key), vars, null); },
    /* текст для вставки в HTML: значения вида {name} экранируются */
    te: function (key, vars) { return fill(raw(key), vars, esc); },
    pl: function (key, n) {
      var forms = PL[cur][key] || PL.ru[key];
      n = Math.abs(n);
      if (cur === 'ru') {
        var a = n % 100, b = n % 10;
        if (a > 10 && a < 20) return forms[2];
        if (b > 1 && b < 5) return forms[1];
        if (b === 1) return forms[0];
        return forms[2];
      }
      return n === 1 ? forms[0] : forms[1];
    },
    /* для проверки: все ключи по языкам */
    _dict: D
  };
})(window);
