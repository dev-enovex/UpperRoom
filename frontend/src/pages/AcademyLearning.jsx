import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/atom-one-dark.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  PlayCircle,
  Download,
  GraduationCap,
  LockKeyhole,
  Clock,
  Award,
  ClipboardList,
  Send
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import styles from './AcademyLearning.module.css';

function TutorCodeBlock({ children, language }) {
  const [copied, setCopied] = useState(false);

  async function copyCode(event) {
    const code = event.currentTarget
      .parentElement
      ?.nextElementSibling?.querySelector('code');

    try {
      await navigator.clipboard.writeText(code?.innerText || '');
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.tutorCodeBlock}>
      <div className={styles.tutorCodeHeader}>
        <span>{language || 'Code'}</span>

        <button
          type="button"
          className={styles.tutorCopyButton}
          onClick={copyCode}
        >
          {copied ? 'Copied!' : 'Copy code'}
        </button>
      </div>

      <pre>{children}</pre>
    </div>
  );
}

export default function AcademyLearning() {
  const { user } = useAuth();

  const [learning, setLearning] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const [assessments, setAssessments] = useState([]);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submissionText, setSubmissionText] = useState('');
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [assessmentMessage, setAssessmentMessage] = useState('');
  const [assessmentResult, setAssessmentResult] = useState(null);
  // Personal AI Tutor
  const [tutorMessages, setTutorMessages] = useState([]);
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorSending, setTutorSending] = useState(false);
  const [tutorError, setTutorError] = useState('');

  async function refresh() {
    try {
      const { data } = await api.get('/academy/my-learning');

      const updatedLearning = data.learning || [];
      setLearning(updatedLearning);

      setSelected(current =>
        current
          ? updatedLearning.find(
              item => item.course._id === current.course._id
            ) || null
          : null
      );
    } catch {
      setMessage('We could not load your learning space. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const current = useMemo(
    () => selected || learning[0] || null,
    [selected, learning]
  );

  useEffect(() => {
    if (!current?.course?._id) return;

    let cancelled = false;

    async function loadAssessments() {
      setAssessmentLoading(true);
      setAssessments([]);
      setActiveAssessment(null);
      setAssessmentMessage('');
      setAssessmentResult(null);

      try {
        const { data } = await api.get(
          `/academy/courses/${current.course._id}/assessments`
        );

        if (!cancelled) {
          setAssessments(data.assessments || []);
        }
      } catch (error) {
        if (!cancelled) {
          setAssessmentMessage(
            error.response?.data?.message ||
            'Unable to load course assessments.'
          );
        }
      } finally {
        if (!cancelled) setAssessmentLoading(false);
      }
    }

    loadAssessments();

    return () => {
      cancelled = true;
    };
  }, [current?.course?._id]);

  // Load the private conversation for the selected course.
  useEffect(() => {
    const courseId = current?.course?._id;

    if (!courseId) return;

    let cancelled = false;

    async function loadTutorHistory() {
      setTutorMessages([]);
      setTutorError('');
      setTutorLoading(true);

      try {
        const { data } = await api.get(
          `/academy/ai/${courseId}/history`
        );

        if (!cancelled) {
          setTutorMessages(data.messages || []);
        }
      } catch (error) {
        if (!cancelled) {
          setTutorError(
            error.response?.data?.message ||
            'Unable to load your tutor conversation.'
          );
        }
      } finally {
        if (!cancelled) setTutorLoading(false);
      }
    }

    loadTutorHistory();

    return () => {
      cancelled = true;
    };
  }, [current?.course?._id]);

  async function sendTutorMessage(event) {
    event.preventDefault();

    const courseId = current?.course?._id;
    const question = tutorInput.trim();

    if (!courseId || !question || tutorSending) return;

    if (question.length > 2000) {
      setTutorError('Your message cannot exceed 2000 characters.');
      return;
    }

    setTutorSending(true);
    setTutorError('');

    try {
      const { data } = await api.post(
        `/academy/ai/${courseId}/chat`,
        { message: question }
      );

      setTutorMessages(previous => [
        ...previous,
        {
          role: 'user',
          content: question,
          createdAt: new Date().toISOString()
        },
        {
          role: 'assistant',
          content: data.answer,
          createdAt: new Date().toISOString()
        }
      ]);

      setTutorInput('');
    } catch (error) {
      setTutorError(
        error.response?.data?.message ||
        'The tutor could not respond. Please try again.'
      );
    } finally {
      setTutorSending(false);
    }
  }
  async function markComplete(lesson) {
    if (!current) return;

    try {
      const { data } = await api.post(
        `/academy/courses/${current.course._id}/lessons/${lesson._id}/complete`
      );

      setMessage(data.message || 'Lesson progress saved.');
      await refresh();
    } catch (error) {
      setMessage(
        error.response?.data?.message || 'Unable to save progress.'
      );
    }
  }

  function certificateStatus(item) {
    switch (item.certificateStatus) {
      case 'pending_review':
        return {
          title: 'Awaiting certificate review',
          description:
            'Your course completion is recorded. Your tutor or Academy administrator must review your assessments and other requirements.',
          icon: Clock
        };

      case 'approved':
        return {
          title: 'Certificate approved',
          description:
            'Your certificate has been officially approved by the Academy.',
          icon: Award
        };

      case 'rejected':
        return {
          title: 'Additional requirements needed',
          description:
            item.certificateReviewNote ||
            'Your certificate has not been approved. Please contact your tutor for guidance.',
          icon: LockKeyhole
        };

      default:
        return {
          title: 'Certificate requirements not yet completed',
          description:
            item.progress === 100
              ? 'You have completed all lessons. Assessments, attendance and tutor review are still required before certification.'
              : 'Complete your lessons, assessments and other course requirements to become eligible for certificate review.',
          icon: GraduationCap
        };
    }
  }

  function certificate(item) {
    if (
      item.certificateStatus !== 'approved' ||
      !item.certificateIssuedAt
    ) {
      setMessage('Your certificate has not yet been officially approved.');
      return;
    }

    const win = window.open('', '_blank', 'width=900,height=700');

    if (!win) {
      setMessage('Please allow pop-ups to view your certificate.');
      return;
    }

    const escapeHtml = value =>
      String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]);

    const fullName =
      `${user?.firstName || ''} ${user?.lastName || ''}`.trim();

    win.document.write(`
      <html>
        <head>
          <title>SOAR Academy Certificate</title>
          <style>
            body {
              font-family: Georgia, serif;
              background: #f4f0e5;
              padding: 38px;
              color: #17213b;
            }
            .paper {
              border: 10px double #c4a24b;
              padding: 65px;
              text-align: center;
              background: white;
              min-height: 440px;
            }
            h1 {
              font-size: 42px;
              color: #a17e2c;
            }
            p {
              font-size: 18px;
              line-height: 1.8;
            }
            .name {
              font-size: 32px;
              font-weight: bold;
              margin: 25px;
            }
            small {
              letter-spacing: 3px;
            }
          </style>
        </head>
        <body>
          <div class="paper">
            <small>UPPER ROOM SOAR COMPANY - SOAR ACADEMY</small>
            <h1>Certificate of Completion</h1>
            <p>This certificate is presented to</p>
            <div class="name">${escapeHtml(fullName)}</div>
            <p>for successfully completing the learning programme</p>
            <h2>${escapeHtml(item.course.title)}</h2>
            <p>Officially issued ${new Date(
              item.certificateIssuedAt
            ).toLocaleDateString()}</p>
            <small>GROW IN COMPETENCE - CHARACTER - CAPACITY</small>
          </div>
          <script>window.print()<\/script>
        </body>
      </html>
    `);

    win.document.close();
  }

  function openAssessment(assessment) {
    setActiveAssessment(assessment);
    setAnswers({});
    setSubmissionText('');
    setSubmissionUrl('');
    setAssessmentMessage('');
    setAssessmentResult(null);
  }

  async function submitAssessment(event) {
    event.preventDefault();

    if (!current || !activeAssessment) return;

    const isQuiz = activeAssessment.type === 'quiz';

    if (
      isQuiz &&
      activeAssessment.questions.some(
        question => answers[question._id] === undefined
      )
    ) {
      setAssessmentMessage('Please answer every question before submitting.');
      return;
    }

    if (
      !isQuiz &&
      !submissionText.trim() &&
      !submissionUrl.trim()
    ) {
      setAssessmentMessage(
        'Please enter your assignment response or submission link.'
      );
      return;
    }

    const payload = isQuiz
      ? {
          answers: activeAssessment.questions.map(question => ({
            questionId: question._id,
            selectedOption: Number(answers[question._id])
          }))
        }
      : {
          submissionText,
          submissionUrl
        };

    setSubmitting(true);
    setAssessmentMessage('');

    try {
      const { data } = await api.post(
        `/academy/courses/${current.course._id}/assessments/${activeAssessment._id}/submit`,
        payload
      );

      setAssessmentMessage(data.message || 'Submission received.');
      setAssessmentResult(data.result || null);

      if (isQuiz && data.result) {
        // Keep the assessment open so the student can see the quiz result.
	}
    } catch (error) {
      setAssessmentMessage(
        error.response?.data?.message ||
        'Unable to submit your assessment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className={styles.page}>
        Loading your SOAR Academy classroom...
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <span>SOAR ACADEMY - STUDENT SPACE</span>
        <h1>
          Welcome to your classroom, {user?.firstName || 'Learner'}.
        </h1>
        <p>
          Your learning journey continues one lesson at a time.
          Work through your course materials, complete assessments
          and track your progress here.
        </p>
      </header>

      {message && <p className={styles.message}>{message}</p>}

      {learning.length === 0 ? (
        <div className={styles.empty}>
          <LockKeyhole size={32} />
          <h2>Your classroom is not active yet</h2>
          <p>
            When the SOAR Academy team approves your enrolment and changes
            its status to Enrolled, your course materials will appear here.
          </p>
          <a href="/academy">Explore learning tracks</a>
        </div>
      ) : (
        <div className={styles.layout}>
          <aside className={styles.courses}>
            <h2>My courses</h2>

            {learning.map(item => (
              <button
                key={item.course._id}
                className={
                  current?.course._id === item.course._id
                    ? styles.activeCourse
                    : ''
                }
                onClick={() => setSelected(item)}
              >
                <BookOpen size={18} />
                <span>
                  {item.course.title}
                  <small>{item.progress}% complete</small>
                </span>
              </button>
            ))}
          </aside>

          {current && (
            <main className={styles.content}>
              <div className={styles.courseHead}>
                <span>{current.course.level || 'SOAR ACADEMY COURSE'}</span>
                <h2>{current.course.title}</h2>
                <p>{current.course.description}</p>

                <div className={styles.progress}>
                  <i style={{ width: `${current.progress}%` }} />
                </div>

                <small>
                  {current.completed} of {current.total} lessons completed
                  {' - '}
                  {current.progress}%
                </small>
              </div>

              <h3>Course lessons</h3>

              {current.course.lessons.map((lesson, index) => {
                const done = current.completedLessons?.some(
                  id => String(id) === String(lesson._id)
                );

                return (
                  <article className={styles.lesson} key={lesson._id}>
                    <div className={styles.lessonIcon}>
                      {done ? <CheckCircle2 /> : <PlayCircle />}
                    </div>

                    <div className={styles.lessonBody}>
                      <strong>
                        {index + 1}. {lesson.title}
                      </strong>

                      {lesson.description && <p>{lesson.description}</p>}

                      <div className={styles.resources}>
                        {lesson.videoUrl && (
                          <a
                            href={lesson.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open lesson video <PlayCircle size={14} />
                          </a>
                        )}

                        {lesson.resourceUrl && (
                          <a
                            href={lesson.resourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Lesson resource <Download size={14} />
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      disabled={done}
                      onClick={() => markComplete(lesson)}
                    >
                      {done ? 'Completed' : 'Mark complete'}
                    </button>
                  </article>
                );
              })}

              {current.total === 0 && (
                <div className={styles.empty}>
                  The Academy team is preparing lessons for this course.
                  Please check back soon.
                </div>
              )}

              <section className={styles.tutorPanel}>
                <div className={styles.tutorHeader}>
                  <div>
                    <span>YOUR PERSONAL LEARNING ASSISTANT</span>
                    <h3>SOAR AI Tutor</h3>
                    <p>
                      Ask questions, understand difficult lessons and get
                      guidance based on your learning progress.
                    </p>
                  </div>
                  <GraduationCap size={30} />
                </div>

                <div className={styles.tutorMessages}>
                  {tutorLoading ? (
                    <p className={styles.tutorHint}>
                      Loading your tutor conversation...
                    </p>
                  ) : tutorMessages.length === 0 ? (
                    <p className={styles.tutorHint}>
                      Welcome! Ask me about your lessons, request a simple
                      explanation of a difficult topic, or get guidance on
                      what to study next.
                    </p>
                  ) : (
                    tutorMessages.map((item, index) => (
                      <div
                        key={item._id || `${index}-${item.createdAt}`}
                        className={`${styles.tutorMessage} ${
                          item.role === 'user'
                            ? styles.tutorUser
                            : styles.tutorAssistant
                        }`}
                      >
                        <strong>
                          {item.role === 'user' ? 'You' : 'SOAR AI Tutor'}
                        </strong>
                        {item.role === 'assistant' ? (
              <div className={styles.tutorMarkdown}>

        <ReactMarkdown
  remarkPlugins={[remarkGfm]}
  rehypePlugins={[rehypeHighlight]}
  components={{
    pre: ({ children }) => {
      const codeClass = children?.props?.className || '';
      const language =
        codeClass.match(/language-([\w-]+)/)?.[1] || 'Code';

      return (
        <TutorCodeBlock language={language}>
          {children}
        </TutorCodeBlock>
      );
    },
  }}
>
  {item.content || ''}
</ReactMarkdown>

</div>
			) : (
          <p>{item.content}</p>
		)}
                      </div>
                    ))
                  )}
                </div>

                {tutorError && (
                  <p className={styles.tutorError}>{tutorError}</p>
                )}

                <form
                  className={styles.tutorForm}
                  onSubmit={sendTutorMessage}
                >
                  <textarea
                    className={styles.tutorTextarea}
                    value={tutorInput}
                    onChange={event => setTutorInput(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    placeholder="Ask your personal tutor about this course..."
                    disabled={tutorSending || tutorLoading}
                  />

                  <button
                    className={styles.tutorSend}
                    type="submit"
                    disabled={
                      !tutorInput.trim() || tutorSending || tutorLoading
                    }
                  >
                    <Send size={15} />
                    {tutorSending ? 'Thinking...' : 'Send message'}
                  </button>
                </form>

                <p className={styles.tutorHint}>
                  Your tutor uses your selected course, learning progress
                  and assessment feedback to guide its responses. Always
                  verify important information with your Academy tutor.
                </p>
              </section>


              <section style={{ marginTop: '36px' }}>
                <h3>
                  <ClipboardList
                    size={21}
                    style={{ verticalAlign: 'middle', marginRight: 8 }}
                  />
                  Course assessments
                </h3>

                <p>
                  Complete your quizzes and assignments. Your assessment
                  performance contributes to your overall learning record.
                </p>

                {assessmentLoading && <p>Loading assessments...</p>}

                {assessmentMessage && !activeAssessment && (
                  <p className={styles.message}>{assessmentMessage}</p>
                )}

                {!assessmentLoading && assessments.length === 0 && (
                  <div className={styles.empty}>
                    <ClipboardList size={28} />
                    <p>
                      No published assessments are available for this
                      course yet. Check back when your tutor publishes them.
                    </p>
                  </div>
                )}

                {assessments.map(assessment => (
                  <article
                    key={assessment._id}
                    style={{
                      border: '1px solid #e3dfd4',
                      borderRadius: 12,
                      padding: 18,
                      marginBottom: 14,
                      background: '#fff'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap'
                    }}>
                      <div>
                        <strong>{assessment.title}</strong>
                        <p>{assessment.description}</p>
                        <small>
                          {assessment.type === 'quiz' ? 'Quiz' : 'Assignment'}
                          {' - '}
                          {assessment.totalMarks} marks
                          {' - '}
                          Pass mark: {assessment.passMark}
                        </small>
                      </div>

                      <button onClick={() => openAssessment(assessment)}>
                        {assessment.type === 'quiz'
                          ? 'Take quiz'
                          : 'Submit assignment'}
                      </button>
                    </div>

                    {assessment.dueDate && (
                      <small>
                        Due: {new Date(assessment.dueDate).toLocaleString()}
                      </small>
                    )}
                  </article>
                ))}

                {activeAssessment && (
                  <form
                    onSubmit={submitAssessment}
                    style={{
                      border: '1px solid #c4a24b',
                      borderRadius: 14,
                      padding: 22,
                      marginTop: 20,
                      background: '#fff'
                    }}
                  >
                    <h3>{activeAssessment.title}</h3>
                    <p>{activeAssessment.instructions}</p>

                    {activeAssessment.type === 'quiz' ? (
                      activeAssessment.questions.map((question, index) => (
                        <div
                          key={question._id}
                          style={{
                            padding: '16px 0',
                            borderBottom: '1px solid #eee'
                          }}
                        >
                          <strong>
                            {index + 1}. {question.prompt}
                          </strong>

                          <div style={{
                            display: 'grid',
                            gap: 10,
                            marginTop: 12
                          }}>
                            {question.options.map((option, optionIndex) => (
                              <label
                                key={optionIndex}
                                style={{
                                  display: 'flex',
                                  gap: 10,
                                  alignItems: 'center',
                                  cursor: 'pointer'
                                }}
                              >
                                <input
                                  type="radio"
                                  name={`question-${question._id}`}
                                  value={optionIndex}
                                  checked={
                                    answers[question._id] === String(optionIndex)
                                  }
                                  onChange={event =>
                                    setAnswers(previous => ({
                                      ...previous,
                                      [question._id]: event.target.value
                                    }))
                                  }
                                />
                                {option}
                              </label>
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <>
                        <label>
                          Your assignment response
                        </label>

                        <textarea
                          value={submissionText}
                          onChange={event =>
                            setSubmissionText(event.target.value)
                          }
                          rows={7}
                          placeholder="Write your assignment response here..."
                          style={{
                            width: '100%',
                            padding: 12,
                            margin: '10px 0 18px',
                            borderRadius: 8,
                            border: '1px solid #ccc',
                            resize: 'vertical'
                          }}
                        />

                        <label>
                          Assignment document link (optional)
                        </label>

                        <input
                          type="url"
                          value={submissionUrl}
                          onChange={event =>
                            setSubmissionUrl(event.target.value)
                          }
                          placeholder="https://..."
                          style={{
                            width: '100%',
                            padding: 12,
                            margin: '10px 0 18px',
                            borderRadius: 8,
                            border: '1px solid #ccc'
                          }}
                        />
                      </>
                    )}

                    {assessmentMessage && (
                      <p className={styles.message}>
                        {assessmentMessage}
                      </p>
                    )}

                    {assessmentResult && (
                      <div className={styles.certificate}>
                        <strong>
                          Your score: {assessmentResult.score}/
                          {assessmentResult.totalMarks}
                        </strong>
                        <p>
                          {assessmentResult.passed
                            ? 'Congratulations! You passed this assessment.'
                            : 'You did not reach the pass mark on this attempt.'}
                        </p>
                      </div>
                    )}

                    <div style={{
                      display: 'flex',
                      gap: 12,
                      flexWrap: 'wrap',
                      marginTop: 20
                    }}>
                      <button type="submit" disabled={submitting}>
                        <Send size={15} style={{ marginRight: 6 }} />
                        {submitting ? 'Submitting...' : 'Submit assessment'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveAssessment(null);
                          setAssessmentMessage('');
                          setAssessmentResult(null);
                        }}
                      >
                        Close
                      </button>
                    </div>
                  </form>
                )}
              </section>

              <div className={styles.certificate}>
                {(() => {
                  const status = certificateStatus(current);
                  const StatusIcon = status.icon;

                  return (
                    <>
                      <StatusIcon size={28} />
                      <div>
                        <strong>{status.title}</strong>
                        <p>{status.description}</p>
                      </div>

                      {current.certificateStatus === 'approved' &&
                        current.certificateIssuedAt && (
                          <button onClick={() => certificate(current)}>
                            View / print certificate
                          </button>
                        )}
                    </>
                  );
                })()}
              </div>
            </main>
          )}
        </div>
      )}
    </section>
  );
}
