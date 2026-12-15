// EJECUTADO: código real de herramientas/detector-homografos-v4.html en DOM falso.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar.js");

function detectar(url) {
  const app = cargar("detector-homografos-v4.html");
  app.ids.entrada = { value: url };
  app.analizar();
  return {
    // Con un esquema no web la página corta antes del medidor: esos elementos no existen.
    nivel: app.ids.scoreNivel?.textContent, score: app.ids.scoreNum?.textContent,
    clase: app.ids.veredicto.className, texto: app.ids.veredicto.innerHTML,
    senales: (app.ids.senales?.hijos || []).map(h => h.innerHTML),
  };
}

// ---- #4: un punto final (FQDN) es el MISMO dominio: mismo análisis ----
for (const u of ["paypal.com", "paypa1.com", "google.com.evil.xyz", "bit.ly", "https://www.santander.co.uk/login"]) {
  const conPunto = u.includes("/") ? u.replace(/(\/\/[^/]+)/, "$1.") : u + ".";
  test("#4: «" + conPunto + "» se analiza igual que «" + u + "»", () => {
    const a = detectar(u), b = detectar(conPunto);
    assert.deepEqual([b.nivel, b.score, b.senales], [a.nivel, a.score, a.senales]);
  });
}
test("#4: paypal.com. no se marca como «marca en el subdominio» de «com.»", () => {
  assert.ok(!detectar("paypal.com.").senales.some(s => s.includes("Marca en el subdominio")));
});
test("#4: google.com.evil.xyz. sigue saliendo como dominio fraudulento", () => {
  assert.equal(detectar("google.com.evil.xyz.").clase, "veredicto peligro");
});

// ---- #5: esquemas que no son una web ----
const ESPERADO = {
  "javascript:alert(1)": ["peligro", /javascript: ejecuta código/],
  " JavaScript:alert(1)": ["peligro", /javascript: ejecuta código/],
  "java\tscript:alert(1)": ["peligro", /javascript: ejecuta código/],
  "java\nscript:alert(1)": ["peligro", /javascript: ejecuta código/],
  "data:text/html,<script>alert(1)</script>": ["peligro", /una página entera dentro del enlace/],
  "data:text/html;base64,PHNjcmlwdD4=": ["peligro", /una página entera dentro del enlace/],
  "data:image/png;base64,iVBORw0KGgo=": ["peligro", /el contenido va dentro del enlace/],
  "vbscript:msgbox(1)": ["aviso", /vbscript: código de Internet Explorer/],
  "file:///C:/Users/x/factura.html": ["aviso", /file: no verificable/],
  "file://servidor/compartido/x.html": ["aviso", /file: no verificable/],
  "blob:https://x.example/3f2a": ["aviso", /blob: no verificable/],
};
for (const [u, [clase, titulo]] of Object.entries(ESPERADO)) {
  test("#5: " + JSON.stringify(u) + " → " + clase, () => {
    const r = detectar(u);
    assert.equal(r.clase, "veredicto " + clase);
    assert.match(r.texto, titulo);
  });
}
test("#5: un host con puerto no se confunde con un esquema", () => {
  for (const u of ["paypal.com:443/login", "localhost:8080"]) assert.doesNotMatch(detectar(u).texto, /^<strong>Enlace/);
  assert.equal(detectar("paypal.com:443/login").nivel, detectar("paypal.com/login").nivel);
});

