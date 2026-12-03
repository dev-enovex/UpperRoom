
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import styles from './Auth.module.css';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (password.length < 8) {
      setError('Your new password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Your passwords do not match.');
      return;
    }

    try {
      setBusy(true);

      const response = await api.post(
        `/auth/reset-password/${token}`,
        { password, confirmPassword }
      );

      setMessage(
        response.data.message || 'Your password has been reset successfully.'
      );

      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to reset your password. The link may have expired or already been used.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.authArea}>
        <div className={styles.authCard}>
          <div className={styles.panel}>
            <p className={styles.eyebrow}>UPPER ROOM SOAR SUMMIT</p>

            <h1 className={styles.formHeading}>
              Create a New Password
            </h1>

            <p className={styles.recoveryDescription}>
              Choose a new secure password for your Upper Room account.
              Your password must contain at least 8 characters.
            </p>

            {message ? (
              <div className={styles.recoverySuccess}>
                {message}
                <button
                  type="button"
                  className={styles.backToLogin}
                  onClick={() => navigate('/account')}
                >
                  Return to Login
                </button>
              </div>
            ) : (
              <form className={styles.form} onSubmit={handleSubmit}>
                <div className={styles.field}>
                  <label htmlFor="new-password">New Password</label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your new password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      className={styles.eyeButton}
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="confirm-new-password">
                    Confirm New Password
                  </label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="confirm-new-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Confirm your new password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      className={styles.eyeButton}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className={styles.error}>{error}</div>
                )}

                <button
                  type="submit"
                  className={styles.submit}
                  disabled={busy}
                >
                  {busy ? 'Resetting Password...' : 'Reset Password'}
                </button>

                <button
                  type="button"
                  className={styles.backToLogin}
                  onClick={() => navigate('/account')}
                >
                  Back to Login
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
