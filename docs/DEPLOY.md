# Panduan Deployment

## Uji lokal
Modul JavaScript tidak berjalan lewat `file://`. Jalankan server kecil:

```bash
cd ourspace
python3 -m http.server 5500
```
Buka http://localhost:5500. Untuk uji dua pengguna, pakai jendela biasa dan jendela Incognito.

## Firebase Hosting (disarankan, gratis, HTTPS, cocok dengan repo private)

```bash
npm install -g firebase-tools
firebase login
firebase use --add          # pilih project kamu
firebase deploy             # hosting + firestore rules
```
`firebase.json` sudah disiapkan, jadi `firebase init` tidak wajib. Alamatnya `https://PROJECT_ID.web.app`.

## GitHub Pages (alternatif)
Settings → Pages → Deploy from branch `main`. Catatan: akun gratis hanya bisa memakai Pages pada repo **publik**, sehingga email di rules ikut terlihat. Jika tetap dipakai, tambahkan `USERNAME.github.io` di Authentication → Settings → Authorized domains.

## Setelah update
Muat ulang halaman. Aplikasi mengambil versi terbaru saat online.
