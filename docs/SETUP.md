# Panduan Konfigurasi (Firebase, Google Drive, OAuth)

Kerjakan berurutan, lebih nyaman di laptop. Siapkan **satu akun Google pemilik**: akun ini menyimpan semua media di Drive-nya.

## 1. Project Firebase
1. https://console.firebase.google.com → **Add project** (Analytics tidak perlu). Paket gratis (Spark) cukup.
2. **Authentication → Sign-in method → Email/Password → Enable**.
3. **Firestore Database → Create database** → mode *production* → lokasi `asia-southeast2` (Jakarta).
4. **Project settings → Your apps → Web (`</>`)** → daftarkan app. Salin `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId` ke `js/config/firebase-config.js`.
5. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair** → salin ke `VAPID_KEY`.

## 2. Security Rules
1. Buka `firestore.rules`, ganti `email-kamu@contoh.com` dan `email-pasangan@contoh.com` dengan email asli kalian (huruf kecil).
2. Tempel seluruh isinya di **Firestore → Rules → Publish** (atau `firebase deploy --only firestore:rules`).

Tidak perlu membuat index manual.

## 3. Google Cloud: API dan OAuth
Buka https://console.cloud.google.com dan **pilih project yang sama dengan Firebase**.

1. **APIs & Services → Library**: aktifkan **Google Drive API** dan **Firebase Cloud Messaging API**.
2. **Google Auth Platform (OAuth consent screen)**: tipe **External**, isi nama `OURSPACE` dan email kontak.
3. **Audience → Publish app** (status *In production*). Ini penting: dalam status *Testing*, izin kedaluwarsa setelah 7 hari dan media berhenti berfungsi.
4. Catat **Project number** (Firebase → Project settings → General).

Kamu tidak perlu membuat OAuth Client ID atau client secret. Apps Script menangani alur OAuth 2.0 resmi dan menyimpan tokennya di server Google.

## 4. Apps Script (penyimpanan Drive dan push)
1. Login dengan akun pemilik → https://script.google.com → **New project**, beri nama `OURSPACE Server`.
2. Ganti isi `Code.gs` dengan `apps-script/Code.gs`.
3. **Project Settings** → centang *Show "appsscript.json"* → ganti isinya dengan `apps-script/appsscript.json`.
4. **Project Settings → Google Cloud Platform (GCP) Project → Change project** → masukkan Project number.
5. **Project Settings → Script Properties**, tambahkan:

| Properti | Nilai |
|---|---|
| `FIREBASE_API_KEY` | apiKey dari langkah 1 |
| `FIREBASE_PROJECT_ID` | projectId |
| `ALLOWED_UIDS` | dua UID dipisah koma (lihat langkah 5; isi `sementara` dulu) |

6. Di editor pilih fungsi **setup** → **Run** → setujui izin. Jika muncul "Google hasn't verified this app", pilih *Advanced → Go to OURSPACE Server* (ini script milikmu sendiri). Folder `OURSPACE` akan muncul di Drive.
7. **Deploy → New deployment → Web app**: *Execute as* **Me**, *Who has access* **Anyone**. Salin URL `/exec` ke `APPS_SCRIPT_URL`.

"Anyone" aman di sini karena setiap permintaan ditolak kecuali membawa token login Firebase yang sah dari salah satu dari dua UID.

Setiap kali mengubah `Code.gs`: **Deploy → Manage deployments → Edit → New version** (URL tetap).

## 5. Buat dua akun dan pairing
1. Jalankan atau deploy aplikasi (lihat DEPLOY.md). Kalian berdua **Daftar** dengan email yang ada di rules.
2. **Authentication → Users**: salin kedua *User UID* ke `ALLOWED_UIDS` (`uidA,uidB`). Tidak perlu deploy ulang.
3. **Authentication → Settings → User actions**: matikan **Enable create (sign-up)**. Akun baru tidak bisa dibuat lagi.
4. Orang pertama: **Buat room kita** → kirim kode. Orang kedua: masukkan kode → **Gabung**.
5. Masing-masing: **Atur → Aktifkan notifikasi**.

Di HP, buka alamatnya lalu **Tambahkan ke Layar Utama**. Di iPhone, ini wajib agar push berjalan.

## Pemecahan masalah
| Gejala | Periksa |
|---|---|
| "Akses ditolak" | Email di rules (huruf kecil) dan rules sudah di-Publish |
| "Akun ini tidak diizinkan" | `ALLOWED_UIDS` |
| "Token login tidak valid" | `FIREBASE_API_KEY`; jangan batasi API key dengan *HTTP referrer* karena server juga memakainya |
| "Respons server media tidak valid" | URL harus `/exec`, akses **Anyone** |
| Drive error 403 | Drive API aktif di project yang ditautkan |
| Push tidak masuk | FCM API aktif, `VAPID_KEY`, izin notifikasi; lihat **Executions** di Apps Script |
| Panggilan tidak tersambung | Tambahkan server TURN di `ICE_SERVERS` |

## Ganti akun / mulai ulang room
Hapus dokumen `rooms/main` di Firestore Console, lalu pairing ulang.
