// PetVida · contenedor nativo de la app del propietario.
// Abre la página publicada (la misma que usa el navegador) dentro de un WebView. La página detecta
// «PetVidaApp/» en el agente de usuario y se muestra a pantalla completa, sólo con la app del propietario
// y con la sesión guardada entre aperturas. Los cambios de la interfaz llegan sin publicar otro APK.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Constants from 'expo-constants';
import { WebView, type WebViewNavigation } from 'react-native-webview';

SplashScreen.preventAutoHideAsync().catch(() => {});

const WEB_URL: string = (Constants.expoConfig?.extra?.webUrl as string) ?? '';
const ORIGEN = (() => { try { return new URL(WEB_URL).origin; } catch { return ''; } })();
const VERSION = Constants.expoConfig?.version ?? '1.0.0';
const FONDO = '#FFF6F9';
const ROSA = '#C9306F';

// El botón Atrás de Android pregunta a la página si puede volver; si no, cierra la app.
const PREGUNTAR_ATRAS = `window.ReactNativeWebView.postMessage(JSON.stringify({ atras: !!(window.petvidaAtras && window.petvidaAtras()) })); true;`;

export default function App() {
  const web = useRef<WebView>(null);
  const [error, setError] = useState(false);
  const [clave, setClave] = useState(0);

  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      if (error) return false;
      web.current?.injectJavaScript(PREGUNTAR_ATRAS);
      return true;
    });
    return () => s.remove();
  }, [error]);

  const alMensaje = useCallback((e: { nativeEvent: { data: string } }) => {
    try { if (JSON.parse(e.nativeEvent.data).atras === false) BackHandler.exitApp(); } catch { /* otro mensaje */ }
  }, []);

  // Sólo la página de PetVida se abre dentro de la app. Videollamadas, mapas, teléfono, WhatsApp
  // y la pasarela de pago se abren en su aplicación o en el navegador del teléfono.
  const permitir = useCallback((req: WebViewNavigation) => {
    if (req.url.startsWith(ORIGEN) || req.url === 'about:blank') return true;
    Linking.openURL(req.url).catch(() => {});
    return false;
  }, []);

  const reintentar = () => { setError(false); setClave((k) => k + 1); };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={estilos.raiz} edges={['top', 'bottom', 'left', 'right']}>
        {error ? (
          <View style={estilos.centro}>
            <Text style={estilos.titulo}>Sin conexión</Text>
            <Text style={estilos.texto}>No pudimos abrir PetVida. Revise su conexión a Internet e intente de nuevo.</Text>
            <Pressable style={estilos.boton} onPress={reintentar} accessibilityRole="button">
              <Text style={estilos.botonTexto}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <WebView
            key={clave}
            ref={web}
            source={{ uri: WEB_URL }}
            style={estilos.raiz}
            applicationNameForUserAgent={`PetVidaApp/${VERSION}`}
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={permitir}
            setSupportMultipleWindows={false}
            javaScriptEnabled
            domStorageEnabled
            cacheEnabled
            allowsBackForwardNavigationGestures={false}
            overScrollMode="never"
            pullToRefreshEnabled={false}
            textZoom={100}
            mixedContentMode="never"
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, estilos.centro]}>
                <ActivityIndicator size="large" color={ROSA} />
              </View>
            )}
            onLoadEnd={() => SplashScreen.hideAsync().catch(() => {})}
            onError={() => { setError(true); SplashScreen.hideAsync().catch(() => {}); }}
            onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setError(true); }}
            onRenderProcessGone={reintentar}
            onMessage={alMensaje}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: FONDO },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: FONDO, gap: 14 },
  titulo: { fontSize: 22, fontWeight: '800', color: '#4A2E45' },
  texto: { fontSize: 15, color: '#7E5E78', textAlign: 'center', lineHeight: 21 },
  boton: { backgroundColor: ROSA, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 999 },
  botonTexto: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }
});
