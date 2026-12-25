import type { Request } from "express";

export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export interface AuthContext {
  userId: string;
  sessionId: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}