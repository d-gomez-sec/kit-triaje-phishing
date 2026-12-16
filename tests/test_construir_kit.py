# EJECUTADO: funciones reales de construir_kit.py (importarlo no escribe index.html).
# Ejecutar: python3 -m unittest discover -s tests -p "test_*.py"
import importlib.util, os, unittest

_ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "construir_kit.py")
_spec = importlib.util.spec_from_file_location("construir_kit", _ruta)
kit = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(kit)


class AmbitoSelector(unittest.TestCase):
    """#16: las comas dentro de :is(), :not(), :where() o [atributo] no separan selectores."""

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


import re
from html.parser import HTMLParser

# Lo que el lanzador puede tocar fuera de #menu: su propia barra y los paneles.
GLOBALES_LANZADOR = {":root", "html", "body", "#barra", "#barra.visible", "#volver", "#volver:hover",
                     "#volver:focus-visible", "#tituloVista", ".pane", ".pane.activo"}


class LanzadorAcotado(unittest.TestCase):
    """A1/#7: el CSS y el JS del menú no pueden alcanzar nada de las herramientas.
    El test de bytes (ArtefactoCompleto) no lo ve: hace falta mirar los selectores."""

    def test_css_del_lanzador_solo_bajo_menu(self):
        fuera = []
        css = re.sub(r"/\*.*?\*/", "", kit.CSS_LANZADOR, flags=re.S)   # fuera comentarios
        for prelu in re.findall(r"([^{}]+)\{", css):
            prelu = prelu.strip()
            if prelu.startswith("@"):
                continue
            for sel in kit.partir_selectores(prelu):
                sel = sel.strip()
                if not (sel.startswith("#menu ") or sel == "#menu" or sel in GLOBALES_LANZADOR):
                    fuera.append(sel)
        self.assertEqual(fuera, [])

    def test_js_del_lanzador_solo_bajo_menu(self):
        # Solo las consultas sobre el documento entero; b.querySelector(".nom") ya va
        # dentro de una tarjeta del menú.
        selectores = re.findall(r"document\.querySelectorAll?\(\"([^\"]+)\"\)", kit.JS_LANZADOR)
        self.assertTrue(selectores)
        for sel in selectores:
            self.assertTrue(sel.startswith("#menu ") or sel in GLOBALES_LANZADOR, sel)

    def test_tarjetas_del_menu_dentro_de_menu_y_con_destino(self):
        class P(HTMLParser):
            def __init__(self):
                super().__init__(); self.pila = []; self.fuera = []; self.sin_destino = []
            def handle_starttag(self, tag, attrs):
                a = dict(attrs)
                dentro = any(x == "menu" for x in self.pila)
                if "menu-tarjeta" in (a.get("class") or "").split():
                    if not dentro: self.fuera.append(a)
                    if not a.get("data-ir"): self.sin_destino.append(a)
                if tag not in ("br", "img", "input", "meta", "link", "hr"):
                    self.pila.append(a.get("id"))
            def handle_endtag(self, tag):
                if self.pila: self.pila.pop()
        p = P(); p.feed(kit.generar_documento())
        self.assertEqual(p.fuera, []); self.assertEqual(p.sin_destino, [])


class MapaIds(HTMLParser):
    """Anota cada id y cada referencia a un id (for, aria-*, href="#x") con el panel
    (section.pane) que la contiene. Cada <section> apila: la de clase «pane» su id,
    cualquier otra (las .panel internas) hereda el panel de su madre. Así un
    </section> interno no saca del panel (R3-1)."""
    def __init__(self):
        super().__init__(); self.pila = []; self.ids = []; self.refs = []
    def panel(self):
        return self.pila[-1] if self.pila else None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "section":
            es_pane = "pane" in (a.get("class") or "").split()
            self.pila.append(a.get("id") if es_pane else self.panel())
        sec = self.panel()
        if "id" in a:
            self.ids.append((a["id"], sec))
        for k in kit.ATRIBUTOS_REF:
            for v in (a.get(k) or "").split():
                self.refs.append((k, v, sec))
        h = a.get("href") or ""
        if h.startswith("#") and len(h) > 1:          # R3-2
            self.refs.append(("href", h[1:], sec))
    def handle_endtag(self, tag):
        if tag == "section" and self.pila:
            self.pila.pop()

def mapa_ids(html):
    p = MapaIds(); p.feed(html); return p

