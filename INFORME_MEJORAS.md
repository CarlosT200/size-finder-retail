# Informe de mejoras — SIZE FINDER RETAIL

Fecha: **2026-12-07** · Catálogo: **v2026.12.07-2**

**Estado: implementado y verificado solo en local.** Siguiendo la restricción del encargo, no se hizo commit, push ni despliegue. La versión en producción (https://size-finder-retail.vercel.app) sigue siendo la anterior hasta que se autorice la publicación.

---

## 1. Los cinco problemas y su estado

| # | Problema | Causa encontrada en el código | Corrección | Estado |
|---|---|---|---|---|
| 1 | Cambio entre marcas y sistemas de medida | Al cambiar de marca se conservaba `prefs.system` aunque la nueva marca no lo publicara, y la cuadrícula quedaba vacía. Además, el botón «CM» saltaba solo a «Largo del pie» cuando no había CM de etiqueta: reinterpretaba la medida. | Nuevo `src/lib/systems.ts`: `availableSystems()` detecta qué publica cada marca y categoría, y `resolveSystem()` elige un sistema válido sin pasar nunca de CM etiqueta a CM pie ni al revés. El conversor usa siempre un **sistema efectivo válido**: los sistemas no publicados quedan deshabilitados, las preferencias antiguas inválidas se corrigen al abrir, la consulta se limpia si cambia su significado y un aviso explica el cambio (p. ej. «New Balance no publica CM etiqueta en hombres: se cambió a US»). La talla se conserva al cambiar de marca solo si la categoría y el sistema siguen iguales. | ✅ Corregido |
| 2 | Resultados anteriores en el comparador | Al vaciar el campo o escribir un valor inválido no se limpiaba `query`, así que los resultados viejos seguían visibles. El parámetro `g=men` del enlace era pisado por la preferencia guardada (solo se respetaba `women`). La pantalla no se reiniciaba si cambiaban los parámetros de la URL. | La búsqueda universal (que reemplaza al comparador) limpia los resultados con el campo vacío o un valor inválido, y valida al instante enteros, punto o coma decimal, fracciones adidas, sufijos C, K, Y, TD, PS y GS, y prefijos US, EUR, UK, CM, JP y CHL. Los parámetros explícitos (`c`, `s`, `g`, `v`, `x`, `b`) tienen prioridad sobre las preferencias, y la pantalla se vuelve a montar cuando cambian. | ✅ Corregido |
| 3 | Cambio entre categorías | La talla seleccionada se conservaba al cambiar de categoría. Además, `checkSuffix` aceptaba un sufijo infantil contra tallas adultas («12C» coincidía con US 12 adulto) y un US adulto sin sufijo coincidía con «9C». | Cambiar de categoría limpia la talla y los resultados, y vuelve a calcular los sistemas compatibles. Un sufijo infantil **nunca** coincide con Hombres, Mujeres ni Unisex, ni genera alternativas adultas, y la app avisa: «“12C” es una talla infantil…». C (Nike) y K (adidas) se aceptan como la misma escala infantil US, con aviso. Los rangos comerciales siguen iguales (21–28, 28–35, 35,5–40,5, 40–46, 40–45, Unisex sin límite). | ✅ Corregido |
| 4 | Duplicados aparentes en PUMA | Para la misma talla US se mostraban dos tarjetas (tabla internacional con EUR + tabla Chile con CHL) con el aviso «2 equivalencias oficiales», que confundía. | Cada tabla PUMA Chile declara en el catálogo su tabla internacional complementaria (`pairedWith`). El nuevo `src/lib/results.ts` las agrupa en **una tarjeta** solo cuando ambas publican la misma talla US: EUR y JPN/CM de la tabla internacional, y CHL y CMS en un bloque propio con su fuente y estado. CHL no se presenta como EUR y el EUR chileno sigue «No verificado». Los conflictos reales siguen visibles (CHL 41 en Mujer). Ahora también se puede buscar por **CHL**. | ✅ Corregido |
| 5 | CM etiqueta vs CM pie | `cmDisplay()` mostraba el largo del pie en la casilla «CM» cuando la marca no publicaba CM de etiqueta (New Balance), y el texto copiado decía «CM». | Se eliminó ese reemplazo. En todas partes (conversor, búsqueda universal, guías, OCR, aprendizaje, texto copiado) hay **dos títulos distintos**: «CM etiqueta» (CM/JP impreso en caja o etiqueta) y «CM pie» (largo del pie de la tabla oficial). Si una marca no publica una de las dos medidas se muestra «No verificado — <marca> no lo publica en esta tabla». Se agregó la explicación «¿CM etiqueta o CM pie?». El OCR trata el CM/JP leído en una etiqueta como CM etiqueta. | ✅ Corregido |

## 2. Buscador universal

**Estado: ✅ implementado** en `#/buscar`. El enlace antiguo `#/comparar` sigue funcionando como alias y abre la misma pantalla.

| Requisito | Implementación |
|---|---|
| 6.1 Marcas compatibles | Nike, adidas, PUMA, New Balance y Jordan. La lista sale de las marcas con tablas registradas en el catálogo (`SIZE_BRANDS`), así que una marca nueva aparece sin modificar el buscador (hay una prueba con una marca ficticia). |
| 6.2 Filtros | Categoría (las 6). Sistema: US, EUR, CM etiqueta, CM pie, más UK y CHL donde el catálogo los publica. Marca: «Todas» por defecto o una sola. En Unisex se elige US hombre o US mujer. |
| 6.3 Funcionamiento | Categoría → sistema → tocar o escribir la talla → resultados inmediatos, sin botón «Buscar». La pantalla se desplaza sola a los resultados. |
| 6.4 Búsqueda por US | Tarjeta por marca con US, EUR, CM etiqueta y CM pie, resaltando el sistema buscado. Todos los valores salen del catálogo validado: no hay tallas escritas en el código de la interfaz. |
| 6.5 Búsqueda inversa | Por EUR, CM etiqueta, CM pie, UK y CHL. Las tallas infantiles (12C) solo devuelven resultados en categorías infantiles. |
| 6.6 Exactas y aproximadas | Primero las coincidencias exactas. Si no hay, se indica «Sin equivalencia exacta» y se muestran las tallas inferior y superior **rotuladas como alternativas**. Las fracciones adidas no se redondean. Las tallas fuera del rango de la tienda se ocultan («Fuera de rango», con botón «Ver igual») y no se borran. El resumen indica cuántas marcas tienen equivalencia exacta y cuántas quedan fuera de rango. Una nota aclara que la app no tiene acceso al stock de BOLD. |
| 6.7 Interfaz | Negro, blanco y amarillo; botones grandes; una tarjeta por marca; modo claro y oscuro; sin animaciones nuevas. |
| 6.8 Integración | Acceso destacado (tarjeta amarilla) arriba en la pantalla principal y en la barra inferior («Universal»). Reutiliza `compareBrands`, `convert`, `gridOptions`, `SourceSheet`, `AltRow` y el catálogo local, sin duplicar lógica. El conversor por marca se mantiene. Funciona sin conexión. El acceso directo de la PWA apunta a `/#/buscar`. |

## 3. Archivos creados y modificados

**Creados**
- `src/lib/systems.ts`: sistemas disponibles y elección de un sistema válido.
- `src/lib/results.ts`: agrupación de resultados (duplicados reales y tablas complementarias).
- `src/pages/UniversalSearchPage.tsx`: búsqueda universal.
- `src/test/regression.test.ts`: 29 pruebas de regresión.
- `docs/evidencias/*.jpg`: 11 capturas.
- `INFORME_MEJORAS.md`: este informe.

**Eliminado**
- `src/pages/ComparePage.tsx`: reemplazado por la búsqueda universal. Su ruta se mantiene como alias.

**Modificados**

| Archivo | Cambio |
|---|---|
| `src/types/size.ts` | Sistema `CHL`, `pairedTableIds` en registros y `pairedWith` en tablas. |
| `src/data/tables/puma.json` | `pairedWith` en las 5 tablas Chile. Ningún valor de talla cambió. |
| `src/data/meta.json` | Versión del catálogo 2026.12.07-2. |
| `src/data/catalog.ts` | Construye `pairedTableIds` en ambos sentidos y valida `pairedWith`. |
| `src/lib/convert.ts` | Sistema CHL; los sufijos infantiles nunca coinciden con tallas adultas; C≡K; sin alternativas adultas para tallas infantiles; `kidsSuffixInAdultCategory()`. |
| `src/lib/parse.ts` | Prefijo `CHL`. |
| `src/lib/display.ts` | Rótulos «CM etiqueta» y «CM pie»; `cmLabelText`/`footText` sin reemplazos cruzados; texto copiado con ambas medidas y la tabla complementaria. |
| `src/lib/compare.ts` | Resultados agrupados, campo `systemAvailable`, lista de marcas recibida como parámetro. |
| `src/lib/quiz.ts` | Modos rotulados con «CM etiqueta». |
| `src/components/Selectors.tsx` | Selector US · EUR · CM etiqueta · CM pie, más UK/CHL; sistemas deshabilitados; `CmExplainer`. |
| `src/components/ResultCard.tsx` | Casillas separadas de CM etiqueta y CM pie con leyenda; bloque PUMA Chile; botón «Marcas» hacia la búsqueda universal. |
| `src/components/ui.tsx` | Nombre accesible por opción en el selector segmentado. |
| `src/components/Shell.tsx` | Navegación inferior «Universal». |
| `src/pages/ConverterPage.tsx` | Sistema efectivo válido, cambios de marca y categoría seguros, avisos y acceso destacado. |
| `src/pages/GuidesPage.tsx` | Columnas «CM etiqueta» y «CM pie»; aviso si la tabla no publica largo del pie; nota de tabla complementaria. |
| `src/pages/LearnPage.tsx` | Tarjeta de respuesta con agrupación PUMA; modos en 2 columnas. |
| `src/pages/CodePage.tsx` + `src/services/ocr.ts` | El OCR detecta tallas impresas (US/UK/EUR/CM-JP); el CM/JP es CM etiqueta; enlace a la búsqueda universal con confirmación manual. La lectura de códigos no cambió. |
| `src/hooks/useHashRoute.ts`, `src/App.tsx`, `vite.config.ts` | Ruta `buscar` (alias `comparar`) y acceso directo de la PWA. |
| `src/test/features.test.ts`, `src/test/ui.test.tsx` | 2 pruebas actualizadas (ver §6) y 16 pruebas de interfaz nuevas. |
| `DATA_SOURCES.md`, `README.md` | Tablas complementarias, CHL, CM etiqueta/pie, re-verificación y búsqueda universal. |

## 4. Explicación de los cambios

- **Sistema siempre válido.** El conversor y la búsqueda universal calculan el sistema efectivo en cada render con `resolveSystem(preferido, disponibles)`. Así nunca hay un fotograma con un sistema deshabilitado ni una cuadrícula vacía por ese motivo. El orden de reemplazo es US → EUR → UK → CM → CM pie → CHL, y nunca intercambia CM etiqueta con CM pie.
- **Consultas que no cambian de significado.** Al cambiar de categoría siempre se limpia la talla. Al cambiar de marca se conserva solo si la categoría y el sistema siguen iguales (p. ej. US 9 Nike → US 9 adidas).
- **Sufijos infantiles.** La regla está en `checkSuffix`/`findNearest`, así que vale para el conversor, la búsqueda universal, las guías y el aprendizaje a la vez.
- **Agrupación PUMA.** Es declarativa y está en los datos (`pairedWith`), no en una regla general: solo se agrupan tablas que el catálogo declara complementarias, de la misma marca y categoría, con la misma talla US. Cada valor conserva su tabla, su fuente y su estado.
- **Rangos.** Se usa la regla vigente: las filas sin EUR (PUMA Chile) se evalúan con el EUR oficial de la misma talla US en la tabla internacional. Solo decide qué se muestra; nunca se presenta como equivalencia.

## 5. Fuentes de tallas utilizadas

No se modificó ni agregó ningún valor de talla. Las fuentes por tabla (URL, región, fecha y categoría) están en `DATA_SOURCES.md`. El 2026-12-07 se volvió a comparar contra las páginas oficiales en línea:

| Fuente oficial | Alcance | Resultado |
|---|---|---|
| https://cl.puma.com/guia-de-tallas.html | 5 tablas Chile completas (61 filas: CHL, US, CMS) | Idénticas |
| https://vn.puma.com/vn/en/size-guide.html | 5 tablas internacionales completas (80 filas: EUR, UK, US, JPN/CM) | Idénticas |
| https://www.adidas.com/us/help/size_charts/shoes | Tabla adulta completa (28 filas × 6 columnas, incluye JP mm y Heel-toe cm) | Idéntica |
| https://www.nike.com/size-fit/mens-footwear | Tabla hombre completa (38 filas: US M/W, UK, CM/JP, EU, largo del pie en in y cm), también usada por Jordan | Idéntica |
| https://www.newbalance.com/size-guide.html | Columnas publicadas (sin CM/JP) y filas US 11, 11.5 y 12 de Men's/Unisex | Coinciden |

**No re-verificadas hoy** (siguen con la verificación del 2026-12-06): tablas Nike de mujer, unisex e infantiles; tablas infantiles de adidas; tablas de mujer e infantiles de New Balance; guía de tallas de BOLD Chile. La discrepancia ya documentada de BOLD (rotula el CM/JP de Nike como «Largo del pie») se mantiene, y la app sigue la definición de la marca.

## 6. Pruebas

| Archivo | Pruebas | Resultado |
|---|---|---|
| `src/test/convert.test.ts` | 59 | ✅ todas aprobadas (sin cambios) |
| `src/test/features.test.ts` | 24 | ✅ todas aprobadas (2 actualizadas) |
| `src/test/regression.test.ts` | 29 | ✅ todas aprobadas (nuevo) |
| `src/test/ui.test.tsx` | 29 | ✅ todas aprobadas (16 nuevas) |
| **Total** | **141 ejecutadas · 141 aprobadas · 0 fallidas** | (antes: 96) |

Las **2 pruebas actualizadas** describían justo el comportamiento que el punto 5 prohíbe:
- El texto copiado decía «CM: 29.5»; ahora dice «CM etiqueta: 29.5» y «CM pie: 28.3».
- New Balance mostraba el largo del pie en la casilla «CM»; ahora CM etiqueta es «No verificado» y el largo va solo en CM pie.

**Regresiones cubiertas:**
- Cambio entre marcas incompatibles: CM etiqueta Nike → New Balance y CM pie → PUMA.
- Preferencia guardada inválida.
- Cambio de categoría: en el conversor y en la búsqueda universal.
- Campo vacío y valor inválido.
- Decimales con punto y con coma.
- Fracciones adidas (42 2/3; 42.5 no se redondea).
- Sufijos C, Y, K y equivalencia C≡K.
- US hombre/mujer y prioridad del parámetro `g`.
- EUR vs CHL de PUMA (incluido el conflicto CHL 41).
- CM etiqueta vs CM pie (Nike 29.5 / 28.3; OCR).
- Búsqueda universal por US, EUR, CM etiqueta y CM pie.
- Coincidencias múltiples (Nike Unisex).
- Ausencia de coincidencia exacta.
- Límites del rango (US 12: adidas y New Balance fuera).
- Filtro por marca y marca nueva.
- Catálogo sin conexión: sin red no hay petición, la red falla y se conserva el catálogo, y se rechaza un catálogo remoto inválido.

## 7. Compilación de producción

Comandos ejecutados:
- `npm ci`: ✅ instalado. Avisos: «allow-scripts» por el `postinstall` opcional de tesseract.js (solo un mensaje de Open Collective) y 4 vulnerabilidades moderadas en dependencias de desarrollo, que ya existían.
- `npm test`: ✅ 141/141.
- `npm run typecheck`: ✅ sin errores.
- `npm run build`: ✅ compilación correcta; service worker con **36 archivos en precache (541 KiB)**. La nueva pantalla se carga aparte (`UniversalSearchPage`, 11,4 kB, 4,3 kB comprimida).

## 8. PWA y funcionamiento sin conexión

- **Service worker:** activo y controlando la página; los 36/36 archivos del precache están en caché, incluida la búsqueda universal.
- **Prueba real sin conexión:** con el servidor local **detenido**, la app recargó desde la caché y la búsqueda universal respondió (CM etiqueta 29 → 4/5 marcas; New Balance «no publica CM etiqueta»). Captura: `docs/evidencias/11-universal-sin-conexion-390.jpg`.
- **Catálogo publicado:** `/catalog/size-catalog.json` es la v2026.12.07-2, con los 5 `pairedWith` de PUMA. Al publicar, las apps instaladas recibirán el código nuevo (`autoUpdate`) y el catálogo nuevo (NetworkFirst + validación).
- **Manifiesto:** accesos directos `/#/buscar` y `/#/guias`. La instalación en Android e iPhone no cambió.

## 9. Evidencias visuales (`docs/evidencias/`)

| Archivo | Muestra |
|---|---|
| `01-conversor-360.jpg` | Conversor a 360 px con el acceso destacado a la búsqueda universal y el selector US · EUR · CM etiqueta · CM pie |
| `02-cambio-nike-cm-etiqueta-a-new-balance-360.jpg` | CM etiqueta en Nike → New Balance: CM etiqueta deshabilitado, aviso y cuadrícula con tallas |
| `03-tarjeta-cm-etiqueta-vs-cm-pie-360.jpg` | New Balance US 11.5: «CM etiqueta: No verificado — New Balance no lo publica» y «CM pie 29.5» |
| `04-busqueda-universal-390.jpg` | Búsqueda universal a 390 px (filtros y cuadrícula) |
| `05-universal-us-11-5-390.jpg`, `06-…-continuacion.jpg` | Hombres US 11.5 en las 5 marcas; PUMA con la fila Chile (CHL 43.5, «no es EUR») |
| `07-universal-us-12-rango-tienda-430.jpg` | US 12 a 430 px: adidas (EUR 46 2/3) y New Balance (EUR 46.5) «Fuera de rango», con «Ver igual» |
| `08-universal-resumen-fuera-de-rango-430.jpg` | Resumen «3/5 marcas con equivalencia exacta · 2 fuera de rango» |
| `09-puma-eur-y-chl-separados-430-claro.jpg` | Conversor PUMA US 9 en modo claro: una tarjeta, EUR 42 (internacional) y CHL 40.5 (Chile) separados |
| `10-universal-escritorio.jpg` | Escritorio (1280 px): EUR 44 en todas las marcas |
| `11-universal-sin-conexion-390.jpg` | Búsqueda universal funcionando con el servidor apagado |

Las capturas 07 y 08 son de la misma prueba antes y después de corregir el resumen. La 07 aún dice «5/5»; la 08 ya muestra el texto corregido.

## 10. Pendientes

1. **Publicación:** falta autorización para commit, push y despliegue (Vercel publica solo al hacer push a `main`).
2. **Dispositivos reales:** la revisión móvil se hizo con viewport emulado (360, 390 y 430 px). Falta probar en un iPhone y un Android físicos tras publicar.
3. **Re-verificación parcial:** las tablas listadas en §5 como «no re-verificadas hoy» conservan la verificación del 2026-12-06.
4. **OCR de tallas:** probado con texto de ejemplo en pruebas automáticas; falta probarlo con fotos reales de etiquetas.
5. **Dependencias:** 4 vulnerabilidades moderadas en dependencias de desarrollo (no afectan la app publicada); revisar con `npm audit` en una etapa aparte.
6. **Espacio en pantalla:** a 360 px, la fila «Otras escalas» y la explicación de CM bajan la cuadrícula del conversor unos 60 px. Si molesta en la práctica, la explicación puede ir dentro del ícono de ayuda.

## 11. Actualización posterior: Mujeres desde US 5

A pedido de la tienda, el rango por defecto de **Mujeres** pasa de EUR 40–45 a **desde US 5 (mujer) hasta EUR 45**. El mínimo se compara con la talla US publicada en la tabla oficial de cada marca, sin convertir ni redondear:

| Marca | Tallas US mujer dentro del rango | EUR oficial |
|---|---|---|
| Nike / Jordan | 5 a 12.5 | 35.5 a 45 |
| adidas | 5 a 11.5 | 36 a 44 2/3 (US 12 = 45 1/3 queda fuera) |
| PUMA | 5.5 a 11 (PUMA no publica US 5 en Mujeres) | 35.5 a 42.5 · tabla Chile CHL 35 a 41 |
| New Balance | 5 a 12.5 | 35 a 45 |

No se agregaron ni cambiaron valores de las tablas: las tallas ya estaban publicadas y antes quedaban marcadas «fuera del rango». Las tallas bajo US 5 (Nike 3.5–4.5, New Balance 3–4.5) siguen disponibles como «fuera del rango». Las preferencias guardadas con el rango anterior (EUR 40–45) se migran solas; un rango editado a mano en Ajustes se respeta. En Ajustes, el mínimo de Mujeres se edita en US mujer.
