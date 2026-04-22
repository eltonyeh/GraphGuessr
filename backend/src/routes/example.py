example_data = [
    {
        "id": 1,
        "name": "Cape Town",
        "lat": -33.9249,
        "lng": 18.4241,
        "probability": 82,
        "label": "Cape Town (82%)",
        "description": "Cape Town is a coastal South African city characterized by Table Mountain, surrounding bays, nearby islands, and prominent coastal landmarks such as Robben Island and Lion’s Head.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/f/f9/Ciudad_del_Cabo_desde_Cabeza_de_Le%C3%B3n%2C_Sud%C3%A1frica%2C_2018-07-22%2C_DD_34.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q5465",
        "summary": "High confidence based on coastal geography, Table Mountain, Robben Island, and lighthouse network relationships.",
        "graph": {
            "nodes": [
                {"id": "wd:Q5465", "label": "Cape Town", "isTarget": True},
                {"id": "wd:Q1185115", "label": "City of Cape Town"},
                {"id": "wd:Q1718867", "label": "Lion's Head"},
                {"id": "wd:Q531909", "label": "Table Bay"},
                {"id": "wd:Q3642248", "label": "Green Point Lighthouse"},
                {"id": "wd:Q192493", "label": "Robben Island"},
                {"id": "wd:Q3643705", "label": "Robben Island Lighthouse"},
                {"id": "wd:Q227807", "label": "South African Astronomical Observatory"},
                {"id": "wd:Q213360", "label": "Table Mountain"}
            ],
            "edges": [
                {"nodeA": "wd:Q1718867", "nodeB": "wd:Q5465"},
                {"nodeA": "wd:Q531909", "nodeB": "wd:Q5465"},
                {"nodeA": "wd:Q3642248", "nodeB": "wd:Q1185115"},
                {"nodeA": "wd:Q192493", "nodeB": "wd:Q1185115"},
                {"nodeA": "wd:Q3643705", "nodeB": "wd:Q1185115"},
                {"nodeA": "wd:Q227807", "nodeB": "wd:Q1185115"},
                {"nodeA": "wd:Q213360", "nodeB": "wd:Q1185115"},
                {"nodeA": "wd:Q1185115", "nodeB": "wd:Q5465"}
            ]
        }
    },

    {
        "id": 2,
        "name": "Fujisawa",
        "lat": 35.339,
        "lng": 139.490,
        "probability": 63,
        "label": "Fujisawa (63%)",
        "description": "Fujisawa is a coastal Japanese city near Enoshima Island and Sagami Bay, known for beaches, shrines, and oceanfront scenery.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/a/ae/Kataseyama4.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q386661",
        "summary": "Strong coastal + island shrine + bay + lighthouse clustering around Enoshima and Sagami Bay.",
        "graph": {
            "nodes": [
                {"id": "wd:Q386661", "label": "Fujisawa", "isTarget": True},
                {"id": "wd:Q989803", "label": "Enoshima"},
                {"id": "wd:Q1061221", "label": "Sagami Bay"},
                {"id": "wd:Q11550565", "label": "Enoshima Sea Candle"},
                {"id": "wd:Q11259219", "label": "Enoshima Shrine"}
            ],
            "edges": [
                {"nodeA": "wd:Q989803", "nodeB": "wd:Q386661"},
                {"nodeA": "wd:Q1061221", "nodeB": "wd:Q386661"},
                {"nodeA": "wd:Q11550565", "nodeB": "wd:Q989803"},
                {"nodeA": "wd:Q11259219", "nodeB": "wd:Q989803"}
            ]
        }
    },

    {
        "id": 3,
        "name": "Victoria",
        "lat": 48.4284,
        "lng": -123.3656,
        "probability": 41,
        "label": "Victoria (41%)",
        "description": "Victoria is a coastal Canadian city on Vancouver Island, shaped by the Strait of Juan de Fuca and surrounding island geography.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/b/bd/Victoria%2C_British_Columbia_Skyline_at_Twilight.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q2132",
        "summary": "Matches via strait + island geography and British Columbia coastal structure.",
        "graph": {
            "nodes": [
                {"id": "wd:Q2132", "label": "Victoria", "isTarget": True},
                {"id": "wd:Q170479", "label": "Vancouver Island"},
                {"id": "wd:Q867627", "label": "Strait of Juan de Fuca"},
                {"id": "wd:Q1973", "label": "British Columbia"}
            ],
            "edges": [
                {"nodeA": "wd:Q170479", "nodeB": "wd:Q2132"},
                {"nodeA": "wd:Q867627", "nodeB": "wd:Q2132"},
                {"nodeA": "wd:Q1973", "nodeB": "wd:Q2132"}
            ]
        }
    }
]