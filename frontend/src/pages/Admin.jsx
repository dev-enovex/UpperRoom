import UserManagement from './UserManagement';
import { useEffect, useState } from 'react';
import { libraryCategories } from '../data/libraryCategories';
import api from '../services/api';
import styles from './Admin.module.css';
import AcademyAssessments from './AcademyAssessments';
import MediaManager from './MediaManager';
import TestimonyManager from './TestimonyManager';

const navigation = [
  { key: 'overview', label: 'Overview', icon: 'â–¦' },
  { key: 'events', label: 'Events', icon: 'â—·' },
  { key: 'media-upload', label: 'Media Upload', icon: 'â†‘' },
  { key: 'uploaded-media', label: 'Uploaded Media', icon: 'â–§' },
  { key: 'testimonies', label: 'Testimony Manager', icon: 'âœ¦' },
  { key: 'library', label: 'Book Library', icon: 'â–¤' },
  { key: 'courses', label: 'Academy Courses', icon: 'â—‡' },
  { key: 'academy', label: 'Enrolments', icon: 'â™™' },
  { key: 'users', label: 'Users', icon: 'U' },
  { key: 'assessments', label: 'Assessments', icon: 'âœŽ' },
];

const emptyEvent = {
  title: '',
  description: '',
  date: '',
  venue: '',
  status: 'draft',
};

const emptyCourse = {
  title: '',
  description: '',
  level: 'Beginner',
  duration: '',
  lessons: '',
};

const emptyBook = {
  title: '',
  author: '',
  category: libraryCategories[0].name,
  subcategory: libraryCategories[0].subcategories[0],
  description: '',
  coverImage: '',
  fileUrl: '',
};

