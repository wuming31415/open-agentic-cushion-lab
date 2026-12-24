import {
  POLICY_FACTS,
  cloneSampleState,
  diagnosePortfolio,
  formatMoney,
  round2,
  simulateRedemptionMath,
} from "./data.js";

const ALLOWED_CATEGORIES = new Set(["cash", "money_market", "bond_open", "bond_lock"]);

const CATEGORY_LABELS = {
  cash: "T+0 Cash",
  money_market: "Money Market",
  bond_open: "Open Bond Fund",
  bond_lock: "Locked Bond Fund",
};

function slugifyId(name) {
  const base = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || "holding";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

class CushionLabPage {
  constructor() {
    const sample = cloneSampleState();
    this.profile = sample.profile;
    this.holdings = sample.holdings;
    this.version = 0;
    this.lastSimulation = null;
    this.lastResetReceipt = null;
    this.bindEvents();
    this.render();
  }

  getTodayInfo() {
    const now = new Date();
    const iso = now.toISOString().slice(0, 10);
    const label = now.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return { iso, label };
  }

  readPolicyFacts() {
    const noticeEl = document.querySelector("#sample-notice");
    const policyEl = document.querySelector("#policy-note");
    return {
      sampleNotice: noticeEl?.textContent?.trim() || POLICY_FACTS.sampleNotice,
      shortTermRule: POLICY_FACTS.shortTermRule,
      rollingRule: POLICY_FACTS.rollingRule,
      notSupported: policyEl?.textContent?.trim() || POLICY_FACTS.notSupported,
      openSpec: POLICY_FACTS.openSpec,
    };
  }

  holdingIds() {
    return this.holdings.map((h) => h.id);
  }

  getState() {
    const diagnosis = diagnosePortfolio(this.profile, this.holdings);
    return {
      version: this.version,
      today: this.getTodayInfo(),
      profile: { ...this.profile },
      diagnosis,
      lastSimulation: this.lastSimulation ? { ...this.lastSimulation } : null,
      lastResetReceipt: this.lastResetReceipt ? { ...this.lastResetReceipt } : null,
      policies: this.readPolicyFacts(),
    };
  }

  updateProfile(monthlyExpense, targetMonths) {
    const exp = Number(monthlyExpense);
    const months = Number(targetMonths);
    if (!Number.isFinite(exp) || exp <= 0 || exp > 1000000) {
      return { ok: false, field: "monthlyExpense", reason: "Monthly expense must be between $0.01 and $1,000,000." };
    }
    if (!Number.isFinite(months) || months < 1 || months > 36) {
      return { ok: false, field: "targetMonths", reason: "Target cushion months must be between 1 and 36." };
    }
    this.profile = {
      ...this.profile,
      monthlyExpense: round2(exp),
      targetMonths: Math.floor(months),
    };
    this.version += 1;
    this.clearPanelMessage("#profile-error");
    this.render();
    return { ok: true, state: this.getState() };
  }

  addHolding(input) {
    const name = String(input?.name || "").trim();
    if (!name || name.length > 60) {
      return { ok: false, field: "name", reason: "Holding name must be 1 to 60 characters." };
    }
    const category = String(input?.category || "").trim();
    if (!ALLOWED_CATEGORIES.has(category)) {
      return { ok: false, field: "category", reason: "Category must be cash, money_market, bond_open, or bond_lock." };
    }
    const balance = Number(input?.balance);
    if (!Number.isFinite(balance) || balance <= 0 || balance > 10000000) {
      return { ok: false, field: "balance", reason: "Balance must be between $0.01 and $10,000,000." };
    }
    const heldDays = Math.floor(Number(input?.heldDays ?? 0));
    if (!Number.isFinite(heldDays) || heldDays < 0 || heldDays > 3650) {
      return { ok: false, field: "heldDays", reason: "Held days must be an integer from 0 to 3650." };
    }
    const lockDays = Math.floor(Number(input?.lockDays ?? 0));
    if (!Number.isFinite(lockDays) || lockDays < 0 || lockDays > 1825) {
      return { ok: false, field: "lockDays", reason: "Lock days must be an integer from 0 to 1825." };
    }
    const penaltyPct = Number(input?.earlyPenaltyRatePct ?? 0);
    if (!Number.isFinite(penaltyPct) || penaltyPct < 0 || penaltyPct > 10) {
      return { ok: false, field: "earlyPenaltyRatePct", reason: "Early redemption penalty must be between 0% and 10%." };
    }
    const rolling = Boolean(input?.rolling);
    let id = slugifyId(name);
    let suffix = 2;
    while (this.holdings.some((h) => h.id === id)) {
      id = `${slugifyId(name)}-${suffix}`;
      suffix += 1;
    }

    const record = {
      id,
      name,
      category,
      balance: round2(balance),
      heldDays,
      lockDays,
      rolling,
      earlyPenaltyRate: round2(penaltyPct / 100),
      note: String(input?.note || "").trim().slice(0, 140) || "Added by visitor for scenario modeling.",
    };
    this.holdings.push(record);
    this.version += 1;
    this.clearPanelMessage("#holding-error");
    this.render();
    return { ok: true, added: record, state: this.getState() };
  }

  removeHolding(holdingId) {
    const idx = this.holdings.findIndex((h) => h.id === holdingId);
    if (idx < 0) {
      return { ok: false, field: "holdingId", reason: `Holding "${holdingId}" was not found.` };
    }
    const [removed] = this.holdings.splice(idx, 1);
    this.version += 1;
    this.clearPanelMessage("#holding-error");
    this.render();
    return { ok: true, removed, state: this.getState() };
  }

  simulateRedemption(holdingId, amount) {
    const result = simulateRedemptionMath(this.profile, this.holdings, holdingId, amount);
    if (!result.ok) {
      return result;
    }
    return result;
  }

  checkResetPortfolio(args) {
    const expectedVersion = Number(args?.expectedVersion);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Portfolio changed (expected version ${expectedVersion}, current version ${this.version}). Read the current state again before resetting.`,
      };
    }
    const diag = diagnosePortfolio(this.profile, this.holdings);
    return {
      ok: true,
      currentHoldingsCount: this.holdings.length,
      currentTotalFormatted: diag.totalBalanceFormatted,
      currentExpenseFormatted: formatMoney(this.profile.monthlyExpense),
      targetMonths: this.profile.targetMonths,
      restoresTo: "4 sample holdings totaling $10,000.00 ($3,000/mo expense, 6-month target)",
    };
  }

  resetPortfolio(args) {
    const check = this.checkResetPortfolio(args);
    if (!check.ok) {
      return check;
    }
    const sample = cloneSampleState();
    this.profile = sample.profile;
    this.holdings = sample.holdings;
    this.lastSimulation = null;
    this.version += 1;
    this.lastResetReceipt = {
      resetAt: new Date().toISOString(),
      newVersion: this.version,
      holdingsRestored: this.holdings.length,
    };
    this.clearPanelMessage("#profile-error");
    this.clearPanelMessage("#holding-error");
    this.render();
    return {
      ok: true,
      receipt: this.lastResetReceipt,
      state: this.getState(),
    };
  }

  clearPanelMessage(selector) {
    const el = document.querySelector(selector);
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  showPanelError(selector, message) {
    const el = document.querySelector(selector);
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  }

  bindEvents() {
    const profileForm = document.querySelector("#profile-form");
    if (profileForm) {
      profileForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const exp = document.querySelector("#monthly-expense")?.value;
        const months = document.querySelector("#target-months")?.value;
        const res = this.updateProfile(exp, months);
        if (!res.ok) {
          this.showPanelError("#profile-error", res.reason);
        }
      });
    }

    const holdingForm = document.querySelector("#holding-form");
    if (holdingForm) {
      holdingForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const res = this.addHolding({
          name: document.querySelector("#h-name")?.value,
          category: document.querySelector("#h-category")?.value,
          balance: document.querySelector("#h-balance")?.value,
          heldDays: document.querySelector("#h-held")?.value,
          lockDays: document.querySelector("#h-lock")?.value,
          earlyPenaltyRatePct: document.querySelector("#h-penalty")?.value,
          rolling: document.querySelector("#h-rolling")?.checked,
        });
        if (!res.ok) {
          this.showPanelError("#holding-error", res.reason);
          return;
        }
        holdingForm.reset();
      });
    }

    const simForm = document.querySelector("#sim-form");
    if (simForm) {
      simForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const id = document.querySelector("#sim-holding")?.value;
        const amtRaw = document.querySelector("#sim-amount")?.value;
        const amt = amtRaw === "" ? undefined : Number(amtRaw);
        const res = this.simulateRedemption(id, amt);
        this.lastSimulation = res;
        this.renderSimulation();
      });
    }

    const resetBtn = document.querySelector("#reset-sample-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        this.resetPortfolio({ expectedVersion: this.version });
      });
    }

    const bodyEl = document.querySelector("#holdings-body");
    if (bodyEl) {
      bodyEl.addEventListener("click", (e) => {
        const btn = e.target?.closest?.("[data-remove-id]");
        if (!btn) return;
        this.removeHolding(btn.getAttribute("data-remove-id"));
      });
    }
  }

  renderSimulation() {
    const out = document.querySelector("#sim-result");
    if (!out) return;
    const sim = this.lastSimulation;
    if (!sim) {
      out.textContent = "Choose a holding and amount to preview redemption fee and coverage impact.";
      return;
    }
    if (!sim.ok) {
      out.textContent = `Cannot simulate: ${sim.reason}`;
      return;
    }
    out.textContent = `${sim.holdingName} (${sim.requestedAmountFormatted}): Fee ${sim.penaltyFeeFormatted} · Net ${sim.netProceedsFormatted} · Projected coverage ${sim.projectedCoverageMonths ?? "N/A"} mo · ${sim.note}`;
  }

  render() {
    const diag = diagnosePortfolio(this.profile, this.holdings);
    const setText = (sel, text) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = String(text);
    };

    const expInput = document.querySelector("#monthly-expense");
    const monthsInput = document.querySelector("#target-months");
    if (expInput && document.activeElement !== expInput) expInput.value = String(this.profile.monthlyExpense);
    if (monthsInput && document.activeElement !== monthsInput) monthsInput.value = String(this.profile.targetMonths);

    setText("#kpi-total", diag.totalBalanceFormatted);
    setText("#kpi-cash", diag.t0CashFormatted);
    setText("#kpi-coverage", diag.coverageMonths === null ? "N/A" : `${diag.coverageMonths} mo`);
    setText("#kpi-gap", diag.gapFormatted);
    setText("#kpi-penalty", diag.estimatedPenaltyFeeFormatted);
    setText("#kpi-locked", diag.lockedBalanceFormatted);
    setText("#state-version", `v${this.version}`);

    const tbody = document.querySelector("#holdings-body");
    if (tbody) {
      tbody.innerHTML = diag.holdings
        .map((h) => {
          const badge = h.isLockedNow
            ? `<span class="pill pill-amber">Locked ${h.daysUntilUnlock}d</span>`
            : h.penaltyAppliesNow
              ? `<span class="pill pill-red">Fee ${h.estimatedPenaltyFeeFormatted}</span>`
              : `<span class="pill pill-green">Free</span>`;
          return `<tr>
            <td><strong>${escapeHtml(h.name)}</strong><div class="sub">${escapeHtml(CATEGORY_LABELS[h.category] || h.category)} · ${escapeHtml(h.id)}</div></td>
            <td>${escapeHtml(h.balanceFormatted)}</td>
            <td>${h.heldDays}d / ${h.lockDays}d${h.rolling ? " (rolling)" : ""}</td>
            <td>${badge}</td>
            <td><button type="button" class="btn-link" data-remove-id="${escapeHtml(h.id)}">Remove</button></td>
          </tr>`;
        })
        .join("");
    }

    const alertsList = document.querySelector("#alerts-list");
    if (alertsList) {
      if (diag.alerts.length === 0) {
        alertsList.innerHTML = `<li class="alert-item ok">No short-term penalty traps or rolling lockups detected.</li>`;
      } else {
        alertsList.innerHTML = diag.alerts
          .map((a) => `<li class="alert-item ${escapeHtml(a.severity)}"><strong>${escapeHtml(a.title)}</strong> — ${escapeHtml(a.detail)}</li>`)
          .join("");
      }
    }

    const simSelect = document.querySelector("#sim-holding");
    if (simSelect) {
      const prev = simSelect.value;
      simSelect.innerHTML = "";
      for (const h of this.holdings) {
        const opt = new Option(`${h.name} (${formatMoney(h.balance)})`, h.id);
        simSelect.append(opt);
      }
      if (this.holdings.some((h) => h.id === prev)) {
        simSelect.value = prev;
      }
    }

    this.renderSimulation();
  }
}

export class App {
  static page = new CushionLabPage();
}
