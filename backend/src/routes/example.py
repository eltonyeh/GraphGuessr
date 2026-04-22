example_data = [
        {
            "id": 1,
            "name": "Cape Town",
            "lat": -33.9249,
            "lng": 18.4241,
            "probability": 82,
            "label": "Cape Town (82%)",
            "description": "Capital of South Africa",
            "imageUrl": "",
            "wikiUrl": "",
            "summary": "High confidence based on your description of a flat-topped mountain overlooking a bay, combined with a highly recognizable coastal prison island nearby. The convergence of oceanic currents also matches the climate details you provided, strongly pointing toward the Western Cape region.",
            "graph": {
                "nodes": [
                    {"id": "wd:Q5465", "label": "Cape Town1", "isTarget": True},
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
            "name": "Sydney",
            "lat": -33.8688,
            "lng": 151.2093,
            "probability": 12,
            "label": "Sydney (12%)",
            "description": "Capital of New South Wales",
            "imageUrl": "",
            "wikiUrl": "",
            "summary": "Secondary match. While the coastal elements and prominent bays align somewhat with your input, the lack of specific mountainous topography in your description reduces the likelihood.",
            "graph": {  # reuse same structure
                "nodes": [
                    {"id": "wd:Q5465", "label": "Cape Town2", "isTarget": True},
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
            "id": 3,
            "name": "San Francisco",
            "lat": 37.7749,
            "lng": -122.4194,
            "probability": 6,
            "label": "San Francisco (6%)",
            "description": "Cultural center in California",
            "imageUrl": "",
            "wikiUrl": "",
            "summary": "Lower probability. The presence of a bay and prison island (Alcatraz) share similarities, but architectural cues heavily differ.",
            "graph": {
                "nodes": [
                    {"id": "wd:Q5465", "label": "Cape Town3", "isTarget": True},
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
        }
  ]