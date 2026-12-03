# WILSAGI

WILSAGI sedang dimigrasikan secara bertahap ke arsitektur **Static HTML + Tailwind CSS + Vanilla JavaScript**.

## Teknologi

- HTML5
- Tailwind CSS v4 melalui Tailwind CLI
- Vanilla JavaScript dengan native ES Modules
- Supabase Edge Functions sebagai backend API
- GitHub Pages sebagai static hosting

## Menjalankan fondasi static

```bash
npm install
npm run build
npm run check
```

Buka `static/index.html` melalui static server lokal setelah menjalankan build.

## Strategi migrasi

1. Foundation: static entry point, Tailwind build, API service modules, session utilities.
2. Authentication: phone check, login, register, verify dan restore session.
3. Application shell: dashboard, navigation, profile dan logout.
4. Giveaway: listing, search, filter dan detail.
5. Participation: join atomik dan history dari backend.
6. Cutover: verifikasi parity, lalu pindahkan static entry point ke root GitHub Pages.

Frontend React lama tetap dipertahankan di root selama fase migrasi dan tidak dihapus sebelum seluruh acceptance criteria terpenuhi.

## API dan keamanan

Semua endpoint menggunakan Supabase Edge Functions. Jangan pernah menambahkan Supabase service-role key ke frontend. Data giveaway, join, dan history harus berasal dari API; tidak menggunakan data simulasi sebagai fallback.
