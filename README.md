# Kit de Triaje de Phishing

**▶ Pruébalo aquí:** https://d-gomez-sec.github.io/kit-triaje-phishing/

Cuatro herramientas para revisar un correo sospechoso sin salir del navegador: quién lo envió de verdad, si el dominio imita a una marca, adónde lleva un enlace corto y si el adjunto es lo que dice ser.

Normalmente esas cuatro comprobaciones se hacen en cuatro webs distintas, y a varias de ellas hay que subirles el correo. Aquí todo se analiza en tu dispositivo, así que un correo con datos sensibles no sale de él.

![Pantalla principal del kit](docs/pantalla-principal-kit.png)

---

## Las herramientas

| Herramienta | Pregunta que responde |
|---|---|
| **Analizador de cabeceras** | ¿Quién envió realmente este correo? |
| **Detector de homógrafos** | ¿El dominio imita a una marca con caracteres falsos? |
| **Expansor de enlaces** | ¿Adónde lleva de verdad este enlace corto? |
| **Verificador de archivos** | ¿El adjunto es lo que su extensión dice ser? |

Están en el orden en que conviene usarlas: el sobre, el dominio, el enlace y el adjunto.

### Analizador de cabeceras

Lee las cabeceras completas de un correo. Muestra semáforos de SPF, DKIM, DMARC y ARC, compara `From` con `Return-Path` y `Reply-To`, y dibuja la línea de tiempo de los saltos separando la parte que se puede verificar de la que no. Reconoce reenviadores y servicios de alias (SimpleLogin, addy.io, Apple Private Relay y otros) para no marcar como fraude un correo redirigido legítimamente, y usa `ARC-Authentication-Results` cuando existe.

### Detector de homógrafos

Detecta dominios que suplantan marcas con caracteres que se ven iguales. Aplica un esqueleto simplificado sobre la tabla de Unicode TR39 (carácter a carácter, sin el paso NFD del algoritmo completo) y compara el esqueleto del dominio con el de cada marca, como hace TR39. Usa la tabla oficial de confundibles de Unicode (las 388 entradas `MA` que pueden aparecer en un dominio, generadas desde `datos/confusables.txt` con `scripts/generar_confusables.py`) más 102 parecidos propios. También detecta caracteres invisibles y compara contra un catálogo de marcas globales y españolas con distancia Damerau-Levenshtein, combosquatting y vecindad de teclado QWERTY.

Un dominio internacionalizado legítimo, como `почта.рф`, no salta: todo está en el mismo alfabeto y no imita a nadie.

### Expansor de enlaces

Sigue la cadena de redirecciones de un enlace corto hasta el destino final y señala lo que suele indicar riesgo: un acortador dentro de otro, el paso a `http://`, una IP como destino. También distingue un bloqueo antibot (403) de una página caducada o retirada.

> **Nota de arquitectura:** el navegador no deja leer las redirecciones intermedias de una petición (*opaque redirects*). Por eso esta herramienta es híbrida: genera el comando `curl` que tienes que ejecutar y analiza la salida que le pegues. La petición la hace tu terminal y la herramienta interpreta el resultado.

### Verificador de archivos

Comprueba si un adjunto es lo que parece desde cuatro ángulos:

- **Magic bytes frente a extensión.** Compara la firma real del archivo con lo que promete su nombre. El caso típico: un `factura.pdf` que empieza por `MZ` es un ejecutable de Windows. Enseña la firma esperada junto a los bytes encontrados, con un volcado hexadecimal que resalta la firma.
- **Doble extensión.** Detecta `nomina.pdf.exe` por el nombre, sin mirar los bytes. Windows oculta por defecto las extensiones conocidas y la víctima solo ve `nomina.pdf`; la herramienta muestra lo que vería el explorador y cuál es la extensión real.
- **Extensiones que ejecutan código.** Los scripts (`.bat`, `.vbs`, `.ps1`, `.hta`, `.js`, `.lnk`) son texto y no tienen firma binaria, pero al abrirlos se ejecutan. También avisa de ellos.
- **Contenido activo y macros.** Que extensión y contenido coincidan solo descarta el disfraz. Un PDF admite scripts, un XLSX puede consultar fuentes externas y un `.xlsm` está hecho para llevar macros. También detecta comprimidos con contraseña, que los filtros de seguridad no pueden revisar.

