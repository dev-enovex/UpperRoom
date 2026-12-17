
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    select: false,
  },
  category: {
    type: String,
    required: true,
    enum: [
      'academy',
      'mentorship',
      'events',
      'other',
    ],
  },
  programme: {
    type: String,
    default: '',
    trim: true,
    maxlength: 160,
  },
  testimony: {
    type: String,
    required: true,
    trim: true,
    minlength: 30,
    maxlength: 5000,
  },
  consentToPublish: {
    type: Boolean,
    required: true,
    validate: {
      validator: (value) => value === true,
      message: 'Permission to publish is required.',
    },
  },
  status: {
    type: String,
    enum: ['pending', 'published', 'rejected'],
    default: 'pending',
  },
  isFeatured: {
    type: Boolean,
    default: false,
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  reviewedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

schema.index({ status: 1, createdAt: -1 });
schema.index({ isFeatured: 1, status: 1 });

export default mongoose.model('Testimony', schema);
