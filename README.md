# Transcripter Public Site (`https://transcripter.space`)

Официальный веб-сайт сервиса автоматической транскрибации и саммаризации аудио- и видеозаписей **Transcripter** (`@Transcription_Sammari_bot`, MiniApp `https://app.transcripter.space`).

## Состав проекта

- `app.py`: FastAPI-приложение (раздача главной страницы, API тарифов, интеграция эквайринга Т-Кассы `EACQ v2` с онлайн-чеками по 54-ФЗ, синхронизация оплаченных заказов с базой клиентов MiniApp).
- `tariffs.py`: единый справочник тарифов (`Тест 15 мин`, `Старт 120 мин / 390 ₽`, `Профи 600 мин / 1 490 ₽`, `Бизнес 2 000 мин / 3 990 ₽`) и реквизитов ИП.
- `legal_docs.py`: генератор юридических документов (`/offer`, `/terms`, `/privacy`, `/consent`).
- `static/tokens.css`, `static/styles.css`, `static/index.html`, `static/app.js`: адаптивный фронтенд без конструкторов.
- `Dockerfile`: контейнер для деплоя в `dockhost.ru` (порт `80`, `HEALTHCHECK /healthz`).

## Переменные окружения (Dockhost)

- `PORT` (по умолчанию `80`)
- `PUBLIC_BASE_URL` (по умолчанию `https://transcripter.space`)
- `MINIAPP_API_BASE` (по умолчанию `https://app.transcripter.space`)
- `TINKOFF_TERMINAL_KEY`: идентификатор терминала Т-Кассы
- `TINKOFF_PASSWORD`: пароль терминала Т-Кассы для подписи SHA-256 `Token`
- `TINKOFF_TAXATION` (по умолчанию `usn_income`)
- `INTERNAL_SYNC_SECRET`: общий HMAC-ключ синхронизации начисления минут с сервером MiniApp
