export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: "admin" | "user" | string;
  allowedModels?: string[];
}

export interface AuthSession {
  token: string;
  expiresAt: number;
  user: AuthUser;
  mode: "worker" | "dev-local";
}
