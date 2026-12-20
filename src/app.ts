import express, { NextFunction, Request, Response } from 'express'
import helmet from 'helmet'
import session from 'express-session'
import path from 'path'
import { sessionStore } from './config/session-store'
import { apiLimiter } from './config/rate-limiter'
import { csrfProtection, csrfTokenMiddleware } from './middlewares/csrf.middleware'
import { injectPayableBalance } from './middlewares/inject-payable-balance.middleware'
import { injectReceivableBalance } from './middlewares/inject-receivable-balance.middleware'
import { injectNetBalance } from './middlewares/inject-net-balance.middleware'
import { autocompleteCreateFlowMiddleware } from './middlewares/autocomplete-create-flow.middleware'
import { sessionAuthMiddleware } from './middlewares/session-auth.middleware'
import accountRoutes from './routes/account.route'
import supplierRoutes from './routes/supplier.route'
import supplierGroupRoutes from './routes/supplier-group.route'
import authRoutes from './routes/auth.route'
import categoryGroupRoutes from './routes/category-group.route'
import categoryRoutes from './routes/category.route'
import homeRoutes from './routes/home.route'
import payableGroupRoutes from './routes/payable-group.route'
import payableRoutes from './routes/payable.route'
import paymentRoutes from './routes/payable-payment.route'
import receivableGroupRoutes from './routes/receivable-group.route'
import receivableRoutes from './routes/receivable.route'
import receivableCollectionRoutes from './routes/receivable-collection.route'
import transactionRoutes from './routes/transaction.route'
import fileReferenceRoutes from './routes/file-reference.route'
import notificationRoutes from './routes/notification.route'
import devicePreferencesRoutes from './routes/device-preferences.route'
import settingsRoutes from './routes/settings.route'
import adminRoutes from './routes/admin.route'
import apiV1AccountsRoutes from './api/v1/accounts.route'
import apiV1AuthRoutes from './api/v1/auth.route'
import apiV1CategoriesRoutes from './api/v1/categories.route'
import apiV1TransactionsRoutes from './api/v1/transactions.route'
import apiV1PayablesRoutes from './api/v1/payables.route'

export const app = express()
const isProd = process.env.NODE_ENV === 'production'

/* =======================
   Middlewares base
======================= */
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      scriptSrcAttr: ["'unsafe-inline'"], // Permite event handlers inline (onclick, etc)
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      childSrc: ["'none'"],
    },
  },
}))

/* =======================
   Sesiones (MySQL Store)
======================= */
app.set('trust proxy', 1)
app.use(session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || 'nandoappsecret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60,
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax'
  }
}))

/* =======================
   Views y estáticos
======================= */
app.set('view engine', 'ejs')
const viewsPath = isProd ? path.join(process.cwd(), 'dist/views') : path.join(process.cwd(), 'src/views')
const publicPath = isProd ? path.join(process.cwd(), 'dist/public') : path.join(process.cwd(), 'src/public')
app.set('views', viewsPath)
app.use(express.static(publicPath))

/* =======================
   Variables globales EJS
======================= */
app.use((req: Request, res: Response, next: NextFunction) => {
  res.locals.errors = {}
  next()
})

/* =======================
   Protección CSRF
======================= */
app.use(csrfTokenMiddleware)

/* =======================
   Routes
======================= */
app.use('/', authRoutes)
const apiV1Router = express.Router()
apiV1Router.use('/auth', apiV1AuthRoutes)
apiV1Router.use(sessionAuthMiddleware)
apiV1Router.use(apiLimiter)
apiV1Router.use('/accounts', apiV1AccountsRoutes)
apiV1Router.use('/categories', apiV1CategoriesRoutes)
apiV1Router.use('/transactions', apiV1TransactionsRoutes)
apiV1Router.use('/payables', apiV1PayablesRoutes)
app.use('/api/v1', apiV1Router)
app.use('/', homeRoutes)

const protectedRouter = express.Router()
protectedRouter.use(sessionAuthMiddleware)
protectedRouter.use(injectNetBalance)
protectedRouter.use(apiLimiter)
protectedRouter.use(csrfProtection) // Aplicar CSRF a rutas protegidas
protectedRouter.use(autocompleteCreateFlowMiddleware)
protectedRouter.use('/device-preferences', devicePreferencesRoutes)
protectedRouter.use('/settings', settingsRoutes)
protectedRouter.use('/admin', adminRoutes)
protectedRouter.use('/accounts', accountRoutes)
protectedRouter.use('/suppliers', supplierRoutes)
protectedRouter.use('/supplier-groups', supplierGroupRoutes)
protectedRouter.use('/categories', categoryRoutes)
protectedRouter.use('/category-groups', categoryGroupRoutes)
protectedRouter.use('/transactions', transactionRoutes)
protectedRouter.use('/payables', injectPayableBalance, payableRoutes)
protectedRouter.use('/payable-groups', payableGroupRoutes)
protectedRouter.use('/payments', injectPayableBalance, paymentRoutes)
protectedRouter.use('/receivables', injectReceivableBalance, receivableRoutes)
protectedRouter.use('/receivables-groups', receivableGroupRoutes)
protectedRouter.use('/receivables-collections', injectReceivableBalance, receivableCollectionRoutes)
protectedRouter.use('/files', fileReferenceRoutes)
protectedRouter.use('/notifications', notificationRoutes)
app.use(protectedRouter)
