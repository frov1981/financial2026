import { Router } from 'express'
import { getPayablesWithPayments } from './payables.controller'

const router = Router()

router.get('/', getPayablesWithPayments)

export default router
