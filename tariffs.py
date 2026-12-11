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

LEGACY_PLAN_ALIASES: Dict[str, str] = {
    "pro_600": "pro_500",
    "biz_2000": "biz_1500",
}


def resolve_plan_id(plan_id: str) -> str:
    clean = (plan_id or "").strip()
    return LEGACY_PLAN_ALIASES.get(clean, clean)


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
        "price_rub": 249,
        "per_min_rub": "2,08 ₽ / мин",
        "hours_label": "2 часа аудио или видео",
        "featured": False,
        "badge": "Разовый пакет",
        "summary": "Для разовых интервью, лекций, голосовых заметок и рабочих созвонов.",
        "features": [
            "120 несгораемых минут без срока действия",
            "Загрузка файлов до 1 ГиБ через Telegram MiniApp",
            "Распознавание речи OpenAI gpt transcribe",
            "Готовый отчет .txt: саммари и таймкоды по 5 минут",
        ],
        "is_free": False,
    },
    {
        "id": "pro_500",
        "name": "Профи",
        "minutes": 500,
        "price_rub": 790,
        "per_min_rub": "1,58 ₽ / мин",
        "hours_label": "8 часов 20 минут записи",
        "featured": True,
        "badge": "Основной выбор",
        "summary": "Оптимальный запас минут для регулярных планерок, исследований, подкастов и созвонов.",
        "features": [
            "500 несгораемых минут (выгода 24% к пакету Старт)",
            "Загрузка видео и аудио до 1 ГиБ плюс прямые ссылки HTTPS",
            "Автоопределение языка или фиксация командой /lang",
            "Структурная выжимка решений и полный транскрипт в чате",
        ],
        "is_free": False,
    },
    {
        "id": "biz_1500",
        "name": "Бизнес",
        "minutes": 1500,
        "price_rub": 1990,
        "per_min_rub": "1,33 ₽ / мин",
        "hours_label": "25 часов записи",
        "featured": False,
        "badge": "Минимальная цена минуты",
        "summary": "Для редакций, продуктовых команд, аналитиков и интенсивного потока записей.",
        "features": [
            "1 500 несгораемых минут (выгода 36% к пакету Старт)",
            "Обработка длинных записей блоками без потери тайминга",
            "История всех расшифровок и платежей в кабинете MiniApp",
            "Онлайн чек 54 ФЗ от АО «ТБанк» сразу после оплаты",
        ],
        "is_free": False,
    },
]

PAID_TARIFFS: List[TariffPlan] = [t for t in TARIFFS if not t["is_free"]]
TARIFFS_BY_ID: Dict[str, TariffPlan] = {t["id"]: t for t in TARIFFS}
for _old_id, _new_id in LEGACY_PLAN_ALIASES.items():
    if _new_id in TARIFFS_BY_ID:
        TARIFFS_BY_ID[_old_id] = TARIFFS_BY_ID[_new_id]
