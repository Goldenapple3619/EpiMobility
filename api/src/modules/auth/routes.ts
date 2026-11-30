import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { getAuth } from '../../middlewares/currentUser';
import { loginLimiter } from '../../middlewares/rateLimits';
import { clearSessionCookie, setSessionCookie } from './cookies';
import { loginBodySchema } from './schemas';
import { deleteAllSessions, deleteSession, getCurrentUser, login } from './service';

/** POST /auth/login */
async function handleLogin(req: Request, res: Response) {
  const { email, password, client } = loginBodySchema.parse(req.body);
  const { token, user } = await login(email, password, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  if (client === 'mobile') {
    res.json({ user, token });
    return;
  }
  setSessionCookie(res, token);
  res.json({ user });
}

/** POST /auth/logout */
async function handleLogout(req: Request, res: Response) {
  await deleteSession(getAuth(req).sessionId);
  clearSessionCookie(res);
  res.status(204).end();
}

/** POST /auth/logout-all : révoque toutes les sessions (web et mobile) */
async function handleLogoutAll(req: Request, res: Response) {
  await deleteAllSessions(getAuth(req).userId);
  clearSessionCookie(res);
  res.status(204).end();
}

/** GET /auth/me */
async function handleMe(req: Request, res: Response) {
  res.json(await getCurrentUser(getAuth(req).userId));
}

export const authRouter = Router();
authRouter.post('/login', loginLimiter, handleLogin);
authRouter.post('/logout', authenticate, handleLogout);
authRouter.post('/logout-all', authenticate, handleLogoutAll);
authRouter.get('/me', authenticate, handleMe);
