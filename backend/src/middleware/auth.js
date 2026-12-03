
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        message: 'Please sign in to continue.',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id);

    if (!req.user || req.user.isActive === false) {
      return res.status(401).json({
        message: 'Your account is unavailable. Please contact the administrator.',
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      message: 'Session expired. Please sign in again.',
    });
  }
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      message: 'Administrator access required.',
    });
  }

  next();
}

export function tutorOnly(req, res, next) {
  if (req.user?.role !== 'tutor') {
    return res.status(403).json({
      message: 'Academy tutor access required.',
    });
  }

  next();
}