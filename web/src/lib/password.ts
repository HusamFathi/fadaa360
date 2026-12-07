import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 10

// Shared by the reset and change-password forms. Messages are translation keys.
export const newPasswordSchema = z
  .object({
    password: z.string().min(MIN_PASSWORD_LENGTH, 'admin.errors.passwordShort'),
    confirm: z.string().min(1, 'admin.errors.required'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'admin.errors.passwordMismatch' })

export type NewPasswordValues = z.infer<typeof newPasswordSchema>
