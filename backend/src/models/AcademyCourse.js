
import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  videoUrl: { type: String, default: '' },
  resourceUrl: { type: String, default: '' },
  order: { type: Number, default: 0 }
});

const questionSchema = new mongoose.Schema({
  prompt: { type: String, required: true },
  options: [{ type: String }],
  correctOption: { type: Number, default: 0 },
  marks: { type: Number, default: 1 }
});

const assessmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },

  type: {
    type: String,
    enum: ['quiz', 'assignment'],
    required: true
  },

  instructions: { type: String, default: '' },

  totalMarks: { type: Number, default: 100 },
  passMark: { type: Number, default: 50 },

  durationMinutes: { type: Number, default: 0 },
  dueDate: { type: Date, default: null },

  questions: [questionSchema],

  published: { type: Boolean, default: false },
  order: { type: Number, default: 0 }
});

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },

  description: { type: String, default: '' },
  level: { type: String, default: 'Beginner' },
  duration: { type: String, default: 'To be announced' },
  published: { type: Boolean, default: true },

  // Tutors assigned to teach and support this course
  tutors: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  lessons: [lessonSchema],

  assessments: [assessmentSchema]

}, { timestamps: true });

export default mongoose.model('AcademyCourse', schema);
