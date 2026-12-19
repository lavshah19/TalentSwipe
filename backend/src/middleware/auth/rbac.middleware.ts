import type { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import { getUserPermissions } from "../../modules/auth/services/permission.service.js";

// RBAC: "may this role do <action> on <resource> at all?" Ownership is checked in services.
// Errors go through globalErrorHandler, so the body is { error } like every other error.
export const authorize = (resource: string, action: string) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) return next(createHttpError(401, "Unauthorized"));

    const permissions = await getUserPermissions(req.user.id);
    if (!permissions || !permissions.isActive) {
      return next(createHttpError(403, "Role inactive or not found"));
    }

    const allowedActions = permissions.permissions?.[resource];
    if (!Array.isArray(allowedActions) || !allowedActions.includes(action)) {
      return next(createHttpError(403, `You don't have permission to ${action} ${resource}`));
    }

    next();
  };
};
