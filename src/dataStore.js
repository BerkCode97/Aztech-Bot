const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readFile(filename) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return {};
  }
}

function writeFile(filename, data) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

const DataStore = {
  getLogChannel(guildId) {
    const data = readFile('log_channels.json');
    return data[guildId] || null;
  },
  setLogChannel(guildId, channelId) {
    const data = readFile('log_channels.json');
    data[guildId] = channelId;
    writeFile('log_channels.json', data);
  },

  getUrlProtection(guildId) {
    const data = readFile('url_protection.json');
    return data[guildId] !== undefined ? data[guildId] : true;
  },
  setUrlProtection(guildId, enabled) {
    const data = readFile('url_protection.json');
    data[guildId] = enabled;
    writeFile('url_protection.json', data);
  },

  getUrlWhitelist(guildId) {
    const data = readFile('url_whitelist.json');
    return data[guildId] || [];
  },
  addUrlWhitelist(guildId, domain) {
    const data = readFile('url_whitelist.json');
    if (!data[guildId]) data[guildId] = [];
    if (!data[guildId].includes(domain)) data[guildId].push(domain);
    writeFile('url_whitelist.json', data);
  },
  removeUrlWhitelist(guildId, domain) {
    const data = readFile('url_whitelist.json');
    if (!data[guildId]) return;
    data[guildId] = data[guildId].filter(d => d !== domain);
    writeFile('url_whitelist.json', data);
  },

  getWarnings(guildId, userId) {
    const data = readFile('warnings.json');
    if (!data[guildId]) return [];
    return data[guildId][userId] || [];
  },
  addWarning(guildId, userId, warning) {
    const data = readFile('warnings.json');
    if (!data[guildId]) data[guildId] = {};
    if (!data[guildId][userId]) data[guildId][userId] = [];
    data[guildId][userId].push(warning);
    writeFile('warnings.json', data);
    return data[guildId][userId].length;
  },
  clearWarnings(guildId, userId) {
    const data = readFile('warnings.json');
    if (!data[guildId]) return;
    data[guildId][userId] = [];
    writeFile('warnings.json', data);
  },

  getGuardSettings(guildId) {
    const data = readFile('guard_settings.json');
    return data[guildId] || {
      antiNuke: true,
      antiRaid: true,
      antiSpam: true,
      antiBotAdd: false,
      massActionThreshold: 5,
      massActionWindow: 10000,
      raidWindow: 30000,
      raidThreshold: 10,
    };
  },
  setGuardSettings(guildId, settings) {
    const data = readFile('guard_settings.json');
    data[guildId] = { ...this.getGuardSettings(guildId), ...settings };
    writeFile('guard_settings.json', data);
  },

  getMutedRole(guildId) {
    const data = readFile('muted_roles.json');
    return data[guildId] || null;
  },
  setMutedRole(guildId, roleId) {
    const data = readFile('muted_roles.json');
    data[guildId] = roleId;
    writeFile('muted_roles.json', data);
  },
};

module.exports = DataStore;
