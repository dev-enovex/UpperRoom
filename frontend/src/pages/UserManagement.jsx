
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
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalAdmins: 0,
    totalAttendees: 0,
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
  }, []);

  async function changeRole(user, nextRole) {
    const action = nextRole === 'admin'
      ? 'promote this user to administrator'
      : 'remove administrator access from this user';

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
                            {account.role === 'admin' ? (
                              <button
                                type="button"
                                className={styles.demoteButton}
                                disabled={savingId === account._id}
                                onClick={() =>
                                  changeRole(account, 'attendee')
                                }
                              >
                                Remove Admin
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={styles.promoteButton}
                                disabled={savingId === account._id}
                                onClick={() =>
                                  changeRole(account, 'admin')
                                }
                              >
                                Make Admin
                              </button>
                            )}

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
