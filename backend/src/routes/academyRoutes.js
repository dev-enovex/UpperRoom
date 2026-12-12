
import { Router } from 'express';

import {
  listCourses,
  listCoursesForAdmin,
  createCourse,
  updateCourse,
  archiveCourse,
  assignCourseTutors,
  createEnrollment,
  listEnrollments,
  updateEnrollment,
  myLearning,
  getMyLearningIntelligence,
  completeLesson,
  createAssessment,
  updateAssessment,
  listAllCourseAssessments,
  listMyAssessments,
  submitAssessment,
  listAssessmentSubmissions,
  gradeAssignment,
  gradeTutorAssignment,
  createTutorAssignment,
  updateTutorAssignment,
  listTutorCourses,
  listTutorSubmissions,
} from '../controllers/academyController.js';

import {
  protect,
  adminOnly,
  tutorOnly
} from '../middleware/auth.js';

const r = Router();

// Public course access
r.get('/courses', listCourses);
r.get(
  '/admin/courses',
  protect,
  adminOnly,
  listCoursesForAdmin
);

// Course management
r.post('/courses', protect, adminOnly, createCourse);

// Administrator edits an existing course
r.patch(
  '/courses/:courseId',
  protect,
  adminOnly,
  updateCourse
);

// Administrator archives a course without deleting records
r.patch(
  '/courses/:courseId/archive',
  protect,
  adminOnly,
  archiveCourse
);

r.patch(
  '/courses/:courseId/tutors',
  protect,
  adminOnly,
  assignCourseTutors
);

// Student enrolment
r.post('/enrollments', protect, createEnrollment);

// Administrator enrolment management
r.get('/enrollments', protect, adminOnly, listEnrollments);
r.patch('/enrollments/:id', protect, adminOnly, updateEnrollment);

// Academy tutor workspace
r.get('/tutor/courses', protect, tutorOnly, listTutorCourses);
r.get('/tutor/submissions', protect, tutorOnly, listTutorSubmissions);
r.patch(
  '/tutor/submissions/:submissionId/grade',
  protect,
  tutorOnly,
  gradeTutorAssignment
);

// Tutors create assignments for students enrolled in their courses
r.post(
  '/tutor/courses/:courseId/assignments',
  protect,
  tutorOnly,
  createTutorAssignment
);

// Tutors publish or unpublish their course assignments
r.patch(
  '/tutor/courses/:courseId/assignments/:assessmentId',
  protect,
  tutorOnly,
  updateTutorAssignment
);

// Student classroom
r.get('/my-learning', protect, myLearning);

r.get(
  '/my-learning/intelligence',
  protect,
  getMyLearningIntelligence
);

// Student lesson progress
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
