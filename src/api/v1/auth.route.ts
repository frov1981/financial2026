import { Router } from 'express'
import { loginLimiter, twoFALimiter } from '../../config/rate-limiter'
import { apiLogin, apiVerify2FA } from './auth.controller'
import { apiChangePassword } from '../../controllers/password/password.controller'
import { csrfProtection } from '../../middlewares/csrf.middleware'

const router = Router()

router.post('/login', loginLimiter, apiLogin)
router.post('/2fa', twoFALimiter, apiVerify2FA)
router.post('/change-password', csrfProtection, apiChangePassword)

export default router
