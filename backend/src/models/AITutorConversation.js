import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true,
    maxlength: 6000
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const schema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademyCourse',
    required: true
  },
  messages: {
    type: [messageSchema],
    default: []
  },
  lastMessageAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

schema.index({ user: 1, course: 1 }, { unique: true });

export default mongoose.model('AITutorConversation', schema);
