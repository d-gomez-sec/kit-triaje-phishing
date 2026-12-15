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

    def test_root_body_html_y_asterisco(self):
        self.assertEqual(kit.ambito_selector(":root, body, html", "#app0").strip(), "#app0, #app0, #app0")
        self.assertEqual(kit.ambito_selector("*", "#app0").strip(), "#app0, #app0 *")


if __name__ == "__main__":
    unittest.main()
