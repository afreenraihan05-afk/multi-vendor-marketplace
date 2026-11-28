import productRoutes from "./routes/products";
import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running on :${port}`));