import type { OrgPlan, UserRole } from './enums';

export interface BrandingConfig {
  primaryColor: string;
  logoUrl?: string;
  faviconUrl?: string;
  fontFamily?: string;
  coverImageUrl?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: OrgPlan;
  brandingConfig: BrandingConfig | null;
  customDomain: string | null;
  createdAt: string;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  timezone?: string;
  bio?: string;
}

export interface User {
  id: string;
  orgId: string;
  email: string;
  role: UserRole;
  profile: UserProfile | null;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RegisterRequest {
  orgName: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface JWTPayload {
  sub: string;
  email: string;
  orgId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

