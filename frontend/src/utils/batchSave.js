// Save for the review screens (languages, countries). The server takes at most 300 items in one request, so the ticked
// items go in blocks and the answers are added up. A failed block stops the run; what earlier blocks saved stays saved.
export const SAVE_BATCH = 300;

// `send(block)` resolves to { saved, skipped } and throws when the request is refused or fails.
// `failed` counts the items not confirmed saved; `answered` counts the blocks that got an answer.
export async function saveInBatches(items, send, size = SAVE_BATCH) {
  const total = { saved: 0, skipped: [], failed: 0, answered: 0 };
  for (let i = 0; i < items.length; i += size) {
    try {
      const answer = await send(items.slice(i, i + size));
      total.saved += answer.saved || 0;
      total.skipped.push(...(answer.skipped || []));
      total.answered += 1;
    } catch {
      total.failed = items.length - i;
      break;
    }
  }
  return total;
}

export function stoppedMessage({ failed, answered }) {
  if (!failed) return '';
  if (!answered) return 'Could not save. Nothing may have been saved; reload to check.';
  return `Saving stopped early: ${failed} may not have been saved. Check the list, then save again.`;
}
