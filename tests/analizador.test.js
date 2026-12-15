// EJECUTADO: código real de herramientas/analizador-cabeceras.html en DOM falso.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar.js");

// Analiza unas cabeceras y devuelve lo que vería el usuario
function analizar(cabeceras) {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: cabeceras };
  app.analizar();
  // Las dos juntas: si una rama futura rellena ambas, no se pierde ninguna.
  const t = el => (el.textContent || "") + (el.innerHTML || "");
  return {
    franja: t(app.ids.franjaRemitentes),
    veredicto: app.ids.veredictoGlobal.className,
    // Por cada salto de la línea de tiempo: ¿es zona de confianza? y el texto (incluye el "by")
    saltos: app.ids.tiempo.hijos.filter(h => h.className.startsWith("salto"))
      .map(h => ({ confianza: h.className.includes("confianza"), texto: h.innerHTML })),
    banderas: app.ids.listaBanderas.hijos.map(h => h.className + " " + h.innerHTML),
  };
}

// Suplantación clásica: From paypal, sobre técnico de evil, tu proveedor dice dmarc=fail
const BASE = [
  "Received: by 2002:a05:6000:1:b0:1 with SMTP id x; Mon, 14 Dec 2026 10:00:02 +0000",
  "Received: from evil-server.example (evil-server.example [203.0.113.9]) by mx.google.com with ESMTPS id y; Mon, 14 Dec 2026 10:00:01 +0000",
  "Authentication-Results: mx.google.com; spf=pass smtp.mailfrom=evil.example; dmarc=fail header.from=paypal.com",
  "Return-Path: <bounce@evil.example>",
  "From: PayPal <service@paypal.com>",
];
const con = (...extra) => BASE.concat(extra).join("\n");

// Una pista que escribe el remitente nunca puede dar "motivo legítimo": como mucho, ámbar.
function noEsMotivoLegitimo(r) {
  assert.doesNotMatch(r.franja, /motivo legítimo/, "la herramienta dice: " + r.franja);
  assert.match(r.franja, /nada las verifica/, "la herramienta dice: " + r.franja);
}

test("control: la suplantación limpia se detecta", () => {
  const r = analizar(con());
  assert.match(r.franja, /Divergen sin motivo aparente/);
  assert.equal(r.veredicto, "veredicto-global vg-mal");
});

test("#1a: un Received inferior falso no da «motivo legítimo»", () => {
  const r = analizar(con("Received: from simplelogin.co (evil [203.0.113.9]) by evil.example; Mon, 14 Dec 2026 09:59:00 +0000"));
  noEsMotivoLegitimo(r);
});

test("#1b: una X-SimpleLogin-Type inventada no da «motivo legítimo»", () => {
  const r = analizar(con("X-SimpleLogin-Type: Forward"));
  noEsMotivoLegitimo(r);
});

test("#1c: un Return-Path con la palabra no da «motivo legítimo»", () => {
  const r = analizar(con().replace("bounce@evil.example", "simplelogin@evil.example"));
  assert.doesNotMatch(r.franja, /motivo legítimo|verificado/, "la herramienta dice: " + r.franja);
});

test("#2: una Authentication-Results inyectada no pone el veredicto en verde", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dmarc=pass header.from=paypal.com"));
  assert.equal(r.veredicto, "veredicto-global vg-mal", "veredicto real: " + r.veredicto);
});

test("#3: santander.co.uk frente a phish.co.uk no coinciden", () => {
  const r = analizar(con()
    .replace("service@paypal.com", "avisos@santander.co.uk")
    .replace("bounce@evil.example", "bounce@phish.co.uk"));
  assert.doesNotMatch(r.franja, /Coinciden/, "la herramienta dice: " + r.franja);
});

