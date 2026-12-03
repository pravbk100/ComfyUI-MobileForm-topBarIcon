// @ts-check

/** @import {ComfyUIGraphNode, ComfyUIGraphWidget} from "./types" */

// @ts-ignore
import { app } from "../../scripts/app.js";

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphNode} node 
 * @param {Map<string, number>} text_heights 
 * @param {HTMLDivElement} body_elem 
 * @returns {boolean}
 */
export function createWidgetFromNode(elem, node, text_heights, body_elem) {
    elem.classList.add("comfy-mobile-form-widget");
    
    switch(node.type) {
        case 'PrimitiveNode': {
            if(!Array.isArray(node.widgets)) return false;

            for(const widget of node.widgets) {
                if(widget.name === 'value') {
                    addField(elem, node.title, widget, text_heights, body_elem);
                    return true;
                }
            }

            break;
        }
        case 'Note': {
            if(!Array.isArray(node.widgets)) return false;

            for(const widget of node.widgets) {
                if(widget.type === 'customtext') {
                    addTextNote(elem, widget, text_heights, body_elem);
                    return true;
                }
            }
            break;
        }
        default: {
            if(!Array.isArray(node.widgets)) return false;

            // Widgets fed by a link have no control to edit.
            const widgets = node.widgets.filter((widget) => !widget.hidden);
            const collapsible = widgets.length >= 3;

            if(collapsible) {
                addTitle(elem, node.title);
            }

            const group_elem = document.createElement('div');
            group_elem.classList.add("comfy-mobile-form-group");
            elem.appendChild(group_elem);

            if(widgets.length === 1) {
                addField(group_elem, node.title, widgets[0], text_heights, body_elem);
            } else {
                for(const widget of widgets) {
                    // A collapsed card has no visible title, so its value row keeps no label.
                    const title = widget.name !== 'value' ? widget.name : (collapsible ? null : node.title);
                    addField(group_elem, title, widget, text_heights, body_elem);
                }
            }

            if(collapsible) {
                let opened = false;
                group_elem.classList.add("comfy-mobile-form-hidden");
    
                const toggle_button = document.createElement('button');
                toggle_button.textContent = "Expand";
                toggle_button.addEventListener('click', () => {
                    opened = !opened;
                    toggle_button.textContent = opened ? "Close" : "Expand";
    
                    if(opened) {
                        group_elem.classList.remove("comfy-mobile-form-hidden");
                        // The card had no layout to measure its names against while closed.
                        fitLabels(group_elem);
                    } else {
                        group_elem.classList.add("comfy-mobile-form-hidden");
                    }
                });
    
                elem.appendChild(toggle_button);
            }

            return true;
        }
    }

    return false;
}

/**
 * One widget with its label. Label and control share a line, except for multi-line
 * text controls, which stack the label above the control.
 * @param {HTMLDivElement} elem 
 * @param {string?} title 
 * @param {ComfyUIGraphWidget} widget 
 * @param {Map<string, number>} text_heights 
 * @param {HTMLDivElement} body_elem 
 */
function addField(elem, title, widget, text_heights, body_elem) {
    const field_elem = document.createElement('div');
    field_elem.classList.add("comfy-mobile-form-field");
    // A multi-line control has its label on a line of its own, where it always fits.
    if(title) addTitle(field_elem, title, widget.type !== 'customtext');
    elem.appendChild(field_elem);

    addWidget(field_elem, widget, text_heights, body_elem);
}

/**
 * @param {HTMLDivElement} elem 
 * @param {string} title 
 * @param {boolean} truncate whether the name has to share its line with a value box
 */
export function addTitle(elem, title, truncate = false) {
    const label_elem = document.createElement('label');
    elem.appendChild(label_elem);
    label_elem.textContent = title;

    if(!truncate) return;

    // The line cannot be measured before the form has layout, so the short name is kept
    // on the label until fitLabels() decides whether the full one has room.
    label_elem.dataset.shortName = shortName(title);
}

/**
 * Drops every label whose line is too narrow to hold its full name to its short name.
 * Needs layout, so it has to run once the form is on screen.
 * @param {HTMLElement} root_elem 
 */
export function fitLabels(root_elem) {
    for(const label of root_elem.querySelectorAll('[data-short-name]')) {
        // No layout to measure, because the form or the card around the label is closed.
        // Its full name stays, and the next fitLabels() on this card settles it.
        if(label.clientWidth === 0) continue;
        if(label.scrollWidth <= label.clientWidth) continue;
        showShortName(/** @type {HTMLLabelElement} */ (label));
    }
}

/**
 * @param {HTMLLabelElement} label_elem 
 */
function showShortName(label_elem) {
    const name = label_elem.textContent ?? '';
    label_elem.textContent = label_elem.dataset.shortName;
    label_elem.removeAttribute('data-short-name');

    // Hover shows the full name through the title attribute; a tap shows the same thing
    // in a popup, since touch screens have no hover.
    label_elem.title = name;
    label_elem.addEventListener('click', () => showFullName(label_elem, name));
}

