# SIZE FINDER — RETAIL

Aplicación web instalable (PWA) para vendedores de zapatillas: convierte tallas **US ↔ EUR ↔ CM** al instante usando **solo las tablas oficiales de cada marca**, funciona sin conexión y se instala en iPhone y Android.

> No es una tienda, un carrito ni un inventario. No consulta stock ni precios.

**App en producción:** https://size-finder-retail.vercel.app — ábrela en el celular e instálala (ver [Instalar en el teléfono](#instalar-en-el-teléfono)). Cada `git push` a `main` la vuelve a desplegar en Vercel.

## Funciones

- **Convertir:** marca → categoría → sistema (US / EUR / CM / UK) → tocar la talla → resultado inmediato (sin botón «calcular»). También acepta texto: `11.5`, `11,5`, `42 2/3`, `12C`, `3.5Y`, `EU 44`, `29,5 cm`, `JP 295`.
- **Resultado claro:** números grandes (US / EUR / CM), estado de verificación, «CM de etiqueta» vs «largo del pie», aviso «fuera del rango habitual de la tienda», notas y conflictos de la fuente, botón **Copiar** y acceso a la **fuente oficial** (URL, región, fecha, tabla).
- **Sin redondeos:** si la talla no existe en la tabla se muestra **«Sin equivalencia exacta»** con las tallas oficiales inmediatamente inferior y superior como **alternativas** (no equivalencias). Si la marca publica más de una equivalencia, se muestran todas.
- **Búsqueda universal:** elige categoría y sistema (US, EUR, CM etiqueta, CM pie, UK o CHL), toca o escribe una talla y ve al instante la equivalencia exacta de Nike, adidas, PUMA, New Balance y Jordan (filtro por marca opcional). Las tallas fuera del rango de la tienda se ocultan con opción «Ver igual»; si una marca no tiene la talla exacta se muestran alternativas marcadas como tales. Reemplaza al antiguo comparador (`#/comparar` sigue funcionando).
- **CM etiqueta y CM pie separados:** la talla en cm impresa en la caja/etiqueta (CM/JP) y el largo del pie de la tabla oficial se muestran en casillas distintas y nunca se mezclan.
- **PUMA Chile e internacional juntos:** una sola tarjeta con EUR (tabla internacional) y CHL (tabla Chile), cada uno con su fuente.
- **Guías:** todas las tablas oficiales, filtrables por marca y categoría, con búsqueda de talla, US hombre y US mujer, CHL de PUMA Chile, fracciones adidas y fuente de cada tabla.
- **Código / SKU:** abre la búsqueda exacta en **BOLD** (prefijo de marca + código) o en el sitio oficial. OCR opcional con la cámara (tesseract.js en el dispositivo) con confirmación manual.
- **Aprender:** preguntas aleatorias (US→EUR, EUR→US, CM→US, CM→EUR, US→CM, mixto), puntaje, racha, historial de progreso y repaso de errores.
- **Ajustes:** tema claro/oscuro/automático, rangos de la tienda por categoría (editables), favoritos, historial, actualización del catálogo, instrucciones de instalación y restaurar valores por defecto.
- Recuerda la última marca, categoría y sistema; historial de búsquedas recientes.

Categorías y rangos por defecto (EUR, editables): Bebés 21–28 · Niños 28–35 · Juveniles 35.5–40.5 · Hombres 40–46 · Mujeres **desde US 5 (mujer) hasta EUR 45** (según modelo) · Unisex sin límite (tabla oficial).

En Mujeres el mínimo se compara con la talla US publicada en la tabla de cada marca, así que el EUR de partida es el exacto de esa marca: Nike/Jordan US 5–12.5 (EUR 35.5–45), adidas US 5–11.5 (EUR 36–44 2/3), PUMA US 5.5–11 (PUMA no publica US 5 en Mujeres; EUR 35.5–42.5) y New Balance US 5–12.5 (EUR 35–45).

## Precisión de los datos

Las reglas, las fuentes (URL, región, fecha, categoría), los conflictos detectados y las limitaciones están en **[DATA_SOURCES.md](DATA_SOURCES.md)**. Resumen:

- Coincidencia exacta con la tabla publicada; sin interpolar, sin fórmulas universales.
- Tablas separadas para hombre, mujer, unisex, juvenil, niños y bebés.
- `CM` = talla nominal de etiqueta (CM/JP). El largo del pie se muestra aparte y rotulado.
- JP en mm → cm solo para adidas (confirmado por adidas Japón).
- La escala CHL de PUMA Chile nunca se presenta como EUR.
- Dato no publicado → **«No verificado»**.

Los 8 casos de referencia del encargo (Nike, adidas, PUMA, New Balance) coinciden con las fuentes y tienen pruebas automáticas.

## Tecnología

React 19 · TypeScript · Vite · Tailwind CSS 4 · Lucide · vite-plugin-pwa (Workbox) · idb-keyval (IndexedDB) · localStorage · Vitest + Testing Library · tesseract.js (OCR opcional, carga diferida) · Vercel.

Sin backend, sin cuentas, sin claves ni servicios de pago.

## Requisitos

- Node.js 20 o superior (incluye npm).
- Git (para subir a GitHub).

## Ejecutar localmente

```powershell
npm install
```

```powershell
npm run dev
```

