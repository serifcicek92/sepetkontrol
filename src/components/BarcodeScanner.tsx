import React, { useRef, useEffect } from 'react';
import { TextInput, Keyboard } from 'react-native';

interface BarcodeScannerProps {
  onScan: (barkod: string) => void;
  isActive?: boolean;
}

const BarcodeScanner = ({ onScan, isActive = true }: BarcodeScannerProps) => {
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    if (isActive) {
      interval = setInterval(() => {
        const isKeyboardVisible = Keyboard.isVisible(); 
        
        if (!isKeyboardVisible && inputRef.current && !inputRef.current.isFocused()) {
          inputRef.current.focus();
        }
      }, 500);
    }

    return () => clearInterval(interval);
  }, [isActive]);

  // YENİ MANTIK BURADA: Harf harf state'den değil, işlem bitince native olaydan tam metni alıyoruz
  const handleOkundu = (e: any) => {
    // Okuyucu Enter'a bastığı an içindeki TAM metni al
    const okunanTamBarkod = e.nativeEvent.text; 
    
    if (okunanTamBarkod && okunanTamBarkod.trim() !== '') {
      onScan(okunanTamBarkod);          // Parent sayfaya (AnaEkran'a) gönder
      inputRef.current?.clear();        // Yeni okuma için input'un içini temizle
    }
  };

  return (
    <TextInput
      ref={inputRef}
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      showSoftInputOnFocus={false}
      autoFocus={isActive}
      
      // DİKKAT: value ve onChangeText KULLANMIYORUZ! (State yavaşlığı bitti)
      onSubmitEditing={handleOkundu} 
      
      // KRİTİK AYAR: Enter'a basınca input odağı kaybetmesin, hemen yenisini okumaya hazır olsun
      blurOnSubmit={false} 
      
      autoCapitalize="none"
      autoCorrect={false}
      editable={isActive}
    />
  );
};

export default BarcodeScanner;