/**
 * One word of a name, with ".." when something was dropped.
 * @param {string} title 
 * @returns {string}
 */
function shortName(title) {
    // A dotted widget name such as "resize_type.width" names a field of another widget,
    // so its last part is the word that tells the fields apart.
    if(title.includes('.')) return `${title.split('.').at(-1)}..`;

    const name = title.trim();
    const [word] = name.split(/\s+/);
    if(word.length === name.length) {
        // One long word with its own separators: "control_after_generate" -> "control..".
        const head = word.split(/[\/_]/)[0];
        return head.length === word.length ? name : `${head}..`;
    }
    return `${word}..`;
}

/**
 * @param {HTMLLabelElement} label_elem 
 * @param {string} name 
 */
function showFullName(label_elem, name) {
    const root_elem = label_elem.closest('.comfy-mobile-form');
    root_elem.querySelector('.comfy-mobile-form-name-tip')?.remove();

    const tip_elem = document.createElement('div');
    tip_elem.className = 'comfy-mobile-form-name-tip';
    tip_elem.textContent = name;
    root_elem.appendChild(tip_elem);

    const rect = label_elem.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, innerWidth - tip_elem.offsetWidth - 8));
    const below = rect.bottom + 4 + tip_elem.offsetHeight;
    tip_elem.style.left = `${left}px`;
    // A label at the bottom of the screen gets its popup above instead of below.
    tip_elem.style.top = `${below > innerHeight ? rect.top - tip_elem.offsetHeight - 4 : below}px`;

    setTimeout(() => tip_elem.remove(), 2000);
}

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphWidget} widget 
 */
export function addWidget(elem, widget, text_heights, body_elem) {
    switch(widget.type) {
        case 'combo': isBooleanCombo(widget) ? addToggleWidget(elem, widget) : addComboWidget(elem, widget); break;
        case 'number': addNumberWidget(elem, widget); break;
        case 'customtext': addCustomTextWidget(elem, widget, text_heights, body_elem); break;
        case 'toggle': addToggleWidget(elem, widget); break;
        case 'color': addColorWidget(elem, widget); break;
        default: console.warn("[MobileForm]", "Unknown widget:", widget);
    }
}

/**
 * Some BOOLEAN inputs come in as a combo of the two strings "true" and "false".
 * @param {ComfyUIGraphWidget} widget 
 */
function isBooleanCombo(widget) {
    const values = widget.options?.values;
    return values?.length === 2 && values.every((value) => value === 'true' || value === 'false');
}

/**
 * Writes the value back through the widget itself so node callbacks run and the
 * canvas widget is redrawn instead of left showing the old value.
 * @param {ComfyUIGraphWidget} widget 
 * @param {any} value 
 */
function setWidgetValue(widget, value) {
    widget.setValue(value, { node: widget.node, canvas: app.canvas });
    widget.node.setDirtyCanvas(true, true);
}

/**
 * @param {HTMLDivElement} elem 
 * @param {{type: 'combo', value: string, options: {values: string[]}}} widget 
 */
export function addComboWidget(elem, widget) {
    const select_elem = document.createElement('select');
    select_elem.replaceChildren(...widget.options.values.map((value) => {
        const option_elem = document.createElement('option');
        option_elem.value = value;
        option_elem.textContent = value;
        return option_elem;
    }));

    select_elem.value = widget.value;

    elem.appendChild(select_elem);

    select_elem.addEventListener('change', () => {
        setWidgetValue(widget, select_elem.value);
    })
}

/**
 * @param {HTMLDivElement} elem 
 * @param {{type: 'number', value: number}} widget 
 */
export function addNumberWidget(elem, widget) {
    const input_elem = document.createElement('input');
    input_elem.type = 'number';
    input_elem.value = `${widget.value}`;
    elem.appendChild(input_elem);

    input_elem.addEventListener('input', () => {
        // "" and "-" are half typed numbers, writing them would put NaN in the graph.
        const value = Number(input_elem.value);
        if(input_elem.value !== '' && Number.isFinite(value)) {
            setWidgetValue(widget, value);
        }
    });
}

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphWidget} widget 
 */
export function addToggleWidget(elem, widget) {
    const as_string = widget.type === 'combo';
    const is_on = () => as_string ? widget.value === 'true' : !!widget.value;

    const button_elem = document.createElement('button');
    button_elem.type = 'button';
    button_elem.className = 'comfy-mobile-form-toggle';
    button_elem.setAttribute('role', 'switch');
    button_elem.setAttribute('aria-label', widget.name);

    const track_elem = document.createElement('span');
    track_elem.className = 'comfy-mobile-form-toggle-track';

    const label_elem = document.createElement('span');
    button_elem.append(track_elem, label_elem);

    const draw = () => {
        const on = is_on();
        button_elem.classList.toggle('comfy-mobile-form-toggle-on', on);
        button_elem.setAttribute('aria-checked', `${on}`);
        label_elem.textContent = on ? (widget.options?.on || 'true') : (widget.options?.off || 'false');
    };
    draw();

    button_elem.addEventListener('click', () => {
        setWidgetValue(widget, as_string ? (is_on() ? 'false' : 'true') : !is_on());
        draw();
    });

    elem.appendChild(button_elem);
}

