import { Router } from "express";
import Stripe from "stripe";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { transitionOrder } from "../services/orderStateMachine";

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// Buyer refund maange: delivered order DISPUTED ho jata hai
router.post("/:orderId/request", requireAuth, requireRole("BUYER"), async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.orderId, buyerId: req.user!.id },
  });
  if (!order) return res.status(404).json({ error: "Not found" });
  try {
    await transitionOrder(order.id, "DISPUTED", req.user!.id);
    res.json({ ok: true, status: "DISPUTED" });
  } catch (e: any) {
    res.status(409).json({ error: e.message });
  }
});

// Admin: saare disputes
router.get("/admin/disputes", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  res.json(
    await prisma.order.findMany({
      where: { status: "DISPUTED" },
      include: { buyer: { select: { name: true, email: true } }, vendorOrders: true },
    })
  );
});

// Admin approve: paisa wapas, payout reject, stock wapas
router.post("/admin/:orderId/approve", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const orderId = req.params.orderId;
  try {
    // Pehle state badlo: race safe, do admin ek saath karein to sirf ek jeete
    await transitionOrder(orderId, "REFUNDED", req.user!.id);
  } catch (e: any) {
    return res.status(409).json({ error: e.message });
  }

  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { vendorOrders: { include: { items: true } } },
  });

  await prisma.vendorOrder.updateMany({ where: { orderId }, data: { status: "REFUNDED" } });
  await prisma.payout.updateMany({
    where: { vendorOrder: { orderId }, status: "SCHEDULED" },
    data: { status: "REJECTED" },
  });
  // Stock wapas
  for (const vo of order.vendorOrders)
    for (const it of vo.items)
      await prisma.product.update({
        where: { id: it.productId },
        data: { stock: { increment: it.qty } },
      });
  await prisma.ledgerEntry.create({
    data: { orderId, type: "REFUND", amountMinor: order.totalMinor },
  });

  // Asli Stripe refund (mock mode me skip)
  if (process.env.PAYMENT_MODE !== "mock" && order.paymentIntentId) {
    try {
      await stripe.refunds.create({ payment_intent: order.paymentIntentId });
    } catch (e) {
      console.error("Stripe refund failed", e);
    }
  }
  res.json({ ok: true, status: "REFUNDED" });
});

// Admin reject: order wapas DELIVERED
router.post("/admin/:orderId/reject", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    await transitionOrder(req.params.orderId, "DELIVERED", req.user!.id);
    res.json({ ok: true, status: "DELIVERED" });
  } catch (e: any) {
    res.status(409).json({ error: e.message });
  }
});

export default router;