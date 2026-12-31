/**
 * A picture in a fixed shape, as for a banner on YouTube: a schema file field with
 * "crop": { "frame": true, "aspectRatio": 1.7778, "maxSize": 1920, "safe": 1.3333, "previews": [...] }.
 *
 * The chosen picture lies behind a box of that shape: drag it to move, the slider zooms. At first it
 * is whole; what it doesn't cover is a blurred copy of it ("fill": "none": left empty, for a logo).
 * "safe": the middle of that shape is seen everywhere, marked. "round": the circle is marked.
 * "previews": [{ "label", "ratio", "width", "round" }]: how it will look in each place.
 *
 * What is in the box is submitted (input.__croppedFile, input.__cropPromise: as image-crop-field.js).
 * The server keeps the same shape: Support\FixedPicture.
 */

/** Where the picture lies in a box of W x H. zoom 1: whole in it; x, y: its centre, from the box's (parts of the box). */
function framePictureBox(state, width, height, W, H) {
    const scale = Math.min(W / width, H / height) * state.zoom;
    const w = width * scale;
    const h = height * scale;
    // It never leaves a gap that it could fill, and never leaves the box.
    const place = (size, room, at) => Math.max(Math.min(0, room - size), Math.min(Math.max(0, room - size), (room - size) / 2 + at * room));
    return { x: place(w, W, state.x), y: place(h, H, state.y), w, h };
}

/** Whole at first; one that has nearly the shape fills it, without thin strips at its sides. */
function frameStart(width, height, ratio) {
    const off = Math.max(width / height / ratio, ratio / (width / height));
    return { zoom: off < 1.03 ? off : 1, x: 0, y: 0 };
}

/** The smallest zoom: whole in the part seen everywhere, or in the circle. */
function frameLeastZoom(width, height, ratio, safe, round) {
    if (round) {
        return 0.7;
    }
    return safe ? Math.min(1, safe / ratio / Math.min(1, width / height / ratio)) : 1;
}

function drawFramedPicture(canvas, image, state, blurred) {
    const W = canvas.width;
    const H = canvas.height;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, W, H);
    if (blurred) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, W, H);
    }
    const box = framePictureBox(state, image.naturalWidth, image.naturalHeight, W, H);
    if (blurred && (box.w < W - 0.5 || box.h < H - 0.5)) {
        // Blurred in every browser: drawn very small, then larger step by step.
        let from = image;
        let size = [image.naturalWidth, image.naturalHeight];
        [24, 96, 384].forEach(width => {
            const step = document.createElement('canvas');
            step.width = width;
            step.height = Math.max(1, Math.round(width * H / W));
            const scale = Math.max(step.width / size[0], step.height / size[1]);
            const paint = step.getContext('2d');
            paint.imageSmoothingQuality = 'high';
            paint.drawImage(from, (step.width - size[0] * scale) / 2, (step.height - size[1] * scale) / 2, size[0] * scale, size[1] * scale);
            from = step;
            size = [step.width, step.height];
        });
        context.drawImage(from, 0, 0, W, H);
    }
    context.drawImage(image, box.x, box.y, box.w, box.h);
}

