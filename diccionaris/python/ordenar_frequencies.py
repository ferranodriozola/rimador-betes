"""
EINA LOCAL. Les paraules del CTILC, de la més freqüent a la menys.

    python3 diccionaris/python/ordenar_frequencies.py

Llegeix ctilc/frequencies.txt (el fa consultar_ctilc.py) i escriu
ctilc/frequencies_ordenades.txt, una línia per paraula, tal com ve de l'altre:

    forma$lema$codi$ocurrències

Al Terminal diu quantes paraules són a 0 i reparteix la resta en tres grups
iguals: molt freqüents, normal de freqüents i poc freqüents.

SI LA CONSULTA AL CTILC NO S'HA ACABAT, només hi ha les paraules consultades, i
els grups canviaran quan hi siguin totes. Llavors cal tornar a executar això.

El resultat també és a ctilc/, que és fora del git: per publicar-ne les dades cal
el permís de l'IEC.
"""

import os
import sys

import camins
from camins import mil

CARPETA = os.path.join(camins.BASE, "ctilc")
FREQUENCIES = os.path.join(CARPETA, "frequencies.txt")
ORDENADES = os.path.join(CARPETA, "frequencies_ordenades.txt")

GRUPS = ("Molt freqüents", "Freqüents", "Normal de freqüents", "Poc freqüents", "Molt poc freqüents")


def ocurrencies_de(linia):
    return int(linia.split("$")[3])


def llegir_paraules():
    """{forma: línia}. Una forma amb més d'una entrada («català» és nom i adjectiu)
    hi surt un sol cop, amb la línia de la més freqüent. No se sumen, que dues entrades
    poden comptar les mateixes ocurrències (vegeu repartir a consultar_ctilc.py)."""
    paraules = {}
    for linia in camins.llegir_columna(FREQUENCIES):
        forma = linia.split("$")[0]
        paraules[forma] = max(paraules.get(forma, linia), linia, key=ocurrencies_de)
    return paraules


def main():
    if not os.path.exists(FREQUENCIES):
        sys.exit(f"No hi ha {camins.relatiu(FREQUENCIES)}. El fa consultar_ctilc.py.")
    ordenades = sorted(llegir_paraules().values(),
                       key=lambda linia: (-ocurrencies_de(linia), linia))
    camins.escriure_columna(ORDENADES, ordenades)

    # Les de 0 són totes al final: les que surten al corpus són les primeres.
    surten = sum(ocurrencies_de(linia) > 0 for linia in ordenades)
    print(f"Paraules: {mil(len(ordenades))}")
    print(f"Freqüència 0: {mil(len(ordenades) - surten)}")
    print(f"La resta: {mil(surten)}")
    for numero, nom in enumerate(GRUPS):
        inici, final = surten * numero // 5, surten * (numero + 1) // 5
        print(f"  {nom}: {mil(final - inici)} "
              f"(de {mil(ocurrencies_de(ordenades[inici]))} "
              f"a {mil(ocurrencies_de(ordenades[final - 1]))} "
              f"ocurrències, línies {mil(inici + 1)} a {mil(final)})")
    print(f"El resultat és a {camins.relatiu(ORDENADES)}.")


if __name__ == "__main__":
    main()
