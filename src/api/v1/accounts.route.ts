import { Router } from 'express'
import { getAccounts } from './accounts.controller'

const router = Router()

router.get('/', getAccounts)

export default router
