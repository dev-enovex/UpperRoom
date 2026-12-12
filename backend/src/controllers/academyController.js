
import User from '../models/User.js';
import mongoose from 'mongoose';
import AcademyEnrollment from '../models/AcademyEnrollment.js';
import AcademyCourse from '../models/AcademyCourse.js';
import AcademySubmission from '../models/AcademySubmission.js';




function courseForStudent(course) {
  const data = course.toObject();

  // Never expose assigned tutors to students
  delete data.tutors;

  // Only show published assessments
  data.assessments = (data.assessments || [])
    .filter(assessment => assessment.published)
    .map(assessment => {
      const item = {
        ...assessment,
        questions: (assessment.questions || []).map(question => {
          const { correctOption, ...safeQuestion } = question;
          return safeQuestion;
        })
      };

      return item;
    });

  return data;
}



export async function listCourses(req, res) {
  const courses = await AcademyCourse.find({ published: true })
    .sort({ createdAt: -1 });

  res.json({
    courses: courses.map(courseForStudent)
  });
}

export async function listCoursesForAdmin(req, res) {
  const courses = await AcademyCourse.find()
    .populate('tutors', 'firstName lastName email')
    .sort({ createdAt: -1 });

  res.json({ courses });
}


export async function createCourse(req, res) {
  const { title, description, level, duration, lessons = [] } = req.body;

  if (!title?.trim()) {
    return res.status(400).json({ message: 'Course title is required.' });
  }

  if (!Array.isArray(lessons)) {
    return res.status(400).json({ message: 'Lessons must be a list.' });
  }

  try {
    const course = await AcademyCourse.create({
      title,
      description,
      level,
      duration,
      lessons: lessons.map((lesson, index) => ({
        title: lesson.title,
        description: lesson.description || '',
        videoUrl: lesson.videoUrl || '',
        resourceUrl: lesson.resourceUrl || '',
        order: index + 1
      }))
    });

    res.status(201).json({ course });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'A course with this title already exists.'
      });
    }

    throw error;
  }
}

export async function assignCourseTutors(req, res) {
  const { courseId } = req.params;
  const { tutors = [] } = req.body;

  if (!mongoose.Types.ObjectId.isValid(courseId)) {
    return res.status(400).json({
      message: 'Invalid course ID.'
    });
  }

  if (!Array.isArray(tutors)) {
    return res.status(400).json({
      message: 'Tutors must be provided as a list.'
    });
  }

  const tutorIds = [...new Set(tutors.map(id => String(id)))];

  if (!tutorIds.every(id => mongoose.Types.ObjectId.isValid(id))) {
    return res.status(400).json({
      message: 'One or more tutor IDs are invalid.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({
      message: 'Course not found.'
    });
  }

  const validTutors = await User.find({
    _id: { $in: tutorIds },
    role: 'tutor',
    isActive: { $ne: false }
  }).select('_id firstName lastName email');

  if (validTutors.length !== tutorIds.length) {
    return res.status(400).json({
      message: 'Every assigned account must be an active Academy tutor.'
    });
  }

  course.tutors = validTutors.map(tutor => tutor._id);
  await course.save();

  res.json({
    message: 'Course tutors updated successfully.',
    tutors: validTutors
  });
}

export async function createEnrollment(req, res) {
  const { courseTitle, fullName, phone, experience, goals } = req.body;

  if (!courseTitle || !fullName || !phone) {
    return res.status(400).json({
      message: 'Course, full name and phone number are required.'
    });
  }

  const existing = await AcademyEnrollment.findOne({
    user: req.user._id,
    courseTitle,
    status: { $ne: 'closed' }
  });

  if (existing) {
    return res.status(409).json({
      message: 'You already have an enrolment enquiry for this learning track.'
    });
  }

  const enrollment = await AcademyEnrollment.create({
    user: req.user._id,
    courseTitle,
    fullName,
    phone,
    experience,
    goals
  });

  res.status(201).json({ enrollment });
}

export async function listEnrollments(req, res) {
  const enrollments = await AcademyEnrollment.find()
    .populate('user', 'firstName lastName email')
    .sort({ createdAt: -1 });

  res.json({ enrollments });
}

export async function updateEnrollment(req, res) {
  const allowed = ['new', 'contacted', 'enrolled', 'closed'];

  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({
      message: 'Invalid enrolment status.'
    });
  }

  const enrollment = await AcademyEnrollment.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  );

  if (!enrollment) {
    return res.status(404).json({ message: 'Enrolment not found.' });
  }

  res.json({ enrollment });
}

