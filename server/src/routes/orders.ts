import { calcFee } from "../services/fees";
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { transitionOrder } from "../services/orderStateMachine";
import { markOrderPaid } from "../services/payments";

const router = Router();

async function getVendor(userId: string) {
  return prisma.vendorProfile.findUnique({ where: { userId } });
}

// ---------- BUYER: mock payment (Stripe webhook ki nakal) ----------
router.post("/:id/mock-pay", requireAuth, requireRole("BUYER"), async (req, res) => {
  if (process.env.PAYMENT_MODE !== "mock")
    return res.status(404).json({ error: "Mock payments are off" });

  const order = await prisma.order.findFirst({
    where: { id: req.params.id, buyerId: req.user!.id },
  });
  if (!order) return res.status(404).json({ error: "Not found" });

  // Idempotency: same payment do baar process nahi hogi
  const eventId = `mock_evt_${order.id}`;
  try {
    await prisma.webhookEvent.create({
      data: { id: eventId, type: "mock.payment_succeeded" },
    });
  } catch (e: any) {
    if (e.code === "P2002") return res.json({ ok: true, duplicate: true });
    return res.status(500).json({ error: "db error" });
  }

  try {
    await markOrderPaid(order.id);
    res.json({ ok: true, status: "PAID" });
  } catch {
    await prisma.webhookEvent.delete({ where: { id: eventId } }).catch(() => {});
    res.status(500).json({ error: "payment processing failed" });
  }
});

// ---------- BUYER: apne orders ----------
router.get("/mine", requireAuth, requireRole("BUYER"), async (req, res) => {
  res.json(
    await prisma.order.findMany({
      where: { buyerId: req.user!.id },
      orderBy: { createdAt: "desc" },
      include: { vendorOrders: { include: { items: true } } },
    })
  );
});

// ---------- VENDOR: sirf apne vendor orders ----------
router.get("/vendor/mine", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });
  res.json(
    await prisma.vendorOrder.findMany({
      where: { vendorId: vendor.id },
      include: { items: true },
    })
  );
});

router.patch("/vendor/:id/ship", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });

  // vendorId check: dusre vendor ka order ship nahi ho sakta
  const vo = await prisma.vendorOrder.findFirst({
    where: { id: req.params.id, vendorId: vendor.id },
  });
  if (!vo) return res.status(404).json({ error: "Not found" });
  if (vo.status !== "PAID")
    return res.status(409).json({ error: `Cannot ship from ${vo.status}` });

  await prisma.vendorOrder.update({
    where: { id: vo.id },
    data: { status: "SHIPPED" },
  });

  // Jab SAB vendors ship kar dein, tab poora order SHIPPED hota hai
  const remaining = await prisma.vendorOrder.count({
    where: { orderId: vo.orderId, status: { not: "SHIPPED" } },
  });
  if (remaining === 0) {
    try {
      await transitionOrder(vo.orderId, "SHIPPED", req.user!.id);
    } catch {
      // Do vendors ek saath ship karein to doosri call yahan fail hogi, theek hai
    }
  }
  res.json({ ok: true });
});

// ---------- BUYER: delivery confirm, payout schedule ----------
router.post("/:id/confirm-delivery", requireAuth, requireRole("BUYER"), async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, buyerId: req.user!.id },
  });
  if (!order) return res.status(404).json({ error: "Not found" });

  try {
    await transitionOrder(order.id, "DELIVERED", req.user!.id);
  } catch (e: any) {
    return res.status(409).json({ error: e.message });
  }

  const vendorOrders = await prisma.vendorOrder.findMany({
    where: { orderId: order.id },
  });
  await prisma.vendorOrder.updateMany({
    where: { orderId: order.id },
    data: { status: "DELIVERED" },
  });
  // Escrow: ab vendor ka hissa (subtotal) payout ke liye schedule hota hai
  await prisma.payout.createMany({
    data: vendorOrders.map((vo) => ({
      vendorOrderId: vo.id,
      amountMinor: vo.subtotalMinor,
      releaseAt: new Date(),
    })),
    skipDuplicates: true,
  });
  res.json({ ok: true, status: "DELIVERED", payoutsScheduled: vendorOrders.length });
});

// ---------- ADMIN: payouts ----------
router.get("/admin/payouts", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  res.json(
    await prisma.payout.findMany({
      orderBy: { releaseAt: "desc" },
      include: { vendorOrder: { include: { vendor: true } } },
    })
  );
});

router.post("/admin/payouts/:id/approve", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const payout = await prisma.payout.findUnique({
    where: { id: req.params.id },
    include: { vendorOrder: { include: { order: true } } },
  });
  if (!payout) return res.status(404).json({ error: "Not found" });
  if (payout.status !== "SCHEDULED")
    return res.status(409).json({ error: `Already ${payout.status}` });
  // Dispute ya refund wale order ka payout nahi nikalega
  if (payout.vendorOrder.order.status !== "DELIVERED")
    return res.status(409).json({ error: "Order is not in DELIVERED state" });

  // updateMany: do admin ek saath approve karein to sirf ek jeete
  const r = await prisma.payout.updateMany({
    where: { id: payout.id, status: "SCHEDULED" },
    data: { status: "RELEASED" },
  });
  if (r.count === 0) return res.status(409).json({ error: "Already processed" });

  await prisma.ledgerEntry.create({
    data: {
      orderId: payout.vendorOrder.orderId,
      type: "PAYOUT",
      amountMinor: payout.amountMinor,
    },
  });
  res.json({ ok: true, status: "RELEASED" });
});

router.post("/admin/payouts/:id/reject", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const r = await prisma.payout.updateMany({
    where: { id: req.params.id, status: "SCHEDULED" },
    data: { status: "REJECTED" },
  });
  if (r.count === 0) return res.status(409).json({ error: "Cannot reject" });
  res.json({ ok: true, status: "REJECTED" });
});

export default router;