// ---- #13 y #14: imitaciones de acortadores ----
for (const [u, patron] of [["bit1y.com", /Imita al acortador.*bit\.ly/], ["bitiy.com", /Imita al acortador.*bit\.ly/],
                           ["tinyur1.com", /Imita al acortador.*tinyurl\.com/],
                           ["bit.ly.evil.com", /Aparenta ser el acortador.*bit\.ly/], ["cutt.ly-seguro.com", /Aparenta ser el acortador.*cutt\.ly/],
                           ["t.co.login-paypal.com", /Aparenta ser el acortador.*t\.co/]]) {
  test("#13/#14: " + u + " deja de salir limpio", () => {
    const r = detectar(u);
    assert.notEqual(r.nivel, "LIMPIO");
    assert.ok(r.senales.some(x => patron.test(x)), r.senales.join(" | "));
  });
}
for (const u of ["bitly.evil.com", "billy.com", "bitly.com", "google.com", "t.com", "s.idealista.com"]) {
  test("#13/#14: " + u + " no se toma por imitación de acortador", () => {
    assert.ok(!detectar(u).senales.some(x => /acortador/.test(x)));
  });
}
test("#13: cada acortador de la lista solo da su señal de acortador (sin techo de veredicto que haga falta)", () => {
  const app = cargar("detector-homografos-v4.html");
  for (const a of app.leer("ACORTADORES")) {
    const r = detectar(a);
    assert.equal(r.senales.length, 1, a + ": " + r.senales.join(" | "));
    assert.match(r.senales[0], /Acortador de URL/);
    assert.match(r.texto, /URL acortada: destino oculto/);
  }
});

// ---- #15: la misma evidencia no suma dos veces ----
const suma = r => r.senales.reduce((a, h) => a + Number((h.match(/^<span class='puntos'>\+(\d+)/) || [0, 0])[1]), 0);
test("#15: «marca en subdominio» y «marca.com en subdominio» cuentan una vez", () => {
  const r = detectar("google.com.evil.xyz");
  assert.equal(Number(r.score), 60);                 // 45 (marca en subdominio) + 15 (TLD), no 105
  assert.equal(r.senales.filter(h => h.includes("no suma de nuevo")).length, 1);
  assert.equal(r.clase, "veredicto peligro");        // el veredicto sigue siendo «fraudulento»
  assert.equal(r.nivel, "RIESGO ALTO");               // y el nivel, explícito
});
// INVARIANTE PERMANENTE: para cualquier URL, la puntuación es la suma (con tope 100) del desglose.
// Si alguien añade una señal o una regla de agrupación, este test le obliga a mostrar lo que suma.
const MUESTRA = ["google.com.evil.xyz", "paypal.com-login.evil.xyz", "https://paypal.com.evil.com/paypal/login", "paypa1.com",
  "bit.ly.evil.com", "pаypal.com", "pаypаl.com", "аррӏе.com", "xn--80ak6aa92e.com", "https://paypal.com@bit.ly/paypal-login",
  "españa.es", "bit.ly", "login-paypal-secure.xyz", "http://192.168.1.1:8080/login", "santander.es.evil.xyz"];
test("INVARIANTE: la puntuación es la suma de lo que se muestra (toda la muestra)", () => {
  for (const u of MUESTRA) {
    const r = detectar(u);
    assert.equal(Math.min(100, suma(r)), Number(r.score), u);
  }
});
test("#15: marca.es en subdominio se nombra como .es", () => {
  assert.ok(detectar("santander.es.evil.xyz").senales.some(h => h.includes("santander.es</code> aparece como subdominio")));
});

// ---- Homógrafos: caracteres sublineales (40 el primero, +10 cada uno más, tope 80) ----
const subtotalCaracteres = r => r.senales.filter(h => /Posición \d+:/.test(h))
  .reduce((a, h) => a + Number(h.match(/^<span class='puntos'>\+(\d+)/)[1]), 0);
for (const [u, n, esperado] of [["pаypal.com", 1, 40], ["pаypаl.com", 2, 50], ["аррӏе.com", 5, 80]]) {
  test("homógrafos: " + n + " carácter(es) confundible(s) → subtotal de caracteres " + esperado, () => {
    const r = detectar(u);
    assert.equal(r.senales.filter(h => /Posición \d+:/.test(h)).length, n);
    assert.equal(subtotalCaracteres(r), esperado);
    assert.equal(r.clase, "veredicto peligro");
  });
}
test("homógrafos: аррӏе.com (y su punycode) se detecta como ataque homógrafo, no como typosquatting", () => {
  for (const u of ["аррӏе.com", "xn--80ak6aa92e.com"]) {
    const r = detectar(u);
    assert.match(r.texto, /Ataque homógrafo/, u);
    assert.ok(r.senales.some(h => h.includes("imita a <code>apple</code>")), u);
  }
});
test("homógrafos: un IDN legítimo con tilde no llega a rojo", () => {
  for (const u of ["españa.es", "münchen.de", "café.com"]) assert.notEqual(detectar(u).clase, "veredicto peligro", u);
});

