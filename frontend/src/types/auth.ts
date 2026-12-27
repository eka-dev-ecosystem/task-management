export interface User {
  id: string
  name: string
  email: string
  avatar_url?: string
  avatarUrl?: string
  role?: string
  status?: string
  provider?: string
  google_bound?: boolean
  apple_bound?: boolean
  has_password?: boolean
  timezone?: string
  due_date_warning_threshold?: number
  email_notifications_enabled?: boolean
  created_at?: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  expires_at: string
  token_type: string
}

export interface AuthResponse {
  user: User
  tokens: AuthTokens
}

export interface OAuthLoginPayload {
  provider: 'google' | 'apple'
  id_token?: string
  code?: string
  email?: string
  name?: string
  avatar_url?: string
}

export interface BindOAuthPayload {
  provider: 'google' | 'apple'
  id_token?: string
  code?: string
  email?: string
  name?: string
}

export interface UnbindOAuthPayload {
  provider: 'google' | 'apple'
}

export interface DeleteAccountPayload {
  confirmation: string
}

export interface DevLoginPayload {
  email: string
  name?: string
}

export type VerificationPinPurpose = 'register' | 'reset_password'

export interface SendPinPayload {
  email: string
  purpose: VerificationPinPurpose
}

export interface SendPinResponse {
  expires_in_seconds: number
  cooldown_seconds: number
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
  pin: string
}

export interface ResetPasswordPayload {
  email: string
  pin: string
  new_password: string
}
