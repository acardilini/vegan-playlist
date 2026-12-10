// Lens groupings for the Explore > Data payload, derived from the taxonomy so no frontend file lists taxonomy ids.
// Pure: every function takes the taxonomy as an argument (tests pass synthetic ones).

const ANIMAL_GROUPS = { farmed: 'Farmed Animals', companion: 'Companion & Lab', wildlife: 'Wild & Marine' };
const INDUSTRY_GROUPS = { agri: 'Farming & Slaughter', testing: 'Lab Testing', other_ind: 'Fashion, Hunting & Captivity' };

// Animals the curator reads as companion/lab animals although the taxonomy files them under farmed mammals or wildlife.
const LAB_COMPANION_IDS = ['mice_rats', 'primates', 'rabbits_hares'];

const ANIMAL_SUBS = new Set(['farmed_domesticated', 'wild_marine']);
const INDUSTRY_GROUP_OF = { agriculture: 'agri', testing: 'testing', entertainment: 'other_ind', materials: 'other_ind' };

function animalGroup(t) {
  if (LAB_COMPANION_IDS.includes(t.id)) return 'companion';
  if (t.sub_dimension === 'wild_marine') return 'wildlife';
  if (t.group === 'companions') return 'companion';
  if (t.group === 'mammals' || t.group === 'birds') return 'farmed';
  return null; // a farmed group the taxonomy has added since: left out, never guessed
}

// { [targetId]: { kind: 'animal' | 'industry', group } } for the animal and industry targets only.
function targetGroups(taxonomy) {
  const out = {};
  for (const t of taxonomy.targets || []) {
    if (ANIMAL_SUBS.has(t.sub_dimension)) {
      const group = animalGroup(t);
      if (group) out[t.id] = { kind: 'animal', group };
    } else if (t.sub_dimension === 'exploitative_industries') {
      const group = INDUSTRY_GROUP_OF[t.group];
      if (group) out[t.id] = { kind: 'industry', group };
    }
  }
  return out;
}

function titleCase(id) {
  return String(id).split('_').map(w => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

// { groups: { [themeId]: subDimensionId }, names: { [subDimensionId]: label } }
function themeGroups(taxonomy) {
  const subs = (taxonomy.hierarchy && taxonomy.hierarchy.themes && taxonomy.hierarchy.themes.sub_dimensions) || {};
  const groups = {};
  const names = {};
  for (const t of taxonomy.themes || []) {
    if (!t.sub_dimension) continue;
    groups[t.id] = t.sub_dimension;
    names[t.sub_dimension] = (subs[t.sub_dimension] && subs[t.sub_dimension].label) || titleCase(t.sub_dimension);
  }
  return { groups, names };
}

module.exports = { ANIMAL_GROUPS, INDUSTRY_GROUPS, LAB_COMPANION_IDS, targetGroups, themeGroups };
