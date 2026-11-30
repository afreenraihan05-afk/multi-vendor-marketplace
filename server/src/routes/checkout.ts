import { Router } from "express";
import { z } from "zod";
import Stripe from "stripe";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { calcFee } from "../services/fees";

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT || 10);

const checkoutSchema = z.object({
  items: z
    .array(z.object({ productId: z.string(), qty: z.number().int().positive() }))
    .min(1),
});

router.post("/", requireAuth, requireRole("BUYER"), async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  // Same product do baar aaye to qty jod do
  const qtyById = new Map<string, number>();
  for (const i of parsed.data.items)
    qtyById.set(i.productId, (qtyById.get(i.productId) || 0) + i.qty);

  const products = await prisma.product.findMany({
    where: { id: { in: [...qtyById.keys()] }, archived: false, flagged: false },
  });
  if (products.length !== qtyById.size)
    return res.status(400).json({ error: "Some products are unavailable" });

  // Vendor ke hisaab se grouping (price DB se, buyer se nahi)
  const groups = new Map<
    string,
    { productId: string; qty: number; unitPriceMinor: number }[]
  >();
  for (const p of products) {
    const qty = qtyById.get(p.id)!;
    if (p.stock < qty)
      return res.status(409).json({ error: `Not enough stock: ${p.name}` });
    const list = groups.get(p.vendorId) || [];
    list.push({ productId: p.id, qty, unitPriceMinor: p.priceMinor });
    groups.set(p.vendorId, list);
  }

  // Har vendor ka subtotal aur platform fee (sab integer minor units me)
  let totalMinor = 0;
  let feeMinor = 0;
  const vendorOrders = [...groups.entries()].map(([vendorId, items]) => {
    const subtotalMinor = items.reduce((s, i) => s + i.qty * i.unitPriceMinor, 0);
    const fee = calcFee(subtotalMinor, FEE_PERCENT);
    totalMinor += subtotalMinor + fee; // buyer subtotal + fee deta hai
    feeMinor += fee;
    return { vendorId, subtotalMinor, feeMinor: fee, items: { create: items } };
  });

  try {
    const order = await prisma.$transaction(async (tx) => {
      // Stock reserve: update tabhi hoga jab stock abhi bhi kaafi ho
      for (const p of products) {
        const qty = qtyById.get(p.id)!;
        const r = await tx.product.updateMany({
          where: { id: p.id, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });
        if (r.count === 0) throw new Error(`OUT_OF_STOCK:${p.name}`);
      }
      return tx.order.create({
        data: {
          buyerId: req.user!.id,
          totalMinor,
          feeMinor,
          vendorOrders: { create: vendorOrders },
        },
        include: { vendorOrders: true },
      });
    });

    // Payment: mock mode me nakli payment id, warna asli Stripe PaymentIntent
    let pi: { id: string; client_secret: string | null };
    if (process.env.PAYMENT_MODE === "mock") {
      pi = { id: `mock_pi_${order.id}`, client_secret: null };
    } else {
      pi = await stripe.paymentIntents.create(
        {
          amount: totalMinor,
          currency: "usd",
          automatic_payment_methods: { enabled: true, allow_redirects: "never" },
          metadata: { orderId: order.id },
        },
        { idempotencyKey: `order_${order.id}` }
      );
    }
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentIntentId: pi.id },
    });

    res.status(201).json({
      orderId: order.id,
      mode: process.env.PAYMENT_MODE === "mock" ? "mock" : "stripe",
      clientSecret: pi.client_secret,
      paymentIntentId: pi.id,
      totalMinor,
      feeMinor,
      vendorOrders: order.vendorOrders,
    });
  } catch (e: any) {
    if (String(e.message).startsWith("OUT_OF_STOCK"))
      return res.status(409).json({ error: "Stock changed, try again" });
    console.error(e);
    res.status(500).json({ error: "Checkout failed" });
  }
});

// Buyer apne order ka status dekhe
router.get("/:id", requireAuth, requireRole("BUYER"), async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: String(req.params.id), buyerId: req.user!.id },
    include: { vendorOrders: { include: { items: true } }, logs: true },
  });
  if (!order) return res.status(404).json({ error: "Not found" });
  res.json(order);
});

export default router;