Abre http://localhost:5173. Para probarlo desde el teléfono en la misma red Wi-Fi: `npm run dev -- --host` y abre la IP que muestra la consola (el modo sin conexión e instalación requieren HTTPS o la versión desplegada).

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm test` | Ejecuta todas las pruebas (Vitest). |
| `npm run typecheck` | Verifica tipos de TypeScript. |
| `npm run build` | Verifica tipos y genera la versión de producción en `dist/` (incluye service worker y manifest). |
| `npm run preview` | Sirve `dist/` en http://localhost:4173 para probar la PWA compilada. |
| `npm run icons` | Regenera íconos, favicon y pantallas de inicio iOS en `public/` (sin dependencias externas). |

## Estructura

```
src/
  components/   UI reutilizable (selectores, grilla de tallas, tarjeta de resultado, navegación…)
  pages/        Convertir, Búsqueda universal, Guías, Código, Aprender, Ajustes
  data/         tables/*.json (tablas oficiales), brands.ts, categories.ts, catalog.ts, meta.json
  lib/          Lógica pura: parse.ts (entrada), convert.ts (conversión exacta), systems.ts (sistemas disponibles),
                results.ts (agrupación de resultados), compare.ts (búsqueda multimarca), quiz.ts, display.ts
  services/     storage.ts (localStorage/IndexedDB), catalogUpdate.ts, ocr.ts
  hooks/        Enrutado por hash, conexión, instalación
  state/        Estado global (preferencias, catálogo, historial)
  test/         Pruebas (conversión, funciones, interfaz)
scripts/generate-icons.mjs
DATA_SOURCES.md · vercel.json · vite.config.ts
```

## Subir a GitHub

1. Crea un repositorio vacío en https://github.com/new (sin README).
2. En la carpeta del proyecto:

```powershell
git init
```

```powershell
git add .
```

```powershell
git commit -m "SIZE FINDER — RETAIL"
```

```powershell
git branch -M main
```

```powershell
git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
```

```powershell
git push -u origin main
```

`.gitignore` excluye `node_modules`, `dist`, `.vercel` y archivos `.env`. El proyecto no necesita credenciales ni variables de entorno.

## Desplegar en Vercel (HTTPS)

Opción A — desde GitHub (recomendada):

1. Entra a https://vercel.com/new e importa el repositorio.
2. Vercel detecta Vite. Valores (ya definidos en `vercel.json`): instalación `npm ci`, compilación `npm run build`, salida `dist`.
3. Pulsa **Deploy**. Obtendrás una URL `https://<proyecto>.vercel.app` con HTTPS.
4. Cada `git push` a `main` vuelve a desplegar automáticamente.

Opción B — con la CLI:

```powershell
npx vercel
```

```powershell
npx vercel --prod
```

`vercel.json` configura cabeceras de seguridad, `no-cache` para `sw.js`, `index.html`, el manifest y el catálogo (para que las actualizaciones lleguen) y caché inmutable para `assets/`. No requiere plan de pago.

## Instalar en el teléfono

Enlace: **https://size-finder-retail.vercel.app**

**iPhone / iPad (Safari):** abre el enlace en Safari → botón **Compartir** → **Agregar a pantalla de inicio** → **Agregar**.

**Android (Chrome):** abre el enlace en Chrome → acepta el aviso **Instalar app**, o menú **⋮** → **Instalar app** / **Agregar a la pantalla principal**.

La pantalla **Ajustes → Instalar en el teléfono** muestra estas instrucciones según el dispositivo (y el botón «Instalar app» cuando el navegador lo ofrece).

## Sin conexión y actualizaciones

- Tras la primera carga, el service worker guarda la app completa y las tablas (aparece «Lista para usar sin conexión»). La conversión, comparación, guías y aprendizaje funcionan sin internet.
- Las tablas van incluidas en la app. Además se publica `/catalog/size-catalog.json`; al abrir la app o al recuperar la conexión se consulta y, si hay una versión válida más nueva, se guarda en IndexedDB y se usa (Ajustes → Catálogo muestra la versión).
- Las nuevas versiones de la app se instalan solas (`autoUpdate`) al recargar.
- La búsqueda por código y la primera descarga del OCR necesitan conexión.

## Agregar una marca o actualizar tablas

1. Crear/editar `src/data/tables/<marca>.json` con los valores exactamente como se publican (ver formato en los archivos existentes y en `src/types/size.ts`).
2. Registrar la marca en `src/data/brands.ts` (nombre, prefijo BOLD verificado, búsqueda oficial verificada, guías) e importar el JSON en `src/data/catalog.ts` y en `vite.config.ts` (catálogo publicado).
3. Subir `catalogVersion` en `src/data/meta.json`.
4. `npm test` y `npm run build`; documentar en `DATA_SOURCES.md`.

Salomon, On y Vans ya están registradas para búsqueda por código, sin tablas (no se inventan equivalencias).

## Privacidad y seguridad

- Todo se guarda solo en el dispositivo (localStorage e IndexedDB): preferencias, favoritos, historial y progreso.
- Sin cuentas, sin analítica, sin claves ni credenciales en el repositorio.
- El OCR procesa la foto en el propio dispositivo; solo descarga el motor de reconocimiento desde la CDN de tesseract.js.
- Los enlaces externos se abren con `rel="noopener noreferrer"`.
