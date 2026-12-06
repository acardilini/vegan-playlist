require('dotenv').config();
const { createApp } = require('./app');

const PORT = process.env.PORT || 5000;

createApp({ admin: true }).listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