function formatDate(value) {
  if (!value) return 'Date not set';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Admin() {
  const [events, setEvents] = useState([]);
  const [books, setBooks] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [tutors, setTutors] = useState([]);

  const [courseTutorSelections, setCourseTutorSelections] = useState({});
  const [savingTutorCourse, setSavingTutorCourse] = useState('');

  const [form, setForm] = useState(emptyEvent);
  const [bookForm, setBookForm] = useState(emptyBook);
  const [courseForm, setCourseForm] = useState(emptyCourse);
  const [editingCourseId, setEditingCourseId] = useState('');
  const [bookFile, setBookFile] = useState(null);
  const [eventFlyer, setEventFlyer] = useState(null);
  const [eventFlyerPreview, setEventFlyerPreview] = useState('');

  const [tab, setTab] = useState('overview');
  const [message, setMessage] = useState('');
  const [academyMessage, setAcademyMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const activeCategory = libraryCategories.find(
    (category) => category.name === bookForm.category
  );

  const currentPage =
    navigation.find((item) => item.key === tab)?.label || 'Overview';

  async function loadEvents() {
    const response = await api.get('/events/admin/all')
    setEvents(response.data.events || []);
  }

async function updateEventStatus(event, status) {
  const actionMessages = {
    published: `Restore "${event.title}" to the public events page?`,
    completed: `Mark "${event.title}" as completed? It will no longer appear publicly.`,
    cancelled: `Cancel "${event.title}"? It will no longer appear publicly.`,
    draft: `Move "${event.title}" back to draft?`,
  };

  const confirmed = window.confirm(
    actionMessages[status] || 'Update this event?'
  );

  if (!confirmed) return;

  try {
    await api.patch(`/events/${event._id}/status`, { status });

    setMessage(
      `"${event.title}" status updated to ${status}.`
    );

    await loadEvents();
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
      'Unable to update event status.'
    );
  }
}

  async function loadBooks() {
    const response = await api.get('/library/books');
    setBooks(response.data.books || []);
  }

  async function loadEnrollments() {
    const response = await api.get('/academy/enrollments');
    setEnrollments(response.data.enrollments || []);
  }

 async function loadCourses() {
  const response = await api.get('/academy/admin/courses');
  setCourses(response.data.courses || []);

  const selections = {};

  (response.data.courses || []).forEach((course) => {
    selections[course._id] = (course.tutors || []).map(
      (tutor) => tutor._id
    );
  });

  setCourseTutorSelections(selections);
}
	async function loadTutors() {
  const response = await api.get('/users');

  setTutors(
    (response.data.users || []).filter(
      (account) => account.role === 'tutor'
    )
  );
}

async function saveCourseTutors(courseId) {
  setSavingTutorCourse(courseId);
  setAcademyMessage('');

  try {
    await api.patch(`/academy/courses/${courseId}/tutors`, {
      tutors: courseTutorSelections[courseId] || [],
    });

    setAcademyMessage('Course tutor assignments saved successfully.');
    await loadCourses();
  } catch (error) {
    setAcademyMessage(
      error.response?.data?.message ||
      'Unable to save course tutor assignments.'
    );
  } finally {
    setSavingTutorCourse('');
  }
}
  async function refreshDashboard() {
    setLoading(true);

    const results = await Promise.allSettled([
  loadEvents(),
  loadBooks(),
  loadEnrollments(),
  loadCourses(),
  loadTutors(),
]);

    if (results.some((result) => result.status === 'rejected')) {
      setMessage('Some information could not be loaded. Please refresh and try again.');
    }

    setLoading(false);
  }

  useEffect(() => {
    refreshDashboard();
  }, []);

useEffect(() => {
  if (!eventFlyer) {
    setEventFlyerPreview('');
    return;
  }

  const previewUrl = URL.createObjectURL(eventFlyer);
  setEventFlyerPreview(previewUrl);

  return () => URL.revokeObjectURL(previewUrl);
}, [eventFlyer]);


 async function submitEvent(event) {
  event.preventDefault();
  setMessage('');

  try {
    const payload = new FormData();

    Object.entries(form).forEach(([key, value]) => {
      payload.append(key, value);
    });

    if (eventFlyer) {
      payload.append('eventFlyer', eventFlyer);
    }

    await api.post('/events', payload);

    setMessage('Your event has been created successfully.');
    setForm(emptyEvent);
    setEventFlyer(null);

    await loadEvents();
  } catch (error) {
    setMessage(
      error.response?.data?.message || 'Unable to create the event.'
    );
  }
}

  async function submitBook(event) {
    event.preventDefault();
    setAcademyMessage('');

    if (bookFile && bookFile.size > 60 * 1024 * 1024) {
      setAcademyMessage('PDF is too large. The maximum upload size is 60 MB.');
      return;
    }

    try {
      if (bookFile) {
        const { data: uploadDetails } = await api.post(
          '/library/books/upload-url',
          {
            fileName: bookFile.name,
            fileSize: bookFile.size,
            contentType: bookFile.type || 'application/pdf'
          }
        );

        const uploadResponse = await fetch(uploadDetails.uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/pdf'
          },
          body: bookFile
        });

        if (!uploadResponse.ok) {
          throw new Error('The PDF could not be uploaded to Tigris. Please try again.');
        }

        await api.post('/library/books/complete-upload', {
          ...bookForm,
          storageKey: uploadDetails.storageKey,
          fileSize: bookFile.size,
          originalFileName: bookFile.name
        });
      } else {
        await api.post('/library/books', bookForm);
      }

      setAcademyMessage('Book uploaded and added to the public library.');
      setBookForm(emptyBook);
      setBookFile(null);
      event.target.reset();

      await loadBooks();
    } catch (error) {
      setAcademyMessage(
        error.response?.data?.message ||
        error.message ||
        'Unable to upload the book.'
      );
    }
  }

function startEditingCourse(course) {
  setEditingCourseId(course._id);

  const lessonsText = (course.lessons || [])
    .map((lesson) => {
      return `${lesson._id}::${lesson.title} | ${lesson.videoUrl || ''} | ${lesson.resourceUrl || ''}`;
    })
    .join('\n');

  setCourseForm({
    title: course.title || '',
    description: course.description || '',
    level: course.level || 'Beginner',
    duration: course.duration || '',
    lessons: lessonsText,
  });

  setAcademyMessage(`Editing "${course.title}".`);
}

