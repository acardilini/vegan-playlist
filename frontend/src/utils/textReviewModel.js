// Pure helpers for the admin Site text page (no DOM, node-tested).
export const DECISIONS = [['ok', 'OK as it is'], ['change', 'Change'], ['cut', 'Cut']];
const LABELS = new Map(DECISIONS);

export function decisionLabel(decision) {
  return LABELS.get(decision) || 'Not decided';
}

export function sectionProgress(section) {
  const total = section.total || 0;
  const reviewed = section.reviewed || 0;
  return { total, reviewed, changes: section.changes || 0, left: total - reviewed, done: total > 0 && reviewed === total };
}

// A stale block (its text changed after the curator reviewed it) comes back as reviewed:false, so it lands under "todo".
export function filterBlocks(blocks, filter) {
  const list = Array.isArray(blocks) ? blocks : [];
  if (filter === 'todo') return list.filter((b) => !b.reviewed);
  if (filter === 'changes') return list.filter((b) => !b.stale && (b.decision === 'change' || b.decision === 'cut'));
  return list;
}

// What the client sends: the block's saved state with a patch on top. Wording only travels with Change.
export function savePayload(block, patch = {}) {
  const merged = { reviewed: block.reviewed, decision: block.decision, edit: block.edit, ...patch };
  const decision = merged.decision || null;
  const edit = decision === 'change' && typeof merged.edit === 'string' ? merged.edit.trim() : null;
  return { reviewed: Boolean(merged.reviewed), decision, edit };
}