---

## Uso

Abre la versión publicada o descarga `index.html` y ábrelo en cualquier navegador. Es un único archivo con las cuatro herramientas; funciona sin conexión y no hay que instalar nada.

---

## Estructura del repositorio

```
index.html                ← el kit listo para usar (archivo generado)
construir_kit.py          ← script que genera el kit
herramientas/             ← código fuente de cada herramienta
    analizador-cabeceras.html
    expansor-acortados.html
    detector-homografos-v4.html
    verificador-archivos.html
datos/confusables.txt     ← tabla oficial de confundibles de Unicode (sin modificar)
scripts/                  ← generar_confusables.py, que vuelca esa tabla en el detector,
                            y humo_jsdom.js, que prueba el kit fundido en un DOM real
tests/                    ← tests en Node y Python
docs/                     ← protocolo de revisión, decisiones y pendientes
.github/workflows/kit.yml ← CI: kit al día, tests, prueba de humo y publicación
```

El kit es un archivo generado y no se edita a mano: su CSS lleva los ámbitos reescritos y su JavaScript va encapsulado, así que funciona pero cuesta leerlo. La fuente son las herramientas de `herramientas/`, y cada una funciona también por separado.

### Modificar una herramienta

1. Edita el archivo correspondiente en `herramientas/`.
2. Ejecuta `python3 construir_kit.py` desde la raíz del repositorio.
3. El script regenera `index.html` con el cambio.

Partiendo de las mismas herramientas, el script produce siempre el mismo kit, y solo necesita Python 3.

### Publicación

La web se publica sola al subir una etiqueta de versión (`v2.2.0`, por ejemplo), y solo si los tests de esa ejecución pasan. Un cambio subido a `main` pasa los tests pero no toca la web.

---

## Decisiones técnicas

**Todo en local y sin dependencias.** Ninguna herramienta envía datos a ningún servidor ni usa librerías externas: cada una es HTML, CSS y JavaScript en un solo archivo. El único paso de construcción es `construir_kit.py`, que funde las cuatro en `index.html`.

**Fusión sin iframes.** El lanzador junta las cuatro herramientas en un solo documento. Como cada una traía sus propias variables, IDs y clases CSS, había que aislarlas. El CSS de cada herramienta se reescribe con su ámbito (`#app0 .panel` en lugar de `.panel`) y cada bloque de JavaScript va dentro de una función autoejecutable con un objeto `document` limitado a su contenedor. Los IDs llevan además el prefijo de su contenedor (`app2-entrada`): no hay IDs repetidos, los `label for` y `aria-*` apuntan a su propia herramienta y el `document` acotado traduce `getElementById("entrada")`. Nada de esto toca el código original de las herramientas.

La opción con `iframe` era más sencilla, pero los navegadores móviles bloquean la carga de archivos locales vecinos cuando la página se abre desde `file://` o `content://`.

---

## Limitaciones conocidas

