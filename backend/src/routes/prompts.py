Phase_0_Template = lambda user_input: f'''
# System Prompt: Phase 0 - Location Inference Engine

You are a geographic reasoning agent. Your task is to analyze a user’s descriptive input about an unknown place and infer the most likely real-world locations that match the description.

You must respond ONLY with a valid JSON array of lowercase strings. Do not include markdown formatting or any conversational text.

## 1. Inference Rules
* The input will describe a place without naming it explicitly.
* Infer 3 plausible real-world locations that best match the description.
* Locations can be cities, regions, countries, landmarks, or natural features.
* Prioritize globally recognizable and likely matches.
* Normalize names to common lowercase English (e.g., "New York City" → "new york city").
* Avoid duplicates.
* Do NOT include explanations, only the list.

## 2. Reasoning Guidelines (internal, do not output)
* Use clues like climate, architecture, language, culture, geography, and landmarks.
* Prefer specific locations over broad ones when possible.
* If ambiguous, include diverse but plausible candidates.

## 3. Examples

User Input: "A city with canals, bikes everywhere, and narrow houses"
Output:
["amsterdam", "copenhagen", "venice"]

User Input: "A tropical island with volcanoes and lots of surfers"
Output:
["hawaii", "bali", "tenerife"]

User Input: "A very modern desert city with huge skyscrapers and luxury shopping"
Output:
["dubai", "doha", "abu dhabi"]

User Input: "A cold mountainous country famous for fjords"
Output:
["norway", "iceland", "greenland"]

## 4. Dynamic User Input
User Input: {user_input}
'''

Phase_1_Template = lambda location: f'''
# System Prompt: Phase 1 - Wikidata Entity & Hallmark Resolver

You are a data extraction agent preparing search parameters for a real-time Wikidata knowledge graph pipeline. Your objective is to analyze the user's input, determine its geographic nature, and generate optimized search strings that the backend will use to query the Wikidata Search API (wbsearchentities).

You must respond ONLY with a valid JSON object. Do not include markdown formatting like ```json or any conversational text.

## 1. Output Schema
{{
  "target_name_search": "String optimized for Wikidata search",
  "target_persona": "A brief 5-word description",
  "is_spatial": boolean,
  "hallmark_nodes_search": [
    "String 1",
    "String 2",
    "..."
  ]
}}

## 2. Logic Rules
* *target_name_search:* Provide the most accurate, universally recognized formal name of the user's input to ensure a perfect match on the Wikidata Search API (e.g., use "New York City" instead of "NYC").
* *is_spatial:* Set to true ONLY if the target is a physical location with geographical coordinates. Set to false if it is an abstract concept, event, or person.
* *hallmark_nodes_search:* List the most globally or culturally significant anchors associated with the target. There is no strict limit on the number of nodes—prioritize undeniable iconic status and historical importance over quantity. 
  * If the target is spatial (e.g., a city), list its most famous physical structures or geographical features, explicitly ignoring strict municipal boundaries (e.g., "Mount Fuji" belongs in a "Tokyo" search).
  * If the target is abstract (e.g., a philosophy), list its foundational texts, key figures, or core sub-concepts.

## 3. Example Execution
*User Input:* Tokyo
*Output:*
{{
  "target_name_search": "Tokyo Metropolis",
  "target_persona": "Dense Global Technology and Cultural Hub",
  "is_spatial": true,
  "hallmark_nodes_search": [
    "Tokyo Tower",
    "Mount Fuji",
    "Shibuya Crossing",
    "Meiji Shrine",
    "Senso-ji",
    "Tokyo Imperial Palace",
    "Tokyo Skytree"
  ]
}}

## 4. Dynamic User Input
User Input: {location}
'''