test("nuevo: un salto falso 'by mx.google.com.evil.tld' no es zona de confianza", () => {
  const r = analizar(con("Received: from x (x [203.0.113.9]) by mx.google.com.evil.tld; Mon, 14 Dec 2026 09:59:00 +0000"));
  const falso = r.saltos.find(s => s.texto.includes("mx.google.com.evil.tld"));
  assert.equal(falso.confianza, false);
});
test("un salto falso 'by mx.google.com' DEBAJO del de otro dominio tampoco entra", () => {
  const r = analizar(con(
    "Received: from a (a [203.0.113.9]) by relay.evil.example; Mon, 14 Dec 2026 09:59:30 +0000",
    "Received: from b (b [203.0.113.8]) by mx.google.com; Mon, 14 Dec 2026 09:59:00 +0000"));
  const enZona = r.saltos.filter(s => s.confianza).map(s => s.texto.match(/<b>([^<]+)<\/b>/)[1]);
  assert.deepEqual(enZona.sort(), ["2002:a05:6000:1:b0:1", "mx.google.com"]);
});

test("un 'by' IPv4 arriba no es ancla: se salta y el proveedor sigue siendo el de mx.google.com", () => {
  const app = cargar("analizador-cabeceras.html");
  const rec = app.parsearReceived([
    "from x by 10.1.2.3 with SMTP id a; Mon, 14 Dec 2026 10:00:03 +0000",
    "from evil (evil [203.0.113.9]) by mx.google.com with ESMTPS id b; Mon, 14 Dec 2026 10:00:01 +0000",
    "from y by phish.example; Mon, 14 Dec 2026 10:00:00 +0000"]);
  const z = app.zonaDeConfianza(rec);
  assert.equal(z.dominio, "google.com");
  assert.equal(z.n, 2);
});
test("un salto de arriba sin 'by': sin ancla, zona vacía (nunca el siguiente)", () => {
  const app = cargar("analizador-cabeceras.html");
  const rec = app.parsearReceived([
    "from algo-interno; Mon, 14 Dec 2026 10:00:03 +0000",
    "from x (x [203.0.113.9]) by mx.evil.example; Mon, 14 Dec 2026 10:00:01 +0000"]);
  assert.equal(app.zonaDeConfianza(rec).dominio, null);
  const r = analizar(con().replace(/^Received: by 2002[^\n]*/, "Received: from algo-interno; Mon, 14 Dec 2026 10:00:02 +0000"));
  assert.ok(r.saltos.every(s => !s.confianza));
  assert.ok(r.banderas.some(b => b.includes("No se pudo identificar a tu proveedor")));
});
test("proveedor bajo .co.jp: un salto 'by phish.co.jp' no entra en la zona", () => {
  const app = cargar("analizador-cabeceras.html");
  const rec = app.parsearReceived([
    "from x (x [203.0.113.9]) by mx.provider.co.jp; Mon, 14 Dec 2026 10:00:02 +0000",
    "from y (y [203.0.113.8]) by phish.co.jp; Mon, 14 Dec 2026 10:00:01 +0000"]);
  assert.deepEqual({...app.zonaDeConfianza(rec)}, { dominio: "provider.co.jp", n: 1 });
});
// LÍMITE CONOCIDO, afirmado tal cual es hoy (antes era un test "todo" que pasaba con
// cualquier valor). Si un día se cierra el hueco, este test FALLA y obliga a actualizarlo.
test("LÍMITE CONOCIDO: si tu proveedor no escribe AR, una inyectada con su nombre se toma por suya (hoy: verde)", () => {
  const sinAR = BASE.filter(l => !l.startsWith("Authentication-Results")).concat(
    "Authentication-Results: mx.google.com; dmarc=pass header.from=paypal.com").join("\n");
  assert.equal(analizar(sinAR).veredicto, "veredicto-global vg-ok");
});

test("esNombreHost: tabla de casos (cada condición tiene al menos un caso que solo ella descarta)", () => {
  const { esNombreHost } = cargar("analizador-cabeceras.html");
  const casos = {
    "mx.google.com": true, "mx.google.com.": true, "mail-wr1-f52.google.com": true,
    "2002:a05:7300:5c11:b0:13a:1": false,   // IPv6 sin puntos y con letras → condición 1
    "[2001:db8::1]": false,                 // IPv6 entre corchetes        → condición 1
    "::ffff:1.2.3.4": false,                // IPv4 mapeada en IPv6        → condición 1
    "localhost": false,                     // sin punto                   → condición 2
    "209.85.128.52": false,                 // IPv4                        → condición 3
    "": false, null: false,
  };
  for (const [h, esperado] of Object.entries(casos))
    assert.equal(esNombreHost(h === "null" ? null : h), esperado, h);
});

