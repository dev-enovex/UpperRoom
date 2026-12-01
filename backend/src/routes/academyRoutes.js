
import { Router } from 'express';

import {
  listCourses,
  createCourse,
  createEnrollment,
  listEnrollments,
  updateEnrollment,
  myLearning,
  completeLesson,
  createAssessment,
  updateAssessment,
  listAllCourseAssessments,
  listMyAssessments,
  submitAssessment,
  listAssessmentSubmissions,
  gradeAssignment
} from '../controllers/academyController.js';

import {
  protect,
  adminOnly
} from '../middleware/auth.js';

const r = Router();

// Public course access
r.get('/courses', listCourses);

// Course management
r.post('/courses', protect, adminOnly, createCourse);

// Student enrolment
r.post('/enrollments', protect, createEnrollment);

// Administrator enrolment management
r.get('/enrollments', protect, adminOnly, listEnrollments);
r.patch('/enrollments/:id', protect, adminOnly, updateEnrollment);

// Student classroom
r.get('/my-learning', protect, myLearning);

r.post(
  '/courses/:courseId/lessons/:lessonId/complete',
  protect,
  completeLesson
);

// Assessment creation
r.post(
  '/courses/:courseId/assessments',
  protect,
  adminOnly,
  createAssessment
);

// Administrator publishes or unpublishes assessments
r.patch(
  '/courses/:courseId/assessments/:assessmentId',
  protect,
  adminOnly,
  updateAssessment
);

// Administrator retrieves all assessments, including drafts
r.get(
  '/courses/:courseId/assessments/all',
  protect,
  adminOnly,
  listAllCourseAssessments
);

// Students view published assessments
r.get(
  '/courses/:courseId/assessments',
  protect,
  listMyAssessments
);

// Students submit assessments
r.post(
  '/courses/:courseId/assessments/:assessmentId/submit',
  protect,
  submitAssessment
);

// Administrator assessment review
r.get(
  '/submissions',
  protect,
  adminOnly,
  listAssessmentSubmissions
);

r.patch(
  '/submissions/:submissionId/grade',
  protect,
  adminOnly,
  gradeAssignment
);

export default r;
