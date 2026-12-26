# Image Splitter

Split multiple sprite sheets or emote sheets in a single numbered sequence. Draw cuts by hand, set a regular grid or detect artwork on a plain or transparent background.

## Quick start

Open `index.html` in a recent desktop browser. Keep the `src` folder beside it. No installation or server is required.

1. Click **Try sample sheets**. Two transparent sheets should produce 12 green boxes in total.
2. Switch between thumbnails. Move a box by dragging it, resize from the corner or use **+ Add box** for a missed item.
3. Click **Split all images**. Check the crops at the bottom. Click **Download all (.zip)** for a numbered pack.
4. To try uniform cuts, set **3** columns and **2** rows, enable **Apply grid to all images**, then click **Set**. Split again to get twelve 240 × 240 tiles.

For your own sheets, clear the samples, then drop multiple images at once. Use a manual cut or clear the current image cuts to mark a sheet as reviewed when detection fails. Setting a grid replaces the targeted cuts. Running automatic detection again can also replace edits.

## Output and limits

- Fixed size resizes pieces before the preview. Multi-size export resizes the resulting pieces into separate folders. Keep fixed size off to make all sizes from the original crops.
- Fit preserves proportions and adds transparent padding. Fill crops. Stretch changes the aspect ratio.
- The combined batch uses one numbering sequence, including when input filenames repeat. The grid limit is 64 × 64 per sheet, with up to 5,000 pieces per split. Large sheets and large exports need extra browser memory.
- Inspect overlapping art, shadows and small detached details. Detection is based on pixel separation. It can join neighboring objects or miss tiny accents.

## Data handling

Slicing, detection and PNG archives run locally. Output preferences use browser storage where available. The **Remove background** button is optional. It sends the active image and an API key directly to remove.bg only after confirmation. This can consume API credits and needs network access. The tool does not persist your key. The online service is outside the offline test suite.

## Code map

`src/app.js` manages the queue, canvas, detection and exports. `src/zip.js` writes UTF-8 ZIP32 archives with stored PNG entries. The sample sheets are drawn in the browser.

## Browser tests

The app runs directly in the browser. To run the optional automated tests, use Python 3.10 or newer in a virtual environment. Run these commands from this repository's root.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python -m unittest discover -s tests -v
```

The first setup downloads test dependencies. Alternatively, set `CHROMIUM_BIN` to an existing Chromium executable and skip the browser download. Tests open the local page with networking disabled.

## Review status

This is a local review copy. The project owner has not yet chosen a distribution license for the project code. Third-party notices retain their own terms.
