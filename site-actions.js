// Registers Open Cushion & Bond Lockup Lab operations with the browser agent runtime.
// Only names listed in agent-manifest.json -> actions.agentTools become website_* tools.
import { App } from "./app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.simulateRedemptionAction());
    actions.register(SiteActions.updateProfileAction());
    actions.register(SiteActions.addHoldingAction());
    actions.register(SiteActions.removeHoldingAction());
    actions.register(SiteActions.resetSampleAction());
  }

  static readStateAction() {
    return {
      name: "get_cushion_state",
      description: "Read the current portfolio profile, all holdings, lockup statuses, 7-day redemption penalty fees, liquidity coverage months, state version, and page scope policies. Call it before answering portfolio questions and again in each turn that needs the latest version.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static simulateRedemptionAction() {
    return {
      name: "simulate_redemption",
      description: "Run a read-only what-if redemption check for one holdingId from website_get_cushion_state without changing the page. Returns lockup blocks, short-term penalty fee, net proceeds, and projected coverage months.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["holdingId"],
        properties: {
          holdingId: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Holding ID from website_get_cushion_state.",
          },
          amount: {
            type: "number",
            minimum: 0.01,
            description: "Optional redemption amount in USD. Omit to simulate redeeming the full balance.",
          },
        },
      },
      execute: (args) => App.page.simulateRedemption(args.holdingId, args.amount),
    };
  }

  static updateProfileAction() {
    return {
      name: "update_profile",
      description: "Call it only when the visitor asks to update their emergency cushion target. Updates monthlyExpense (USD) and targetMonths on the page and returns the recalculated diagnosis and new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["monthlyExpense", "targetMonths"],
        properties: {
          monthlyExpense: {
            type: "number",
            minimum: 0.01,
            maximum: 1000000,
            description: "Monthly essential living expense in USD.",
          },
          targetMonths: {
            type: "integer",
            minimum: 1,
            maximum: 36,
            description: "Target emergency cushion duration in months.",
          },
        },
      },
      execute: (args) => App.page.updateProfile(args.monthlyExpense, args.targetMonths),
    };
  }

  static addHoldingAction() {
    return {
      name: "add_holding",
      description: "Call it only when the visitor asks to add a new scenario holding. Appends one holding to the visible portfolio table and returns the updated diagnosis and new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name", "category", "balance", "heldDays", "lockDays", "earlyPenaltyRatePct", "rolling"],
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Display name for the holding.",
          },
          category: {
            type: "string",
            enum: ["cash", "money_market", "bond_open", "bond_lock"],
            description: "Liquidity classification.",
          },
          balance: {
            type: "number",
            minimum: 0.01,
            maximum: 10000000,
            description: "Current balance in USD.",
          },
          heldDays: {
            type: "integer",
            minimum: 0,
            maximum: 3650,
            description: "Days held so far.",
          },
          lockDays: {
            type: "integer",
            minimum: 0,
            maximum: 1825,
            description: "Lockup window length in days (0 if open-ended).",
          },
          earlyPenaltyRatePct: {
            type: "number",
            minimum: 0,
            maximum: 10,
            description: "Early redemption fee percentage if held under 7 days (e.g. 1.5 for 1.50%).",
          },
          rolling: {
            type: "boolean",
            description: "True if lock window auto-rolls at maturity.",
          },
        },
      },
      execute: (args) => App.page.addHolding(args),
    };
  }

  static removeHoldingAction() {
    return {
      name: "remove_holding",
      description: "Call it only when the visitor asks to remove a specific holding from the table, using a holdingId from website_get_cushion_state. Returns the updated diagnosis and new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["holdingId"],
        properties: {
          holdingId: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Holding ID from website_get_cushion_state.",
          },
        },
      },
      execute: (args) => App.page.removeHolding(args.holdingId),
    };
  }

  static resetSampleAction() {
    return {
      name: "reset_sample_portfolio",
      description: "Restore the default $10,000 illustrative sample portfolio, replacing all custom edits. In the turn you call it, first call website_get_cushion_state and pass its current version as expectedVersion. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedVersion"],
        properties: {
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest state version from website_get_cushion_state in this turn.",
          },
        },
      },
      execute: (args) => App.page.resetPortfolio(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
