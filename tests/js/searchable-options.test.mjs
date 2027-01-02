/** "searchable": true on a group of checkboxes: a search box over a long list of choices. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { El, page } from './page.mjs';

/** page.mjs finds elements by their name; the options are looked up by their tag. */
class Box extends El {
    constructor(tag) {
        super(tag);
        this.style = {};
        this.checked = false;
    }

    querySelector(selector) {
        return selector === 'input' ? this.all().find((el) => el.tagName === 'INPUT') ?? null : super.querySelector(selector);
    }
}

/** The list as the form builds it: each person a checkbox, a label and a hint. */
function list(people) {
    const { context } = page(['form/form-block-builder.js']);
    context.document.createElement = (tag) => new Box(tag);
    const options = new Box('div');
    options.append(...people.map(([name, hint, checked = false]) => {
        const [option, input, label, line] = ['div', 'input', 'label', 'div'].map((tag) => new Box(tag));
        Object.assign(input, { checked });
        label.textContent = name;
        line.textContent = hint;
        option.append(input, label, line);
        return option;
    }));
    const field = new Box('div');
    context.addSearchableOptions({ id: 'people', label: 'People' }, options, field);
    const [bar, box] = field.children;
    const [search, count] = bar.children;
    const rows = box.children.slice(0, -1);

    return {
        search,
        count: () => count.textContent,
        names: () => rows.filter((row) => !row.classList.contains('d-none')).map((row) => row.children[1].textContent),
        nothing: () => !box.children.at(-1).classList.contains('d-none') && box.children.at(-1).textContent,
        find(words) {
            search.value = words;
            return fire(search, 'input');
        },
        tick(name) {
            rows.find((row) => row.children[1].textContent === name).children[0].checked = true;
            fire(box, 'change');
        },
    };
}

/** What a listener did with the event. */
function fire(element, type, more = {}) {
    const did = { stopped: false, prevented: false };
    (element.listeners[type] ?? []).forEach((callback) => callback({ type, ...more, stopPropagation() { did.stopped = true; }, preventDefault() { did.prevented = true; } }));
    return did;
}

const people = [['Asha Roy', 'asha@example.test · +91 9800000002'], ['Rahul Sen', 'rahul@example.test', true], ['Bina Roy', 'bina@example.test']];

test('a search looks in the label and the hint, for every word of it', () => {
    const { find, names, nothing } = list(people);
    assert.deepEqual(names(), ['Asha Roy', 'Rahul Sen', 'Bina Roy']);
    assert.equal(nothing(), false);
    for (const [words, found] of [['roy', ['Asha Roy', 'Bina Roy']], ['RAHUL@', ['Rahul Sen']], ['9800000002', ['Asha Roy']], ['  roy  bina ', ['Bina Roy']]]) {
        find(words);
        assert.deepEqual(names(), found, words);
        assert.equal(nothing(), false, words);
    }
    find('nobody');
    assert.deepEqual(names(), []);
    assert.equal(nothing(), 'Nothing found.');
    find('');
    assert.equal(names().length, 3);
    assert.equal(nothing(), false);
});

test('what is ticked is counted, and stays ticked while the search hides it', () => {
    const { find, tick, names, count } = list(people);
    assert.equal(count(), '1 of 3 chosen');
    find('asha');
    tick('Asha Roy');
    assert.equal(count(), '2 of 3 chosen');
    find('bina');
    assert.deepEqual(names(), ['Bina Roy']);
    assert.equal(count(), '2 of 3 chosen');
});

test('the search box is no part of the form: the form hears nothing of it, and Enter does not send it', () => {
    const { search, find } = list(people);
    assert.equal(search.name, '');
    assert.equal(find('roy').stopped, true);
    assert.equal(fire(search, 'change').stopped, true);
    assert.equal(fire(search, 'keydown', { key: 'Enter' }).prevented, true);
    assert.equal(fire(search, 'keydown', { key: 'a' }).prevented, false);
});
