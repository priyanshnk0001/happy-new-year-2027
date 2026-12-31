import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

export default function NameInput({ initialValue = '', onSubmit, disabled = false }) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    setValue(initialValue);
    submittedRef.current = false;
  }, [initialValue]);

  useEffect(() => {
    if (!disabled) {
      submittedRef.current = false;
    }
  }, [disabled]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (disabled || submittedRef.current) return;

    // Read directly from the DOM input to avoid any stale React state during fast taps or Enter
    const rawValue = inputRef.current ? inputRef.current.value : value;
    const result = onSubmit(rawValue);

    if (!result?.ok) {
      setError(result?.error || 'Please enter your name to begin.');
      inputRef.current?.focus();
    } else {
      submittedRef.current = true;
      setError('');
      inputRef.current?.blur();
    }
  };

  return (
    <form className="name-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="visitor-name-input" className="sr-only">
        Enter your name
      </label>
      <div className="name-input-shell">
        <input
          ref={inputRef}
          id="visitor-name-input"
          name="visitorName"
          type="text"
          className="name-input"
          placeholder="Enter your name"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError('');
          }}
          autoComplete="given-name"
          enterKeyHint="go"
          maxLength={40}
          readOnly={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'name-input-error' : 'name-input-hint'}
        />
      </div>

      {error ? (
        <p id="name-input-error" className="name-error" role="alert">
          {error}
        </p>
      ) : (
        <p id="name-input-hint" className="intro-hint">
          Your name is only used to personalize this moment — works in any language.
        </p>
      )}

      <button type="submit" className="btn-primary" disabled={disabled}>
        <span>{disabled ? 'Opening...' : 'Continue'}</span>
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