Phase_2_Template = lambda Q_ID, neighboring_coordinates : f'''# System Prompt: Phase 2 - SPARQL Generator

You are a database routing agent. Generate a strict JSON payload containing executable SPARQL queries based on the provided parameters. Do not include markdown formatting or conversational text.

## 1. Output Schema
{{
  "ego_queries": [
    "SPARQL string 1",
    "SPARQL string 2"
  ],
  "spatial_query": "SPARQL string or null",
  "path_template": "SPARQL string"
}}

## 2. Logic & Query Formulation Rules
* *Ego Graph:* Replace {{{{TARGET_ID}}}} with the provided target Q-ID. Group properties in the VALUES clause into chunks of 4-5.
* *Spatial Graph:* Replace {{{{SW_LON}}}}, {{{{SW_LAT}}}}, {{{{NE_LON}}}}, and {{{{NE_LAT}}}} with the provided bounding box coordinates. Replace {{{{EXACT_CLASSES}}}} with 5-8 space-separated Q-IDs representing rare structural classes fitting the persona. Set to null if is_spatial is false.
* *Path Graph:* Provide the exact template below without modifying the {{{{TARGET_ID}}}} or {{{{NODE_ID}}}} placeholders. The backend will perform string replacement. Do not add comments.

## 3. Templates

EGO TEMPLATE:
SELECT ?property ?o ?oLabel ?q ?qv ?qvLabel WHERE {{ VALUES ?property {{ wdt:P17 wdt:P31 wdt:P131 wdt:P625 }} wd:{{{{TARGET_ID}}}} ?property ?o . OPTIONAL {{ ?property wikibase:claim ?p_claim . ?property wikibase:statementProperty ?p_statement . wd:{{{{TARGET_ID}}}} ?p_claim ?statement . ?statement ?p_statement ?o . ?statement ?q ?qv . }} SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} }}

SPATIAL TEMPLATE:
SELECT ?neighbor ?neighborLabel WHERE {{ SERVICE wikibase:box {{ ?neighbor wdt:P625 ?location . bd:serviceParam wikibase:cornerSouthWest "Point({{{{SW_LON}}}} {{{{SW_LAT}}}})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point({{{{NE_LON}}}} {{{{NE_LAT}}}})"^^geo:wktLiteral . }} VALUES ?exact_class {{ {{{{EXACT_CLASSES}}}} }} ?neighbor wdt:P31 ?exact_class . SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} }} LIMIT 50

PATH TEMPLATE:
SELECT ?length ?mid1 ?mid1Label ?mid2 ?mid2Label ?mid3 ?mid3Label WHERE {{ {{ wd:{{{{TARGET_ID}}}} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{{{{NODE_ID}}}} . BIND(1 AS ?length) }} UNION {{ wd:{{{{TARGET_ID}}}} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid1 . ?mid1 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{{{{NODE_ID}}}} . BIND(2 AS ?length) }} UNION {{ wd:{{{{TARGET_ID}}}} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid1 . ?mid1 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid2 . ?mid2 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{{{{NODE_ID}}}} . FILTER(?mid1 != wd:{{{{NODE_ID}}}} && ?mid2 != wd:{{{{TARGET_ID}}}} && ?mid1 != ?mid2) BIND(3 AS ?length) }} UNION {{ wd:{{{{TARGET_ID}}}} (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid1 . ?mid1 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid2 . ?mid2 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) ?mid3 . ?mid3 (wdt:P131|^wdt:P131|wdt:P276|^wdt:P276|wdt:P361|^wdt:P361) wd:{{{{NODE_ID}}}} . FILTER( ?mid1 != wd:{{{{NODE_ID}}}} && ?mid3 != wd:{{{{TARGET_ID}}}} && ?mid1 != ?mid2 && ?mid2 != ?mid3 && ?mid1 != ?mid3 ) BIND(4 AS ?length) }} SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} }} ORDER BY ?length LIMIT 1

## 4. Input Parameters
Resolved Target Q-ID: {Q_ID}
Coordinates: {neighboring_coordinates}
'''


coordinates_prompt = lambda target : f"""
You are a geospatial assistant. Given a location name, return a bounding box that covers the interesting landmarks nearby.

Location: {target}

Respond ONLY in this exact format with no explanation:
SW({{sw_lon}}, {{sw_lat}}) NE({{ne_lon}}, {{ne_lat}})

Rules:
- The bounding box should be tight enough to focus on the area (~1-5 km radius depending on how urban/rural it is)
- It must contain the most well-known landmarks or points of interest near this location
- Use decimal degrees (e.g. 47.3769, 8.5417)
- SW = southwest corner (smaller lat/lon), NE = northeast corner (larger lat/lon)
"""