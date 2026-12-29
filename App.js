import { Suspense } from 'react';
import { ActivityIndicator } from 'react-native';
import { SQLiteProvider } from 'expo-sqlite';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { initDb } from './db';
import { TransaksiProvider } from './context/TransaksiContext';
import GradientBackground from './components/GradientBackground';
import Beranda from './screens/Beranda';
import Tambah from './screens/Tambah';

const Stack = createNativeStackNavigator();

// Tampilan sementara selagi database disiapkan
function Memuat() {
  return (
    <GradientBackground style={{ justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color="#C9B8E8" />
    </GradientBackground>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Memuat />}>
      {/* Semua komponen di dalam sini bisa mengakses database */}
      <SQLiteProvider databaseName="keuangan.db" onInit={initDb} useSuspense>
        {/* Semua komponen di dalam sini bisa mengakses data transaksi (Context) */}
        <TransaksiProvider>
          <GradientBackground>
            <NavigationContainer>
              <StatusBar style="dark" />
              <Stack.Navigator
                screenOptions={{
                  headerStyle: { backgroundColor: 'transparent' },
                  headerShadowVisible: false,
                  headerTintColor: '#433C5C',
                  headerTitleStyle: { color: '#433C5C', fontWeight: '700' },
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              >
                <Stack.Screen name="Beranda" component={Beranda} options={{ title: 'Catatan Keuangan' }} />
                <Stack.Screen name="Tambah" component={Tambah} options={{ title: 'Tambah Transaksi' }} />
              </Stack.Navigator>
            </NavigationContainer>
          </GradientBackground>
        </TransaksiProvider>
      </SQLiteProvider>
    </Suspense>
  );
}