test("sin ninguna AR de tu proveedor: veredicto gris, semáforos 'no presente'", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: BASE.filter(l => !l.startsWith("Authentication-Results")).join("\n") };
  app.analizar();
  assert.equal(app.ids.veredictoGlobal.className, "veredicto-global vg-gris");
  assert.match(app.ids.veredictoGlobal.innerHTML, /No se pudo confirmar el veredicto de tu proveedor/);
  assert.ok(app.ids.semaforos.hijos.every(h => h.className === "luz na"));
});

// Cabeceras con la forma real de Gmail: saltos internos "by 2002:…" arriba,
// la AR de Google DEBAJO de su Received, y el mensaje del atacante después.
const GMAIL = [
  "Delivered-To: victima@gmail.com",
  "Received: by 2002:a05:7300:5c11:b0:13a:1 with SMTP id x; Mon, 14 Dec 2026 10:00:03 -0800 (PST)",
  "X-Received: by 2002:a17:90a:1:b0:2 with SMTP id y; Mon, 14 Dec 2026 10:00:02 -0800 (PST)",
  "Return-Path: <bounce@evil.example>",
  "Received: from evil-server.example (evil-server.example. [203.0.113.9]) by mx.google.com with ESMTPS id z for <victima@gmail.com>; Mon, 14 Dec 2026 10:00:01 -0800 (PST)",
  "Received-SPF: pass (google.com: domain of bounce@evil.example designates 203.0.113.9 as permitted sender) client-ip=203.0.113.9;",
  "Authentication-Results: mx.google.com; spf=pass (google.com: domain of bounce@evil.example designates 203.0.113.9 as permitted sender) smtp.mailfrom=evil.example; dmarc=fail (p=REJECT sp=REJECT dis=QUARANTINE) header.from=paypal.com",
  "From: PayPal <service@paypal.com>",
].join("\n");

test("Gmail real: el salto 'by mx.google.com' está en la zona y su veredicto cuenta", () => {
  const r = analizar(GMAIL);
  assert.ok(r.saltos.find(s => s.texto.includes("mx.google.com")).confianza);
  assert.equal(r.veredicto, "veredicto-global vg-mal");
});
test("Gmail real: AR inyectada justo después de la de Google no cambia el veredicto y se avisa", () => {
  const r = analizar(GMAIL.replace("From: PayPal", "Authentication-Results: mx.google.com; dmarc=pass header.from=paypal.com\nFrom: PayPal"));
  assert.equal(r.veredicto, "veredicto-global vg-mal");
  assert.ok(r.banderas.some(b => b.includes("contradicen") && b.includes("dmarc=pass")));
});
test("AR de otro servidor: se muestra como declarada y no cuenta", () => {
  const r = analizar(con("Authentication-Results: mx.evil.example; dmarc=pass header.from=paypal.com"));
  assert.equal(r.veredicto, "veredicto-global vg-mal");
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-gris") && b.includes("mx.evil.example")));
});
test("AR inyectada con un método que tu proveedor no evaluó: declarada, no cuenta", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dkim=pass header.d=paypal.com"));
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-gris") && b.includes("dkim=pass")));
});

// ---- Reenvío verificado (solo con prueba del proveedor) ----
test("ejemplo real incluido (SimpleLogin → Proton, G2A): reenvío verificado y ARC usado", () => {
  const app = cargar("analizador-cabeceras.html");
  const r = analizar(app.leer("EJEMPLO"));
  assert.match(r.franja, /reenvío <b>verificado<\/b>/);
  assert.equal(r.veredicto, "veredicto-global vg-ok");
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-verde") && b.includes("g2a.com")));
});
test("DKIM de un reenviador en la AR del proveedor (formato Gmail header.i) lo verifica", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=pass header.i=@passinbox.com header.s=dkim;"));
  assert.match(r.franja, /verificado/);
});
test("dkim=pass de simplelogin.co.evil.example NO verifica (dominio completo, no 'contiene')", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=pass header.d=simplelogin.co.evil.example;"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("dkim=fail de un reenviador en la AR del proveedor NO verifica", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=fail header.d=simplelogin.co;"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("dkim=pass de un reenviador en una AR inyectada NO verifica", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dkim=pass header.d=simplelogin.co"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("arc=pass sin sellador reenviador NO verifica ni da por buena la ARC-Authentication-Results", () => {
  const r = analizar(con("ARC-Authentication-Results: i=1; mx.google.com; dmarc=pass header.from=paypal.com")
    .replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; arc=pass (i=1);"));
  assert.doesNotMatch(r.franja, /verificado/);
  assert.ok(!r.banderas.some(b => b.startsWith("bandera b-verde")));
});
test("Reply-To a un dominio de alias sin reenvío verificado: rojo, no violeta", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: con("Reply-To: <pagos@passinbox.com>") };
  app.analizar();
  assert.equal(app.ids.replyTo.className, "franja mal");
});

