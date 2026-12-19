# APK de la app del propietario

La carpeta `movil/` es una app Expo pequeña (SDK 54, la misma de Condominio 360). Abre la página publicada en Railway dentro de un WebView. No repite pantallas ni reglas: **la app es la misma página**. Por eso un cambio en la interfaz llega a los teléfonos al desplegar en Railway, sin publicar otro APK.

| Dato | Valor |
| --- | --- |
| Nombre | PetVida |
| Paquete Android | `bo.ocoro.petvida`. No se puede cambiar después de publicar |
| Cuenta de Expo | `alvarochirino` (owner en `app.config.ts`) |
| Compilación | EAS en la nube: no hace falta Android Studio |
| Perfiles (`eas.json`) | `preview` arma un **APK** para instalar directamente; `production` arma un **AAB** para Play Store |
| Permisos | Sólo Internet |
| Notificaciones push | Fase 2. Hoy los avisos salen por el notificador (SMS o WhatsApp por webhook) |

## Cómo se comporta la página dentro del APK

El WebView agrega `PetVidaApp/<versión>` al agente de usuario. Al verlo, la página (`NATIVO` en `frontend/src/compartido/nucleo/estado.js`):

- muestra **sólo el ingreso de propietarios**, por celular y código, sin las pestañas de Veterinaria y OCORO ni el panel ilustrado;
- dibuja la app **a pantalla completa**, sin marco de teléfono, sin barra de estado simulada, sin panel lateral y sin barra de demostración;
- guarda la sesión en `localStorage`, así que el propietario sigue con su sesión al volver a abrir la app (la sesión de la app dura 30 días). En el navegador sigue usando `sessionStorage`;
- atiende el botón **Atrás** de Android con `window.petvidaAtras()`: cierra el panel abierto, vuelve a la pantalla anterior o va a Inicio. En Inicio, cierra la app.

Los enlaces a otro dominio (videollamada, mapas, teléfono, WhatsApp, pasarela de pago) se abren en la app correspondiente del teléfono. Sin conexión, la app muestra «Sin conexión» con un botón **Reintentar**.

En el navegador no cambia nada: las 196 pantallas del recorrido son idénticas a las de antes, píxel por píxel.

## Compilar el APK

Requisitos:

- La página ya publicada en Railway, con HTTPS. Ver [despliegue-railway.md](despliegue-railway.md).
- `eas-cli` instalado y con la sesión iniciada (`eas whoami`).

```bash
cd movil
npm ci
# 1. Ponga la dirección de Railway en eas.json → build.preview.env.EXPO_PUBLIC_WEB_URL
#    (por ejemplo https://petvida-production.up.railway.app, sin «/» al final)
eas init                   # sólo la primera vez: crea el proyecto «petvida» en expo.dev y guarda el projectId
eas build -p android --profile preview
```

EAS muestra un enlace y un código QR. Al terminar, descargue el APK en el teléfono e instálelo; Android pide permitir «instalar apps desconocidas» la primera vez. La primera compilación crea la llave de firma en EAS. **Use siempre la misma**: un APK firmado con otra llave no se instala encima del anterior.

Para Play Store: `eas build -p android --profile production`, con su URL de producción en `eas.json`, y luego `eas submit`.

## Íconos

`npm run iconos` (dentro de `movil/`) regenera `assets/icon.png`, `adaptive-icon.png`, `splash.png` y `favicon.png` a partir de la huella de la marca. Usa el Playwright de la raíz del proyecto.

## Probar sin compilar

`npx expo start` y la app Expo Go en el teléfono, con la misma red. Sin `EXPO_PUBLIC_WEB_URL` abre `http://10.0.2.2:8080`, que es `npm run dev` desde el emulador de Android. Para un teléfono real, use `EXPO_PUBLIC_WEB_URL=http://<IP-de-la-PC>:8080 npx expo start`. Para ver el modo APK en la PC, abra la página con un agente de usuario que contenga `PetVidaApp/1.0.0` (herramientas de desarrollador → *Network conditions*).

## Verificado (18/12/2026)

- `expo-doctor`: 18/18. TypeScript sin errores. El paquete Android se arma (`expo export --platform android`).
- Modo APK en Chromium, con tamaño de teléfono y el agente de usuario del APK:
  - el ingreso por código y la pantalla de inicio funcionan, sin errores de JavaScript;
  - Atrás vuelve a Inicio, y en Inicio cierra la app;
  - no se ven las pestañas, la barra de demostración ni el panel lateral.
- El APK real todavía no se compiló: necesita la URL de Railway y `eas init`.
