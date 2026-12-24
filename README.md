# Trail View

**AWS CloudTrail kayıtlarını çevrimdışı incelemek için tarayıcı tabanlı bir uygulama.** Tekrarlanan erişim retlerini, IAM değişikliklerini ve yönetici hesabı etkinliklerini aynı zaman çizelgesinde gösterir.

[Panel dosyası](index.html) · [Sentetik kayıtlar](demo.json) · [Analiz kuralları](engine.js) · [12 test](engine.test.js)

## Hızlı başlangıç

**Code → Download ZIP** ile projeyi indir, arşivi çıkar ve `index.html` dosyasını tarayıcıda aç. Kurulum veya AWS hesabı gerekmez. Dosyalar tarayıcıda işlenir.

| Örnek veri | Geçerli olay | Erişim reddi | Yüksek öncelikli bulgu |
| --- | ---: | ---: | ---: |
| 74 sentetik kayıt | 72 | 7 | 2 |

## Beş dakikalık vaka

1. İlk ekranda 72 geçerli olay, 7 erişim reddi ve 2 yüksek öncelikli bulgu görürsün. Bir tekrar ve bir eksik kayıt ayıklanır.
2. Erişim reddi tekrarı bulgusuna tıkla. Üç S3 çağrısını ve kaynak IP’yi incele. İşlem adına tıklayınca orijinal kayıt açılır.
3. Filtreleri temizle ve 203.0.113.42 ara. Şimdi dört olay var. Saat 08.40 UTC’de aynı kimlik AttachUserPolicy çağrısı yapıyor. Hedef demo-reader. Çağrıyı yapan ve politikayı alan kimlik farklı.
4. Analist notuna gözlemini ekle. Örnek yorum: “Deniz hesabından üç S3 erişim reddi sonrası demo-reader için politika ekleme çağrısı gözlendi. Onay kaydı ve hedef kullanıcının izinleri kontrol edilmeli.” Raporu indir. Dört olayın da dahil olduğunu doğrula.
5. Eşiği 4 yap. Üçlü tekrar uyarısı kalkar. Olayların kendisi silinmez. Eşik arttığında hangi olayları kaçırabileceğini düşün.

## Tasarım kararları

Dosya baytları → SHA-256 ve JSON okuma → alan kontrolü → eventID ile tekilleştirme → UTC sıralaması → kural değerlendirmesi → inceleme ve JSON raporu.

- Her dosyanın parmak izi orijinal baytlardan hesaplanır. Bu değer tek başına kaynağın güvenilirliğini kanıtlamaz. Raporda Records sırası 1’den, ayrıntı ekranındaki dizi indisi 0’dan başlar.
- Aynı eventID için ilk geçerli kayıt tutulur. ID yoksa kayıtlar birleştirilmez. eventTime, eventSource ve eventName zorunludur.
- 5 dakikalık kayan pencere hesap, kimlik, IP ve hata türüne göre ayrılır. Eşik dolunca grup kapatılır, aynı olay ikinci kez sayılmaz. Eksik kimlik bilgisi olan kayıtlar toplu kurala girmeyebilir.
- Kök hesapla başarılı konsol girişi ve hata kodu olmayan StopLogging / DeleteTrail çağrıları yüksek önceliklidir. IAM politika değişikliği çağrıları ve tekrarlı ret veya giriş hataları orta önceliklidir.
- Hata kodunun olmaması başarılı işlem kanıtı değildir. Kurallar tüm AWS olaylarını kapsamaz. Uygulama canlı izleme yapmaz. Kök hesabın MFA bilgisini ve kayıt değişikliğinin onayını ayrıca doğrula.
- En çok 20 sıkıştırılmamış JSON, toplam 10 MiB. Her dosya Records dizisi içermelidir. Yeni seçim mevcut incelemeyi değiştirir. Rapor, filtreleri ve eşleşen olayların özetlerini içerir. Gerçek kayıtları halka açık depoya ekleme.

## Geliştirme

Node.js 22+ ile bu klasörde `node --test engine.test.js` çalıştır. Kaynaklar engine.js, ui.js, layout.html ve demo.json. Değişiklikten sonra `node build.js` ile tek dosyalık index.html sürümünü yeniden oluştur.

[AWS CloudTrail kayıt örnekleri](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-examples.html)
