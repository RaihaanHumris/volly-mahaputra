# Volly Mahaputra — Landing Page & Tournament Manager

Platform web terpadu untuk manajemen turnamen voli indoor (**4 Pool × 4 Tim, Best of 5**) sesuai regulasi Draf THB Voli Indoor Revisi dan desain *Clean Editorial Sports Utility*.

## Fitur Utama

- **Portal Publik (`/`)**: Live score (polling otomatis tiap 1,5 detik), klasemen 4 pool dengan 5 tingkat *tie-breaker*, jadwal & bagan gugur, leaderboard **Pemain Terbaik (MVP)** & **Top Scorer**, serta profil Volly Mahaputra + unduh THB PDF.
- **Detail Pertandingan (`/matches/[id]`)**: Rincian skor per set, *starting line-up*, poin individu sementara, dan badge *Player of the Match (POTM)*.
- **Portal Manajer Tim (`/team` & `/team/lineup/[matchId]`)**: Registrasi tim, manajemen roster (maks. 14 pemain), dan pemilih *starting line-up* (tepat 6 starter + maks. 2 libero) di atas grid setengah lapangan.
- **Panel Wasit Mobile-First (`/referee` & `/referee/match/[id]`)**: Isolasi tugas per wasit, *2-step quick scoring* (`+1` lalu atribusi pemain via *bottom sheet*), *Undo*, pergantian pemain (*Sub*), *Set WO* 2 langkah, dan modal *Player of the Match (POTM)*.
- **Dashboard Admin Panitia (`/admin`)**: Verifikasi tim, *auto-draw* 4 pool, generator jadwal *round-robin* (24 laga), *auto-seed* perempat final, penugasan wasit, *override* skor darurat dengan audit log wajib, finalisasi MVP resmi, dan CMS ringan.

## Setup Database Gratis dengan Neon (PostgreSQL)

1. Buat akun & project gratis di [Neon Console](https://console.neon.tech).
2. Salin **Connection String** PostgreSQL Anda.
3. Salin `.env.example` menjadi `.env.local` dan isi nilainya:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
   SESSION_SECRET=ganti-dengan-string-acak-minimal-32-karakter
   ```
4. Pasang dependensi, terapkan skema, dan isi data demo:
   ```bash
   npm install
   npm run db:schema
   npm run db:seed
   npm run dev
   ```

## Akun Demo (Setelah `npm run db:seed`)

| Peran | Email | Password |
| :--- | :--- | :--- |
| Admin Panitia | `admin@mahaputra.id` | `admin123` |
| Wasit Lapangan 1 | `wasit1@mahaputra.id` | `wasit123` |
| Wasit Lapangan 2 | `wasit2@mahaputra.id` | `wasit123` |
| Manajer Tim | `manajer@mahaputra.id` | `manajer123` |

## Perintah Pengujian & Build

```bash
npm test
npm run typecheck
npm run build
```

## Catatan

- *Shortcut*: URL gambar/logo/bukti bayar disimpan sebagai URL teks agar tidak membutuhkan layanan object storage berbayar.
- *Shortcut*: Pembaruan live score memakai polling `1.5s` ke API server (cukup untuk memenuhi target latensi `< 2s` di paket gratis Neon/Vercel tanpa WebSocket broker tambahan).
