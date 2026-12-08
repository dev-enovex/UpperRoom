
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  conversation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademyConversation',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 5000
  },
  readAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

schema.index({ conversation: 1, createdAt: 1 });
schema.index({ recipient: 1, readAt: 1 });

export default mongoose.model('AcademyMessage', schema);
