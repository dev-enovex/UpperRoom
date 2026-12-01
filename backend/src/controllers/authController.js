
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, publicUser } from '../utils/tokens.js';

export async function register(req, res) {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      phone = '',
    } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({
        message: 'First name, last name, email and password are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

    const normalized = email.toLowerCase().trim();

    if (await User.exists({ email: normalized })) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    const user = await User.create({
      firstName,
      lastName,
      email: normalized,
      phone,
      password: await bcrypt.hash(password, 12),
    });

    return res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    return res.status(500).json({
      message: 'Unable to create account.',
    });
  }
}

export async function login(req, res) {
  try {
    const normalizedEmail = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const submittedPassword =
      typeof req.body.password === 'string'
        ? req.body.password
        : '';

    const user = await User.findOne({
      email: normalizedEmail,
    }).select('+password');

    if (!user || user.isActive === false) {
      return res.status(401).json({
        message: 'Invalid email or password, or account unavailable.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      submittedPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    return res.json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({
      message: 'Unable to sign in.',
    });
  }
}

export async function me(req, res) {
  return res.json({
    user: publicUser(req.user),
  });
}
