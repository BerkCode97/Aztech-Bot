const {
  Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder,
  EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, Collection,
} = require('discord.js');

const DataStore = require('./src/dataStore');
const Logger = require('./src/logger');
const { checkMessage, getSeverityEmoji, KNOWN_PHISHING_DOMAINS } = require('./src/urlFilter');
const GuardSystem = require('./src/guardSystem');
const { keepAlive } = require('./src/keepalive');

const TOKEN = process.env.DISCORD_TOKEN || process.env.TOKEN;

if (!TOKEN) {
  console.error('[Aztech] HATA: DISCORD_TOKEN veya TOKEN ortam değişkeni bulunamadı!');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember, Partials.User],
});

const COMMANDS = [
  new SlashCommandBuilder()
    .setName('logs-system-setup')
    .setDescription('Log sistemini kurulum kanalına bağlar')
    .addChannelOption(o => o.setName('kanal').setDescription('Log mesajlarının gönderileceği kanal').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('logs-system-kapat')
    .setDescription('Log sistemini devre dışı bırakır')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('yardim')
    .setDescription('Aztech bot komutlarını listeler'),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bir kullanıcıyı sunucudan yasaklar')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Yasaklanacak kullanıcı').setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Yasaklama sebebi').setRequired(false))
    .addIntegerOption(o => o.setName('mesaj-sil').setDescription('Silinecek mesaj gün sayısı (0-7)').setMinValue(0).setMaxValue(7).setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Bir kullanıcının yasağını kaldırır')
    .addStringOption(o => o.setName('kullanıcı-id').setDescription('Yasağı kaldırılacak kullanıcı ID').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Bir kullanıcıyı sunucudan atar')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Atılacak kullanıcı').setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Atma sebebi').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName('sustur')
    .setDescription('Bir kullanıcıyı belirtilen süre susturur (timeout)')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Susturulacak kullanıcı').setRequired(true))
    .addIntegerOption(o => o.setName('süre').setDescription('Susturma süresi (dakika)').setMinValue(1).setMaxValue(40320).setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Susturma sebebi').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('susturma-kaldır')
    .setDescription('Bir kullanıcının susturmasını kaldırır')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Susturması kaldırılacak kullanıcı').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('uyar')
    .setDescription('Bir kullanıcıya uyarı verir')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Uyarılacak kullanıcı').setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Uyarı sebebi').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('uyarılar')
    .setDescription('Bir kullanıcının uyarılarını listeler')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Uyarıları görülecek kullanıcı').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName('uyarı-temizle')
    .setDescription('Bir kullanıcının tüm uyarılarını temizler')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Uyarıları temizlenecek kullanıcı').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('temizle')
    .setDescription('Kanaldan belirtilen sayıda mesajı siler')
    .addIntegerOption(o => o.setName('miktar').setDescription('Silinecek mesaj sayısı (1-100)').setMinValue(1).setMaxValue(100).setRequired(true))
    .addUserOption(o => o.setName('kullanıcı').setDescription('Sadece bu kullanıcının mesajlarını sil').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName('kilitle')
    .setDescription('Belirtilen kanalı kilitler')
    .addChannelOption(o => o.setName('kanal').setDescription('Kilitlenecek kanal (boş = mevcut kanal)').setRequired(false))
    .addStringOption(o => o.setName('sebep').setDescription('Kilitleme sebebi').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('kilit-aç')
    .setDescription('Belirtilen kanalın kilidini açar')
    .addChannelOption(o => o.setName('kanal').setDescription('Kilidi açılacak kanal (boş = mevcut kanal)').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('yavaş-mod')
    .setDescription('Kanalın yavaş mod ayarını değiştirir')
    .addIntegerOption(o => o.setName('saniye').setDescription('Yavaş mod süresi saniye cinsinden (0 = kapalı)').setMinValue(0).setMaxValue(21600).setRequired(true))
    .addChannelOption(o => o.setName('kanal').setDescription('Kanal (boş = mevcut)').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('url-koruma')
    .setDescription('URL koruma sistemini açar veya kapatır')
    .addBooleanOption(o => o.setName('durum').setDescription('Açık mı kapalı mı?').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('whitelist-ekle')
    .setDescription('URL whitelist\'ine domain ekler (bu domain\'ler engellenmez)')
    .addStringOption(o => o.setName('domain').setDescription('Eklenecek domain (örn: youtube.com)').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('whitelist-çıkar')
    .setDescription('URL whitelist\'inden domain çıkarır')
    .addStringOption(o => o.setName('domain').setDescription('Çıkarılacak domain').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('whitelist-listele')
    .setDescription('URL whitelist\'ini gösterir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('guard-ayarları')
    .setDescription('Güvenlik sisteminin ayarlarını gösterir veya değiştirir')
    .addStringOption(o => o.setName('ayar').setDescription('Değiştirilecek ayar').setRequired(false)
      .addChoices(
        { name: 'Anti-Nuke', value: 'antiNuke' },
        { name: 'Anti-Raid', value: 'antiRaid' },
        { name: 'Anti-Spam', value: 'antiSpam' },
      ))
    .addBooleanOption(o => o.setName('değer').setDescription('Yeni değer').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('kullanıcı-bilgi')
    .setDescription('Bir kullanıcı hakkında bilgi gösterir')
    .addUserOption(o => o.setName('kullanıcı').setDescription('Bilgi alınacak kullanıcı (boş = sen)').setRequired(false)),

  new SlashCommandBuilder()
    .setName('sunucu-bilgi')
    .setDescription('Sunucu hakkında bilgi gösterir'),

  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Bot\'un gecikme süresini gösterir'),

  new SlashCommandBuilder()
    .setName('zararlı-domain-listesi')
    .setDescription('Bilinen zararlı ve phishing domainlerin listesini gösterir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
];

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  try {
    console.log('[Aztech] Slash komutları kaydediliyor...');
    await rest.put(Routes.applicationCommands(client.user.id), { body: COMMANDS.map(c => c.toJSON()) });
    console.log('[Aztech] Slash komutları başarıyla kaydedildi.');
  } catch (err) {
    console.error('[Aztech] Komut kaydı hatası:', err);
  }
}

client.once('ready', async () => {
  console.log(`[Aztech] ${client.user.tag} olarak giriş yapıldı!`);
  console.log(`[Aztech] ${client.guilds.cache.size} sunucuda aktif.`);
  client.user.setPresence({
    activities: [{ name: '⚔️ Aztech Güvenlik | /yardim', type: 3 }],
    status: 'online',
  });
  await registerCommands();
});

client.on('guildMemberAdd', async (member) => {
  await GuardSystem.checkRaid(member.guild, member);
  await Logger.memberJoin(member);
});

client.on('guildMemberRemove', async (member) => {
  await Logger.memberLeave(member);
});

client.on('guildBanAdd', async (ban) => {
  await Logger.memberBan(ban.guild, ban.user);
  await GuardSystem.onMemberBan(ban.guild, ban.user);
});

client.on('guildBanRemove', async (ban) => {
  await Logger.memberUnban(ban.guild, ban.user);
});

client.on('messageDelete', async (message) => {
  if (message.partial) return;
  await Logger.messageDelete(message);
});

client.on('messageUpdate', async (oldMessage, newMessage) => {
  if (oldMessage.partial || newMessage.partial) return;
  await Logger.messageEdit(oldMessage, newMessage);
  if (newMessage.author?.bot) return;
  await handleUrlProtection(newMessage);
});

client.on('roleCreate', async (role) => await Logger.roleCreate(role));
client.on('roleDelete', async (role) => {
  await Logger.roleDelete(role);
  await GuardSystem.onRoleDelete(role);
});
client.on('roleUpdate', async (o, n) => await Logger.roleUpdate(o, n));

client.on('channelCreate', async (channel) => {
  if (channel.guild) await Logger.channelCreate(channel);
});
client.on('channelDelete', async (channel) => {
  if (channel.guild) {
    await Logger.channelDelete(channel);
    await GuardSystem.onChannelDelete(channel);
  }
});
client.on('channelUpdate', async (o, n) => {
  if (n.guild) await Logger.channelUpdate(o, n);
});

client.on('voiceStateUpdate', async (o, n) => await Logger.voiceStateUpdate(o, n));

client.on('guildMemberUpdate', async (o, n) => await Logger.memberUpdate(o, n));

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  const spammed = await GuardSystem.checkSpam(message);
  if (spammed) return;
  await handleUrlProtection(message);
});

async function handleUrlProtection(message) {
  const enabled = DataStore.getUrlProtection(message.guild.id);
  if (!enabled) return;
  if (message.member?.permissions.has(PermissionFlagsBits.Administrator)) return;

  const whitelist = DataStore.getUrlWhitelist(message.guild.id);
  const threats = checkMessage(message.content, whitelist);
  if (threats.length === 0) return;

  const critical = threats.some(t => t.severity === 'critical');
  const high = threats.some(t => t.severity === 'high');

  try { await message.delete(); } catch {}

  const threatText = threats.map(t => `${getSeverityEmoji(t.severity)} **${t.reason}**`).join('\n');

  const embed = new EmbedBuilder()
    .setColor(critical ? 0xFF0000 : high ? 0xFF6B35 : 0xFEE75C)
    .setTitle('🔗 Zararlı İçerik Engellendi')
    .setDescription(`${message.author}, zararlı veya şüpheli içerik tespit edildi ve mesajınız silindi.`)
    .addFields({ name: '⚠️ Tespit Edilen Tehditler', value: threatText })
    .setFooter({ text: 'Aztech Güvenlik Sistemi' })
    .setTimestamp();

  try {
    const reply = await message.channel.send({ content: `${message.author}`, embeds: [embed] });
    setTimeout(() => reply.delete().catch(() => {}), 10000);
  } catch {}

  await Logger.urlBlocked(message, threats);

  if (critical) {
    try {
      await message.member.timeout(10 * 60 * 1000, '[Aztech URL Koruması] Kritik zararlı içerik');
      await Logger.customLog(message.guild, '⏱️ Otomatik Susturma', 0xFF0000, [
        { name: '👤 Kullanıcı', value: `${message.author.tag}`, inline: true },
        { name: '⚡ Sebep', value: 'Kritik zararlı URL paylaşımı', inline: true },
        { name: '⏱️ Süre', value: '10 dakika', inline: true },
      ]);
    } catch {}
  }
}

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  try {
    switch (commandName) {
      case 'logs-system-setup': await cmdLogsSetup(interaction); break;
      case 'logs-system-kapat': await cmdLogsKapat(interaction); break;
      case 'yardim': await cmdYardim(interaction); break;
      case 'ban': await cmdBan(interaction); break;
      case 'unban': await cmdUnban(interaction); break;
      case 'kick': await cmdKick(interaction); break;
      case 'sustur': await cmdSustur(interaction); break;
      case 'susturma-kaldır': await cmdSusturmaKaldir(interaction); break;
      case 'uyar': await cmdUyar(interaction); break;
      case 'uyarılar': await cmdUyarilar(interaction); break;
      case 'uyarı-temizle': await cmdUyariTemizle(interaction); break;
      case 'temizle': await cmdTemizle(interaction); break;
      case 'kilitle': await cmdKilitle(interaction); break;
      case 'kilit-aç': await cmdKilitAc(interaction); break;
      case 'yavaş-mod': await cmdYavasMod(interaction); break;
      case 'url-koruma': await cmdUrlKoruma(interaction); break;
      case 'whitelist-ekle': await cmdWhitelistEkle(interaction); break;
      case 'whitelist-çıkar': await cmdWhitelistCikar(interaction); break;
      case 'whitelist-listele': await cmdWhitelistListele(interaction); break;
      case 'guard-ayarları': await cmdGuardAyarlari(interaction); break;
      case 'kullanıcı-bilgi': await cmdKullaniciBilgi(interaction); break;
      case 'sunucu-bilgi': await cmdSunucuBilgi(interaction); break;
      case 'ping': await cmdPing(interaction); break;
      case 'zararlı-domain-listesi': await cmdZararliDomainListesi(interaction); break;
      default:
        await interaction.reply({ content: '❌ Bilinmeyen komut.', ephemeral: true });
    }
  } catch (err) {
    console.error(`[Aztech] Komut hatası (${commandName}):`, err);
    const errMsg = { content: '❌ Komut çalıştırılırken bir hata oluştu.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errMsg).catch(() => {});
    } else {
      await interaction.reply(errMsg).catch(() => {});
    }
  }
});

async function cmdLogsSetup(interaction) {
  const channel = interaction.options.getChannel('kanal') || interaction.channel;
  DataStore.setLogChannel(interaction.guild.id, channel.id);

  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Log Sistemi Kuruldu')
    .setDescription(`Log sistemi başarıyla **${channel}** kanalına bağlandı.`)
    .addFields(
      { name: '📋 Kayıt Edilecek Olaylar', value: [
        '📥 Üye katılımları & ayrılmalar',
        '🔨 Yasaklama & yasak kaldırma',
        '👢 Atma işlemleri',
        '⚠️ Uyarı işlemleri',
        '🗑️ Mesaj silme & düzenleme',
        '🎭 Rol oluşturma, silme & güncelleme',
        '📢 Kanal oluşturma, silme & güncelleme',
        '🎤 Ses kanalı hareketleri',
        '📝 Takma ad değişiklikleri',
        '🔗 Zararlı URL engelleme',
        '🛡️ Anti-Nuke & Anti-Raid tetiklenme',
        '🚫 Anti-Spam tetiklenme',
      ].join('\n') },
      { name: '📌 Log Kanalı', value: `${channel}`, inline: true },
      { name: '🕐 Kurulum Zamanı', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik | Log Sistemi' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });

  await Logger.customLog(interaction.guild, '⚙️ Log Sistemi Kuruldu', 0x57F287, [
    { name: '👮 Kuran Yetkili', value: `${interaction.user} (${interaction.user.tag})`, inline: true },
    { name: '📌 Log Kanalı', value: `${channel}`, inline: true },
  ]);
}

async function cmdLogsKapat(interaction) {
  DataStore.setLogChannel(interaction.guild.id, null);
  await interaction.reply({ content: '✅ Log sistemi devre dışı bırakıldı.', ephemeral: true });
}

async function cmdYardim(interaction) {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('⚔️ Aztech Güvenlik Botu - Komut Listesi')
    .setDescription('Aztech, sunucunuzu korumak için tasarlanmış gelişmiş bir güvenlik botudur.')
    .addFields(
      {
        name: '⚙️ Kurulum Komutları',
        value: [
          '`/logs-system-setup` - Log sistemini kurar',
          '`/logs-system-kapat` - Log sistemini kapatır',
          '`/url-koruma` - URL korumayı açar/kapatır',
          '`/guard-ayarları` - Güvenlik ayarlarını yönetir',
        ].join('\n'),
      },
      {
        name: '🔨 Moderasyon Komutları',
        value: [
          '`/ban` - Kullanıcıyı yasaklar',
          '`/unban` - Yasağı kaldırır',
          '`/kick` - Kullanıcıyı atar',
          '`/sustur` - Kullanıcıyı susturur',
          '`/susturma-kaldır` - Susturmayı kaldırır',
          '`/uyar` - Uyarı verir',
          '`/uyarılar` - Uyarıları listeler',
          '`/uyarı-temizle` - Uyarıları temizler',
          '`/temizle` - Mesajları temizler',
          '`/kilitle` - Kanalı kilitler',
          '`/kilit-aç` - Kanalın kilidini açar',
          '`/yavaş-mod` - Yavaş modu ayarlar',
        ].join('\n'),
      },
      {
        name: '🔗 URL Koruma',
        value: [
          '`/whitelist-ekle` - Whitelist\'e domain ekler',
          '`/whitelist-çıkar` - Whitelist\'ten domain çıkarır',
          '`/whitelist-listele` - Whitelist\'i gösterir',
          '`/zararlı-domain-listesi` - Zararlı domain listesini gösterir',
        ].join('\n'),
      },
      {
        name: '📊 Bilgi Komutları',
        value: [
          '`/kullanıcı-bilgi` - Kullanıcı bilgilerini gösterir',
          '`/sunucu-bilgi` - Sunucu bilgilerini gösterir',
          '`/ping` - Bot gecikmesini gösterir',
          '`/yardim` - Bu menüyü gösterir',
        ].join('\n'),
      },
      {
        name: '🛡️ Otomatik Koruma Sistemleri',
        value: [
          '**Anti-Nuke** - Toplu kanal/rol silme ve ban tespiti',
          '**Anti-Raid** - Toplu katılım tespiti ve engelleme',
          '**Anti-Spam** - Spam mesaj tespiti ve otomatik susturma',
          '**URL Koruması** - Phishing, IP logger, token grabber tespiti',
          '**Gelişmiş Loglama** - 12+ farklı olay kategorisi',
        ].join('\n'),
      },
    )
    .setFooter({ text: 'Aztech Güvenlik | Sunucunuzu Koruyoruz', iconURL: interaction.guild.iconURL({ dynamic: true }) })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function cmdBan(interaction) {
  const target = interaction.options.getMember('kullanıcı');
  const reason = interaction.options.getString('sebep') || 'Sebep belirtilmedi';
  const deleteMessages = interaction.options.getInteger('mesaj-sil') || 0;

  if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
  if (target.id === interaction.user.id) return interaction.reply({ content: '❌ Kendinizi yasaklayamazsınız.', ephemeral: true });
  if (!target.bannable) return interaction.reply({ content: '❌ Bu kullanıcıyı yasaklayamam. Yetkim yetersiz.', ephemeral: true });

  try {
    await target.user.send(`⛔ **Aztech Güvenlik:** **${interaction.guild.name}** sunucusundan yasaklandınız.\n📋 **Sebep:** ${reason}`).catch(() => {});
    await target.ban({ reason: `${interaction.user.tag} tarafından: ${reason}`, deleteMessageSeconds: deleteMessages * 86400 });

    const embed = new EmbedBuilder()
      .setColor(0xFF0000)
      .setTitle('🔨 Kullanıcı Yasaklandı')
      .addFields(
        { name: '👤 Kullanıcı', value: `${target.user.tag} (${target.user.id})`, inline: true },
        { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
        { name: '📋 Sebep', value: reason },
      )
      .setFooter({ text: 'Aztech Güvenlik' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
    await Logger.customLog(interaction.guild, '🔨 Manuel Ban', 0xFF0000, [
      { name: '👤 Kullanıcı', value: `${target.user.tag} (${target.user.id})`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      { name: '📋 Sebep', value: reason },
    ]);
  } catch (err) {
    await interaction.reply({ content: `❌ Yasaklama başarısız: ${err.message}`, ephemeral: true });
  }
}

async function cmdUnban(interaction) {
  const userId = interaction.options.getString('kullanıcı-id');
  try {
    const user = await client.users.fetch(userId);
    await interaction.guild.members.unban(userId, `${interaction.user.tag} tarafından`);
    const embed = new EmbedBuilder()
      .setColor(0x57F287)
      .setTitle('✅ Yasak Kaldırıldı')
      .addFields(
        { name: '👤 Kullanıcı', value: `${user.tag} (${user.id})`, inline: true },
        { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      )
      .setFooter({ text: 'Aztech Güvenlik' })
      .setTimestamp();
    await interaction.reply({ embeds: [embed] });
  } catch (err) {
    await interaction.reply({ content: `❌ Yasak kaldırma başarısız: ${err.message}`, ephemeral: true });
  }
}

async function cmdKick(interaction) {
  const target = interaction.options.getMember('kullanıcı');
  const reason = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

  if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
  if (!target.kickable) return interaction.reply({ content: '❌ Bu kullanıcıyı atamam. Yetkim yetersiz.', ephemeral: true });

  try {
    await target.user.send(`👢 **Aztech Güvenlik:** **${interaction.guild.name}** sunucusundan atıldınız.\n📋 **Sebep:** ${reason}`).catch(() => {});
    await target.kick(`${interaction.user.tag} tarafından: ${reason}`);

    const embed = new EmbedBuilder()
      .setColor(0xFF6B35)
      .setTitle('👢 Kullanıcı Atıldı')
      .addFields(
        { name: '👤 Kullanıcı', value: `${target.user.tag} (${target.user.id})`, inline: true },
        { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
        { name: '📋 Sebep', value: reason },
      )
      .setFooter({ text: 'Aztech Güvenlik' })
      .setTimestamp();
    await interaction.reply({ embeds: [embed] });
    await Logger.customLog(interaction.guild, '👢 Manuel Kick', 0xFF6B35, [
      { name: '👤 Kullanıcı', value: `${target.user.tag} (${target.user.id})`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      { name: '📋 Sebep', value: reason },
    ]);
  } catch (err) {
    await interaction.reply({ content: `❌ Atma başarısız: ${err.message}`, ephemeral: true });
  }
}

async function cmdSustur(interaction) {
  const target = interaction.options.getMember('kullanıcı');
  const dakika = interaction.options.getInteger('süre');
  const reason = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

  if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
  if (!target.moderatable) return interaction.reply({ content: '❌ Bu kullanıcıyı susturamam.', ephemeral: true });

  const ms = dakika * 60 * 1000;
  await target.timeout(ms, `${interaction.user.tag}: ${reason}`);

  const embed = new EmbedBuilder()
    .setColor(0xFF6B35)
    .setTitle('🔇 Kullanıcı Susturuldu')
    .addFields(
      { name: '👤 Kullanıcı', value: `${target.user.tag}`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      { name: '⏱️ Süre', value: `${dakika} dakika`, inline: true },
      { name: '📋 Sebep', value: reason },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed] });
  await Logger.customLog(interaction.guild, '🔇 Manuel Susturma', 0xFF6B35, [
    { name: '👤 Kullanıcı', value: `${target.user.tag} (${target.user.id})`, inline: true },
    { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
    { name: '⏱️ Süre', value: `${dakika} dakika`, inline: true },
    { name: '📋 Sebep', value: reason },
  ]);
}

async function cmdSusturmaKaldir(interaction) {
  const target = interaction.options.getMember('kullanıcı');
  if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
  await target.timeout(null, `${interaction.user.tag} tarafından kaldırıldı`);
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('🔊 Susturma Kaldırıldı')
    .addFields(
      { name: '👤 Kullanıcı', value: `${target.user.tag}`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed] });
}

async function cmdUyar(interaction) {
  const target = interaction.options.getUser('kullanıcı');
  const reason = interaction.options.getString('sebep');

  const warning = {
    reason,
    moderator: interaction.user.tag,
    timestamp: Date.now(),
  };
  const count = DataStore.addWarning(interaction.guild.id, target.id, warning);

  try {
    await target.send(`⚠️ **Aztech Güvenlik:** **${interaction.guild.name}** sunucusunda uyarı aldınız!\n📋 **Sebep:** ${reason}\n🔢 **Toplam Uyarı:** ${count}`);
  } catch {}

  const embed = new EmbedBuilder()
    .setColor(0xFEE75C)
    .setTitle('⚠️ Kullanıcı Uyarıldı')
    .addFields(
      { name: '👤 Kullanıcı', value: `${target.tag} (${target.id})`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      { name: '🔢 Toplam Uyarı', value: `${count}`, inline: true },
      { name: '📋 Sebep', value: reason },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed] });
  await Logger.customLog(interaction.guild, '⚠️ Uyarı Verildi', 0xFEE75C, [
    { name: '👤 Kullanıcı', value: `${target.tag} (${target.id})`, inline: true },
    { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
    { name: '🔢 Uyarı No', value: `${count}`, inline: true },
    { name: '📋 Sebep', value: reason },
  ]);

  if (count >= 3) {
    const member = interaction.guild.members.cache.get(target.id);
    if (member?.moderatable) {
      await member.timeout(60 * 60 * 1000, 'Aztech: 3 uyarı sınırı aşıldı');
      await interaction.followUp({ content: `⚠️ **${target.tag}** 3 uyarı sınırını aştığı için **1 saat** susturuldu.`, ephemeral: false });
    }
  }
}

async function cmdUyarilar(interaction) {
  const target = interaction.options.getUser('kullanıcı');
  const warnings = DataStore.getWarnings(interaction.guild.id, target.id);

  if (warnings.length === 0) {
    return interaction.reply({ content: `✅ **${target.tag}** kullanıcısının hiç uyarısı yok.`, ephemeral: true });
  }

  const embed = new EmbedBuilder()
    .setColor(0xFEE75C)
    .setTitle(`⚠️ ${target.tag} - Uyarı Geçmişi`)
    .setDescription(`Toplam **${warnings.length}** uyarı`)
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();

  warnings.slice(-10).forEach((w, i) => {
    embed.addFields({
      name: `#${i + 1} - ${new Date(w.timestamp).toLocaleDateString('tr-TR')}`,
      value: `📋 **Sebep:** ${w.reason}\n👮 **Yetkili:** ${w.moderator}`,
    });
  });

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function cmdUyariTemizle(interaction) {
  const target = interaction.options.getUser('kullanıcı');
  DataStore.clearWarnings(interaction.guild.id, target.id);
  await interaction.reply({ content: `✅ **${target.tag}** kullanıcısının tüm uyarıları temizlendi.`, ephemeral: true });
  await Logger.customLog(interaction.guild, '🧹 Uyarılar Temizlendi', 0x57F287, [
    { name: '👤 Kullanıcı', value: `${target.tag} (${target.id})`, inline: true },
    { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
  ]);
}

async function cmdTemizle(interaction) {
  const miktar = interaction.options.getInteger('miktar');
  const targetUser = interaction.options.getUser('kullanıcı');

  await interaction.deferReply({ ephemeral: true });

  let messages = await interaction.channel.messages.fetch({ limit: 100 });
  if (targetUser) messages = messages.filter(m => m.author.id === targetUser.id);
  messages = [...messages.values()].slice(0, miktar);

  const chunks = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }

  let deleted = 0;
  for (const chunk of chunks) {
    try {
      const result = await interaction.channel.bulkDelete(chunk, true);
      deleted += result.size;
    } catch {}
  }

  await interaction.editReply({ content: `✅ **${deleted}** mesaj başarıyla silindi.` });
  await Logger.customLog(interaction.guild, '🗑️ Toplu Mesaj Silme', 0xED4245, [
    { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
    { name: '📌 Kanal', value: `${interaction.channel}`, inline: true },
    { name: '📊 Silinen Mesaj', value: `${deleted}`, inline: true },
  ]);
}

async function cmdKilitle(interaction) {
  const channel = interaction.options.getChannel('kanal') || interaction.channel;
  const reason = interaction.options.getString('sebep') || 'Sebep belirtilmedi';
  await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false });
  const embed = new EmbedBuilder()
    .setColor(0xED4245)
    .setTitle('🔒 Kanal Kilitlendi')
    .addFields(
      { name: '📌 Kanal', value: `${channel}`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
      { name: '📋 Sebep', value: reason },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed] });
  await channel.send({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription('🔒 Bu kanal bir yetkili tarafından kilitlendi.').setFooter({ text: 'Aztech Güvenlik' })] });
}

async function cmdKilitAc(interaction) {
  const channel = interaction.options.getChannel('kanal') || interaction.channel;
  await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null });
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('🔓 Kanal Kilidi Açıldı')
    .addFields(
      { name: '📌 Kanal', value: `${channel}`, inline: true },
      { name: '👮 Yetkili', value: `${interaction.user.tag}`, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed] });
  await channel.send({ embeds: [new EmbedBuilder().setColor(0x57F287).setDescription('🔓 Bu kanalın kilidi açıldı.').setFooter({ text: 'Aztech Güvenlik' })] });
}

async function cmdYavasMod(interaction) {
  const saniye = interaction.options.getInteger('saniye');
  const channel = interaction.options.getChannel('kanal') || interaction.channel;
  await channel.setRateLimitPerUser(saniye);
  const msg = saniye === 0 ? '🟢 Yavaş mod kapatıldı.' : `⏱️ Yavaş mod **${saniye} saniye** olarak ayarlandı.`;
  await interaction.reply({ content: msg, ephemeral: true });
}

async function cmdUrlKoruma(interaction) {
  const durum = interaction.options.getBoolean('durum');
  DataStore.setUrlProtection(interaction.guild.id, durum);
  const embed = new EmbedBuilder()
    .setColor(durum ? 0x57F287 : 0xED4245)
    .setTitle(`🔗 URL Koruma ${durum ? 'Açıldı' : 'Kapatıldı'}`)
    .setDescription(durum
      ? '✅ URL koruma sistemi aktif. Zararlı linkler otomatik olarak silinecek.'
      : '⛔ URL koruma sistemi devre dışı.')
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function cmdWhitelistEkle(interaction) {
  const domain = interaction.options.getString('domain').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  DataStore.addUrlWhitelist(interaction.guild.id, domain);
  await interaction.reply({ content: `✅ \`${domain}\` whitelist'e eklendi.`, ephemeral: true });
}

async function cmdWhitelistCikar(interaction) {
  const domain = interaction.options.getString('domain').toLowerCase();
  DataStore.removeUrlWhitelist(interaction.guild.id, domain);
  await interaction.reply({ content: `✅ \`${domain}\` whitelist'ten çıkarıldı.`, ephemeral: true });
}

async function cmdWhitelistListele(interaction) {
  const list = DataStore.getUrlWhitelist(interaction.guild.id);
  if (list.length === 0) return interaction.reply({ content: '📋 Whitelist boş.', ephemeral: true });
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📋 URL Whitelist')
    .setDescription(list.map((d, i) => `${i + 1}. \`${d}\``).join('\n'))
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function cmdGuardAyarlari(interaction) {
  const ayar = interaction.options.getString('ayar');
  const deger = interaction.options.getBoolean('değer');
  const settings = DataStore.getGuardSettings(interaction.guild.id);

  if (ayar && deger !== null) {
    DataStore.setGuardSettings(interaction.guild.id, { [ayar]: deger });
    await interaction.reply({ content: `✅ **${ayar}** ayarı \`${deger}\` olarak güncellendi.`, ephemeral: true });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🛡️ Aztech Guard Sistemi Ayarları')
    .addFields(
      { name: '🛡️ Anti-Nuke', value: settings.antiNuke ? '✅ Aktif' : '❌ Pasif', inline: true },
      { name: '🚨 Anti-Raid', value: settings.antiRaid ? '✅ Aktif' : '❌ Pasif', inline: true },
      { name: '🚫 Anti-Spam', value: settings.antiSpam ? '✅ Aktif' : '❌ Pasif', inline: true },
      { name: '⚡ Toplu Aksiyon Eşiği', value: `${settings.massActionThreshold} aksiyon / ${settings.massActionWindow / 1000}sn`, inline: true },
      { name: '🚪 Raid Eşiği', value: `${settings.raidThreshold} katılım / ${settings.raidWindow / 1000}sn`, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik | Guard Sistemi' })
    .setTimestamp();
  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function cmdKullaniciBilgi(interaction) {
  const user = interaction.options.getUser('kullanıcı') || interaction.user;
  const member = interaction.guild.members.cache.get(user.id);

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle(`👤 ${user.tag}`)
    .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }))
    .addFields(
      { name: '🆔 Kullanıcı ID', value: user.id, inline: true },
      { name: '🤖 Bot Mu?', value: user.bot ? 'Evet' : 'Hayır', inline: true },
      { name: '📅 Hesap Oluşturulma', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: false },
    );

  if (member) {
    const roles = member.roles.cache.filter(r => r.id !== interaction.guild.id).sort((a, b) => b.position - a.position).map(r => r.toString());
    embed.addFields(
      { name: '📅 Sunucuya Katılma', value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`, inline: false },
      { name: '📝 Takma Ad', value: member.nickname || 'Yok', inline: true },
      { name: '🎭 En Yüksek Rol', value: `${member.roles.highest}`, inline: true },
      { name: `🎭 Roller (${roles.length})`, value: roles.slice(0, 20).join(', ') || 'Yok' },
    );
    if (member.isCommunicationDisabled()) {
      embed.addFields({ name: '🔇 Susturma Bitiş', value: `<t:${Math.floor(member.communicationDisabledUntilTimestamp / 1000)}:R>`, inline: true });
    }
  }

  const warnings = DataStore.getWarnings(interaction.guild.id, user.id);
  embed.addFields({ name: '⚠️ Uyarı Sayısı', value: `${warnings.length}`, inline: true });
  embed.setFooter({ text: 'Aztech Güvenlik' }).setTimestamp();
  await interaction.reply({ embeds: [embed] });
}

async function cmdSunucuBilgi(interaction) {
  const guild = interaction.guild;
  await guild.fetch();

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle(`🏰 ${guild.name}`)
    .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }))
    .addFields(
      { name: '🆔 Sunucu ID', value: guild.id, inline: true },
      { name: '👑 Sahip', value: `<@${guild.ownerId}>`, inline: true },
      { name: '📅 Oluşturulma', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F>`, inline: false },
      { name: '👥 Üye Sayısı', value: `${guild.memberCount}`, inline: true },
      { name: '📢 Kanal Sayısı', value: `${guild.channels.cache.size}`, inline: true },
      { name: '🎭 Rol Sayısı', value: `${guild.roles.cache.size}`, inline: true },
      { name: '😀 Emoji Sayısı', value: `${guild.emojis.cache.size}`, inline: true },
      { name: '🚀 Boost Seviyesi', value: `${guild.premiumTier}`, inline: true },
      { name: '🚀 Boost Sayısı', value: `${guild.premiumSubscriptionCount || 0}`, inline: true },
      { name: '🔒 Doğrulama Seviyesi', value: `${guild.verificationLevel}`, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();

  const logChannelId = DataStore.getLogChannel(guild.id);
  const urlProtection = DataStore.getUrlProtection(guild.id);
  embed.addFields(
    { name: '📋 Log Kanalı', value: logChannelId ? `<#${logChannelId}>` : 'Kurulmamış', inline: true },
    { name: '🔗 URL Koruma', value: urlProtection ? '✅ Aktif' : '❌ Pasif', inline: true },
  );

  await interaction.reply({ embeds: [embed] });
}

async function cmdPing(interaction) {
  const sent = await interaction.reply({ content: '📡 Gecikme ölçülüyor...', fetchReply: true });
  const latency = sent.createdTimestamp - interaction.createdTimestamp;
  const wsLatency = client.ws.ping;
  const embed = new EmbedBuilder()
    .setColor(latency < 100 ? 0x57F287 : latency < 300 ? 0xFEE75C : 0xED4245)
    .setTitle('📡 Bot Gecikmesi')
    .addFields(
      { name: '⚡ API Gecikmesi', value: `\`${latency}ms\``, inline: true },
      { name: '💓 WebSocket Gecikmesi', value: `\`${wsLatency}ms\``, inline: true },
    )
    .setFooter({ text: 'Aztech Güvenlik' })
    .setTimestamp();
  await interaction.editReply({ content: null, embeds: [embed] });
}

async function cmdZararliDomainListesi(interaction) {
  const chunks = [];
  for (let i = 0; i < KNOWN_PHISHING_DOMAINS.length; i += 20) {
    chunks.push(KNOWN_PHISHING_DOMAINS.slice(i, i + 20));
  }

  const embed = new EmbedBuilder()
    .setColor(0xED4245)
    .setTitle('⛔ Bilinen Zararlı Domain Listesi')
    .setDescription(`Toplam **${KNOWN_PHISHING_DOMAINS.length}** zararlı domain engelleniyor.\n\n` +
      chunks[0].map(d => `\`${d}\``).join(', ') +
      (chunks.length > 1 ? `\n... ve ${KNOWN_PHISHING_DOMAINS.length - chunks[0].length} tane daha` : ''))
    .addFields(
      { name: '📋 Kategori Türleri', value: 'Phishing, IP Logger, Token Grabber, Nitro Dolandırıcılığı, Steam Dolandırıcılığı, Paypal Dolandırıcılığı' },
    )
    .setFooter({ text: 'Aztech Güvenlik | URL Koruma Sistemi' })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

client.on('error', (err) => console.error('[Aztech] Client hatası:', err));
process.on('unhandledRejection', (err) => console.error('[Aztech] İşlenmeyen hata:', err));

keepAlive();
client.login(TOKEN);
