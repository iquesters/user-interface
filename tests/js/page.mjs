/**
 * The form scripts in Node, without a browser: just enough of a page (elements, events, selects)
 * to run the real files and watch what they do. `node --test` has no other dependency.
 */
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

export class El {
    constructor(tag) {
        Object.assign(this, { tagName: tag.toUpperCase(), children: [], parentElement: null, listeners: {}, attributes: {}, dataset: {}, className: '', id: '', name: '', disabled: false, selected: false, page: false });
        this.text = '';
        this.typed = '';
    }

    get classList() {
        const all = () => this.className.split(/\s+/).filter(Boolean);
        const set = (names) => { this.className = [...new Set(names)].join(' '); };
        return {
            add: (...names) => set([...all(), ...names]),
            remove: (...names) => set(all().filter((n) => !names.includes(n))),
            contains: (name) => all().includes(name),
            toggle: (name, on = !all().includes(name)) => set(on ? [...all(), name] : all().filter((n) => n !== name)),
        };
    }

    get options() { return this.children.filter((c) => c.tagName === 'OPTION'); }

    get value() {
        if (this.tagName !== 'SELECT') return this.typed;
        return (this.options.filter((o) => o.selected).at(-1) ?? this.options[0])?.typed ?? '';
    }

    set value(value) {
        if (this.tagName !== 'SELECT') this.typed = String(value ?? '');
        else this.options.forEach((o) => { o.selected = o.typed === String(value); });
    }

    get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }

    set textContent(text) {
        this.children = [];
        this.text = String(text);
    }

    get isConnected() { return this.page || Boolean(this.parentElement?.isConnected); }

    append(...nodes) { nodes.forEach((n) => { n.remove(); n.parentElement = this; this.children.push(n); }); }

    appendChild(node) { this.append(node); return node; }

    after(...nodes) {
        const list = this.parentElement.children;
        nodes.forEach((n, i) => { n.parentElement = this.parentElement; list.splice(list.indexOf(this) + 1 + i, 0, n); });
    }

    replaceWith(node) {
        const list = this.parentElement.children;
        list[list.indexOf(this)] = node;
        node.parentElement = this.parentElement;
        this.parentElement = null;
    }

    remove() {
        if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
        this.parentElement = null;
    }

    setAttribute(name, value) { this.attributes[name] = String(value); }

    closest(selector) {
        const fits = (el) => (selector === 'form' ? el.tagName === 'FORM' : false);
        for (let el = this; el; el = el.parentElement) if (fits(el)) return el;
        return null;
    }

    all() { return this.children.flatMap((c) => [c, ...c.all()]); }

    querySelectorAll(selector) {
        const names = [...selector.matchAll(/\[name="([^"]+)"\]/g)].map((match) => match[1]);
        return this.all().filter((el) => names.includes(el.name));
    }

    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }

    addEventListener(type, callback) { (this.listeners[type] ??= []).push(callback); }

    fire(type) { (this.listeners[type] ?? []).forEach((callback) => callback({ type, target: this, preventDefault() {} })); }

    focus() {}
}

/** The scripts (paths under public/js) on a page with a form; `globals` are the page's own. */
export function page(scripts, globals = {}) {
    const form = new El('form');
    form.page = true;
    const document = new El('document');
    document.createElement = (tag) => new El(tag);
    document.dispatchEvent = (event) => (document.listeners[event.type] ?? []).forEach((callback) => callback(event));
    const context = createContext({
        document, URL, CustomEvent, console,
        CSS: { escape: String },
        SUFFIX: { FIELD: '-field', CONTAINER: '-container' },
        location: { origin: 'https://host.test' },
        // Countdowns and watchers stand still: a test fires the events itself.
        setTimeout: (callback, wait) => (wait ? 0 : setTimeout(callback, 0)),
        setInterval: () => 0,
        clearInterval() {},
        ...globals,
    });
    context.window = context;
    scripts.forEach((path) => runInContext(readFileSync(new URL(`../../public/js/${path}`, import.meta.url), 'utf8'), context, { filename: path }));

    return { context, form };
}

/** Let the promises and zero-second timers that are ready run. */
export const settle = () => new Promise((done) => { setTimeout(done, 10); });

export const answer = (body, ok = true) => ({ ok, status: ok ? 200 : 422, json: async () => body });
