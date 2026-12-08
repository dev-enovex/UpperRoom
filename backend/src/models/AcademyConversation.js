
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tutor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademyCourse',
    required: true
  },
  lastMessage: {
    type: String,
    default: '',
    maxlength: 300
  },
  lastMessageAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// One conversation per student, tutor and course.
schema.index(
  { student: 1, tutor: 1, course: 1 },
  { unique: true }
);

// Efficient conversation lists for students and tutors.
schema.index({ student: 1, lastMessageAt: -1 });
schema.index({ tutor: 1, lastMessageAt: -1 });

export default mongoose.model('AcademyConversation', schema);
