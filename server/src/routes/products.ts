import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

// Paisa hamesha integer (paisa/cents) me
const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(2),
  priceMinor: z.number().int().positive(),
  category: z.string().min(2),
  images: z.array(z.string()).default([]),
  stock: z.number().int().min(0),
});

// Login hue vendor ka profile nikalo (ownership check isi se hoga)
async function getVendor(userId: string) {
  return prisma.vendorProfile.findUnique({ where: { userId } });
}

// ---------- PUBLIC: product list (search + filters + sort + pagination) ----------
router.get("/", async (req, res) => {
  const { q, category, minPrice, maxPrice, minRating, inStock, sort, cursor } =
    req.query;
  const limit = Math.min(Number(req.query.limit) || 12, 50);

  // Archived ya flagged products buyer ko nahi dikhte
  const where: Prisma.ProductWhereInput = { archived: false, flagged: false };

  if (q) {
    where.OR = [
      { name: { contains: String(q), mode: "insensitive" } },
      { description: { contains: String(q), mode: "insensitive" } },
    ];
  }
  if (category) where.category = String(category);
  if (minPrice || maxPrice) {
    where.priceMinor = {
      gte: minPrice ? Number(minPrice) : undefined,
      lte: maxPrice ? Number(maxPrice) : undefined,
    };
  }
  if (minRating) where.rating = { gte: Number(minRating) };
  if (inStock === "true") where.stock = { gt: 0 };

  // id tiebreaker: cursor pagination ke liye order pakka hona chahiye
  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
    { createdAt: "desc" },
    { id: "asc" },
  ];
  if (sort === "price_asc") orderBy = [{ priceMinor: "asc" }, { id: "asc" }];
  if (sort === "price_desc") orderBy = [{ priceMinor: "desc" }, { id: "asc" }];
  if (sort === "popular") orderBy = [{ rating: "desc" }, { id: "asc" }];

  const rows = await prisma.product.findMany({
    where,
    orderBy,
    take: limit + 1,
    ...(cursor ? { cursor: { id: String(cursor) }, skip: 1 } : {}),
    include: { vendor: { select: { businessName: true } } },
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].id : null });
});

// ---------- VENDOR: sirf apne products ----------
router.get("/vendor/mine", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });
  const items = await prisma.product.findMany({
    where: { vendorId: vendor.id },
    orderBy: { createdAt: "desc" },
  });
  res.json(items);
});

router.post("/", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });

  const product = await prisma.product.create({
    data: { ...parsed.data, vendorId: vendor.id },
  });
  res.status(201).json(product);
});

router.put("/:id", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });

  // where me vendorId: dusre vendor ka product edit nahi ho sakta
  const result = await prisma.product.updateMany({
    where: { id: req.params.id, vendorId: vendor.id },
    data: parsed.data,
  });
  if (result.count === 0) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

router.patch("/:id/archive", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });
  const result = await prisma.product.updateMany({
    where: { id: req.params.id, vendorId: vendor.id },
    data: { archived: req.body.archived !== false },
  });
  if (result.count === 0) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

router.delete("/:id", requireAuth, requireRole("VENDOR"), async (req, res) => {
  const vendor = await getVendor(req.user!.id);
  if (!vendor) return res.status(403).json({ error: "Vendor profile missing" });
  try {
    const result = await prisma.product.deleteMany({
      where: { id: req.params.id, vendorId: vendor.id },
    });
    if (result.count === 0) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch {
    // Agar product kisi order me hai to delete nahi ho sakta, archive kar do
    await prisma.product.updateMany({
      where: { id: req.params.id, vendorId: vendor.id },
      data: { archived: true },
    });
    res.json({ ok: true, note: "Product has orders, archived instead" });
  }
});

// ---------- ADMIN: sab products, flag, remove ----------
router.get("/admin/all", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  res.json(await prisma.product.findMany({ orderBy: { createdAt: "desc" } }));
});

router.patch("/admin/:id/flag", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: { flagged: req.body.flagged !== false },
  });
  res.json(product);
});

router.delete("/admin/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch {
    await prisma.product.update({
      where: { id: req.params.id },
      data: { archived: true, flagged: true },
    });
    res.json({ ok: true, note: "Product has orders, hidden instead" });
  }
});

// ---------- PUBLIC: ek product ki detail (sabse neeche, warna /vendor/mine se takrayega) ----------
router.get("/:id", async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: { vendor: { select: { businessName: true } } },
  });
  if (!product || product.archived || product.flagged)
    return res.status(404).json({ error: "Not found" });
  res.json(product);
});

export default router;