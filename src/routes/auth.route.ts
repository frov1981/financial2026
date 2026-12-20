import { Router } from 'express'
import { show2FA, verify2FA } from '../controllers/2fa/2fa.controller'
import { changePassword, showPasswordChange } from '../controllers/password/password.controller'
import { twoFALimiter } from '../config/rate-limiter'
import { csrfProtection } from '../middlewares/csrf.middleware'

const router = Router()

router.get('/2fa', show2FA)
router.post('/2fa', twoFALimiter, verify2FA)
router.get('/change-password', showPasswordChange)
router.post('/change-password', csrfProtection, changePassword)

export default router
