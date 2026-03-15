const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const DataStore = require('./dataStore');

const COLORS = {
  join: 0x57F287,
  leave: 0xED4245,
  ban: 0xFF0000,
  unban: 0x57F287,
  kick: 0xFF6B35,
  warn: 0xFEE75C,
  mute: 0xFF6B35,
  unmute: 0x57F287,
  messageDelete: 0xED4245,
  messageEdit: 0xFEE75C,
  roleCreate: 0x57F287,
  roleDelete: 0xED4245,
  roleUpdate: 0xFEE75C,
  channelCreate: 0x57F287,
  channelDelete: 0xED4245,
  channelUpdate: 0xFEE75C,
  voiceJoin: 0x57F287,
  voiceLeave: 0xED4245,
  voiceMove: 0xFEE75C,
  nicknameChange: 0xFEE75C,
  memberRoleUpdate: 0x5865F2,
  urlBlock: 0xFF0000,
  antiNuke: 0xFF0000,
  antiRaid: 0xFF6B35,
  antiSpam: 0xFEE75C,
  inviteCreate: 0x57F287,
  inviteDelete: 0xED4245,
  info: 0x5865F2,
};

async function getLogChannel(guild) {
  const channelId = DataStore.getLogChannel(guild.id);
  if (!channelId) return null;
  try {
    const channel = await guild.channels.fetch(channelId);
    return channel;
  } catch {
    return null;
  }
}

async function sendLog(guild, embed) {
  const channel = await getLogChannel(guild);
  if (!channel) return;
  try {
    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error('[Logger] Log gönderilemedi:', err.message);
  }
}

function timestamp() {
  return Math.floor(Date.now() / 1000);
}

function footerText() {
  return { text: 'Aztech Güvenlik | Gelişmiş Log Sistemi', iconURL: null };
}

