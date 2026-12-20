import { Request, RequestHandler, Response } from 'express'
import bcrypt from 'bcryptjs'
import { IsNull, MoreThan } from 'typeorm'
import { AppDataSource } from '../../config/typeorm.datasource'
import { AuthCode } from '../../entities/AuthCode.entity'
import { User } from '../../entities/User.entity'
import { send2FACode } from '../../services/send-2fa.service'
import { compareCode } from '../../utils/auth-code.util'
import { LOGGER_EVENTS } from '../../utils/logger-events'
import { parseError } from '../../utils/error.util'
import { logger } from '../../utils/logger.util'
import { beginPasswordChangeSession, regenerateSession, saveSession } from '../../controllers/2fa/2fa.auxiliar'
import { isPasswordChangeRequired } from '../../policies/password-expiration.policy'

export const apiLogin: RequestHandler = async (req: Request, res: Response) => {
  const apiLogin_logger = logger.forMethod(apiLogin.name, LOGGER_EVENTS.AUTH)
  const { username, password } = req.body

  if (typeof username !== 'string' || !username || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' })
  }

  const timezone = typeof req.body.timezone === 'string' ? req.body.timezone : 'UTC'

  try {
    const user = await AppDataSource.getRepository(User).findOne({
      where: { name: username },
      select: ['id', 'email', 'password_hash', 'name', 'created_at', 'password_changed_at']
    })

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' })
    }

    if (process.env.MAIL_SKIP_2FA === 'true') {
      if (isPasswordChangeRequired(user.password_changed_at)) {
        await beginPasswordChangeSession(req, user.id, timezone)
        return res.status(428).json({
          authenticated: false,
          passwordChangeRequired: true,
          csrfToken: req.session.csrfToken
        })
      }

      await regenerateSession(req)
      req.session.user_id = user.id
      req.session.timezone = timezone
      await saveSession(req)
      return res.status(200).json({ authenticated: true })
    }

    req.session.timezone = timezone
    await send2FACode(user)
    req.session.pending2FAUserId = user.id
    await saveSession(req)
    return res.status(202).json({
      authenticated: false,
      twoFactorRequired: true,
      message: 'Se envió un código de verificación'
    })
  } catch (error) {
    apiLogin_logger.error('Error en inicio de sesión de la API', parseError(error))
    return res.status(500).json({ error: 'Error al iniciar sesión' })
  }
}

export const apiVerify2FA: RequestHandler = async (req: Request, res: Response) => {
  const pendingUserId = req.session.pending2FAUserId
  const apiVerify2FA_logger = logger.forMethod(apiVerify2FA.name, LOGGER_EVENTS.AUTH, pendingUserId ?? null)
  const { code } = req.body

  if (pendingUserId == null) {
    return res.status(401).json({ error: 'No hay una verificación pendiente' })
  }
  if (typeof code !== 'string' || !code) {
    return res.status(400).json({ error: 'El código de verificación es obligatorio' })
  }

  try {
    const repo = AppDataSource.getRepository(AuthCode)
    const authCode = await repo.findOne({
      where: {
        user: { id: pendingUserId },
        used_at: IsNull(),
        expires_at: MoreThan(new Date())
      },
      relations: ['user']
    })

    if (!authCode || !(await compareCode(code, authCode.code_hash))) {
      if (authCode) {
        authCode.attempts += 1
        await repo.save(authCode)
      }
      return res.status(401).json({ error: 'Código inválido o expirado' })
    }

    authCode.used_at = new Date()
    await repo.save(authCode)

    const preservedTimezone = req.session.timezone
    delete req.session.pending2FAUserId

    const user = await AppDataSource.getRepository(User).findOne({
      where: { id: pendingUserId },
      select: ['id', 'password_changed_at']
    })
    if (!user) {
      return res.status(401).json({ error: 'Usuario no encontrado' })
    }

    if (isPasswordChangeRequired(user.password_changed_at)) {
      await beginPasswordChangeSession(req, pendingUserId, preservedTimezone)
      return res.status(428).json({
        authenticated: false,
        passwordChangeRequired: true,
        csrfToken: req.session.csrfToken
      })
    }

    await regenerateSession(req)
    req.session.user_id = pendingUserId
    req.session.timezone = preservedTimezone
    await saveSession(req)

    return res.status(200).json({ authenticated: true })
  } catch (error) {
    apiVerify2FA_logger.error('Error verificando 2FA de la API', parseError(error))
    return res.status(500).json({ error: 'Error al verificar el código' })
  }
}
