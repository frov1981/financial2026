export const PASSWORD_EXPIRATION_DAYS = 60

const PASSWORD_EXPIRATION_MS = PASSWORD_EXPIRATION_DAYS * 24 * 60 * 60 * 1000

export const isPasswordChangeRequired = (
  password_changed_at: Date | null | undefined,
  now = new Date()
): boolean => {
  if (password_changed_at == null || Number.isNaN(password_changed_at.getTime())) {
    return true
  }

  return password_changed_at.getTime() <= now.getTime() - PASSWORD_EXPIRATION_MS
}
