import { Request, RequestHandler, Response } from 'express'
import { getAccountsForApi } from '../../cache/cache-accounts.service'
import { AuthRequest } from '../../types/auth-request'
import { LOGGER_EVENTS } from '../../utils/logger-events'
import { parseError } from '../../utils/error.util'
import { logger } from '../../utils/logger.util'

export const getAccounts: RequestHandler = async (req: Request, res: Response) => {
  const auth_req = req as AuthRequest
  const getAccounts_logger = logger.forMethod(getAccounts.name, LOGGER_EVENTS.ACCOUNT, auth_req.user.id)

  try {
    const response = await getAccountsForApi(auth_req)
    return res.json(response.accounts)
  } catch (error) {
    getAccounts_logger.error('Error al listar cuentas en la API', parseError(error))
    return res.status(500).json({ error: 'Error al listar cuentas' })
  }
}
