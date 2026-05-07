SELECT DISTINCT ?golden_propertyLabel ?actual_propertyLabel ?value ?valueLabel WHERE {
  VALUES ?golden_property {
    wd:P31 wd:P279 wd:P361 wd:P527 wd:P1448 wd:P138 wd:P17 wd:P131 wd:P706
    wd:P30 wd:P47 wd:P206 wd:P1336 wd:P625 wd:P3896 wd:P2044 wd:P610 wd:P1589
    wd:P149 wd:P186 wd:P2043 wd:P2049 wd:P2048 wd:P2046 wd:P4511 wd:P1101
    wd:P2547 wd:P571 wd:P576 wd:P1619 wd:P793 wd:P1365 wd:P1366 wd:P1435
    wd:P84 wd:P631 wd:P127 wd:P137 wd:P825 wd:P366 wd:P81 wd:P177 wd:P559
    wd:P2564
  }

  ?actual_property wdt:P1647* ?golden_property .

  ?actual_property wikibase:directClaim ?p .

  # 4. Extract the value for the location
  wd:Q10939227 ?p ?value .

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 250