import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthUser {
  id: string;
  role: "BUYER" | "VENDOR" | "ADMIN";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Token check: bina login ke aage nahi jane dega
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Login required" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET!) as AuthUser;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// Role check: sirf allowed role wale aage ja sakte hain
export const requireRole =
  (...roles: AuthUser["role"][]) =>
  (req: Request, res: Response, next: NextFunction) =>
    roles.includes(req.user!.role)
      ? next()
      : res.status(403).json({ error: "Forbidden" });