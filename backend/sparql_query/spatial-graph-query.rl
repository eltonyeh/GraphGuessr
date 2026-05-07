SELECT ?neighbor ?neighborLabel WHERE {
  SERVICE wikibase:box {
    ?neighbor wdt:P625 ?location .
    # Bounding Box approx 15km around Manhattan centroid (40.78, -73.97)
    bd:serviceParam wikibase:cornerSouthWest "Point(-74.05 40.69)"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(-73.89 40.87)"^^geo:wktLiteral .
  }

  # FLATTENED CACHE: Focusing only on non-ubiquitous landmark classes
  VALUES ?exact_class {
    wd:Q9430      # Ocean / Harbor / Bay
    wd:Q483110    # Stadium (e.g., Madison Square Garden)
    wd:Q641226    # Arena
    wd:Q153562    # Opera House (e.g., Metropolitan Opera)
    wd:Q10547643  # Concert Hall (e.g., Carnegie Hall)
    wd:Q43501     # Zoo (e.g., Central Park Zoo)
    wd:Q143912    # Triumphal Arch (e.g., Washington Square Arch)
    wd:Q2977      # Cathedral (e.g., St. Patrick's)
  }

  ?neighbor wdt:P31 ?exact_class .

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 50