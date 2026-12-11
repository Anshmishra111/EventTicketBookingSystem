import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { validateBody } from '../../middleware/validate.middleware';
import { AuthController } from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';

export function createAuthRouter(
  controller: AuthController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.post('/register', validateBody(registerSchema), asyncHandler(controller.register));
  router.post('/login', validateBody(loginSchema), asyncHandler(controller.login));
  router.get('/me', authenticate, controller.me);

  return router;
}
