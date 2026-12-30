# Sightline

Reads the perspective out of a drawing.

Drop in a drawing, a painting, or a photo of a room. Sightline pulls out the straight lines, works out which point they agree on, draws the horizon, and tells you which lines miss it.

Live: https://aditya2375.github.io/sightline/

![Sightline reading a one point street study](screenshot.png)

## What it does

- Finds the vanishing points. A one point drawing gives one, a two point drawing gives two, and the horizon is drawn through them.
- Reports line agreement: the share of straight-line length that fits the structure the drawing already has, either by converging on a point or by running parallel to its neighbours.
- Lists the drift: the lines that belong to nothing, with their angle and where they sit.
- Reads the tone: five value bands, the spread, and the busiest patch of the picture, which is the squint test without squinting.
- Exports a critique sheet as a PNG, the marked image plus the numbers, which is the thing you would actually hand to a student.

Everything runs in the page. No upload, no server, no account.

## How it works

1. The image is scaled to fit 1400px, turned into one grayscale buffer, and blurred.
2. Canny edges: Sobel gradient, non-maximum suppression to thin each ridge to a pixel, then hysteresis with thresholds taken from the 90th percentile of the ridge magnitudes.
3. A Hough transform over the edge pixels. Each peak is turned into segments by walking the edge pixels that fall on it and splitting where the gaps get long.
4. Vanishing points. Two lines always meet somewhere, so every pair of segments is a candidate. A candidate is supported when a segment's line passes through it and the segment stops short of it, the way a receding edge stops at the far wall. The best supported candidate wins, its segments leave the pool, and the search repeats. The surviving point is refined by least squares over its own segments.
5. Leftovers that all run the same way are a parallel family. In a one point drawing that is the horizontals and the uprights, which are correct, not errors.
6. Whatever is left after that is drift.

The maths is in `js/vanish.js` (points), `js/lines.js` (Hough and segments), `js/edges.js` (Canny) and `js/value.js` (tone).

## Running it

It is a static site with no build step and no dependencies.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Modules need to be served over http, so opening `index.html` from the file system will not work.

## Tests

```
npm test
```

Seventeen tests over the edge detector, the Hough pass, the vanishing point search and the tone readings, including a full read of a synthetic street with a known vanishing point. No dependencies, `node --test` only.

## Samples

The two studies are drawn in the page by `js/study.js` rather than shipped as pictures, which is the point of them: the vanishing point is at (450, 320) by construction, so the reading can be checked against the truth. The second one has three corners and three tile lines deliberately off, which is what the tool is for.

`grand-canal.jpg` is Canaletto, *The Grand Canal in Venice with the Palazzo Corner Ca' Grande*, public domain, from Wikimedia Commons.

## What it will not do

- It reads straight lines only. Curves, hatching and brushwork are ignored, so a painting with little architecture gives a low agreement number and almost no drift, which is the honest answer for that painting.
- A line has to miss by about a degree and a half before it counts as drift. Below that the edge detector cannot tell the error apart from its own noise.
- Two points that would put the horizon more than thirty degrees off level are treated as one point, because that pairing is usually two unrelated lines crossing. A drawing with a deliberately tilted camera will read as one point.

## Licence

MIT, see LICENSE.
