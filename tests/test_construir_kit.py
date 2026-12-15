# EJECUTADO: funciones reales de construir_kit.py (importarlo no escribe index.html).
# Ejecutar: python3 -m unittest discover -s tests -p "test_*.py"
import importlib.util, os, unittest

_ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "construir_kit.py")
_spec = importlib.util.spec_from_file_location("construir_kit", _ruta)
kit = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(kit)


class AmbitoSelector(unittest.TestCase):
    """#16: las comas dentro de :is(), :not(), :where() o [atributo] no separan selectores."""

    def partes(self, sel):
        return [p.strip() for p in kit.ambito_selector(sel, "#app0").strip().split("\n")[-1].split(", #app0")]

    def test_coma_dentro_de_is(self):
        self.assertEqual(kit.ambito_selector(":is(.a, .b) p", "#app0").strip(), "#app0 :is(.a, .b) p")

    def test_coma_dentro_de_not(self):
        self.assertEqual(kit.ambito_selector("li:not(.x, .y)", "#app0").strip(), "#app0 li:not(.x, .y)")

    def test_coma_dentro_de_atributo_con_comillas(self):
        self.assertEqual(kit.ambito_selector('a[title="uno, dos"], b', "#app0").strip(),
                         '#app0 a[title="uno, dos"], #app0 b')

    def test_lista_normal_sigue_igual(self):
        self.assertEqual(kit.ambito_selector(".a, .b > c", "#app0").strip(), "#app0 .a, #app0 .b > c")

    def test_coma_dentro_de_corchetes_con_comillas_escapadas(self):
        # OJO: este test NO prueba el escape de comillas. La coma va dentro de [...]
        # y el contador de corchetes ya la protege. Lo prueba el test siguiente.
        self.assertEqual(kit.ambito_selector('a[title="uno \\"dos\\", tres"], b', "#app0").strip(),
                         '#app0 a[title="uno \\"dos\\", tres"], #app0 b')

    def test_escape_de_comillas_de_verdad(self):
        # Un ] dentro de comillas, tras una comilla escapada. Sin el escape, la \"
        # cerraría la cadena, el ] cerraría el corchete y el resto quedaría abierto.
        self.assertEqual(kit.partir_selectores('a[title="x\\"]"], b'), ['a[title="x\\"]"]', ' b'])

    def test_barra_escapada_y_coma(self):
        # a\\, b: la barra se escapa a sí misma, así que la coma SÍ separa.
        self.assertEqual(kit.partir_selectores("a\\\\, b"), ["a\\\\", " b"])

    def test_comillas_simples(self):
        self.assertEqual(kit.ambito_selector("a[title='uno, dos'], b", "#app0").strip(),
                         "#app0 a[title='uno, dos'], #app0 b")

    def test_coma_escapada_fuera_de_comillas(self):
        self.assertEqual(kit.ambito_selector(".foo\\,bar, b", "#app0").strip(), "#app0 .foo\\,bar, #app0 b")

    def test_comentario_con_coma(self):
        # El comentario se aparta antes de partir y se repone delante.
        self.assertEqual(kit.ambito_selector("/* , */ a, b", "#app0"), "/* , */\n#app0 a, #app0 b")

    def test_espacios_alrededor_de_la_coma(self):
        self.assertEqual(kit.ambito_selector("a , b", "#app0").strip(), "#app0 a, #app0 b")

    def test_desbalanceado_lanza_error(self):
        for malo in [":is(.a, .b", "a]b, c", "a[title=\"x], b", ".a\\"]:
            with self.assertRaises(ValueError, msg=malo):
                kit.ambito_selector(malo, "#app0")

    def test_root_body_html_y_asterisco(self):
        self.assertEqual(kit.ambito_selector(":root, body, html", "#app0").strip(), "#app0, #app0, #app0")
        self.assertEqual(kit.ambito_selector("*", "#app0").strip(), "#app0, #app0 *")


class PreludiosDeArroba(unittest.TestCase):
    """Los preludios de @media/@supports NO pasan por ambito_selector(): se copian
    tal cual (sus comas van entre paréntesis) y solo se acotan las reglas de dentro."""

    def test_media_con_coma(self):
        self.assertEqual(kit.ambito_css("@media (min-width: 600px), (max-width: 900px){ .a{color:red} }", "#app0"),
                         "@media (min-width: 600px), (max-width: 900px){\n#app0 .a{color:red} }")

    def test_supports_anidado(self):
        self.assertEqual(kit.ambito_css("@supports (display:grid) and (not (display:inline-grid)){ .b, .c{x:y} }", "#app0"),
                         "@supports (display:grid) and (not (display:inline-grid)){\n#app0 .b, #app0 .c{x:y} }")


class ArtefactoCompleto(unittest.TestCase):
    """El index.html versionado es, byte a byte, lo que genera construir_kit.py.
    Se genera en memoria: el test no escribe en el árbol."""

    def test_index_identico_al_generado(self):
        with open(os.path.join(os.path.dirname(_ruta), "index.html"), encoding="utf-8") as f:
            self.assertEqual(kit.generar_documento(), f.read())


if __name__ == "__main__":
    unittest.main()
