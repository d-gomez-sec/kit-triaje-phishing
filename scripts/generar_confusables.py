# Genera la tabla CONFUSABLES_UNICODE del detector a partir de datos/confusables.txt
# (Unicode UTS #39, copia sin modificar). Uso: python3 scripts/generar_confusables.py
#
# Qué entra: las entradas de tipo MA (las que Unicode recomienda para detectar
# suplantaciones) que pueden quedar en un nombre de dominio y se parecen a UNA
# letra o dígito ASCII:
#   - origen: un solo carácter no ASCII, letra o número, que no cambia al
#     aplicarle NFKC + casefold (lo que hace el navegador con un dominio IDN);
#   - destino: una sola letra o dígito ASCII.
# Lo demás (secuencias como "rn", mayúsculas, símbolos) no puede aparecer en un
# dominio tal cual, o ya lo cubren otras reglas del detector.
import io, os, re, sys, unicodedata

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATOS = os.path.join(RAIZ, "datos", "confusables.txt")
DETECTOR = os.path.join(RAIZ, "herramientas", "detector-homografos-v4.html")
INICIO = "/* <CONFUSABLES-UNICODE> */"
FIN = "/* </CONFUSABLES-UNICODE> */"


# OJO: el filtro usa la base de datos Unicode que trae Python (unicodedata), y
# esa base cambia con cada versión de Python. Un carácter que una versión no
# conoce (categoría Cn) se descarta; la siguiente puede conocerlo y añadirlo.
# Por eso la cabecera del bloque generado anota la versión, la CI fija el Python
# con el que se generó, y los tests se saltan (avisando) con otra versión.
def estable_en_dominio(ch):
    # Lo que hace el navegador con un dominio IDN (UTS #46) es, en esencia,
    # NFKC + plegado de mayúsculas (casefold, NO lower): un carácter solo puede
    # llegar al detector si queda igual tras eso. Con lower() se colaban 13
    # entradas que el navegador convierte en otra cosa (la "o estrecha" cirílica,
    # las minúsculas cheroqui, que se pliegan a MAYÚSCULAS) y se perdían las que
    # sí llegan. tests/detector.test.js lo comprueba contra new URL() de verdad.
    return unicodedata.normalize("NFKC", unicodedata.normalize("NFKC", ch).casefold()) == ch


def entradas(ruta=DATOS):
    tabla, version = {}, "?"
    with io.open(ruta, encoding="utf-8-sig") as f:
        for linea in f:
            v = re.match(r"#\s*Version:\s*(\S+)", linea)
            if v:
                version = v.group(1)
            m = re.match(r"^([0-9A-F]+)\s*;\s*([0-9A-F ]+?)\s*;\s*MA\b", linea)
            if not m:
                continue
            origen = chr(int(m.group(1), 16))
            destino = "".join(chr(int(x, 16)) for x in m.group(2).split())
            if ord(origen) < 128 or not re.fullmatch(r"[A-Za-z0-9]", destino):
                continue
            if estable_en_dominio(origen) is False:
                continue
            if unicodedata.category(origen)[0] not in "LN":
                continue
            tabla[origen] = destino.lower()
    return tabla, version


def escapar(ch):
    cp = ord(ch)
    return "\\u%04X" % cp if cp <= 0xFFFF else "\\u{%X}" % cp


def generar_bloque(ruta=DATOS):
    tabla, version = entradas(ruta)
    filas = []
    claves = sorted(tabla, key=ord)
    for i in range(0, len(claves), 8):
        filas.append("  " + ",".join('"%s":"%s"' % (escapar(c), tabla[c]) for c in claves[i:i + 8]))
    return (INICIO + "\n"
            "/* GENERADO por scripts/generar_confusables.py desde datos/confusables.txt\n"
            "   (Unicode %s, %d entradas; categorías y normalización de Python unicodedata %s).\n"
            "   No editar a mano: regenerar. */\n"
            "const CONFUSABLES_UNICODE = {\n%s\n};\n" % (version, len(tabla), unicodedata.unidata_version, ",\n".join(filas))
            + FIN)


def main():
    with io.open(DETECTOR, encoding="utf-8") as f:
        html = f.read()
    i, j = html.find(INICIO), html.find(FIN)
    if i < 0 or j < 0:
        sys.exit("No encuentro los marcadores %s / %s en el detector" % (INICIO, FIN))
    nuevo = html[:i] + generar_bloque() + html[j + len(FIN):]
    with io.open(DETECTOR, "w", encoding="utf-8") as f:
        f.write(nuevo)
    print("CONFUSABLES_UNICODE regenerada: %d entradas" % len(entradas()[0]))


if __name__ == "__main__":
    main()
