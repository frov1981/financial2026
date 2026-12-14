import { Router } from 'express'
import { loginLimiter, twoFALimiter } from '../../config/rate-limiter'
import { apiLogin, apiVerify2FA } from './auth.controller'

const router = Router()

router.post('/login', loginLimiter, apiLogin)
router.post('/2fa', twoFALimiter, apiVerify2FA)

export default router
