import path from 'node:path';
import bcrypt from 'bcryptjs';
import { unlink } from 'node:fs/promises';
import User from '../models/User.js';
import { signToken, publicUser } from '../utils/tokens.js';
import crypto from 'node:crypto';
import { sendEmail } from '../services/emailService.js';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[character];
  });
}

async function removeUploadedPhoto(file) {
  if (file?.path) {
    await unlink(file.path).catch(() => {});
  }
}


export async function register(req, res) {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      phone = '',
      accountType,
    } = req.body;

    if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !password) {
      await removeUploadedPhoto(req.file);

      return res.status(400).json({
        message: 'First name, last name, email and password are required.',
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      await removeUploadedPhoto(req.file);

      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

    if (!['attendee', 'tutor'].includes(accountType)) {
      await removeUploadedPhoto(req.file);

      return res.status(400).json({
        message: 'Please select Attendee or Tutor.',
      });
    }

    const normalized = email.trim().toLowerCase();

    if (await User.exists({ email: normalized })) {
      await removeUploadedPhoto(req.file);

      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    const isTutorApplicant = accountType === 'tutor';

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationTokenHash = crypto
      .createHash('sha256')
      .update(verificationToken)
      .digest('hex');

    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalized,
      phone: String(phone || '').trim(),
      password: await bcrypt.hash(password, 12),

      // Public registration can never grant tutor or admin access.
      role: 'attendee',

      profilePhoto: req.file
        ? `/uploads/profile-photos/${req.file.filename}`
        : '',

      tutorApplicationStatus: isTutorApplicant
        ? 'pending'
        : 'not_applicable',

      tutorApplicationSubmittedAt: isTutorApplicant
        ? new Date()
        : null,

      isVerified: false,
      emailVerificationPending: true,
      emailVerificationTokenHash: verificationTokenHash,
      emailVerificationExpiresAt: new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ),
    });

    const clientUrl = (
      process.env.CLIENT_URL || 'http://localhost:5173'
    ).replace(/\/+$/, '');

    const verificationUrl =
      `${clientUrl}/verify-email/${verificationToken}`;

    const safeFirstName = escapeHtml(user.firstName);

    let verificationEmailSent = false;
    try {
      await sendEmail({
        to: user.email,
        subject: 'Verify your UpperRoom SOAR account',
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #172033;">
            <h2>Welcome to UpperRoom SOAR</h2>
            <p>Hello ${safeFirstName},</p>
            <p>Thank you for creating an account with UpperRoom SOAR.</p>
            <p>Please verify your email address by clicking the button below:</p>
            <p>
              <a
                href="${verificationUrl}"
                style="display: inline-block; padding: 12px 22px; background: #c6a34a; color: #172033; text-decoration: none; border-radius: 6px; font-weight: bold;"
              >
                Verify Email Address
              </a>
            </p>
            <p>This verification link expires in 24 hours.</p>
            <p>If you did not create this account, you can ignore this email.</p>
            <p>UpperRoom SOAR Team</p>
          </div>
        `,
      });

      verificationEmailSent = true;
    } catch (emailError) {
      console.error(
        'Verification email error:',
        emailError.message
      );
    }

    return res.status(201).json({
      verificationEmailSent,
      message: verificationEmailSent
        ? isTutorApplicant
          ? 'Your account has been created. Please check your email and verify your address before signing in. Your tutor application will then await administrator approval.'
          : 'Your account has been created. Please check your email and verify your address before signing in.'
        : 'Your account has been created, but we could not send the verification email. Please request a new verification link.',
    });
  } catch (error) {
    await removeUploadedPhoto(req.file);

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

    if (
      user.emailVerificationPending === true &&
      user.isVerified !== true
    ) {
      return res.status(403).json({
        message: 'Please verify your email address before signing in. Check your inbox or request a new verification link.',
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

export async function updateProfilePhoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: 'Please select a profile photograph.',
      });
    }

    const previousPhoto = req.user.profilePhoto;

    req.user.profilePhoto =
      `/uploads/profile-photos/${req.file.filename}`;

    await req.user.save();

    // Remove the previous uploaded photograph after saving the new one.
    if (
      previousPhoto &&
      previousPhoto.startsWith('/uploads/profile-photos/')
    ) {
      const oldFilename = path.basename(previousPhoto);

      if (oldFilename !== req.file.filename) {
        const oldPhotoPath = path.join(
          path.dirname(req.file.path),
          oldFilename
        );

        await unlink(oldPhotoPath).catch(() => {});
      }
    }

    return res.json({
      message: 'Profile photograph updated successfully.',
      user: publicUser(req.user),
    });
  } catch (error) {
    await removeUploadedPhoto(req.file);

    console.error('Profile photo update error:', error.message);

    return res.status(500).json({
      message: 'Unable to update profile photograph.',
    });
  }
}

export async function forgotPassword(req, res) {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    // Always return the same response to avoid revealing registered emails.
    const responseMessage =
      'If an account exists with that email, a password recovery link will be sent.';

    if (!email) {
      return res.json({ message: responseMessage });
    }

    const user = await User.findOne({ email });

    if (!user || user.isActive === false) {
      return res.json({ message: responseMessage });
    }

    // Generate a secure, unpredictable, one-time token.
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Store only the SHA-256 hash in MongoDB.
    user.passwordResetTokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Reset links expire after 15 minutes.
    user.passwordResetExpiresAt =
      new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    const clientUrl = (
      process.env.CLIENT_URL || 'http://localhost:5173'
    ).replace(/\/+$/, '');

    const resetLink =
      `${clientUrl}/reset-password/${resetToken}`;

    try {
      await sendEmail({
        to: user.email,
        subject: 'UpperRoom SOAR — Password Recovery',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px;color:#172033;">
            <h2 style="color:#b89448;">UpperRoom SOAR Summit</h2>

            <h3>Password Recovery Request</h3>

            <p>We received a request to reset the password for your account.</p>

            <p>Click the button below to create a new password:</p>

            <p style="margin:30px 0;">
              <a href="${resetLink}"
                style="background:#b89448;color:#ffffff;padding:14px 24px;text-decoration:none;border-radius:6px;font-weight:bold;">
                Reset My Password
              </a>
            </p>

            <p>This link expires in <strong>15 minutes</strong> and can only be used once.</p>

            <p>If you did not request this change, you can safely ignore this email.</p>

            <p>UpperRoom SOAR Summit Team</p>
          </div>
        `,
      });
    } catch (emailError) {
      // Invalidate the token if the email could not be delivered.
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      await user.save();

      throw emailError;
    }

    return res.json({ message: responseMessage });
  } catch (error) {
    console.error('Forgot password error:', error.message);

    return res.status(500).json({
      message: 'Unable to process your password recovery request right now.',
    });
  }
}

