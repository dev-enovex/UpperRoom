
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Users,
  ClipboardCheck,
  RefreshCw,
  GraduationCap,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Send,
  ExternalLink,
  LayoutDashboard,
  Camera,
  ArrowLeft,
  PlayCircle,
  FileText
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import StudentTutorMessages from './StudentTutorMessages';
import styles from './TutorDashboard.module.css';

export default function TutorDashboard() {
  const { user, updateProfilePhoto } = useAuth();

  const [courses, setCourses] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [grades, setGrades] = useState({});
  const [assignmentForm, setAssignmentForm] = useState({
    title: '',
    description: '',
    instructions: '',
    totalMarks: '100',
    passMark: '50',
    dueDate: ''
  });
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState('');
  const [photoError, setPhotoError] = useState('');

  const photoInputRef = useRef(null);

  const photoBase = (api.defaults.baseURL || '').replace(/\/api\/?$/, '');
  const photoUrl = user?.profilePhoto
    ? `${photoBase}${user.profilePhoto}`
    : '';

  const loadDashboard = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);

    try {
      const results = await Promise.all([
        api.get('/academy/tutor/courses'),
        api.get('/academy/tutor/submissions')
      ]);

      const updatedCourses = results[0].data.courses || [];
      setCourses(updatedCourses);
      setSubmissions(results[1].data.submissions || []);
      setError('');
      return updatedCourses;
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load your tutor workspace. Please try again.'
      );
      return [];
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totalStudents = useMemo(
    () => courses.reduce((total, course) => total + course.studentCount, 0),
    [courses]
  );

  const pendingSubmissions = useMemo(
    () => submissions.filter(
      item => item.assessmentType === 'assignment' && item.status !== 'graded'
    ),
    [submissions]
  );

  function openCourse(course) {
    setSelectedCourse(course);
    setError('');
    setMessage('');
  }

  function closeCourse() {
    setSelectedCourse(null);
  }

  async function gradeSubmission(submissionId) {
    const grade = grades[submissionId] || {};

    if (
      grade.score === undefined ||
      grade.score === '' ||
      !Number.isFinite(Number(grade.score)) ||
      Number(grade.score) < 0
    ) {
      setError('Enter a valid score before submitting your grade.');
      return;
    }

    setSaving(submissionId);
    setError('');
    setMessage('');

    try {
      const response = await api.patch(
        `/academy/tutor/submissions/${submissionId}/grade`,
        {
          score: Number(grade.score),
          feedback: grade.feedback || ''
        }
      );

      setMessage(response.data.message || 'Assignment graded successfully.');
      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to grade this assignment. Please try again.'
      );
    } finally {
      setSaving('');
    }
  }

  function updateAssignmentForm(field, value) {
    setAssignmentForm(current => ({
      ...current,
      [field]: value
    }));
  }

  async function createAssignment(event) {
    event.preventDefault();

    if (!selectedCourse) return;

    if (!assignmentForm.title.trim()) {
      setError('Please enter an assignment title.');
      return;
    }

    setAssignmentSaving(true);
    setError('');
    setMessage('');

    try {
      const response = await api.post(
        `/academy/tutor/courses/${selectedCourse._id}/assignments`,
        {
          ...assignmentForm,
          totalMarks: Number(assignmentForm.totalMarks),
          passMark: Number(assignmentForm.passMark),
          dueDate: assignmentForm.dueDate || null
        }
      );

      setMessage(response.data.message || 'Assignment created successfully.');
      setAssignmentForm({
        title: '',
        description: '',
        instructions: '',
        totalMarks: '100',
        passMark: '50',
        dueDate: ''
      });

      const updatedCourses = await loadDashboard();

      setSelectedCourse(current =>
  current
    ? updatedCourses.find(course => course._id === current._id) || current
    : current
);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to create this assignment. Please try again.'
      );
    } finally {
      setAssignmentSaving(false);
    }
  }

  async function toggleAssignmentPublication(assessmentId, published) {
    if (!selectedCourse) return;

    setSaving(assessmentId);
    setError('');
    setMessage('');

    try {
      const response = await api.patch(
        `/academy/tutor/courses/${selectedCourse._id}/assignments/${assessmentId}`,
        { published }
      );

      setMessage(response.data.message || 'Assignment status updated.');
      const updatedCourses = await loadDashboard();

      setSelectedCourse(current =>
        current
          ? updatedCourses.find(course => course._id === current._id) || current
          : current
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to update assignment status. Please try again.'
      );
    } finally {
      setSaving('');
    }
  }

  function updateGrade(submissionId, field, value) {
    setGrades(current => ({
      ...current,
      [submissionId]: {
        ...current[submissionId],
        [field]: value
      }
    }));
  }

  async function handleProfilePhotoChange(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  setPhotoMessage('');
  setPhotoError('');

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

  if (!allowedTypes.includes(file.type)) {
    setPhotoError('Please select a JPG, PNG or WEBP image.');
    event.target.value = '';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setPhotoError('Your photograph must not exceed 5MB.');
    event.target.value = '';
    return;
  }

  setPhotoUploading(true);

  try {
    await updateProfilePhoto(file);
    setPhotoMessage('Profile photograph updated successfully.');
  } catch (err) {
    setPhotoError(
      err.response?.data?.message ||
      'Unable to update your photograph. Please try again.'
    );
  } finally {
    setPhotoUploading(false);
    event.target.value = '';
  }
}

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <RefreshCw className={styles.spinning} size={25} />
        <p>Preparing your tutor workspace...</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <section className={styles.welcome}>
        <div>
          <span className={styles.kicker}>UPPERROOM SOAR ACADEMY</span>
          <h1>Welcome, {user?.firstName || 'Tutor'}</h1>
          <p>
            Manage your assigned courses, follow student progress
            and support learners through meaningful feedback.
          </p>
        </div>
