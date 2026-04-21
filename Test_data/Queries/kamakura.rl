SELECT DISTINCT
  ?hypothesis ?hypothesisLabel
  ?pathType
  ?bridge ?bridgeLabel
  ?target ?targetLabel
WHERE {
  BIND(wd:Q386661 AS ?target)

  VALUES ?hypothesis {
    wd:Q11550565
    wd:Q989803
    wd:Q39231
    wd:Q1061221
    wd:Q11569909
  }

  {
    ?hypothesis (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?target .
    BIND("1-Hop" AS ?pathType)
    BIND("-" AS ?bridge)
    BIND("-" AS ?bridgeLabel)
  }
  UNION
  {
    ?hypothesis (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?bridge .
    ?bridge (wdt:P131|^wdt:P131|wdt:P150|^wdt:P150|wdt:P206|^wdt:P206|wdt:P706|^wdt:P706) ?target .

    FILTER(?bridge != ?target && ?bridge != ?hypothesis)
    BIND("2-Hop" AS ?pathType)
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
ORDER BY ?pathType ?hypothesisLabel