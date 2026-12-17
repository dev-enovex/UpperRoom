
import { useEffect, useState } from 'react';
import api from '../services/api';
import styles from './TestimonyManager.module.css';

const categories = {
  academy: 'SOAR Academy',
  mentorship: 'Mentorship',
  events: 'Events & Summits',
  other: 'Other',
};

export default function TestimonyManager() {
  const [testimonies, setTestimonies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [filter, setFilter] = useState('all');
  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState({
  fullName: '',
  category: 'academy',
  programme: '',
  testimony: '',
});
  async function loadTestimonies() {
    try {
      setLoading(true);
      setError('');
      const response = await api.get('/testimonies/admin');
      setTestimonies(response.data.testimonies || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load testimonies.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTestimonies();
  }, []);

  async function updateTestimony(item, changes) {
    try {
      setSavingId(item._id);
      setMessage('');
      setError('');

      const response = await api.patch(
        `/testimonies/${item._id}`,
        changes
      );

      setTestimonies((current) =>
        current.map((entry) =>
          entry._id === item._id
            ? { ...entry, ...changes, ...response.data.testimony,
                _id: entry._id }
            : entry
        )
      );

      setMessage(response.data.message || 'Testimony updated.');
	return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update testimony.');
       return false;
    } finally {
      setSavingId('');
    }
  }

function startEditing(item) {
  setEditingId(item._id);
  setEditForm({
    fullName: item.fullName || '',
    category: item.category || 'academy',
    programme: item.programme || '',
    testimony: item.testimony || '',
  });
  setMessage('');
  setError('');
}

function cancelEditing() {
  setEditingId('');
  setEditForm({
    fullName: '',
    category: 'academy',
    programme: '',
    testimony: '',
  });
}

async function saveEditedTestimony(item) {
  const saved = await updateTestimony(item, editForm);

  if (saved) {
    setEditingId('');
  }
}

  const filteredTestimonies = testimonies.filter((item) =>
    filter === 'all' ? true : item.status === filter
  );

  if (loading) {
    return <section className={styles.container}>Loading testimonies...</section>;
  }

  return (
    <section className={styles.container}>
      <div className={styles.heading}>
        <div>
          <h2>Testimony Manager</h2>
          <p>Review, approve and manage testimonies submitted by visitors.</p>
        </div>
        <button type="button" onClick={loadTestimonies}>
          Refresh
        </button>
      </div>

      {message && <p className={styles.success}>{message}</p>}
      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.filters}>
        {['all', 'pending', 'published', 'rejected'].map((status) => (
          <button
            key={status}
            type="button"
            className={filter === status ? styles.activeFilter : ''}
            onClick={() => setFilter(status)}
          >
            {status === 'all'
              ? 'All'
              : status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {filteredTestimonies.length === 0 ? (
        <div className={styles.empty}>
          <h3>No testimonies found</h3>
          <p>New submissions will appear here for your review.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {filteredTestimonies.map((item) => (
            <article className={styles.item} key={item._id}>
              <div className={styles.itemHeader}>
                <div>
                  <h3>{item.fullName}</h3>
                  <span>{categories[item.category] || 'Other'}</span>
                  {item.programme && <p>{item.programme}</p>}
                </div>
                <span className={`${styles.status} ${styles[item.status]}`}>
                  {item.status}
                </span>
              </div>

              {editingId === item._id ? (
  <div className={styles.editForm}>
    <label>
      Contributor's Name
      <input
        value={editForm.fullName}
        onChange={(event) =>
          setEditForm({ ...editForm, fullName: event.target.value })
        }
        maxLength={100}
        required
      />
    </label>

    <label>
      Category
      <select
        value={editForm.category}
        onChange={(event) =>
          setEditForm({ ...editForm, category: event.target.value })
        }
      >
        <option value="academy">SOAR Academy</option>
        <option value="mentorship">Mentorship</option>
        <option value="events">Events & Summits</option>
        <option value="other">Other</option>
      </select>
    </label>

    <label>
      Programme or Event
      <input
        value={editForm.programme}
        onChange={(event) =>
          setEditForm({ ...editForm, programme: event.target.value })
        }
        maxLength={160}
      />
    </label>

    <label>
      Edit Testimony
      <textarea
        value={editForm.testimony}
        onChange={(event) =>
          setEditForm({ ...editForm, testimony: event.target.value })
        }
        minLength={30}
        maxLength={5000}
        rows={8}
        required
      />
    </label>

    <div className={styles.actions}>
      <button
        type="button"
        disabled={savingId === item._id}
        onClick={() => saveEditedTestimony(item)}
      >
        {savingId === item._id ? 'Saving...' : 'Save Changes'}
      </button>

      <button
        type="button"
        className={styles.reject}
        disabled={savingId === item._id}
        onClick={cancelEditing}
      >
        Cancel
      </button>
    </div>
  </div>
) : (
  <p className={styles.testimony}>{item.testimony}</p>
)}

              <div className={styles.meta}>
                Submitted {new Date(item.createdAt).toLocaleDateString('en-NG')}
              </div>

              <div className={styles.actions}>
		<button
  type="button"
  disabled={savingId === item._id || editingId === item._id}
  onClick={() => startEditing(item)}
>
  Edit Testimony
</button>
                {item.status !== 'published' && (
                  <button
                    type="button"
                    disabled={savingId === item._id}
                    onClick={() => updateTestimony(item, { status: 'published' })}
                  >
                    Approve & Publish
                  </button>
                )}

                {item.status !== 'rejected' && (
                  <button
                    type="button"
                    className={styles.reject}
                    disabled={savingId === item._id}
                    onClick={() => updateTestimony(item, { status: 'rejected' })}
                  >
                    Reject
                  </button>
                )}

                {item.status === 'published' && (
                  <button
                    type="button"
                    className={styles.feature}
                    disabled={savingId === item._id}
                    onClick={() =>
                      updateTestimony(item, { isFeatured: !item.isFeatured })
                    }
                  >
                    {item.isFeatured ? 'Remove from Featured' : 'Feature'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
