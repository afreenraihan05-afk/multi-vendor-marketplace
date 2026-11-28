import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  role: z.enum(["BUYER", "VENDOR"]), // ADMIN public register se nahi banega
  vendor: z
    .object({
      businessName: z.string(),
      taxId: z.string(),
      bankAccount: z.string(),
    })
    .optional(),
});

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const { email, password, name, role, vendor } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return res.status(409).json({ error: "Email already used" });

  const user = await prisma.user.create({
    data: {
      email,
      name,
      role,
      password: await bcrypt.hash(password, 10), // password hash
      vendor: role === "VENDOR" && vendor ? { create: vendor } : undefined,
    },
  });
  res.status(201).json({ id: user.id, email: user.email, role: user.role });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: "Wrong email or password" });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});

router.put("/profile", requireAuth, async (req, res) => {
  const { name, avatar } = req.body;
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: { name, avatar },
  });
  res.json({ id: user.id, name: user.name, avatar: user.avatar });
});

export default router;