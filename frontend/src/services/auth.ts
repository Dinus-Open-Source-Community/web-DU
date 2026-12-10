import { API_ROUTES } from './api-path'
import { assertApiSuccess, unwrapApiResponse, withApiErrorHandling } from './api-error'
import { API_BASE_URL, api } from './axios'
import { parseForgotPasswordForm, parseLoginPayload, parseRegisterPayload } from '@/lib/validator/auth'
import type { IResponse } from '../lib/types/api'
import type {
  IAuthProviders,
  IAuthTokenResponse,
  IForgotPasswordPayload,
  ILoginPayload,
  IRegisterPayload,
  IRegisterResponse,
  IResendOtpPayload,
  IResetPasswordPayload,
  IVerifyOtpPayload,
} from '../lib/types/auth'
import type { IUserData } from '../lib/types/user'

const buildApiUrl = (path: string) => `${API_BASE_URL}${path}`

export async function getAuthProviders(): Promise<IAuthProviders> {
  return withApiErrorHandling(async () => {
    const response = await api.get<IResponse<IAuthProviders>>(API_ROUTES.auth.providers)
    return unwrapApiResponse(response.data, 'Gagal memeriksa provider autentikasi')
  }, 'Gagal memeriksa provider autentikasi')
}

export async function loginWithEmail(payload: ILoginPayload): Promise<IAuthTokenResponse> {
  const validated = parseLoginPayload(payload)
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<IAuthTokenResponse>>(API_ROUTES.auth.login, validated)
    return unwrapApiResponse(response.data, 'Login gagal')
  }, 'Login gagal')
}

export async function registerWithEmail(
  payload: Omit<IRegisterPayload, 'confirmPassword'>,
): Promise<IRegisterResponse> {
  const validated = parseRegisterPayload(payload)
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<IRegisterResponse>>(API_ROUTES.auth.register, validated)
    return unwrapApiResponse(response.data, 'Registrasi gagal')
  }, 'Registrasi gagal')
}

export async function verifyOtp(payload: IVerifyOtpPayload): Promise<IAuthTokenResponse> {
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<IAuthTokenResponse>>(API_ROUTES.auth.verifyOtp, payload)
    return unwrapApiResponse(response.data, 'Verifikasi OTP gagal')
  }, 'Verifikasi OTP gagal')
}

export async function resendOtp(payload: IResendOtpPayload): Promise<void> {
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<null>>(API_ROUTES.auth.resendOtp, payload)
    unwrapApiResponse(response.data, 'Gagal mengirim ulang kode OTP')
  }, 'Gagal mengirim ulang kode OTP')
}

export async function requestPasswordReset(payload: IForgotPasswordPayload): Promise<void> {
  const validated = parseForgotPasswordForm(payload)
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<null>>(API_ROUTES.auth.forgotPassword, validated)
    assertApiSuccess(response.data, 'Gagal mengirim tautan atur ulang kata sandi')
  }, 'Gagal mengirim tautan atur ulang kata sandi')
}

export async function resetPassword(payload: IResetPasswordPayload): Promise<void> {
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<null>>(API_ROUTES.auth.resetPassword, {
      token: payload.token.trim(),
      password: payload.password,
    })
    assertApiSuccess(response.data, 'Gagal mengatur ulang kata sandi')
  }, 'Gagal mengatur ulang kata sandi')
}

export async function getAuthenticatedUser(): Promise<IUserData> {
  return withApiErrorHandling(async () => {
    const response = await api.get<IResponse<IUserData>>(API_ROUTES.user.getSelfData)
    return unwrapApiResponse(response.data, 'Data pengguna tidak ditemukan')
  }, 'Gagal mengambil data pengguna')
}

export function getGoogleOAuthUrl() {
  return buildApiUrl(API_ROUTES.auth.oauth.googleLogin)
}

export function startGoogleOAuth() {
  window.location.assign(getGoogleOAuthUrl())
}

export function startDoscomSSO() {
  window.location.assign(buildApiUrl(API_ROUTES.auth.oauth.ssoLogin))
}

export interface IDoscomBindStatus {
  bound: boolean
}

export interface IDoscomBindStart extends IDoscomBindStatus {
  url?: string
}

export interface IGoogleBindStatus {
  bound: boolean
}

export interface IGoogleBindStart extends IGoogleBindStatus {
  url?: string
}

export async function getGoogleBindStatus(): Promise<IGoogleBindStatus> {
  return withApiErrorHandling(async () => {
    const response = await api.get<IResponse<IGoogleBindStatus>>(
      API_ROUTES.auth.oauth.googleBindStatus,
    )
    return unwrapApiResponse(response.data, 'Gagal memeriksa status akun Google')
  }, 'Gagal memeriksa status akun Google')
}

export async function startGoogleAccountBind(): Promise<IGoogleBindStart> {
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<IGoogleBindStart>>(
      API_ROUTES.auth.oauth.googleBind,
    )
    return unwrapApiResponse(response.data, 'Gagal menghubungkan akun Google')
  }, 'Gagal menghubungkan akun Google')
}

export async function getDoscomBindStatus(): Promise<IDoscomBindStatus> {
  return withApiErrorHandling(async () => {
    const response = await api.get<IResponse<IDoscomBindStatus>>(
      API_ROUTES.auth.oauth.ssoBindStatus,
    )
    return unwrapApiResponse(response.data, 'Gagal memeriksa status akun DOSCOM')
  }, 'Gagal memeriksa status akun DOSCOM')
}

export async function startDoscomAccountBind(): Promise<IDoscomBindStart> {
  return withApiErrorHandling(async () => {
    const response = await api.post<IResponse<IDoscomBindStart>>(
      API_ROUTES.auth.oauth.ssoBind,
    )
    return unwrapApiResponse(response.data, 'Gagal menghubungkan akun DOSCOM')
  }, 'Gagal menghubungkan akun DOSCOM')
}
