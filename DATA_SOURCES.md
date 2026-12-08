# DATA_SOURCES — Fuentes de las tablas de tallas

Catálogo: **v2026.12.07-2** · Marcas: Nike, Jordan (tablas Nike), adidas, PUMA y New Balance · Todas las tablas fueron consultadas y transcritas el **2026-12-06**; re-verificación parcial el **2026-12-07** (ver abajo). Ningún valor de talla cambió en v2026.12.07-2: solo se declararon las tablas complementarias de PUMA (`pairedWith`).
Archivos: `src/data/tables/*.json` (datos tal como se publican) y `src/data/meta.json` (versión).

## Principios aplicados

1. **Solo coincidencias exactas.** La app busca la talla tal como la publica la marca; no interpola, no redondea y no usa fórmulas universales.
2. **Cada tabla por separado.** Hombre, mujer, unisex, juvenil, niños y bebés usan su propia tabla oficial. Nunca se usa la tabla de hombre para mujer.
3. **CM etiqueta ≠ CM pie.** `cmLabel` («CM etiqueta») es la talla nominal CM/JP impresa en caja/etiqueta; `footLengthCm` («CM pie») es la longitud del pie que la marca asocia a la talla. Se guardan en campos distintos, se muestran en casillas distintas y nunca se usa uno para completar el otro. Si una marca no publica uno de los dos, se muestra «No verificado» con la leyenda «<marca> no lo publica en esta tabla». El CM/JP leído por OCR en una etiqueta se trata siempre como CM etiqueta.
4. **JP (mm) → cm solo si la marca lo confirma.** Aplicado únicamente a adidas (ver abajo).
5. **CHL no es EUR.** La escala chilena de PUMA Chile se guarda en `chl` y nunca se presenta como EUR.
6. **Fracciones y sufijos tal como se publican.** adidas 1/3 y 2/3; sufijos C, Y, K (`k` de adidas); TD/PS/GS como alias de segmento Nike. «C» (Nike) y «K» (adidas) designan la misma escala infantil US y se aceptan como sinónimos, con aviso. Una talla con sufijo infantil nunca coincide con una talla de Hombres, Mujeres o Unisex (12C no es US 12 adulto) ni genera alternativas adultas.
7. **Sin dato → «No verificado».** Si la fuente no publica un valor, se muestra «No verificado»; no se completa con otra tabla.
8. **Los conflictos se muestran.** Las filas inconsistentes se marcan con estado `conflict` y su nota; no se corrigen ni se ocultan.
9. **Rangos de tienda no borran datos.** Las equivalencias fuera del rango configurado se muestran marcadas como «fuera del rango habitual». En tablas sin EUR (PUMA Chile) el rango se comprueba con el EUR oficial de la misma talla US en la otra tabla de la marca (ver PUMA). En **Mujeres** el mínimo es **US 5 (mujer)** y se compara con la talla US publicada en cada fila, de modo que el EUR de partida es el exacto de cada marca (Nike/Jordan EUR 35.5, adidas EUR 36, New Balance EUR 35; PUMA no publica US 5 en Mujeres y parte en US 5.5 = EUR 35.5); el máximo sigue en EUR 45. No se agregó ni modificó ningún valor de las tablas.

Estados de validación (`status`): `verified` (publicado), `verified-note` (publicado con observaciones), `parent-brand` (tabla de la marca matriz), `conflict` (la fuente es inconsistente en esa fila), `unverified` (sin fuente).

## Verificación de los casos de referencia

