// Pure deterministic liquidity cushion and bond-fund lockup math (no DOM access).
// Shared by app.js (page UI) and bridge/bridge-actions.js (cross-site read bridge).

export const DEFAULT_PROFILE = Object.freeze({
  monthlyExpense: 3000,
  targetMonths: 6,
  currency: "USD",
});

export const SAMPLE_HOLDINGS = Object.freeze([
  Object.freeze({
    id: "cash-t0",
    name: "Treasury Money Market (T+0)",
    category: "cash",
    balance: 4000,
    heldDays: 45,
    lockDays: 0,
    rolling: false,
    earlyPenaltyRate: 0,
    note: "Instant-access liquidity sleeve for emergency expenses.",
  }),
  Object.freeze({
    id: "short-bond-trap",
    name: "Short-Duration Bond Fund A",
    category: "bond_open",
    balance: 3000,
    heldDays: 4,
    lockDays: 0,
    rolling: false,
    earlyPenaltyRate: 0.015,
    note: "Open-ended bond fund; 1.50% punitive fee applies if redeemed under 7 days.",
  }),
  Object.freeze({
    id: "bond-30d-roll",
    name: "30-Day Rolling Bond Fund",
    category: "bond_lock",
    balance: 1500,
    heldDays: 12,
    lockDays: 30,
    rolling: true,
    earlyPenaltyRate: 0,
    note: "Auto-rolls into a new 30-day lock window if missed on maturity day.",
  }),
  Object.freeze({
    id: "bond-180d-lock",
    name: "180-Day Fixed-Term Bond Fund",
    category: "bond_lock",
    balance: 1500,
    heldDays: 60,
    lockDays: 180,
    rolling: true,
    earlyPenaltyRate: 0,
    note: "180-day lockup; funds cannot be redeemed before maturity.",
  }),
]);

export const POLICY_FACTS = Object.freeze({
  sampleNotice: "All built-in balances and holdings are fictional illustrative data. No bank accounts are connected and no data is stored on a server.",
  shortTermRule: "Holdings with heldDays < 7 and earlyPenaltyRate > 0 incur a punitive short-term redemption fee (commonly 1.50% on retail bond funds).",
  rollingRule: "Rolling lockup funds automatically enter a fresh lock window if you do not submit a redemption notice on the scheduled open day.",
  notSupported: "Cannot connect live bank or brokerage accounts, execute real transfers or redemptions, file taxes, or provide licensed financial, legal, or investment advice.",
  openSpec: "Conforms to the Open Agentic Web MVP Profile 0.3: public JSON agent network, browser-side execution, CORS-enabled manifest, and Bring-Your-Own-Key (BYOK) inference.",
});