// ---- Forma de la tabla CONFUSABLES ----
// Comprueba la FORMA, no la cobertura: no habría encontrado la palochka que faltaba
// (eso exige comparar con confusables.txt de Unicode; ver limitaciones del README).
test("CONFUSABLES: cada clave es un único carácter no ASCII que mapea a letras o dígitos ASCII; sin claves duplicadas en el código", () => {
  const fs = require("node:fs");
  const C = cargar("detector-homografos-v4.html").leer("CONFUSABLES");
  for (const [k, v] of Object.entries(C)) {
    assert.equal([...k].length, 1, "clave de más de un carácter: " + k);
    assert.ok(k.codePointAt(0) > 127, "clave ASCII: " + k);
    assert.match(v, /^[A-Za-z0-9]+$/, k + " → " + v);
  }
  // Un literal de objeto con una clave repetida no da error: la segunda pisa a la primera en silencio.
  const src = fs.readFileSync(require("node:path").join(__dirname, "..", "herramientas", "detector-homografos-v4.html"), "utf8");
  const bloque = src.slice(src.indexOf("const CONFUSABLES = {"), src.indexOf("};", src.indexOf("const CONFUSABLES = {")));
  const claves = [...bloque.matchAll(/"(.)"\s*:/gu)].map(m => m[1]);
  assert.equal(claves.length, Object.keys(C).length, "claves repetidas en el código");
});

// ---- Tabla de Unicode (generada desde datos/confusables.txt) ----
test("Unicode: imitaciones que antes no se reconocían como letra de la marca", () => {
  for (const [u, marca] of [["ꭤpple.com", "apple"], ["ꞁinkedin.com", "linkedin"], ["шhatsapp.com", "whatsapp"]]) {
    assert.ok(detectar(u).senales.some(h => h.includes("Suplantación") && h.includes(marca)), u);
  }
});
test("PERMANENTE: netfɩix.com = 40, typosquatting de netflix a distancia 1", () => {
  const r = detectar("netfɩix.com");
  assert.equal(Number(r.score), 40);
  assert.ok(r.senales.some(h => h.includes("distancia 1") && h.includes("<code>netflix</code>")), r.senales.join(" | "));
});
test("PERMANENTE: icloud.com (la marca real) = 0, sin señales", () => {
  const r = detectar("icloud.com");
  assert.equal(Number(r.score), 0);
  assert.equal(r.senales.length, 0);
});
test("ancho completo y mayúsculas: el navegador los convierte en paypal.com, y así se analizan", () => {
  // new URL() aplica UTS #46 (NFKC + casefold) antes de que el detector vea nada.
  for (const u of ["ｐａｙｐａｌ.com", "ＰＡＹＰＡＬ.com", "PayPal.com"]) {
    const r = detectar(u), base = detectar("paypal.com");
    assert.deepEqual([r.nivel, r.score, r.senales], [base.nivel, base.score, base.senales], u);
  }
  assert.match(detectar("ｐаｙｐａｌ.com").texto, /Ataque homógrafo/);   // con una а cirílica en medio
});
test("cada carácter de CONFUSABLES_UNICODE llega tal cual al detector tras la normalización REAL de new URL()", () => {
  // Ata el filtro del script (NFKC + casefold) a lo que hace el navegador: si una
  // entrada no sobreviviera, sería código muerto y la que sí llega no estaría.
  const app = cargar("detector-homografos-v4.html");
  const llega = et => { try {
    const h = new URL("http://" + et + ".com").hostname.split(".")[0];
    return (h.startsWith("xn--") ? app.decodePunycode(h.slice(4)) : h) === et;
  } catch (e) { return false; } };
  // Entre letras latinas; las de derecha a izquierda, solas (regla Bidi de IDNA).
  const fallan = Object.keys(app.leer("CONFUSABLES_UNICODE")).filter(k => !llega("a" + k + "b") && !llega(k));
  assert.deepEqual(fallan, []);
});
test("IDN legítimos siguen limpios con la tabla ampliada", () => {
  for (const u of ["españa.es", "münchen.de", "café.com", "почта.рф", "ελληνικά.gr", "straße.de", "ñandú.com"])
    assert.equal(detectar(u).nivel, "LIMPIO", u);
});