| Caso pedido | Resultado en la fuente oficial | Tabla | Estado |
|---|---|---|---|
| Nike US 9 = EUR 42.5 = CM 27 | US 9 · EU 42.5 · CM/JP 27 | `nike-men` | ✅ coincide |
| Nike US 11.5 = EUR 45.5 = CM 29.5 | US 11.5 · EU 45.5 · CM/JP 29.5 | `nike-men` | ✅ coincide |
| Nike US 12 = EUR 46 = CM 30 | US 12 · EU 46 · CM/JP 30 | `nike-men` | ✅ coincide |
| adidas US 11.5 = EUR 46 = JP 295 (29.5 cm) | US M 11.5 · EU 46 · JP 295 → 29.5 cm | `adidas-adult` | ✅ coincide |
| PUMA US 9 = EUR 42 = CM 27 | US 9 · EUR 42 · JPN/CM 27 | `puma-intl-men` | ✅ coincide (tabla internacional) |
| PUMA US 11 = EUR 44.5 = CM 29 | US 11 · EUR 44.5 · JPN/CM 29 | `puma-intl-men` | ✅ coincide (tabla internacional) |
| NB hombre US 11 = EUR 45 = 29 cm | US 11 · EU 45 · Length 29 cm | `nb-men-unisex` | ✅ coincide; 29 cm es **largo de referencia**, NB no publica CM de etiqueta |
| NB hombre US 12 = EUR 46.5 = 30 cm | US 12 · EU 46.5 · Length 30 cm | `nb-men-unisex` | ✅ coincide; ídem |

Observación PUMA: la tabla de **PUMA Chile** publica para US 9 la escala **CHL 40.5** (no EUR). Por eso, en PUMA hombre US 9 la app muestra dos coincidencias oficiales: internacional (EUR 42) y Chile (CHL 40.5, EUR «No verificado»).

Todos estos casos están cubiertos por pruebas automáticas en `src/test/convert.test.ts`.

## Fuentes por marca

### Nike — región US (nike.com)

| Tabla | Categoría app | URL | Columnas publicadas |
|---|---|---|---|
| `nike-men` | Hombres | https://www.nike.com/size-fit/mens-footwear | US M, US W, US Kids (parcial), UK, CM/JP, EU, largo pie cm/in |
| `nike-women` | Mujeres | https://www.nike.com/size-fit/womens-footwear | US W, US M, US Kids (parcial), UK, CM/JP, EU, largo pie cm/in |
| `nike-unisex-men` | Unisex | https://www.nike.com/size-fit/unisex-footwear-mens-based | idem hombre (contenido idéntico a la fecha) |
| `nike-unisex-women` | Unisex | https://www.nike.com/size-fit/unisex-footwear-womens-based | US W, US M, UK, CM/JP, EU, largo pie |
| `nike-big-kids` (alias GS) | Juveniles | https://www.nike.com/size-fit/kids-footwear | US (Y), US M, US W, UK, CM/JP, EU, largo pie |
| `nike-little-kids` (alias PS) | Niños | https://www.nike.com/size-fit/kids-footwear | US (C/Y), UK, CM/JP, EU, largo pie |
| `nike-baby-toddler` (alias TD) | Bebés | https://www.nike.com/size-fit/kids-footwear | US (C), UK, CM/JP, EU, largo pie |

- «CM / JP» = talla nominal de etiqueta; Nike aclara que es distinta de la longitud del pie.
- El largo del pie en cm se tomó de la vista **Metric** de cada tabla; las pulgadas, de la vista **Imperial**.

### Jordan

No se encontró una tabla de calzado Jordan separada en nike.com. Jordan Brand es una marca de Nike, Inc. y sus productos se venden en nike.com con las tablas Nike. La app **reutiliza las tablas Nike** para Jordan con el estado `parent-brand` («Tabla Nike») y una nota que recomienda verificar la ficha del producto.

### adidas — región US (adidas.com)

| Tabla | Categoría app | URL | Columnas |
|---|---|---|---|
| `adidas-adult` | Hombres (US M), Mujeres (US W), Unisex | https://www.adidas.com/us/help/size_charts/shoes | US M, US W, UK, EU (con 1/3 y 2/3), JP (mm), heel-toe cm/in |
| `adidas-youth` | Juveniles | https://www.adidas.com/us/help/size_charts/kids-shoes | US, UK, EU, heel-toe |
| `adidas-children` | Niños | https://www.adidas.com/us/help/size_charts/kids-shoes | US (`k` hasta 13.5k), UK, EU, heel-toe |
| `adidas-baby-toddler` | Bebés | https://www.adidas.com/us/help/size_charts/kids-shoes | US (`k`), UK, EU, heel-toe |

