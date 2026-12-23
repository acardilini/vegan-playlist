// Database connection settings from the environment. Pure, so it can be tested without connecting.
//   DB_SSL=true                  certificate-verified TLS (a hosted database reached over the internet)
//   DB_SSL=private               encrypted but the certificate is NOT checked: only for a hosted private network where the
//                                provider's certificate is self-signed (Render's internal database address)
//   anything else                no TLS (local)
//   DB_STATEMENT_TIMEOUT_MS=n    cancel any statement running longer than n milliseconds (a positive whole number)
function poolConfig(env) {
  const config = {
    user: env.DB_USER,
    host: env.DB_HOST,
    database: env.DB_NAME,
    password: env.DB_PASSWORD,
    port: env.DB_PORT,
  };
  if (env.DB_SSL === 'true') config.ssl = { rejectUnauthorized: true };
  else if (env.DB_SSL === 'private') config.ssl = { rejectUnauthorized: false };
  const ms = env.DB_STATEMENT_TIMEOUT_MS;
  if (typeof ms === 'string' && /^[1-9][0-9]*$/.test(ms)) config.statement_timeout = Number(ms);
  return config;
}

module.exports = { poolConfig };
