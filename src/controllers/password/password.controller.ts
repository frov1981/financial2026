import bcrypt from 'bcryptjs'
import { Request, RequestHandler, Response } from 'express'
import { AppDataSource } from '../../config/typeorm.datasource'
import { User } from '../../entities/User.entity'
import { LOGGER_EVENTS } from '../../utils/logger-events'
import { parseError } from '../../utils/error.util'
import { logger } from '../../utils/logger.util'

const updatePassword = async (
  userId: number,
  password: unknown,
  confirmation: unknown
): Promise<string | null> => {
  if (typeof password !== 'string' || password.length === 0) {
    return 'La nueva contraseña es obligatoria'
  }
  if (typeof confirmation !== 'string' || confirmation !== password) {
    return 'La confirmación no coincide con la nueva contraseña'
  }

  const user = await AppDataSource.getRepository(User).findOne({
    where: { id: userId },
    select: ['id', 'password_hash']
  })
  if (!user) {
    return 'No se encontró el usuario'
  }
  if (await bcrypt.compare(password, user.password_hash)) {
    return 'La nueva contraseña debe ser diferente a la actual'
  }

  user.password_hash = await bcrypt.hash(password, 10)
  user.password_changed_at = new Date()
  await AppDataSource.getRepository(User).save(user)
  return null
}

const destroySession = (req: Request): Promise<void> => new Promise((resolve, reject) => {
  req.session.destroy(error => {
    if (error) reject(error)
    else resolve()
  })
})

export const showPasswordChange: RequestHandler = (req: Request, res: Response) => {
  if (req.session.pendingPasswordChangeUserId == null) {
    return res.redirect('/login')
  }

  return res.render('pages/password/change', { error: null })
}

export const changePassword: RequestHandler = async (req: Request, res: Response) => {
  const userId = req.session.pendingPasswordChangeUserId
  const passwordChange_logger = logger.forMethod(changePassword.name, LOGGER_EVENTS.AUTH, userId ?? null)
  if (userId == null) {
    return res.redirect('/login')
  }

  try {
    const error = await updatePassword(userId, req.body.password, req.body.confirmPassword)
    if (error) {
      return res.status(400).render('pages/password/change', { error })
    }

    await destroySession(req)
    res.clearCookie('connect.sid')
    return res.redirect('/login?passwordChanged=1')
  } catch (error) {
    passwordChange_logger.error('Error al cambiar la contraseña', parseError(error))
    return res.status(500).render('pages/password/change', {
      error: 'Error al cambiar la contraseña. Intenta nuevamente.'
    })
  }
}

export const apiChangePassword: RequestHandler = async (req: Request, res: Response) => {
  const userId = req.session.pendingPasswordChangeUserId
  const apiChangePassword_logger = logger.forMethod(apiChangePassword.name, LOGGER_EVENTS.AUTH, userId ?? null)
  if (userId == null) {
    return res.status(401).json({ error: 'No hay un cambio de contraseña pendiente' })
  }

  try {
    const error = await updatePassword(userId, req.body.newPassword, req.body.confirmPassword)
    if (error) {
      return res.status(400).json({ error })
    }

    await destroySession(req)
    res.clearCookie('connect.sid')
    return res.status(200).json({
      passwordChanged: true,
      reloginRequired: true,
      message: 'Contraseña actualizada. Inicia sesión nuevamente.'
    })
  } catch (error) {
    apiChangePassword_logger.error('Error al cambiar la contraseña por API', parseError(error))
    return res.status(500).json({ error: 'Error al cambiar la contraseña' })
  }
}
