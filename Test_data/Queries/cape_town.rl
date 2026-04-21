SELECT DISTINCT
  ?hypothesis ?hypothesisLabel
  ?pathType
  ?bridge ?bridgeLabel
  ?target ?targetLabel
WHERE {
  BIND(wd:Q5465 AS ?target)

  VALUES ?hypothesis {
    wd:Q3643705  # Robben Island Lighthouse
    wd:Q3642248  # Green Point Lighthouse
    wd:Q6860227  # Milnerton Lighthouse
    wd:Q227807   # S.A. Astronomical Observatory
    wd:Q192493   # Robben Island
    wd:Q213360   # Table Mountain
    wd:Q1718867  # Lion's Head
    wd:Q531909   # Table Bay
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