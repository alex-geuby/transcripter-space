"""FastAPI application for https://transcripter.space (Elaya Design System, Tariffs, Legal Docs, T-Bank EACQ v2)."""

import hashlib
import hmac
import json
import logging
import os
import re
import ssl
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from legal_docs import render_legal_document, render_not_found_page
from tariffs import BOT_URL, BOT_USERNAME, LEGAL_ENTITY, MINIAPP_URL, PAID_TARIFFS, SITE_URL, TARIFFS, TARIFFS_BY_ID, resolve_plan_id

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("transcripter-site")

BASE_DIR = Path(__file__).parent
STATIC_DIR = BASE_DIR / "static"
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
ORDERS_FILE = DATA_DIR / "web_orders.json"

TINKOFF_API_URL = "https://securepay.tinkoff.ru/v2"
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", SITE_URL).rstrip("/")
MINIAPP_API_BASE = os.getenv("MINIAPP_API_BASE", MINIAPP_URL).rstrip("/")
INTERNAL_SYNC_SECRET = os.getenv("INTERNAL_SYNC_SECRET", "").strip()

app = FastAPI(
    title="Transcripter Public Website & T-Bank Checkout",
    docs_url=None,
    redoc_url=None,
)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.exception_handler(StarletteHTTPException)
async def custom_http_exception_handler(request: Request, exc: StarletteHTTPException):
    if exc.status_code == 404 and not request.url.path.startswith("/api/"):
        return HTMLResponse(render_not_found_page(), status_code=404)
    return PlainTextResponse(str(exc.detail), status_code=exc.status_code)


def _get_tinkoff_credentials() -> Dict[str, str]:
    t_key = os.getenv("TINKOFF_TERMINAL_KEY", "").strip()
    t_pass = os.getenv("TINKOFF_PASSWORD", "").strip()
    return {"terminal_key": t_key, "password": t_pass}


def compute_tinkoff_token(params: Dict[str, Any], password: str) -> str:
    """Official T-Kassa (Tinkoff EACQ v2) SHA-256 Token signature algorithm."""
    flat: Dict[str, str] = {}
    for k, v in params.items():
        if k == "Token" or v is None or isinstance(v, (dict, list)):
            continue
        if isinstance(v, bool):
            flat[k] = "true" if v else "false"
        else:
            flat[k] = str(v)
    flat["Password"] = password
    concat = "".join(flat[k] for k in sorted(flat.keys()))
    return hashlib.sha256(concat.encode("utf-8")).hexdigest()


def verify_tinkoff_webhook_token(payload: Dict[str, Any], password: str) -> bool:
    received = str(payload.get("Token") or "").strip().lower()
    if not received:
        return False
    expected = compute_tinkoff_token(payload, password).lower()
    return hmac.compare_digest(received, expected)


