import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import {
  bulanIni,
  geserBulan,
  KATEGORI_KELUAR,
  KATEGORI_MASUK,
  normalisasiNamaKategori,
  warnaCustomKategori,
} from '../utils';

// Context = "papan pengumuman" yang bisa dibaca semua layar,
// jadi data tidak perlu dioper manual dari layar ke layar (props drilling).
const TransaksiContext = createContext(null);

export function TransaksiProvider({ children }) {
  const db = useSQLiteContext();
  const [bulan, setBulan] = useState(bulanIni()); // bulan yang sedang ditampilkan
  const [daftar, setDaftar] = useState([]);       // transaksi pada bulan itu
  const [anggaran, setAnggaran] = useState([]);
  const [kategoriCustom, setKategoriCustom] = useState([]);

  // Ambil data dari database. Tanda ? diisi dari array di argumen kedua.
  // Cara ini (parameterized query) mencegah SQL injection, jangan gabung string manual.
  const muat = useCallback(async () => {
    const baris = await db.getAllAsync(
      'SELECT * FROM transaksi WHERE substr(tanggal, 1, 7) = ? ORDER BY tanggal DESC, id DESC',
      [bulan]
    );
    setDaftar(baris);
    const anggaranBulan = await db.getAllAsync(
      'SELECT * FROM anggaran WHERE bulan = ? ORDER BY kategori',
      [bulan]
    );
    setAnggaran(anggaranBulan);
  }, [db, bulan]);

  const muatKategori = useCallback(async () => {
    const baris = await db.getAllAsync('SELECT * FROM kategori_custom ORDER BY nama');
    setKategoriCustom(baris);
  }, [db]);

  // Muat ulang setiap kali bulan berubah
  useEffect(() => {
    muat();
  }, [muat]);

  useEffect(() => {
    muatKategori();
  }, [muatKategori]);

  async function tambah({ jenis, jumlah, kategori, catatan, tanggal }) {
    await db.runAsync(
      'INSERT INTO transaksi (jenis, jumlah, kategori, catatan, tanggal) VALUES (?, ?, ?, ?, ?)',
      [jenis, jumlah, kategori, catatan, tanggal]
    );
    // Pindah ke bulan transaksi baru agar langsung terlihat
    const bulanBaru = tanggal.slice(0, 7);
    if (bulanBaru === bulan) await muat();
    else setBulan(bulanBaru);
  }

  async function ubah(id, { jenis, jumlah, kategori, catatan, tanggal }) {
    await db.runAsync(
      'UPDATE transaksi SET jenis = ?, jumlah = ?, kategori = ?, catatan = ?, tanggal = ? WHERE id = ?',
      [jenis, jumlah, kategori, catatan, tanggal, id]
    );
    const bulanBaru = tanggal.slice(0, 7);
    if (bulanBaru === bulan) await muat();
    else setBulan(bulanBaru);
  }

  async function hapus(id) {
    await db.runAsync('DELETE FROM transaksi WHERE id = ?', [id]);
    await muat();
  }

  async function simpanAnggaran(kategori, jumlah) {
    await db.runAsync(
      `INSERT INTO anggaran (bulan, kategori, jumlah) VALUES (?, ?, ?)
       ON CONFLICT (bulan, kategori) DO UPDATE SET jumlah = excluded.jumlah`,
      [bulan, kategori, jumlah]
    );
    const anggaranBulan = await db.getAllAsync(
      'SELECT * FROM anggaran WHERE bulan = ? ORDER BY kategori',
      [bulan]
    );
    setAnggaran(anggaranBulan);
  }

  async function hapusAnggaran(id) {
    await db.runAsync('DELETE FROM anggaran WHERE id = ?', [id]);
    const anggaranBulan = await db.getAllAsync(
      'SELECT * FROM anggaran WHERE bulan = ? ORDER BY kategori',
      [bulan]
    );
    setAnggaran(anggaranBulan);
  }

  async function cekNamaKategori(jenis, nama, idDikecualikan = null) {
    const namaBersih = nama.trim();
    if (!namaBersih) throw new Error('Nama kategori tidak boleh kosong.');
    if (jenis !== 'masuk' && jenis !== 'keluar') throw new Error('Jenis kategori tidak valid.');

    const namaKunci = normalisasiNamaKategori(namaBersih);
    const bawaan = jenis === 'keluar' ? KATEGORI_KELUAR : KATEGORI_MASUK;
    if (bawaan.some((kategori) => normalisasiNamaKategori(kategori) === namaKunci)) {
      throw new Error('Nama kategori sudah digunakan pada jenis ini.');
    }

    const tersimpan = await db.getAllAsync(
      'SELECT id, nama_kunci FROM kategori_custom WHERE jenis = ?',
      [jenis]
    );
    if (tersimpan.some((kategori) => (
      kategori.id !== idDikecualikan && kategori.nama_kunci === namaKunci
    ))) {
      throw new Error('Nama kategori sudah digunakan pada jenis ini.');
    }
    return { namaBersih, namaKunci };
  }

  async function tambahKategori(jenis, nama, emoji) {
    const { namaBersih, namaKunci } = await cekNamaKategori(jenis, nama);
    const hasil = await db.runAsync(
      'INSERT INTO kategori_custom (jenis, nama, nama_kunci, emoji, warna) VALUES (?, ?, ?, ?, ?)',
      [jenis, namaBersih, namaKunci, emoji, warnaCustomKategori(namaBersih)]
    );
    await muatKategori();
    return hasil.lastInsertRowId;
  }

  async function ubahKategori(id, nama, emoji) {
    const sebelumnya = await db.getFirstAsync(
      'SELECT * FROM kategori_custom WHERE id = ?',
      [id]
    );
    if (!sebelumnya) throw new Error('Kategori tidak ditemukan.');
    const { namaBersih, namaKunci } = await cekNamaKategori(
      sebelumnya.jenis,
      nama,
      sebelumnya.id
    );

    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync(
        'UPDATE kategori_custom SET nama = ?, nama_kunci = ?, emoji = ? WHERE id = ?',
        [namaBersih, namaKunci, emoji, sebelumnya.id]
      );
      await txn.runAsync(
        'UPDATE transaksi SET kategori = ? WHERE jenis = ? AND kategori = ?',
        [namaBersih, sebelumnya.jenis, sebelumnya.nama]
      );
      if (sebelumnya.jenis === 'keluar') {
        await txn.runAsync(
          'UPDATE anggaran SET kategori = ? WHERE kategori = ?',
          [namaBersih, sebelumnya.nama]
        );
      }
    });

    await Promise.all([muatKategori(), muat()]);
  }

  async function hapusKategori(id, pindahkanTransaksi = false) {
    const kategori = await db.getFirstAsync(
      'SELECT * FROM kategori_custom WHERE id = ?',
      [id]
    );
    if (!kategori) throw new Error('Kategori tidak ditemukan.');
    const hasilHitung = await db.getFirstAsync(
      'SELECT COUNT(*) AS jumlah FROM transaksi WHERE jenis = ? AND kategori = ?',
      [kategori.jenis, kategori.nama]
    );
    const jumlahTransaksi = hasilHitung?.jumlah || 0;
    if (jumlahTransaksi > 0 && !pindahkanTransaksi) {
      return { perluKonfirmasi: true, jumlahTransaksi };
    }

    await db.withExclusiveTransactionAsync(async (txn) => {
      if (jumlahTransaksi > 0) {
        await txn.runAsync(
          'UPDATE transaksi SET kategori = ? WHERE jenis = ? AND kategori = ?',
          ['Lainnya', kategori.jenis, kategori.nama]
        );
      }
      if (kategori.jenis === 'keluar') {
        await txn.runAsync('DELETE FROM anggaran WHERE kategori = ?', [kategori.nama]);
      }
      await txn.runAsync('DELETE FROM kategori_custom WHERE id = ?', [kategori.id]);
    });

    await Promise.all([muatKategori(), muat()]);
    return { perluKonfirmasi: false, jumlahTransaksi };
  }

  const kategoriKeluar = useMemo(
    () => [
      ...KATEGORI_KELUAR,
      ...kategoriCustom.filter((item) => item.jenis === 'keluar').map((item) => item.nama),
    ],
    [kategoriCustom]
  );
  const kategoriMasuk = useMemo(
    () => [
      ...KATEGORI_MASUK,
      ...kategoriCustom.filter((item) => item.jenis === 'masuk').map((item) => item.nama),
    ],
    [kategoriCustom]
  );

  const nilai = {
    bulan,
    daftar,
    anggaran,
    kategoriCustom,
    kategoriKeluar,
    kategoriMasuk,
    tambah,
    ubah,
    hapus,
    simpanAnggaran,
    hapusAnggaran,
    tambahKategori,
    ubahKategori,
    hapusKategori,
    bulanLalu: () => setBulan(geserBulan(bulan, -1)),
    bulanDepan: () => setBulan(geserBulan(bulan, 1)),
  };

  return <TransaksiContext.Provider value={nilai}>{children}</TransaksiContext.Provider>;
}

// Hook buatan sendiri agar layar cukup menulis: const { daftar } = useTransaksi();
export function useTransaksi() {
  return useContext(TransaksiContext);
}
