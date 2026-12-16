require('dotenv').config();
const { createApp } = require('./app');
const { suggestionsConfigProblem } = require('./routes/suggestions');

const PORT = process.env.PORT || 5000;
// Loopback by default: the PC's admin API is not reachable from the LAN. A hosted environment sets HOST=0.0.0.0.
const HOST = process.env.HOST || '127.0.0.1';
// The admin is off unless exactly 'true'. The curator's launcher sets it; a deployed server never does.
const ADMIN = process.env.ENABLE_ADMIN === 'true';

// With the admin on, a missing or short password is a startup error (fixed text: nothing is echoed).
if (ADMIN && (process.env.ADMIN_PASSWORD || '').length < 12) {
  console.error('ENABLE_ADMIN is true but ADMIN_PASSWORD is missing or shorter than 12 characters. Not starting.');
  process.exit(1);
}

// Visitor suggestions are off unless exactly 'true'. With them on, the Turnstile keys and the form-signing secret
// must be set, or the server does not start (fixed text: nothing is echoed).
const SUGGESTIONS = process.env.SUGGESTIONS_ENABLED === 'true';
if (SUGGESTIONS) {
  const problem = suggestionsConfigProblem(process.env);
  if (problem) { console.error(`${problem} Not starting.`); process.exit(1); }
}

createApp({ admin: ADMIN, suggestions: SUGGESTIONS ? {} : false }).listen(PORT, HOST, () => {
  console.log(`Server running on ${HOST}:${PORT}${ADMIN ? ' (admin on)' : ' (admin off)'}`);
});
