import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160,
  },
  caption: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300,
  },
  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: 2000,
  },
  altText: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300,
  },
  url: {
    type: String,
    required: true,
  },
  pathname: {
    type: String,
    required: true,
    unique: true,
  },
  mediaType: {
    type: String,
    enum: ['image', 'video'],
    required: true,
  },
  mimeType: {
    type: String,
    required: true,
  },
  size: {
    type: Number,
    required: true,
    min: 1,
  },
  sections: {
    type: [{
      type: String,
      enum: ['homepage', 'initiatives', 'leadership', 'gallery'],
    }],
    default: [],
  },
  initiativeCategory: {
    type: String,
    enum: [
      'soar-summit',
      'community-outreach',
      'soar-academy',
      'fellowship-discipleship',
      '',
    ],
    default: '',
  },
  galleryCategory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GalleryCategory',
    default: null,
  },
  isPublished: {
    type: Boolean,
    default: false,
  },
  isFeatured: {
    type: Boolean,
    default: false,
  },
  sortOrder: {
    type: Number,
    default: 0,
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

schema.index({ sections: 1, isPublished: 1, sortOrder: 1 });

export default mongoose.model('Media', schema);
