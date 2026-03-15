const { AuditLogEvent, PermissionFlagsBits } = require('discord.js');
const DataStore = require('./dataStore');
const Logger = require('./logger');

const actionTrackers = new Map();

function trackAction(guildId, userId, action, window) {
  const key = `${guildId}:${userId}:${action}`;
  const now = Date.now();
  if (!actionTrackers.has(key)) actionTrackers.set(key, []);
  const tracker = actionTrackers.get(key).filter(t => now - t < window);
  tracker.push(now);
  actionTrackers.set(key, tracker);
  return tracker.length;
}

function resetTracker(guildId, userId, action) {
  const key = `${guildId}:${userId}:${action}`;
  actionTrackers.delete(key);
}

const spamTrackers = new Map();
const raidTrackers = new Map();

const GuardSystem = {
  async checkMassAction(guild, executorId, action, auditType) {
    const settings = DataStore.getGuardSettings(guild.id);
    if (!settings.antiNuke) return false;

    const count = trackAction(guild.id, executorId, action, settings.massActionWindow);
    if (count >= settings.massActionThreshold) {
      resetTracker(guild.id, executorId, action);
      let executor;
      try { executor = await guild.members.fetch(executorId); } catch {}

      const details = `\`${executor?.user?.tag || executorId}\` ${settings.massActionThreshold} saniyede ${count} adet **${action}** gerçekleştirdi. Aksiyon engellendi.`;
      await Logger.antiNukeAction(guild, action, executor?.user, details);

      try {
        if (executor && !executor.user.bot) {
          if (guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
            await guild.members.ban(executorId, { reason: `[Aztech Anti-Nuke] Toplu ${action} tespit edildi` });
          }
        }
      } catch (err) {
        console.error('[GuardSystem] Anti-nuke ban hatası:', err.message);
      }
      return true;
    }
    return false;
  },

  async checkRaid(guild, member) {
    const settings = DataStore.getGuardSettings(guild.id);
    if (!settings.antiRaid) return false;

    const guildId = guild.id;
    const now = Date.now();
    if (!raidTrackers.has(guildId)) raidTrackers.set(guildId, []);
    const tracker = raidTrackers.get(guildId).filter(t => now - t < settings.raidWindow);
    tracker.push(now);
    raidTrackers.set(guildId, tracker);

    if (tracker.length >= settings.raidThreshold) {
      raidTrackers.set(guildId, []);
      await Logger.antiRaidAction(guild, tracker.length, 'Otomatik Sunucu Kilitleme & Yeni Hesap Kickleme');

      try {
        const accountAge = Date.now() - member.user.createdTimestamp;
        const sevenDays = 7 * 24 * 60 * 60 * 1000;
        if (accountAge < sevenDays) {
          await member.kick('[Aztech Anti-Raid] Raid saldırısı tespit edildi - Yeni hesap');
          return true;
        }
      } catch (err) {
        console.error('[GuardSystem] Anti-raid kick hatası:', err.message);
      }
      return true;
    }
    return false;
  },

  async checkSpam(message) {
    const settings = DataStore.getGuardSettings(message.guild.id);
    if (!settings.antiSpam) return false;

    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();
    if (!spamTrackers.has(key)) spamTrackers.set(key, []);
    const tracker = spamTrackers.get(key).filter(t => now - t < 5000);
    tracker.push(now);
    spamTrackers.set(key, tracker);

    if (tracker.length >= 7) {
      spamTrackers.set(key, []);
      try {
        const member = message.member;
        if (member && !member.user.bot) {
          await member.timeout(60 * 1000, '[Aztech Anti-Spam] Spam tespit edildi');
          await Logger.customLog(message.guild, '🚫 Anti-Spam Tetiklendi', 0xFEE75C, [
            { name: '👤 Kullanıcı', value: `${message.author} (${message.author.tag})`, inline: true },
            { name: '📌 Kanal', value: `${message.channel}`, inline: true },
            { name: '⚡ Aksiyon', value: '1 dakika susturuldu', inline: true },
            { name: '📊 Mesaj Sayısı', value: `5 saniyede ${tracker.length} mesaj`, inline: true },
          ]);

          try {
            await message.author.send('⚠️ **Aztech Güvenlik:** Spam tespit edildi! 1 dakika susturuldunuz.');
          } catch {}
          return true;
        }
      } catch (err) {
        console.error('[GuardSystem] Anti-spam timeout hatası:', err.message);
      }
    }
    return false;
  },

  async onChannelDelete(channel) {
    try {
      const auditLogs = await channel.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete, limit: 1 });
      const entry = auditLogs.entries.first();
      if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
      await this.checkMassAction(channel.guild, entry.executor.id, 'Kanal Silme', 10000);
    } catch {}
  },

  async onRoleDelete(role) {
    try {
      const auditLogs = await role.guild.fetchAuditLogs({ type: AuditLogEvent.RoleDelete, limit: 1 });
      const entry = auditLogs.entries.first();
      if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
      await this.checkMassAction(role.guild, entry.executor.id, 'Rol Silme', 10000);
    } catch {}
  },

  async onMemberBan(guild, user) {
    try {
      const auditLogs = await guild.fetchAuditLogs({ type: AuditLogEvent.MemberBan, limit: 1 });
      const entry = auditLogs.entries.first();
      if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
      if (entry.executor.id === guild.client.user.id) return;
      await this.checkMassAction(guild, entry.executor.id, 'Üye Banlama', 10000);
    } catch {}
  },

  async onMemberKick(guild, member) {
    try {
      const auditLogs = await guild.fetchAuditLogs({ type: AuditLogEvent.MemberKick, limit: 1 });
      const entry = auditLogs.entries.first();
      if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
      if (entry.executor.id === guild.client.user.id) return;
      await this.checkMassAction(guild, entry.executor.id, 'Üye Atma', 10000);
    } catch {}
  },
};

module.exports = GuardSystem;
