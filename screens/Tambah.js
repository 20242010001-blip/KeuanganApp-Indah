import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GradientBackground from '../components/GradientBackground';
import { useTransaksi } from '../context/TransaksiContext';
import {
  hariIni,
  labelKategori,
  metadataKategori,
  PILIHAN_EMOJI_KATEGORI,
  tanggalValid,
} from '../utils';

export default function Tambah({ navigation, route }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const {
    tambah,
    ubah,
    kategoriCustom,
    kategoriKeluar,
    kategoriMasuk,
    tambahKategori,
    ubahKategori,
    hapusKategori,
  } = useTransaksi();
  const id = route.params?.id;
  const isEdit = id !== undefined && id !== null;
  const [jenis, setJenis] = useState('keluar');
  const [jumlah, setJumlah] = useState('');
  const [kategori, setKategori] = useState(kategoriKeluar[0]);
  const [catatan, setCatatan] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [memuat, setMemuat] = useState(isEdit);
  const [menyimpan, setMenyimpan] = useState(false);
  const [modalKategoriTerbuka, setModalKategoriTerbuka] = useState(false);
  const [idKategoriEdit, setIdKategoriEdit] = useState(null);
  const [jenisKategoriModal, setJenisKategoriModal] = useState('keluar');
  const [namaKategoriBaru, setNamaKategoriBaru] = useState('');
  const [emojiKategoriBaru, setEmojiKategoriBaru] = useState(PILIHAN_EMOJI_KATEGORI[0]);

  const daftarKategori = jenis === 'keluar' ? kategoriKeluar : kategoriMasuk;

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Edit Transaksi' : 'Tambah Transaksi' });
    if (!isEdit) return undefined;

    let aktif = true;
    async function muatTransaksi() {
      const idAngka = Number(id);
      if (!Number.isInteger(idAngka) || idAngka <= 0) {
        Alert.alert('Transaksi tidak ditemukan', 'ID transaksi tidak valid.');
        navigation.goBack();
        return;
      }
      try {
        const transaksi = await db.getFirstAsync('SELECT * FROM transaksi WHERE id = ?', [idAngka]);
        if (!aktif) return;
        if (!transaksi) {
          Alert.alert('Transaksi tidak ditemukan', 'Data transaksi ini sudah tidak tersedia.');
          navigation.goBack();
          return;
        }
        setJenis(transaksi.jenis);
        setJumlah(String(transaksi.jumlah));
        setKategori(transaksi.kategori);
        setCatatan(transaksi.catatan || '');
        setTanggal(transaksi.tanggal);
        setMemuat(false);
      } catch (error) {
        if (aktif) {
          Alert.alert('Gagal memuat transaksi', String(error));
          navigation.goBack();
        }
      }
    }

    muatTransaksi();
    return () => {
      aktif = false;
    };
  }, [db, id, isEdit, navigation]);

  function pilihJenis(nilai) {
    setJenis(nilai);
    setKategori(nilai === 'keluar' ? kategoriKeluar[0] : kategoriMasuk[0]);
  }

  function bukaKategoriBaru() {
    setIdKategoriEdit(null);
    setJenisKategoriModal(jenis);
    setNamaKategoriBaru('');
    setEmojiKategoriBaru(PILIHAN_EMOJI_KATEGORI[0]);
    setModalKategoriTerbuka(true);
  }

  function bukaKategoriEdit(kategoriCustomItem) {
    setIdKategoriEdit(kategoriCustomItem.id);
    setJenisKategoriModal(kategoriCustomItem.jenis);
    setNamaKategoriBaru(kategoriCustomItem.nama);
    setEmojiKategoriBaru(kategoriCustomItem.emoji);
    setModalKategoriTerbuka(true);
  }

  async function simpanKategoriBaru() {
    const namaBersih = namaKategoriBaru.trim();
    if (!namaBersih) {
      Alert.alert('Nama kategori kosong', 'Masukkan nama kategori terlebih dahulu.');
      return;
    }

    try {
      if (idKategoriEdit === null) {
        await tambahKategori(jenisKategoriModal, namaBersih, emojiKategoriBaru);
      } else {
        await ubahKategori(idKategoriEdit, namaBersih, emojiKategoriBaru);
      }
      setKategori(namaBersih);
      setModalKategoriTerbuka(false);
    } catch (error) {
      Alert.alert('Kategori tidak dapat disimpan', String(error.message || error));
    }
  }

  async function hapusKategoriPilihan() {
    if (idKategoriEdit === null) return;
    try {
      const hasil = await hapusKategori(idKategoriEdit);
      if (hasil.perluKonfirmasi) {
        Alert.alert(
          'Hapus kategori?',
          `${hasil.jumlahTransaksi} transaksi akan dipindahkan ke "Lainnya".`,
          [
            { text: 'Batal', style: 'cancel' },
            {
              text: 'Hapus',
              style: 'destructive',
              onPress: async () => {
                try {
                  await hapusKategori(idKategoriEdit, true);
                  setKategori('Lainnya');
                  setModalKategoriTerbuka(false);
                } catch (error) {
                  Alert.alert('Kategori tidak dapat dihapus', String(error.message || error));
                }
              },
            },
          ]
        );
        return;
      }
      setKategori('Lainnya');
      setModalKategoriTerbuka(false);
    } catch (error) {
      Alert.alert('Kategori tidak dapat dihapus', String(error.message || error));
    }
  }

  async function simpan() {
    const angka = parseInt(jumlah.replace(/\D/g, ''), 10);
    if (isNaN(angka) || angka <= 0) {
      Alert.alert('Jumlah tidak valid', 'Masukkan jumlah lebih dari 0.');
      return;
    }
    const tanggalBersih = tanggal.trim();
    if (!tanggalValid(tanggalBersih)) {
      Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD, contoh 2026-11-30.');
      return;
    }

    setMenyimpan(true);
    try {
      const data = { jenis, jumlah: angka, kategori, catatan: catatan.trim(), tanggal: tanggalBersih };
      if (isEdit) await ubah(Number(id), data);
      else await tambah(data);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Gagal menyimpan', String(error));
    } finally {
      setMenyimpan(false);
    }
  }

  if (memuat) {
    return (
      <GradientBackground style={styles.memuat}>
        <ActivityIndicator size="large" color="#C9B8E8" />
      </GradientBackground>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.konten}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.labelJumlah}>Jumlah</Text>
        <View style={styles.barisJumlah}>
          <Text style={styles.rupiah}>Rp</Text>
          <TextInput
            style={styles.inputJumlah}
            value={jumlah}
            onChangeText={(nilai) => setJumlah(nilai.replace(/\D/g, ''))}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#B5AEC4"
            accessibilityLabel="Jumlah dalam rupiah"
          />
        </View>

        <View style={styles.pilihanJenis}>
          {[['keluar', 'Pengeluaran'], ['masuk', 'Pemasukan']].map(([nilai, label]) => (
            <TouchableOpacity
              key={nilai}
              style={[styles.tombolJenis, jenis === nilai && styles.tombolJenisAktif]}
              onPress={() => pilihJenis(nilai)}
            >
              <Text style={[styles.teksJenis, jenis === nilai && styles.teksJenisAktif]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Kategori</Text>
        <View style={styles.gridKategori}>
          {daftarKategori.map((nama) => (
            <TouchableOpacity
              key={nama}
              style={[styles.kartuKategori, kategori === nama && styles.kartuKategoriAktif]}
              onPress={() => setKategori(nama)}
              onLongPress={() => {
                const custom = kategoriCustom.find(
                  (item) => item.jenis === jenis && item.nama === nama
                );
                if (custom) bukaKategoriEdit(custom);
              }}
            >
              <View style={styles.isiKategori}>
                <View style={[
                  styles.titikKategori,
                  { backgroundColor: metadataKategori(nama, jenis, kategoriCustom).warna },
                ]} />
                <Text style={[styles.teksKategori, kategori === nama && styles.teksKategoriAktif]}>
                  {labelKategori(nama, jenis, kategoriCustom)}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.tombolKategoriBaru} onPress={bukaKategoriBaru}>
            <Text style={styles.teksKategoriBaru}>+ Kategori</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Tanggal (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={tanggal}
          onChangeText={setTanggal}
          placeholder="2026-11-30"
          placeholderTextColor="#B5AEC4"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Catatan</Text>
        <TextInput
          style={[styles.input, styles.inputCatatan]}
          value={catatan}
          onChangeText={setCatatan}
          placeholder="Tambahkan catatan (opsional)"
          placeholderTextColor="#B5AEC4"
          multiline
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TouchableOpacity
          style={[styles.simpan, menyimpan && styles.simpanNonaktif]}
          onPress={simpan}
          disabled={menyimpan}
        >
          <Text style={styles.teksSimpan}>{menyimpan ? 'Menyimpan...' : 'Simpan'}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={modalKategoriTerbuka}
        transparent
        animationType="slide"
        onRequestClose={() => setModalKategoriTerbuka(false)}
      >
        <KeyboardAvoidingView
          style={styles.lapisanModal}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <GradientBackground style={styles.isiModalKategori}>
            <Text style={styles.judulModalKategori}>
              {idKategoriEdit === null ? 'Tambah Kategori' : 'Edit Kategori'}
            </Text>
            <Text style={styles.labelModal}>Nama kategori</Text>
            <TextInput
              style={styles.inputModal}
              value={namaKategoriBaru}
              onChangeText={setNamaKategoriBaru}
              placeholder="Contoh: Kesehatan"
              placeholderTextColor="#B5AEC4"
              autoFocus
            />
            <Text style={styles.labelModal}>Pilih emoji</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pilihanEmoji}
              keyboardShouldPersistTaps="handled"
            >
              {PILIHAN_EMOJI_KATEGORI.map((emoji, index) => (
                <TouchableOpacity
                  key={`${emoji}-${index}`}
                  style={[styles.tombolEmoji, emojiKategoriBaru === emoji && styles.tombolEmojiAktif]}
                  onPress={() => setEmojiKategoriBaru(emoji)}
                  accessibilityLabel={`Pilih emoji ${emoji}`}
                >
                  <Text style={styles.emoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.aksiModalKategori}>
              {idKategoriEdit !== null ? (
                <TouchableOpacity onPress={hapusKategoriPilihan}>
                  <Text style={styles.tautanHapusKategori}>Hapus</Text>
                </TouchableOpacity>
              ) : <View />}
              <View style={styles.tombolModalKanan}>
                <TouchableOpacity onPress={() => setModalKategoriTerbuka(false)}>
                  <Text style={styles.tautanModal}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.tombolSimpanKategori} onPress={simpanKategoriBaru}>
                  <Text style={styles.teksSimpanKategori}>Simpan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </GradientBackground>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  memuat: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1, backgroundColor: 'transparent' },
  konten: { padding: 20, paddingBottom: 24 },
  labelJumlah: { color: '#5E5878', fontSize: 15, fontWeight: '600', marginBottom: 6 },
  barisJumlah: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  rupiah: { color: '#5E5878', fontSize: 24, fontWeight: '600' },
  inputJumlah: { flex: 1, color: '#433C5C', fontSize: 34, fontWeight: '700', paddingVertical: 16, paddingLeft: 10 },
  pilihanJenis: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  tombolJenis: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: 13,
    backgroundColor: '#F1ECF8',
  },
  tombolJenisAktif: { backgroundColor: '#C9B8E8' },
  teksJenis: { color: '#5E5878', fontWeight: '700' },
  teksJenisAktif: { color: '#433C5C' },
  label: { fontSize: 14, color: '#5E5878', fontWeight: '600', marginBottom: 8 },
  gridKategori: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 22 },
  kartuKategori: {
    width: '31.5%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 9,
    paddingHorizontal: 4,
  },
  kartuKategoriAktif: { backgroundColor: '#C9B8E8' },
  teksKategori: { color: '#5E5878', fontWeight: '600', fontSize: 13 },
  teksKategoriAktif: { color: '#433C5C' },
  isiKategori: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  titikKategori: { width: 7, height: 7, borderRadius: 4 },
  tombolKategoriBaru: {
    width: '31.5%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1ECF8',
    borderRadius: 12,
    marginBottom: 9,
    paddingHorizontal: 4,
  },
  teksKategoriBaru: { color: '#75639B', fontWeight: '700', fontSize: 13 },
  input: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    fontSize: 16,
    color: '#433C5C',
    marginBottom: 20,
  },
  inputCatatan: { minHeight: 72, textAlignVertical: 'top' },
  footer: { backgroundColor: 'transparent', paddingHorizontal: 20, paddingTop: 12 },
  simpan: { backgroundColor: '#C9B8E8', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  simpanNonaktif: { opacity: 0.65 },
  teksSimpan: { color: '#433C5C', fontWeight: '700', fontSize: 16 },
  lapisanModal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(40, 35, 55, 0.3)' },
  isiModalKategori: {
    flex: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
    padding: 22,
  },
  judulModalKategori: { color: '#433C5C', fontSize: 20, fontWeight: '700', marginBottom: 18 },
  labelModal: { color: '#5E5878', fontSize: 13, marginBottom: 8 },
  inputModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#433C5C',
    marginBottom: 18,
  },
  pilihanEmoji: { gap: 8, paddingVertical: 4, paddingRight: 8 },
  tombolEmoji: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tombolEmojiAktif: { backgroundColor: '#C9B8E8' },
  emoji: { fontSize: 23 },
  aksiModalKategori: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22 },
  tombolModalKanan: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  tautanModal: { color: '#75639B', fontWeight: '700' },
  tautanHapusKategori: { color: '#9B3D4A', fontWeight: '700' },
  tombolSimpanKategori: { backgroundColor: '#C9B8E8', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20 },
  teksSimpanKategori: { color: '#433C5C', fontWeight: '700' },
});
