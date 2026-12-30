import type { DatabaseSync } from 'node:sqlite';
import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';

export function createUsersRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, name, email, title, avatar_color
         FROM users
         ORDER BY name ASC`
      )
      .all() as Array<{
      id: string;
      name: string;
      email: string;
      title: string;
      avatar_color: string;
    }>;

    res.json({
      users: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        title: r.title,
        avatarColor: r.avatar_color,
      })),
    });
  });

  return router;
}
