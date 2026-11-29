import express, { Router } from "express";
import Stripe from "stripe";
import { prisma } from "../lib/prisma";
import { transitionOrder } from "../services/orderStateMachine";

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

async function handleEvent(event: Stripe.Event) {
  if (event.type !== "payment_intent.succeeded") return;

  const pi = event.data.object as Stripe.PaymentIntent;
  const orderId = pi.metadata.orderId;
  const order = await prisma.order.findUnique({ where: { id: orderId } });

  // Order abhi na mila (event pehle aa gaya): error do, Stripe baad me dobara bhejega
  if (!order) throw new Error("Order not found yet, retry");
  if (order.status !== "PENDING") return; // pehle hi process ho chuka

  await transitionOrder(orderId, "PAID");
  await prisma.vendorOrder.updateMany({
    where: { orderId },
    data: { status: "PAID" },
  });
  // Ledger: paisa aaya aur platform ki fee
  await prisma.ledgerEntry.createMany({
    data: [
      { orderId, type: "CHARGE", amountMinor: order.totalMinor },
      { orderId, type: "FEE", amountMinor: order.feeMinor },
    ],
  });
}

// Raw body zaroori hai, warna Stripe ka signature verify nahi hota
router.post(
  "/stripe",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        req.headers["stripe-signature"] as string,
        process.env.STRIPE_WEBHOOK_SECRET!
      );
    } catch {
      return res.status(400).send("Bad signature");
    }

    // Idempotency: event id pehle save, duplicate aaye to rok do
    try {
      await prisma.webhookEvent.create({
        data: { id: event.id, type: event.type },
      });
    } catch (e: any) {
      if (e.code === "P2002") return res.json({ received: true, duplicate: true });
      return res.status(500).json({ error: "db error" });
    }

    try {
      await handleEvent(event);
    } catch (err) {
      // Fail hua to record hata do taake Stripe ka retry dobara chal sake
      await prisma.webhookEvent.delete({ where: { id: event.id } }).catch(() => {});
      return res.status(500).json({ error: "retry" });
    }
    res.json({ received: true });
  }
);

export default router;