def referencias_cruzadas(p):
    donde = dict(p.ids)
    return [(k, v, sec, donde.get(v)) for k, v, sec in p.refs if donde.get(v, "falta") != sec]

class IdsUnicos(unittest.TestCase):
    """A2: en el documento fundido no hay IDs repetidos, y cada referencia a un ID
    (label for, aria-*, selector CSS #x) apunta a uno de SU herramienta."""
    @classmethod
    def setUpClass(cls):
        cls.doc = kit.generar_documento()
        cls.p = mapa_ids(cls.doc)

    def test_sin_ids_repetidos(self):
        vistos = [i for i, _ in self.p.ids]
        self.assertEqual(sorted({i for i in vistos if vistos.count(i) > 1}), [])

    def test_todo_id_de_herramienta_esta_en_su_panel(self):
        # Fuera de un panel solo pueden estar los del lanzador (R3-1).
        fuera = sorted(i for i, sec in self.p.ids if sec is None)
        self.assertEqual(fuera, ["barra", "menu", "menu-rejilla", "pie", "tituloVista", "volver"])

    def test_se_comprueban_las_referencias_de_todos_los_paneles(self):
        # La referencia del detector que va en su segundo bloque también se atribuye a app2.
        self.assertIn(("for", "app2-marcaNueva", "app2"), self.p.refs)

    def test_fixture_seccion_anidada_y_referencia_cruzada(self):
        html = ('<section class="pane" id="app0"><section class="panel"></section>'
                '<label for="app1-x"></label><a href="#app1-x"></a></section>'
                '<section class="pane" id="app1"><input id="app1-x"></section>')
        cruzadas = referencias_cruzadas(mapa_ids(html))
        self.assertEqual([(k, v, s) for k, v, s, _ in cruzadas], [("for", "app1-x", "app0"), ("href", "app1-x", "app0")])

    def test_las_referencias_apuntan_a_su_herramienta(self):
        donde = dict(self.p.ids)
        for k, v, sec in self.p.refs:
            self.assertIn(v, donde, "%s=%s no existe" % (k, v))
            self.assertEqual(donde[v], sec, "%s=%s de %s apunta a %s" % (k, v, sec, donde[v]))

    def test_selectores_css_de_id_existen(self):
        donde = dict(self.p.ids)
        css = "\n".join(re.findall(r"<style>(.*?)</style>", self.doc, re.S))
        css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
        for sel in re.findall(r"([^{}]+)\{", css):
            if sel.strip().startswith("@"):
                continue
            for i in re.findall(r"#([A-Za-z_][\w-]*)", sel):
                self.assertIn(i, donde, "selector %r usa #%s, que no existe" % (sel.strip(), i))

    def test_el_document_acotado_traduce_los_ids(self):
        # El código original sigue pidiendo getElementById("x"); la cabecera debe traducirlo.
        self.assertIn('window.document.getElementById(__pref + id)', self.doc)
        self.assertEqual(self.doc.count('var __pref = "app'), len(kit.APPS))

class ArtefactoCompleto(unittest.TestCase):
    """El index.html versionado es, byte a byte, lo que genera construir_kit.py.
    Se genera en memoria: el test no escribe en el árbol."""

    def test_index_identico_al_generado(self):
        with open(os.path.join(os.path.dirname(_ruta), "index.html"), encoding="utf-8") as f:
            self.assertEqual(kit.generar_documento(), f.read())


if __name__ == "__main__":
    unittest.main()


class RenombradoDeReferencias(unittest.TestCase):
    """R2-3, R2-4: listas de IDs en aria-* y anclas a IDs que no son de la herramienta."""
    def test_aria_con_varios_ids(self):
        html = '<p id="a"></p><p id="b"></p><div aria-labelledby="a b" aria-describedby="b otro"></div>'
        r = kit.renombrar_ids_html(html, kit.ids_de(html), "app0-")
        self.assertIn('aria-labelledby="app0-a app0-b"', r)
        self.assertIn('aria-describedby="app0-b otro"', r)

    def test_ancla_a_id_inexistente_no_se_toca(self):
        html = '<p id="x"></p><a href="#x">a</a><a href="#top">b</a>'
        r = kit.renombrar_ids_html(html, kit.ids_de(html), "app0-")
        self.assertIn('href="#app0-x"', r)
        self.assertIn('href="#top"', r)