test("cheroqui pegado en minúscula: el navegador lo pliega a MAYÚSCULA y la tabla lo encuentra", () => {
  // buscarConfusable() no pasa a minúsculas: consulta lo que deja new URL() (casefold).
  // El cheroqui es el único alfabeto que se pliega a mayúsculas (86 caracteres estables).
  for (const u of ["ꭺpple.com", "Ꭺpple.com"]) {
    const r = detectar(u);
    assert.ok(r.senales.some(h => h.includes("Suplantación") && h.includes("apple")), u);
    assert.ok(r.senales.some(h => h.includes("U+13AA")), u);
  }
});

// ---- A3 y A4: homógrafo = imita una letra; intruso ≠ homógrafo ----
test("A3: parecidos LATINOS que imitan una marca son ataque homógrafo (pɑypɑl, ꭤpple, łinkedin)", () => {
  for (const u of ["pɑypɑl.com", "ꭤpple.com", "łinkedin.com"]) assert.match(detectar(u).texto, /Ataque homógrafo/, u);
});
test("A4 PERMANENTE: paypalж.com — la ж no imita ninguna letra: peligro, pero NO «ataque homógrafo»", () => {
  const r = detectar("paypalж.com");
  assert.equal(r.clase, "veredicto peligro");
  assert.doesNotMatch(r.texto, /homógrafo/);
  assert.ok(r.senales.some(h => h.includes("no latino infiltrado")));
});
test("TR39: esqueleto contra esqueleto de la marca — ıcloud.com (ı sin punto) es homógrafo de icloud", () => {
  // icloud contiene "cl", que el esqueleto convierte en "d": hay que esqueletizar la marca también.
  for (const u of ["ıcloud.com", "icǀoud.com"]) assert.match(detectar(u).texto, /Ataque homógrafo/, u);
  assert.equal(Number(detectar("icloud.com").score), 0);
});

// ---- A5: mailto:, tel:, sms: ----
for (const [u, titulo] of [["mailto:a@b.com", /mailto: abre tu programa de correo/], ["mailto:soporte@paypal-seguro.com?subject=Hola", /mailto:/],
                           ["tel:+34600000000", /tel: inicia una llamada/], ["sms:+34600000000?body=SI", /sms: prepara un mensaje/]]) {
  test("A5: " + u + " → aviso propio, no se lee como web con usuario", () => {
    const r = detectar(u);
    assert.equal(r.clase, "veredicto aviso");
    assert.match(r.texto, titulo);
    assert.doesNotMatch(r.texto, /Credenciales antes de una @/);
  });
}

// ---- Ronda 2 ----
test("R2-1: una marca añadida desde la interfaz entra en el camino homógrafo (el esqueleto se calcula en cada análisis)", () => {
  const app = cargar("detector-homografos-v4.html");
  app.ids.marcaNueva.value = "miempresa";
  app.anadirMarca();
  app.ids.entrada = { value: "miempresɑ.com" };   // ɑ U+0251, confundible con a
  app.analizar();
  assert.equal(app.ids.veredicto.className, "veredicto peligro");
  assert.match(app.ids.veredicto.innerHTML, /Ataque homógrafo/);
});
test("R2-2: ninguna marca del catálogo comparte esqueleto con otra", () => {
  const { esqueleto, leer } = cargar("detector-homografos-v4.html");
  const marcas = leer("MARCAS_BASE");
  const porEsq = new Map();
  for (const m of marcas) {
    const e = esqueleto(m);
    assert.ok(!porEsq.has(e), m + " y " + porEsq.get(e) + " comparten esqueleto «" + e + "»");
    porEsq.set(e, m);
  }
});