export async function myLearning(req, res) {
  const enrollments = await AcademyEnrollment.find({
    user: req.user._id,
    status: 'enrolled'
  }).sort({ updatedAt: -1 });

  const learning = await Promise.all(
    enrollments.map(async enrollment => {
      const course = await AcademyCourse.findOne({
        title: enrollment.courseTitle,
        published: true
      });

      if (!course) return null;

      const total = course.lessons.length;
      const completed = enrollment.completedLessons.length;

      return {
        enrollmentId: enrollment._id,
        course: courseForStudent(course),
        enrolledAt: enrollment.updatedAt,
        completedLessons: enrollment.completedLessons,
        progress: total
          ? Math.round((completed / total) * 100)
          : 0,
        completed,
        total,
        certificateStatus: enrollment.certificateStatus,
        certificateReviewNote: enrollment.certificateReviewNote,
        certificateIssuedAt: enrollment.certificateIssuedAt
      };
    })
  );

  res.json({ learning: learning.filter(Boolean) });
}


export async function getMyLearningIntelligence(req, res) {
  const enrollments = await AcademyEnrollment.find({
    user: req.user._id,
    status: 'enrolled'
  }).sort({ updatedAt: -1 });

  const enrollmentIds = enrollments.map(item => item._id);

  const submissions = enrollmentIds.length
    ? await AcademySubmission.find({
        student: req.user._id,
        enrollment: { $in: enrollmentIds }
      })
        .populate('course', 'title')
        .sort({ submittedAt: -1 })
    : [];

  const learning = await Promise.all(
    enrollments.map(async enrollment => {
      const course = await AcademyCourse.findOne({
        title: enrollment.courseTitle,
        published: true
      });

      if (!course) return null;

      const total = course.lessons.length;
      const completed = enrollment.completedLessons.length;

      const courseSubmissions = submissions.filter(
        item => String(item.enrollment) === String(enrollment._id)
      );

      const graded = courseSubmissions.filter(
        item =>
          item.status === 'graded' &&
          Number.isFinite(Number(item.score)) &&
          Number(item.totalMarks) > 0
      );

      const average = graded.length
        ? Math.round(
            graded.reduce(
              (sum, item) =>
                sum + (Number(item.score) / Number(item.totalMarks)) * 100,
              0
            ) / graded.length
          )
        : null;

      const passed = graded.filter(item => item.passed).length;

      return {
        enrollmentId: enrollment._id,
        courseTitle: course.title,
        progress: total
          ? Math.round((completed / total) * 100)
          : 0,
        completedLessons: completed,
        totalLessons: total,
        assessmentAttempts: courseSubmissions.length,
        gradedAssessments: graded.length,
        pendingAssignments: courseSubmissions.filter(
          item =>
            item.assessmentType === 'assignment' &&
            item.status === 'submitted'
        ).length,
        assessmentAverage: average,
        passRate: graded.length
          ? Math.round((passed / graded.length) * 100)
          : null
      };
    })
  );

  const courseInsights = learning.filter(Boolean);

  const gradedSubmissions = submissions.filter(
    item =>
      item.status === 'graded' &&
      Number.isFinite(Number(item.score)) &&
      Number(item.totalMarks) > 0
  );

  const totalLessons = courseInsights.reduce(
    (sum, item) => sum + item.totalLessons,
    0
  );

  const completedLessons = courseInsights.reduce(
    (sum, item) => sum + item.completedLessons,
    0
  );

  const averageProgress = courseInsights.length
    ? Math.round(
        courseInsights.reduce(
          (sum, item) => sum + item.progress,
          0
        ) / courseInsights.length
      )
    : 0;

  const averageAssessmentScore = gradedSubmissions.length
    ? Math.round(
        gradedSubmissions.reduce(
          (sum, item) =>
            sum + (Number(item.score) / Number(item.totalMarks)) * 100,
          0
        ) / gradedSubmissions.length
      )
    : null;

  const passedAssessments = gradedSubmissions.filter(
    item => item.passed
  ).length;

  const pendingAssignments = submissions.filter(
    item =>
      item.assessmentType === 'assignment' &&
      item.status === 'submitted'
  ).length;

  const recentAssessments = submissions.slice(0, 10).map(item => ({
    id: item._id,
    courseTitle: item.course?.title || 'Course',
    title: item.assessmentTitle,
    type: item.assessmentType,
    status: item.status,
    score: item.status === 'graded' ? item.score : null,
    totalMarks: item.totalMarks,
    passed: item.status === 'graded' ? item.passed : null,
    feedback: item.feedback,
    attemptNumber: item.attemptNumber,
    submittedAt: item.submittedAt,
    gradedAt: item.gradedAt
  }));

  res.json({
    overview: {
      enrolledCourses: courseInsights.length,
      averageProgress,
      completedLessons,
      totalLessons,
      assessmentAttempts: submissions.length,
      gradedAssessments: gradedSubmissions.length,
      averageAssessmentScore,
      passRate: gradedSubmissions.length
        ? Math.round(
            (passedAssessments / gradedSubmissions.length) * 100
          )
        : null,
      pendingAssignments
    },
    courses: courseInsights,
    recentAssessments
  });
}


