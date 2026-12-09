import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { requireAuth, sanitizeUser, signToken } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

// Normal customer registration
router.post('/register', requireDatabase, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(data.password);
    const user = await User.create({
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash,
      role: 'customer',
      lastLoginAt: new Date(),
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

// Normal User Login (/login page)
router.post('/login', requireDatabase, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const valid = await user.comparePassword(data.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

// Dedicated Admin & Staff Login (/admin/login page)
router.post('/admin/login', requireDatabase, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This administrator account is currently inactive.' });
    }
    if (!['admin', 'staff'].includes(user.role)) {
      return res.status(403).json({
        error: 'This portal is restricted to Admin & Staff accounts. Please use the Standard User Login.',
      });
    }

    const valid = await user.comparePassword(data.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireDatabase, requireAuth, async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  res.json({
    user: sanitizeUser(req.user),
    notifications,
  });
});

router.patch('/me', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const updateSchema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().max(30).optional(),
    });
    const data = updateSchema.parse(req.body);
    if (data.name !== undefined) req.user.name = data.name;
    if (data.phone !== undefined) req.user.phone = data.phone;
    await req.user.save();
    res.json({ user: sanitizeUser(req.user) });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read-all', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
