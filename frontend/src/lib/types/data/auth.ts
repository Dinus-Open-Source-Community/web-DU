import type { UserRole } from '../common/domain'

export interface ILoginPayload {
  email: string
  password: string
}

export interface IRegisterPayload {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export interface IAuthTokenResponse {
  token: string
  expires_at?: string
}

export interface IRegisterResponse {
  email?: string
  requires_verification?: boolean
  otp_sent?: boolean
  retry_after?: number
  token?: string
  expires_at?: string
}

export interface IVerifyOtpPayload {
  email: string
  otp: string
}

export interface IResendOtpPayload {
  email: string
}

export interface IForgotPasswordPayload {
  email: string
}

export interface IResetPasswordPayload {
  token: string
  password: string
}

export interface IAuthUser {
  uid: string
  name: string
  email: string
  role: UserRole
  avatar_url?: string
  description?: string
  is_verified?: boolean
  created_at?: string
  updated_at?: string
}

/** User yang disimpan di session setelah login. */
export interface IAuthSessionUser {
  uid: string
  name: string
  email: string
  role: UserRole
  avatar_url?: string
}

export interface IAuthResult {
  user: IAuthSessionUser
  redirectPath: string
}

export interface IOAuthTokenPayload {
  token: string
  expiresAt?: string
}

/** Provider login/bind yang kredensialnya tersedia di server. */
export interface IAuthProviders {
  google: boolean
  doscom: boolean
}
