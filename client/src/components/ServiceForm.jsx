import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

// "Add service" form. The page passes:
//   onSubmit(data)  -> creates the service, throws the server error on failure
//   error           -> the error to display (shown above the fields)
// A blank interval is omitted from the request so the server default (60s)
// applies; anything typed goes through Number() and the server validates
// the 30–3600 range, returning messages we display verbatim.
export default function ServiceForm({ onSubmit, error, submitting }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [intervalSeconds, setIntervalSeconds] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const data = { name: name.trim(), url: url.trim() };
    if (intervalSeconds.trim() !== '') {
      data.intervalSeconds = Number(intervalSeconds);
    }
    const succeeded = await onSubmit(data);
    if (succeeded) {
      setName('');
      setUrl('');
      setIntervalSeconds('');
    }
  }

  return (
    <form className="service-form" onSubmit={handleSubmit} noValidate>
      <h2>Add service</h2>

      <ErrorMessage error={error} />

      <div className="form-row">
        <label htmlFor="service-name">Name</label>
        <input
          id="service-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="My API"
          required
        />
      </div>

      <div className="form-row">
        <label htmlFor="service-url">URL</label>
        <input
          id="service-url"
          type="text"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          required
        />
      </div>

      <div className="form-row">
        <label htmlFor="service-interval">Check every (seconds, 30–3600)</label>
        <input
          id="service-interval"
          type="number"
          min="30"
          max="3600"
          step="1"
          value={intervalSeconds}
          onChange={(event) => setIntervalSeconds(event.target.value)}
          placeholder="60"
        />
      </div>

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? 'Adding…' : 'Add service'}
      </button>
    </form>
  );
}
