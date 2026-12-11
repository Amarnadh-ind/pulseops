// The one place that talks to the server. Every other file in api/ uses
// request(), so the server's error shape is read in exactly one place:
//
//   { "error": { "message": "...", "details": [{ "path": "url", "message": "..." }] } }
//
// request() throws an Error with .message, .details and .status attached,
// so components can render server validation errors without knowing HTTP.

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    // fetch only rejects on network problems (server down, DNS, ...).
    throw apiError('Could not reach the server. Is it running on port 5000?', [], 0);
  }

  // 204 No Content (successful DELETE) has an empty body — res.json() would throw.
  if (response.status === 204) {
    return null;
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null; // non-JSON response (e.g. a proxy error page)
  }

  if (!response.ok) {
    const serverError = body?.error;
    throw apiError(
      serverError?.message || `Request failed (${response.status})`,
      serverError?.details || [],
      response.status,
    );
  }

  return body;
}

function apiError(message, details, status) {
  const error = new Error(message);
  error.details = details;
  error.status = status;
  return error;
}

export default request;
