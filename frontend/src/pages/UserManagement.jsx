
import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import styles from './Admin.module.css';

function formatDate(value) {
  if (!value) return 'Date unavailable';

  return new Date(value).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function UserManagement() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [tutorApplications, setTutorApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalAdmins: 0,
    totalAttendees: 0,
    totalTutors: 0,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [savingId, setSavingId] = useState('');

  async function loadUsers(searchValue = search) {
    setLoading(true);

    try {
      const response = await api.get('/users', {
        params: { search: searchValue },
      });

      setUsers(response.data.users || []);
      setStats(response.data.stats || {
        totalUsers: 0,
        totalAdmins: 0,
        totalAttendees: 0,
	totalTutors: 0,
      });
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to load registered users.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
  loadUsers('');
  loadTutorApplications();
}, []);

async function loadTutorApplications() {
  setApplicationsLoading(true);

  try {
    const response = await api.get('/users/tutor-applications');

    setTutorApplications(response.data.applications || []);
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
      'Unable to load tutor applications.'
    );
  } finally {
    setApplicationsLoading(false);
  }
}

async function reviewTutorApplication(application, decision) {
  const fullName = `${application.firstName} ${application.lastName}`;

  const action = decision === 'approved' ? 'approve' : 'reject';

  const confirmed = window.confirm(
    `Are you sure you want to ${action} ${fullName}'s tutor application?`
  );

  if (!confirmed) return;

  setSavingId(application._id);
  setMessage('');

  try {
    const response = await api.patch(
      `/users/${application._id}/tutor-application`,
      { decision }
    );

    setMessage(response.data.message || 'Application reviewed successfully.');

    await Promise.all([
      loadUsers(),
      loadTutorApplications(),
    ]);
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
      'Unable to review this tutor application.'
    );
  } finally {
    setSavingId('');
  }
}

  async function changeRole(user, nextRole) {
    const action = {
  admin: 'promote this user to administrator',
  tutor: 'assign this user as a tutor',
  attendee: 'change this user to an attendee',
}[nextRole];

    if (!window.confirm(`Are you sure you want to ${action}?`)) {
      return;
    }

    setSavingId(user._id);
    setMessage('');

    try {
      const response = await api.patch(
        `/users/${user._id}/role`,
        { role: nextRole }
      );

      setMessage(response.data.message || 'User role updated.');
      await loadUsers();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to update this user’s role.'
      );
    } finally {
      setSavingId('');
    }
  }

  async function deleteUserAccount(user) {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${user.firstName} ${user.lastName}?\n\n` +
      'Their account will no longer be accessible. Personal details will be anonymised, but existing tickets, orders, payment history and Academy records will be preserved.\n\n' +
      'This action cannot be reversed from this dashboard.'
    );

    if (!confirmed) return;

    setSavingId(user._id);
    setMessage('');

    try {
      const response = await api.delete(`/users/${user._id}`);

      setMessage(
        response.data.message || 'User account deactivated successfully.'
      );

      await loadUsers();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        'Unable to deactivate this account.'
      );
    } finally {
      setSavingId('');
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    loadUsers(search);
  }

  return (
    <section>
      <div className={styles.sectionIntro}>
        <span className={styles.eyebrow}>ACCOUNT MANAGEMENT</span>
        <h1>Registered users</h1>
        <p>
          View your website community, manage administrator access
          and deactivate accounts.
        </p>
      </div>

      {message && (
        <div className={styles.inlineNotice}>
          {message}
        </div>
      )}


<section className={styles.panel}>
  <div className={styles.panelHeading}>
    <div>
      <span className={styles.eyebrow}>TUTOR RECRUITMENT</span>
      <h3>Pending tutor applications</h3>
      <p>
        Review applicants before granting access to the Tutor Portal.
      </p>
    </div>

    <button
      type="button"
      className={styles.refreshButton}
      onClick={loadTutorApplications}
    >
      Refresh
    </button>
  </div>

  {applicationsLoading ? (
    <div className={styles.emptyState}>
      <p>Loading tutor applications...</p>
    </div>
  ) : tutorApplications.length === 0 ? (
    <div className={styles.emptyState}>
      <p>There are no pending tutor applications.</p>
    </div>
  ) : (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Applicant</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Applied</th>
            <th>Decision</th>
          </tr>
        </thead>

        <tbody>
          {tutorApplications.map((application) => {
            const photoBase = (api.defaults.baseURL || '')
              .replace(/\/api\/?$/, '');

            const photoUrl = application.profilePhoto
              ? `${photoBase}${application.profilePhoto}`
              : '';

            return (
              <tr key={application._id}>
                <td>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}>
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={`${application.firstName} ${application.lastName}`}
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '50%',
                          objectFit: 'cover',
                        }}
                      />
                    ) : null}

                    <strong>
                      {application.firstName} {application.lastName}
                    </strong>
                  </div>
                </td>

                <td>{application.email}</td>
                <td>{application.phone || 'Not provided'}</td>
                <td>{formatDate(application.tutorApplicationSubmittedAt)}</td>

                <td>
                  <div className={styles.userActions}>
                    <button
                      type="button"
                      className={styles.promoteButton}
                      disabled={savingId === application._id}
                      onClick={() =>
                        reviewTutorApplication(application, 'approved')
                      }
                    >
                      {savingId === application._id ? 'Please wait...' : 'Approve'}
                    </button>

                    <button
                      type="button"
                      className={styles.demoteButton}
                      disabled={savingId === application._id}
                      onClick={() =>
                        reviewTutorApplication(application, 'rejected')
                      }
                    >
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  )}
</section>


      <div className={styles.userStatsGrid}>
        <article className={styles.userStatCard}>
          <span>Active registered users</span>
          <strong>{stats.totalUsers}</strong>
          <small>Accounts currently active</small>
        </article>

        <article className={styles.userStatCard}>
          <span>Administrators</span>
          <strong>{stats.totalAdmins}</strong>
          <small>Active admin accounts</small>
        </article>

        <article className={styles.userStatCard}>
          <span>Attendees</span>
          <strong>{stats.totalAttendees}</strong>
          <small>Active ordinary accounts</small>
        </article>

	<article className={styles.userStatCard}>
  <span>Academy tutors</span>
  <strong>{stats.totalTutors}</strong>
  <small>Active tutor accounts</small>
</article>

      </div>

      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <span className={styles.eyebrow}>YOUR COMMUNITY</span>
            <h3>All registered accounts</h3>
          </div>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => loadUsers()}
          >
            Refresh
          </button>
        </div>

        <form className={styles.userSearch} onSubmit={handleSearch}>
          <input
            type="search"
            placeholder="Search by name or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <button type="submit" className={styles.primaryButton}>
            Search
          </button>
        </form>

        {loading ? (
          <div className={styles.emptyState}>
            <p>Loading registered users...</p>
          </div>
        ) : users.length ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Registered</th>
                  <th>Role</th>
                  <th>Account status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {users.map((account) => {
                  const isActive = account.isActive !== false;
                  const isCurrentUser =
                    account.email?.toLowerCase() ===
                    currentUser?.email?.toLowerCase();

                  return (
                    <tr key={account._id}>
                      <td>
                        <strong>
                          {account.firstName} {account.lastName}
                        </strong>
                        <small>
                          {account.phone || 'No phone number'}
                        </small>
                      </td>

                      <td>{account.email}</td>

                      <td>{formatDate(account.createdAt)}</td>

                      <td>
                        <span className={
  account.role === 'admin'
    ? styles.adminRole
    : styles.attendeeRole
}>
  {account.role === 'admin'
    ? 'Administrator'
    : account.role === 'tutor'
      ? 'Academy Tutor'
      : 'Attendee'}
</span>
                      </td>

                      <td>
                        <span className={
                          isActive
                            ? styles.attendeeRole
                            : styles.demoteButton
                        }>
                          {isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>

                      <td>
                        {!isActive ? (
                          <span>Account deactivated</span>
                        ) : isCurrentUser ? (
                          <span>Your account</span>
                        ) : (
                          <div className={styles.userActions}>
                            <>
  {account.role !== 'admin' && (
    <button
      type="button"
      className={styles.promoteButton}
      disabled={savingId === account._id}
      onClick={() => changeRole(account, 'admin')}
    >
      Make Admin
    </button>
  )}

  {account.role !== 'tutor' && (
    <button
      type="button"
      className={styles.promoteButton}
      disabled={savingId === account._id}
      onClick={() => changeRole(account, 'tutor')}
    >
      Make Tutor
    </button>
  )}

  {account.role !== 'attendee' && (
    <button
      type="button"
      className={styles.demoteButton}
      disabled={savingId === account._id}
      onClick={() => changeRole(account, 'attendee')}
    >
      Make Attendee
    </button>
  )}
</>

                            <button
                              type="button"
                              className={styles.deleteUserButton}
                              disabled={savingId === account._id}
                              onClick={() =>
                                deleteUserAccount(account)
                              }
                            >
                              {savingId === account._id
                                ? 'Please wait...'
                                : 'Delete Account'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <p>No registered users found.</p>
          </div>
        )}

        <p className={styles.userLimitNote}>
          Showing up to 500 accounts, newest registrations first.
          Deactivated accounts remain visible for record keeping.
        </p>
      </section>
    </section>
  );
}
