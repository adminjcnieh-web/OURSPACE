# OURSPACE 💜

Ruang chat pribadi untuk dua orang. HTML, CSS, dan JavaScript murni, tanpa build step.

## Mulai
1. [docs/SETUP.md](docs/SETUP.md): Firebase, rules, OAuth, Google Drive
2. [docs/DEPLOY.md](docs/DEPLOY.md): uji lokal dan online
3. [docs/GITHUB.md](docs/GITHUB.md)
4. [docs/DATABASE.md](docs/DATABASE.md)

## Struktur
```
index.html  sw.js  manifest.webmanifest  firestore.rules  firebase.json
css/        base, app, responsive
js/config   konfigurasi (satu-satunya file yang diisi)
js/core     firebase, utils, state
js/auth     register, login, pairing
js/chat     chat, composer, emoji, voice note
js/media    Google Drive, thumbnail, viewer
js/gallery  Shared Gallery
js/calls    WebRTC
js/notifications
js/extras   stories, catatan, kalender, musik, memories, games, pengaturan
apps-script server Drive + push
assets/     ikon
```

## Arsitektur
- **Firebase Auth + Firestore** untuk login dan data real-time, dibatasi Security Rules.
- **Apps Script** sebagai server: memverifikasi token login, lalu menyimpan/membaca Drive sebagai pemilik. Browser tidak memegang token Drive.
- **WebRTC** untuk panggilan; **FCM** untuk push.

## Batasan yang perlu diketahui
- **Bukan end-to-end encryption.** Pemilik project Firebase dan akun Drive secara teknis bisa membaca data.
- Batas unggah: foto 25 MB, video 100 MB, audio 20 MB. File dikirim per potongan lewat Apps Script, jadi video besar terasa lambat, dan diunduh penuh sebelum diputar.
- Google memberlakukan kuota pada Apps Script, Drive (15 GB gratis), dan Firestore. Untuk dua orang umumnya cukup; video dalam jumlah besar bisa menyentuh batas.
- Push terkirim saat app tertutup; pengingat diperiksa tiap 5 menit. Panggilan masuk berupa notifikasi biasa, tidak berdering seperti telepon.
- Tanpa server TURN, panggilan bisa gagal di sebagian jaringan seluler.
- Pesan teks bisa antre saat offline; media dan voice note perlu koneksi.
- HEIC mungkin tidak tampil di Chrome/Android.