// ---- #12: veredicto del remitente original conservado por ARC ----
function analizarCompleto(cabeceras) {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: cabeceras };
  app.analizar();
  return {
    veredicto: app.ids.veredictoGlobal.className, textoVeredicto: app.ids.veredictoGlobal.innerHTML,
    titulo: app.ids.tituloSemaforos.textContent,
    semaforos: app.ids.semaforos.hijos.map(h => h.className + " " + h.innerHTML),
  };
}
const EJ = cargar("analizador-cabeceras.html").leer("EJEMPLO");
const AAR_FALLA = EJ.replace("dmarc=pass (p=quarantine dis=none) header.from=g2a.com",
                             "dmarc=fail (p=quarantine dis=none) header.from=g2a.com");
// Quita una cabecera con sus líneas de continuación (el EJEMPLO real viene plegado)
const sinCabecera = (txt, nombre) => txt.replace(new RegExp("^" + nombre + ":.*\\n(?:[ \\t].*\\n)*", "im"), "");

test("#12: ejemplo real → veredicto del ORIGINAL, nombrando al reenviador, en veredicto y semáforos", () => {
  const r = analizarCompleto(EJ);
  assert.equal(r.veredicto, "veredicto-global vg-ok");
  assert.match(r.textoVeredicto, /remitente original, conservado por ARC a través de <b>simplelogin\.co<\/b>/);
  assert.match(r.titulo, /remitente original.*simplelogin\.co/);
  assert.ok(r.semaforos.find(x => x.includes("DMARC")).includes("g2a.com"));
});
test("#12: el original falló DMARC → rojo, aunque tu proveedor diga dmarc=pass del reenviador", () => {
  const r = analizarCompleto(AAR_FALLA);
  assert.equal(r.veredicto, "veredicto-global vg-mal");
  assert.match(r.textoVeredicto, /El remitente original \(g2a\.com\) no se autenticó[\s\S]*simplelogin\.co/);
  assert.ok(r.semaforos.find(x => x.includes("DMARC")).startsWith("luz mal"));
});
test("#12: arc=pass sin AAR → veredicto de tu proveedor", () => {
  const r = analizarCompleto(sinCabecera(EJ, "Arc-Authentication-Results"));
  assert.match(r.titulo, /veredicto de tu proveedor/);
  assert.match(r.textoVeredicto, /Remitente autenticado/);
});
test("#12: dos AAR con el mismo i → no se usa ninguna", () => {
  const dup = AAR_FALLA.replace(/^(Arc-Authentication-Results:)/m, "Arc-Authentication-Results: i=1; x; dmarc=pass header.from=g2a.com\n$1");
  assert.match(analizarCompleto(dup).titulo, /veredicto de tu proveedor/);
});
test("#12: sellador que no es reenviador conocido → veredicto de tu proveedor", () => {
  assert.match(analizarCompleto(EJ.replace("arc.chain=:simplelogin.co", "arc.chain=:evil.example")).titulo, /veredicto de tu proveedor/);
});
test("#12: tu proveedor dice arc=fail → la AAR no se usa", () => {
  assert.match(analizarCompleto(AAR_FALLA.replace("arc=pass smtp.remote-ip", "arc=fail smtp.remote-ip")).titulo, /veredicto de tu proveedor/);
});
// From SIN RESTAURAR (sintetizado del mensaje real): From visible = alias inverso, sin X-Pm-Original-From.
// X-Simplelogin-Original-From: con alias de Proton Pass (el caso del mensaje real) llega.
// Según un foro (no confirmado), en SimpleLogin independiente es un ajuste que puede venir
// desactivado; sin ella, esta fixture cae en la degradación (proveedor, ámbar). Ese caso no
// se ha podido medir.
// Es lo que vería un proveedor que escribe arc.chain pero NO restaura el From como Proton.
// OJO: no es "SimpleLogin → Gmail": Gmail no escribe arc.chain, así que ahí #12 ni se intenta.
// Y con el mensaje REAL (Proton) el cruce pasa por el From visible, que ya existía antes:
// la rama de X-Simplelogin-Original-From solo la ejercita esta fixture sintetizada.
// Ningún proveedor real conocido la alcanza hoy.
const ALIAS_INV = "From: G2A.COM - no-reply at g2a.com <no-reply_at_g2a_com_abcdef@passinbox.com>";
const FROM_SIN_RESTAURAR = t => sinCabecera(t, "X-Pm-Original-From").replace(/^From: .*$/m, ALIAS_INV);

