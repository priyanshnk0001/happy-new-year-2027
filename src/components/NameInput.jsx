import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

export default function NameInput({ initialValue = '', onSubmit, disabled = false }) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (disabled) return;
    const result = onSubmit(value);
    if (!result?.ok) {
      setError(result?.error || 'Please enter your name to begin.');
    } else {
      setError('');
    }
  };

  return (
    <form className="name-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="visitor-name-input" className="sr-only">
        Enter your name
      </label>
      <div className="name-input-shell">
        <input
          id="visitor-name-input"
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
          maxLength={60}
          disabled={disabled}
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
        <span>Continue</span>
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