function cancelCourseEditing() {
  setEditingCourseId('');
  setCourseForm(emptyCourse);
  setAcademyMessage('');
}

async function toggleCoursePublication(course) {
  const newStatus = !course.published;

  try {
    await api.patch(`/academy/courses/${course._id}`, {
      published: newStatus,
    });

    setAcademyMessage(
      newStatus
        ? `"${course.title}" has been published.`
        : `"${course.title}" has been unpublished.`
    );

    await loadCourses();
  } catch (error) {
    setAcademyMessage(
      error.response?.data?.message ||
      'Unable to update course publication status.'
    );
  }
}

async function archiveCourse(course) {
  const confirmed = window.confirm(
    `Archive "${course.title}"? It will be hidden from students, but learner progress and records will be preserved.`
  );

  if (!confirmed) return;

  try {
    await api.patch(`/academy/courses/${course._id}/archive`);

    if (editingCourseId === course._id) {
      cancelCourseEditing();
    }

    setAcademyMessage(`"${course.title}" has been archived.`);
    await loadCourses();
  } catch (error) {
    setAcademyMessage(
      error.response?.data?.message ||
      'Unable to archive this course.'
    );
  }
}

async function submitCourse(event) {
  event.preventDefault();
  setAcademyMessage('');

  const lessons = courseForm.lessons
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      let lessonId = '';

      // Preserve the existing lesson ID when editing.
      if (editingCourseId && line.includes('::')) {
        const separatorIndex = line.indexOf('::');
        lessonId = line.slice(0, separatorIndex).trim();
        line = line.slice(separatorIndex + 2).trim();
      }

      const [title, videoUrl = '', resourceUrl = ''] = line
        .split('|')
        .map((item) => item.trim());

      return {
        ...(lessonId ? { _id: lessonId } : {}),
        title,
        videoUrl,
        resourceUrl,
      };
    });

  if (!lessons.length) {
    setAcademyMessage('Add at least one lesson, one per line.');
    return;
  }

  try {
    if (editingCourseId) {
      await api.patch(`/academy/courses/${editingCourseId}`, {
        ...courseForm,
        lessons,
      });

      setAcademyMessage('Course updated successfully.');
      setEditingCourseId('');
    } else {
      await api.post('/academy/courses', {
        ...courseForm,
        lessons,
      });

      setAcademyMessage('Course and lessons published successfully.');
    }

    setCourseForm(emptyCourse);
    await loadCourses();
  } catch (error) {
    setAcademyMessage(
      error.response?.data?.message ||
      'Unable to save the course.'
    );
  }
}

  async function changeEnrollment(id, status) {
    setAcademyMessage('');

    try {
      await api.patch(`/academy/enrollments/${id}`, { status });
      await loadEnrollments();
      setAcademyMessage('Enrolment status updated.');
    } catch {
      setAcademyMessage('Could not update the enrolment status.');
    }
  }

  async function removeBook(id) {
    if (!window.confirm('Remove this book from the public catalogue?')) return;

    try {
      await api.delete(`/library/books/${id}`);
      setAcademyMessage('Book removed from the library.');
      await loadBooks();
    } catch {
      setAcademyMessage('Could not remove this book.');
    }
  }

  function openTab(nextTab) {
    setTab(nextTab);
    setMessage('');
    setAcademyMessage('');
  }

  const publishedEvents = events.filter(
    (event) => event.status === 'published'
  ).length;

  const newEnrolments = enrollments.filter(
    (enrollment) => enrollment.status === 'new'
  ).length;

  return (
    <div className={styles.admin}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>UR</div>
          <div>
            <strong>UPPERROOM</strong>
            <span>SOAR ADMIN</span>
          </div>
        </div>

        <div className={styles.navLabel}>MAIN MENU</div>

        <nav className={styles.navigation}>
          {navigation.map((item) => (
            <button
              type="button"
              key={item.key}
              onClick={() => openTab(item.key)}
              className={`${styles.navItem} ${
                tab === item.key ? styles.activeNav : ''
              }`}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span>{item.label}</span>

              {item.key === 'academy' && newEnrolments > 0 && (
                <span className={styles.navCount}>{newEnrolments}</span>
              )}
            </button>
          ))}
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={styles.sidebarNote}>
            <span className={styles.noteIcon}>ðŸ“š</span>
            <strong>Kingdom impact starts here.</strong>
            <p>Manage the UpperRoom SOAR digital experience.</p>
          </div>
          <span className={styles.sidebarVersion}>UPPERROOM SOAR SUMMIT</span>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.topbarLabel}>ADMINISTRATION</span>
            <h2>{currentPage}</h2>
          </div>

          <div className={styles.topbarRight}>
            <div className={styles.adminIdentity}>
              <div className={styles.adminAvatar}>A</div>
              <div>
                <strong>Administrator</strong>
                <span>Website manager</span>
              </div>
            </div>
          </div>
        </header>

        <div className={styles.content}>
          {message && (
            <div className={styles.notice}>
              <span>{message}</span>
              <button type="button" onClick={() => setMessage('')}>Ã—</button>
            </div>
          )}

          {tab === 'overview' && (
            <section>
              <div className={styles.welcome}>
                <div>
                  <span className={styles.eyebrow}>WELCOME TO YOUR CONTROL ROOM</span>
                  <h1>Good day, Administrator.</h1>
                  <p>
                    Here's an overview of what's happening across your
                    UpperRoom SOAR website.
                  </p>
                </div>
                <div className={styles.welcomeDecoration}>ðŸ§‘â€ðŸ«</div>
              </div>

              <div className={styles.statsGrid}>
                <article className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>Total Events</span>
                    <span className={styles.statIcon}>â—·</span>
                  </div>
                  <strong>{loading ? 'â€”' : events.length}</strong>
                  <small>{publishedEvents} published events</small>
                </article>

                <article className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>Library Resources</span>
                    <span className={styles.statIcon}>â–¤</span>
                  </div>
                  <strong>{loading ? 'â€”' : books.length}</strong>
                  <small>Books available in your library</small>
                </article>

                <article className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>Academy Courses</span>
                    <span className={styles.statIcon}>â—‡</span>
                  </div>
                  <strong>{loading ? 'â€”' : courses.length}</strong>
                  <small>Published learning programmes</small>
                </article>

                <article className={styles.statCard}>
                  <div className={styles.statTop}>
                    <span>Enrolment Enquiries</span>
                    <span className={styles.statIcon}>â™™</span>
                  </div>
                  <strong>{loading ? 'â€”' : enrollments.length}</strong>
                  <small>{newEnrolments} awaiting follow-up</small>
                </article>
              </div>

              <div className={styles.overviewGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <span className={styles.eyebrow}>GET STARTED</span>
                      <h3>Quick actions</h3>
                    </div>
                  </div>

                  <div className={styles.quickActions}>
                    <button type="button" onClick={() => openTab('events')}>
                      <span>â—·</span>
                      <strong>Create an event</strong>
                      <small>Add a new event to the website</small>
                      <b>â†’</b>
                    </button>

                    <button type="button" onClick={() => openTab('library')}>
                      <span>â–¤</span>
                      <strong>Upload a book</strong>
                      <small>Add a resource to the library</small>
                      <b>â†’</b>
                    </button>

                    <button type="button" onClick={() => openTab('courses')}>
                      <span>â—‡</span>
                      <strong>Publish a course</strong>
                      <small>Create an Academy programme</small>
                      <b>â†’</b>
                    </button>

                    <button type="button" onClick={() => openTab('academy')}>
                      <span>â™™</span>
                      <strong>Review enrolments</strong>
                      <small>Follow up with interested learners</small>
                      <b>â†’</b>
                    </button>
                  </div>
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <span className={styles.eyebrow}>RECENT ACTIVITY</span>
                      <h3>Latest events</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => openTab('events')}
                    >
                      View all â†’
                    </button>
                  </div>

                  {events.length ? (
                    <div className={styles.recentList}>
                      {events.slice(0, 5).map((event) => (
                        <article key={event._id} className={styles.recentItem}>
                          <div className={styles.recentDate}>
                            {event.date ? new Date(event.date).getDate() : 'â€”'}
                          </div>
                          <div>
                            <strong>{event.title}</strong>
                            <span>
                              {formatDate(event.date)} Â· {event.venue || 'Venue TBA'}
                            </span>
                          </div>
                          <span className={`${styles.status} ${
                            event.status === 'published'
                              ? styles.published
                              : styles.draft
                          }`}>
                            {event.status || 'draft'}
                          </span>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className={styles.emptyState}>
                      <span>â—·</span>
                      <p>No events have been created yet.</p>
                      <button type="button" onClick={() => openTab('events')}>
                        Create your first event
                      </button>
                    </div>
                  )}
                </section>
              </div>
            </section>
          )}

          {tab === 'events' && (
            <section>
              <div className={styles.sectionIntro}>
                <span className={styles.eyebrow}>EVENT MANAGEMENT</span>
                <h1>Manage your events</h1>
                <p>Create events and manage the events displayed on your website.</p>
              </div>

              <div className={styles.managementGrid}>
                <form onSubmit={submitEvent} className={styles.formPanel}>
                  <div className={styles.formHeading}>
                    <span className={styles.formHeadingIcon}>ï¼‹</span>
                    <div>
                      <h3>Create an event</h3>
                      <p>Enter the details of your new event.</p>
                    </div>
                  </div>

                  <label>Event title</label>
                  <input
                    placeholder="Enter event title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />

                  <label>Event description</label>
                  <textarea
                    placeholder="Tell visitors about this event"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />

                  <div className={styles.formRow}>
                    <div>
                      <label>Event date</label>
                      <input
                        type="date"
                        value={form.date}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                      />
                    </div>
                    <div>
                      <label>Publication status</label>
                      <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                      </select>
                    </div>
                  </div>

                  <label>Venue / location</label>
                  <input
                    placeholder="Enter event venue"
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  />
		
		<div className={styles.uploadBox}>
  <label>Event flyer (optional)</label>

  <p className={styles.fieldHint}>
    Upload your event poster or flyer. Accepted formats: JPG, PNG and WEBP.
    Maximum size: 8 MB.
  </p>

  <input
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={(e) => {
      const file = e.target.files?.[0];

      if (!file) {
        setEventFlyer(null);
        return;
      }

      if (file.size > 8 * 1024 * 1024) {
        setMessage('Flyer image must not exceed 8 MB.');
        e.target.value = '';
        setEventFlyer(null);
        return;
      }

      setMessage('');
      setEventFlyer(file);
    }}
  />

  {eventFlyer && (
    <small className={styles.selectedFile}>
      Selected: {eventFlyer.name}
    </small>
  )}

  {eventFlyerPreview && (
    <div style={{ marginTop: '15px' }}>
      <img
        src={eventFlyerPreview}
        alt="Event flyer preview"
        style={{
          width: '100%',
          maxHeight: '280px',
          objectFit: 'contain',
          borderRadius: '10px',
          border: '1px solid #e5e5e5',
        }}
      />
    </div>
  )}
</div>

                  <button className={styles.primaryButton}>Create event</button>
                  {message && <small className={styles.formMessage}>{message}</small>}
                </form>

                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <span className={styles.eyebrow}>YOUR CONTENT</span>
                      <h3>Existing events ({events.length})</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.refreshButton}
                      onClick={loadEvents}
                    >
                      â†» Refresh
                    </button>
                  </div>

                  {events.length ? (
                    <div className={styles.recordList}>
                    {events.map((event) => (
  <article key={event._id} className={styles.record}>
    <div className={styles.recordMain}>
      <strong>{event.title}</strong>

      <span>
        {formatDate(event.date)} Â· {event.venue || 'Venue TBA'}
      </span>

      <div className={styles.eventActions}>
        {event.status !== 'completed' && (
          <button
            type="button"
            className={styles.eventActionButton}
            onClick={() => updateEventStatus(event, 'completed')}
          >
            Mark completed
          </button>
        )}

        {event.status !== 'cancelled' && (
          <button
            type="button"
            className={styles.eventActionButton}
            onClick={() => updateEventStatus(event, 'cancelled')}
          >
            Cancel event
          </button>
        )}

        {event.status !== 'published' && (
          <button
            type="button"
            className={styles.eventActionButton}
            onClick={() => updateEventStatus(event, 'published')}
          >
            Restore / Publish
          </button>
        )}
      </div>
    </div>

    <span className={`${styles.status} ${
      event.status === 'published'
        ? styles.published
        : styles.draft
    }`}>
      {event.status || 'draft'}
    </span>
  </article>
))}
                    </div>
                  ) : (
                    <div className={styles.emptyState}>
                      <span>â—·</span>
                      <p>No events created yet.</p>
                    </div>
                  )}
                </section>
              </div>
            </section>
          )}

          {tab === 'library' && (
            <section>
              <div className={styles.sectionIntro}>
                <span className={styles.eyebrow}>RESOURCE MANAGEMENT</span>
                <h1>Book library</h1>
                <p>Upload books and manage the resources available to your visitors.</p>
              </div>

              <div className={styles.managementGrid}>
                <form onSubmit={submitBook} className={styles.formPanel}>
                  <div className={styles.formHeading}>
                    <span className={styles.formHeadingIcon}>ï¼‹</span>
                    <div>
                      <h3>Upload a library book</h3>
                      <p>Add a new resource to the public library.</p>
                    </div>
                  </div>

                  <label>Book title</label>
                  <input
                    placeholder="Enter book title"
                    value={bookForm.title}
                    onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                    required
                  />

                  <label>Author</label>
                  <input
                    placeholder="Enter author's name"
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                  />

                  <label>Library category</label>
                  <select
                    value={bookForm.category}
                    onChange={(e) => {
                      const category = libraryCategories.find(
                        (item) => item.name === e.target.value
                      );
                      setBookForm({
                        ...bookForm,
                        category: category.name,
                        subcategory: category.subcategories[0],
                      });
                    }}
                  >
                    {libraryCategories.map((category) => (
                      <option key={category.name} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>

                  <label>Subcategory</label>
                  <select
                    value={bookForm.subcategory}
                    onChange={(e) => setBookForm({
                      ...bookForm,
                      subcategory: e.target.value,
                    })}
                  >
                    {activeCategory?.subcategories.map((topic) => (
                      <option key={topic} value={topic}>{topic}</option>
                    ))}
                  </select>

                  <label>Short description</label>
                  <textarea
                    placeholder="Briefly describe this book"
                    value={bookForm.description}
                    onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
                  />

                  <div className={styles.uploadBox}>
                    <label>Book PDF</label>
                    <p>Choose a PDF file. Maximum file size: 60 MB.</p>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => setBookFile(e.target.files?.[0] || null)}
                      required={!bookForm.fileUrl}
                    />
                    {bookFile && (
                      <small className={styles.selectedFile}>
                        Selected: {bookFile.name}
                      </small>
                    )}
                  </div>

                  <div className={styles.orDivider}><span>OR</span></div>

                  <label>External reading URL</label>
                  <input
                    type="url"
                    placeholder="https://example.com/book.pdf"
                    value={bookForm.fileUrl}
                    onChange={(e) => setBookForm({ ...bookForm, fileUrl: e.target.value })}
                  />

                  <label>Cover image URL (optional)</label>
                  <input
                    type="url"
                    placeholder="https://example.com/cover.jpg"
                    value={bookForm.coverImage}
                    onChange={(e) => setBookForm({ ...bookForm, coverImage: e.target.value })}
                  />

                  <button className={styles.primaryButton}>Publish book</button>
                  {academyMessage && (
                    <small className={styles.formMessage}>{academyMessage}</small>
                  )}
                </form>

                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <span className={styles.eyebrow}>PUBLIC CATALOGUE</span>
                      <h3>Published resources ({books.length})</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.refreshButton}
                      onClick={loadBooks}
                    >
                      â†» Refresh
                    </button>
                  </div>

                  {books.length ? (
                    <div className={styles.recordList}>
                      {books.map((book) => (
                        <article key={book._id} className={styles.record}>
                          <div className={styles.recordMain}>
                            <strong>{book.title}</strong>
                            <span>{book.author || 'Author not specified'}</span>
                            <small>{book.category} Â· {book.subcategory}</small>
                          </div>
                          <button
                            type="button"
                            className={styles.deleteButton}
                            onClick={() => removeBook(book._id)}
                          >
                            Remove
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className={styles.emptyState}>
                      <span>â–¤</span>
                      <p>No books have been added yet.</p>
                    </div>
                  )}
                </section>
              </div>
            </section>
          )}

          {tab === 'courses' && (
            <section>
              <div className={styles.sectionIntro}>
                <span className={styles.eyebrow}>SOAR ACADEMY</span>
                <h1>Academy courses</h1>
                <p>Create courses and organise their lessons for your learners.</p>
              </div>

              <div className={styles.managementGrid}>
                <form onSubmit={submitCourse} className={styles.formPanel}>
                  <div className={styles.formHeading}>
                    <span className={styles.formHeadingIcon}>ï¼‹</span>
                    <div>
                      <h3>{editingCourseId ? 'Edit course' : 'Publish a course'}</h3>
<p>
  {editingCourseId
    ? 'Update course details and learning materials.'
    : 'Build a new learning programme.'}
</p>
                    </div>
                  </div>

                  <label>Course title</label>
                  <input
                    placeholder="Enter course title"
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                    required
                  />

                  <label>Course description</label>
                  <textarea
                    placeholder="Describe what learners will gain"
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                  />

                  <div className={styles.formRow}>
                    <div>
                      <label>Course level</label>
                      <select
                        value={courseForm.level}
                        onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })}
                      >
                        <option>Beginner</option>
                        <option>Beginner to intermediate</option>
                        <option>Intermediate</option>
                        <option>Advanced</option>
                      </select>
                    </div>
                    <div>
                      <label>Duration</label>
                      <input
                        placeholder="e.g. 8 weeks"
                        value={courseForm.duration}
                        onChange={(e) => setCourseForm({ ...courseForm, duration: e.target.value })}
                      />
                    </div>
                  </div>

                  <label>Course lessons</label>
                  <p className={styles.fieldHint}>
                    Add one lesson per line. Separate the title, video URL and
                    resource URL with the | character.
                  </p>
                  <textarea
                    className={styles.lessonTextarea}
                    required
                    placeholder={'HTML basics | https://video-url.com | https://resource-url.com\nCSS foundations | https://video-url.com'}
                    value={courseForm.lessons}
                    onChange={(e) => setCourseForm({ ...courseForm, lessons: e.target.value })}
                  />

                  <button className={styles.primaryButton} type="submit">
  {editingCourseId ? 'Save course changes' : 'Publish course and lessons'}
</button>

{editingCourseId && (
  <button
    type="button"
    className={styles.refreshButton}
    onClick={cancelCourseEditing}
  >
    Cancel editing
  </button>
)}
                  {academyMessage && (
                    <small className={styles.formMessage}>{academyMessage}</small>
                  )}
                </form>

                <section className={styles.panel}>
                  <div className={styles.panelHeading}>
                    <div>
                      <span className={styles.eyebrow}>YOUR PROGRAMMES</span>
                      <h3>Published courses ({courses.length})</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.refreshButton}
                      onClick={loadCourses}
                    >
                      â†» Refresh
                    </button>
                  </div>

                  {courses.length ? (
                    <div className={styles.recordList}>
                      {courses.map((course) => (
  <article key={course._id} className={styles.record}>
    <div className={styles.recordMain}>
      <strong>{course.title}</strong>

      <span>
        {course.level} Â· {course.lessons?.length || 0} lessons
      </span>

      <small>{course.duration || 'Duration TBA'}</small>
<div className={styles.courseActions}>
  <button
    type="button"
    className={styles.refreshButton}
    onClick={() => startEditingCourse(course)}
  >
    Edit course
  </button>

  <button
    type="button"
    className={styles.refreshButton}
    onClick={() => toggleCoursePublication(course)}
  >
    {course.published ? 'Unpublish' : 'Publish'}
  </button>

  <button
    type="button"
    className={styles.refreshButton}
    onClick={() => archiveCourse(course)}
  >
    Archive
  </button>
</div>

<small>
  Status: {course.published ? 'Published' : 'Unpublished / Archived'}
</small>

      <label>Assign Academy tutors</label>

      {tutors.length ? (
        <div>
          {tutors.map((tutor) => (
            <label key={tutor._id}>
              <input
                type="checkbox"
                checked={
                  (courseTutorSelections[course._id] || []).includes(
                    tutor._id
                  )
                }
                onChange={(event) => {
                  const current =
                    courseTutorSelections[course._id] || [];

                  setCourseTutorSelections((previous) => ({
                    ...previous,
                    [course._id]: event.target.checked
                      ? [...current, tutor._id]
                      : current.filter((id) => id !== tutor._id),
                  }));
                }}
              />

              {tutor.firstName} {tutor.lastName}
              <small> ({tutor.email})</small>
            </label>
          ))}
        </div>
      ) : (
        <small>No Academy tutors registered yet. Assign the tutor role under User Management first.</small>
      )}

      <button
        type="button"
        className={styles.primaryButton}
        disabled={savingTutorCourse === course._id}
        onClick={() => saveCourseTutors(course._id)}
      >
        {savingTutorCourse === course._id
          ? 'Saving assignments...'
          : 'Save tutor assignments'}
      </button>
    </div>
  </article>
))}
                    </div>
                  ) : (
                    <div className={styles.emptyState}>
                      <span>â—‡</span>
                      <p>No courses published yet.</p>
                    </div>
                  )}
                </section>
              </div>
            </section>
          )}

          {tab === 'academy' && (
            <section>
              <div className={styles.sectionIntro}>
                <span className={styles.eyebrow}>LEARNER MANAGEMENT</span>
                <h1>Academy enrolments</h1>
                <p>Review learner enquiries and keep track of follow-up progress.</p>

              </div>

              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <div>
                    <span className={styles.eyebrow}>SOAR ACADEMY</span>
                    <h3>Enrolment enquiries ({enrollments.length})</h3>
                  </div>
                  <button
                    type="button"
                    className={styles.refreshButton}
                    onClick={loadEnrollments}
                  >
                    â†» Refresh
                  </button>
                </div>

                {academyMessage && (
                  <div className={styles.inlineNotice}>{academyMessage}</div>
                )}

                {enrollments.length ? (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Learner</th>
                          <th>Course</th>
                          <th>Contact</th>
                          <th>Experience / Goals</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enrollments.map((enrollment) => (
                          <tr key={enrollment._id}>
                            <td>
                              <strong>{enrollment.fullName}</strong>
                              <small>{enrollment.user?.email || 'Email unavailable'}</small>
                            </td>
                            <td>{enrollment.courseTitle}</td>
                            <td>{enrollment.phone || 'Not provided'}</td>
                            <td>
                              <span>{enrollment.experience || 'Not specified'}</span>
                              <small>{enrollment.goals || 'No goal note'}</small>
                            </td>
                            <td>
                              <select
                                className={styles.statusSelect}
                                value={enrollment.status}
                                onChange={(e) => changeEnrollment(
                                  enrollment._id,
                                  e.target.value
                                )}
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="enrolled">Enrolled</option>
                                <option value="closed">Closed</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className={styles.emptyState}>
                    <span>â™™</span>
                    <p>No Academy enrolment enquiries yet.</p>
                  </div>
                )}
              </section>
            </section>
          )}
	 {/* REGISTERED USERS MANAGEMENT */}
              {tab === 'users' && <UserManagement />}
		{tab === 'assessments' && <AcademyAssessments />}
		{tab === 'media-upload' && <MediaManager view="upload" />}
    {tab === 'uploaded-media' && <MediaManager view="library" />}
		{tab === 'testimonies' && <TestimonyManager />}

        </div>
      </main>
    </div>
  );
}
