
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import styles from './Auth.module.css';


function EyeIcon({ visible }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.1-2.3 3.1" />
          <path d="M6.2 6.2C3.9 7.6 2.8 9.7 2.5 12c1 2.5 4.5 7 9.5 7 1.4 0 2.7-.4 3.8-1" />
        </>
      ) : (
        <>
          <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export default function Auth() {
  const [searchParams] = useSearchParams();
  const savedCourse = (() => {
  try {
    return JSON.parse(
      localStorage.getItem('soar_selected_course') || 'null'
    );
  } catch {
    return null;
  }
})();

const courseId =
  searchParams.get('courseId') || savedCourse?.courseId || '';

const courseTitle =
  searchParams.get('courseTitle') || savedCourse?.courseTitle || '';
  const [mode, setMode] = useState(
  searchParams.get('mode') === 'register' ? 'register' : 'login'
);
useEffect(() => {
  if (courseId || courseTitle) {
    localStorage.setItem(
      'soar_selected_course',
      JSON.stringify({ courseId, courseTitle })
    );
  }
},[courseId, courseTitle]);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    accountType: 'attendee',
  });

  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState('');
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  const { login, register } = useAuth();
  const navigate = useNavigate();

    const passwordChecks = {
    length: form.password.length >= 8,
    lowercase: /[a-z]/.test(form.password),
    uppercase: /[A-Z]/.test(form.password),
    number: /\d/.test(form.password),
    special: /[^A-Za-z0-9\s]/.test(form.password),
  };

  const passwordScore = Object.values(passwordChecks).filter(Boolean).length;

  const passwordStrength = !form.password
    ? ''
    : passwordScore <= 2
      ? 'Weak'
      : passwordScore <= 4
        ? 'Medium'
        : 'Strong';

  const change = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setRegistrationMessage('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setRegistrationEmail('');
    setResendMessage('');
    setVerificationRequired(false);
  };

  async function requestPasswordReset(event) {
  event.preventDefault();
  setForgotError('');
  setForgotMessage('');

  if (!form.email.trim()) {
    setForgotError('Please enter your email address.');
    return;
  }

  try {
    setBusy(true);

    const response = await api.post('/auth/forgot-password', {
      email: form.email.trim(),
    });

    setForgotMessage(
      response.data.message ||
      'If an account exists with that email, a password reset link has been sent.'
    );
  } catch (err) {
    setForgotError(
      err.response?.data?.message ||
      'Unable to process your request. Please try again.'
    );
  } finally {
    setBusy(false);
  }
}

  async function resendVerificationEmail() {
    setResendMessage('');
    setError('');

    try {
      setBusy(true);

      const response = await api.post('/auth/resend-verification', {
        email: registrationEmail || form.email.trim(),
      });

      setResendMessage(
        response.data.message ||
        'If an unverified account exists, a new verification link will be sent.'
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to resend the verification email. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    setError('');
    setRegistrationMessage('');

    if (mode === 'register') {
      if (form.password !== confirmPassword) {
        setError('Your passwords do not match. Please check and try again.');
        return;
      }

      if (form.password.length < 8) {
        setError('Your password must contain at least 8 characters.');
        return;
      }
    }

    setBusy(true);

    try {
      if (mode === 'login') {
        const signedInUser = await login({
          email: form.email,
          password: form.password,
        });

if (signedInUser?.role === 'admin') {
  navigate('/admin', { replace: true });
} else if (signedInUser?.role === 'tutor') {
  navigate('/tutor', { replace: true });
} else if (courseId || courseTitle) {
  navigate(
    `/academy?courseId=${encodeURIComponent(courseId || '')}&courseTitle=${encodeURIComponent(courseTitle || '')}`,
    { replace: true }
  );
} else {
  navigate('/dashboard', { replace: true });
}
      } else {
        const result = await register(form);

        setRegistrationEmail(form.email.trim());
        setRegistrationMessage(
          result.message ||
          'Your account has been created. Please check your email to verify your address before signing in.'
        );
      }
    } catch (err) {
      const errorMessage =
        err.response?.data?.message ||
        'Unable to continue. Check your details and try again.';

      if (
        mode === 'login' &&
        err.response?.status === 403 &&
        errorMessage.toLowerCase().includes('verify your email')
      ) {
        setVerificationRequired(true);
      } else {
        setVerificationRequired(false);
      }

      setError(errorMessage);
    } finally {
      setBusy(false);
    }
  }


  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-label="Welcome to Upper Room">
        <div className={styles.heroInner}>
          <span className={styles.heroEyebrow}>UPPER ROOM SOAR SUMMIT</span>
          <h1>Welcome to Upper Room</h1>
          <p>Arise into all you were created to become.</p>
        </div>
      </section>

      <section className={styles.authArea}>
        <div className={styles.authCard}>

<div className={styles.panel}>
  {showForgotPassword ? (
    <>
      <div className={styles.formHeading}>
        <span className={styles.sectionEyebrow}>ACCOUNT RECOVERY</span>
        <h2>Forgot your password?</h2>
        <p className={styles.intro}>
          Enter the email address associated with your account.
          We'll send you a secure link to reset your password.
        </p>
      </div>

      {forgotMessage ? (
        <div className={styles.recoverySuccess} role="status">
          {forgotMessage}
          <button
            type="button"
            className={styles.backToLogin}
            onClick={() => {
              setShowForgotPassword(false);
              setForgotMessage('');
              setForgotError('');
              setError('');
            }}
          >
            Return to Login
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={requestPasswordReset}>
          <div className={styles.field}>
            <label htmlFor="recoveryEmail">Email address</label>
            <input
              id="recoveryEmail"
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              placeholder="Enter your registered email"
              autoComplete="email"
              required
            />
          </div>

          {forgotError && (
            <div className={styles.error} role="alert">
              {forgotError}
            </div>
          )}

          <button className={styles.submit} type="submit" disabled={busy}>
            {busy ? 'Sending Reset Link...' : 'Send Reset Link'}
          </button>

          <button
            type="button"
            className={styles.backToLogin}
            onClick={() => {
              setShowForgotPassword(false);
              setForgotError('');
              setForgotMessage('');
            }}
          >
            Back to Login
          </button>
        </form>
      )}
    </>
  ) : (
    <>
      <div className={styles.formHeading}>
        <span className={styles.sectionEyebrow}>YOUR UPPER ROOM ACCOUNT</span>
        <h2>
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h2>
        <p className={styles.intro}>
          {mode === 'login'
            ? 'Sign in to access your account, events and learning dashboard.'
            : 'Join the Upper Room community and begin your journey.'}
        </p>
      </div>

      {!registrationMessage && (
        <div className={styles.tabs} role="tablist" aria-label="Account access">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={mode === 'login' ? styles.active : ''}
          onClick={() => switchMode('login')}
        >
          Sign in
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={mode === 'register' ? styles.active : ''}
          onClick={() => switchMode('register')}
        >
          Create account
        </button>
      </div>
     )}
      <form className={styles.form} onSubmit={submit}>
        {!registrationMessage && (
          <>
        {mode === 'register' && (
          <>
            <div className={styles.nameRow}>
              <div className={styles.field}>
                <label htmlFor="firstName">First name</label>
                <input
                  id="firstName"
                  name="firstName"
                  placeholder="Enter first name"
                  value={form.firstName}
                  onChange={change}
                  autoComplete="given-name"
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="lastName">Last name</label>
                <input
                  id="lastName"
                  name="lastName"
                  placeholder="Enter last name"
                  value={form.lastName}
                  onChange={change}
                  autoComplete="family-name"
                  required
                />
              </div>
            </div>

            <div className={styles.field}>
  <label>Choose your account type</label>

  <div className={styles.accountTypeGrid}>
    <label
      htmlFor="attendeeAccount"
      className={`${styles.accountTypeCard} ${
        form.accountType === 'attendee'
          ? styles.accountTypeCardActive
          : ''
      }`}
    >
      <input
        id="attendeeAccount"
        className={styles.accountTypeRadio}
        type="radio"
        name="accountType"
        value="attendee"
        checked={form.accountType === 'attendee'}
        onChange={change}
      />

      <span className={styles.accountTypeIcon}>
  <svg
    viewBox="0 0 24 24"
    width="23"
    height="23"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 7v14" />
    <path d="M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 5 5 5 0 0 1 5-5h2a2 2 0 0 1 2 2v13h-4a5 5 0 0 0-5 3 5 5 0 0 0-5-3H3Z" />
  </svg>
</span>

      <span className={styles.accountTypeTitle}>Attendee</span>

      <span className={styles.accountTypeDescription}>
        Access courses, events, learning resources and your Student Portal.
      </span>
    </label>

    <label
      htmlFor="tutorAccount"
      className={`${styles.accountTypeCard} ${
        form.accountType === 'tutor'
          ? styles.accountTypeCardActive
          : ''
      }`}
    >
      <input
        id="tutorAccount"
        className={styles.accountTypeRadio}
        type="radio"
        name="accountType"
        value="tutor"
        checked={form.accountType === 'tutor'}
        onChange={change}
      />

      <span className={styles.accountTypeIcon}>
  <svg
    viewBox="0 0 24 24"
    width="23"
    height="23"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m2 10 10-5 10 5-10 5-10-5Z" />
    <path d="M6 12v5c3.5 3 8.5 3 12 0v-5" />
    <path d="M22 10v6" />
  </svg>
</span>

      <span className={styles.accountTypeTitle}>Tutor</span>

      <span className={styles.accountTypeDescription}>
        Apply to teach, mentor and support students in their learning journey.
      </span>
    </label>
  </div>

  {form.accountType === 'tutor' && (
    <p className={styles.fieldHint}>
      Tutor applications are reviewed by an administrator.
      Tutor access becomes available after approval.
    </p>
  )}
</div>

            <div className={styles.field}>
              <label htmlFor="phone">Phone number</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                placeholder="Enter phone number"
                value={form.phone}
                onChange={change}
                autoComplete="tel"
              />
            </div>
          </>
        )}

        <div className={styles.field}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            name="email"
            placeholder="Enter your email address"
            value={form.email}
            onChange={change}
            autoComplete="email"
            required
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="password">Password</label>
          <div className={styles.passwordWrap}>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'}
              value={form.password}
              onChange={change}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
            />

            <button
              type="button"
              className={styles.eyeButton}
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              <EyeIcon visible={showPassword} />
            </button>
                    </div>

          {mode === 'register' && (
            <div className={styles.passwordStrength} aria-live="polite">
              {form.password && (
                <>
                  <div className={styles.passwordStrengthHeader}>
                    <span>Password strength</span>
                    <strong className={styles[`strength${passwordStrength}`]}>
                      {passwordStrength}
                    </strong>
                  </div>

                  <div className={styles.strengthTrack}>
                    <span
                      className={`${styles.strengthFill} ${styles[`strengthFill${passwordStrength}`]}`}
                    />
                  </div>
                </>
              )}

              <ul className={styles.passwordRequirements}>
                <li className={passwordChecks.length ? styles.requirementMet : ''}>
                  At least 8 characters
                </li>
                <li className={passwordChecks.lowercase ? styles.requirementMet : ''}>
                  A lowercase letter
                </li>
                <li className={passwordChecks.uppercase ? styles.requirementMet : ''}>
                  An uppercase letter
                </li>
                <li className={passwordChecks.number ? styles.requirementMet : ''}>
                  A number
                </li>
                <li className={passwordChecks.special ? styles.requirementMet : ''}>
                  A special character
                </li>
              </ul>
            </div>
                   )}

        </div>

        {mode === 'login' && (
          <div className={styles.forgotPassword}>
            <button
              type="button"
              onClick={() => {
                setShowForgotPassword(true);
                setForgotError('');
                setForgotMessage('');
                setError('');
              }}
            >
              Forgot Password?
            </button>
          </div>
        )}

        {mode === 'register' && (
          <div className={styles.field}>
            <label htmlFor="confirmPassword">Confirm password</label>
            <div className={styles.passwordWrap}>
              <input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Retype your password"
                autoComplete="new-password"
                minLength={8}
                required
              />

              <button
                type="button"
                className={styles.eyeButton}
                onClick={() => setShowConfirmPassword((current) => !current)}
                aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                title={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                <EyeIcon visible={showConfirmPassword} />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

          {verificationRequired && mode === 'login' && (
          <div className={styles.inlineNotice}>
            <p>Your email address must be verified before you can sign in.</p>

            <button
              type="button"
              className={styles.submit}
              onClick={resendVerificationEmail}
              disabled={busy}
            >
              {busy ? 'Sending...' : 'Resend Verification Email'}
            </button>

            {resendMessage && (
              <p role="status">{resendMessage}</p>
            )}
          </div>
        )}
          </>
        )}

        {registrationMessage && (
          <div className={styles.inlineNotice} role="status">
            <p>{registrationMessage}</p>

            <p>
              Verification email address: <strong>{registrationEmail}</strong>
            </p>

            <button
              type="button"
              className={styles.submit}
              onClick={resendVerificationEmail}
              disabled={busy}
            >
              {busy ? 'Sending...' : 'Resend Verification Email'}
            </button>

            {resendMessage && (
              <p role="status">{resendMessage}</p>
            )}

            <button
              type="button"
              className={styles.backToLogin}
              onClick={() => switchMode('login')}
            >
              Return to Login
            </button>
          </div>
        )}

          {!registrationMessage && (
          <button className={styles.submit} type="submit" disabled={busy}>
            {busy
            ? 'Please wait...'
            : mode === 'login'
              ? 'Sign in to your account'
              : 'Create my account'}
        </button>
      )}
      </form>

      <p className={styles.privacyNote}>
        Your information is used to manage your account, event registrations
        and learning experience.
      </p>
    </>
  )}
</div>


          <aside className={styles.brandPanel} aria-label="Upper Room SOAR">
            <div className={styles.brandContent}>
              <span className={styles.brandMark}>SOAR</span>
              <span className={styles.brandRule} />
              <p>Arise into all you were created to become.</p>
              <span className={styles.brandScript}>Ephesians 1:10</span>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
