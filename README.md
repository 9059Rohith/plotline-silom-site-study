# Plotline

Interactive low-rise feasibility study for an illustrative parcel beside Soi Sala Daeng 2, Bangkok. Choose apartments or an office, change the road width and frontage, draw a polygon, or paste longitude/latitude pairs. Switch concepts to inspect each floor and its checks.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
```

The production site is static. It needs no map API key, external tile request or backend. The bundled extract includes 360 mapped building outlines and 170 road/path ways. WebGL is preferred; a projected SVG renderer supports browsers without it.

## Inputs and provenance

- The plot is illustrative. The zone and right-of-way are explicit scenario inputs, separate from OpenStreetMap road widths. Only พ.5 is implemented. Confirm the cadastral and zoning boundaries before applying results to a property.
- The geometry engine uses local metre coordinates and millimetre integer polygon clipping. Individual floor polygons are nested, with the road plane checked at every roof vertex. FAR, OSR, local and national open-space tests and permeable planting use measured polygon areas.
- The current study class is below 23 m and 2,000 m² GFA, with GFA below 1,000 m² at or above 15 m. These project limits exclude high-rise and large-building design. The rule panel documents the conservative assumptions and omitted permitting checks.
- Regulatory references are available in the application's Rules & sources panel. [Bangkok Comprehensive Plan](https://webportal.bangkok.go.th/public/user_files_editor/76/law/y10.pdf) · [Bangkok Building Control Ordinance](https://webportal.bangkok.go.th/public/user_files_editor/75/basic_info/Laws/03_Yota/Legis_Building_2544.pdf) · [Ministerial Regulation 55](https://infocenter.oic.go.th/upload/cms/1792382006_7336.pdf).
- The snapshot in `public/data/silom.json` is derived from OpenStreetMap and available under the [Open Database License](https://www.openstreetmap.org/copyright). The file records its bounding-box source; `python scripts/site.py` refreshes it. Building heights without explicit data use storey counts or a documented default. Building outlines intersecting the proposed parcel are hidden in the redevelopment view.

