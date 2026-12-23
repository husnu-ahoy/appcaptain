# Supabase e-posta şablonları (web müşterileri)

Web sitesindeki müşteri hesaplarının e-postalarını (kayıt doğrulama, giriş kodu,
şifre sıfırlama) Supabase gönderir. Bu klasördeki şablonlar API'nin gönderdiği
e-postalarla aynı AhoyBoat tasarımını kullanır. Tasarım değişirse yeniden üretmek için:

```
pnpm --filter @ahoy/api exec tsx scripts/supabase-email-templates.ts
```

## 1. SMTP (Resend)

Supabase'in kendi gönderici sunucusu yalnızca proje ekibinin adreslerine ve saatte
birkaç e-posta gönderir. Gerçek müşteriler için Resend bağlanmalı:

Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**

| Alan | Değer |
| --- | --- |
| Sender email | `noreply@ahoyboat.com` (Resend'de doğrulanmış alan adı) |
| Sender name | `AhoyBoat` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | Resend API anahtarı (API için kullanılandan ayrı bir anahtar önerilir) |

Ardından **Authentication → Rate Limits** bölümünde e-posta sınırını ihtiyaca göre
yükseltin. Özel SMTP ile varsayılan sınır saatte 30 e-postadır.

## 2. Şablonlar

Supabase → **Authentication → Emails → Templates**: her şablon için konuyu yazın ve
dosyanın içeriğinin tamamını "Message body" alanına yapıştırın.

| Supabase şablonu | Konu (Subject) | Dosya |
| --- | --- | --- |
| Confirm sign up | `AhoyBoat hesabını doğrula` | `confirm-signup.html` |
| Magic link or OTP | `AhoyBoat giriş kodun` | `magic-link.html` |
| Reset password | `AhoyBoat şifreni sıfırla` | `reset-password.html` |
| Reauthentication | `AhoyBoat doğrulama kodun` | `reauthentication.html` |

`Confirm sign up` ve `Magic link or OTP` şablonlarında hem kod (`{{ .Token }}`) hem bağlantı
(`{{ .ConfirmationURL }}`) vardır: yeni bir kullanıcı kodla doğrulama yaparken
Supabase "Confirm sign up" şablonunu, kayıtlı bir kullanıcı için "Magic link or OTP"
şablonunu kullanır.

"Change email address" ve "Invite user" şablonları kullanılmıyor: web'de e-posta
değiştirme bilerek yok, müşteriler davetle eklenmiyor.

## 3. Kontrol

- **Authentication → Sign In / Providers → Email**: "Confirm email" açık kalmalı. API,
  oturumdaki e-postayı doğrulanmış kabul eder.
- Kendi adresinizle web'de kayıt olun ve şifre sıfırlamayı deneyin. E-postalar
  AhoyBoat tasarımıyla ve `noreply@ahoyboat.com` adresinden gelmeli.