function attachImageFrame(input, field, container) {
    const crop = field.crop;
    const ratio = Number(crop.aspectRatio) > 0 ? Number(crop.aspectRatio) : 1;
    const maxWidth = Number(crop.maxSize) > 0 ? Number(crop.maxSize) : 1920;
    const blurred = crop.fill !== 'none';
    const safe = Number(crop.safe) > 0 && Number(crop.safe) < ratio ? Number(crop.safe) : null;
    const make = (tag, className, css = '') => {
        const element = document.createElement(tag);
        element.className = className;
        element.style.cssText = css;
        return element;
    };

    const tool = make('div', 'lab-frame d-none mt-2');
    const stage = make('div', 'lab-frame-stage position-relative overflow-hidden rounded border', `max-width: ${ratio > 1.2 ? 640 : 300}px; touch-action: none; user-select: none; cursor: move;`);
    stage.tabIndex = 0;
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', 'The picture in its box. The arrow keys move it.');
    const canvas = make('canvas', 'd-block w-100');
    canvas.width = ratio > 1.2 ? 960 : 600;
    canvas.height = Math.round(canvas.width / ratio);
    stage.appendChild(canvas);

    // Over the picture, never in it: the part seen everywhere, or the circle.
    const mark = (css) => stage.appendChild(make('div', 'position-absolute top-0 h-100', `${css} pointer-events: none;`));
    if (safe) {
        const part = safe / ratio * 100;
        const side = (100 - part) / 2;
        mark(`left: 0; width: ${side}%; background: rgba(255, 255, 255, .45);`);
        mark(`right: 0; width: ${side}%; background: rgba(255, 255, 255, .45);`);
        mark(`left: ${side}%; width: ${part}%; border: 2px solid #3ea6ff;`);
    }
    if (crop.round) {
        mark('left: 0; width: 100%; border-radius: 50%; border: 2px solid #3ea6ff; box-shadow: 0 0 0 9999px rgba(255, 255, 255, .45);');
    }

    const zoomRow = make('label', 'd-flex align-items-center gap-2 small text-body-secondary mt-2', `max-width: ${stage.style.maxWidth};`);
    const zoom = make('input', 'form-range flex-grow-1');
    zoom.type = 'range';
    zoom.step = '0.01';
    const zoomWord = make('span', '');
    zoomWord.textContent = 'Zoom';
    zoomRow.append(zoomWord, zoom);
    const hint = make('div', 'form-text small');
    hint.textContent = 'Drag the picture to move it.' + (safe ? ' The part in the blue frame is seen everywhere.' : crop.round ? ' Round places show what is in the circle.' : '');
    tool.append(stage, zoomRow, hint);

    const previews = (Array.isArray(crop.previews) ? crop.previews : []).map(place => {
        const width = Number(place.width) || 120;
        const shape = Math.min(Number(place.ratio) || ratio, ratio);
        const box = make('figure', 'mb-0 text-center');
        const picture = make('canvas', `${place.round ? 'rounded-circle' : 'rounded'} border`, `width: ${width}px; max-width: 100%; aspect-ratio: ${shape};`);
        picture.width = width * 2;
        picture.height = Math.round(width * 2 / shape);
        const label = make('figcaption', 'small text-body-secondary mt-1');
        label.textContent = place.label || '';
        box.append(picture, label);
        return { box, picture, shape };
    });
    if (previews.length) {
        const title = make('div', 'fw-semibold small mt-3 mb-2');
        title.textContent = 'How it will look';
        const row = make('div', 'd-flex flex-wrap align-items-end gap-3');
        previews.forEach(({ box }) => row.appendChild(box));
        tool.append(title, row);
    }
    container.appendChild(tool);

    let image = null;
    let state = { zoom: 1, x: 0, y: 0 };
    let turn = 0;
    let ready = null;

    function draw() {
        drawFramedPicture(canvas, image, state, blurred);
        previews.forEach(({ picture, shape }) => {
            const width = canvas.height * shape;
            picture.getContext('2d').drawImage(canvas, (canvas.width - width) / 2, 0, width, canvas.height, 0, 0, picture.width, picture.height);
        });
    }

    /** The picture as it is sent; the submit waits for it. */
    function render() {
        const mine = ++turn;
        input.__cropPromise = new Promise(resolve => {
            setTimeout(() => {
                if (mine !== turn) {
                    resolve(input.__cropPromise);
                    return;
                }
                const out = document.createElement('canvas');
                // Its own size, no larger than needed.
                const own = image.naturalWidth / framePictureBox(state, image.naturalWidth, image.naturalHeight, 1, 1 / ratio).w;
                out.width = Math.max(300, Math.min(maxWidth, Math.round(own)));
                out.height = Math.round(out.width / ratio);
                drawFramedPicture(out, image, state, blurred);
                const type = blurred ? 'image/jpeg' : 'image/png';
                out.toBlob(blob => {
                    if (mine === turn) {
                        const name = (input.__originalName || 'image').replace(/\.[^.]+$/, '');
                        input.__croppedFile = blob ? new File([blob], `${name}.${blurred ? 'jpg' : 'png'}`, { type }) : null;
                    }
                    resolve(input.__croppedFile);
                }, type, 0.9);
            }, 0);
        });
        if (ready) {
            input.__cropPromise.then(ready);
            ready = null;
        }
    }

    let drag = null;
    stage.addEventListener('pointerdown', event => {
        event.preventDefault();
        drag = { x: event.clientX, y: event.clientY, from: { ...state } };
        stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', event => {
        if (drag) {
            move(drag.from.x + (event.clientX - drag.x) / stage.clientWidth, drag.from.y + (event.clientY - drag.y) / stage.clientHeight);
        }
    });
    ['pointerup', 'pointercancel'].forEach(name => stage.addEventListener(name, () => {
        if (drag) {
            drag = null;
            render();
        }
    }));
    stage.addEventListener('keydown', event => {
        const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[event.key];
        if (step) {
            event.preventDefault();
            move(state.x + step[0], state.y + step[1]);
            render();
        }
    });
    zoom.addEventListener('input', () => {
        state.zoom = Number(zoom.value);
        move(state.x, state.y);
    });
    zoom.addEventListener('change', render);

    /** To there, or as far as it goes. */
    function move(x, y) {
        const box = framePictureBox({ zoom: state.zoom, x, y }, image.naturalWidth, image.naturalHeight, 1, 1 / ratio);
        state.x = box.x - (1 - box.w) / 2;
        state.y = (box.y - (1 / ratio - box.h) / 2) * ratio;
        draw();
    }

    input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        input.__croppedFile = null;
        input.__cropPromise = null;
        if (ready) {
            ready(null);
            ready = null;
        }
        turn++;
        tool.classList.add('d-none');
        if (!file || !file.type.startsWith('image/')) {
            return;
        }
        input.__originalName = file.name;
        const mine = turn;
        // Sent before the box is ready: the submit waits for it.
        input.__cropPromise = new Promise(resolve => { ready = resolve; });
        const opened = new Image();
        opened.onload = () => {
            if (mine !== turn) {
                return;
            }
            image = opened;
            state = frameStart(image.naturalWidth, image.naturalHeight, ratio);
            zoom.min = String(frameLeastZoom(image.naturalWidth, image.naturalHeight, ratio, safe, crop.round));
            zoom.max = String(3 * Math.max(image.naturalWidth / image.naturalHeight / ratio, ratio * image.naturalHeight / image.naturalWidth));
            zoom.value = String(state.zoom);
            tool.classList.remove('d-none');
            draw();
            render();
        };
        // Not a picture this browser can read: sent as it is, the server says so.
        opened.onerror = () => {
            if (mine === turn && ready) {
                ready(null);
                ready = null;
            }
        };
        const reader = new FileReader();
        reader.onload = () => { opened.src = reader.result; };
        reader.onerror = opened.onerror;
        reader.readAsDataURL(file);
    });
}
