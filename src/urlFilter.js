const DataStore = require('./dataStore');

const KNOWN_PHISHING_DOMAINS = [
  'grabify.link', 'iplogger.org', 'iplogger.com', 'blasze.tk', 'blasze.com',
  'ps3cfw.com', '2no.co', 'yip.su', 'loveishi.us.to', 'bmwforum.co',
  'leancoding.co', 'progaminglive.ga', 'discordnitro.free.fr',
  'steamcommunnity.com', 'steampowerd.com', 'steamcomunity.com',
  'discordgifts.me', 'discordapp.io', 'discord.gg.com', 'nitro.discord.gift',
  'discrord.com', 'dlscord.com', 'disc0rd.com', 'discörd.com',
  'free-nitro.ru', 'discord-nitro.ru', 'nitro.gift', 'discordnïtro.com',
  'freegift.rs', 'freegiftcard.us', 'freerobux.me', 'freerobux.live',
  'bit.ly/freedisc', 'gift-nitro.com', 'discord-gift.site',
  'steamgift.one', 'steam-trade.site', 'steamtrade.pw',
  'paypal-secure.com', 'paypal-support.com', 'paypal.security-update.com',
  'account-verify.net', 'login-secure.com', 'verify-account.net',
  'grabify.icu', 'ipgrabber.ru', 'ipgraber.ru', 'ipgrabs.com',
  'maper.info', 'loveisher.com', 'yourip.info', 'yourip.me',
  'freestuff.gg', 'sussy.gg', 'easternitro.com',
];

const SUSPICIOUS_TLDS = [
  '.tk', '.ml', '.ga', '.cf', '.gq', '.pw', '.top', '.xyz', '.club',
  '.icu', '.monster', '.work', '.date', '.click', '.download', '.stream',
];

const IP_LOGGER_PATTERNS = [
  /grabify/i, /iplogger/i, /ipgrab/i, /blasze/i, /loveishi/i,
  /2no\.co/i, /yip\.su/i, /maper\.info/i, /yourip\./i,
  /iptracker/i, /trackip/i, /getip\./i, /logip\./i,
];

const TOKEN_GRABBER_PATTERNS = [
  /token\s*grab/i, /steal\s*token/i, /rat\s*exe/i,
  /\.exe\b/i, /\.bat\b/i, /\.cmd\b/i, /\.scr\b/i, /\.vbs\b/i,
  /discord[._-]?(token|nitro|gift)[._-]?grab/i,
  /free\s*nitro\s*generator/i, /robux\s*generator/i,
  /account\s*generator/i, /cookie\s*grab/i,
];

const WEBHOOK_PATTERN = /discord(app)?\.com\/api\/webhooks\//i;

const URL_REGEX = /https?:\/\/(?:www\.)?([^\s/$.?#].[^\s]*)/gi;

const INVITE_REGEX = /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/([a-zA-Z0-9-]+)/gi;

const SUSPICIOUS_NITRO_PATTERNS = [
  /free\s*nitro/i, /discord\s*nitro\s*free/i, /get\s*nitro\s*free/i,
  /nitro\s*airdrop/i, /claim\s*nitro/i, /nitro\s*generator/i,
];

function extractUrls(text) {
  const urls = [];
  let match;
  const regex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  while ((match = regex.exec(text)) !== null) {
    urls.push(match[0]);
  }
  return urls;
}

function extractDomain(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

function checkUrl(url, whitelist = []) {
  const domain = extractDomain(url);
  if (!domain) return null;

  if (whitelist.some(w => domain === w || domain.endsWith('.' + w))) return null;

  if (KNOWN_PHISHING_DOMAINS.some(d => domain === d || domain.endsWith('.' + d))) {
    return { type: 'phishing', reason: `Bilinen zararlı domain: \`${domain}\``, severity: 'critical' };
  }

  for (const pattern of IP_LOGGER_PATTERNS) {
    if (pattern.test(domain)) {
      return { type: 'ip_logger', reason: `IP kaydedici tespit edildi: \`${domain}\``, severity: 'high' };
    }
  }

  if (WEBHOOK_PATTERN.test(url)) {
    return { type: 'webhook', reason: 'Discord webhook URL\'si paylaşıldı', severity: 'high' };
  }

  for (const tld of SUSPICIOUS_TLDS) {
    if (domain.endsWith(tld)) {
      return { type: 'suspicious_tld', reason: `Şüpheli domain uzantısı: \`${domain}\``, severity: 'medium' };
    }
  }

  return null;
}

function checkMessage(content, whitelist = []) {
  const results = [];

  for (const pattern of TOKEN_GRABBER_PATTERNS) {
    if (pattern.test(content)) {
      results.push({ type: 'token_grabber', reason: 'Token çalıcı içerik tespit edildi', severity: 'critical' });
      break;
    }
  }

  for (const pattern of SUSPICIOUS_NITRO_PATTERNS) {
    if (pattern.test(content)) {
      results.push({ type: 'nitro_scam', reason: 'Sahte Nitro dolandırıcılığı tespit edildi', severity: 'high' });
      break;
    }
  }

  const urls = extractUrls(content);
  for (const url of urls) {
    const urlResult = checkUrl(url, whitelist);
    if (urlResult) {
      results.push({ ...urlResult, url });
    }
  }

  return results;
}

function getSeverityEmoji(severity) {
  switch (severity) {
    case 'critical': return '🚨';
    case 'high': return '⛔';
    case 'medium': return '⚠️';
    default: return '❕';
  }
}

module.exports = { checkMessage, checkUrl, extractUrls, extractDomain, getSeverityEmoji, KNOWN_PHISHING_DOMAINS };
