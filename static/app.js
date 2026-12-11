(() => {
  document.documentElement.classList.add("js-ready");
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  /* 1. Floating Navigation & Full-Height Mobile Menu (B7) */
  const menuToggle = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu-panel");
  if (menuToggle && mobileMenu) {
    const setMenuOpen = (open) => {
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Закрыть меню разделов" : "Открыть меню разделов");
      mobileMenu.classList.toggle("is-open", open);
      mobileMenu.setAttribute("aria-hidden", String(!open));
    };

    menuToggle.addEventListener("click", () => {
      const next = menuToggle.getAttribute("aria-expanded") !== "true";
      setMenuOpen(next);
    });

    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  /* 2. Active Section Highlighting in Navigation via IntersectionObserver (B9) */
  const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (navAnchors.length && "IntersectionObserver" in window) {
    const sectionMap = new Map();
    navAnchors.forEach((a) => {
      const sec = document.querySelector(a.getAttribute("href"));
      if (sec) sectionMap.set(sec, a);
    });
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navAnchors.forEach((a) => a.removeAttribute("aria-current"));
            const activeLink = sectionMap.get(entry.target);
            if (activeLink) activeLink.setAttribute("aria-current", "true");
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    sectionMap.forEach((_a, sec) => navObserver.observe(sec));
  }

  /* 3. Section Scroll Reveals via IntersectionObserver (B7: once, no replay) */
  const revealSections = document.querySelectorAll(".reveal-section");
  if (revealSections.length && "IntersectionObserver" in window) {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealSections.forEach((sec) => revealObs.observe(sec));
  } else {
    revealSections.forEach((sec) => sec.classList.add("is-visible"));
  }

  /* 4. Mandatory Tagline Word-by-Word Scroll Reveal (B11: rAF-throttled trigger line, reduced-motion safe) */
  const taglineEl = document.getElementById("tagline-reveal-text");
  if (taglineEl) {
    const words = Array.from(taglineEl.querySelectorAll(".reveal-word"));
    if (prefersReducedMotion) {
      words.forEach((w) => w.classList.add("is-lit"));
    } else if (words.length) {
      let ticking = false;
      const updateWords = () => {
        ticking = false;
        const rect = taglineEl.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const startY = vh * 0.82;
        const endY = vh * 0.28;
        const progress = Math.max(0, Math.min(1, (startY - rect.top) / Math.max(1, startY - endY)));
        const litCount = Math.round(progress * words.length);
        words.forEach((w, idx) => {
          w.classList.toggle("is-lit", idx < litCount);
        });
      };

      const requestTick = () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateWords);
        }
      };

      if ("IntersectionObserver" in window) {
        const taglineObs = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                window.addEventListener("scroll", requestTick, { passive: true });
                requestTick();
              } else {
                window.removeEventListener("scroll", requestTick);
              }
            });
          },
          { rootMargin: "120px 0px 120px 0px" }
        );
        taglineObs.observe(taglineEl);
      } else {
        words.forEach((w) => w.classList.add("is-lit"));
      }
    }
  }

  /* 5. Workspace Specimen Tabs (`tabs` guide: selection follows focus + until-found + beforematch) */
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
      if (moveFocus) nextTab.focus();
      if (typeof nextTab.scrollIntoView === "function") {
        nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab, false));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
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

  /* 6. Side-by-Side Searchable FAQ Filter + Composed Empty State (B9 & Redesign Audit) */
  const faqInput = document.getElementById("faq-search-input");
  const faqResetBtn = document.getElementById("faq-reset-btn");
  const faqEmpty = document.getElementById("faq-empty-state");
  const faqItems = Array.from(document.querySelectorAll(".faq-entry"));
  if (faqInput && faqItems.length) {
    const filterFaq = () => {
      const q = faqInput.value.trim().toLowerCase();
      let shown = 0;
      faqItems.forEach((item) => {
        const match = !q || item.textContent.toLowerCase().includes(q);
        item.hidden = !match;
        if (match) shown += 1;
      });
      if (faqEmpty) faqEmpty.hidden = shown > 0;
    };
    faqInput.addEventListener("input", filterFaq);
    if (faqResetBtn) {
      faqResetBtn.addEventListener("click", () => {
        faqInput.value = "";
        filterFaq();
        faqInput.focus();
      });
    }
  }

  /* 7. Modal Dialog Light-Dismiss Fallback (`dialog` guide) */
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e, dlg);
      });
      dlg.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e, dlg)) dlg.close();
      });
    }
  }

  /* 8. Form Validation After Interaction + ARIA Sync (`validate-input-after-interaction`) */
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

  /* 9. T-Bank Checkout Modal with Skeleton Loading State (B9) */
  const dialog = document.getElementById("checkout-dialog");
  const planNameEl = document.getElementById("dialog-plan-name");
  const planPriceEl = document.getElementById("dialog-plan-price");
  const planInput = document.getElementById("checkout-plan-id");
  const miniappPayLink = document.getElementById("miniapp-direct-pay-link");
  const submitBtn = document.getElementById("checkout-submit-btn");
  const submitLabel = document.getElementById("checkout-submit-label");
  const skeletonBox = document.getElementById("checkout-skeleton");
  const feedbackBox = document.getElementById("checkout-feedback");
  const checkoutForm = document.getElementById("checkout-form");
  const closeBtn = document.getElementById("checkout-close-btn");

  const PLANS = {
    start_120: { name: "Пакет Старт (120 минут)", price: "390 ₽" },
    pro_600: { name: "Пакет Профи (600 минут)", price: "1 490 ₽" },
    biz_2000: { name: "Пакет Бизнес (2 000 минут)", price: "3 990 ₽" },
  };

  if (dialog) {
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
      if (feedbackBox) {
        feedbackBox.hidden = true;
        feedbackBox.textContent = "";
      }
      if (skeletonBox) skeletonBox.hidden = true;
    });

    if (closeBtn) closeBtn.addEventListener("click", () => dialog.close("cancel"));

    document.querySelectorAll("[data-select-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planId = btn.getAttribute("data-select-plan");
        const meta = PLANS[planId] || PLANS.pro_600;
        if (planInput) planInput.value = planId;
        if (planNameEl) planNameEl.textContent = meta.name;
        if (planPriceEl) planPriceEl.textContent = meta.price;
        if (submitLabel) submitLabel.textContent = `Оплатить ${meta.price} через Т Банк`;
        if (miniappPayLink) {
          miniappPayLink.href = `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
        }
        if (feedbackBox) {
          feedbackBox.hidden = true;
          feedbackBox.textContent = "";
        }
        if (skeletonBox) skeletonBox.hidden = true;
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
      if (skeletonBox) skeletonBox.hidden = false;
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
          const msgSpan = document.createElement("span");
          msgSpan.textContent =
            data.detail ||
            "Платежный шлюз сайта ожидает активации ключей терминала. Откройте бота в Telegram для пополнения баланса в MiniApp: ";
          const botA = document.createElement("a");
          botA.href =
            data.miniapp_deeplink ||
            `https://t.me/Transcription_Sammari_bot?start=pay_${encodeURIComponent(planId)}`;
          botA.textContent = "открыть @Transcription_Sammari_bot";
          botA.rel = "noopener";
          feedbackBox.append(msgSpan, botA);
        }
      } catch (_err) {
        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.textContent =
            "Не удалось подключиться к платежному шлюзу. Проверьте сеть или откройте оплату в Telegram MiniApp.";
        }
      } finally {
        if (skeletonBox) skeletonBox.hidden = true;
        submitBtn.disabled = false;
      }
    });
  }
})();