<div className={styles.profilePhotoSection}>
  <input
    ref={photoInputRef}
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={handleProfilePhotoChange}
    className={styles.photoInput}
  />

  <button
    type="button"
    className={styles.profilePhotoButton}
    onClick={() => photoInputRef.current?.click()}
    disabled={photoUploading}
    aria-label="Change tutor profile photograph"
  >
    {photoUrl ? (
      <img
        src={photoUrl}
        alt="Your profile"
        className={styles.profilePhoto}
      />
    ) : (
      <span className={styles.profileInitial}>
        {(user?.firstName?.[0] || 'T').toUpperCase()}
      </span>
    )}

    <span className={styles.photoCamera}>
      <Camera size={17} />
    </span>
  </button>

  <span className={styles.photoCaption}>
    {photoUploading ? 'Uploading...' : 'Change photograph'}
  </span>
</div>

        <button
          className={styles.refreshButton}
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={15}
            className={refreshing ? styles.spinning : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </section>

      {photoMessage && (
  <div className={styles.notice}>
    <CheckCircle2 size={18} />
    <span>{photoMessage}</span>
  </div>
)}

{photoError && (
  <div className={styles.error}>
    <AlertCircle size={18} />
    <span>{photoError}</span>
  </div>
)}

      {error && (
        <div className={styles.error}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className={styles.notice}>
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      <section className={styles.stats}>
        <article className={styles.statCard}>
          <div className={styles.statIcon}><BookOpen size={21} /></div>
          <div>
            <span>Assigned courses</span>
            <strong>{courses.length}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}><Users size={21} /></div>
          <div>
            <span>Enrolled students</span>
            <strong>{totalStudents}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}><Clock3 size={21} /></div>
          <div>
            <span>Pending assignments</span>
            <strong>{pendingSubmissions.length}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}><ClipboardCheck size={21} /></div>
          <div>
            <span>Total submissions</span>
            <strong>{submissions.length}</strong>
          </div>
        </article>
      </section>
	{!selectedCourse && (
  <StudentTutorMessages view="tutor" />
)}

      {!selectedCourse && (
  <nav className={styles.tabs}>
        <button
          className={activeTab === 'overview' ? styles.activeTab : ''}
          onClick={() => setActiveTab('overview')}
        >
          <LayoutDashboard size={16} /> Overview
        </button>

        <button
          className={activeTab === 'courses' ? styles.activeTab : ''}
          onClick={() => setActiveTab('courses')}
        >
          <BookOpen size={16} /> My Courses
        </button>

        <button
          className={activeTab === 'submissions' ? styles.activeTab : ''}
          onClick={() => setActiveTab('submissions')}
        >
          <ClipboardCheck size={16} /> Assignment Review
          {pendingSubmissions.length > 0 && (
            <span className={styles.count}>{pendingSubmissions.length}</span>
          )}
        </button>
      </nav>
    )}

      {selectedCourse && (
        <section className={styles.courseWorkspace}>
          <button
            type="button"
            className={styles.backToCourses}
            onClick={closeCourse}
          >
            <ArrowLeft size={16} />
            Back to My Courses
          </button>

          <div className={styles.workspaceHeader}>
            <span className={styles.kicker}>TUTOR COURSE WORKSPACE</span>
            <h2>{selectedCourse.title}</h2>
            <p>
              {selectedCourse.description ||
                'Manage your teaching activities and support your learners.'}
            </p>

            <div className={styles.courseMeta}>
              <span>
                <GraduationCap size={15} />
                {selectedCourse.level || 'Course'}
              </span>
              <span>
                <Clock3 size={15} />
                {selectedCourse.duration || 'Duration to be announced'}
              </span>
              <span>
                <BookOpen size={15} />
                {selectedCourse.lessons?.length || 0} lessons
              </span>
              <span>
                <Users size={15} />
                {selectedCourse.studentCount || 0} students
              </span>
            </div>
          </div>

<div className={styles.workspaceSection}>
  <p>ASSIGNMENT MANAGEMENT</p>
  <h2>Course assignments</h2>
  <p>
    Create an assignment for all students enrolled in this course.
  </p>

  {selectedCourse.studentCount > 0 ? (
    <form className={styles.assignmentForm} onSubmit={createAssignment}>
      <div className={`${styles.assignmentField} ${styles.assignmentFieldFull}`}>
        <label>Assignment title</label>
        <input
          type="text"
          value={assignmentForm.title}
          onChange={event => updateAssignmentForm('title', event.target.value)}
          placeholder="Enter assignment title"
          required
        />
      </div>

      <div className={`${styles.assignmentField} ${styles.assignmentFieldFull}`}>
        <label>Description</label>
        <textarea
          value={assignmentForm.description}
          onChange={event => updateAssignmentForm('description', event.target.value)}
          placeholder="Briefly describe the assignment"
        />
      </div>

      <div className={`${styles.assignmentField} ${styles.assignmentFieldFull}`}>
        <label>Instructions for students</label>
        <textarea
          value={assignmentForm.instructions}
          onChange={event => updateAssignmentForm('instructions', event.target.value)}
          placeholder="Explain what students should do"
        />
      </div>

      <div className={styles.assignmentField}>
        <label>Total marks</label>
        <input
          type="number"
          min="1"
          value={assignmentForm.totalMarks}
          onChange={event => updateAssignmentForm('totalMarks', event.target.value)}
          required
        />
      </div>

      <div className={styles.assignmentField}>
        <label>Pass mark</label>
        <input
          type="number"
          min="0"
          value={assignmentForm.passMark}
          onChange={event => updateAssignmentForm('passMark', event.target.value)}
          required
        />
      </div>

      <div className={styles.assignmentField}>
        <label>Due date (optional)</label>
        <input
          type="date"
          value={assignmentForm.dueDate}
          onChange={event => updateAssignmentForm('dueDate', event.target.value)}
        />
      </div>

      <div className={styles.assignmentFieldFull}>
        <button
          type="submit"
          className={styles.assignmentSubmit}
          disabled={assignmentSaving}
        >
          {assignmentSaving ? 'Creating assignment...' : 'Create assignment draft'}
        </button>
      </div>
    </form>
  ) : (
    <p>There are currently no enrolled students in this course.</p>
  )}

  <div className={styles.assignmentList}>
    {selectedCourse.assessments?.length > 0 ? (
      selectedCourse.assessments.map(assignment => (
        <article className={styles.assignmentCard} key={assignment._id}>
          <div>
            <h3>{assignment.title}</h3>
            <p>
              {assignment.description ||
                assignment.instructions ||
                'No additional details provided.'}
            </p>
            <p>
              {assignment.totalMarks} marks · Due:{' '}
              {assignment.dueDate
                ? new Date(assignment.dueDate).toLocaleDateString()
                : 'No due date'}
            </p>
            <span className={styles.assignmentStatus}>
              {assignment.published
                ? 'Published to students'
                : 'Draft — not visible to students'}
            </span>
          </div>

          <button
            type="button"
            className={styles.assignmentToggle}
            disabled={saving === assignment._id}
            onClick={() =>
              toggleAssignmentPublication(
                assignment._id,
                !assignment.published
              )
            }
          >
            {saving === assignment._id
              ? 'Updating...'
              : assignment.published
                ? 'Unpublish'
                : 'Publish to students'}
          </button>
        </article>
      ))
    ) : (
      <p>No assignments have been created for this course yet.</p>
    )}
  </div>
</div>

          <div className={styles.workspaceSection}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.kicker}>LEARNING CONTENT</span>
                <h2>Course lessons</h2>
              </div>
            </div>

            {selectedCourse.lessons?.length ? (
              <div className={styles.lessonList}>
                {selectedCourse.lessons.map((lesson, index) => (
                  <article className={styles.lessonCard} key={lesson._id || index}>
                    <div className={styles.lessonNumber}>
                      {index + 1}
                    </div>

                    <div className={styles.lessonContent}>
                      <h3>{lesson.title}</h3>
                      <p>
                        {lesson.description || 'No lesson description provided.'}
                      </p>

                      <div className={styles.lessonLinks}>
                        {lesson.videoUrl && (
                          <a
                            href={lesson.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.resourceLink}
                          >
                            <PlayCircle size={15} />
                            Watch lesson
                            <ExternalLink size={13} />
                          </a>
                        )}

                        {lesson.resourceUrl && (
                          <a
                            href={lesson.resourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.resourceLink}
                          >
                            <FileText size={15} />
                            Open learning resource
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={styles.empty}>
                <BookOpen size={30} />
                <h3>No lessons added yet</h3>
                <p>Course lessons will appear here when an administrator adds them.</p>
              </div>
            )}
          </div>

          <div className={styles.workspaceSection}>
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.kicker}>LEARNER ACTIVITY</span>
                <h2>Student progress</h2>
              </div>
              <span className={styles.muted}>
                {selectedCourse.studentCount || 0} enrolled students
              </span>
            </div>

            {selectedCourse.students?.length ? (
              <div className={styles.workspaceStudents}>
                {selectedCourse.students.map(student => (
                  <div
                    className={styles.workspaceStudent}
                    key={student.enrollmentId}
                  >
                    <div className={styles.studentInfo}>
                      <strong>{student.fullName}</strong>
                      <span>{student.email || 'Student account'}</span>
                    </div>

                    <div className={styles.workspaceProgress}>
                      <strong>{student.progress}%</strong>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${student.progress}%` }}
                        />
                      </div>
                      <span>
                        {student.completed}/{student.total} lessons completed
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.empty}>
                <Users size={30} />
                <h3>No enrolled students yet</h3>
                <p>Student enrolments will appear here.</p>
              </div>
            )}
          </div>
        </section>
      )}


      {!selectedCourse && (activeTab === 'overview' || activeTab === 'courses') && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.kicker}>YOUR TEACHING PORTFOLIO</span>
              <h2>{activeTab === 'overview' ? 'Assigned courses' : 'My courses'}</h2>
            </div>
            <span className={styles.muted}>{courses.length} course(s)</span>
          </div>

          {courses.length === 0 ? (
            <div className={styles.empty}>
              <GraduationCap size={30} />
              <h3>No courses assigned yet</h3>
              <p>Your assigned courses will appear here when an administrator adds you as a tutor.</p>
            </div>
          ) : (
            <div className={styles.courseGrid}>
              {courses.map(course => (
                <article
  className={`${styles.courseCard} ${styles.clickableCourseCard}`}
  key={course._id}
  onClick={() => openCourse(course)}
  onKeyDown={event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openCourse(course);
    }
  }}
  role="button"
  tabIndex={0}
  aria-label={`Open ${course.title} course workspace`}
>
                  <div className={styles.courseTop}>
                    <div className={styles.courseIcon}><BookOpen size={22} /></div>
                    <span className={styles.level}>{course.level}</span>
                  </div>

                  <h3>{course.title}</h3>
                  <p className={styles.description}>
                    {course.description || 'Support and guide learners through this course.'}
                  </p>

                  <div className={styles.courseMeta}>
                    <span><Users size={15} /> {course.studentCount} students</span>
                    <span><BookOpen size={15} /> {course.totalLessons} lessons</span>
                  </div>

                  <div className={styles.studentList}>
                    <h4>Student progress</h4>

                    {course.students?.length ? (
                      course.students.map(student => (
                        <div className={styles.studentRow} key={student.enrollmentId}>
                          <div className={styles.studentInfo}>
                            <strong>{student.fullName}</strong>
                            <span>{student.email || 'Student account'}</span>
                          </div>
                          <div className={styles.progressInfo}>
                            <strong>{student.progress}%</strong>
                            <div className={styles.progressTrack}>
                              <div
                                className={styles.progressFill}
                                style={{ width: `${student.progress}%` }}
                              />
                            </div>
                            <span>{student.completed}/{student.total} lessons</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className={styles.muted}>No enrolled students yet.</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'submissions' && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.kicker}>STUDENT WORK</span>
              <h2>Assignment review</h2>
            </div>
            <span className={styles.muted}>
              {pendingSubmissions.length} awaiting review
            </span>
          </div>

          {submissions.filter(item => item.assessmentType === 'assignment').length === 0 ? (
            <div className={styles.empty}>
              <ClipboardCheck size={30} />
              <h3>No assignment submissions yet</h3>
              <p>Student assignments from your assigned courses will appear here.</p>
            </div>
          ) : (
            <div className={styles.submissionList}>
              {submissions
                .filter(item => item.assessmentType === 'assignment')
                .map(submission => {
                  const studentName = submission.student
                    ? `${submission.student.firstName || ''} ${submission.student.lastName || ''}`.trim()
                    : 'Student';

                  const grade = grades[submission._id] || {};

                  return (
                    <article className={styles.submissionCard} key={submission._id}>
                      <div className={styles.submissionHeader}>
                        <div>
                          <span className={styles.kicker}>
                            {submission.course?.title || 'Assigned course'}
                          </span>
                          <h3>{submission.assessmentTitle}</h3>
                          <p>{studentName} · {submission.student?.email || ''}</p>
                        </div>

                        <span className={
                          submission.status === 'graded'
                            ? styles.graded
                            : styles.pending
                        }>
                          {submission.status === 'graded' ? 'Graded' : 'Awaiting review'}
                        </span>
                      </div>

                      {submission.submissionText && (
                        <div className={styles.submissionText}>
                          {submission.submissionText}
                        </div>
                      )}

                      {submission.submissionUrl && (
                        <a
                          className={styles.resourceLink}
                          href={submission.submissionUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open submitted resource <ExternalLink size={14} />
                        </a>
                      )}

                      <div className={styles.submissionMeta}>
                        <span>
                          Submitted: {new Date(submission.submittedAt).toLocaleString()}
                        </span>
                        <span>Total marks: {submission.totalMarks}</span>
                      </div>

                      {submission.status === 'graded' ? (
                        <div className={styles.gradedResult}>
                          <strong>
                            Score: {submission.score}/{submission.totalMarks}
                          </strong>
                          <span>{submission.passed ? 'Passed' : 'Not passed'}</span>
                          {submission.feedback && <p>{submission.feedback}</p>}
                        </div>
                      ) : (
                        <div className={styles.gradeForm}>
                          <label>
                            Score (out of {submission.totalMarks})
                            <input
                              type="number"
                              min="0"
                              max={submission.totalMarks}
                              value={grade.score ?? ''}
                              onChange={event =>
                                updateGrade(submission._id, 'score', event.target.value)
                              }
                              placeholder="Enter score"
                            />
                          </label>

                          <label>
                            Feedback for student
                            <textarea
                              rows="3"
                              value={grade.feedback ?? ''}
                              onChange={event =>
                                updateGrade(submission._id, 'feedback', event.target.value)
                              }
                              placeholder="Write constructive feedback..."
                            />
                          </label>

                          <button
                            className={styles.gradeButton}
                            onClick={() => gradeSubmission(submission._id)}
                            disabled={saving === submission._id}
                          >
                            <Send size={15} />
                            {saving === submission._id ? 'Submitting...' : 'Submit grade'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
