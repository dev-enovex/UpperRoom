
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  MapPin,
  Ticket,
  Download,
  BookOpen,
  CreditCard,
  GraduationCap,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  Sparkles,
  Bot,
  PlayCircle,
  Clock3,
  BookMarked,
  TrendingUp,
  ChevronRight,
  Camera
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import styles from './Dashboard.module.css';
import StudentTutorMessages from './StudentTutorMessages';


export default function Dashboard() {
  const { user, updateProfilePhoto } = useAuth();
  const photoInputRef = useRef(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState('');
  const [photoError, setPhotoError] = useState('');
  const handleProfilePhotoChange = async (event) => {
  const file = event.target.files?.[0];

  if (!file) return;

  setPhotoMessage('');
  setPhotoError('');

  if (!file.type.startsWith('image/')) {
    setPhotoError('Please select a valid image.');
    event.target.value = '';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setPhotoError('Image size must not exceed 5MB.');
    event.target.value = '';
    return;
  }

  try {
    setPhotoUploading(true);
    await updateProfilePhoto(file);
    setPhotoMessage('Profile photo updated successfully.');
  } catch (error) {
    setPhotoError(
      error.response?.data?.message || 'Unable to update profile photo.'
    );
  } finally {
    setPhotoUploading(false);
    event.target.value = '';
  }
};
  const location = useLocation();
  const verificationStarted = useRef(false);

  const [tickets, setTickets] = useState([]);
  const [payments, setPayments] = useState([]);
  const [events, setEvents] = useState([]);
  const [learning, setLearning] = useState([]);
  const [intelligence, setIntelligence] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  async function loadDashboard(showRefresh = false) {
    if (showRefresh) setRefreshing(true);

    try {
      const results = await Promise.allSettled([
        api.get('/tickets/mine'),
        api.get('/payments/mine'),
        api.get('/events'),
        api.get('/academy/my-learning'),
        api.get('/academy/my-learning/intelligence')
      ]);

      if (results[0].status === 'fulfilled') {
        setTickets(results[0].value.data.tickets || []);
      }

      if (results[1].status === 'fulfilled') {
        setPayments(results[1].value.data.payments || []);
      }

      if (results[2].status === 'fulfilled') {
        setEvents(results[2].value.data.events || []);
      }

      if (results[3].status === 'fulfilled') {
        setLearning(results[3].value.data.learning || []);
      }
      if (results[4].status === 'fulfilled') {
        setIntelligence(results[4].value.data || null);
      }
      if (results.every(result => result.status === 'rejected')) {
        setError('We could not load your dashboard. Please try again.');
      } else {
        setError('');
      }
    } catch {
      setError('Something went wrong while loading your dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    async function startDashboard() {
      const params = new URLSearchParams(location.search);

      const reference =
        params.get('payment_reference') ||
        params.get('reference') ||
        params.get('tx_ref');

      const transactionId = params.get('transaction_id');
      const paymentStatus = params.get('status');

      if (reference && !verificationStarted.current) {
        verificationStarted.current = true;

        window.history.replaceState(
          {},
          '',
          window.location.pathname
        );

        if (paymentStatus && paymentStatus.toLowerCase() !== 'successful') {
          setMessage(
            'The payment was not confirmed as successful. You can check your payment history or try booking again.'
          );
        } else {
          try {
            const { data } = await api.post('/payments/verify', {
              reference,
              transactionId
            });

            setMessage(
              data.message ||
              'Payment verified successfully. Your ticket is ready.'
            );
          } catch (err) {
            setMessage(
              err.response?.data?.message ||
              'We could not confirm your payment. Please refresh your dashboard or contact support.'
            );
          }
        }
      }

      await loadDashboard();
    }

    startDashboard();
  }, [location.search]);

  async function downloadTicket(ticket) {
    setDownloading(ticket._id);

    try {
      const response = await api.get(
        `/tickets/${ticket._id}/pdf`,
        { responseType: 'blob' }
      );

      const url = URL.createObjectURL(
        new Blob([response.data], { type: 'application/pdf' })
      );

      const link = document.createElement('a');
      link.href = url;
      link.download = `${ticket.ticketCode}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download this ticket. Please try again.');
    } finally {
      setDownloading('');
    }
  }

  const upcomingEvents = events
    .filter(event => event.status === 'published')
    .filter(event => !event.date || new Date(event.date) >= new Date())
    .slice(0, 3);

  const totalCourses = learning.length;

  const averageProgress = totalCourses
    ? Math.round(
        learning.reduce(
          (total, item) => total + (item.progress || 0),
          0
        ) / totalCourses
      )
    : 0;

  const completedCourses = learning.filter(
    item => Number(item.progress || 0) >= 100
  ).length;

  const tutorLink = totalCourses > 0
    ? '/academy/learning'
    : '/academy';

  if (loading) {
    return (
      <section className={styles.page}>
        <div className={styles.loadingState}>
          <RefreshCw size={24} className={styles.loadingIcon} />
          <p>Preparing your SOAR experience...</p>
        </div>
      </section>
    );
  }

  return (
    <main className={styles.page}>

      {/* WELCOME HEADER */}
      <header className={styles.welcome}>
        <div className={styles.profilePhotoSection}>
  <input
    ref={photoInputRef}
    type="file"
    accept="image/png,image/jpeg,image/webp"
    onChange={handleProfilePhotoChange}
    className={styles.photoInput}
  />

  <button
    type="button"
    className={styles.profilePhotoButton}
    onClick={() => photoInputRef.current?.click()}
    disabled={photoUploading}
    aria-label="Change profile photo"
  >
    {user?.profilePhoto ? (
      <img
        src={
          user.profilePhoto.startsWith('http')
            ? user.profilePhoto
            : `${import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, '') || 'http://localhost:5000'}${user.profilePhoto}`
        }
        alt="Profile"
        className={styles.profilePhoto}
      />
    ) : (
      <span className={styles.profileInitial}>
        {user?.name?.charAt(0)?.toUpperCase() || 'U'}
      </span>
    )}

    <span className={styles.photoCamera}>
      <Camera size={17} />
    </span>
  </button>

  <span className={styles.photoCaption}>
    {photoUploading ? 'Uploading...' : 'Change photo'}
  </span>
</div>
        <div className={styles.welcomeText}>
          <span className={styles.kicker}>
            UPPERROOM SOAR · STUDENT AND ATTENDEE SPACE
          </span>

          <h1>
            Welcome back, {user?.firstName || 'there'}.
          </h1>

          <p>
            Your journey of growth, learning and participation continues here.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? styles.spinning : ''}
          />
          {refreshing ? 'Refreshing...' : 'Refresh dashboard'}
        </button>
      </header>

    {photoMessage && (
  <div className={styles.notice}>
    <CheckCircle2 size={19} />
    <span>{photoMessage}</span>
  </div>
)}

{photoError && (
  <div className={styles.error}>
    {photoError}
  </div>
)}

      {/* NOTIFICATIONS */}
      {message && (
        <div className={styles.notice}>
          <CheckCircle2 size={19} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      {/* OVERVIEW STATISTICS */}
      <section className={styles.stats}>
        <article className={styles.statCard}>
          <div className={styles.statIcon}>
            <Ticket size={21} />
          </div>
          <div>
            <span>MY TICKETS</span>
            <strong>{tickets.length}</strong>
            <small>Event registrations</small>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}>
            <CreditCard size={21} />
          </div>
          <div>
            <span>PAYMENTS</span>
            <strong>{payments.length}</strong>
            <small>Transaction records</small>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}>
            <GraduationCap size={21} />
          </div>
          <div>
            <span>ACTIVE COURSES</span>
            <strong>{totalCourses}</strong>
            <small>Academy enrolments</small>
          </div>
        </article>

        <article className={styles.statCard}>
          <div className={styles.statIcon}>
            <TrendingUp size={21} />
          </div>
          <div>
            <span>AVERAGE PROGRESS</span>
            <strong>{averageProgress}%</strong>
            <small>{completedCourses} completed courses</small>
          </div>
        </article>
      </section>

      {/* ACADEMY AND AI TUTOR */}
      <section className={styles.academySection}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>
              LEARN · DEVELOP · SOAR
            </span>
            <h2>Your SOAR Academy</h2>
            <p>
              Build practical skills, develop your capacity and keep moving forward.
            </p>
          </div>

          <Link to="/academy" className={styles.textLink}>
            Explore Academy <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className={styles.academyGrid}>
          <article className={styles.learningPanel}>
            <div className={styles.panelTop}>
              <div className={styles.panelIcon}>
                <BookOpen size={23} />
              </div>
              <span className={styles.panelEyebrow}>
                YOUR LEARNING JOURNEY
              </span>
            </div>

            <h3>
              {totalCourses > 0
                ? 'Keep building your potential.'
                : 'Your learning journey starts here.'}
            </h3>

            <p>
              {totalCourses > 0
                ? 'Continue your enrolled courses and track your progress in your personal classroom.'
                : 'Explore our learning tracks and submit an enrolment request to begin learning.'}
            </p>

            {totalCourses > 0 ? (
              <>
                <div className={styles.progressOverview}>
                  <div>
                    <span>OVERALL PROGRESS</span>
                    <strong>{averageProgress}%</strong>
                  </div>

                  <div className={styles.progressTrack}>
                    <span style={{ width: `${averageProgress}%` }} />
                  </div>
                </div>

                <Link
                  to="/academy/learning"
                  className={styles.primaryLink}
                >
                  Continue learning
                  <ArrowUpRight size={17} />
                </Link>
              </>
            ) : (
              <Link to="/academy" className={styles.primaryLink}>
                Explore learning tracks
                <ArrowUpRight size={17} />
              </Link>
            )}
          </article>

          <article className={styles.tutorCard}>
            <div className={styles.tutorDecor}>
              <Sparkles size={75} />
            </div>

            <div className={styles.tutorIcon}>
              <Bot size={25} />
            </div>

            <span className={styles.tutorEyebrow}>
              UPPERROOM SOAR AI
            </span>

            <h3>Your Personal AI Tutor</h3>

            <p>
              Get learning explanations, guidance, study recommendations
              and support as you progress through your courses.
            </p>

            {totalCourses > 0 ? (
              <Link to={tutorLink} className={styles.tutorLink}>
                Open my AI Tutor
                <ArrowUpRight size={17} />
              </Link>
            ) : (
              <Link to={tutorLink} className={styles.tutorLink}>
                Explore Academy to get started
                <ArrowUpRight size={17} />
              </Link>
            )}

            <small>
              Available inside your enrolled course classroom.
            </small>
          </article>
        </div>

        {/* ENROLLED COURSE LIST */}
        {totalCourses > 0 && (
          <div className={styles.courseArea}>
            <div className={styles.subHeading}>
              <div>
                <span className={styles.kicker}>YOUR COURSES</span>
                <h3>Continue where you left off</h3>
              </div>

              <Link to="/academy/learning" className={styles.textLink}>
                My classroom <ChevronRight size={16} />
              </Link>
            </div>

            <div className={styles.courseList}>
              {learning.map(item => (
                <article
                  className={styles.courseCard}
                  key={item.enrollmentId}
                >
                  <div className={styles.courseIcon}>
                    <BookMarked size={21} />
                  </div>

                  <div className={styles.courseInfo}>
                    <h4>{item.course?.title || 'SOAR Academy Course'}</h4>
                    <p>
                      {item.completed || 0} of {item.total || 0} lessons completed
                    </p>

                    <div className={styles.progressTrack}>
                      <span
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, Number(item.progress || 0))
                          )}%`
                        }}
                      />
                    </div>
                  </div>

                  <strong className={styles.coursePercentage}>
                    {item.progress || 0}%
                  </strong>

                  <Link
                    to="/academy/learning"
                    className={styles.courseAction}
                    aria-label={`Continue ${item.course?.title || 'course'}`}
                  >
                    <ChevronRight size={20} />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
<StudentTutorMessages />

      {/* STUDENT LEARNING INTELLIGENCE */}
      {intelligence && (
        <section className={styles.intelligenceSection}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.kicker}>
                YOUR PERSONAL LEARNING REPORT
              </span>
              <h2>Learning Intelligence</h2>
              <p>
                Understand your academic progress, assessment performance
                and areas that need more attention.
              </p>
            </div>

            <Link to="/academy/learning" className={styles.textLink}>
              Open classroom <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className={styles.intelligenceStats}>
            <article className={styles.intelligenceCard}>
              <span>ASSESSMENT AVERAGE</span>
              <strong>
                {intelligence.overview.averageAssessmentScore !== null
                  ? `${intelligence.overview.averageAssessmentScore}%`
                  : '—'}
              </strong>
              <small>
                {intelligence.overview.gradedAssessments} graded assessments
              </small>
            </article>

            <article className={styles.intelligenceCard}>
              <span>ASSESSMENT PASS RATE</span>
              <strong>
                {intelligence.overview.passRate !== null
                  ? `${intelligence.overview.passRate}%`
                  : '—'}
              </strong>
              <small>Based on graded assessments</small>
            </article>

            <article className={styles.intelligenceCard}>
              <span>LESSONS COMPLETED</span>
              <strong>
                {intelligence.overview.completedLessons}
                <small className={styles.statTotal}>
                  / {intelligence.overview.totalLessons}
                </small>
              </strong>
              <small>Across your enrolled courses</small>
            </article>

            <article className={styles.intelligenceCard}>
              <span>PENDING ASSIGNMENTS</span>
              <strong>
                {intelligence.overview.pendingAssignments}
              </strong>
              <small>Awaiting tutor grading</small>
            </article>
          </div>

          <div className={styles.intelligencePanel}>
            <div className={styles.subHeading}>
              <div>
                <span className={styles.kicker}>COURSE PERFORMANCE</span>
                <h3>Your learning progress</h3>
              </div>
            </div>

            {intelligence.courses?.length > 0 ? (
              <div className={styles.intelligenceCourseList}>
                {intelligence.courses.map(course => (
                  <article
                    className={styles.intelligenceCourse}
                    key={course.enrollmentId}
                  >
                    <div className={styles.intelligenceCourseTop}>
                      <h4>{course.courseTitle}</h4>
                      <strong>{course.progress}% complete</strong>
                    </div>

                    <div className={styles.progressTrack}>
                      <span
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, Number(course.progress || 0))
                          )}%`
                        }}
                      />
                    </div>

                    <div className={styles.intelligenceCourseMeta}>
                      <span>
                        {course.completedLessons} of {course.totalLessons} lessons
                      </span>
                      <span>
                        Assessment average:{' '}
                        {course.assessmentAverage !== null
                          ? `${course.assessmentAverage}%`
                          : 'Not graded yet'}
                      </span>
                      <span>
                        {course.pendingAssignments} pending assignments
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p>No course performance information is available yet.</p>
            )}
          </div>

          <div className={styles.intelligencePanel}>
            <div className={styles.subHeading}>
              <div>
                <span className={styles.kicker}>ASSESSMENT HISTORY</span>
                <h3>Recent assessment activity</h3>
              </div>
            </div>

            {intelligence.recentAssessments?.length > 0 ? (
              <div className={styles.assessmentList}>
                {intelligence.recentAssessments.map(assessment => (
                  <article
                    className={styles.assessmentItem}
                    key={assessment.id}
                  >
                    <div className={styles.assessmentInfo}>
                      <h4>{assessment.title}</h4>
                      <p>
                        {assessment.courseTitle} ·{' '}
                        {assessment.type === 'quiz' ? 'Quiz' : 'Assignment'}
                      </p>
                      <small>
                        {assessment.submittedAt
                          ? new Date(assessment.submittedAt).toLocaleDateString()
                          : 'Submission date unavailable'}
                      </small>
                    </div>

                    <div className={styles.assessmentResult}>
                      {assessment.status === 'graded' ? (
                        <>
                          <strong>
                            {assessment.score}/{assessment.totalMarks}
                          </strong>
                          <span className={
                            assessment.passed
                              ? styles.passedStatus
                              : styles.failedStatus
                          }>
                            {assessment.passed ? 'Passed' : 'Needs improvement'}
                          </span>
                        </>
                      ) : (
                        <span className={styles.pendingStatus}>
                          Awaiting grading
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p>
                Your assessment history will appear here when you submit
                quizzes or assignments.
              </p>
            )}
          </div>
        </section>
      )}


      {/* UPCOMING EVENTS */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>
              DISCOVER AND PARTICIPATE
            </span>
            <h2>Upcoming events</h2>
            <p>Stay connected with upcoming UpperRoom gatherings and programmes.</p>
          </div>

          <Link to="/events" className={styles.textLink}>
            View all events <ArrowUpRight size={16} />
          </Link>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className={styles.empty}>
            <CalendarDays size={27} />
            <h3>No upcoming events at the moment</h3>
            <p>
              Check back soon for new UpperRoom gatherings and programmes.
            </p>
          </div>
        ) : (
          <div className={styles.eventGrid}>
            {upcomingEvents.map(event => (
              <article className={styles.eventCard} key={event._id}>
                <span className={styles.eventLabel}>
                  UPPERROOM SOAR EVENT
                </span>

                <h3>{event.title}</h3>

                <p>
                  {event.description ||
                    'Join us for an opportunity to encounter, connect and grow.'}
                </p>

                <div className={styles.eventMeta}>
                  <span>
                    <CalendarDays size={15} />
                    {event.dateLabel ||
                      (event.date
                        ? new Date(event.date).toLocaleDateString()
                        : 'Date to be announced')}
                  </span>

                  <span>
                    <MapPin size={15} />
                    {event.venue || 'Venue to be announced'}
                  </span>
                </div>

                <Link
                  to={`/events/${event._id}`}
                  className={styles.bookLink}
                >
                  View event and book
                  <ArrowUpRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TICKETS */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>
              YOUR REGISTRATION RECORDS
            </span>
            <h2>My tickets</h2>
            <p>Your event passes and registration details.</p>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className={styles.empty}>
            <Ticket size={27} />
            <h3>You do not have any tickets yet</h3>
            <p>
              Explore upcoming events and reserve your place.
            </p>
            <Link to="/events" className={styles.actionLink}>
              Browse events
              <ArrowUpRight size={16} />
            </Link>
          </div>
        ) : (
          <div className={styles.ticketList}>
            {tickets.map(ticket => (
              <article className={styles.ticket} key={ticket._id}>
                <div className={styles.ticketIcon}>
                  <Ticket size={23} />
                </div>

                <div className={styles.ticketInfo}>
                  <span className={styles.kicker}>
                    OFFICIAL ATTENDEE PASS
                  </span>

                  <h3>{ticket.event?.title || 'UpperRoom Event'}</h3>

                  <p>
                    {ticket.ticketCode} · {ticket.ticketType}
                  </p>

                  <small>
                    {ticket.event?.date
                      ? new Date(ticket.event.date).toLocaleDateString()
                      : 'Event date to be announced'}
                    {' · '}
                    {ticket.event?.venue || 'Venue to be announced'}
                  </small>
                </div>

                <button
                  type="button"
                  className={styles.downloadButton}
                  onClick={() => downloadTicket(ticket)}
                  disabled={downloading === ticket._id}
                >
                  <Download size={16} />
                  {downloading === ticket._id
                    ? 'Preparing...'
                    : 'Download PDF'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* PAYMENT HISTORY */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>
              YOUR TRANSACTION RECORDS
            </span>
            <h2>Payment history</h2>
            <p>Review your previous transactions.</p>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className={styles.empty}>
            <CreditCard size={25} />
            <p>No payment records yet.</p>
          </div>
        ) : (
          <div className={styles.paymentList}>
            {payments.map(payment => (
              <article className={styles.payment} key={payment._id}>
                <div className={styles.paymentIcon}>
                  <CreditCard size={20} />
                </div>

                <div className={styles.paymentInfo}>
                  <strong>
                    {payment.provider?.toUpperCase() || 'PAYMENT'}
                  </strong>
                  <span>{payment.reference}</span>
                  <small>
                    {new Date(payment.createdAt).toLocaleDateString()}
                  </small>
                </div>

                <div className={styles.paymentAmount}>
                  <strong>
                    {payment.currency || 'NGN'}{' '}
                    {Number(payment.amount || 0).toLocaleString()}
                  </strong>

                  <span
                    className={
                      payment.status === 'paid'
                        ? styles.paid
                        : styles.pending
                    }
                  >
                    {payment.status}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* FOOTER NOTE */}
      <footer className={styles.dashboardFooter}>
        <div>
          <Sparkles size={17} />
          <span>UPPERROOM SOAR COMPANY</span>
        </div>
        <p>Equipping people. Developing capacity. Preparing for impact.</p>
      </footer>

    </main>
  );
}
