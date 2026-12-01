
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
  CheckCircle2
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import styles from './Dashboard.module.css';

export default function Dashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const verificationStarted = useRef(false);

  const [tickets, setTickets] = useState([]);
  const [payments, setPayments] = useState([]);
  const [events, setEvents] = useState([]);
  const [learning, setLearning] = useState([]);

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
        api.get('/academy/my-learning')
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

      if (results.every(result => result.status === 'rejected')) {
        setError('We could not load your dashboard. Please try again.');
      } else {
        setError('');
      }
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

        // Remove payment details from the address bar after reading them.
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
              data.message || 'Payment verified successfully. Your ticket is ready.'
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
        learning.reduce((total, item) => total + (item.progress || 0), 0) /
        totalCourses
      )
    : 0;

  if (loading) {
    return (
      <section className={styles.page}>
        <p>Preparing your attendee dashboard...</p>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.welcome}>
        <div>
          <span className={styles.kicker}>UPPERROOM SOAR · ATTENDEE SPACE</span>
          <h1>Hello, {user?.firstName || 'there'}.</h1>
          <p>
            Your events, tickets, payments and learning journey, all in one place.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
        >
          <RefreshCw size={15} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {message && (
        <div className={styles.notice}>
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      <div className={styles.stats}>
        <div>
          <Ticket size={20} />
          <small>MY TICKETS</small>
          <strong>{tickets.length}</strong>
        </div>

        <div>
          <CreditCard size={20} />
          <small>PAYMENT RECORDS</small>
          <strong>{payments.length}</strong>
        </div>

        <div>
          <GraduationCap size={20} />
          <small>ACTIVE COURSES</small>
          <strong>{totalCourses}</strong>
        </div>
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>DISCOVER AND PARTICIPATE</span>
            <h2>Upcoming events</h2>
          </div>

          <Link to="/events" className={styles.textLink}>
            Explore all events <ArrowUpRight size={15} />
          </Link>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className={styles.empty}>
            <CalendarDays size={25} />
            <h3>No upcoming events at the moment</h3>
            <p>Check back soon for new UpperRoom gatherings and programmes.</p>
          </div>
        ) : (
          <div className={styles.eventGrid}>
            {upcomingEvents.map(event => (
              <article className={styles.eventCard} key={event._id}>
                <span className={styles.eventLabel}>UPPERROOM SOAR EVENT</span>
                <h3>{event.title}</h3>
                <p>{event.description || 'Join us for an opportunity to encounter, connect and grow.'}</p>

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

                <Link to={`/events/${event._id}`} className={styles.bookLink}>
                  View event and book <ArrowUpRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>YOUR REGISTRATION RECORDS</span>
            <h2>My tickets</h2>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className={styles.empty}>
            <Ticket size={25} />
            <h3>You do not have any tickets yet</h3>
            <p>Explore our upcoming events and reserve your place.</p>
            <Link to="/events" className={styles.actionLink}>
              Browse events
            </Link>
          </div>
        ) : (
          tickets.map(ticket => (
            <article className={styles.ticket} key={ticket._id}>
              <div className={styles.ticketInfo}>
                <span className={styles.kicker}>OFFICIAL ATTENDEE PASS</span>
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
                {downloading === ticket._id ? 'Preparing...' : 'Download PDF'}
              </button>
            </article>
          ))
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>GROW IN COMPETENCE AND CAPACITY</span>
            <h2>SOAR Academy</h2>
          </div>

          <Link to="/academy" className={styles.textLink}>
            Explore Academy <ArrowUpRight size={15} />
          </Link>
        </div>

        {learning.length === 0 ? (
          <div className={styles.empty}>
            <BookOpen size={25} />
            <h3>Your learning journey starts here</h3>
            <p>
              Explore our learning tracks and submit an enrolment request.
              Approved courses will appear in your classroom.
            </p>
            <Link to="/academy" className={styles.actionLink}>
              Explore learning tracks
            </Link>
          </div>
        ) : (
          <>
            <div className={styles.academySummary}>
              <div>
                <span>OVERALL COURSE PROGRESS</span>
                <strong>{averageProgress}%</strong>
              </div>
              <Link to="/academy/learning" className={styles.actionLink}>
                Open my classroom
              </Link>
            </div>

            <div className={styles.courseList}>
              {learning.map(item => (
                <article className={styles.courseCard} key={item.enrollmentId}>
                  <div>
                    <h3>{item.course.title}</h3>
                    <p>
                      {item.completed} of {item.total} lessons completed
                    </p>
                  </div>

                  <strong>{item.progress}%</strong>

                  <div className={styles.progressTrack}>
                    <span style={{ width: `${item.progress}%` }} />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.kicker}>YOUR TRANSACTION RECORDS</span>
            <h2>Payment history</h2>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className={styles.empty}>
            No payment records yet.
          </div>
        ) : (
          payments.map(payment => (
            <article className={styles.payment} key={payment._id}>
              <div>
                <strong>{payment.provider?.toUpperCase()}</strong>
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
                <span className={payment.status === 'paid' ? styles.paid : styles.pending}>
                  {payment.status}
                </span>
              </div>
            </article>
          ))
        )}
      </section>
    </section>
  );
}
