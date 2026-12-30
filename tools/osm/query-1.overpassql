[out:json][timeout:50];
(way["building"](19.030,73.050,19.066,73.095);relation["building"](19.030,73.050,19.066,73.095);
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"](19.030,73.050,19.066,73.095);
way["railway"](19.030,73.050,19.066,73.095);nwr["railway"="station"](19.030,73.050,19.066,73.095);
nwr["leisure"~"park|golf_course|pitch"](19.030,73.050,19.066,73.095);nwr["natural"~"water|wetland|wood|scrub|peak"](19.030,73.050,19.066,73.095);nwr["waterway"](19.030,73.050,19.066,73.095);nwr["landuse"](19.030,73.050,19.066,73.095);
nwr["amenity"~"school|college|place_of_worship"](19.030,73.050,19.066,73.095););
out geom;
