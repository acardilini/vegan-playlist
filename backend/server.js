require('dotenv').config();
const { createApp } = require('./app');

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

// Visitor suggestions are off unless exactly 'true' (the first hosted launch is read-only; the launcher turns it on locally).
const SUBMISSIONS = process.env.SUBMISSIONS_ENABLED === 'true';

createApp({ admin: ADMIN, submissions: SUBMISSIONS }).listen(PORT, HOST, () => {
  console.log(`Server running on ${HOST}:${PORT}${ADMIN ? ' (admin on)' : ' (admin off)'}`);
});
