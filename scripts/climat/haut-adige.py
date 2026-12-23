"""Fabrique public/data/climat/haut-adige-1997.geojson et haut-adige-2017.geojson.

Source : Galos, S. P., Klug, C. et Dinale, R. (2023). The homogenized glacier inventories for
South Tirol 1997-2005-2017. Zenodo. doi:10.5281/zenodo.7615565 (CC BY 4.0).
Fichiers : SGIhom_1997.zip et SGIhom_2017.zip, projection ETRS89 / UTM 32N (EPSG:25832).

Commande, depuis la racine du dépôt, avec les deux archives décompressées dans un même dossier
hors dépôt (sous-dossiers 1997/ et 2017/) et pyshp, pyproj, shapely installés :

    python -I scripts/climat/haut-adige.py <dossier_des_shapefiles> public/data/climat

Traitement : simplification à 25 m en UTM, puis WGS 84, coordonnées à 4 décimales. Une entité par
morceau de glacier ; l'identifiant (HOM_ID) est le même dans les deux inventaires. Les surfaces
sont celles publiées (AREA_97, AREA_17), jamais recalculées depuis le contour simplifié.
"""
import json
import pathlib
import sys

import shapefile
from pyproj import Transformer
from shapely.geometry import mapping, shape

SIMPLIFY_M = 25
DECIMALS = 4


def ring_to_wgs84(ring, to_wgs84):
    points = []
    for x, y in ring:
        lon, lat = to_wgs84.transform(x, y)
        point = [round(lon, DECIMALS), round(lat, DECIMALS)]
        if not points or points[-1] != point:
            points.append(point)
    # Un anneau qui s'écrase à l'arrondi (moins de trois sommets distincts) n'a plus de surface.
    return points if len(points) >= 4 else None


def convert(geometry, to_wgs84):
    simplified = geometry.simplify(SIMPLIFY_M, preserve_topology=True)
    raw = mapping(simplified)
    polygons = [raw["coordinates"]] if raw["type"] == "Polygon" else raw["coordinates"]
    kept = []
    for polygon in polygons:
        rings = [ring_to_wgs84(ring, to_wgs84) for ring in polygon]
        if rings[0]:
            kept.append([ring for ring in rings if ring])
    if not kept:
        return None
    if len(kept) == 1:
        return {"type": "Polygon", "coordinates": kept[0]}
    return {"type": "MultiPolygon", "coordinates": kept}


def main(source, target):
    to_wgs84 = Transformer.from_crs("EPSG:25832", "EPSG:4326", always_xy=True)
    bounds = []
    for year in ("1997", "2017"):
        reader = shapefile.Reader(str(source / year / f"SGIhom_{year}"), encoding="utf-8")
        features, dropped = [], 0
        for item in reader.iterShapeRecords():
            record = item.record.as_dict()
            geometry = convert(shape(item.shape.__geo_interface__), to_wgs84)
            if geometry is None:
                dropped += 1
                continue
            properties = {
                "id": str(record["HOM_ID"]),
                "name_de": record["NAME_D"].strip(),
                "name_it": record["NAME_IT"].strip(),
                "area_km2": round(record[f"AREA_{year[2:]}"], 6),
            }
            features.append({"type": "Feature", "properties": properties, "geometry": geometry})
            polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
            bounds.extend(point for polygon in polygons for point in polygon[0])
        output = target / f"haut-adige-{year}.geojson"
        collection = {"type": "FeatureCollection", "features": features}
        output.write_text(json.dumps(collection, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        ids = {feature["properties"]["id"] for feature in features}
        print(f"{output.name} : {len(features)} contours, {len(ids)} glaciers, {dropped} écartés, {output.stat().st_size} octets")
    lons, lats = zip(*bounds)
    print(f"étendue : {min(lons)} à {max(lons)} °E, {min(lats)} à {max(lats)} °N")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