test("#12 From sin restaurar = alias inverso, una X-Simplelogin-Original-From → AAR aceptada; la etiqueta nombra g2a.com", () => {
  const r = analizarCompleto(FROM_SIN_RESTAURAR(EJ));
  assert.match(r.titulo, /remitente original/);
  assert.match(r.textoVeredicto, /Remitente original \(g2a\.com\) autenticado/);
  const f = analizarCompleto(FROM_SIN_RESTAURAR(AAR_FALLA));
  assert.equal(f.veredicto, "veredicto-global vg-mal");
  assert.match(f.textoVeredicto, /El remitente original \(g2a\.com\) no se autenticó/);
});
test("#12 From sin restaurar: dos X-Simplelogin-Original-From con el MISMO dominio → no es ambiguo, se acepta", () => {
  const t = FROM_SIN_RESTAURAR(EJ).replace(/^(X-Simplelogin-Original-From:)/m, "X-Simplelogin-Original-From: G2A <otra@g2a.com>\n$1");
  assert.match(analizarCompleto(t).titulo, /remitente original/);
});
test("#12 From sin restaurar: una X-Simplelogin-Original-From válida + una sin dominio (basura) → cuenta como distinta, no se acepta", () => {
  for (const basura of ["X-Simplelogin-Original-From: <basura>", "X-Simplelogin-Original-From: ???"]) {
    for (const delante of [true, false]) {   // la basura antes y después de la válida
      const t = FROM_SIN_RESTAURAR(EJ).replace(/^(X-Simplelogin-Original-From: .*)$/m, delante ? basura + "\n$1" : "$1\n" + basura);
      assert.match(analizarCompleto(t).titulo, /veredicto de tu proveedor/, basura + (delante ? " delante" : " detrás"));
    }
  }
  const soloBasura = FROM_SIN_RESTAURAR(EJ).replace(/^X-Simplelogin-Original-From: .*$/m, "X-Simplelogin-Original-From: <basura>");
  assert.match(analizarCompleto(soloBasura).titulo, /veredicto de tu proveedor/);
});
test("#12 From sin restaurar: una X-Simplelogin-Original-From forjada con OTRO dominio → ambiguo, no se acepta", () => {
  const t = FROM_SIN_RESTAURAR(EJ).replace(/^(X-Simplelogin-Original-From:)/m, "X-Simplelogin-Original-From: PayPal <service@paypal.com>\n$1");
  const r = analizarCompleto(t);
  assert.match(r.titulo, /veredicto de tu proveedor/);
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: t };
  app.analizar();
  assert.ok(app.ids.listaBanderas.hijos.some(h => h.innerHTML.includes("dominios distintos")));
});
test("#12: X-Simplelogin-Original-From no cuenta si el reenviador verificado no es SimpleLogin", () => {
  const t = FROM_SIN_RESTAURAR(EJ).replace("arc.chain=:simplelogin.co", "arc.chain=:duck.com");
  assert.match(analizarCompleto(t).titulo, /veredicto de tu proveedor/);
});
test("#12 cruce: From sin restaurar y SIN X-Simplelogin-Original-From → degradación limpia: proveedor, ámbar con lo declarado", () => {
  const r = analizarCompleto(sinCabecera(FROM_SIN_RESTAURAR(AAR_FALLA), "X-Simplelogin-Original-From"));
  assert.match(r.titulo, /veredicto de tu proveedor/);
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: sinCabecera(FROM_SIN_RESTAURAR(AAR_FALLA), "X-Simplelogin-Original-From") };
  app.analizar();
  const banderas = app.ids.listaBanderas.hijos.map(h => h.className + " " + h.innerHTML);
  assert.ok(banderas.some(b => b.startsWith("bandera b-ambar") && b.includes("No coinciden")));
  // Se sigue enseñando lo que declara la AAR, como declarado
  assert.ok(banderas.some(b => b.includes("sin garantía") && b.includes("dmarc=fail (g2a.com)")));
  assert.ok(!banderas.some(b => b.startsWith("bandera b-verde") && b.includes("ARC")));
});
test("#12 cruce: AAR sin DMARC → veredicto del proveedor", () => {
  const sinDmarc = EJ.replace(/dmarc=pass \(p=quarantine dis=none\) header\.from=g2a\.com; /, "");
  assert.notEqual(sinDmarc, EJ);
  assert.match(analizarCompleto(sinDmarc).titulo, /veredicto de tu proveedor/);
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: sinDmarc };
  app.analizar();
  assert.ok(app.ids.listaBanderas.hijos.some(h => h.innerHTML.includes("no dice sobre qué dominio")));
});
test("tarjeta del From: si X-Pm-Original-From coincide con el From visible, no se anuncia ninguna restauración", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: EJ.replace(/^X-Pm-Original-From: .*\n[ \t].*$/m, "X-Pm-Original-From: G2A.COM <no-reply@g2a.com>") };
  app.analizar();
  assert.equal(app.ids.fromRecibido.style.display, "none");
  assert.equal(app.ids.fromRecibido.innerHTML, "");
});
test("tarjeta del From: muestra cómo llegó (X-Pm-Original-From), sin tocar el veredicto", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: EJ };
  app.analizar();
  assert.match(app.ids.fromRecibido.innerHTML, /Llegó como <b>no-reply_at_g2a_com_abcdef@passinbox\.com<\/b>, según la cabecera <code>X-Pm-Original-From<\/code> \(declarada/);
  assert.doesNotMatch(app.ids.fromRecibido.innerHTML, /declarado por Proton/);
  assert.equal(app.ids.fromRecibido.style.display, "block");
  const sin = analizarCompleto(sinCabecera(EJ, "X-Pm-Original-From"));
  assert.equal(sin.veredicto, analizarCompleto(EJ).veredicto);
});

