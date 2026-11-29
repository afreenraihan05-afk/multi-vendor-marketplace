import { prisma } from "../lib/prisma";
import { transitionOrder } from "./orderStateMachine";

// Payment kamyab hone par order PAID karo aur ledger me entry daalo.
// Stripe webhook aur mock payment, dono isi ko use kar sakte hain.
export async function markOrderPaid(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Order not found yet, retry");
  if (order.status !== "PENDING") return; // pehle hi PAID ho chuka

  await transitionOrder(orderId, "PAID");
  await prisma.vendorOrder.updateMany({
    where: { orderId },
    data: { status: "PAID" },
  });
  await prisma.ledgerEntry.createMany({
    data: [
      { orderId, type: "CHARGE", amountMinor: order.totalMinor },
      { orderId, type: "FEE", amountMinor: order.feeMinor },
    ],
  });
}