- **JP → cm confirmado oficialmente:** la FAQ de adidas Japón (https://faq.adidas-group.jp/faq/show/1724?category_id=120&site_domain=adidas) indica que los tamaños de 3 dígitos están en milímetros («JP 270» = 27,0 cm, talla nominal). Por eso `cmLabel = jpMm / 10` solo en `adidas-adult`.
- US W y JP no se publican desde US M 15 → «No verificado».
- Las tablas infantiles no publican JP/CM de etiqueta → CM «No verificado»; se muestra el largo talón-punta.

### PUMA

| Tabla | Región | Categoría app | URL | Columnas |
|---|---|---|---|---|
| `puma-intl-men` | Internacional (sitio PUMA Vietnam, en inglés) | Hombres | https://vn.puma.com/vn/en/size-guide.html | EUR, UK, US, JPN/CM |
| `puma-intl-women` | Internacional | Mujeres | idem | EUR, UK, US W, JPN/CM |
| `puma-intl-unisex` | Internacional | Unisex | idem | EUR, UK, US M, US W, JPN/CM (no publicado para EUR 49.5 y 51) |
| `puma-intl-kids` | Internacional | Niños y Juveniles | idem | EUR 27–39, UK, US, JPN/CM |
| `puma-intl-infant` | Internacional | Bebés | idem | EUR, UK, US (sin CM) |
| `puma-cl-men` | Chile | Hombres | https://cl.puma.com/guia-de-tallas.html | CHL, US, CMS |
| `puma-cl-women` | Chile | Mujeres | idem | CHL, US W, CMS |
| `puma-cl-junior` | Chile | Juveniles | idem | CHL, US, CMS |
| `puma-cl-kids` | Chile | Niños | idem | CHL, US, CMS (sin dato para US 10.5, 11.5, 13.5) |
| `puma-cl-baby` | Chile | Bebés | idem | CHL, US, CMS |

- La tabla chilena **no publica EUR**; publica la escala **CHL**. Ej.: US 9 = CHL 40.5 (Chile) vs US 9 = EUR 42 (internacional).
- **Tablas complementarias (`pairedWith`):** cada tabla PUMA Chile declara su tabla internacional equivalente de la misma categoría (Hombre ↔ Men's, Mujer ↔ Women's, Junior y Niños ↔ Kids', Bebés ↔ Infant). Cuando ambas publican la **misma talla US**, los resultados se muestran en **una sola tarjeta**: la fila internacional (EUR, JPN/CM) como principal y la fila chilena (CHL, CMS) en un bloque propio con su fuente y su estado. No se fusionan valores: CHL nunca se presenta como EUR y el EUR de la fila chilena sigue «No verificado». También se puede buscar directamente por **CHL** (sistema disponible solo donde el catálogo lo publica).
- **Rango de la tienda en filas sin EUR:** como el rango se define en EUR, para las filas de PUMA Chile la app usa el EUR que PUMA publica para la **misma talla US** en la tabla internacional de la misma categoría. Ej.: en Hombres (EUR 40–46) se muestran US 7.5 a 12; US 12.5 (EUR 46.5) y 13 (EUR 47) quedan «fuera del rango», también en la tabla Chile. Esto solo decide qué tallas se muestran: el EUR de la fila chilena sigue como «No verificado». Si ninguna tabla permite decidirlo, la talla se muestra como «rango no comprobable».
- «CMS» (Chile): la página indica medir el pie talón-punta, pero la guía internacional define los mismos valores como «JPN/CM» (talla japonesa). Se guardan como CM nominal con estado `verified-note` y esta aclaración.

### New Balance — región US (newbalance.com)

| Tabla | Categoría app | URL | Columnas |
|---|---|---|---|
| `nb-men-unisex` | Hombres y Unisex | https://www.newbalance.com/size-guide.html | US M, US W, Length cm/in, UK, EU |
| `nb-women` | Mujeres | idem | US W, US M, Length cm/in, UK, EU |
| `nb-big-kid` | Juveniles | idem | US, Length, UK, EU, US M, US W |
| `nb-little-kid` | Niños | idem | US, Length, UK, EU, US M, US W (desde US 1.5) |
| `nb-baby-toddler` | Bebés | idem | US, Length, UK, EU |

Guía de niños complementaria: https://www.newbalance.com/kids-shoe-size-guide/

- New Balance **no publica CM de etiqueta** en esta guía. «Length (cm)» es una longitud de referencia del pie; la app la muestra como «CM (pie) · Largo del pie (no es CM de etiqueta)» y en el selector CM ofrece «Largo del pie».
- Unisex muestra US hombre y US mujer.

### Marcas no incluidas

- **Converse:** retirada del catálogo el 2026-12-07 porque la tienda no trabaja esa marca. No aparece en el conversor, la comparación, las guías, el modo aprendizaje ni la búsqueda por código.

## Re-verificación del 2026-12-07 (contra las fuentes oficiales en línea)

| Fuente | Alcance comprobado | Resultado |
|---|---|---|
| cl.puma.com/guia-de-tallas.html | 5 tablas Chile completas (Hombre, Mujer, Junior, Niños, Bebés): CHL, US, CMS — 61 filas | Idénticas al catálogo |
| vn.puma.com/vn/en/size-guide.html | 5 tablas internacionales completas (Men's, Women's, Unisex, Kids', Infant): EUR, UK, US, JPN/CM — 80 filas | Idénticas al catálogo |
| adidas.com/us/help/size_charts/shoes | Tabla adulta completa: US M, US W, EU (fracciones), UK, JP (mm), Heel-toe (cm) — 28 filas | Idéntica al catálogo |
| nike.com/size-fit/mens-footwear | US M, US W, UK, CM/JP, EU, Foot Length (in) y Foot Length (cm, vista Metric) — 38 filas (también usada por Jordan) | Idéntica al catálogo |
| newbalance.com/size-guide.html | Men's/Unisex: columnas publicadas (US M, US W, Length cm, Length in, UK, EU — **sin CM/JP**) y filas US 11, 11.5, 12 | Coinciden con el catálogo |

No re-verificadas el 2026-12-07 (siguen con la verificación del 2026-12-06): tablas Nike de mujer, unisex e infantiles; tablas infantiles de adidas; tablas de mujer e infantiles de New Balance; guía de tallas de BOLD Chile (referencia comercial complementaria, ver discrepancia abajo).

## Conflictos e inconsistencias detectados en las fuentes

| Marca | Detalle | Tratamiento |
|---|---|---|
| Nike | Little Kids 8C–13.5C: el largo del pie de la vista Metric es igual al CM/JP (8C = 14 cm) y no coincide con la vista Imperial (8C = 5 15/16 in ≈ 15,1 cm). | 10 filas con estado `conflict` y nota con ambos valores. |
| Nike | Las tablas de hombre y de mujer publican valores distintos para el mismo par: US M 8 / US W 9.5 → hombre: CM/JP 26, pie 25,4 cm; mujer: CM/JP 26.5, pie 25,8 cm (igual en US M 9 / W 10.5: CM 27 vs 27.5). | Cada categoría usa su tabla; no se mezclan. |
| Nike | 2.5Y: la tabla Unisex (base mujer) publica EU 34.5 / UK 1.5 / CM 21; la tabla Big Kids publica EU 34 / UK 2 / CM 21.5. | Nota en la tabla; cada categoría conserva su dato. |
| Nike | 8C, 9C, 10C aparecen en Bebés y en Niños con igual EU y CM/JP pero distinto largo de pie. | Nota en la tabla. |
| PUMA Chile | Mujer: CHL 41 publicado para US 10.5 y para US 11. | 2 filas `conflict`. |
| PUMA Chile | «CMS» descrito como medida del pie, mientras la guía internacional da los mismos números como JPN/CM. | `verified-note` + nota. |
| New Balance | Mujeres vs Men's/Unisex: el EU difiere para varios pares (US W 8: EU 39 en Women's vs EU 39.5 en Men's/Unisex). | Cada categoría usa su tabla. |
| New Balance | Big Kid US 6.5: EU 39 vs EU 39.5 en Men's/Unisex. | Nota en la tabla. |
| New Balance | Little Kid US 2.5: UK 5 (fuera de secuencia UK 1.5 → 5 → 2.5); probable errata. | Fila `conflict`, se muestra tal como está publicada. |
| BOLD Chile | La guía de tallas mostrada en fichas de BOLD rotula la columna CM/JP de Nike como «Largo del pie», lo que contradice la aclaración de Nike. | La app sigue la definición de la marca (CM de etiqueta). |

## Búsqueda por código (verificada el 2026-12-06)

La app **solo abre** la búsqueda en el sitio; no consulta stock, precios ni inventario, y no simula resultados.

- **BOLD (bold.cl):** el buscador no encuentra el código de fábrica tal cual (`CW2288-111` → 0 resultados), pero sí el código interno BOLD = **prefijo de marca + código sin separadores**, en minúsculas (`nicw2288111` → resultados). Prefijos observados en el catálogo: `ni` (Nike/Jordan), `ad` (adidas), `pm` (PUMA), `nb` (New Balance), `sal` (Salomon), `on` (On). Vans: prefijo no verificado → se busca el texto tal cual y se avisa.
- **nike.cl:** `https://www.nike.cl/<código>?_q=<código>&map=ft` — `CW2288-111` devolvió 1 producto.
- **adidas.cl:** `https://www.adidas.cl/search?q=<código>` — `JH9977` redirigió a la ficha.
- **cl.puma.com:** `https://cl.puma.com/catalogsearch/result/?q=<estilo>` — `395205` redirigió a la ficha; con color (`395205-02`) los resultados no eran relevantes, por eso se envían solo los 6 dígitos del estilo.
- **New Balance:** `https://www.newbalance.com/search/?q=<código>` — `MR530EMA` devolvió 1 resultado. **newbalance.cl respondió 403** durante la verificación, por lo que se usa el sitio de EE. UU.
- Salomon, On y Vans: sin búsqueda oficial por código verificada → no se genera enlace oficial.

## Limitaciones conocidas

- **New Balance Chile:** el centro de ayuda (https://ayuda.newbalance.cl/support/solutions/folders/66000308582) publica sus tablas como imágenes; no se transcribieron. Se usan las tablas de newbalance.com (US).
- **PUMA internacional:** se usó la guía del sitio PUMA Vietnam (en inglés) indicada en el encargo.
- **Salomon, On, Vans:** preparadas en `src/data/brands.ts` (búsqueda por código), pero **sin tablas de tallas cargadas**: la app no muestra equivalencias para ellas.
- **Tallas por modelo:** algunas marcas indican que el calce varía según el modelo (p. ej. adidas). La app muestra la tabla general; la ficha del producto manda.
- **OCR:** usa tesseract.js en el dispositivo; el motor y el idioma se descargan de la CDN de tesseract.js la primera vez (requiere conexión). El resultado siempre requiere confirmación manual.

## Cómo actualizar el catálogo

1. Editar la tabla en `src/data/tables/<marca>.json` (copiar los valores exactamente como se publican; actualizar `verifiedAt` y `sourceUrl`).
2. Si hay inconsistencias, agregar `rowOverrides` con `status: "conflict"` y una nota.
3. Subir `catalogVersion` en `src/data/meta.json` (p. ej. `2027.01.15-1`).
4. `npm test` (valida estructura, URLs HTTPS, fechas y los casos de referencia) y `npm run build`.
5. Desplegar. Las apps instaladas descargan `/catalog/size-catalog.json` al abrirse o al recuperar conexión y adoptan la versión más nueva si es válida.
6. Documentar el cambio en este archivo.
