import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import styles from '../../pages/AuthSplitLayout.module.css';

interface PasswordInputProps {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hasError?: boolean;
  describedBy?: string;
}

export default function PasswordInput({
  id,
  name,
  value,
  onChange,
  autoComplete,
  hasError = false,
  describedBy,
}: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className={styles.inputWrap}>
      <input
        id={id}
        name={name}
        type={isVisible ? 'text' : 'password'}
        className={`${styles.input} ${styles.inputWithToggle} ${hasError ? styles.inputError : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => {
          if (e.currentTarget.value !== value) onChange(e.currentTarget.value);
        }}
        placeholder="••••••••"
        autoComplete={autoComplete}
        aria-invalid={hasError}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        className={styles.passwordToggle}
        onClick={() => setIsVisible((prev) => !prev)}
        aria-label={isVisible ? 'Hide password' : 'Show password'}
        aria-pressed={isVisible}
        title={isVisible ? 'Hide password' : 'Show password'}
      >
        {isVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </div>
  );
}
