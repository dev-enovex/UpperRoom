
import { useEffect, useState } from 'react';
import SEO from '../components/SEO';
import api from '../services/api';
import styles from './Testimonies.module.css';

const categories = [
  { value: 'all', label: 'All Stories' },
  { value: 'academy', label: 'SOAR Academy' },
  { value: 'mentorship', label: 'Mentorship' },
  { value: 'events', label: 'Events & Summits' },
  { value: 'other', label: 'Other' },
];

const categoryLabels = {
  academy: 'SOAR Academy',
  mentorship: 'Mentorship',
  events: 'Events & Summits',
  other: 'Other',
};

const initialForm = {
  fullName: '',
  email: '',
  category: 'academy',
  programme: '',
  testimony: '',
  consentToPublish: false,
};

export default function Testimonies() {
  const [testimonies, setTestimonies] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadTestimonies() {
      try {
        const response = await api.get('/testimonies/published');
        setTestimonies(response.data.testimonies || []);
      } catch (err) {
        console.error('Unable to load testimonies:', err);
      } finally {
        setLoading(false);
      }
    }

    loadTestimonies();
  }, []);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!form.consentToPublish) {
      setError('Please confirm that you give permission for your testimony to be published.');
      return;
    }

    try {
      setSubmitting(true);

      const response = await api.post('/testimonies', form);

      setMessage(
        response.data.message ||
        'Thank you! Your testimony has been submitted for review.'
      );

      setForm(initialForm);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'We could not submit your testimony. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const filteredTestimonies = testimonies.filter((item) =>
    activeCategory === 'all' || item.category === activeCategory
  );

  return (
    <>
      <SEO
        title="Stories of Transformation | UpperRoom SOAR"
        description="Read stories of transformation from people whose lives have been impacted through UpperRoom SOAR Academy, mentorship, events and summits. Share your testimony."
      />

      <main className={styles.page}>
        <section className={styles.hero}>
          <span className={styles.eyebrow}>TESTIMONIES</span>
          <h1>Stories of <span>Transformation</span></h1>
          <p>
            Every testimony tells a story of God's faithfulness.
            Discover how lives are being encouraged, equipped and
            transformed through UpperRoom SOAR.
          </p>
        </section>

        <section className={styles.stories}>
          <div className={styles.sectionHeading}>
            <span className={styles.eyebrow}>REAL STORIES. REAL IMPACT.</span>
            <h2>Lives Touched, Stories Shared</h2>
            <p>
              These are personal experiences shared by members of our
              community. Each published testimony has been reviewed.
            </p>
          </div>

          <div className={styles.filters}>
            {categories.map((category) => (
              <button
                key={category.value}
                type="button"
                className={
                  activeCategory === category.value ? styles.activeFilter : ''
                }
                onClick={() => setActiveCategory(category.value)}
              >
                {category.label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className={styles.notice}>Loading testimonies...</p>
          ) : filteredTestimonies.length === 0 ? (
            <div className={styles.empty}>
              <h3>Every story matters.</h3>
              <p>
                There are no published testimonies in this category yet.
                You can be among the first to share your experience.
              </p>
            </div>
          ) : (
            <div className={styles.testimonyGrid}>
              {filteredTestimonies.map((item) => (
                <article className={styles.testimonyCard} key={item._id}>
                  <span className={styles.quoteMark}>“</span>
                  <p className={styles.testimonyText}>{item.testimony}</p>
                  <div className={styles.author}>
                    <strong>{item.fullName}</strong>
                    <span>{categoryLabels[item.category] || 'Testimony'}</span>
                    {item.programme && <span>{item.programme}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className={styles.invitation}>
          <span className={styles.eyebrow}>YOUR STORY MATTERS</span>
          <h2>Has UpperRoom SOAR made an impact in your life?</h2>
          <p>
            Whether through the Academy, mentorship, a summit or another
            SOAR experience, we would love to hear your story.
          </p>
          <a href="#share-testimony" className={styles.invitationLink}>
            Share Your Testimony
          </a>
        </section>

        <section className={styles.formSection} id="share-testimony">
          <div className={styles.formHeading}>
            <span className={styles.eyebrow}>SHARE YOUR EXPERIENCE</span>
            <h2>Share Your Testimony</h2>
            <p>
              Tell us what God has done in your life through your
              experience with UpperRoom SOAR.
            </p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label htmlFor="fullName">Full name *</label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                value={form.fullName}
                onChange={handleChange}
                maxLength={100}
                required
                placeholder="Enter your full name"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email address *</label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                maxLength={254}
                required
                placeholder="Enter your email address"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="category">What is your testimony about? *</label>
              <select
                id="category"
                name="category"
                value={form.category}
                onChange={handleChange}
                required
              >
                <option value="academy">SOAR Academy</option>
                <option value="mentorship">Mentorship</option>
                <option value="events">Events & Summits</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="programme">Programme, course or event name</label>
              <input
                id="programme"
                name="programme"
                type="text"
                value={form.programme}
                onChange={handleChange}
                maxLength={160}
                placeholder="e.g. SOAR Summit 2026 or Web Development"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="testimony">Your testimony *</label>
              <textarea
                id="testimony"
                name="testimony"
                value={form.testimony}
                onChange={handleChange}
                minLength={30}
                maxLength={5000}
                rows={8}
                required
                placeholder="Share your experience with us..."
              />
              <small>Minimum 30 characters. Maximum 5,000 characters.</small>
            </div>

            <label className={styles.consent}>
              <input
                type="checkbox"
                name="consentToPublish"
                checked={form.consentToPublish}
                onChange={handleChange}
                required
              />
              <span>
                I give UpperRoom SOAR permission to review and publish
                this testimony on its website. I understand that my
                testimony will only appear publicly after approval.
              </span>
            </label>

            {message && (
              <div className={styles.success} role="status">
                {message}
              </div>
            )}

            {error && (
              <div className={styles.error} role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit Your Testimony'}
            </button>

            <p className={styles.privacy}>
              Your email address is collected for administrative purposes
              and will not be displayed publicly.
            </p>
          </form>
        </section>
      </main>
    </>
  );
}
