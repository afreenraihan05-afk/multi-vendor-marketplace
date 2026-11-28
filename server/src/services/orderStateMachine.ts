import { OrderStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";

// Kaunsi state se kaunsi state par ja sakte hain
const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED", "REFUNDED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "DISPUTED"],
  DELIVERED: ["REFUNDED", "DISPUTED"],
  DISPUTED: ["REFUNDED", "DELIVERED"],
  REFUNDED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus) {
  return ALLOWED[from].includes(to);
}

export async function transitionOrder(
  orderId: string,
  to: OrderStatus,
  actorId?: string
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new Error("Order not found");
    if (!canTransition(order.status, to))
      throw new Error(`Invalid transition ${order.status} -> ${to}`);

    // Race condition safe: update tabhi hoga jab status abhi bhi purana ho
    const result = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: to },
    });
    if (result.count === 0)
      throw new Error("Order changed by someone else, retry");

    // Har transition ka log (kab, kisne)
    await tx.orderLog.create({
      data: { orderId, fromState: order.status, toState: to, actorId },
    });
    return { from: order.status, to };
  });
}