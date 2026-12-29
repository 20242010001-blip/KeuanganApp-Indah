import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import Svg, { Circle, Path } from 'react-native-svg';
import GradientBackground from '../components/GradientBackground';
import { useTransaksi } from '../context/TransaksiContext';
import {
  labelBulan,
  labelKategori,
  metadataKategori,
  rupiah,
} from '../utils';

function GrafikPai({ data, total }) {
  const radius = 72;
  const center = 80;
  let sudutMulai = -Math.PI / 2;

  return (
    <Svg width={160} height={160} viewBox="0 0 160 160">
      {data.length === 1 ? (
        <Circle cx={center} cy={center} r={radius} fill={data[0].warna} />
      ) : (
        data.map((item) => {
          const sudutAkhir = sudutMulai + (item.nilai / total) * Math.PI * 2;
          const x1 = center + radius * Math.cos(sudutMulai);
          const y1 = center + radius * Math.sin(sudutMulai);
          const x2 = center + radius * Math.cos(sudutAkhir);
          const y2 = center + radius * Math.sin(sudutAkhir);
          const besarBusur = sudutAkhir - sudutMulai > Math.PI ? 1 : 0;
          const path = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${besarBusur} 1 ${x2} ${y2} Z`;
          sudutMulai = sudutAkhir;
          return <Path key={item.nama} d={path} fill={item.warna} />;
        })
      )}
    </Svg>
  );
}

export default function Beranda({ navigation }) {
  const {
    bulan,
    daftar,
    anggaran,
    kategoriCustom,
    kategoriKeluar,
    hapus,
    bulanLalu,
    bulanDepan,
    simpanAnggaran,
    hapusAnggaran,
  } = useTransaksi();
  const [kategoriModal, setKategoriModal] = useState(null);
  const [jumlahAnggaran, setJumlahAnggaran] = useState('');
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [mengekspor, setMengekspor] = useState(false);

  const pengeluaran = daftar.filter((transaksi) => transaksi.jenis === 'keluar');
  const totalMasuk = daftar
    .filter((transaksi) => transaksi.jenis === 'masuk')
    .reduce((total, transaksi) => total + transaksi.jumlah, 0);
  const totalKeluar = pengeluaran.reduce((total, transaksi) => total + transaksi.jumlah, 0);
  const totalArus = totalMasuk + totalKeluar;
  const dataPerbandingan = [
    { nama: '💰 Pemasukan', nilai: totalMasuk, warna: '#A8DCC0' },
    { nama: '💸 Pengeluaran', nilai: totalKeluar, warna: '#F4B6BE' },
  ];
  const dataPai = dataPerbandingan.filter((item) => item.nilai > 0);
  const dataGrafik = useMemo(() => {
    const perKategori = {};
    pengeluaran.forEach((transaksi) => {
      perKategori[transaksi.kategori] = (perKategori[transaksi.kategori] || 0) + transaksi.jumlah;
    });
    return Object.entries(perKategori)
      .filter(([, nilai]) => nilai > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [daftar]);
  const pengeluaranPerKategori = useMemo(
    () => Object.fromEntries(dataGrafik),
    [dataGrafik]
  );

  async function eksporCsv() {
    if (daftar.length === 0) {
      Alert.alert('Tidak ada data', 'Tidak ada transaksi untuk diekspor pada bulan ini.');
      return;
    }
    if (mengekspor) return;

    setMengekspor(true);
    try {
      const tersedia = await Sharing.isAvailableAsync();
      if (!tersedia) {
        Alert.alert('Ekspor tidak tersedia', 'Fitur berbagi file tidak tersedia pada perangkat ini.');
        return;
      }

      const escapeCsv = (nilai) => `"${String(nilai ?? '').replace(/"/g, '""')}"`;
      const barisCsv = [
        ['Tanggal', 'Jenis', 'Kategori', 'Jumlah', 'Catatan', 'Emoji', 'Warna'],
        ...daftar.map((transaksi) => {
          const tampilan = metadataKategori(transaksi.kategori, transaksi.jenis, kategoriCustom);
          return [
            transaksi.tanggal,
            transaksi.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran',
            transaksi.kategori,
            transaksi.jumlah,
            transaksi.catatan || '',
            tampilan.emoji,
            tampilan.warna,
          ];
        }),
      ];
      const isiCsv = `\uFEFF${barisCsv.map((baris) => baris.map(escapeCsv).join(',')).join('\r\n')}`;
      const namaFile = `transaksi-${bulan}.csv`;
      const file = new File(Paths.cache, namaFile);
      file.create({ intermediates: true, overwrite: true });
      await file.write(isiCsv);
      await Sharing.shareAsync(file.uri, {
        dialogTitle: `Ekspor transaksi ${labelBulan(bulan)}`,
        mimeType: 'text/csv',
      });
    } catch (error) {
      Alert.alert('Ekspor gagal', `File CSV tidak dapat dibuat atau dibagikan.\n${String(error)}`);
    } finally {
      setMengekspor(false);
    }
  }

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={eksporCsv} disabled={mengekspor} style={styles.tombolEkspor}>
          <Text style={styles.teksEkspor}>{mengekspor ? 'Mengekspor...' : 'Ekspor CSV'}</Text>
        </TouchableOpacity>
      ),
    });
  }, [daftar, bulan, kategoriCustom, mengekspor, navigation]);

  function konfirmasiHapus(item) {
    Alert.alert('Hapus transaksi?', `${item.kategori} - ${rupiah(item.jumlah)}`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => hapus(item.id) },
    ]);
  }

  function bukaFormAnggaran(item) {
    setKategoriModal(item ? item.kategori : kategoriKeluar.find(
      (kategori) => !anggaran.some((nilai) => nilai.kategori === kategori)
    ) || kategoriKeluar[0]);
    setJumlahAnggaran(item ? String(item.jumlah) : '');
    setModalTerbuka(true);
  }

  async function simpanFormAnggaran() {
    const angka = parseInt(jumlahAnggaran.replace(/\D/g, ''), 10);
    if (!kategoriModal || isNaN(angka) || angka <= 0) {
      Alert.alert('Anggaran tidak valid', 'Pilih kategori dan masukkan jumlah lebih dari 0.');
      return;
    }
    try {
      await simpanAnggaran(kategoriModal, angka);
      setModalTerbuka(false);
    } catch (error) {
      Alert.alert('Gagal menyimpan anggaran', String(error));
    }
  }

  function konfirmasiHapusAnggaran(item) {
    Alert.alert('Hapus anggaran?', item.kategori, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await hapusAnggaran(item.id);
          } catch (error) {
            Alert.alert('Gagal menghapus anggaran', String(error));
          }
        },
      },
    ]);
  }

  const header = (
    <View>
      <View style={styles.kartuSaldo}>
        <Text style={styles.labelKecil}>Saldo bulan ini</Text>
        <Text style={styles.saldo}>{rupiah(totalMasuk - totalKeluar)}</Text>
      </View>

      <View style={styles.filter}>
        <TouchableOpacity onPress={bulanLalu} style={styles.panah} accessibilityLabel="Bulan sebelumnya">
          <Text style={styles.teksPanah}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.bulan}>{labelBulan(bulan)}</Text>
        <TouchableOpacity onPress={bulanDepan} style={styles.panah} accessibilityLabel="Bulan berikutnya">
          <Text style={styles.teksPanah}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.ringkasan}>
        <View style={[styles.kartuRingkasan, { backgroundColor: '#D5EFE0' }]}>
          <Text style={styles.labelRingkasan}>Masuk</Text>
          <Text style={[styles.nilaiRingkasan, { color: '#2F6B4F' }]}>{rupiah(totalMasuk)}</Text>
        </View>
        <View style={[styles.kartuRingkasan, { backgroundColor: '#FADADD' }]}>
          <Text style={styles.labelRingkasan}>Keluar</Text>
          <Text style={[styles.nilaiRingkasan, { color: '#9B3D4A' }]}>{rupiah(totalKeluar)}</Text>
        </View>
      </View>

      <Text style={styles.judulBagian}>Pemasukan vs Pengeluaran</Text>
      {totalArus === 0 ? (
        <Text style={styles.kosong}>Belum ada pemasukan atau pengeluaran bulan ini.</Text>
      ) : (
        <View style={styles.kartuGrafik}>
          <GrafikPai data={dataPai} total={totalArus} />
          <View style={styles.legenda}>
            {dataPerbandingan.map((item) => (
              <View key={item.nama} style={styles.itemLegenda}>
                <View style={[styles.titikLegenda, { backgroundColor: item.warna }]} />
                <Text style={styles.namaLegenda} numberOfLines={1}>{item.nama}</Text>
                <Text style={styles.nilaiLegenda}>
                  {rupiah(item.nilai)} · {Math.round((item.nilai / totalArus) * 100)}%
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <Text style={styles.judulBagian}>Pengeluaran per kategori</Text>
      {dataGrafik.length === 0 ? (
        <Text style={styles.kosong}>Belum ada pengeluaran bulan ini.</Text>
      ) : (
        <View style={styles.daftarKategori}>
          {dataGrafik.map(([nama, nilai]) => (
            <View key={nama} style={styles.itemKategori}>
              <View style={styles.namaDanWarna}>
                <View style={[styles.titikKategori, { backgroundColor: metadataKategori(nama, 'keluar', kategoriCustom).warna }]} />
                <Text style={styles.namaKategoriRingkas}>{labelKategori(nama, 'keluar', kategoriCustom)}</Text>
              </View>
              <Text style={styles.nilaiKategoriRingkas}>
                {rupiah(nilai)} · {Math.round((nilai / totalKeluar) * 100)}%
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.judulAnggaran}>
        <Text style={styles.judulBagian}>Anggaran bulanan</Text>
        <TouchableOpacity onPress={() => bukaFormAnggaran(null)}>
          <Text style={styles.tautan}>+ Atur</Text>
        </TouchableOpacity>
      </View>
      {anggaran.length === 0 ? (
        <Text style={styles.kosong}>Belum ada anggaran untuk bulan ini.</Text>
      ) : (
        anggaran.map((item) => {
          const terpakai = pengeluaranPerKategori[item.kategori] || 0;
          const lewatAnggaran = terpakai > item.jumlah;
          const progress = Math.min(terpakai / item.jumlah, 1);
          return (
            <View key={item.id} style={styles.kartuAnggaran}>
              <View style={styles.kepalaAnggaran}>
                <View style={styles.namaDanWarna}>
                  <View style={[styles.titikKategori, { backgroundColor: metadataKategori(item.kategori, 'keluar', kategoriCustom).warna }]} />
                  <Text style={styles.namaAnggaran}>{labelKategori(item.kategori, 'keluar', kategoriCustom)}</Text>
                </View>
                <View style={styles.aksiAnggaran}>
                  <TouchableOpacity onPress={() => bukaFormAnggaran(item)}>
                    <Text style={styles.tautan}>Ubah</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => konfirmasiHapusAnggaran(item)}>
                    <Text style={styles.tautanHapus}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.rincianAnggaran}>
                {rupiah(terpakai)} dari {rupiah(item.jumlah)}
              </Text>
              <View style={styles.jalur}>
                <View
                  style={[
                    styles.progress,
                    { width: `${progress * 100}%`, backgroundColor: lewatAnggaran ? '#9B3D4A' : '#C9B8E8' },
                  ]}
                />
              </View>
              {lewatAnggaran && (
                <Text style={styles.peringatanAnggaran}>
                  Anggaran terlampaui {rupiah(terpakai - item.jumlah)}.
                </Text>
              )}
            </View>
          );
        })
      )}

      <Text style={styles.judulBagian}>Transaksi</Text>
      {daftar.length > 0 && <Text style={styles.petunjuk}>Tekan lama untuk menghapus</Text>}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={daftar}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.kosong}>Belum ada transaksi.</Text>}
        contentContainerStyle={styles.daftar}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.item}
            onPress={() => navigation.navigate('Tambah', { id: item.id })}
            onLongPress={() => konfirmasiHapus(item)}
          >
            <View style={styles.teksTransaksi}>
              <View style={styles.namaDanWarna}>
                <View style={[styles.titikKategori, { backgroundColor: metadataKategori(item.kategori, item.jenis, kategoriCustom).warna }]} />
                <Text style={styles.kategori}>{labelKategori(item.kategori, item.jenis, kategoriCustom)}</Text>
              </View>
              <Text style={styles.catatan}>
                {item.tanggal}
                {item.catatan ? `  •  ${item.catatan}` : ''}
              </Text>
            </View>
            <Text style={item.jenis === 'masuk' ? styles.masuk : styles.keluar}>
              {item.jenis === 'masuk' ? '+' : '-'} {rupiah(item.jumlah)}
            </Text>
          </TouchableOpacity>
        )}
      />

      <TouchableOpacity style={styles.tombolTambah} onPress={() => navigation.navigate('Tambah')}>
        <Text style={styles.teksTambah}>+</Text>
      </TouchableOpacity>

      <Modal visible={modalTerbuka} transparent animationType="slide" onRequestClose={() => setModalTerbuka(false)}>
        <KeyboardAvoidingView
          style={styles.lapisanModal}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <GradientBackground style={styles.isiModal}>
            <Text style={styles.judulModal}>Atur anggaran</Text>
            <Text style={styles.labelModal}>Kategori pengeluaran</Text>
            <View style={styles.pilihanKategori}>
              {kategoriKeluar.map((kategori) => (
                <TouchableOpacity
                  key={kategori}
                  style={[styles.chip, kategoriModal === kategori && styles.chipAktif]}
                  onPress={() => setKategoriModal(kategori)}
                >
                  <Text style={[styles.teksChip, kategoriModal === kategori && styles.teksChipAktif]}>
                    {labelKategori(kategori, 'keluar', kategoriCustom)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.labelModal}>Batas anggaran (Rp)</Text>
            <TextInput
              style={styles.inputAnggaran}
              value={jumlahAnggaran}
              onChangeText={setJumlahAnggaran}
              keyboardType="numeric"
              placeholder="Contoh: 500000"
            />
            <View style={styles.aksiModal}>
              <TouchableOpacity onPress={() => setModalTerbuka(false)}>
                <Text style={styles.tautan}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.simpanAnggaran} onPress={simpanFormAnggaran}>
                <Text style={styles.teksSimpanAnggaran}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </GradientBackground>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  tombolEkspor: { paddingVertical: 8, paddingLeft: 12 },
  teksEkspor: { color: '#75639B', fontWeight: '700', fontSize: 13 },
  daftar: { padding: 20, paddingBottom: 150 },
  kartuSaldo: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, marginBottom: 14 },
  labelKecil: { color: '#5E5878', fontSize: 14 },
  saldo: { color: '#433C5C', fontSize: 30, fontWeight: '700', marginTop: 6 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 4,
  },
  panah: { paddingHorizontal: 18, paddingVertical: 2 },
  teksPanah: { fontSize: 28, color: '#433C5C' },
  bulan: { fontSize: 17, fontWeight: '700', color: '#433C5C' },
  ringkasan: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  kartuRingkasan: { flex: 1, borderRadius: 16, padding: 16 },
  labelRingkasan: { color: '#5E5878', fontSize: 13, marginBottom: 5 },
  nilaiRingkasan: { fontSize: 16, fontWeight: '700' },
  judulBagian: { fontSize: 17, fontWeight: '700', color: '#433C5C', marginBottom: 10, marginTop: 8 },
  kartuGrafik: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  legenda: { width: '100%', gap: 10, marginTop: 12 },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titikLegenda: { width: 10, height: 10, borderRadius: 5 },
  namaLegenda: { flex: 1, color: '#433C5C', fontWeight: '600' },
  nilaiLegenda: { color: '#5E5878', fontSize: 12 },
  namaDanWarna: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  titikKategori: { width: 10, height: 10, borderRadius: 5 },
  daftarKategori: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 14, marginBottom: 14 },
  itemKategori: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1ECF8',
  },
  namaKategoriRingkas: { color: '#433C5C', fontWeight: '600' },
  nilaiKategoriRingkas: { color: '#5E5878', fontSize: 12 },
  kosong: { color: '#5E5878', marginBottom: 16 },
  judulAnggaran: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tautan: { color: '#75639B', fontWeight: '700' },
  kartuAnggaran: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 9 },
  kepalaAnggaran: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  namaAnggaran: { color: '#433C5C', fontWeight: '700', fontSize: 15 },
  aksiAnggaran: { flexDirection: 'row', gap: 14 },
  tautanHapus: { color: '#9B3D4A', fontWeight: '600' },
  rincianAnggaran: { color: '#5E5878', fontSize: 13, marginVertical: 8 },
  jalur: { height: 8, backgroundColor: '#F1ECF8', borderRadius: 5, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 5 },
  peringatanAnggaran: { color: '#9B3D4A', fontWeight: '600', fontSize: 12, marginTop: 8 },
  petunjuk: { fontSize: 12, color: '#5E5878', marginBottom: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  teksTransaksi: { flex: 1 },
  kategori: { fontSize: 15, fontWeight: '600', color: '#433C5C' },
  catatan: { fontSize: 12, color: '#5E5878', marginTop: 3 },
  masuk: { color: '#2F6B4F', fontWeight: '600' },
  keluar: { color: '#9B3D4A', fontWeight: '600' },
  tombolTambah: {
    position: 'absolute',
    right: 22,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#C9B8E8',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  teksTambah: { color: '#433C5C', fontSize: 34, lineHeight: 38, fontWeight: '400' },
  lapisanModal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(40, 35, 55, 0.3)' },
  isiModal: {
    flex: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
    padding: 22,
  },
  judulModal: { color: '#433C5C', fontSize: 20, fontWeight: '700', marginBottom: 18 },
  labelModal: { color: '#5E5878', fontSize: 13, marginBottom: 8 },
  pilihanKategori: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  chip: { backgroundColor: '#F1ECF8', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20 },
  chipAktif: { backgroundColor: '#C9B8E8' },
  teksChip: { color: '#5E5878', fontWeight: '600' },
  teksChipAktif: { color: '#433C5C' },
  inputAnggaran: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DDEE',
    padding: 14,
    fontSize: 16,
    color: '#433C5C',
  },
  aksiModal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 },
  simpanAnggaran: { backgroundColor: '#C9B8E8', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 22 },
  teksSimpanAnggaran: { color: '#433C5C', fontWeight: '700' },
});
