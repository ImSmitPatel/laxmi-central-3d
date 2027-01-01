[out:json][timeout:50];
(
  way["aeroway"](18.965,73.030,19.012,73.105);
  relation["aeroway"](18.965,73.030,19.012,73.105);
  way["highway"~"motorway|trunk|primary|secondary"](18.965,73.020,19.035,73.115);
  way["building"]["aeroway"](18.965,73.030,19.012,73.105);
  way["natural"~"water|wetland"](18.965,73.000,19.035,73.115);
  relation["natural"~"water|wetland"](18.965,73.000,19.035,73.115);
  way["waterway"="riverbank"](18.965,73.000,19.035,73.115);
  way["railway"="rail"](18.965,73.020,19.035,73.115);
);
out geom;
