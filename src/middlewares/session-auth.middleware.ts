import { LOGGER_EVENTS } from '../utils/logger-events'
import { NextFunction, Request, RequestHandler, Response } from 'express'
import { AppDataSource } from '../config/typeorm.datasource'
import { User } from '../entities/User.entity'
import { AuthRequest } from '../types/auth-request'
import { logger } from '../utils/logger.util'
import { role_permissions } from '../policies/roles-user.policy'
import { parseError } from '../utils/error.util'


export const sessionAuthMiddleware: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  const session_user_id = (req.session as any)?.user_id
  const sessionAuthMiddleware_logger = logger.forMethod(sessionAuthMiddleware.name, LOGGER_EVENTS.MIDDLEWARE, session_user_id ?? null)
  const isApiRequest = req.originalUrl.startsWith('/api/')
  const respondUnauthorized = () => isApiRequest
    ? res.status(401).json({ error: 'Autenticación requerida' })
    : res.redirect('/login')

  try {
    if (session_user_id == null) return respondUnauthorized()

    const user = await AppDataSource.getRepository(User).findOneBy({ id: session_user_id })
    if (!user) return respondUnauthorized()

    const auth_req = req as AuthRequest
    auth_req.user = user
    auth_req.timezone = (req.session as any)?.timezone || 'UTC'
    res.locals.isAdmin = user.role === 'ADMIN'

    const role =  user.role
    auth_req.role = role_permissions[role]

    next()
  } catch (error) {
    sessionAuthMiddleware_logger.error('Error autenticando sesión', parseError(error))
    if (isApiRequest) return res.status(500).json({ error: 'Error al autenticar la solicitud' })
    return res.redirect('/login')
  }
}