export function formatMoney(value) {
  const n = Number(value) || 0;
  return "$" + n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function cloneSampleState() {
  return {
    profile: { ...DEFAULT_PROFILE },
    holdings: SAMPLE_HOLDINGS.map((h) => ({ ...h })),
  };
}

export function diagnosePortfolio(profile, holdings) {
  const monthlyExpense = Math.max(0, Number(profile?.monthlyExpense) || 0);
  const targetMonths = Math.max(1, Number(profile?.targetMonths) || 6);
  const targetCushion = round2(monthlyExpense * targetMonths);

  let totalBalance = 0;
  let t0Cash = 0;
  let openBondBalance = 0;
  let lockedBalance = 0;
  let penaltyCount = 0;
  let estimatedPenaltyFee = 0;
  let rollingCount = 0;
  const alerts = [];

  const enriched = holdings.map((h) => {
    const balance = round2(Math.max(0, Number(h.balance) || 0));
    const heldDays = Math.max(0, Math.floor(Number(h.heldDays) || 0));
    const lockDays = Math.max(0, Math.floor(Number(h.lockDays) || 0));
    const rolling = Boolean(h.rolling);
    const earlyPenaltyRate = Math.max(0, Number(h.earlyPenaltyRate) || 0);

    totalBalance = round2(totalBalance + balance);

    const isLockedNow = lockDays > 0 && heldDays < lockDays;
    const daysUntilUnlock = isLockedNow ? lockDays - heldDays : 0;
    const penaltyAppliesNow = !isLockedNow && heldDays < 7 && earlyPenaltyRate > 0;
    const penaltyFee = penaltyAppliesNow ? round2(balance * earlyPenaltyRate) : 0;
    const daysUntilFeeFree = penaltyAppliesNow ? 7 - heldDays : 0;

    if (h.category === "cash" || h.category === "money_market") {
      t0Cash = round2(t0Cash + balance);
    } else if (isLockedNow) {
      lockedBalance = round2(lockedBalance + balance);
    } else {
      openBondBalance = round2(openBondBalance + balance);
    }

    if (penaltyAppliesNow) {
      penaltyCount += 1;
      estimatedPenaltyFee = round2(estimatedPenaltyFee + penaltyFee);
      alerts.push({
        severity: "high",
        holdingId: h.id,
        title: `${h.name}: ${daysUntilFeeFree}-day penalty trap`,
        detail: `Redeeming now triggers ${round2(earlyPenaltyRate * 100)}% fee (${formatMoney(penaltyFee)}). Wait ${daysUntilFeeFree} more day(s) to avoid the punitive fee.`,
      });
    }
    if (rolling && lockDays > 0) {
      rollingCount += 1;
      alerts.push({
        severity: isLockedNow ? "medium" : "high",
        holdingId: h.id,
        title: `${h.name}: rolling ${lockDays}-day window`,
        detail: isLockedNow
          ? `Locked for ${daysUntilUnlock} more day(s). Set a reminder before maturity so it does not auto-renew.`
          : "Currently at or past lock period — confirm whether to redeem before the next auto-roll cycle.",
      });
    }

    return {
      ...h,
      balance,
      balanceFormatted: formatMoney(balance),
      heldDays,
      lockDays,
      rolling,
      earlyPenaltyRate,
      isLockedNow,
      daysUntilUnlock,
      penaltyAppliesNow,
      daysUntilFeeFree,
      estimatedPenaltyFee: penaltyFee,
      estimatedPenaltyFeeFormatted: formatMoney(penaltyFee),
    };
  });

  const coverageMonths = monthlyExpense > 0 ? round2(t0Cash / monthlyExpense) : null;
  const gap = round2(Math.max(0, targetCushion - t0Cash));
  const excess = round2(Math.max(0, t0Cash - targetCushion));
  const status = coverageMonths === null
    ? "undefined"
    : coverageMonths >= targetMonths
      ? "healthy"
      : coverageMonths >= 3
        ? "watch"
        : "fragile";

  const redemptionPriority = enriched
    .slice()
    .sort((a, b) => {
      const rank = (x) => {
        if (x.category === "cash" || x.category === "money_market") return 0;
        if (!x.isLockedNow && !x.penaltyAppliesNow) return 1;
        if (!x.isLockedNow && x.penaltyAppliesNow) return 2;
        return 3;
      };
      return rank(a) - rank(b) || a.daysUntilUnlock - b.daysUntilUnlock;
    })
    .map((h, idx) => ({
      order: idx + 1,
      holdingId: h.id,
      name: h.name,
      balanceFormatted: h.balanceFormatted,
      availability: h.isLockedNow
        ? `Locked (${h.daysUntilUnlock}d left)`
        : h.penaltyAppliesNow
          ? `Penalty fee (${h.estimatedPenaltyFeeFormatted} if redeemed today)`
          : "Available penalty-free",
    }));

  return {
    totalBalance,
    totalBalanceFormatted: formatMoney(totalBalance),
    t0Cash,
    t0CashFormatted: formatMoney(t0Cash),
    openBondBalance,
    openBondBalanceFormatted: formatMoney(openBondBalance),
    lockedBalance,
    lockedBalanceFormatted: formatMoney(lockedBalance),
    targetCushion,
    targetCushionFormatted: formatMoney(targetCushion),
    gap,
    gapFormatted: formatMoney(gap),
    excess,
    excessFormatted: formatMoney(excess),
    coverageMonths,
    status,
    penaltyCount,
    estimatedPenaltyFee,
    estimatedPenaltyFeeFormatted: formatMoney(estimatedPenaltyFee),
    rollingCount,
    alerts,
    redemptionPriority,
    holdings: enriched,
  };
}

export function simulateRedemptionMath(profile, holdings, holdingId, requestedAmount) {
  const target = holdings.find((h) => h.id === holdingId);
  if (!target) {
    return { ok: false, field: "holdingId", reason: `Holding "${holdingId}" was not found.` };
  }
  const amount = requestedAmount === undefined || requestedAmount === null
    ? Number(target.balance)
    : Number(requestedAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, field: "amount", reason: "Redemption amount must be a positive number." };
  }
  if (amount > Number(target.balance)) {
    return {
      ok: false,
      field: "amount",
      reason: `Requested ${formatMoney(amount)} exceeds ${target.name} balance (${formatMoney(target.balance)}).`,
    };
  }

  const isLockedNow = target.lockDays > 0 && target.heldDays < target.lockDays;
  const penaltyApplies = !isLockedNow && target.heldDays < 7 && target.earlyPenaltyRate > 0;
  const fee = penaltyApplies ? round2(amount * target.earlyPenaltyRate) : 0;
  const netCash = round2(amount - fee);

  const before = diagnosePortfolio(profile, holdings);
  const simulatedHoldings = holdings.map((h) =>
    h.id === target.id ? { ...h, balance: round2(Number(h.balance) - amount) } : { ...h }
  );
  const after = diagnosePortfolio(profile, simulatedHoldings);

  const isAlreadyCash = target.category === "cash" || target.category === "money_market";
  const projectedT0Cash = isAlreadyCash || isLockedNow ? before.t0Cash : round2(before.t0Cash + netCash);
  const projectedCoverage = profile.monthlyExpense > 0
    ? round2(projectedT0Cash / profile.monthlyExpense)
    : null;
  const projectedGap = round2(Math.max(0, before.targetCushion - projectedT0Cash));

  return {
    ok: true,
    holdingId: target.id,
    holdingName: target.name,
    requestedAmount: round2(amount),
    requestedAmountFormatted: formatMoney(amount),
    canRedeemNow: !isLockedNow,
    daysUntilUnlock: isLockedNow ? target.lockDays - target.heldDays : 0,
    penaltyApplies,
    daysUntilFeeFree: penaltyApplies ? 7 - target.heldDays : 0,
    penaltyRatePct: penaltyApplies ? round2(target.earlyPenaltyRate * 100) : 0,
    penaltyFee: fee,
    penaltyFeeFormatted: formatMoney(fee),
    netProceeds: netCash,
    netProceedsFormatted: formatMoney(netCash),
    projectedT0Cash,
    projectedT0CashFormatted: formatMoney(projectedT0Cash),
    projectedCoverageMonths: projectedCoverage,
    projectedGap,
    projectedGapFormatted: formatMoney(projectedGap),
    afterTotalBalanceFormatted: after.totalBalanceFormatted,
    note: isLockedNow
      ? `Blocked by lockup: wait ${target.lockDays - target.heldDays} day(s) before redeeming.`
      : penaltyApplies
        ? `Early exit triggers a ${formatMoney(fee)} fee today; waiting ${7 - target.heldDays} day(s) avoids it.`
        : isAlreadyCash
          ? "Already held in T+0 cash; moving it out does not increase emergency cushion."
          : "Penalty-free redemption available right now.",
  };
}
