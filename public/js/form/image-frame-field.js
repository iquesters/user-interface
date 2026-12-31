/**
 * A picture in a fixed shape, as for a banner on YouTube: a schema file field with
 * "crop": { "frame": true, "aspectRatio": 1.7778, "maxSize": 1920, "safe": 1.3333, "previews": [...] }.
 *
 * The chosen picture lies behind a box of that shape and always fills it: drag it to choose what
 * is seen, the slider makes it larger. "safe": the middle of that shape is seen everywhere, marked.
 * "round": the circle is marked. "previews": [{ "label", "ratio", "width", "round" }]: how it will
 * look in each place. "transparent": a logo, sent as PNG.
 *
 * What is in the box is submitted (input.__croppedFile, input.__cropPromise: as image-crop-field.js).
 */

/** Where the picture lies in a box of W x H. zoom 1: it just fills it; x, y: its centre, from the box's (parts of the box). */
function framePictureBox(state, width, height, W, H) {
    const scale = Math.max(W / width, H / height) * state.zoom;
    const w = width * scale;
    const h = height * scale;
    // Its edges never come inside the box.
    const place = (size, room, at) => Math.max(room - size, Math.min(0, (room - size) / 2 + at * room));
    return { x: place(w, W, state.x), y: place(h, H, state.y), w, h };
}

function drawFramedPicture(canvas, image, state, transparent) {
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!transparent) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const box = framePictureBox(state, image.naturalWidth, image.naturalHeight, canvas.width, canvas.height);
    context.drawImage(image, box.x, box.y, box.w, box.h);
}

function attachImageFrame(input, field, container) {
    const crop = field.crop;
    const ratio = Number(crop.aspectRatio) > 0 ? Number(crop.aspectRatio) : 1;
    const maxWidth = Number(crop.maxSize) > 0 ? Number(crop.maxSize) : 1920;
    const transparent = crop.transparent === true;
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
        drawFramedPicture(canvas, image, state, transparent);
        previews.forEach(({ picture, shape }) => {
            const width = canvas.height * shape;
            const paint = picture.getContext('2d');
            // A logo's empty parts: not what was there before.
            paint.clearRect(0, 0, picture.width, picture.height);
            paint.drawImage(canvas, (canvas.width - width) / 2, 0, width, canvas.height, 0, 0, picture.width, picture.height);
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
                drawFramedPicture(out, image, state, transparent);
                const type = transparent ? 'image/png' : 'image/jpeg';
                out.toBlob(blob => {
                    if (mine === turn) {
                        const name = (input.__originalName || 'image').replace(/\.[^.]+$/, '');
                        input.__croppedFile = blob ? new File([blob], `${name}.${transparent ? 'png' : 'jpg'}`, { type }) : null;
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
            state = { zoom: 1, x: 0, y: 0 };
            zoom.min = '1';
            zoom.max = '4';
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
