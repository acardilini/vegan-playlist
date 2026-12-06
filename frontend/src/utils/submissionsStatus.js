// True only when the server answered { enabled: true }. A failed request, a wrong shape or anything else means
// closed, so a hosted read-only site never shows a form that cannot work.
export function submissionsEnabled(body) {
  return Boolean(body) && typeof body === 'object' && body.enabled === true;
}
