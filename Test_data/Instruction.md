# Test dataset for UI and frontend

This directory contains some sample knowledge graphs. It contains three sample knowledge graphs, which are all candidate answers to the following prompt:

> A seaside landscape featuring a large offshore island and a massive mountain massif, with a prominent tower-like structure—possibly a lighthouse or an observatory—situated near the water.
> 
> Answer: Kamakura, Japan (https://maps.app.goo.gl/fcdyvQk39eJMF7ee9)

## Contents

The queries we used to generate the knowledge graphs are in the `Queries` folder. They are rather hardcoded and will not be our final query format.

The outputs are stored in the `Graphs` folder. Each location has a `_raw.json` file and a `_graph.json` file. The former is the JSON file directly extracted from Wikidata, while the latter is the cleanup version. Use the graph version.

## Confidence score

We will decide how to calculate the confidence score, but below are some sample estimations from Gemini:
- Fujisawa (Kamakura): 3 Buckets + High Density $\rightarrow$ Confidence 92%
- Cape Town: 4 Buckets + Med Density $\rightarrow$ Confidence 88%
- Victoria: 2 Buckets + Low Density $\rightarrow$ Confidence 45%

## Limitations

We will gradually refine or fix the following points.

- The knowledge graphs are undirected and the edges are not labeled. This is due to the slow response time of the Wikidata querying services, making it too slow to check the edge labels or the properties that connect two nodes.
- Mount Fuji is missing from the Kamakura dataset, but it is one of the most obvious clues.