export async function completeLesson(req, res) {
  const { courseId, lessonId } = req.params;

  if (
    !mongoose.isValidObjectId(courseId) ||
    !mongoose.isValidObjectId(lessonId)
  ) {
    return res.status(400).json({
      message: 'Invalid course or lesson.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const lesson = course.lessons.id(lessonId);

  if (!lesson) {
    return res.status(404).json({ message: 'Lesson not found.' });
  }

  const enrollment = await AcademyEnrollment.findOne({
    user: req.user._id,
    courseTitle: course.title,
    status: 'enrolled'
  });

  if (!enrollment) {
    return res.status(403).json({
      message: 'You are not enrolled in this course.'
    });
  }

  const alreadyCompleted = enrollment.completedLessons.some(
    id => id.equals(lesson._id)
  );

  if (!alreadyCompleted) {
    enrollment.completedLessons.push(lesson._id);
    await enrollment.save();
  }

  const total = course.lessons.length;
  const completed = enrollment.completedLessons.length;
  const progress = total
    ? Math.round((completed / total) * 100)
    : 0;

  res.json({
    success: true,
    completed,
    total,
    progress,
    certificateStatus: enrollment.certificateStatus,
    message: progress === 100
      ? 'All lessons completed. You must still meet the assessment and review requirements before a certificate can be issued.'
      : 'Lesson progress saved successfully.'
  });
}


// Create an assessment for a course
export async function createAssessment(req, res) {
  const { courseId } = req.params;
  const {
    title,
    description,
    type,
    instructions,
    totalMarks,
    passMark,
    durationMinutes,
    dueDate,
    questions
  } = req.body;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  if (!title?.trim() || !['quiz', 'assignment'].includes(type)) {
    return res.status(400).json({
      message: 'A title and valid assessment type are required.'
    });
  }

  if (type === 'quiz' && (!Array.isArray(questions) || !questions.length)) {
    return res.status(400).json({
      message: 'A quiz must contain at least one question.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const parsedTotal = Number(totalMarks || 100);
  const parsedPass = Number(passMark ?? 50);

  if (
    !Number.isFinite(parsedTotal) ||
    !Number.isFinite(parsedPass) ||
    parsedTotal <= 0 ||
    parsedPass < 0 ||
    parsedPass > parsedTotal
  ) {
    return res.status(400).json({
      message: 'Please provide valid assessment marks and pass mark.'
    });
  }

  if (type === 'quiz') {
    for (const question of questions) {
      if (
        !question.prompt?.trim() ||
        !Array.isArray(question.options) ||
        question.options.length < 2 ||
        !Number.isInteger(Number(question.correctOption)) ||
        Number(question.correctOption) < 0 ||
        Number(question.correctOption) >= question.options.length ||
        !Number.isFinite(Number(question.marks)) ||
        Number(question.marks || 1) <= 0
      ) {
        return res.status(400).json({
          message: 'Each quiz question needs a prompt, at least two options and a valid correct answer.'
        });
      }
    }
  }

  course.assessments.push({
    title: title.trim(),
    description,
    type,
    instructions,
    totalMarks: parsedTotal,
    passMark: parsedPass,
    durationMinutes: Number(durationMinutes || 0),
    dueDate: dueDate || null,
    questions: type === 'quiz'
      ? questions.map(question => ({
          prompt: question.prompt.trim(),
          options: question.options,
          correctOption: Number(question.correctOption),
          marks: Number(question.marks || 1)
        }))
      : [],
    published: false,
    order: course.assessments.length + 1
  });

  await course.save();

  res.status(201).json({
    message: 'Assessment created as a draft.',
    assessment: course.assessments[course.assessments.length - 1]
  });
}

// Publish or unpublish an assessment
export async function updateAssessment(req, res) {
  const { courseId, assessmentId } = req.params;
  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const assessment = course.assessments.id(assessmentId);

  if (!assessment) {
    return res.status(404).json({ message: 'Assessment not found.' });
  }

  if (typeof req.body.published === 'boolean') {
    assessment.published = req.body.published;
    await course.save();
  }

  res.json({
    message: 'Assessment updated.',
    assessment
  });
}

// Student views published assessments without correct answers
export async function listMyAssessments(req, res) {
  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const enrollment = await AcademyEnrollment.findOne({
    user: req.user._id,
    courseTitle: course.title,
    status: 'enrolled'
  });

  if (!enrollment) {
    return res.status(403).json({
      message: 'You are not enrolled in this course.'
    });
  }

  const assessments = course.assessments
    .filter(item => item.published)
    .map(item => ({
      _id: item._id,
      title: item.title,
      description: item.description,
      type: item.type,
      instructions: item.instructions,
      totalMarks: item.totalMarks,
      passMark: item.passMark,
      durationMinutes: item.durationMinutes,
      dueDate: item.dueDate,
      questions: item.type === 'quiz'
        ? item.questions.map(question => ({
            _id: question._id,
            prompt: question.prompt,
            options: question.options,
            marks: question.marks
          }))
        : []
    }));

  res.json({ assessments });
}

// Student submits a quiz or assignment
export async function submitAssessment(req, res) {
  const { courseId, assessmentId } = req.params;

  if (
    !mongoose.isValidObjectId(courseId) ||
    !mongoose.isValidObjectId(assessmentId)
  ) {
    return res.status(400).json({
      message: 'Invalid course or assessment.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const assessment = course.assessments.id(assessmentId);

  if (!assessment || !assessment.published) {
    return res.status(404).json({
      message: 'Published assessment not found.'
    });
  }

  const enrollment = await AcademyEnrollment.findOne({
    user: req.user._id,
    courseTitle: course.title,
    status: 'enrolled'
  });

  if (!enrollment) {
    return res.status(403).json({
      message: 'You are not enrolled in this course.'
    });
  }

  if (assessment.dueDate && new Date() > assessment.dueDate) {
    return res.status(400).json({
      message: 'The submission deadline has passed.'
    });
  }

  const previousAttempts = await AcademySubmission.countDocuments({
    student: req.user._id,
    course: course._id,
    assessmentId: assessment._id
  });

  const submission = {
    student: req.user._id,
    enrollment: enrollment._id,
    course: course._id,
    assessmentId: assessment._id,
    assessmentTitle: assessment.title,
    assessmentType: assessment.type,
    totalMarks: assessment.totalMarks,
    attemptNumber: previousAttempts + 1
  };

  if (assessment.type === 'quiz') {
    const answers = req.body.answers;

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        message: 'Quiz answers must be provided.'
      });
    }

    const expectedQuestions = assessment.questions;
    const submittedIds = new Set(answers.map(answer => String(answer.questionId)));

    if (
      answers.length !== expectedQuestions.length ||
      submittedIds.size !== expectedQuestions.length ||
      expectedQuestions.some(question => !submittedIds.has(String(question._id)))
    ) {
      return res.status(400).json({
        message: 'Please answer every quiz question exactly once.'
      });
    }

    let earnedMarks = 0;

    for (const question of expectedQuestions) {
      const answer = answers.find(
        item => String(item.questionId) === String(question._id)
      );

      if (
        Number.isInteger(answer.selectedOption) &&
        answer.selectedOption >= 0 &&
        answer.selectedOption < question.options.length &&
        answer.selectedOption === question.correctOption
      ) {
        earnedMarks += question.marks;
      }
    }

    const availableMarks = expectedQuestions.reduce(
      (sum, question) => sum + question.marks,
      0
    );

    const percentage = availableMarks
      ? (earnedMarks / availableMarks) * 100
      : 0;

    const score = Math.round(
      (percentage / 100) * assessment.totalMarks
    );

    const passed = score >= assessment.passMark;

    const saved = await AcademySubmission.create({
      ...submission,
      answers: answers.map(answer => ({
        questionId: answer.questionId,
        selectedOption: answer.selectedOption
      })),
      score,
      passed,
      status: 'graded',
      gradedAt: new Date()
    });

    return res.status(201).json({
      message: 'Quiz submitted and marked successfully.',
      result: {
        submissionId: saved._id,
        score,
        totalMarks: assessment.totalMarks,
        passed,
        attemptNumber: saved.attemptNumber
      }
    });
  }

  const submissionText = req.body.submissionText || '';
  const submissionUrl = req.body.submissionUrl || '';

  if (!submissionText.trim() && !submissionUrl.trim()) {
    return res.status(400).json({
      message: 'Please provide your assignment response or submission link.'
    });
  }

  const saved = await AcademySubmission.create({
    ...submission,
    submissionText,
    submissionUrl
  });

  res.status(201).json({
    message: 'Assignment submitted successfully. Awaiting tutor review.',
    submission: {
      _id: saved._id,
      status: saved.status,
      attemptNumber: saved.attemptNumber
    }
  });
}

// Tutor dashboard: assigned courses and their enrolled students
export async function listTutorCourses(req, res) {
  const courses = await AcademyCourse.find({
    tutors: req.user._id
  }).sort({ updatedAt: -1 });

  if (!courses.length) {
    return res.json({ courses: [] });
  }

  const courseTitles = courses.map(course => course.title);

  const enrollments = await AcademyEnrollment.find({
    courseTitle: { $in: courseTitles },
    status: 'enrolled'
  })
    .populate('user', 'firstName lastName email')
    .sort({ updatedAt: -1 });

  const tutorCourses = courses.map(course => {
    const courseEnrollments = enrollments.filter(
      enrollment => enrollment.courseTitle === course.title
    );

    const totalLessons = course.lessons.length;
    const students = courseEnrollments.map(enrollment => {
      const completed = enrollment.completedLessons.length;

      return {
        enrollmentId: enrollment._id,
        studentId: enrollment.user?._id || enrollment.user,
        fullName: enrollment.fullName,
        firstName: enrollment.user?.firstName || '',
        lastName: enrollment.user?.lastName || '',
        email: enrollment.user?.email || '',
        progress: totalLessons
          ? Math.round((completed / totalLessons) * 100)
          : 0,
        completed,
        total: totalLessons,
        enrolledAt: enrollment.updatedAt
      };
    });

    return {
      _id: course._id,
      title: course.title,
      description: course.description,
      level: course.level,
      duration: course.duration,
      totalLessons,
            lessons: course.lessons.map(lesson => ({
        _id: lesson._id,
        title: lesson.title,
        description: lesson.description,
        videoUrl: lesson.videoUrl,
        resourceUrl: lesson.resourceUrl,
        order: lesson.order
      })),
      assessments: course.assessments
        .filter(assessment => assessment.type === 'assignment')
        .map(assessment => ({
          _id: assessment._id,
          title: assessment.title,
          description: assessment.description,
          instructions: assessment.instructions,
          totalMarks: assessment.totalMarks,
          passMark: assessment.passMark,
          dueDate: assessment.dueDate,
          published: assessment.published,
          order: assessment.order
        })),
      studentCount: students.length,
      students
    };
  });

  res.json({ courses: tutorCourses });
}


// Tutor dashboard: submissions from assigned courses only
export async function listTutorSubmissions(req, res) {
  const assignedCourses = await AcademyCourse.find({
    tutors: req.user._id
  }).select('_id');

  const courseIds = assignedCourses.map(course => course._id);

  if (!courseIds.length) {
    return res.json({ submissions: [] });
  }

  const submissions = await AcademySubmission.find({
    course: { $in: courseIds }
  })
    .populate('student', 'firstName lastName email')
    .populate('course', 'title')
    .populate('gradedBy', 'firstName lastName')
    .sort({ submittedAt: -1 });

  res.json({ submissions });
}

// Administrator views all student submissions
export async function listAssessmentSubmissions(req, res) {
  const submissions = await AcademySubmission.find()
    .populate('student', 'firstName lastName email')
    .populate('course', 'title')
    .populate('gradedBy', 'firstName lastName')
    .sort({ submittedAt: -1 });

  res.json({ submissions });
}

// Administrator grades an assignment
export async function gradeAssignment(req, res) {
  const { score, feedback } = req.body;

  if (!Number.isFinite(Number(score)) || Number(score) < 0) {
    return res.status(400).json({
      message: 'Please provide a valid score.'
    });
  }

  const submission = await AcademySubmission.findById(req.params.submissionId);

  if (!submission) {
    return res.status(404).json({
      message: 'Submission not found.'
    });
  }

  if (submission.assessmentType !== 'assignment') {
    return res.status(400).json({
      message: 'Only assignments can be manually graded.'
    });
  }

  if (Number(score) > submission.totalMarks) {
    return res.status(400).json({
      message: 'The score cannot exceed the total marks.'
    });
  }

  const course = await AcademyCourse.findById(submission.course);
  const assessment = course?.assessments.id(submission.assessmentId);

  if (!assessment) {
    return res.status(404).json({
      message: 'The original assessment could not be found.'
    });
  }

  submission.score = Number(score);
  submission.passed = Number(score) >= assessment.passMark;
  submission.feedback = feedback || '';
  submission.status = 'graded';
  submission.gradedBy = req.user._id;
  submission.gradedAt = new Date();

  await submission.save();

  res.json({
    message: 'Assignment graded successfully.',
    submission
  });
}

// Tutors create assignments only for courses assigned to them
export async function createTutorAssignment(req, res) {
  const { courseId } = req.params;
  const {
    title,
    description,
    instructions,
    totalMarks,
    passMark,
    dueDate
  } = req.body;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  if (!title?.trim()) {
    return res.status(400).json({
      message: 'An assignment title is required.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const isAssignedTutor = course.tutors.some(
    tutorId => String(tutorId) === String(req.user._id)
  );

  if (!isAssignedTutor) {
    return res.status(403).json({
      message: 'You are not assigned to teach this course.'
    });
  }

  const parsedTotal = Number(totalMarks || 100);
  const parsedPass = Number(passMark ?? 50);

  if (
    !Number.isFinite(parsedTotal) ||
    !Number.isFinite(parsedPass) ||
    parsedTotal <= 0 ||
    parsedPass < 0 ||
    parsedPass > parsedTotal
  ) {
    return res.status(400).json({
      message: 'Please provide valid assignment marks and pass mark.'
    });
  }

  const enrolledCount = await AcademyEnrollment.countDocuments({
    courseTitle: course.title,
    status: 'enrolled'
  });

  course.assessments.push({
    title: title.trim(),
    description: description || '',
    type: 'assignment',
    instructions: instructions || '',
    totalMarks: parsedTotal,
    passMark: parsedPass,
    durationMinutes: 0,
    dueDate: dueDate || null,
    questions: [],
    published: false,
    order: course.assessments.length + 1
  });

  await course.save();

  res.status(201).json({
    message: `Assignment created as a draft for ${enrolledCount} enrolled student(s).`,
    assessment: course.assessments[course.assessments.length - 1],
    enrolledCount
  });
}

// Tutors publish or unpublish assignments in their assigned courses
export async function updateTutorAssignment(req, res) {
  const { courseId, assessmentId } = req.params;

  if (
    !mongoose.isValidObjectId(courseId) ||
    !mongoose.isValidObjectId(assessmentId)
  ) {
    return res.status(400).json({
      message: 'Invalid course or assignment ID.'
    });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const isAssignedTutor = course.tutors.some(
    tutorId => String(tutorId) === String(req.user._id)
  );

  if (!isAssignedTutor) {
    return res.status(403).json({
      message: 'You are not assigned to teach this course.'
    });
  }

  const assessment = course.assessments.id(assessmentId);

  if (!assessment || assessment.type !== 'assignment') {
    return res.status(404).json({
      message: 'Assignment not found.'
    });
  }

  if (typeof req.body.published !== 'boolean') {
    return res.status(400).json({
      message: 'A valid publish status is required.'
    });
  }

  assessment.published = req.body.published;
  await course.save();

  res.json({
    message: assessment.published
      ? 'Assignment published successfully.'
      : 'Assignment unpublished successfully.',
    assessment
  });
}

export async function gradeTutorAssignment(req, res) {
  const { score, feedback } = req.body;

  if (
    score === undefined ||
    score === null ||
    score === '' ||
    !Number.isFinite(Number(score)) ||
    Number(score) < 0
  ) {
    return res.status(400).json({
      message: 'Please provide a valid score.'
    });
  }

  const submission = await AcademySubmission.findById(
    req.params.submissionId
  );

  if (!submission) {
    return res.status(404).json({
      message: 'Submission not found.'
    });
  }

  if (submission.assessmentType !== 'assignment') {
    return res.status(400).json({
      message: 'Only assignments can be manually graded.'
    });
  }

  const course = await AcademyCourse.findById(submission.course);

  if (!course) {
    return res.status(404).json({
      message: 'Course not found.'
    });
  }

  const isAssignedTutor = course.tutors.some(
    tutorId => String(tutorId) === String(req.user._id)
  );

  if (!isAssignedTutor) {
    return res.status(403).json({
      message: 'You are not assigned to teach this course.'
    });
  }

  if (Number(score) > submission.totalMarks) {
    return res.status(400).json({
      message: 'The score cannot exceed the total marks.'
    });
  }

  const assessment = course.assessments.id(
    submission.assessmentId
  );

  if (!assessment) {
    return res.status(404).json({
      message: 'The original assessment could not be found.'
    });
  }

  submission.score = Number(score);
  submission.passed = Number(score) >= assessment.passMark;
  submission.feedback = typeof feedback === 'string'
    ? feedback
    : '';
  submission.status = 'graded';
  submission.gradedBy = req.user._id;
  submission.gradedAt = new Date();

  await submission.save();

  res.json({
    message: 'Assignment graded successfully.',
    submission
  });
}



// Administrator retrieves all assessments, including unpublished drafts
export async function listAllCourseAssessments(req, res) {
  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  res.json({
    assessments: course.assessments
  });
}


// Administrator edits course details and lessons
export async function updateCourse(req, res) {
  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  const { title, description, level, duration, lessons, published } = req.body;

  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        message: 'Course title is required.'
      });
    }

    if (title.trim() !== course.title) {
      const existingEnrollments = await AcademyEnrollment.exists({
        courseTitle: course.title
      });

      if (existingEnrollments) {
        return res.status(409).json({
          message: 'This course has enrolment records. Its title cannot be changed.'
        });
      }

      course.title = title.trim();
    }
  }

  if (description !== undefined) course.description = description;
  if (level !== undefined) course.level = level;
  if (duration !== undefined) course.duration = duration;

  if (typeof published === 'boolean') {
    course.published = published;
  }

  if (lessons !== undefined) {
    if (!Array.isArray(lessons)) {
      return res.status(400).json({
        message: 'Lessons must be provided as a list.'
      });
    }

    if (lessons.some(lesson => !lesson.title?.trim())) {
      return res.status(400).json({
        message: 'Every lesson must have a title.'
      });
    }

    const existingLessonIds = new Set(
      course.lessons.map(lesson => String(lesson._id))
    );

    for (const lesson of lessons) {
      if (lesson._id && !existingLessonIds.has(String(lesson._id))) {
        return res.status(400).json({
          message: 'An invalid lesson ID was provided.'
        });
      }
    }

    const retainedIds = new Set(
      lessons.filter(lesson => lesson._id).map(lesson => String(lesson._id))
    );

    const removedIds = course.lessons
      .filter(lesson => !retainedIds.has(String(lesson._id)))
      .map(lesson => lesson._id);

    if (removedIds.length) {
      const completedLessonRecord = await AcademyEnrollment.exists({
        courseTitle: course.title,
        completedLessons: { $in: removedIds }
      });

      if (completedLessonRecord) {
        return res.status(409).json({
          message: 'Some lessons you are removing have student progress. Keep those lessons to protect learner records.'
        });
      }
    }

    course.lessons = lessons.map((lesson, index) => ({
      ...(lesson._id ? { _id: lesson._id } : {}),
      title: lesson.title.trim(),
      description: lesson.description || '',
      videoUrl: lesson.videoUrl || '',
      resourceUrl: lesson.resourceUrl || '',
      order: index + 1
    }));
  }

  try {
    await course.save();

    res.json({
      message: 'Course updated successfully.',
      course
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'A course with this title already exists.'
      });
    }

    throw error;
  }
}


// Administrator archives a course without deleting learner records
export async function archiveCourse(req, res) {
  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    return res.status(400).json({ message: 'Invalid course ID.' });
  }

  const course = await AcademyCourse.findById(courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  course.published = false;
  await course.save();

  res.json({
    message: 'Course archived. Student and assessment records have been preserved.',
    course
  });
}
