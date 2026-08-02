const fs = require('fs');
const path = require('path');

const HISTORY_FILE = path.join(__dirname, '..', 'data', 'history.json');

function load() {
  if (!fs.existsSync(HISTORY_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
  } catch (e) {
    return [];
  }
}

function addEntry(entry) {
  const history = load();
  history.unshift({ ...entry, playedAt: new Date().toISOString() });
  // On garde les 100 dernières parties
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history.slice(0, 100), null, 2), 'utf-8');
}

function list() {
  return load();
}

module.exports = { addEntry, list };
