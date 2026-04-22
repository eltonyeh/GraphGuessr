true = True
false = False
example_data = [
    {
        "id": 1,
        "name": "Fujisawa",
        "lat": 35.339,
        "lng": 139.490,
        "probability": 51,
        "label": "Fujisawa (51%)",
        "description": "Fujisawa is a coastal Japanese city near Enoshima Island and Sagami Bay, known for beaches, shrines, and oceanfront scenery.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/a/ae/Kataseyama4.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q386661",
        "summary": "Strong coastal clustering around Sagami Bay combined with tight spatial and cultural links to Enoshima Island. The graph reinforces this with direct connections between Fujisawa, Enoshima, and Sagami Bay, which is consistent with a seaside urban area supporting island-linked tourism and maritime geography. The presence of Enoshima Shrine and the Enoshima Sea Candle further strengthens the island-centric landmark structure that typically characterizes the Fujisawa region.",
        "graph": {
            "nodes": [
                {
                "id": "wd:Q386661",
                "label": "Fujisawa",
                "isTarget": true
                },
                {
                "id": "wd:Q989803",
                "label": "Enoshima",
                "isTarget": false
                },
                {
                "id": "wd:Q11550565",
                "label": "Enoshima Sea Candle",
                "isTarget": false
                },
                {
                "id": "wd:Q1061221",
                "label": "Sagami Bay",
                "isTarget": false
                },
                {
                "id": "wd:Q10749928",
                "label": "Samuel Cocking Garden",
                "isTarget": false
                },
                {
                "id": "wd:Q11259219",
                "label": "Enoshima Shrine",
                "isTarget": false
                },
                {
                "id": "wd:Q11388748",
                "label": "Kodama Shrine",
                "isTarget": false
                },
                {
                "id": "wd:Q11550563",
                "label": "Enoshima Daishi",
                "isTarget": false
                },
                {
                "id": "wd:Q11550566",
                "label": "Enoshima Onsen",
                "isTarget": false
                },
                {
                "id": "wd:Q11550578",
                "label": "Enoshima Yacht Harbor",
                "isTarget": false
                },
                {
                "id": "wd:Q11563344",
                "label": "Port of Shōnan",
                "isTarget": false
                },
                {
                "id": "wd:Q11563345",
                "label": "Shōnan Port Lighthouse",
                "isTarget": false
                },
                {
                "id": "wd:Q55521947",
                "label": "Iwamotoro",
                "isTarget": false
                },
                {
                "id": "wd:Q55759033",
                "label": "Enoshima Esca",
                "isTarget": false
                },
                {
                "id": "wd:Q11569909",
                "label": "Katase Higashihama Beach",
                "isTarget": false
                },
                {
                "id": "wd:Q11569913",
                "label": "Katasekaigan",
                "isTarget": false
                },
                {
                "id": "wd:Q127513",
                "label": "Kanagawa Prefecture",
                "isTarget": false
                },
                {
                "id": "wd:Q11502657",
                "label": "Enoshima Aquarium",
                "isTarget": false
                },
                {
                "id": "wd:Q11563342",
                "label": "Shonan Beach Park",
                "isTarget": false
                },
                {
                "id": "wd:Q11569920",
                "label": "Katase Nishihama–kugenuma Beach",
                "isTarget": false
                },
                {
                "id": "wd:Q11638183",
                "label": "Tsujidō Nishikaigan",
                "isTarget": false
                },
                {
                "id": "wd:Q11675782",
                "label": "Kugenuma-Kaigan",
                "isTarget": false
                },
                {
                "id": "wd:Q21653632",
                "label": "Tsujidō Beach",
                "isTarget": false
                }
            ],
            "edges": [
                {
                "id": "e1",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e2",
                "nodeA": "wd:Q11550565",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e3",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e4",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q1061221"
                },
                {
                "id": "e5",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q10749928"
                },
                {
                "id": "e6",
                "nodeA": "wd:Q10749928",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e7",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11259219"
                },
                {
                "id": "e8",
                "nodeA": "wd:Q11259219",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e9",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11388748"
                },
                {
                "id": "e10",
                "nodeA": "wd:Q11388748",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e11",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11550563"
                },
                {
                "id": "e12",
                "nodeA": "wd:Q11550563",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e13",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11550565"
                },
                {
                "id": "e14",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11550566"
                },
                {
                "id": "e15",
                "nodeA": "wd:Q11550566",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e16",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11550578"
                },
                {
                "id": "e17",
                "nodeA": "wd:Q11550578",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e18",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11563344"
                },
                {
                "id": "e19",
                "nodeA": "wd:Q11563344",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e20",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q11563345"
                },
                {
                "id": "e21",
                "nodeA": "wd:Q11563345",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e22",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q55521947"
                },
                {
                "id": "e23",
                "nodeA": "wd:Q55521947",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e24",
                "nodeA": "wd:Q989803",
                "nodeB": "wd:Q55759033"
                },
                {
                "id": "e25",
                "nodeA": "wd:Q55759033",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e26",
                "nodeA": "wd:Q11550565",
                "nodeB": "wd:Q1061221"
                },
                {
                "id": "e27",
                "nodeA": "wd:Q11569909",
                "nodeB": "wd:Q11569913"
                },
                {
                "id": "e28",
                "nodeA": "wd:Q11569913",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e29",
                "nodeA": "wd:Q11569909",
                "nodeB": "wd:Q1061221"
                },
                {
                "id": "e30",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q127513"
                },
                {
                "id": "e31",
                "nodeA": "wd:Q127513",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e32",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11502657"
                },
                {
                "id": "e33",
                "nodeA": "wd:Q11502657",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e34",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11550578"
                },
                {
                "id": "e35",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11563342"
                },
                {
                "id": "e36",
                "nodeA": "wd:Q11563342",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e37",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11569920"
                },
                {
                "id": "e38",
                "nodeA": "wd:Q11569920",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e39",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11638183"
                },
                {
                "id": "e40",
                "nodeA": "wd:Q11638183",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e41",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q11675782"
                },
                {
                "id": "e42",
                "nodeA": "wd:Q11675782",
                "nodeB": "wd:Q386661"
                },
                {
                "id": "e43",
                "nodeA": "wd:Q1061221",
                "nodeB": "wd:Q21653632"
                },
                {
                "id": "e44",
                "nodeA": "wd:Q21653632",
                "nodeB": "wd:Q386661"
                }
            ]
        }
    },
        {
        "id": 2,
        "name": "Cape Town",
        "lat": -33.9249,
        "lng": 18.4241,
        "probability": 38,
        "label": "Cape Town (38%)",
        "description": "Cape Town is a coastal South African city characterized by Table Mountain, surrounding bays, nearby islands, and prominent coastal landmarks such as Robben Island and Lion’s Head.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/f/f9/Ciudad_del_Cabo_desde_Cabeza_de_Le%C3%B3n%2C_Sud%C3%A1frica%2C_2018-07-22%2C_DD_34.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q5465",
        "summary": "Strong alignment with a complex coastal metropolitan system anchored by Table Mountain and Table Bay. The graph structure shows dense connectivity between Cape Town and surrounding geographic features such as Lion’s Head, Table Mountain, and Robben Island, which together form a distinctive peninsula-based coastal city. Additional nodes like multiple lighthouses and observatory infrastructure reinforce the interpretation of a major harbor city with both navigational and scientific coastal landmarks.",
        "graph": {
            "nodes": [
                { "id": "wd:Q5465", "label": "Cape Town", "isTarget": true },
                { "id": "wd:Q1185115", "label": "City of Cape Town", "isTarget": false },
                { "id": "wd:Q1718867", "label": "Lion's Head", "isTarget": false },
                { "id": "wd:Q531909", "label": "Table Bay", "isTarget": false },
                { "id": "wd:Q3642248", "label": "Green Point Lighthouse", "isTarget": false },
                { "id": "wd:Q192493", "label": "Robben Island", "isTarget": false },
                { "id": "wd:Q3643705", "label": "Robben Island Lighthouse", "isTarget": false },
                { "id": "wd:Q227807", "label": "South African Astronomical Observatory", "isTarget": false },
                { "id": "wd:Q213360", "label": "Table Mountain", "isTarget": false }
            ],
            "edges": [
                { "id": "e1", "nodeA": "wd:Q1718867", "nodeB": "wd:Q5465" },
                { "id": "e2", "nodeA": "wd:Q531909", "nodeB": "wd:Q5465" },
                { "id": "e3", "nodeA": "wd:Q3642248", "nodeB": "wd:Q1185115" },
                { "id": "e4", "nodeA": "wd:Q192493", "nodeB": "wd:Q1185115" },
                { "id": "e5", "nodeA": "wd:Q3643705", "nodeB": "wd:Q1185115" },
                { "id": "e6", "nodeA": "wd:Q227807", "nodeB": "wd:Q1185115" },
                { "id": "e7", "nodeA": "wd:Q213360", "nodeB": "wd:Q1185115" },
                { "id": "e8", "nodeA": "wd:Q1185115", "nodeB": "wd:Q5465" }
            ]
        }
    },

    {
        "id": 3,
        "name": "Victoria",
        "lat": 48.4284,
        "lng": -123.3656,
        "probability": 9,
        "label": "Victoria (9%)",
        "description": "Victoria is a coastal Canadian city on Vancouver Island, shaped by the Strait of Juan de Fuca and surrounding island geography.",
        "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/b/bd/Victoria%2C_British_Columbia_Skyline_at_Twilight.jpg",
        "wikiUrl": "http://www.wikidata.org/entity/Q2132",
        "summary": "Geographic evidence points to a coastal island city system centered on Vancouver Island and the Strait of Juan de Fuca.",
        "graph": {
            "nodes": [
                { "id": "wd:Q2132", "label": "Victoria", "isTarget": true },
                { "id": "wd:Q867627", "label": "Strait of Juan de Fuca", "isTarget": false },
                { "id": "wd:Q170479", "label": "Vancouver Island", "isTarget": false },
                { "id": "wd:Q1973", "label": "British Columbia", "isTarget": false },
                { "id": "wd:Q22514936", "label": "Clover Point", "isTarget": false }
            ],
            "edges": [
                { "id": "e1", "nodeA": "wd:Q867627", "nodeB": "wd:Q2132" },
                { "id": "e2", "nodeA": "wd:Q170479", "nodeB": "wd:Q2132" },
                { "id": "e3", "nodeA": "wd:Q867627", "nodeB": "wd:Q1973" },
                { "id": "e4", "nodeA": "wd:Q1973", "nodeB": "wd:Q2132" },
                { "id": "e5", "nodeA": "wd:Q867627", "nodeB": "wd:Q22514936" },
                { "id": "e6", "nodeA": "wd:Q22514936", "nodeB": "wd:Q2132" },
                { "id": "e7", "nodeA": "wd:Q170479", "nodeB": "wd:Q1973" }
            ]
        }
    }
]