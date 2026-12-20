import { Request, RequestHandler, Response } from 'express'
import { getPayablesForApi } from '../../cache/cache-payables.service'
import { getPaymentsForApi } from '../../cache/cache-payable-payments.service'
import { AuthRequest } from '../../types/auth-request'
import { LOGGER_EVENTS } from '../../utils/logger-events'
import { parseError } from '../../utils/error.util'
import { logger } from '../../utils/logger.util'

export const getPayablesWithPayments: RequestHandler = async (req: Request, res: Response) => {
  const auth_req = req as AuthRequest
  const getPayablesWithPayments_logger = logger.forMethod(
    getPayablesWithPayments.name,
    LOGGER_EVENTS.PAYABLE,
    auth_req.user.id
  )

  try {
    const response = await getPayablesForApi(auth_req)
    const payables = await Promise.all(response.payables.map(async payable => {
      const { payments } = await getPaymentsForApi(auth_req, payable.id)
      return { ...payable, payments }
    }))

    return res.json({ payables, group_totals: response.group_totals })
  } catch (error) {
    getPayablesWithPayments_logger.error('Error al listar préstamos y pagos en la API', parseError(error))
    return res.status(500).json({ error: 'Error al listar préstamos y pagos' })
  }
}
