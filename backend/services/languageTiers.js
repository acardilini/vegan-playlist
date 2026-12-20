// Language review tiers (Songs > Language > Review languages). Pure: decides which list a song's detected-language
// suggestion belongs on, from facts the analysis project wrote. Nothing here reads the database or any lyric text.
//
//   english  exactly ["English"], HIGH confidence, from the lyric analysis (the safe bulk list)
//   other    HIGH confidence from the lyric analysis, any other language or more than one
//   low      anything short of that: lower or missing confidence, an audio-transcript source, or no language at all
const TIERS = ['english', 'other', 'low'];
const MAX_LANGUAGE_SAVES = 300;

function tierOf({ languages, confidence, source } = {}) {
  const list = Array.isArray(languages) ? languages.map((l) => String(l).trim()).filter(Boolean) : [];
  if (source !== 'analysis' || confidence !== 'HIGH' || list.length === 0) return 'low';
  return list.length === 1 && list[0].toLowerCase() === 'english' ? 'english' : 'other';
}

module.exports = { TIERS, MAX_LANGUAGE_SAVES, tierOf };
