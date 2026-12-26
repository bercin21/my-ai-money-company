# My AI Money Company

14 yapay zekâ ajanının çalıştığı, içinde yürünebilen üç boyutlu bir sanal yatırım ofisi.

**Yalnızca simülasyondur.** Gerçek para işlemi yoktur, hiçbir aracı kuruma bağlanmaz ve yatırım tavsiyesi vermez.

## Neler var?

- **Ofis:** Blok karakterli ofis. Bir karakter yalnızca gerçek bir görev sürerken "çalışıyor" görünür.
- **Toplantı:** Haber, temel, teknik ve piyasa analizi → risk → denetim → itirazlara yanıt → CEO kararı.
- **Sanal portföy:** 100, 1.000, 10.000 ve 50.000 TL ile başlayan dört kasa, komisyon ve en büyük düşüş dahil.
- **Danışman:** Varlık türlerine olasılık yüzdesi ve üç risk düzeyi için örnek dağılım. Geneldir, kişisel tavsiye değildir.
- **Ajan karnesi:** Tutan ve tutmayan tahminler ajan ajan sayılır.
- **Geçmiş veri testi:** Ocak-Ekim 2026 aylık değişimleriyle, canlı portföyden ayrı.
- **Bütçe kalkanı:** Yatırım bütçesi, yaşam gideri ve acil durum parasından sonra gelir.

## İki sürüm

| | Claude içindeki sürüm | Bu site |
|---|---|---|
| Ofis, raporlar, portföy, testler | var | var (kayıtlı raporlarla) |
| Ajanlara canlı görev, toplantı, sohbet | var | yok |
| Hafta içi sabah zamanlayıcısı | var | yok |
| Canlı kripto ve kur | ajanlar web'de arar | CoinGecko ve Frankfurter |

## Dosyalar

| Dosya | Görevi |
|---|---|
| `engine.js` | Portföy, risk sınırı, karne, geçmiş testi. Yapay zekâ içermez. |
| `agents.js` | Ajanların görev tanımı, yöntemi, kaynakları ve görev metinleri |
| `office.js` | Three.js ile üç boyutlu ofis |
| `app.js` | Ekranlar ve ajan çalıştırıcı |
| `standalone.js` | Claude dışında çalışırken veri katmanı |
| `data/ofis.json` | Ajan raporlarının dışa aktarılmış kaydı |

## Çalıştırma

```bash
python3 -m http.server 8000   # http://localhost:8000
node tests/engine.test.js     # hesap motoru testleri
```
