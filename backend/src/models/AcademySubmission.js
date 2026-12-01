
import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  selectedOption: {
    type: Number,
    default: null
  }
}, { _id: false });

const schema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  enrollment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademyEnrollment',
    required: true
  },

  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademyCourse',
    required: true
  },

  assessmentId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },

  assessmentTitle: {
    type: String,
    required: true
  },

  assessmentType: {
    type: String,
    enum: ['quiz', 'assignment'],
    required: true
  },

  answers: [answerSchema],

  submissionText: {
    type: String,
    default: ''
  },

  submissionUrl: {
    type: String,
    default: ''
  },

  status: {
    type: String,
    enum: ['submitted', 'graded'],
    default: 'submitted'
  },

  score: {
    type: Number,
    default: null
  },

  totalMarks: {
    type: Number,
    required: true
  },

  passed: {
    type: Boolean,
    default: false
  },

  feedback: {
    type: String,
    default: ''
  },

  gradedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  gradedAt: {
    type: Date,
    default: null
  },

  attemptNumber: {
    type: Number,
    default: 1
  },

  submittedAt: {
    type: Date,
    default: Date.now
  }

}, { timestamps: true });

schema.index({
  student: 1,
  course: 1,
  assessmentId: 1
});

export default mongoose.model('AcademySubmission', schema);
