import type { ExpoConfig } from 'expo/config';

/**
 * PetVida · APK de la app del propietario.
 *   EXPO_PUBLIC_WEB_URL  dirección HTTPS de la página publicada (Railway). La fija cada perfil de eas.json.
 * El projectId de EAS se completa con «eas init» (queda en extra.eas.projectId).
 * Guía: docs/apk-movil.md.
 */
const config: ExpoConfig = {
  name: 'PetVida',
  slug: 'petvida',
  owner: 'alvarochirino',
  scheme: 'petvida',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  newArchEnabled: true,
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#FFF6F9'
  },
  android: {
    package: 'bo.ocoro.petvida',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#FFF6F9'
    },
    edgeToEdgeEnabled: true,
    // Sólo Internet: la app no usa cámara, ubicación ni archivos del teléfono.
    permissions: ['INTERNET'],
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.SYSTEM_ALERT_WINDOW']
  },
  ios: {
    bundleIdentifier: 'bo.ocoro.petvida',
    supportsTablet: false
  },
  plugins: ['expo-splash-screen'],
  extra: {
    webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? 'http://10.0.2.2:8080',
    eas: {}
  }
};

export default config;