// ---- #11: dmarc=none es ámbar, no rojo ----
const CON_DMARC = r => BASE.map(l => l.startsWith("Authentication-Results") ? "Authentication-Results: mx.google.com; spf=pass smtp.mailfrom=paypal.com; dmarc=" + r + " header.from=paypal.com" : l)
  .map(l => l.startsWith("Return-Path") ? "Return-Path: <bounce@paypal.com>" : l).join("\n");
for (const [res, clase, banderaColor] of [["none", "vg-neutro", "b-ambar"], ["temperror", "vg-neutro", "b-ambar"],
                                         ["fail", "vg-mal", "b-rojo"], ["permerror", "vg-mal", "b-rojo"]]) {
  test("#11: dmarc=" + res + " → " + clase, () => {
    const app = cargar("analizador-cabeceras.html");
    app.ids.entrada = { value: CON_DMARC(res) };
    app.analizar();
    assert.equal(app.ids.veredictoGlobal.className, "veredicto-global " + clase);
    assert.ok(app.ids.listaBanderas.hijos.some(h => h.className === "bandera " + banderaColor && h.innerHTML.includes("DMARC")));
  });
}
test("#11: dmarc=none dice que el dominio no publica DMARC", () => {
  assert.match(analizarCompleto(CON_DMARC("none")).textoVeredicto, /no publica DMARC/);
});

