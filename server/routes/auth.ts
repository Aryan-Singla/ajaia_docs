import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Router } from 'express';
import { z } from 'zod';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  extractSessionToken,
  getUserBySessionToken,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from '../auth.js';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  title: z.string().trim().max(80).optional(),
});

const switchSchema = z.object({
  email: z.string().email(),
});

const AVATAR_COLORS = ['#2563EB', '#7C3AED', '#059669', '#DC2626', '#D97706', '#0891B2'];

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  // Public list of seeded demo accounts so reviewers can switch/sign in effortlessly
  router.get('/demo-accounts', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, name, email, title, avatar_color
         FROM users
         WHERE id IN ('user-aryan', 'user-maya', 'user-jordan')
         ORDER BY created_at ASC`
      )
      .all() as Array<{
      id: string;
      name: string;
      email: string;
      title: string;
      avatar_color: string;
    }>;

    res.json({
      accounts: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        title: r.title,
        avatarColor: r.avatar_color,
      })),
    });
  });

  router.get('/me', (req, res) => {
    const token = extractSessionToken(req);
    const user = getUserBySessionToken(db, token);
    if (!user) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    res.json({ user });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login details.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const row = db
      .prepare(
        `SELECT id, name, email, title, avatar_color, password_hash
         FROM users WHERE lower(email) = ?`
      )
      .get(email) as
      | {
          id: string;
          name: string;
          email: string;
          title: string;
          avatar_color: string;
          password_hash: string;
        }
      | undefined;

    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { token, expiresAt } = createSession(db, row.id);
    setSessionCookie(res, token, expiresAt);
    res.json({
      token,
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        title: row.title,
        avatarColor: row.avatar_color,
      },
    });
  });

  router.post('/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account details.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = db
      .prepare(`SELECT id FROM users WHERE lower(email) = ?`)
      .get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = `user-${crypto.randomUUID()}`;
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const passwordHash = hashPassword(parsed.data.password);
    const title = parsed.data.title?.trim() || 'Team Member';

    db.prepare(
      `INSERT INTO users (id, name, email, title, avatar_color, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, parsed.data.name, email, title, avatarColor, passwordHash, new Date().toISOString());

    const { token, expiresAt } = createSession(db, id);
    setSessionCookie(res, token, expiresAt);
    res.status(201).json({
      token,
      user: {
        id,
        name: parsed.data.name,
        email,
        title,
        avatarColor,
      },
    });
  });

  // One-click demo account switcher strictly restricted to the 3 seeded demo accounts
  router.post('/demo-switch', (req, res) => {
    const parsed = switchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid demo account email required.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const row = db
      .prepare(
        `SELECT id, name, email, title, avatar_color
         FROM users
         WHERE lower(email) = ? AND id IN ('user-aryan', 'user-maya', 'user-jordan')`
      )
      .get(email) as
      | {
          id: string;
          name: string;
          email: string;
          title: string;
          avatar_color: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Demo account not found.' });
      return;
    }

    const oldToken = extractSessionToken(req);
    if (oldToken) deleteSession(db, oldToken);

    const { token, expiresAt } = createSession(db, row.id);
    setSessionCookie(res, token, expiresAt);
    res.json({
      token,
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        title: row.title,
        avatarColor: row.avatar_color,
      },
    });
  });

  router.post('/logout', (req, res) => {
    const token = extractSessionToken(req);
    if (token) deleteSession(db, token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  return router;
}
