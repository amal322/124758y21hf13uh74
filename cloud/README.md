# EGOX Operations v17 · облачная версия

Сайт: https://amal322.github.io/124758y21hf13uh74/ (GitHub Pages, ветка `main`).
Бэкенд: Supabase, проект **worldsense-os**. Всё своё — с префиксом `egox_ops_`, бот @egox_field_bot и WorldSense не затрагиваются.

## Как устроено

- Страница та же, что в архиве v17. На https она включает облачный режим (`frontend/js/cloud.js`): экран входа, затем те же запросы `/api/workspace…`, что и к локальному серверу, но в функции Postgres `egox_ops_*`.
- Вход — Supabase Auth, почта и пароль. Работать с базой может только адрес из таблицы `egox_ops_members`; остальные таблицы закрыты RLS, доступ только через функции.
- Две базы, рабочая и учебная, общие для всех вошедших. На каждую запись хранится версия, сохраняются последние 15. Запись идёт только поверх текущей версии: если базу уже изменил другой человек, второй получит предупреждение и обновит страницу. Данные при этом не теряются.
- Фото выездов — `egox_ops_photos`, неизменяемые. «Создать копию в облаке» сохраняет обе базы в `egox_ops_backups`.
- Slack, Gmail и OpenAI в облаке пока выключены. Telegram — отдельный шаг (функция `egox-ops`).

## Доступ

Добавить человека (SQL Editor в worldsense-os):

```sql
insert into public.egox_ops_members (email, name) values ('name@example.com', 'Имя');
```

Затем он открывает сайт → «Первый вход», задаёт пароль и подтверждает почту по письму. Убрать доступ — `delete from public.egox_ops_members where email = '…';`.

## Обновление

- Схема: `cloud/supabase/001_egox_ops.sql`, повторный запуск безопасен.
- Фронтенд: правки в `frontend/`, затем `python3 tools/build.py` и push в `main`.
- Адрес проекта и публикуемый ключ — `frontend/data/cloud.json`. Ключ `sb_publishable_…` можно публиковать, данные защищены на стороне Postgres.