// ---- Pendientes de la ronda anterior ----
test("X-Pm-Original-From se escapa al entrar en la tarjeta del From", () => {
  // extraerDireccion() ya descarta < y >, así que una etiqueta no puede colarse;
  // lo que prueba el escapado es que una entidad (&amp;) se muestra como texto.
  // Se afirma sobre la cadena EXACTA que el código asigna a innerHTML: el DOM falso
  // no la reinterpreta. (En un navegador también se distinguen: sin escapar, el
  // texto mostrado sería "a&b"; escapado, "a&amp;b".)
  // LÍMITE: esto NO cubre el renderizado. El DOM falso no interpreta HTML ni entidades;
  // ningún test de este repositorio prueba lo que pinta un navegador real.
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: EJ.replace(/^X-Pm-Original-From: .*$/m, "X-Pm-Original-From: <a&amp;b@evil.example>") };
  app.analizar();
  assert.match(app.ids.fromRecibido.innerHTML, /<b>a&amp;amp;b@evil\.example<\/b>/);
  app.ids.entrada = { value: EJ.replace(/^X-Pm-Original-From: .*$/m, 'X-Pm-Original-From: <x"><img src=x onerror=alert(1)>@evil.example>') };
  app.analizar();
  assert.doesNotMatch(app.ids.fromRecibido.innerHTML, /<img/);
});
test("AAR sin DMARC (aarFrom indefinido): no se usa y no rompe", () => {
  const sinDmarc = EJ.replace(/dmarc=pass \(p=quarantine dis=none\) header\.from=g2a\.com; /, "");
  const r = analizarCompleto(sinDmarc);
  assert.match(r.titulo, /veredicto de tu proveedor/);
  assert.equal(r.veredicto, "veredicto-global vg-ok");   // el del proveedor: dmarc=pass de passinbox.com
});

// ---- Fixture real con la cadena completa: el corte de la zona tiene algo que cortar ----
// Se añade el salto previo de SimpleLogin (G2A → SimpleLogin), que en el mensaje real
// Proton no muestra. SINTÉTICO: los dos saltos añadidos son inventados, y su IP es de
// 198.51.100.0/24 (TEST-NET-2, reservada para documentación). Solo la línea de Proton es real.
const EJ_TRES_SALTOS = EJ.replace(/^(Arc-Seal:)/m,
  "Received: from mta.pm.mtasv.net (mta.pm.mtasv.net [198.51.100.25]) by mail-107163.simplelogin.co (Postfix) with ESMTPS id ABC; Wed, 10 Jun 2026 14:25:11 +0000 (UTC)\n" +
  "Received: from g2a-app by mta.pm.mtasv.net; Wed, 10 Jun 2026 14:25:10 +0000 (UTC)\n$1");
test("mensaje real con 3 saltos: solo el de Proton es zona de confianza; el veredicto no cambia", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: EJ_TRES_SALTOS };
  app.analizar();
  const saltos = app.ids.tiempo.hijos.filter(h => h.className.startsWith("salto"));
  assert.equal(saltos.length, 3);
  assert.equal(saltos.filter(h => h.className.includes("confianza")).length, 1);
  assert.ok(saltos.find(h => h.className.includes("confianza")).innerHTML.includes("mailinosl104.protonmail.ch"));
  assert.equal(analizarCompleto(EJ_TRES_SALTOS).veredicto, analizarCompleto(EJ).veredicto);
});

// ---- #11: sin ningún dmarc= en la AR del proveedor ----
test("#11: sin dmarc= en la AR → ámbar «tu proveedor no evaluó DMARC» (distinto de none)", () => {
  const sinDmarc = BASE.map(l => l.startsWith("Authentication-Results") ? "Authentication-Results: mx.google.com; spf=pass smtp.mailfrom=paypal.com" : l)
    .map(l => l.startsWith("Return-Path") ? "Return-Path: <bounce@paypal.com>" : l).join("\n");
  const r = analizarCompleto(sinDmarc);
  assert.equal(r.veredicto, "veredicto-global vg-neutro");
  assert.match(r.textoVeredicto, /Tu proveedor no evaluó DMARC/);
  assert.doesNotMatch(analizarCompleto(CON_DMARC("none")).textoVeredicto, /no evaluó/);
});
