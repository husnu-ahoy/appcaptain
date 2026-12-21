import type { ProfileRole } from "../enums";

export interface AuthUserDTO {
  id: string;
  email: string;
  fullName: string | null;
  role: ProfileRole;
}

/** Public auth response — refresh token is set via httpOnly cookie (BFF), not in body. */
/** Kaptan oturumunun süresi (API auth.service SESSION_LIMITS). */
export interface AuthSessionInfoDTO {
  /** En geç kapanacağı an (ISO). */
  expiresAt: string;
  /** İşlem yapılmazsa kaç dakikada kapanır; "Beni hatırla"da null. */
  idleMinutes: number | null;
  remember: boolean;
}

export interface AuthResponseDTO {
  accessToken: string;
  user: AuthUserDTO;
  session?: AuthSessionInfoDTO;
}

/** Internal: backend → BFF only (refresh token never sent to browser JS). */
export interface AuthSessionDTO extends AuthResponseDTO {
  refreshToken: string;
}

export interface SignupRequestDTO {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequestDTO {
  email: string;
  password: string;
  rememberMe?: boolean;
}
