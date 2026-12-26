import { useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import PinnateBrand from '../brand/PinnateBrand';
import PasswordInput from './PasswordInput';
import { mapAuthError, validateLoginFields, type LoginFieldErrors } from '../../utils/authValidation';
import styles from '../../pages/AuthSplitLayout.module.css';

export interface LoginFormProps {
  email: string;
  onEmailChange: (value: string) => void;
  onSubmitCredentials: (email: string, password: string) => Promise<void>;
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

export default function LoginForm({
  email,
  onEmailChange,
  onSubmitCredentials,
  headingRef,
}: LoginFormProps) {
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginFieldErrors>({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Browser autofill can fill the input without firing React's onChange.
  // Read the real DOM values so the state and the submit use them.
  const readAutofilledValues = () => {
    const form = formRef.current;
    const emailInput = form?.elements.namedItem('email') as HTMLInputElement | null;
    const passwordInput = form?.elements.namedItem('password') as HTMLInputElement | null;
    const nextEmail = emailInput ? emailInput.value : email;
    const nextPassword = passwordInput ? passwordInput.value : password;
    if (nextEmail !== email) onEmailChange(nextEmail);
    if (nextPassword !== password) setPassword(nextPassword);
    return { email: nextEmail, password: nextPassword };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setServerError('');

    const values = readAutofilledValues();
    const fieldErrors = validateLoginFields(values.email, values.password);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitCredentials(values.email, values.password);
    } catch (err) {
      setServerError(mapAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.formInner}>
      <Link to="/" className={styles.brand} aria-label="Pinnate home">
        <PinnateBrand markSize={34} surface="light" />
      </Link>

      <h1 ref={headingRef} tabIndex={-1} className={styles.heading}>
        Welcome back
      </h1>
      <p className={styles.subline}>Your notes are where you left them.</p>

      {serverError && (
        <div className={styles.bannerError} role="alert">
          {serverError}
        </div>
      )}

      <form ref={formRef} name="login" onSubmit={handleSubmit} className={styles.form} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            onBlur={(e) => {
              if (e.currentTarget.value !== email) onEmailChange(e.currentTarget.value);
            }}
            placeholder="you@example.com"
            autoComplete="username"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
          />
          {errors.email && (
            <span id="login-email-error" className={styles.errorText}>
              {errors.email}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="login-password">
            Password
          </label>
          <PasswordInput
            id="login-password"
            name="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            hasError={Boolean(errors.password)}
            describedBy={errors.password ? 'login-password-error' : undefined}
          />
          {errors.password && (
            <span id="login-password-error" className={styles.errorText}>
              {errors.password}
            </span>
          )}
        </div>

        <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className={styles.switchPrompt}>
        New here?{' '}
        <Link to="/signup" className={styles.switchLink}>
          Create an account
        </Link>
      </p>
    </div>
  );
}