const Logger = {
  async memberJoin(member) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.join)
      .setTitle('📥 Üye Katıldı')
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: '👤 Kullanıcı', value: `${member.user} (${member.user.tag})`, inline: true },
        { name: '🆔 ID', value: member.user.id, inline: true },
        { name: '📅 Hesap Oluşturulma', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '📊 Sunucu Üye Sayısı', value: `${member.guild.memberCount}`, inline: true },
        { name: '🕐 Katılma Zamanı', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(member.guild, embed);
  },

  async memberLeave(member) {
    const roles = member.roles.cache.filter(r => r.id !== member.guild.id).map(r => r.toString()).join(', ') || 'Yok';
    const embed = new EmbedBuilder()
      .setColor(COLORS.leave)
      .setTitle('📤 Üye Ayrıldı')
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: '👤 Kullanıcı', value: `${member.user} (${member.user.tag})`, inline: true },
        { name: '🆔 ID', value: member.user.id, inline: true },
        { name: '📅 Sunucuya Katılma', value: member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Bilinmiyor', inline: true },
        { name: '🎭 Roller', value: roles.length > 1024 ? roles.substring(0, 1020) + '...' : roles },
        { name: '🕐 Ayrılma Zamanı', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(member.guild, embed);
  },

  async memberBan(guild, user) {
    let executor = 'Bilinmiyor';
    let reason = 'Sebep belirtilmedi';
    try {
      const auditLogs = await guild.fetchAuditLogs({ type: AuditLogEvent.MemberBan, limit: 1 });
      const entry = auditLogs.entries.first();
      if (entry && entry.target.id === user.id) {
        executor = entry.executor?.tag || 'Bilinmiyor';
        reason = entry.reason || 'Sebep belirtilmedi';
      }
    } catch {}
    const embed = new EmbedBuilder()
      .setColor(COLORS.ban)
      .setTitle('🔨 Üye Yasaklandı')
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: '👤 Kullanıcı', value: `${user} (${user.tag})`, inline: true },
        { name: '🆔 ID', value: user.id, inline: true },
        { name: '👮 Yetkili', value: executor, inline: true },
        { name: '📋 Sebep', value: reason },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(guild, embed);
  },

  async memberUnban(guild, user) {
    let executor = 'Bilinmiyor';
    try {
      const auditLogs = await guild.fetchAuditLogs({ type: AuditLogEvent.MemberUnban, limit: 1 });
      const entry = auditLogs.entries.first();
      if (entry && entry.target.id === user.id) executor = entry.executor?.tag || 'Bilinmiyor';
    } catch {}
    const embed = new EmbedBuilder()
      .setColor(COLORS.unban)
      .setTitle('✅ Yasak Kaldırıldı')
      .addFields(
        { name: '👤 Kullanıcı', value: `${user} (${user.tag})`, inline: true },
        { name: '🆔 ID', value: user.id, inline: true },
        { name: '👮 Yetkili', value: executor, inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(guild, embed);
  },

  async messageDelete(message) {
    if (!message.guild || message.author?.bot) return;
    const embed = new EmbedBuilder()
      .setColor(COLORS.messageDelete)
      .setTitle('🗑️ Mesaj Silindi')
      .addFields(
        { name: '👤 Yazar', value: `${message.author} (${message.author.tag})`, inline: true },
        { name: '📌 Kanal', value: `${message.channel}`, inline: true },
        { name: '🆔 Mesaj ID', value: message.id, inline: true },
        { name: '📝 İçerik', value: message.content?.substring(0, 1024) || '*[İçerik yok]*' },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    if (message.attachments?.size > 0) {
      embed.addFields({ name: '📎 Ekler', value: message.attachments.map(a => a.url).join('\n').substring(0, 1024) });
    }
    await sendLog(message.guild, embed);
  },

  async messageEdit(oldMessage, newMessage) {
    if (!newMessage.guild || newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;
    const embed = new EmbedBuilder()
      .setColor(COLORS.messageEdit)
      .setTitle('✏️ Mesaj Düzenlendi')
      .setURL(newMessage.url)
      .addFields(
        { name: '👤 Yazar', value: `${newMessage.author} (${newMessage.author.tag})`, inline: true },
        { name: '📌 Kanal', value: `${newMessage.channel}`, inline: true },
        { name: '🆔 Mesaj ID', value: newMessage.id, inline: true },
        { name: '📝 Eski İçerik', value: oldMessage.content?.substring(0, 512) || '*[Bilinmiyor]*' },
        { name: '📝 Yeni İçerik', value: newMessage.content?.substring(0, 512) || '*[Boş]*' },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(newMessage.guild, embed);
  },

  async roleCreate(role) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.roleCreate)
      .setTitle('🎭 Rol Oluşturuldu')
      .addFields(
        { name: '🎭 Rol', value: `${role} (${role.name})`, inline: true },
        { name: '🆔 ID', value: role.id, inline: true },
        { name: '🎨 Renk', value: role.hexColor, inline: true },
        { name: '👑 Mentionlanabilir', value: role.mentionable ? 'Evet' : 'Hayır', inline: true },
        { name: '📌 Hoist', value: role.hoist ? 'Evet' : 'Hayır', inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(role.guild, embed);
  },

  async roleDelete(role) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.roleDelete)
      .setTitle('🗑️ Rol Silindi')
      .addFields(
        { name: '🎭 Rol Adı', value: role.name, inline: true },
        { name: '🆔 ID', value: role.id, inline: true },
        { name: '🎨 Renk', value: role.hexColor, inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(role.guild, embed);
  },

  async roleUpdate(oldRole, newRole) {
    const changes = [];
    if (oldRole.name !== newRole.name) changes.push(`**Ad:** \`${oldRole.name}\` → \`${newRole.name}\``);
    if (oldRole.hexColor !== newRole.hexColor) changes.push(`**Renk:** \`${oldRole.hexColor}\` → \`${newRole.hexColor}\``);
    if (oldRole.hoist !== newRole.hoist) changes.push(`**Hoist:** \`${oldRole.hoist}\` → \`${newRole.hoist}\``);
    if (oldRole.mentionable !== newRole.mentionable) changes.push(`**Mentionlanabilir:** \`${oldRole.mentionable}\` → \`${newRole.mentionable}\``);
    if (changes.length === 0) return;
    const embed = new EmbedBuilder()
      .setColor(COLORS.roleUpdate)
      .setTitle('✏️ Rol Güncellendi')
      .addFields(
        { name: '🎭 Rol', value: `${newRole} (${newRole.name})`, inline: true },
        { name: '🆔 ID', value: newRole.id, inline: true },
        { name: '📋 Değişiklikler', value: changes.join('\n') },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(newRole.guild, embed);
  },

  async channelCreate(channel) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.channelCreate)
      .setTitle('📢 Kanal Oluşturuldu')
      .addFields(
        { name: '📌 Kanal', value: `${channel} (${channel.name})`, inline: true },
        { name: '🆔 ID', value: channel.id, inline: true },
        { name: '📂 Tür', value: channel.type.toString(), inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(channel.guild, embed);
  },

  async channelDelete(channel) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.channelDelete)
      .setTitle('🗑️ Kanal Silindi')
      .addFields(
        { name: '📌 Kanal Adı', value: channel.name, inline: true },
        { name: '🆔 ID', value: channel.id, inline: true },
        { name: '📂 Tür', value: channel.type.toString(), inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(channel.guild, embed);
  },

  async channelUpdate(oldChannel, newChannel) {
    const changes = [];
    if (oldChannel.name !== newChannel.name) changes.push(`**Ad:** \`${oldChannel.name}\` → \`${newChannel.name}\``);
    if (oldChannel.topic !== newChannel.topic) changes.push(`**Konu:** \`${oldChannel.topic || 'Yok'}\` → \`${newChannel.topic || 'Yok'}\``);
    if (oldChannel.nsfw !== newChannel.nsfw) changes.push(`**NSFW:** \`${oldChannel.nsfw}\` → \`${newChannel.nsfw}\``);
    if (changes.length === 0) return;
    const embed = new EmbedBuilder()
      .setColor(COLORS.channelUpdate)
      .setTitle('✏️ Kanal Güncellendi')
      .addFields(
        { name: '📌 Kanal', value: `${newChannel}`, inline: true },
        { name: '🆔 ID', value: newChannel.id, inline: true },
        { name: '📋 Değişiklikler', value: changes.join('\n') },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(newChannel.guild, embed);
  },

  async voiceStateUpdate(oldState, newState) {
    const member = newState.member || oldState.member;
    if (!member) return;
    let title, color;
    let fields = [
      { name: '👤 Kullanıcı', value: `${member.user} (${member.user.tag})`, inline: true },
      { name: '🆔 ID', value: member.user.id, inline: true },
    ];
    if (!oldState.channel && newState.channel) {
      title = '🎤 Ses Kanalına Katıldı';
      color = COLORS.voiceJoin;
      fields.push({ name: '🔊 Kanal', value: `${newState.channel}`, inline: true });
    } else if (oldState.channel && !newState.channel) {
      title = '🔇 Ses Kanalından Ayrıldı';
      color = COLORS.voiceLeave;
      fields.push({ name: '🔊 Kanal', value: `${oldState.channel}`, inline: true });
    } else if (oldState.channel && newState.channel && oldState.channel.id !== newState.channel.id) {
      title = '🔀 Ses Kanalı Değiştirdi';
      color = COLORS.voiceMove;
      fields.push(
        { name: '🔊 Eski Kanal', value: `${oldState.channel}`, inline: true },
        { name: '🔊 Yeni Kanal', value: `${newState.channel}`, inline: true },
      );
    } else { return; }
    fields.push({ name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true });
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(title)
      .addFields(fields)
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(member.guild, embed);
  },

  async memberUpdate(oldMember, newMember) {
    if (oldMember.nickname !== newMember.nickname) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.nicknameChange)
        .setTitle('📝 Takma Ad Değişti')
        .addFields(
          { name: '👤 Kullanıcı', value: `${newMember.user} (${newMember.user.tag})`, inline: true },
          { name: '📝 Eski Takma Ad', value: oldMember.nickname || 'Yok', inline: true },
          { name: '📝 Yeni Takma Ad', value: newMember.nickname || 'Yok', inline: true },
          { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
        )
        .setFooter(footerText())
        .setTimestamp();
      await sendLog(newMember.guild, embed);
    }
    const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
    const removedRoles = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));
    if (addedRoles.size > 0 || removedRoles.size > 0) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.memberRoleUpdate)
        .setTitle('🎭 Üye Rolleri Güncellendi')
        .addFields(
          { name: '👤 Kullanıcı', value: `${newMember.user} (${newMember.user.tag})`, inline: true },
          { name: '🆔 ID', value: newMember.user.id, inline: true },
        )
        .setFooter(footerText())
        .setTimestamp();
      if (addedRoles.size > 0) embed.addFields({ name: '➕ Eklenen Roller', value: addedRoles.map(r => r.toString()).join(', ') });
      if (removedRoles.size > 0) embed.addFields({ name: '➖ Kaldırılan Roller', value: removedRoles.map(r => r.toString()).join(', ') });
      embed.addFields({ name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true });
      await sendLog(newMember.guild, embed);
    }
  },

  async urlBlocked(message, threats) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.urlBlock)
      .setTitle('🔗 Zararlı URL Engellendi')
      .addFields(
        { name: '👤 Gönderen', value: `${message.author} (${message.author.tag})`, inline: true },
        { name: '📌 Kanal', value: `${message.channel}`, inline: true },
        { name: '🆔 Kullanıcı ID', value: message.author.id, inline: true },
        { name: '⚠️ Tehditler', value: threats.map(t => `**${t.type.toUpperCase()}** - ${t.reason}`).join('\n') },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(message.guild, embed);
  },

  async antiNukeAction(guild, action, executor, details) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.antiNuke)
      .setTitle('🛡️ Anti-Nuke Tetiklendi')
      .addFields(
        { name: '⚡ Aksiyon', value: action, inline: true },
        { name: '👤 Yetkili', value: executor?.tag || 'Bilinmiyor', inline: true },
        { name: '📋 Detaylar', value: details },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(guild, embed);
  },

  async antiRaidAction(guild, count, action) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.antiRaid)
      .setTitle('🚨 Anti-Raid Tetiklendi')
      .addFields(
        { name: '👥 Katılan Üye Sayısı', value: `${count}`, inline: true },
        { name: '🛡️ Alınan Aksiyon', value: action, inline: true },
        { name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true },
      )
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(guild, embed);
  },

  async customLog(guild, title, color, fields) {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(title)
      .addFields(fields)
      .addFields({ name: '🕐 Zaman', value: `<t:${timestamp()}:F>`, inline: true })
      .setFooter(footerText())
      .setTimestamp();
    await sendLog(guild, embed);
  },
};

module.exports = Logger;
