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
});
test("#15: la puntuación es la suma de lo que se muestra", () => {
  for (const u of ["google.com.evil.xyz", "paypal.com-login.evil.xyz", "https://paypal.com.evil.com/paypal/login", "paypa1.com", "bit.ly.evil.com"]) {
    const r = detectar(u);
    assert.equal(Math.min(100, suma(r)), Number(r.score), u);
  }
});
test("#15: marca.es en subdominio se nombra como .es", () => {
  assert.ok(detectar("santander.es.evil.xyz").senales.some(h => h.includes("santander.es</code> aparece como subdominio")));
});