export async function resetPassword(req, res) {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (!token || typeof password !== 'string') {
      return res.status(400).json({
        message: 'Invalid password recovery request.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Your new password must contain at least 8 characters.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: 'Your passwords do not match.',
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: { $ne: false },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt +password');

    if (!user) {
      return res.status(400).json({
        message: 'This password recovery link is invalid or has expired. Please request a new one.',
      });
    }

    user.password = await bcrypt.hash(password, 12);

    // Make the recovery link one-time use.
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;

    await user.save();

    return res.json({
      message: 'Your password has been changed successfully. You can now sign in.',
    });
  } catch (error) {
    console.error('Reset password error:', error.message);

    return res.status(500).json({
      message: 'Unable to reset your password right now.',
    });
  }
}


export async function verifyEmail(req, res) {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({
        message: 'Invalid email verification link.',
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
      emailVerificationPending: true,
      isActive: { $ne: false },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

    if (!user) {
      return res.status(400).json({
        message: 'This verification link is invalid or has expired. Please request a new verification link.',
      });
    }

    user.isVerified = true;
    user.emailVerificationPending = false;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;

    await user.save();

    return res.json({
      message: 'Your email has been verified successfully. You can now sign in.',
    });
  } catch (error) {
    console.error('Email verification error:', error.message);

    return res.status(500).json({
      message: 'Unable to verify your email address right now.',
    });
  }
}

export async function resendVerification(req, res) {
  const responseMessage =
    'If an unverified account exists with that email address, a new verification link will be sent.';

  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: 'Please provide your email address.',
      });
    }

    const user = await User.findOne({
      email,
      emailVerificationPending: true,
      isVerified: { $ne: true },
      isActive: { $ne: false },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

    if (!user) {
      return res.json({ message: responseMessage });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');

    user.emailVerificationTokenHash = crypto
      .createHash('sha256')
      .update(verificationToken)
      .digest('hex');

    user.emailVerificationExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    await user.save();

    const clientUrl = (
      process.env.CLIENT_URL || 'http://localhost:5173'
    ).replace(/\/+$/, '');

    const verificationUrl =
      `${clientUrl}/verify-email/${verificationToken}`;

    try {
      await sendEmail({
        to: user.email,
        subject: 'Your new UpperRoom SOAR verification link',
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #172033;">
            <h2>Verify your UpperRoom SOAR account</h2>
            <p>Please click the button below to verify your email address:</p>
            <p>
              <a
                href="${verificationUrl}"
                style="display: inline-block; padding: 12px 22px; background: #c6a34a; color: #172033; text-decoration: none; border-radius: 6px; font-weight: bold;"
              >
                Verify Email Address
              </a>
            </p>
            <p>This link expires in 24 hours and can only be used once.</p>
            <p>UpperRoom SOAR Team</p>
          </div>
        `,
      });
    } catch (emailError) {
      user.emailVerificationTokenHash = null;
      user.emailVerificationExpiresAt = null;
      await user.save();

      console.error(
        'Resend verification email error:',
        emailError.message
      );
    }

    return res.json({ message: responseMessage });
  } catch (error) {
    console.error('Resend verification error:', error.message);

    return res.status(500).json({
      message: 'Unable to process your verification request right now.',
    });
  }
}