def _post_json(url: str, payload: Dict[str, Any], headers: Dict[str, str] | None = None, timeout: float = 12.0) -> Dict[str, Any]:
    raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req_headers = {"Content-Type": "application/json; charset=utf-8", "Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=raw, headers=req_headers, method="POST")
    ctx = ssl.create_default_context()
    ca_pem = BASE_DIR / "russian_trusted_root_ca.pem"
    if ca_pem.exists():
        ctx.load_verify_locations(cafile=str(ca_pem))
    with urllib.request.urlopen(req, context=ctx, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _read_orders() -> Dict[str, Any]:
    if not ORDERS_FILE.exists():
        return {"orders": {}}
    try:
        return json.loads(ORDERS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {"orders": {}}


def _write_orders(data: Dict[str, Any]) -> None:
    tmp = ORDERS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(ORDERS_FILE)


class WebPaymentInitRequest(BaseModel):
    plan_id: str = Field(..., min_length=2, max_length=32)
    telegram_account: str = Field(..., min_length=4, max_length=64)
    email: str = Field(..., min_length=5, max_length=120)
    accepted_legal: bool = Field(...)
    promo_code: str = Field(default="", max_length=32)


class PromoCheckRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=32)
    plan_id: str = Field(default="pro_500", min_length=2, max_length=32)


TG_PATTERN = re.compile(r"^(@?[A-Za-z0-9_]{4,32}|[0-9]{5,15})$")
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@app.api_route("/healthz", methods=["GET", "HEAD"])
async def healthz():
    return {"ok": True, "service": "transcripter-space"}


@app.api_route("/robots.txt", methods=["GET", "HEAD"], response_class=PlainTextResponse)
async def robots_txt():
    return f"User-agent: *\nAllow: /\nHost: {SITE_URL}\n"


@app.api_route("/favicon.ico", methods=["GET", "HEAD"])
async def favicon_ico():
    return FileResponse(STATIC_DIR / "favicon.svg", media_type="image/svg+xml")


@app.get("/api/tariffs")
async def api_tariffs():
    tk = _get_tinkoff_credentials()
    return {
        "bot_username": BOT_USERNAME,
        "bot_url": BOT_URL,
        "miniapp_url": MINIAPP_URL,
        "legal_entity": LEGAL_ENTITY,
        "tinkoff_configured": bool(tk["terminal_key"] and tk["password"]),
        "tariffs": TARIFFS,
        "paid_tariffs": PAID_TARIFFS,
    }


@app.get("/api/payments/tinkoff/status")
async def api_tinkoff_status():
    tk = _get_tinkoff_credentials()
    has_creds = bool(tk["terminal_key"] and tk["password"])
    is_demo = tk["terminal_key"].upper().endswith("DEMO") if tk["terminal_key"] else False
    return {
        "provider": "T-Kassa (Tinkoff EACQ v2)",
        "api_endpoint": f"{TINKOFF_API_URL}/Init",
        "webhook_url": f"{MINIAPP_API_BASE}/api/payments/tinkoff/webhook",
        "configured": has_creds,
        "terminal_mode": "DEMO" if is_demo else ("LIVE" if has_creds else "AWAITING_KEYS"),
    }


@app.post("/api/payments/promo/check")
async def api_promo_check(req: PromoCheckRequest):
    code_clean = req.code.strip()
    if not code_clean:
        raise HTTPException(status_code=400, detail="Введите промокод.")
    try:
        data = _post_json(
            f"{MINIAPP_API_BASE}/api/payments/promo/check",
            {"code": code_clean, "plan_id": resolve_plan_id(req.plan_id)},
            timeout=8.0,
        )
        return data
    except urllib.error.HTTPError as exc:
        try:
            err_json = json.loads(exc.read().decode("utf-8", errors="replace"))
            msg = err_json.get("error") or err_json.get("detail") or "Промокод недействителен"
        except Exception:
            msg = "Промокод недействителен"
        raise HTTPException(status_code=400, detail=str(msg)) from exc
    except Exception as exc:
        log.error("Promo check proxy failed: %s", exc)
        raise HTTPException(status_code=502, detail="Не удалось проверить промокод на сервере.") from exc


@app.post("/api/payments/tinkoff/init")
async def api_tinkoff_init(req: WebPaymentInitRequest):
    if not req.accepted_legal:
        raise HTTPException(
            status_code=400,
            detail="Подтвердите согласие с Договором оферты, Пользовательским соглашением и обработкой персональных данных.",
        )

    canonical_plan_id = resolve_plan_id(req.plan_id)
    plan = TARIFFS_BY_ID.get(canonical_plan_id)
    if not plan or plan["is_free"] or plan["price_rub"] <= 0:
        raise HTTPException(status_code=400, detail="Выбран некорректный платный тариф.")

    tg_acc = req.telegram_account.strip()
    if not TG_PATTERN.match(tg_acc):
        raise HTTPException(status_code=400, detail="Укажите корректный числовой Telegram ID или @username.")

    email = req.email.strip()
    if not EMAIL_PATTERN.match(email):
        raise HTTPException(status_code=400, detail="Укажите корректный адрес электронной почты для кассового чека.")

    orig_rub = int(plan["price_rub"])
    final_rub = orig_rub
    discount_rub = 0
    applied_code = ""
    discount_label = ""
    raw_promo = (req.promo_code or "").strip()
    if raw_promo:
        try:
            p_resp = _post_json(
                f"{MINIAPP_API_BASE}/api/payments/promo/check",
                {"code": raw_promo, "plan_id": plan["id"]},
                timeout=8.0,
            )
            p_info = p_resp.get("promo") or {}
            if p_info.get("applied"):
                final_rub = int(p_info["final_rub"])
                discount_rub = int(p_info["discount_rub"])
                applied_code = str(p_info["code"])
                discount_label = str(p_info.get("discount_label") or "")
        except urllib.error.HTTPError as exc:
            try:
                err_json = json.loads(exc.read().decode("utf-8", errors="replace"))
                msg = err_json.get("error") or "Промокод недействителен"
            except Exception:
                msg = "Промокод недействителен"
            raise HTTPException(status_code=400, detail=str(msg)) from exc
        except Exception as exc:
            raise HTTPException(status_code=502, detail="Не удалось проверить промокод перед оплатой.") from exc

    deeplink = f"{BOT_URL}?start=pay_{plan['id']}__{applied_code}" if applied_code else f"{BOT_URL}?start=pay_{plan['id']}"
    tk = _get_tinkoff_credentials()
    if not tk["terminal_key"] or not tk["password"]:
        raise HTTPException(
            status_code=503,
            detail=(
                "Платежный терминал сайта ожидает активации ключей после модерации. "
                "Для моментальной привязки минут откройте оплату выбранного пакета в Telegram MiniApp: "
            ),
        )

    amount_kopecks = final_rub * 100
    ts_part = datetime.now(timezone.utc).strftime("%m%d%H%M%S")
    clean_tg_suffix = re.sub(r"[^A-Za-z0-9]", "", tg_acc)[-8:] or "web"
    order_id = f"TRW-{ts_part}-{clean_tg_suffix}"
    taxation = os.getenv("TINKOFF_TAXATION", "usn_income").strip() or "usn_income"
    promo_suffix = f", промокод {applied_code} ({discount_label})" if applied_code else ""

    data_meta = {
        "telegram_account": tg_acc,
        "plan_id": plan["id"],
        "minutes": str(plan["minutes"]),
        "Email": email[:64],
    }
    if applied_code:
        data_meta["promo_code"] = applied_code

    init_payload: Dict[str, Any] = {
        "TerminalKey": tk["terminal_key"],
        "Amount": amount_kopecks,
        "OrderId": order_id,
        "Description": f"Пакет Transcripter «{plan['name']}» ({plan['minutes']} мин{promo_suffix}) для {tg_acc}"[:140],
        "NotificationURL": f"{MINIAPP_API_BASE}/api/payments/tinkoff/webhook",
        "SuccessURL": f"{MINIAPP_URL}/?paid=1&order={order_id}",
        "FailURL": f"{PUBLIC_BASE_URL}/#tariffs",
        "DATA": data_meta,
        "Receipt": {
            "Email": email[:64],
            "Taxation": taxation,
            "Items": [
                {
                    "Name": f"Лицензия на ПО «Transcripter»: пакет {plan['name']} ({plan['minutes']} мин{promo_suffix})"[:128],
                    "Price": amount_kopecks,
                    "Quantity": 1.00,
                    "Amount": amount_kopecks,
                    "PaymentMethod": "full_payment",
                    "PaymentObject": "service",
                    "Tax": "none",
                }
            ],
        },
    }
    init_payload["Token"] = compute_tinkoff_token(init_payload, tk["password"])

    try:
        resp_data = _post_json(f"{TINKOFF_API_URL}/Init", init_payload)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        log.error("T-Kassa Init network error: %s", exc)
        raise HTTPException(status_code=502, detail="Не удалось соединиться с платежным шлюзом Т Кассы.") from exc

    if not resp_data.get("Success") or not resp_data.get("PaymentURL"):
        details = str(resp_data.get("Details") or "").strip()
        message = str(resp_data.get("Message") or "").strip()
        msg = f"{message} {details}".strip() if (details and details != message) else (message or details or "Ошибка инициализации платежа Т Кассы")
        log.warning("T-Kassa Init rejected: %s", resp_data)
        raise HTTPException(status_code=400, detail=msg)

    store = _read_orders()
    store.setdefault("orders", {})[order_id] = {
        "order_id": order_id,
        "payment_id": str(resp_data.get("PaymentId") or ""),
        "plan_id": plan["id"],
        "minutes": plan["minutes"],
        "amount_rub": final_rub,
        "original_amount_rub": orig_rub,
        "discount_rub": discount_rub,
        "promo_code": applied_code,
        "telegram_account": tg_acc,
        "email": email,
        "status": "NEW",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _write_orders(store)

    if INTERNAL_SYNC_SECRET and MINIAPP_API_BASE:
        reg_body = {
            "order_id": order_id,
            "payment_id": str(resp_data.get("PaymentId") or ""),
            "telegram_account": tg_acc,
            "plan_id": plan["id"],
            "email": email,
            "amount_rub": final_rub,
            "original_amount_rub": orig_rub,
            "discount_rub": discount_rub,
            "promo_code": applied_code,
            "ts": int(time.time()),
        }
        reg_msg = f"{reg_body['order_id']}:{reg_body['telegram_account']}:{reg_body['plan_id']}:{reg_body['ts']}"
        reg_sig = hmac.new(INTERNAL_SYNC_SECRET.encode("utf-8"), reg_msg.encode("utf-8"), hashlib.sha256).hexdigest()
        try:
            _post_json(
                f"{MINIAPP_API_BASE}/api/internal/register-web-order",
                reg_body,
                headers={"X-Internal-Signature": reg_sig},
                timeout=8.0,
            )
        except Exception as exc:
            log.error("Failed to pre-register web order %s in MiniApp DB: %s", order_id, exc)

    return {
        "ok": True,
        "order_id": order_id,
        "payment_url": resp_data["PaymentURL"],
        "miniapp_deeplink": deeplink,
    }


@app.post("/api/payments/tinkoff/webhook", response_class=PlainTextResponse)
async def api_tinkoff_webhook(request: Request):
    tk = _get_tinkoff_credentials()
    if not tk["terminal_key"] or not tk["password"]:
        raise HTTPException(status_code=503, detail="Terminal not configured")

    payload = await request.json()
    if str(payload.get("TerminalKey", "")) != tk["terminal_key"]:
        raise HTTPException(status_code=403, detail="Invalid TerminalKey")
    if not verify_tinkoff_webhook_token(payload, tk["password"]):
        raise HTTPException(status_code=403, detail="Invalid Token")

    order_id = str(payload.get("OrderId") or "")
    status = str(payload.get("Status") or "")
    store = _read_orders()
    order = store.get("orders", {}).get(order_id)
    if not order:
        return "OK"

    if status == "CONFIRMED" and order.get("status") != "CONFIRMED":
        expected_kopecks = int(order["amount_rub"]) * 100
        if int(payload.get("Amount") or 0) < expected_kopecks:
            log.error("Amount mismatch on %s: got %s expected %s", order_id, payload.get("Amount"), expected_kopecks)
            raise HTTPException(status_code=400, detail="Amount mismatch")

        order["status"] = "CONFIRMED"
        order["confirmed_at"] = datetime.now(timezone.utc).isoformat()
        _write_orders(store)

        if INTERNAL_SYNC_SECRET and MINIAPP_API_BASE:
            sync_body = {
                "order_id": order_id,
                "payment_id": str(payload.get("PaymentId") or order.get("payment_id") or ""),
                "telegram_account": order["telegram_account"],
                "plan_id": order["plan_id"],
                "minutes": order["minutes"],
                "amount_rub": order["amount_rub"],
                "original_amount_rub": order.get("original_amount_rub", order["amount_rub"]),
                "discount_rub": order.get("discount_rub", 0),
                "promo_code": order.get("promo_code", ""),
                "email": order["email"],
                "ts": int(time.time()),
            }
            raw_sig_msg = f"{sync_body['order_id']}:{sync_body['telegram_account']}:{sync_body['minutes']}:{sync_body['ts']}"
            sig = hmac.new(INTERNAL_SYNC_SECRET.encode("utf-8"), raw_sig_msg.encode("utf-8"), hashlib.sha256).hexdigest()
            try:
                _post_json(
                    f"{MINIAPP_API_BASE}/api/internal/credit-web-order",
                    sync_body,
                    headers={"X-Internal-Signature": sig},
                    timeout=10.0,
                )
            except Exception as exc:
                log.error("Failed to sync confirmed web order %s to MiniApp: %s", order_id, exc)
    else:
        order["last_webhook_status"] = status
        _write_orders(store)

    return "OK"


@app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def page_home():
    return FileResponse(STATIC_DIR / "index.html", media_type="text/html; charset=utf-8")


@app.api_route("/offer", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def page_offer():
    return HTMLResponse(render_legal_document("offer"))


@app.api_route("/terms", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def page_terms():
    return HTMLResponse(render_legal_document("terms"))


@app.api_route("/privacy", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def page_privacy():
    return HTMLResponse(render_legal_document("privacy"))


@app.api_route("/consent", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def page_consent():
    return HTMLResponse(render_legal_document("consent"))
