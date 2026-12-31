/** The crop box of a fixed shape: where the picture lies in it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page } from './page.mjs';

const { context } = page(['form/image-frame-field.js'], {});
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('a picture fills the box, its middle in the middle', () => {
    // 4:3 in 16:9: as wide as the box, the same cut above and below.
    const box = context.framePictureBox({ zoom: 1, x: 0, y: 0 }, 1600, 1200, 1920, 1080);
    near(box.w, 1920);
    near(box.h, 1440);
    near(box.x, 0);
    near(box.y, -180);
    // In the box's own shape: all of it.
    const whole = context.framePictureBox({ zoom: 1, x: 0, y: 0 }, 1920, 1080, 1920, 1080);
    near(whole.x, 0);
    near(whole.y, 0);
    near(whole.w, 1920);
    near(whole.h, 1080);
});

test('wherever it is moved, no edge of it comes inside the box', () => {
    for (const [width, height] of [[1600, 1200], [3000, 500], [400, 1600]]) {
        for (const at of [-5, -0.1, 0, 0.1, 5]) {
            for (const zoom of [1, 1.7, 4]) {
                const box = context.framePictureBox({ zoom, x: at, y: -at }, width, height, 1920, 1080);
                assert.ok(box.x <= 0.01 && box.y <= 0.01 && box.x + box.w >= 1919.99 && box.y + box.h >= 1079.99, JSON.stringify([width, height, at, zoom, box]));
            }
        }
    }
});
