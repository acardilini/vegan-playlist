// The one list of country names the country review saves: the English region names Intl.DisplayNames gives for every
// two-letter code (the same source the MusicBrainz parse uses), so the later atlas can match them exactly.
const display = new Intl.DisplayNames(['en'], { type: 'region' });

function build() {
  const names = new Set();
  const A = 'A'.charCodeAt(0);
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      if (code === 'ZZ' || code[0] === 'X') continue;
      let name;
      try { name = display.of(code); } catch { continue; }
      if (!name || name === code || name.startsWith('Unknown')) continue;
      names.add(name);
    }
  }
  return Object.freeze([...names].sort((a, b) => a.localeCompare(b)));
}

const COUNTRY_NAMES = build();
const SET = new Set(COUNTRY_NAMES);

const isCountryName = (value) => typeof value === 'string' && SET.has(value);

// A band that has worked in several countries (the curator's call, 2026-12-14). It is a saveable CHOICE, not a country: it is
// not in COUNTRY_NAMES and isCountryName rejects it, so a map or atlas that keys on real countries leaves these artists out
// instead of guessing a place.
const INTERNATIONAL = 'International';
const COUNTRY_CHOICES = Object.freeze([INTERNATIONAL, ...COUNTRY_NAMES]);
const isCountryChoice = (value) => value === INTERNATIONAL || isCountryName(value);

module.exports = { COUNTRY_NAMES, isCountryName, INTERNATIONAL, COUNTRY_CHOICES, isCountryChoice };
