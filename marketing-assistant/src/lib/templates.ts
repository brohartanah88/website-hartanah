import type { Template } from './types'

/** Starter copywriting templates. Replace the [BRACKETS] with the listing details. */
export const BUILT_IN_TEMPLATES: Template[] = [
  {
    id: 'tpl-subsale',
    name: 'Rumah Untuk Dijual (Subsale)',
    builtIn: true,
    createdAt: 0,
    text: `🏡 RUMAH UNTUK DIJUAL – [NAMA TAMAN], [LOKASI] 🏡

💰 Harga: RM[HARGA] (boleh runding)
📐 Keluasan: [SAIZ] kaki persegi
🛏️ [BILIK] bilik tidur | 🛁 [BILIK AIR] bilik air
📜 Hakmilik: [FREEHOLD/LEASEHOLD] | [BUMI/NON-BUMI]

✅ [KELEBIHAN 1]
✅ [KELEBIHAN 2]
✅ Berdekatan sekolah, kedai & lebuhraya

📍 Lokasi strategik di [LOKASI]
🏦 Boleh bantu urusan loan sehingga lulus

📞 Hubungi/WhatsApp: [NAMA] – [NO TELEFON]
[REN NO]`,
  },
  {
    id: 'tpl-rent',
    name: 'Rumah Untuk Disewa',
    builtIn: true,
    createdAt: 0,
    text: `🔑 UNTUK DISEWA – [NAMA TAMAN], [LOKASI]

💵 Sewa: RM[SEWA] sebulan
🛏️ [BILIK] bilik | 🛁 [BILIK AIR] bilik air
🛋️ [KOSONG/SEPARA PERABOT/BERPERABOT PENUH]
📅 Boleh masuk: [TARIKH]

✅ [KELEBIHAN 1]
✅ [KELEBIHAN 2]

Deposit: [2+1 / 3+1]
📞 WhatsApp: [NAMA] – [NO TELEFON]`,
  },
  {
    id: 'tpl-newlaunch',
    name: 'Projek Baru (New Launch)',
    builtIn: true,
    createdAt: 0,
    text: `🔥 PROJEK BARU DI [LOKASI] 🔥
[NAMA PROJEK] oleh [PEMAJU]

🏠 Jenis: [TERES 2 TINGKAT / SEMI-D / KONDO]
💰 Harga dari RM[HARGA]
🎁 [PROMOSI: Percuma SPA, MOT, legal fee]
📐 [SAIZ] kaki persegi | 🛏️ [BILIK] bilik

✅ Freehold
✅ Gated & guarded
✅ [KELEBIHAN]

⏳ Unit terhad! Daftar minat sekarang.
📞 WhatsApp: [NAMA] – [NO TELEFON]`,
  },
  {
    id: 'tpl-en',
    name: 'House For Sale (English)',
    builtIn: true,
    createdAt: 0,
    text: `🏡 FOR SALE – [TAMAN], [LOCATION]

💰 Price: RM[PRICE] (negotiable)
📐 Built-up: [SIZE] sq ft
🛏️ [BEDROOMS] bedrooms | 🛁 [BATHROOMS] bathrooms
📜 [FREEHOLD/LEASEHOLD] | [BUMI/NON-BUMI LOT]

✅ [HIGHLIGHT 1]
✅ [HIGHLIGHT 2]
✅ Near schools, shops & highways

🏦 Full loan assistance available
📞 Call/WhatsApp: [NAME] – [PHONE]`,
  },
  {
    id: 'tpl-land',
    name: 'Tanah Untuk Dijual',
    builtIn: true,
    createdAt: 0,
    text: `🌳 TANAH UNTUK DIJUAL – [LOKASI]

📐 Keluasan: [EKAR/KAKI PERSEGI]
💰 Harga: RM[HARGA]
📜 Status: [PERTANIAN/KEDIAMAN/KOMERSIAL] | [GERAN]
🛣️ [AKSES JALAN / BERDEKATAN]

Sesuai untuk [DUSUN/BINA RUMAH/PELABURAN]
📞 WhatsApp: [NAMA] – [NO TELEFON]`,
  },
]

export const QUICK_EMOJIS = ['🏡', '🏠', '🔥', '📍', '💰', '💵', '📐', '🛏️', '🛁', '🚗', '🛋️', '✅', '⭐', '🎁', '🏦', '📜', '📞', '📲', '👉', '⏳', '🌳', '🏊', '🛡️', '🏫']
