import { Router } from 'express'
import { apiForGettingTransactions } from '../../controllers/transaction/transaction.controller'

const router = Router()

router.get('/', apiForGettingTransactions)

export default router
