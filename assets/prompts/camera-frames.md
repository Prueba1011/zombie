# Camera frames for CAM-S6-01

Eleven photographic frames, 1280×720 PNG, that end up in `assets/cam-src/`. The camera MCP server (`generate_frames`) generates them with Codex on the development machine, in its scratch folder `tools/camera-mcp/.work/`, passing the fenced prompt of each batch on stdin. The batches run in this order, because later batches edit frames from earlier ones so the scene stays identical. The clip builder adds the grain, scanlines, tears and on-screen text, so the frames themselves carry no text except the "S7" in `color_6`.

## Batch 1: the scene and the approach

```
Generate five photographic images for a security camera feed and save them as PNG files in the current folder, each 1280x720.

The scene, identical in every image (same camera position, same framing): a fixed security camera mounted high, looking at a small industrial lot in Fresno, California. In the middle of the frame stands a wooden utility pole. Mounted on the pole at about mid-height is a small white weatherproof air-quality sensor box with horizontal inlet slits on its front and a tiny solar panel above it. In the foreground runs a chain-link fence across the whole frame. Behind the pole is the long corrugated wall of a warehouse with two loading-dock doors and one wall light. Ground is cracked asphalt.

Files:
1. ref_day.png: the scene in daylight, overcast, slightly washed-out security-camera colors, no people.
2. night_1.png: the same scene at night, black-and-white infrared security-camera look (gray tones, soft glow around the wall light, grain). A dark human silhouette stands far away by the right loading-dock door, facing the camera. No visible face details.
3. night_2.png: same infrared night scene. The same silhouette now stands closer, just behind the fence, to the right of the pole.
4. night_3.png: same infrared night scene. The silhouette now stands directly in front of the pole, its head and shoulders covering the white sensor box so the box and its inlet are hidden.
5. night_4.png: same infrared night scene. The silhouette is right in front of the camera lens, filling most of the frame. Only the outline of a head and shoulders and two small bright infrared eye reflections are visible.

Keep the scene geometry consistent across all five images; if you can, create the night images by editing night_1.png so the background does not change. Do not draw any text, timestamps or logos on the images. When done, list the files you created.
```

## Batch 2: the empty lot, the machete and the blood

```
Generate three more photographic images for the same security camera feed and save them as PNG files in the current folder, each 1280x720. The existing files ref_day.png and night_1.png to night_4.png in this folder show the scene: a fixed security camera mounted high looking at a small industrial lot in Fresno, California, a wooden utility pole in the middle with a small white weatherproof air-quality sensor box (horizontal inlet slits, tiny solar panel above), a chain-link fence across the foreground, a corrugated warehouse wall with two loading-dock doors and one wall light behind, cracked asphalt. Keep exactly the same camera position, framing and geometry; edit night_1.png (or ref_day.png for the color one) so the background does not change.

Files:
1. night_0.png: the infrared black-and-white night scene of night_1.png with nobody in it. Empty lot.
2. night_5.png: same infrared night scene. The same hooded figure from the other night images is walking away from the pole toward the left loading-dock door, back turned to the camera, slightly blurred by motion. In its right hand, hanging down along its leg, it carries a long machete. The blade looks wet and dark with stains, and a few dark drops mark the asphalt behind it. This is for a horror story; keep it suggestive, no bodies, no injuries shown.
3. color_6.png: the same scene at night but in the camera's low-light color mode: amber sodium light from the wall lamp, heavy color noise, muted colors. Nobody in the frame. The white sensor box on the pole is smeared with dark red blood, and the characters S7 are crudely finger-written in blood across its front. Thin red drips run down the pole below the box, and a trail of red drops on the asphalt leads out of the frame to the left. Horror-film mood, no bodies.

Do not draw any timestamps, logos or overlay text (only the S7 written on the box in image 3). When done, list the files you created.
```

## Batch 3: the walk away

```
Generate three more photographic images for the same security camera feed and save them as PNG files in the current folder, each 1280x720. The files night_0.png, night_4.png and night_5.png in this folder show the scene in infrared black-and-white: a fixed security camera looking at a small industrial lot, a wooden utility pole in the middle with a small white air-quality sensor box, a chain-link fence across the foreground, a corrugated warehouse wall with two loading-dock doors and one wall light. In night_5.png a hooded figure walks away toward the left loading-dock door carrying a long machete with dark wet stains. Edit night_0.png so the background, framing and lighting stay exactly the same.

Files (these are frames of one short walk, in order):
1. walk_1.png: the same hooded figure right next to the pole, just turning away from the camera toward the left, the machete hanging from its right hand, dark wet stains on the blade, a few dark drops on the asphalt at the foot of the pole.
2. walk_3.png: the figure much further away, almost at the left loading-dock door, small in the frame, back to the camera, the machete still in its hand; a trail of dark drops on the asphalt from the pole toward it.
3. night_6.png: the empty lot after it left: no person, only the trail of dark drops on the asphalt from the foot of the pole to the left loading-dock door, and a dark smear on the white sensor box.

Same infrared black-and-white look, grain and lighting as the other night images. Horror mood, keep it suggestive, no bodies or injuries. No text, timestamps or logos. When done, list the files you created.
```

## Acceptance check for each batch

Look at every frame before building clips, and regenerate a frame that fails:
- the pole, the sensor box, the fence and both loading-dock doors sit in the same place in every frame;
- the sensor box sits near the frame center, at about x 633, y 372 on the 1280×720 frame, where the clip builder's zoom aims;
- `night_3`: the head and shoulders hide the sensor box completely;
- `night_4`: a face fills most of the frame, with two small eye glints;
- `walk_1` and `night_5`: the machete is visible in the figure's hand;
- `walk_1`, `night_5`, `walk_3`: the figure gets smaller in that order;
- `color_6`: the "S7" on the box is readable and red, with drips below it, and the frame has no person;
- no frame has text, timestamps or logos (except the "S7").
