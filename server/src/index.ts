import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";
import productRoutes from "./routes/products";
import checkoutRoutes from "./routes/checkout";
import orderRoutes from "./routes/orders";
import webhookRoutes from "./routes/webhooks";
import refundRoutes from "./routes/refunds";
import adminRoutes from "./routes/admin";
const app = express();
app.use(cors());

// Webhook express.json() se PEHLE lagana zaroori hai (raw body chahiye)
app.use("/api/webhooks", webhookRoutes);

app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/refunds", refundRoutes);
app.use("/api/admin", adminRoutes);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running on :${port}`));