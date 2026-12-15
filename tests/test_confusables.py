# EJECUTADO: la tabla CONFUSABLES_UNICODE del detector sale de datos/confusables.txt.
import importlib.util, io, os, re, unittest

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
_spec = importlib.util.spec_from_file_location("gen", os.path.join(RAIZ, "scripts", "generar_confusables.py"))
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)

with io.open(os.path.join(RAIZ, "herramientas", "detector-homografos-v4.html"), encoding="utf-8") as f:
    HTML = f.read()


class TablaUnicode(unittest.TestCase):
    def test_el_bloque_del_detector_es_el_que_genera_el_script(self):
        # Drift: si alguien edita la tabla a mano o actualiza confusables.txt sin regenerar, falla.
        i, j = HTML.index(gen.INICIO), HTML.index(gen.FIN) + len(gen.FIN)
        self.assertEqual(HTML[i:j], gen.generar_bloque())

    def test_cobertura_toda_entrada_MA_relevante_esta(self):
        # Lo que el test de forma no podía ver: que FALTE una entrada (como la palochka).
        tabla, _ = gen.entradas()
        bloque = HTML[HTML.index(gen.INICIO):HTML.index(gen.FIN)]
        claves = set(chr(int(h, 16)) for h in re.findall(r'"\\u\{?([0-9A-F]+)\}?"', bloque))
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
