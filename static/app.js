(() => {
  /* 1. Specimen Console Tabs (`tabs` guide: selection follows focus + until-found + beforematch) */
  const tablist = document.querySelector(".specimen-tablist");
  if (tablist) {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = Array.from(document.querySelectorAll('.specimen-panels > [role="tabpanel"]'));

    const activateTab = (nextTab, moveFocus = false) => {
      tabs.forEach((tab, idx) => {
        const isSelected = tab === nextTab;
        tab.setAttribute("aria-selected", String(isSelected));
        tab.toggleAttribute("focusgroupstart", isSelected);
        tab.tabIndex = isSelected ? 0 : -1;
        const panel = panels[idx];
        if (panel) {
          if (isSelected) {
            panel.removeAttribute("hidden");
            panel.tabIndex = 0;
          } else {
            panel.setAttribute("hidden", "until-found");
            panel.removeAttribute("tabindex");
          }
        }
      });
      if (moveFocus) {
        nextTab.focus();
      }
      if (typeof nextTab.scrollIntoView === "function") {
        nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab, false));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") {
          return;
        }
        e.preventDefault();
        const i = tabs.indexOf(tab);
        let nextIdx = i;
        if (e.key === "ArrowRight") nextIdx = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft") nextIdx = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") nextIdx = 0;
        if (e.key === "End") nextIdx = tabs.length - 1;
        activateTab(tabs[nextIdx], true);
      });
    });

    panels.forEach((panel, idx) => {
      panel.addEventListener("beforematch", () => {
        if (tabs[idx]) activateTab(tabs[idx], false);
      });
    });
  }

  /* 2. Modal Dialog Light-Dismiss Fallback (`dialog` guide) */
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e, dlg);
      });
      dlg.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e, dlg)) {
          dlg.close();
        }
      });
    }
  }

  /* 3. Form Validation After Interaction + ARIA Sync (`validate-input-after-interaction` guide) */
  const linkError = (el, shown) => {
    const errorId = el.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const supportsUserInvalid = typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const syncAria = (el, shouldAnnounce = false) => {
    if (!el.matches?.("input, textarea")) return;
    let invalid = false;
    if (supportsUserInvalid) {
      invalid = el.matches(":user-invalid");
    } else {
      const st = dirtyState.get(el);
      if (st?.hasBlurred && st?.hasInteracted) {
        invalid = !el.validity.valid;
        el.classList.toggle("user-invalid-fallback", invalid);
        el.classList.toggle("user-valid-fallback", !invalid);
      }
    }

    if (invalid) {
      if (shouldAnnounce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  document.querySelectorAll("input, textarea").forEach((el) => syncAria(el));

  document.addEventListener(
    "blur",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(e.target, st);
      }
      syncAria(e.target, true);
    },
    true
  );

  document.addEventListener("input", (e) => {
    if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
      const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyState.set(e.target, st);
    }
    if (e.target.hasAttribute?.("aria-invalid")) syncAria(e.target);
  });

  document.addEventListener(
    "change",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      syncAria(e.target, true);
    },
    true
  );

  document.addEventListener(
    "invalid",
    (e) => {
      if (!supportsUserInvalid && e.target.matches?.("input, textarea")) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      announced.add(e.target);
      syncAria(e.target);
    },
    true
  );

  /* 4. T-Bank Checkout Modal Controller */
  const dialog = document.getElementById("checkout-dialog");
  const planNameEl = document.getElementById("dialog-plan-name");
  const planPriceEl = document.getElementById("dialog-plan-price");
  const planInput = document.getElementById("checkout-plan-id");
  const miniappPayLink = document.getElementById("miniapp-direct-pay-link");
  const submitBtn = document.getElementById("checkout-submit-btn");
  const submitLabel = document.getElementById("checkout-submit-label");
  const feedbackBox = document.getElementById("checkout-feedback");
  const checkoutForm = document.getElementById("checkout-form");
  const closeBtn = document.getElementById("checkout-close-btn");

  const PLANS = {
    start_120: { name: "Пакет Старт (120 минут)", price: "390 ₽", amount: 390 },
    pro_600: { name: "Пакет Профи (600 минут)", price: "1 490 ₽", amount: 1490 },
    biz_2000: { name: "Пакет Бизнес (2 000 минут)", price: "3 990 ₽", amount: 3990 },
  };

  if (dialog) {
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
      if (feedbackBox) {
        feedbackBox.hidden = true;
        feedbackBox.textContent = "";
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => dialog.close("cancel"));
    }

    document.querySelectorAll("[data-select-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planId = btn.getAttribute("data-select-plan");
        const meta = PLANS[planId] || PLANS.pro_600;
        if (planInput) planInput.value = planId;
        if (planNameEl) planNameEl.textContent = meta.name;
        if (planPriceEl) planPriceEl.textContent = meta.price;
        if (submitLabel) submitLabel.textContent = `Оплатить ${meta.price} через Т-Банк`;
        if (miniappPayLink) {
          miniappPayLink.href = `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
        }
        if (feedbackBox) {
          feedbackBox.hidden = true;
          feedbackBox.textContent = "";
        }
        dialog.showModal();
      });
    });
  }

  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!checkoutForm.checkValidity()) {
        checkoutForm.reportValidity();
        return;
      }

      const planId = planInput.value;
      const tgTarget = document.getElementById("checkout-tg").value.trim();
      const email = document.getElementById("checkout-email").value.trim();
      const consent = document.getElementById("checkout-consent").checked;

      submitBtn.disabled = true;
      submitBtn.dataset.loading = "true";
      if (feedbackBox) {
        feedbackBox.hidden = true;
        feedbackBox.textContent = "";
      }

      try {
        const resp = await fetch("/api/payments/tinkoff/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan_id: planId,
            telegram_account: tgTarget,
            email: email,
            accepted_legal: consent,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.payment_url) {
          window.location.href = data.payment_url;
          return;
        }
        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.innerHTML = "";
          const msgP = document.createElement("span");
          msgP.textContent =
            data.detail ||
            "Платежный терминал Т-Кассы для сайта находится на финальном подключении. Откройте бота в Telegram, чтобы закрепить аккаунт и пополнить баланс в MiniApp: ";
          const botA = document.createElement("a");
          botA.href =
            data.miniapp_deeplink ||
            `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
          botA.textContent = "перейти в @Transcription_Sammari_bot";
          botA.rel = "noopener";
          feedbackBox.append(msgP, botA);
        }
      } catch (_err) {
        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.textContent =
            "Не удалось связаться с платежным шлюзом. Проверьте соединение или перейдите к оплате через Telegram MiniApp.";
        }
      } finally {
        submitBtn.disabled = false;
        delete submitBtn.dataset.loading;
      }
    });
  }
})();
