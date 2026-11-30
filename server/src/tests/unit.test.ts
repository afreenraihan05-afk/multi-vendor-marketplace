import { describe, it, expect } from "vitest";
import { OrderStatus } from "@prisma/client";
import { canTransition } from "../services/orderStateMachine";
import { calcFee, calcOrderTotals } from "../services/fees";

describe("order state machine", () => {
  it("allows the normal escrow path", () => {
    expect(canTransition("PENDING", "PAID")).toBe(true);
    expect(canTransition("PAID", "SHIPPED")).toBe(true);
    expect(canTransition("SHIPPED", "DELIVERED")).toBe(true);
  });

  it("blocks skipping steps", () => {
    expect(canTransition("PENDING", "DELIVERED")).toBe(false);
    expect(canTransition("PENDING", "SHIPPED")).toBe(false);
    expect(canTransition("PAID", "DELIVERED")).toBe(false);
  });

  it("does not allow going backwards", () => {
    expect(canTransition("DELIVERED", "SHIPPED")).toBe(false);
    expect(canTransition("SHIPPED", "PAID")).toBe(false);
  });

  it("supports dispute and refund paths", () => {
    expect(canTransition("DELIVERED", "DISPUTED")).toBe(true);
    expect(canTransition("DISPUTED", "REFUNDED")).toBe(true);
    expect(canTransition("DISPUTED", "DELIVERED")).toBe(true);
  });

  it("REFUNDED and CANCELLED are final states", () => {
    for (const to of Object.values(OrderStatus)) {
      expect(canTransition("REFUNDED", to)).toBe(false);
      expect(canTransition("CANCELLED", to)).toBe(false);
    }
  });
});

describe("platform fee and money math (integer minor units)", () => {
  it("calculates 10% of Rs 4,500", () => {
    expect(calcFee(450000, 10)).toBe(45000);
  });

  it("rounds to a whole minor unit", () => {
    expect(calcFee(1005, 10)).toBe(101);
  });

  it("totals a multi-vendor order", () => {
    const r = calcOrderTotals([450000, 360000], 10);
    expect(r.feeMinor).toBe(81000);
    expect(r.totalMinor).toBe(891000);
  });

  it("always returns integers", () => {
    const r = calcOrderTotals([333, 777, 12345], 7);
    expect(Number.isInteger(r.totalMinor)).toBe(true);
    expect(Number.isInteger(r.feeMinor)).toBe(true);
  });
});