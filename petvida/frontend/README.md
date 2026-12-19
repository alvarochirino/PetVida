# Interfaz de PetVida (web y móvil)

Una sola página sin dependencias: portal web de la clínica y de OCORO (`src/web/`), app del propietario (`src/movil/`), base común (`src/compartido/`), tema kawaii (`estilos/`) y simulador de la API (`simulador/`).

```bash
node construir.mjs            # arma dist/petvida-web.html y ../deploy/comun/sitio/index.html
node construir.mjs --vigilar  # vuelve a armar al guardar
node pruebas/recorrido.mjs    # recorre las 196 pantallas (ver --help en el encabezado del archivo)
```

- **Orden de armado:** `manifiesto.json` define el orden en que se unen los archivos. Respételo al agregar archivos (ver [../docs/guia-desarrollo.md](../docs/guia-desarrollo.md)).
- **Cómo funciona:** registros, flujo de una pantalla y simulador están en [../docs/arquitectura.md](../docs/arquitectura.md).
- **Pantallas:** el mapa por rol está en [../docs/interfaces.md](../docs/interfaces.md) y el detalle de cada archivo en [../docs/interfaces-catalogo.md](../docs/interfaces-catalogo.md).
- **Abrir sin servidor:** `dist/petvida-web.html` se abre directamente en el navegador y funciona con el simulador.
