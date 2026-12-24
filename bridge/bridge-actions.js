// Shared read actions exposed to other Open Agentic Web sites via bridge/action-bridge.html.
// Uses pure data/math only (no DOM reads) and shares only public illustrative sample data.
import {
  DEFAULT_PROFILE,
  POLICY_FACTS,
  SAMPLE_HOLDINGS,
  diagnosePortfolio,
  simulateRedemptionMath,
} from "../data.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.simulateRedemptionAction());
  }

  static readStateAction() {
    return {
      name: "get_cushion_state",
      description: "Read the public illustrative sample portfolio ($10,000 across 4 holdings), deterministic liquidity cushion diagnosis, 7-day redemption penalty rules, rolling lockup warnings, and scope limitations. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ({
        version: 0,
        profile: { ...DEFAULT_PROFILE },
        diagnosis: diagnosePortfolio(DEFAULT_PROFILE, SAMPLE_HOLDINGS),
        policies: { ...POLICY_FACTS },
        note: "Returned from public illustrative sample dataset (no visitor private records).",
      }),
    };
  }

  static simulateRedemptionAction() {
    return {
      name: "simulate_redemption",
      description: "Simulate redeeming one holding from the public illustrative sample portfolio without modifying any state. Returns lockup blocks, short-term penalty fee, net proceeds, and projected coverage months.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["holdingId"],
        properties: {
          holdingId: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Holding ID from get_cushion_state.",
          },
          amount: {
            type: "number",
            minimum: 0.01,
            description: "Optional redemption amount in USD.",
          },
        },
      },
      execute: (args) => simulateRedemptionMath(DEFAULT_PROFILE, SAMPLE_HOLDINGS, args.holdingId, args.amount),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
