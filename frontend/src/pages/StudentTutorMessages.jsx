import { useEffect, useState } from 'react';
import {
  MessageCircle,
  Send,
  ArrowLeft,
  UserRound,
  BookOpen,
  LoaderCircle,
  RefreshCw
} from 'lucide-react';

import api from '../services/api';
import styles from './StudentTutorMessages.module.css';

export default function StudentTutorMessages({ view = 'student' }) {
  const [tutors, setTutors] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const totalUnread = conversations.reduce(
    (total, conversation) => total + (conversation.unreadCount || 0),
    0
  );

 async function loadOverview() {
  try {
    setError('');

    const conversationResult = await api.get(
      '/academy/communication/conversations'
    );

    setConversations(conversationResult.data.conversations || []);

    if (view === 'student') {
      const tutorResult = await api.get('/academy/communication/tutors');
      setTutors(tutorResult.data.tutors || []);
    } else {
      setTutors([]);
    }
  } catch (err) {
    setError(
      err.response?.data?.message ||
      'Unable to load your conversations.'
    );
    } finally {
    setLoading(false);
  }
}

  useEffect(() => {
    loadOverview();
  }, []);

  async function openTutorConversation(tutor, course) {
    try {
      setOpening(true);
      setError('');
      setNotice('');

      const { data } = await api.post(
        '/academy/communication/conversations',
        {
          courseId: course._id,
          participantId: tutor._id
        }
      );

      const conversation = data.conversation;

      setActiveConversation(conversation);
      await loadMessages(conversation._id);
      await loadOverview();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to open this conversation.'
      );
    } finally {
      setOpening(false);
    }
  }

  async function openExistingConversation(conversation) {
    setActiveConversation(conversation);
    await loadMessages(conversation._id);
  }

  async function loadMessages(conversationId) {
    try {
      setError('');

      const { data } = await api.get(
        `/academy/communication/conversations/${conversationId}/messages`
      );

      setMessages(data.messages || []);
      setHasMore(Boolean(data.hasMore));
      setNextCursor(data.nextCursor || null);

      setConversations(current =>
        current.map(conversation =>
          conversation._id === conversationId
            ? { ...conversation, unreadCount: 0 }
            : conversation
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load conversation messages.'
      );
    }
  }

  async function loadOlderMessages() {
    if (!activeConversation || !nextCursor || !hasMore) return;

    try {
      const { data } = await api.get(
        `/academy/communication/conversations/${activeConversation._id}/messages`,
        {
          params: { before: nextCursor }
        }
      );

      setMessages(current => [
        ...(data.messages || []),
        ...current
      ]);

      setHasMore(Boolean(data.hasMore));
      setNextCursor(data.nextCursor || null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load older messages.'
      );
    }
  }

  async function sendMessage(event) {
    event.preventDefault();

    const trimmed = content.trim();

    if (!trimmed || !activeConversation || sending) return;

    try {
      setSending(true);
      setError('');

      const { data } = await api.post(
        `/academy/communication/conversations/${activeConversation._id}/messages`,
        { content: trimmed }
      );

      setMessages(current => [...current, data.message]);
      setContent('');

      await loadOverview();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Your message could not be sent. Please try again.'
      );
    } finally {
      setSending(false);
    }
  }

function getTutorName(tutor) {
  return [tutor?.firstName, tutor?.lastName]
    .filter(Boolean)
    .join(' ') || (view === 'student' ? 'Your tutor' : 'Student');
}

  function getInitials(person) {
    return `${person?.firstName?.[0] || ''}${person?.lastName?.[0] || ''}`
      .toUpperCase() || 'T';
  }

  function formatDate(date) {
    if (!date) return '';

    return new Date(date).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  }

  if (loading) {
    return (
      <section className={styles.section}>
        <div className={styles.loading}>
          <LoaderCircle size={22} className={styles.spinner} />
          Loading your tutors and messages...
        </div>
      </section>
    );
  }

  const activeTutor = view === 'student'
  ? activeConversation?.tutor
  : activeConversation?.student;

  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <div>
         <span className={styles.kicker}>
  {view === 'student' ? 'STUDENT SUPPORT' : 'TUTOR WORKSPACE'}
</span>
<h2>
  {view === 'student' ? 'My Tutors & Messages' : 'Student Messages'}
</h2>
<p>
  {view === 'student'
    ? 'Connect with the tutors guiding your enrolled courses.'
    : 'View and reply to messages from students in your assigned courses.'}
</p>
                </div>

        <div className={styles.headingActions}>
          {totalUnread > 0 && (
            <span className={styles.unread} role="status">
              {totalUnread} unread
            </span>
          )}

                  <button
            type="button"
            className={styles.refreshButton}
            onClick={loadOverview}
            aria-label="Refresh tutors and messages"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className={styles.notice} role="status">
          {notice}
        </div>
      )}

      <div className={styles.layout}>
        <aside className={styles.sidebar}>


