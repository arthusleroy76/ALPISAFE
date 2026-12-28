/**
 * Unité du débit de chaque station de l'OFEV, lue le 28/12/2026. La forme du cube LINDAS annonce des m³/s pour toutes,
 * mais certaines publient des l/s : l'unité ne se déduit ni du cube ni de l'ordre de grandeur. Une station absente des deux
 * listes n'affiche pas de débit. Aucune de ces adresses n'est appelée par l'application.
 *
 * Sources : `https://www.hydrodaten.admin.ch/web-hydro-maps/hydro_sensor_pq.geojson` (champ `metric`), et pour douze stations
 * absentes de ce fichier `https://www.hydrodaten.admin.ch/plots/p_q_7days/<id>_p_q_7days_en.json` (unité de l'axe) :
 * 2251, 2252 et 2492 en l/s ; 2041, 2079, 2156, 2329, 2353, 2404, 2631, 2632 et 2650 en m³/s.
 * Hors des listes : 520 et 2356 (unité introuvable) ; 2446 et 2447, canaux entre lacs dont le débit peut être négatif.
 */
const ids = (list: string) => new Set(list.trim().split(/\s+/));

export const CH_LITRES_PER_SECOND = ids("2206 2251 2252 2282 2283 2384 2414 2437 2492");

export const CH_CUBIC_METRES_PER_SECOND = ids(`
  2009 2011 2016 2018 2019 2020 2024 2029 2030 2033 2034 2041 2044 2053 2056 2063 2070 2078 2079 2084 2085 2086 2087 2091 2099 2102 2104 2105 2106 2109
  2110 2112 2117 2119 2122 2125 2126 2132 2135 2139 2141 2143 2150 2151 2152 2155 2156 2159 2160 2161 2167 2170 2174 2176 2179 2181 2185 2187 2199
  2200 2202 2203 2205 2210 2215 2219 2232 2243 2244 2247 2256 2262 2263 2265 2268 2269 2276 2288 2289 2290 2300 2303 2304 2305 2307 2308 2312 2319
  2321 2327 2329 2342 2343 2346 2347 2349 2351 2352 2353 2355 2364 2366 2368 2369 2370 2371 2372 2374 2378 2386 2387 2403 2404 2409 2410 2412 2415 2416
  2417 2418 2419 2420 2426 2430 2432 2433 2434 2436 2450 2457 2458 2461 2468 2471 2473 2474 2475 2477 2478 2480 2481 2485 2486 2487 2488 2490 2491
  2493 2494 2497 2498 2499 2500 2602 2603 2604 2605 2606 2607 2608 2609 2610 2612 2617 2620 2629 2630 2631 2632 2634 2635 2639 2640 2646 2648 2650
`);