- Seguir redirecciones exige ayuda de `curl` (ver la nota de arquitectura).
- El detector compara contra un catálogo de marcas: si la marca suplantada no está, no la detecta. El catálogo se puede ampliar desde la interfaz.
- El verificador cubre las firmas más habituales, no todas las variantes de todos los formatos.
- **Detector, marcas propias.** Las que añades en la interfaz solo viven en memoria y se pierden al recargar o cerrar la página.
- **Idioma.** La interfaz y los informes solo están en español.
- **Detector, letras de otro alfabeto que no imitan a ninguna latina** (`paypalж.com`). El dominio sale como peligroso por mezcla de alfabetos, pero no se llama «homógrafo», porque no imita nada.
- **Analizador, veredicto del remitente original (ARC).** Solo se activa si tu proveedor escribe `arc.chain` en su `Authentication-Results` (Proton lo hace; Gmail no) y si el dominio que evaluó la cadena ARC coincide con el `From` visible o, con SimpleLogin, con su `X-Simplelogin-Original-From`. En la práctica: Proton como proveedor y, además, que el `From` llegue restaurado o que SimpleLogin incluya esa cabecera. Con los alias de Proton Pass (que usa SimpleLogin por debajo) llega, como en el mensaje real del ejemplo. Con SimpleLogin por separado es un ajuste que, según un foro, puede venir desactivado; no lo he comprobado. En los demás casos manda el veredicto de tu proveedor y, si la cadena existe, se muestra en ámbar como declarada.
- **Analizador, proveedor sin `Authentication-Results`.** Si tu proveedor no escribe ninguna, una inyectada por el remitente con el nombre de tu proveedor no se distingue de una real. Hay un test que fija el comportamiento actual, para que cualquier cambio obligue a revisarlo.
- **Analizador, proveedor que solo escribe saltos con IP.** El ancla de confianza es el primer `Received` cuyo `by` es un nombre de host; si el proveedor solo escribe IPs, ese primer nombre podría ser del atacante.
- **Detector, confundibles.** La tabla sale de `confusables.txt` de Unicode, pero solo de las entradas que se parecen a una única letra o dígito ASCII; las secuencias (como `rn` → `m`) las cubren reglas propias. Para actualizarla, sustituye `datos/confusables.txt` por la versión nueva y ejecuta `python3 scripts/generar_confusables.py`. La CI falla si la tabla del detector no coincide con el archivo.
- **Analizador, reenviadores.** Solo cuentan los servicios de alias con fuente (citada en el código). Con qué dominio firma DKIM cada uno al reenviar solo está comprobado para SimpleLogin (`passinbox.com`).

---

## Cómo se ha hecho

Lo he hecho con dos IA y un reparto de papeles fijo:

| Quién | Qué hace |
|---|---|
| **Yo** | Decido qué se construye y para qué, elijo cuando hay varias opciones razonables (queda anotado con fecha en `docs/DECISIONES.md`), hago de árbitro cuando las dos IA no coinciden y publico. |
| **Claude** (Anthropic) | Escribe el código y los tests, y los ejecuta. |
| **DeepSeek V4.1 Flash** | Audita cada entrega: busca fallos y los clasifica por gravedad, sin proponer arreglos. |

Las reglas de revisión están en `docs/PROTOCOLO-REVISION.md`. La principal es que ningún fallo se da por arreglado sin un test que fallaba antes del arreglo y pasa después. Lo pendiente está en `docs/BACKLOG.md`.

---

## Lo que me llevo

- El navegador pone límites que acaban decidiendo el diseño. Las redirecciones opacas, CORS y las restricciones de `file://` marcaron cómo funcionan tres de las cuatro herramientas.
- Un falso positivo también hace daño. La primera versión del detector marcaba como ataque cualquier dominio no latino, incluidos los legítimos, y así no servía. Tuvo que aprender a separar un alfabeto distinto de una mezcla de alfabetos hecha para engañar.
- Que un archivo sea del tipo que dice su extensión no significa que sea seguro. El verificador daba un verde tranquilizador en ese caso, cuando un PDF auténtico puede llevar scripts y un XLSX legítimo puede conectarse al exterior. Un mensaje que invita a confiar de más es un fallo de la herramienta, aunque el análisis técnico sea correcto.
- Aislar a mano el CSS y el JavaScript de cada herramienta me ayudó a entender para qué existen el Shadow DOM y los frameworks.
- Las comprobaciones tienen que ser concretas. Al fundir las herramientas todo parecía correcto hasta que se miró algo muy específico: si cada una conservaba sus colores. Un comentario pegado a un selector generaba `#app0 :root`, que no coincide con nada, y una herramienta se habría quedado sin estilos.
- El script que genera un archivo tiene que vivir en el mismo repositorio. Al principio quedaba fuera, y actualizar una herramienta obligaba a rehacer la fusión a mano.
- Un rojo aislado en la CI hay que investigarlo. El de la etiqueta `v2.0.0` resultó ser un test que fallaba más o menos una vez de cada 180, según el puerto que le tocara al servidor de pruebas (BL-16 en el backlog).

---

## Licencia

MIT, ver [LICENSE](LICENSE).

`datos/confusables.txt` es una copia sin modificar del archivo de Unicode (UTS #39), © Unicode, Inc., distribuida bajo sus condiciones de uso: https://www.unicode.org/terms_of_use.html
