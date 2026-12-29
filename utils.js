export const KATEGORI_KELUAR = ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Hiburan', 'Lainnya'];
export const KATEGORI_MASUK = ['Gaji', 'Bonus', 'Lainnya'];
export const EMOJI_KATEGORI = {
  Makan: '🍜',
  Transport: '🚗',
  Belanja: '🛍️',
  Tagihan: '🧾',
  Hiburan: '🎮',
  Gaji: '💼',
  Bonus: '🎁',
  Lainnya: '📦',
};

export const PILIHAN_EMOJI_KATEGORI = [
  ...Object.values(EMOJI_KATEGORI),
  '⭐', '❤️', '🏠', '🐾', '📚', '☕', '🎵', '✈️', '🛒', '💡', '🎨', '🏥',
];

export const WARNA_KATEGORI = {
  Makan: '#F4D6A0',
  Transport: '#B8D7E8',
  Belanja: '#F3C6C8',
  Tagihan: '#D8C8B2',
  Hiburan: '#C9B8E8',
  Gaji: '#A8DCC0',
  Bonus: '#D5EFE0',
  Lainnya: '#C9B8E8',
};

const PALET_WARNA_CUSTOM = ['#C9B8E8', '#F3C6C8', '#A8DCC0', '#F4D6A0', '#B8D7E8', '#D8C8B2'];

export function normalisasiNamaKategori(nama) {
  return nama.trim().normalize('NFKC').toLowerCase();
}

export function warnaCustomKategori(nama) {
  const hash = Array.from(nama).reduce((hasil, karakter) => (
    (hasil * 31 + karakter.codePointAt(0)) | 0
  ), 7);
  return PALET_WARNA_CUSTOM[Math.abs(hash) % PALET_WARNA_CUSTOM.length];
}

export function metadataKategori(nama, jenis, kategoriCustom = []) {
  const kategori = kategoriCustom.find((item) => item.jenis === jenis && item.nama === nama);
  return {
    emoji: kategori ? kategori.emoji : EMOJI_KATEGORI[nama] || '',
    warna: kategori ? kategori.warna : WARNA_KATEGORI[nama] || warnaCustomKategori(nama),
    custom: Boolean(kategori),
  };
}

export function labelKategori(kategori, jenis, kategoriCustom) {
  const { emoji } = metadataKategori(kategori, jenis, kategoriCustom);
  return `${emoji ? `${emoji} ` : ''}${kategori}`;
}

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const dua = (n) => String(n).padStart(2, '0'); // 5 -> '05' (mirip str(5).zfill(2))

// Bulan disimpan sebagai teks 'YYYY-MM', contoh '2026-11'
export function bulanIni() {
  const d = new Date();
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;
}

export function hariIni() {
  return `${bulanIni()}-${dua(new Date().getDate())}`;
}

export function labelBulan(ym) {
  const [tahun, bulan] = ym.split('-');
  return `${NAMA_BULAN[Number(bulan) - 1]} ${tahun}`;
}

export function tanggalValid(nilai) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nilai);
  if (!cocok) return false;

  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  if (bulan < 1 || bulan > 12) return false;

  const kabisat = tahun % 4 === 0 && (tahun % 100 !== 0 || tahun % 400 === 0);
  const hariPerBulan = [31, kabisat ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return hari >= 1 && hari <= hariPerBulan[bulan - 1];
}

// selisih = +1 (bulan depan) atau -1 (bulan lalu)
export function geserBulan(ym, selisih) {
  const [tahun, bulan] = ym.split('-').map(Number);
  const d = new Date(tahun, bulan - 1 + selisih, 1);
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;
}

// 1500000 -> 'Rp 1.500.000'
export function rupiah(angka) {
  return 'Rp ' + String(Math.round(angka)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
