
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true,
  },

  lastName: {
    type: String,
    required: true,
    trim: true,
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  phone: {
    type: String,
    default: '',
  },

  password: {
    type: String,
    required: true,
    select: false,
  },

  role: {
    type: String,
    enum: ['attendee', 'tutor', 'admin'],
    default: 'attendee',
  },

  // Public profile photograph path.
  profilePhoto: {
    type: String,
    default: '',
  },

  // Tutor applications are separate from actual account roles.
  tutorApplicationStatus: {
    type: String,
    enum: ['not_applicable', 'pending', 'approved', 'rejected'],
    default: 'not_applicable',
  },

  tutorApplicationSubmittedAt: {
    type: Date,
    default: null,
  },

  tutorApplicationReviewedAt: {
    type: Date,
    default: null,
  },

  tutorApplicationReviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },

  // Password-reset tokens are stored as hashes, never as raw tokens.
  passwordResetTokenHash: {
    type: String,
    default: null,
    select: false,
  },

  passwordResetExpiresAt: {
    type: Date,
    default: null,
    select: false,
  },
  // Email verification tokens are stored as hashes, never as raw tokens.
  emailVerificationPending: {
    type: Boolean,
    default: false,
  },

  emailVerificationTokenHash: {
    type: String,
    default: null,
    select: false,
  },

  emailVerificationExpiresAt: {
    type: Date,
    default: null,
    select: false,
  },
  isVerified: {
    type: Boolean,
    default: false,
  },

  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

export default mongoose.model('User', schema);