{view === 'student' && (
  <>
    <div className={styles.sidebarHeading}>
      <h3>Your tutors</h3>
      <span>{tutors.length}</span>
    </div>

    {tutors.length === 0 ? (
      <div className={styles.empty}>
        <UserRound size={25} />
        <p>No tutors are assigned to your enrolled courses yet.</p>
      </div>
    ) : (
      <div className={styles.tutorList}>
        {tutors.map(tutor => (
          <article className={styles.tutorItem} key={tutor._id}>
            <div className={styles.person}>
              {tutor.profilePhoto ? (
                <img src={tutor.profilePhoto} alt={getTutorName(tutor)} />
              ) : (
                <span>{getInitials(tutor)}</span>
              )}
            </div>

            <div className={styles.tutorDetails}>
              <strong>{getTutorName(tutor)}</strong>
              <small>
                {tutor.courses.length} assigned course
                {tutor.courses.length === 1 ? '' : 's'}
              </small>
            </div>

            <div className={styles.courseButtons}>
              {tutor.courses.map(course => (
                <button
                  type="button"
                  key={course._id}
                  disabled={opening}
                  onClick={() => openTutorConversation(tutor, course)}
                >
                  <MessageCircle size={14} />
                  {course.title}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    )}

    <div className={styles.divider} />
  </>
)}

          <div className={styles.sidebarHeading}>
            <h3>Conversations</h3>
            <span>{conversations.length}</span>
          </div>

          {conversations.length === 0 ? (
            <div className={styles.emptySmall}>
  {view === 'student'
    ? 'Your conversations will appear here.'
    : 'Messages from your students will appear here.'}
</div>
          ) : (
            <div className={styles.conversationList}>
              {conversations.map(conversation => {
                const selected =
                  activeConversation?._id === conversation._id;

                return (
                  <button
                    type="button"
                    key={conversation._id}
                    className={`${styles.conversationItem} ${
                      selected ? styles.selected : ''
                    }`}
                    onClick={() =>
                      openExistingConversation(conversation)
                    }
                  >
                    <div className={styles.conversationInfo}>
<strong>
  {getTutorName(view === 'student' ? conversation.tutor : conversation.student)}
</strong>
                      <small>{conversation.course?.title}</small>
                      <span>
                        {conversation.lastMessage || 'Start your conversation'}
                      </span>
                    </div>

                    {conversation.unreadCount > 0 && (
                      <span className={styles.unread}>
                        {conversation.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className={styles.chatPanel}>
          {!activeConversation ? (
            <div className={styles.chatEmpty}>
              <div className={styles.chatEmptyIcon}>
                <MessageCircle size={30} />
              </div>
              <h3>
  {view === 'student' ? 'Your learning conversations' : 'Student conversations'}
</h3>
             <p>
  {view === 'student'
    ? 'Select a tutor and course to start a conversation. Your messages and replies will appear here.'
    : 'Select a student conversation to read their messages and send a reply.'}
</p>
            </div>
          ) : (
            <>
              <div className={styles.chatHeader}>
                <button
                  type="button"
                  className={styles.backButton}
                  onClick={() => setActiveConversation(null)}
                  aria-label="Back to tutors"
                >
                  <ArrowLeft size={18} />
                </button>

                <div className={styles.person}>
                  {activeTutor?.profilePhoto ? (
                    <img
                      src={activeTutor.profilePhoto}
                      alt={getTutorName(activeTutor)}
                    />
                  ) : (
                    <span>{getInitials(activeTutor)}</span>
                  )}
                </div>

                <div>
                  <strong>{getTutorName(activeTutor)}</strong>
                  <small>
                    {activeConversation.course?.title}
                  </small>
                </div>
              </div>

              <div className={styles.messages}>
                {hasMore && (
                  <button
                    type="button"
                    className={styles.olderButton}
                    onClick={loadOlderMessages}
                  >
                    Load older messages
                  </button>
                )}

                {messages.length === 0 ? (
                  <div className={styles.emptyMessages}>
                    <BookOpen size={25} />
                    <p>
  {view === 'student'
    ? 'This is the beginning of your conversation. Send your tutor a message.'
    : 'This is the beginning of your conversation. Send a message to your student.'}
</p>
                  </div>
                ) : (
                  messages.map(item => {
                    const own =
  item.sender?._id === (
    view === 'student'
      ? activeConversation.student?._id
      : activeConversation.tutor?._id
  );

                    return (
                      <div
                        key={item._id}
                        className={`${styles.messageRow} ${
                          own ? styles.ownMessage : styles.theirMessage
                        }`}
                      >
                        <div className={styles.messageBubble}>
                          <p>{item.content}</p>
                          <time>{formatDate(item.createdAt)}</time>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                className={styles.composer}
                onSubmit={sendMessage}
              >
                <textarea
                  value={content}
                  onChange={event => setContent(event.target.value)}
                  placeholder={view === 'student'
  ? 'Write a message to your tutor...'
  : 'Write a reply to your student...'}
                  maxLength={5000}
                  rows={2}
                  required
                />

                <button
                  type="submit"
                  disabled={!content.trim() || sending}
                  aria-label="Send message"
                >
                  {sending ? (
                    <LoaderCircle size={18} className={styles.spinner} />
                  ) : (
                    <Send size={18} />
                  )}
                  <span>{sending ? 'Sending' : 'Send'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
