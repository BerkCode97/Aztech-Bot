# Aztech Discord Güvenlik Botu

## Genel Bakış
Aztech, Türkçe dilli gelişmiş bir Discord moderasyon ve güvenlik botudur.

## Yapı
- `index.js` - Ana bot dosyası, tüm komutlar ve event handler'lar
- `src/keepalive.js` - Katabump için Express web sunucusu (port 5000)
- `src/dataStore.js` - JSON tabanlı veri depolama
- `src/urlFilter.js` - URL koruma ve phishing tespiti
- `src/logger.js` - Gelişmiş loglama sistemi
- `src/guardSystem.js` - Anti-nuke, anti-raid, anti-spam
- `data/` - JSON veri dosyaları (otomatik oluşturulur)

## Özellikler
- Gelişmiş log sistemi (12+ olay kategorisi)
- URL koruma (phishing, IP logger, token grabber tespiti)
- Anti-Nuke sistemi
- Anti-Raid sistemi
- Anti-Spam sistemi
- Moderasyon komutları (ban, kick, mute, warn, clear, lock)
- Whitelist sistemi
- Slash command desteği
- Türkçe arayüz

## Komutlar
- `/logs-system-setup` - Log kanalı kurulumu
- `/yardim` - Yardım menüsü
- `/ban`, `/kick`, `/sustur`, `/uyar`, `/temizle`, `/kilitle` vs.
- `/url-koruma`, `/whitelist-ekle`, `/whitelist-çıkar`
- `/guard-ayarları`, `/kullanıcı-bilgi`, `/sunucu-bilgi`, `/ping`

## Çevre Değişkenleri
- `DISCORD_TOKEN` - Discord bot tokeni (gerekli)

## Bağımlılıklar
- discord.js v14
- express
