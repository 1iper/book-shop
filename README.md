# Книжный магазин

В ветке `feature/frontend` находится весь проект: `frontend/` — сайт на React и TypeScript, `backend/` — сервер на FastAPI с базой PostgreSQL.

## Запуск в Windows

Понадобятся Python 3.12, PostgreSQL 18 и Node.js с npm (проверено на Node.js 24). Скачайте ветку `feature/frontend` через **Code → Download ZIP** и распакуйте архив. Откройте два окна CMD в папке, где лежат `backend` и `frontend`.

**Первое окно — сервер и база данных.**

```bat
cd backend
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
set "PG_BIN=C:\Program Files\PostgreSQL\18\bin"
.venv\Scripts\python -m app.demo
```

Если PostgreSQL установлен в другой папке, укажите её каталог `bin` в `PG_BIN`. При первом запуске сервер сам создаст демобазу, добавит книгу и учётную запись администратора. Открывать pgAdmin не требуется.

**Второе окно — сайт.**

```bat
cd frontend
npm ci
npm run dev
```

## Вход

Откройте в браузере адрес из строки `Local` во втором окне, обычно **http://localhost:5173**. Логин — `admin@example.org`. Пароль создаётся на вашем компьютере: откройте файл `%LOCALAPPDATA%\BookShopSubmission\credentials.json` и возьмите значение поля `admin_password`.

В верхнем меню доступны каталог, авторы, категории, заказы и пользователи. Аккаунт покупателя можно создать в разделе **Пользователи**. Документация API открывается отдельно по адресу http://127.0.0.1:8765/docs.

Оставьте оба окна открытыми на время работы. Для остановки нажмите `Ctrl+C` в каждом. При следующем запуске из папки `backend` достаточно выполнить `.venv\Scripts\python -m app.demo`, а из `frontend` — `npm run dev`. Если путь к PostgreSQL нестандартный, в первом окне снова задайте `PG_BIN`.
