// Dijalankan satu kali saat database dibuka.
// "IF NOT EXISTS" membuat tabel hanya jika belum ada, jadi data lama aman.
export async function initDb(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transaksi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis TEXT NOT NULL,      -- 'masuk' atau 'keluar'
      jumlah INTEGER NOT NULL,  -- dalam rupiah
      kategori TEXT NOT NULL,
      catatan TEXT,
      tanggal TEXT NOT NULL     -- format YYYY-MM-DD
    );
    CREATE TABLE IF NOT EXISTS anggaran (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bulan TEXT NOT NULL,
      kategori TEXT NOT NULL,
      jumlah INTEGER NOT NULL CHECK (jumlah > 0),
      UNIQUE (bulan, kategori)
    );
    CREATE TABLE IF NOT EXISTS kategori_custom (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis TEXT NOT NULL CHECK (jenis IN ('masuk', 'keluar')),
      nama TEXT NOT NULL,
      nama_kunci TEXT NOT NULL,
      emoji TEXT NOT NULL,
      warna TEXT NOT NULL,
      UNIQUE (jenis, nama_kunci)
    );
  `);
}
