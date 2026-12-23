export interface IJwtPayload {
  id: string;
  purpose?: "socket"; // set only on socket tickets, so the two token kinds can't be swapped
  // standard JWT fields
  iat?: number; // issued at
  exp?: number; // expiration time
}

export interface IRefreshTokenPayload {
  id: string;
}
