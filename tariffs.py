"""Single source of truth for Transcripter tariffs and business requisites."""

from typing import Dict, List, TypedDict


class TariffPlan(TypedDict):
    id: str
    name: str
    minutes: int
    price_rub: int
    per_min_rub: str
    hours_label: str
    featured: bool
    badge: str
    summary: str
    features: List[str]
    is_free: bool


BOT_USERNAME = "Transcription_Sammari_bot"
BOT_URL = f"https://t.me/{BOT_USERNAME}"
MINIAPP_URL = "https://app.transcripter.space"
SITE_URL = "https://transcripter.space"

LEGAL_ENTITY = {
    "name": "Индивидуальный предприниматель Бондарев-Ретинский Даниил Олегович",
    "short_name": "ИП Бондарев-Ретинский Даниил Олегович",
    "city": "Российская Федерация, г. Екатеринбург",
    "inn": "740502755240",
    "ogrnip": "324745600000338",
    "account": "40802810800005848622",
    "bank": "АО «ТБанк»",
    "bik": "044525974",
    "bank_inn": "7710140679",
    "corr_account": "30101810145250000974",
    "bank_address": "127287, г. Москва, ул. Хуторская 2-я, д. 38А, стр. 26",
    "email": "neurozeon@gmail.com",
}

TARIFFS: List[TariffPlan] = [
    {
        "id": "test_15",
        "name": "Тест",
        "minutes": 15,
        "price_rub": 0,
        "per_min_rub": "0 ₽",
        "hours_label": "15 минут записи",
        "featured": False,
        "badge": "Стартовый баланс",
        "summary": "Автоматически начисляется каждому новому пользователю при первом запуске бота.",
        "features": [
            "15 несгораемых минут распознавания",
            "Голосовые сообщения, аудио и видео до 1 ГиБ",
            "Структурное саммари и полный текст с таймкодами",
            "Без привязки банковской карты",
        ],
        "is_free": True,
    },
    {
        "id": "start_120",
        "name": "Старт",
        "minutes": 120,
        "price_rub": 390,
        "per_min_rub": "3,25 ₽ / мин",
        "hours_label": "2 часа аудио или видео",
        "featured": False,
        "badge": "Разовый пакет",
        "summary": "Для разовых интервью, лекций, голосовых заметок и рабочих созвонов.",
        "features": [
            "120 несгораемых минут без срока действия",
            "Загрузка файлов до 1 ГиБ через Telegram MiniApp",
            "Распознавание речи OpenAI gpt-transcribe",
            "Готовый .txt-отчет: саммари + таймкоды по 5 минут",
        ],
        "is_free": False,
    },
    {
        "id": "pro_600",
        "name": "Профи",
        "minutes": 600,
        "price_rub": 1490,
        "per_min_rub": "2,48 ₽ / мин",
        "hours_label": "10 часов аудио или видео",
        "featured": True,
        "badge": "Основной выбор",
        "summary": "Оптимальный запас минут для регулярных планерок, исследований, подкастов и созвонов.",
        "features": [
            "600 несгораемых минут (экономия 24% к пакету Старт)",
            "Загрузка видео и аудио до 1 ГиБ + прямые HTTPS-ссылки",
            "Автоопределение языка или точная фиксация командой /lang",
            "Структурная выжимка решений и полный транскрипт в чате",
        ],
        "is_free": False,
    },
    {
        "id": "biz_2000",
        "name": "Бизнес",
        "minutes": 2000,
        "price_rub": 3990,
        "per_min_rub": "2,00 ₽ / мин",
        "hours_label": "33 часа 20 минут записи",
        "featured": False,
        "badge": "Минимальная цена минуты",
        "summary": "Для редакций, продуктовых команд, аналитиков и интенсивного потока записей.",
        "features": [
            "2 000 несгораемых минут (экономия 38% к пакету Старт)",
            "Обработка длинных записей чанками без потери тайминга",
            "История всех расшифровок и платежей в кабинете MiniApp",
            "Онлайн-чек 54-ФЗ от АО «ТБанк» сразу после оплаты",
        ],
        "is_free": False,
    },
]

PAID_TARIFFS: List[TariffPlan] = [t for t in TARIFFS if not t["is_free"]]
TARIFFS_BY_ID: Dict[str, TariffPlan] = {t["id"]: t for t in TARIFFS}
