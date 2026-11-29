import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
// Is file ke saare routes sirf admin ke liye
router.use(requireAuth, requireRole("ADMIN"));

router.get("/users", async (_req, res) => {
  res.json(
    await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    })
  );
});

router.get("/vendors", async (_req, res) => {
  res.json(await prisma.vendorProfile.findMany({ include: { user: { select: { email: true } } } }));
});

// Vendor onboarding: admin approve ya reject kare
router.post("/vendors/:id/approve", async (req, res) => {
  const v = await prisma.vendorProfile.update({
    where: { id: req.params.id },
    data: { approved: req.body.approved !== false },
  });
  res.json(v);
});

router.get("/orders", async (_req, res) => {
  res.json(
    await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { vendorOrders: true, logs: true },
    })
  );
});

router.get("/ledger", async (_req, res) => {
  res.json(await prisma.ledgerEntry.findMany({ orderBy: { createdAt: "desc" } }));
});

// Basic analytics: orders per day, revenue per vendor, platform fee
router.get("/analytics", async (_req, res) => {
  const orders = await prisma.order.findMany({
    where: { status: { notIn: ["PENDING", "CANCELLED"] } },
    select: { createdAt: true },
  });
  const ordersPerDay: Record<string, number> = {};
  for (const o of orders) {
    const day = o.createdAt.toISOString().slice(0, 10);
    ordersPerDay[day] = (ordersPerDay[day] || 0) + 1;
  }

  const vos = await prisma.vendorOrder.findMany({
    where: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
    include: { vendor: { select: { businessName: true } } },
  });
  const revenuePerVendor: Record<string, number> = {};
  for (const vo of vos)
    revenuePerVendor[vo.vendor.businessName] =
      (revenuePerVendor[vo.vendor.businessName] || 0) + vo.subtotalMinor;

  const fees = await prisma.ledgerEntry.aggregate({
    where: { type: "FEE" },
    _sum: { amountMinor: true },
  });
  res.json({ ordersPerDay, revenuePerVendor, platformFeeMinor: fees._sum.amountMinor || 0 });
});

export default router;