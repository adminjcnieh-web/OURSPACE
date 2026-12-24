# Panduan GitHub

Gunakan repository **Private**: `firestore.rules` memuat email kalian.

```bash
cd ourspace
git init
git add .
git commit -m "OURSPACE versi pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/ourspace.git
git push -u origin main
```

Alur perubahan:

```bash
git checkout -b fitur-baru
git add .
git commit -m "Jelaskan perubahan"
git push -u origin fitur-baru     # lalu buat Pull Request
```

Nilai di `firebase-config.js` bersifat publik. Yang **tidak boleh** di-commit: file service account (`*.json` kunci), password, token.

## Deploy otomatis (opsional)
Setelah `firebase init` selesai (lihat DEPLOY.md):

```bash
firebase init hosting:github
```

Perintah ini membuat GitHub Actions dan menyimpan kredensial sebagai secret repository. Setiap push ke `main` akan men-deploy.