/**
 * Same conversion the canvas color widget uses, so an out of range or fractional
 * int shows the color the node is already drawing instead of falling back to black.
 * @param {number} value 
 */
function intToHex(value) {
    const clamped = Number.isFinite(value) ? Math.max(0, Math.min(0xffffff, Math.round(value))) : 0;
    return `#${clamped.toString(16).padStart(6, '0')}`;
}

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphWidget} widget 
 */
export function addColorWidget(elem, widget) {
    const as_number = typeof widget.value === 'number';

    const input_elem = document.createElement('input');
    input_elem.type = 'color';
    input_elem.value = as_number ? intToHex(widget.value) : (widget.value || '#000000');
    elem.appendChild(input_elem);

    input_elem.addEventListener('change', () => {
        setWidgetValue(widget, as_number ? parseInt(input_elem.value.slice(1), 16) : input_elem.value);
    });
}

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphWidget} widget 
 * @param {Map<string, number>} text_heights 
 * @param {HTMLDivElement} body_elem 
 */
export function addCustomTextWidget(elem, widget, text_heights, body_elem) {
    elem.classList.add('comfy-mobile-form-field-text');

    const textarea_elem = document.createElement('textarea');
    textarea_elem.value = widget.value;
    elem.appendChild(textarea_elem);
    addTextResize(elem, textarea_elem, widget, text_heights, body_elem);

    // Commit while typing: the form is rebuilt from widget values, so a value that is
    // only committed on change is lost when the form rebuilds or closes while focused.
    textarea_elem.addEventListener('input', () => {
        setWidgetValue(widget, textarea_elem.value);
    });
}

/**
 * @param {HTMLDivElement} elem 
 * @param {ComfyUIGraphWidget} widget 
 * @param {Map<string, number>} text_heights 
 * @param {HTMLDivElement} body_elem 
 */
export function addTextNote(elem, widget, text_heights, body_elem) {
    const text_elem = document.createElement('span');
    text_elem.className = 'comfy-mobile-form-note';
    text_elem.textContent = widget.value;
    elem.appendChild(text_elem);
    addTextResize(elem, text_elem, widget, text_heights, body_elem);
}

/**
 * Bottom handle that drags a multi-line text control taller or shorter. Heights are kept
 * in a session map so rebuilding the form keeps what the user made it.
 * @param {HTMLElement} elem 
 * @param {HTMLElement} target 
 * @param {ComfyUIGraphWidget} widget 
 * @param {Map<string, number>} text_heights 
 * @param {HTMLElement} body_elem 
 */
function addTextResize(elem, target, widget, text_heights, body_elem) {
    const key = `${widget.node.id}:${widget.name}`;
    const saved_height = text_heights.get(key);
    if(saved_height) target.style.height = `${saved_height}px`;

    const handle_elem = document.createElement('div');
    handle_elem.className = 'comfy-mobile-form-resize';
    handle_elem.setAttribute('aria-hidden', 'true');
    elem.appendChild(handle_elem);

    let pointer_id = null;
    let start_y = 0, start_height = 0, min_height = 0;

    handle_elem.addEventListener('pointerdown', (event) => {
        pointer_id = event.pointerId;
        start_y = event.clientY;
        start_height = target.getBoundingClientRect().height;
        min_height = parseFloat(getComputedStyle(target).minHeight);
        handle_elem.setPointerCapture(pointer_id);
        // Stops the browser from starting a text selection or a pan from the handle.
        event.preventDefault();
    });

    handle_elem.addEventListener('pointermove', (event) => {
        if(event.pointerId !== pointer_id) return;

        // The control and the handle below it must stay inside the visible form body.
        const body_rect = body_elem.getBoundingClientRect();
        const target_rect = target.getBoundingClientRect();
        const below_handle = handle_elem.getBoundingClientRect().bottom - target_rect.bottom;
        const max_height = Math.min(body_rect.height, body_rect.bottom - target_rect.top - below_handle);
        const height = Math.max(min_height, Math.min(max_height, start_height + event.clientY - start_y));

        target.style.height = `${height}px`;
        text_heights.set(key, height);
    });

    for(const type of ['pointerup', 'pointercancel']) {
        handle_elem.addEventListener(type, (event) => {
            if(event.pointerId === pointer_id) pointer_id = null;
        });
    }
}
