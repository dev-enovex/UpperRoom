import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160,
  },
  position: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160,
  },
  biography: {
    type: String,
    required: true,
    trim: true,
    maxlength: 12000,
  },
  portraitUrl: {
    type: String,
    default: '',
    trim: true,
  },
  portraitAlt: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300,
  },
  isPublished: {
    type: Boolean,
    default: false,
  },
  sortOrder: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

schema.index({ isPublished: 1, sortOrder: 1 });

export default mongoose.model('LeadershipProfile', schema);
