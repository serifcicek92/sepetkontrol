import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Alert, Share } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import BarcodeScanner from './src/components/BarcodeScanner';
import AsyncStorage from '@react-native-async-storage/async-storage';

// İçerik kısmını ayrı bir bileşene alıyoruz ki SafeAreaProvider içinde kalsın
function MainContent() {
  const [liste, setListe] = useState<SepetVerisi[]>([]);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const veriyiYukle = async () => {
      try {
        const kayitliVeri = await AsyncStorage.getItem('@sepet_listesi');
        if (kayitliVeri !== null) {
          setListe(JSON.parse(kayitliVeri));
        }
      } catch (e) {
        console.error("Veri yükleme hatası:", e);
      }
    };
    veriyiYukle();
  }, []);

  useEffect(() => {
    const veriyiKaydet = async () => {
      try {
        await AsyncStorage.setItem('@sepet_listesi', JSON.stringify(liste));
      } catch (e) {
        console.error("Veri kaydetme hatası:", e);
      }
    };
    veriyiKaydet();
  }, [liste]);

  const barkodCozumle = (barkod: string) => {
    const b = barkod.trim();

    // 1. TAM BARKOD KONTROLÜ: Bu barkod (ID) daha önce okutulduysa direkt çık (Sayma)
    const zatenOkutuldu = liste.some(item => item.id === b);
    if (zatenOkutuldu) {
      console.log("Bu barkod zaten listede mevcut:", b);
      return;
    }

    let yeniKayit: Omit<SepetVerisi, 'adet'> | null = null;

    // 2. FORMAT AYIRMA
    if (b.length === 5 && b.startsWith('S')) {
      yeniKayit = {
        id: b,
        tip: 'Kısa',
        sube: '-',
        cep: '-',
        sepet: 'GENEL',
      };
    } else if (b.length === 9 && b.startsWith('S')) {
      yeniKayit = {
        id: b,
        tip: 'Uzun',
        sube: b.substring(1, 3),
        cep: b.substring(3, 5),
        sepet: 'GENEL',
      };
    } else {
      return; // Format dışı ise işlem yapma
    }

    // 3. GRUPLAYARAK SAYMA
    setListe((prevListe) => {
      const varOlanIndex = prevListe.findIndex((item) => {
        // 5 haneliler (Kısa) tek bir grupta toplanır
        if (yeniKayit?.tip === 'Kısa') return item.tip === 'Kısa';
        // 9 haneliler (Uzun) şube ve cep koduna göre gruplanır
        return item.sube === yeniKayit?.sube && item.cep === yeniKayit?.cep;
      });

      if (varOlanIndex !== -1) {
        const yeniListe = [...prevListe];
        yeniListe[varOlanIndex].adet += 1;
        // Kayıttaki 'id'yi güncelliyoruz ki 'zatenOkutuldu' kontrolü için son barkod referans alınsın
        // Ancak bu sadece tekil kontrol içindir, istersen bir 'okutulanlar' dizisi de tutabilirsin.
        yeniListe[varOlanIndex].id = b;
        return yeniListe;
      }

      return [...prevListe, { ...yeniKayit, adet: 1 } as SepetVerisi];
    });
  };

  const disariAktar = async () => {
    if (liste.length === 0) return;
    let csvContent = "Tip;Sube;Cep;Sepet;Adet\n";
    liste.forEach(item => {
      csvContent += `${item.tip};${item.sube};${item.cep};${item.sepet};${item.adet}\n`;
    });

    try {
      await Share.share({ message: csvContent, title: 'Sepet Verileri' });
    } catch (error) { console.log(error); }
  };

  return (
    <View style={[styles.container, {
      paddingTop: insets.top > 0 ? insets.top : 20,
      paddingBottom: insets.bottom > 0 ? insets.bottom : 10
    }]}>
      <Text style={styles.baslik}>Barkod Okuyucu Terminal</Text>

      <BarcodeScanner onScan={barkodCozumle} />

      <FlatList
        data={liste}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View>
              <Text style={styles.itemTextBold}>
                {item.tip === 'Kısa' ? '5 Haneli Sepetler' : `Şube: ${item.sube} | Cep: ${item.cep}`}
              </Text>
              <Text style={styles.itemSubText}>Son Okunan: {item.id}</Text>
            </View>
            <Text style={styles.adetText}>x{item.adet}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <TouchableOpacity style={styles.btn} onPress={disariAktar}>
          <Text style={styles.btnText}>DIŞA AKTAR (CSV)</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setListe([])} style={[styles.btn, { backgroundColor: '#ff4444', marginTop: 10 }]}>
          <Text style={styles.btnText}>LİSTEYİ TEMİZLE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ANA GİRİŞ: SafeAreaProvider ile sarmalıyoruz
export default function App() {
  return (
    <SafeAreaProvider>
      <MainContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, backgroundColor: '#f5f5f5' },
  baslik: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    backgroundColor: '#fff',
    marginBottom: 10,
    borderRadius: 8,
    elevation: 2
  },
  itemTextBold: { fontWeight: 'bold', fontSize: 15, color: '#333' },
  itemSubText: { color: '#888', fontSize: 12, marginTop: 4 },
  adetText: { fontSize: 22, fontWeight: 'bold', color: '#007AFF' },
  footer: { marginTop: 10 },
  btn: { backgroundColor: '#007AFF', padding: 15, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold' }
});

interface SepetVerisi {
  id: string;
  tip: 'Kısa' | 'Uzun';
  sube: string;
  cep: string;
  sepet: string;
  adet: number;
}