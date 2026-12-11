// Renders an error thrown by api/http.js: the message, plus each server
// detail ("url: ...") as its own line, so validation errors are verbatim.
export default function ErrorMessage({ error }) {
  if (!error) return null;

  const details = Array.isArray(error.details) ? error.details : [];

  return (
    <div className="error-message" role="alert">
      <p className="error-title">{error.message || 'Something went wrong.'}</p>
      {details.length > 0 && (
        <ul className="error-details">
          {details.map((detail, index) => (
            <li key={index}>
              {detail.path ? <strong>{detail.path}: </strong> : null}
              {detail.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
