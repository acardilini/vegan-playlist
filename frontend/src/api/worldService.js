// The Explore > World payload (see backend/services/world.js).
export async function fetchWorld() {
  const r = await fetch('/api/analytics/world');
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
