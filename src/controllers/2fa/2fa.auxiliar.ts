import { Request } from 'express'
import { generateCSRFToken } from '../../middlewares/csrf.middleware'

export const saveSession = (req: Request): Promise<void> => new Promise((resolve, reject) => {
  req.session.save(error => {
    if (error) reject(error)
    else resolve()
  })
})

export const regenerateSession = (req: Request): Promise<void> => new Promise((resolve, reject) => {
  req.session.regenerate(error => {
    if (error) reject(error)
    else resolve()
  })
})

export const beginPasswordChangeSession = async (
  req: Request,
  userId: number,
  timezone?: string
): Promise<void> => {
  await regenerateSession(req)
  req.session.pendingPasswordChangeUserId = userId
  req.session.timezone = timezone
  req.session.csrfToken = generateCSRFToken()
  await saveSession(req)
}