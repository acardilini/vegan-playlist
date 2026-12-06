require('dotenv').config();
const { createApp } = require('./app');

const PORT = process.env.PORT || 5000;

// With the admin on, a missing or short password is a startup error (fixed text: nothing is echoed).
if (process.env.ENABLE_ADMIN === 'true' && (process.env.ADMIN_PASSWORD || '').length < 12) {
  console.error('ENABLE_ADMIN is true but ADMIN_PASSWORD is missing or shorter than 12 characters. Not starting.');
  process.exit(1);
}

createApp({ admin: true }).listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
