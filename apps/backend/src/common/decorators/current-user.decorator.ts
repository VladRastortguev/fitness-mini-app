import {
  createParamDecorator,
  ExecutionContext,
} from "@nestjs/common";

import type {
  AuthContext,
  AuthenticatedRequest,
} from "../auth/auth.types.js";

export const CurrentAuth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext | undefined => {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    return request.auth;
  },
);