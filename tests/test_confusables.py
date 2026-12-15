# EJECUTADO: la tabla CONFUSABLES_UNICODE del detector sale de datos/confusables.txt.
import importlib.util, io, os, re, unittest

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
_spec = importlib.util.spec_from_file_location("gen", os.path.join(RAIZ, "scripts", "generar_confusables.py"))
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)

with io.open(os.path.join(RAIZ, "herramientas", "detector-homografos-v4.html"), encoding="utf-8") as f:
    HTML = f.read()


import unicodedata

_m = re.search(r"Python unicodedata ([0-9.]+)", HTML)
VERSION_GENERADA = _m.group(1) if _m else None


class TablaUnicode(unittest.TestCase):
    def saltar_si_es_la_version(self, iguales):
        # Regenerar depende de la base Unicode de Python: con otra versión el
        # resultado puede cambiar (Python 3.14 trae Unicode 16 y añade U+16D63).
        # Si coincide, perfecto. Si no coincide y la versión es otra, no es un fallo
        # de la tabla: se salta y se dice por qué. Con la MISMA versión, falla.
        # En la CI (GitHub pone CI=true) no se salta nunca: si alguien sube la versión
        # de Python sin regenerar la tabla, el job falla en vez de quedar verde.
        if not iguales and os.environ.get("CI"):
            self.fail("unicodedata %s ≠ %s (versión de generación): regenerar la tabla o fijar el Python de la CI"
                      % (unicodedata.unidata_version, VERSION_GENERADA))
        if not iguales and unicodedata.unidata_version != VERSION_GENERADA:
            self.skipTest("tabla generada con unicodedata %s; este Python trae %s y da otro resultado. "
                          "La CI la comprueba con la versión buena." % (VERSION_GENERADA, unicodedata.unidata_version))

    def test_el_bloque_del_detector_es_el_que_genera_el_script(self):
        # Drift: si alguien edita la tabla a mano o actualiza confusables.txt sin regenerar, falla.
        i, j = HTML.index(gen.INICIO), HTML.index(gen.FIN) + len(gen.FIN)
        generado = gen.generar_bloque()
        # La línea de la cabecera con la versión de Python no cuenta para comparar.
        sin_version = lambda t: re.sub(r"Python unicodedata [0-9.]+", "", t)
        self.saltar_si_es_la_version(sin_version(HTML[i:j]) == sin_version(generado))
        self.assertEqual(sin_version(HTML[i:j]), sin_version(generado))

    def test_cobertura_toda_entrada_MA_relevante_esta(self):
        # Lo que el test de forma no podía ver: que FALTE una entrada (como la palochka).
        tabla, _ = gen.entradas()
        bloque = HTML[HTML.index(gen.INICIO):HTML.index(gen.FIN)]
        claves = set(chr(int(h, 16)) for h in re.findall(r'"\\u\{?([0-9A-F]+)\}?"', bloque))
        self.saltar_si_es_la_version(claves == set(tabla))
        self.assertEqual(claves, set(tabla))

    def test_casos_conocidos(self):
        tabla, version = gen.entradas()
        self.assertEqual(tabla["\u04CF"], "l")   # palochka: аррӏе.com
        self.assertEqual(tabla["\u0448"], "w")   # ш
        self.assertEqual(tabla["\u0269"], "i")   # ɩ, iota latina
        self.assertNotIn("\u00F1", tabla)        # ñ no es una imitación: españa.es es legítimo
        self.assertEqual(tabla["\u13B3"], "w")   # Ꮃ cheroqui MAYÚSCULA: es la que llega (casefold)
        self.assertNotIn("\uAB83", tabla)        # ꮃ minúscula: el navegador la pliega a Ꮃ, nunca llega
        self.assertRegex(version, r"^\d+\.\d+\.\d+$")

    def test_letras_nacionales_no_son_confundibles(self):
        # Lo que permite, en el bloque siguiente, puntuar "usa un confundible" sin
        # mirar alfabetos: las letras de dominios nacionales reales no están.
        tabla, _ = gen.entradas()
        i = HTML.index("const CONFUSABLES = {")
        manual = dict(re.findall(r'"(.)":"([A-Za-z0-9]+)"', HTML[i:HTML.index("};", i)]))
        for c in "ñçøåæđßðœüöäéèàáíóúâêôãõ":
            self.assertNotIn(c, tabla, c)
            self.assertNotIn(c, manual, c)
        # Excepciones conocidas, a la vista: sí se parecen a una letra ASCII.
        self.assertEqual(tabla.get("\u00FE"), "p")    # þ (islandés) → p: viene de Unicode
        self.assertEqual(manual.get("\u0142"), "l")   # ł (polaco) → l: añadido propio

    def test_la_tabla_manual_no_repite_claves_de_unicode(self):
        tabla, _ = gen.entradas()
        i = HTML.index("const CONFUSABLES = {")
        manual = dict(re.findall(r'"(.)":"([A-Za-z0-9]+)"', HTML[i:HTML.index("};", i)]))
        self.assertEqual(set(manual) & set(tabla), set())


if __name__ == "__main__":
    unittest.main()
