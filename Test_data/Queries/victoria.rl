SELECT DISTINCT
  ?hypothesis ?hypothesisLabel
  ?pathType
  ?bridge ?bridgeLabel
  ?target ?targetLabel
WHERE {
  # The Target Anchor: City of Victoria, BC
  BIND(wd:Q2132 AS ?target)

  # Using your verified QIDs
  VALUES ?hypothesis {
    wd:Q1420045 # Fisgard Lighthouse
    wd:Q170479  # Vancouver Island
    wd:Q522586  # Mount Olympus (Peak)
    wd:Q867627  # Strait of Juan de Fuca
  }

  {
    # 1-Hop: Direct connection
    ?hypothesis (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?target .
    BIND("1-Hop" AS ?pathType)
    BIND("-" AS ?bridge)
    BIND("-" AS ?bridgeLabel)
  }
  UNION
  {
    # 2-Hop: Bridge node
    ?hypothesis (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?bridge .
    ?bridge (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?target .

    FILTER(?bridge != ?target && ?bridge != ?hypothesis)
    BIND("2-Hop" AS ?pathType)
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY ?pathType ?hypothesisLabel