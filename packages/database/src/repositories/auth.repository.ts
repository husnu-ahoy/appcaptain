import type { ProfileRole } from "@ahoy/shared";

export interface CaptainAuthProfile {
  id: string;
  email: string;
  fullName: string | null;
  role: ProfileRole;
  passwordHash: string | null;
  /** Set by the admin "Askıya al" action: a suspended captain cannot sign in, refresh or call the API. */
  suspendedAt: Date | null;
  /** The captain closed the account in the app: it is over, whatever the credentials say. */
  deletedAt?: Date | null;
}

export interface AuthRepository {
  /** `passwordHash: null` — Google ile açılan hesap; şifresini sonradan e-postayla belirleyebilir. */
  createCaptain(input: {
    email: string;
    passwordHash: string | null;
    fullName: string | null;
  }): Promise<CaptainAuthProfile>;
  findByEmail(email: string): Promise<CaptainAuthProfile | null>;
  findById(id: string): Promise<CaptainAuthProfile | null>;
  saveRefreshToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findRefreshToken(tokenHash: string): Promise<{
    id: string;
    userId: string;
    expiresAt: Date;
    revoked: boolean;
    /** When this token was issued: a short session closes after an idle hour. */
    createdAt: Date;
  } | null>;
  revokeRefreshToken(tokenHash: string): Promise<void>;
  /** Signs the captain out of every device (suspension, password change). */
  revokeAllRefreshTokens(userId: string): Promise<void>;
}

export function toAuthUser(profile: Pick<CaptainAuthProfile, "id" | "email" | "fullName" | "role">) {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role,
  };
}
