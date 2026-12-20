import { Request, RequestHandler, Response } from 'express'
import { getCategoriesGroupedForApi } from '../../cache/cache-categories.service'
import { AuthRequest } from '../../types/auth-request'
import { LOGGER_EVENTS } from '../../utils/logger-events'
import { parseError } from '../../utils/error.util'
import { logger } from '../../utils/logger.util'

export const getCategories: RequestHandler = async (req: Request, res: Response) => {
  const auth_req = req as AuthRequest
  const getCategories_logger = logger.forMethod(getCategories.name, LOGGER_EVENTS.CATEGORY, auth_req.user.id)

  try {
    const response = await getCategoriesGroupedForApi(auth_req)
    return res.json(response)
  } catch (error) {
    getCategories_logger.error('Error al listar grupos y categorías en la API', parseError(error))
    return res.status(500).json({ error: 'Error al listar categorías' })
  }
}
