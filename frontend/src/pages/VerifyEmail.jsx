
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import styles from './Auth.module.css';

export default function VerifyEmail() {
  const { token } = useParams();
  const navigate = useNavigate();
  const getCourseReturnUrl = () => {
  try {
    const savedCourse = JSON.parse(
      localStorage.getItem('soar_selected_course') || 'null'
    );

    if (savedCourse?.courseId || savedCourse?.courseTitle) {
      return `/account?mode=login&courseId=${encodeURIComponent(savedCourse.courseId || '')}&courseTitle=${encodeURIComponent(savedCourse.courseTitle || '')}`;
    }
  } catch {
    // Continue to the normal login page if saved course data is unavailable.
  }

  return '/account';
};

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleVerification() {
    setError('');
    setMessage('');

    try {
      setBusy(true);

      const response = await api.post(
        `/auth/verify-email/${token}`
      );

      setMessage(
        response.data.message ||
        'Your email has been verified successfully. You can now sign in.'
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to verify your email. The link may have expired or already been used.'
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
              Verify Your Email Address
            </h1>

            <p className={styles.recoveryDescription}>
              Thank you for joining UpperRoom SOAR.
              Verify your email address to activate your account
              and gain access to the platform.
            </p>

            {message ? (
              <div className={styles.recoverySuccess} role="status">
                {message}

                <button
                  type="button"
                  className={styles.backToLogin}
                  onClick={() => navigate(getCourseReturnUrl())}
                >
                  Return to Login
                </button>
              </div>
            ) : (
              <>
                {error && (
                  <div className={styles.error} role="alert">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  className={styles.submit}
                  onClick={handleVerification}
                  disabled={busy}
                >
                  {busy ? 'Verifying...' : 'Verify Email Address'}
                </button>

                <button
                  type="button"
                  className={styles.backToLogin}
                  onClick={() => navigate(getCourseReturnUrl())}
                >
                  Back to Login
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
