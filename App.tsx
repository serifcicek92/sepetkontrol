import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Share, Vibration } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import BarcodeScanner from './src/components/BarcodeScanner';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Checkbox from 'expo-checkbox';
import { Audio } from 'expo-av';

function MainContent() {
  const [liste, setListe] = useState<SepetVerisi[]>([]);
  const [sonOkunan, setSonOkunan] = useState<string>('---');
  const [sepetUyarisiAktif, setSepetUyarisiAktif] = useState<boolean>(true);
  
  // YENİ UYARI SİSTEMİ STATE'LERİ
  const [uyariGorunur, setUyariGorunur] = useState<boolean>(false);
  const [bekleyenSepet, setBekleyenSepet] = useState<string | null>(null);

  const hataSesi = useRef<Audio.Sound | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    async function sesiHazirla() {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false, 
        });

        const { sound } = await Audio.Sound.createAsync(
          require('./assets/soundshelfstudio-ui-error-pop-515668.mp3') 
        );
        await sound.setVolumeAsync(1.0); 
        hataSesi.current = sound; 
      } catch (error) {
        console.log("Ses yüklenemedi", error);
      }
    }
    sesiHazirla();
    return () => { if (hataSesi.current) hataSesi.current.unloadAsync(); };
  }, []);

  const hataSesiCal = async () => {
    if (hataSesi.current) {
      try {
        await hataSesi.current.setPositionAsync(0);
        await hataSesi.current.playAsync(); 
      } catch (e) {
        console.log("Ses çalma hatası", e);
      }
    }
    Vibration.vibrate([100, 300, 100, 300]); 
  };

  useEffect(() => {
    const veriyiYukle = async () => {
      try {
        const kayitliVeri = await AsyncStorage.getItem('@sepet_listesi');
        if (kayitliVeri !== null) setListe(JSON.parse(kayitliVeri));
      } catch (e) { console.error(e); }
    };
    veriyiYukle();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem('@sepet_listesi', JSON.stringify(liste));
  }, [liste]);

  const barkodCozumle = (barkod: string) => {
    const b = barkod.trim();
    
    // 1. KONTROL: EKRANDA UYARI VAR MI?
    // Ekranda uyarı varken adam ne okutursa okutsun (S1234, S01011234, 12345 vs fark etmez) SADECE bağıracak ve listeye hiçbir şey eklemeyecek!
    if (uyariGorunur) {
      hataSesiCal(); 
      return;
    }

    setSonOkunan(b);

    // 2. KONTROL: YENİ SEPET Mİ OKUTULDU?
    if (sepetUyarisiAktif && b.length === 5 && b.startsWith('S')) {
      setBekleyenSepet(b); // Eklenecek sepeti hafızaya al
      setUyariGorunur(true); // Özel uyarı ekranını aç
      hataSesiCal(); // İlk okutma sesi
      return;
    }

    // NORMAL OKUMALAR (Uyarı yokken)
    if (b.length === 5) listeyeEkle(b, 'Kısa');
    else if (b.length === 9) listeyeEkle(b, 'Uzun');
  };

  const listeyeEkle = (b: string, tip: 'Kısa' | 'Uzun') => {
    if (liste.some(item => item.id === b)) return;

    setListe((prev) => {
      const index = prev.findIndex(item => tip === 'Kısa' ? item.tip === 'Kısa' : (item.sube === b.substring(1, 3) && item.cep === b.substring(3, 5)));
      if (index !== -1) {
        const yeni = [...prev];
        yeni[index].adet += 1;
        yeni[index].id = b;
        return yeni;
      }
      const yeniKayit: SepetVerisi = {
        id: b, tip, adet: 1, sepet: 'GENEL',
        sube: tip === 'Uzun' ? b.substring(1, 3) : '-',
        cep: tip === 'Uzun' ? b.substring(3, 5) : '-'
      };
      return [...prev, yeniKayit];
    });
  };

  // UYARI ONAYLANINCA ÇALIŞACAK FONKSİYON
  const uyariyiOnayla = () => {
    setUyariGorunur(false);
    if (bekleyenSepet) {
      listeyeEkle(bekleyenSepet, 'Kısa');
    }
    setBekleyenSepet(null);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top > 0 ? insets.top : 20, paddingBottom: insets.bottom > 0 ? insets.bottom : 20 }]}>
      
      {/* ------------------------------------------------------------------ */}
      {/* İŞTE SİHRİN OLDUĞU YER: KENDİ ÖZEL UYARI PENCEREMİZ (CUSTOM MODAL) */}
      {/* Alert yerine bunu kullanıyoruz, böylece input arkada dinlemeye devam edebiliyor! */}
      {/* ------------------------------------------------------------------ */}
      {uyariGorunur && (
        <View style={styles.overlay}>
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>⚠️ DİKKAT ⚠️</Text>
            <Text style={styles.alertMessage}>
              <Text style={{fontWeight: 'bold', color: '#000'}}>{bekleyenSepet}</Text> numaralı sepet barkodu algılandı!
            </Text>
            <Text style={styles.alertAltMessage}>Lütfen onaylayın.</Text>
            
            <TouchableOpacity style={styles.alertButton} onPress={uyariyiOnayla}>
              <Text style={styles.alertButtonText}>TAMAM (LİSTEYE EKLE)</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.ustPanel}>
        <View style={styles.sonOkunanBox}>
          <Text style={styles.ustEtiket}>SON OKUNAN</Text>
          <Text style={styles.sonOkunanText}>{sonOkunan}</Text>
        </View>

        <View style={styles.checkboxContainer} pointerEvents="auto">
          <Checkbox
            value={sepetUyarisiAktif}
            onValueChange={setSepetUyarisiAktif}
            color={sepetUyarisiAktif ? '#ff4444' : undefined}
            style={{ width: 30, height: 30 }}
          />
          <Text style={styles.checkboxLabel}>Sepet Uyarısı</Text>
        </View>
      </View>

      <BarcodeScanner onScan={barkodCozumle} isActive={true} />

      <FlatList
        data={liste}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.item, item.tip === 'Kısa' && { borderLeftColor: '#ff4444' }]}>
            <View>
              <Text style={styles.itemTextBold}>
                {item.tip === 'Kısa' ? 'SEPET GRUBU' : `ŞUBE: ${item.sube} | CEP: ${item.cep}`}
              </Text>
              <Text style={styles.itemSubText}>Son Okunan: {item.id}</Text>
            </View>
            <Text style={styles.adetText}>x{item.adet}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <TouchableOpacity style={styles.btn} onPress={async () => {
           if (liste.length === 0) return;
           let csvContent = "Tip;Sube;Cep;Sepet;Adet\n";
           liste.forEach(i => csvContent += `${i.tip};${i.sube};${i.cep};${i.sepet};${i.adet}\n`);
           try { await Share.share({ message: csvContent, title: 'Sepet Verileri' }); } catch(e){}
        }}>
          <Text style={styles.btnText}>DIŞA AKTAR</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setListe([])} style={[styles.btn, { backgroundColor: '#444', marginTop: 10 }]}>
          <Text style={styles.btnText}>TEMİZLE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 15, backgroundColor: '#f0f2f5' },
  
  /* YENİ UYARI EKRANI STİLLERİ */
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center', alignItems: 'center',
    zIndex: 999, elevation: 999
  },
  alertBox: {
    backgroundColor: '#fff', width: '85%', padding: 25,
    borderRadius: 15, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25, shadowRadius: 4, elevation: 5
  },
  alertTitle: { fontSize: 24, fontWeight: 'bold', color: '#ff4444', marginBottom: 15 },
  alertMessage: { fontSize: 18, color: '#333', textAlign: 'center', marginBottom: 5 },
  alertAltMessage: { fontSize: 14, color: '#666', marginBottom: 25 },
  alertButton: { backgroundColor: '#007AFF', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 10, width: '100%', alignItems: 'center' },
  alertButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },

  /* ESKİ STİLLER */
  ustPanel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 15, borderRadius: 12, elevation: 3, marginBottom: 10 },
  sonOkunanBox: { flex: 1 },
  ustEtiket: { fontSize: 10, color: '#888', fontWeight: 'bold' },
  sonOkunanText: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  checkboxContainer: { flexDirection: 'row', alignItems: 'center', marginLeft: 10 },
  checkboxLabel: { marginLeft: 8, fontSize: 13, fontWeight: '500' },
  item: { flexDirection: 'row', justifyContent: 'space-between', padding: 15, backgroundColor: '#fff', marginBottom: 8, borderRadius: 10, borderLeftWidth: 5, borderLeftColor: '#007AFF' },
  itemTextBold: { fontWeight: 'bold', fontSize: 14 },
  itemSubText: { color: '#999', fontSize: 11 },
  adetText: { fontSize: 20, fontWeight: 'bold', color: '#007AFF' },
  footer: { paddingBottom: 5 },
  btn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold' }
});

interface SepetVerisi {
  id: string; tip: 'Kısa' | 'Uzun'; sube: string; cep: string; sepet: string; adet: number;
}