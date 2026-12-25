import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { Reflector } from "@nestjs/core";

import type { AuthenticatedRequest, UserRole } from "../auth/auth.types.js";

import { ROLES_KEY } from "../decorators/roles.decorator.js";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const currentUser = request.auth;

    if (!currentUser) {
      throw new ForbiddenException("Authentication is required.");
    }

    if (!requiredRoles.includes(currentUser.role)) {
      throw new ForbiddenException("Insufficient permissions.");
    }

    return true;
  }
}