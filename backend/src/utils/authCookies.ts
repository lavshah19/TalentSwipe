import type { Request, Response } from "express";

// cookie-parser types req.cookies as any; narrow it to the cookies we actually set
export const getAuthCookies = (req: Request) =>
  (req.cookies ?? {}) as { accessToken?: string; refreshToken?: string };

export const getAuthCookieOptions = (req: Request) => ({
  httpOnly: true,
  secure: req.secure || req.headers["x-forwarded-proto"] === "https",
  sameSite: "lax" as const,
});

export const clearAuthCookies = (req: Request, res: Response) => {
  const options = getAuthCookieOptions(req);
  res.clearCookie("refreshToken", options);
  res.clearCookie("accessToken", options);
};
