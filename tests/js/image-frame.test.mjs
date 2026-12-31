/** The crop box of a fixed shape: where the picture lies in it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page } from './page.mjs';

const { context } = page(['form/image-frame-field.js'], {});
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('a picture is whole in the box at first, in its middle', () => {
    const start = context.frameStart(1600, 1200, 16 / 9);
    assert.equal(start.zoom, 1);
    const box = context.framePictureBox(start, 1600, 1200, 1920, 1080);
    near(box.w, 1440);
    near(box.h, 1080);
    near(box.x, 240);
    near(box.y, 0);
});

test('one that has nearly the shape fills it, without thin strips', () => {
    const start = context.frameStart(1000, 575, 16 / 9);
    const box = context.framePictureBox(start, 1000, 575, 1920, 1080);
    assert.ok(box.x <= 0.01 && box.y <= 0.01 && box.w >= 1919.9 && box.h >= 1079.9);
});

test('it never leaves the box, and never leaves a gap it could fill', () => {
    // Smaller than the box: as far as its side.
    near(context.framePictureBox({ zoom: 1, x: 5, y: 5 }, 1600, 1200, 1920, 1080).x, 480);
    near(context.framePictureBox({ zoom: 1, x: -5, y: 5 }, 1600, 1200, 1920, 1080).x, 0);
    // Larger: its edge stops at the box's edge.
    const large = context.framePictureBox({ zoom: 2, x: 5, y: -5 }, 1600, 1200, 1920, 1080);
    near(large.x, 0);
    near(large.y, 1080 - 2160);
});

test('it can be made as small as the part seen everywhere', () => {
    // 16:9 in the middle 4:3 of 16:9.
    near(context.frameLeastZoom(1920, 1080, 16 / 9, 4 / 3, false), 0.75);
    // A 4:3 one is whole there already; without such a part, whole in the box.
    near(context.frameLeastZoom(1600, 1200, 16 / 9, 4 / 3, false), 1);
    near(context.frameLeastZoom(3000, 1000, 3, null, false), 1);
    near(context.frameLeastZoom(800, 800, 1, null, true), 0.7);
});
