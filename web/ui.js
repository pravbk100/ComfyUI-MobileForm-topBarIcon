// @ts-check

import { createWidgetFromNode, fitLabels } from "./widget.js";
import { MobileFormImageFeed } from "./imagefeed.js";

/** @import {ComfyUIApp, ComfyUIGraph, ComfyUIGraphGroup, ComfyUIGraphNode} from "./types.d.ts" */
/** @import {OutputImage} from "./imagefeed.js" */

export const PHONE_ICON_CLASS = "mobileform-phone-icon";

/** Where the user parked the floating Run button. */
const RUN_POSITION_KEY = "ComfyUI-MobileForm.RunPosition";

// Keeps the floating Run button clear of the screen edges.
const RUN_EDGE = 8;

export class MobileFormUI {
    /** @type {ComfyUIApp} */
    #app;

    /** @type {HTMLDivElement} */
    #elem;

    /** @type {HTMLDivElement} */
    #body_elem;

    /** @type {HTMLDivElement} */
    #progress_elem;

    /** @type {HTMLDivElement} */
    #run_float_elem;

    /** @type {boolean} */
    #visible = false;
    get visible() { return this.#visible; }

    /** Dragged text control heights, keyed by node id and widget name. @type {Map<string, number>} */
    #text_heights = new Map();

    /** @type {MobileFormImageFeed} */
    #images;

    /**
     * @param {ComfyUIApp} app 
     * @param {HTMLDivElement} elem 
     */
    constructor(app, elem) {
        this.#app = app;
        this.#elem = elem;

        elem.classList.add("comfy-mobile-form");

        this.#progress_elem = document.createElement("div");
        this.#progress_elem.className = "comfy-mobile-form-progress comfy-mobile-form-hidden";
        elem.appendChild(this.#progress_elem);

        this.#body_elem = document.createElement("div");
        this.#body_elem.className = "comfy-mobile-form-body";
        elem.appendChild(this.#body_elem);

        this.#images = new MobileFormImageFeed(elem);

        this.#add_run_float(elem);

        elem.classList.add("comfy-mobile-form-hidden");
    }

    /**
     * Floating Run button with a six dot handle and the back to graph button. Only the
     * handle drags the cluster, so grabbing it never queues a prompt, and the back button
     * rides along wherever the Run button is parked.
     * @param {HTMLDivElement} elem 
     */
    #add_run_float(elem) {
        const float_elem = document.createElement("div");
        float_elem.className = "comfy-mobile-form-run-float";

        const handle_elem = document.createElement("button");
        handle_elem.type = "button";
        handle_elem.className = "comfy-mobile-form-run-handle";
        handle_elem.title = "Move Run";
        handle_elem.setAttribute("aria-label", "Move Run button");

        const run_button = document.createElement("button");
        run_button.className = "comfyui-button comfy-mobile-form-run";
        run_button.innerText = "Run";
        run_button.onclick = () => this.#app.queuePrompt(0, 1);

        const back_button = document.createElement("button");
        back_button.className = `comfyui-button ${PHONE_ICON_CLASS}`;
        back_button.title = "Back to graph";
        back_button.onclick = () => this.toggleVisible();

        float_elem.append(handle_elem, run_button, back_button);
        elem.appendChild(float_elem);
        this.#run_float_elem = float_elem;

        const saved = localStorage.getItem(RUN_POSITION_KEY)?.split(",").map(Number);
        if(saved?.length === 2 && saved.every((value) => Number.isFinite(value))) {
            this.#place_run_button(saved[0], saved[1]);
        }

        let pointer_id = null, offset_x = 0, offset_y = 0;

        handle_elem.addEventListener("pointerdown", (event) => {
            pointer_id = event.pointerId;
            const rect = float_elem.getBoundingClientRect();
            offset_x = event.clientX - rect.left;
            offset_y = event.clientY - rect.top;
            handle_elem.setPointerCapture(pointer_id);
            // The drag owns the gesture: no panning, no text selection.
            event.preventDefault();
        });

        handle_elem.addEventListener("pointermove", (event) => {
            if(event.pointerId !== pointer_id) return;
            this.#place_run_button(event.clientX - offset_x, event.clientY - offset_y);
        });

        for(const type of ["pointerup", "pointercancel"]) {
            handle_elem.addEventListener(type, (event) => {
                if(event.pointerId !== pointer_id) return;

                pointer_id = null;
                const rect = float_elem.getBoundingClientRect();
                localStorage.setItem(RUN_POSITION_KEY, `${rect.left},${rect.top}`);
            });
        }

        // Screen rotation or a resize could leave the button off screen.
        window.addEventListener("resize", () => {
            const rect = float_elem.getBoundingClientRect();
            this.#place_run_button(rect.left, rect.top);
        });
    }

    /** Places a never dragged Run button in the top right corner, once the form has layout. */
    #place_default_run_button() {
        if(this.#run_float_elem.style.left) return;

        this.#place_run_button(innerWidth - this.#run_float_elem.offsetWidth - RUN_EDGE, RUN_EDGE);
    }

    /**
     * @param {number} left 
     * @param {number} top 
     */
    #place_run_button(left, top) {
        // Clamp inside the viewport so the button can always be dragged back.
        left = Math.min(Math.max(RUN_EDGE, left), innerWidth - this.#run_float_elem.offsetWidth - RUN_EDGE);
        top = Math.min(Math.max(RUN_EDGE, top), innerHeight - this.#run_float_elem.offsetHeight - RUN_EDGE);

        this.#run_float_elem.style.left = `${left}px`;
        this.#run_float_elem.style.top = `${top}px`;
    }

    /**
     * @param {OutputImage[]} images 
     */
    addImages(images) {
        this.#images.add(images);
    }

    /**
     * The real ComfyUI progress bar sits in the top bar this form covers, so the form
     * draws its own along the top edge instead.
     * @param {number} fraction 
     */
    setProgress(fraction) {
        this.#progress_elem.classList.toggle("comfy-mobile-form-hidden", !(fraction > 0 && fraction < 1));
        this.#progress_elem.style.width = `${Math.min(Math.max(fraction, 0), 1) * 100}%`;
    }

    /**
     * Closes the full size image viewer if it is open.
     * @returns {boolean} whether an overlay was closed
     */
    closeViewer() {
        return this.#images.closeViewer();
    }

    toggleVisible() {
        this.#visible = !this.#visible;
        if(this.#visible) {
            this.#elem.classList.remove("comfy-mobile-form-hidden");
            this.#place_default_run_button();

            // Maybe find a smarter way...?
            this.setGraph(this.#app.graph);
        } else {
            this.closeViewer();
            this.#elem.classList.add("comfy-mobile-form-hidden");
        }
    }

    /**
     * @param {ComfyUIGraph} graph 
     */
    setGraph(graph) {
        const group = graph._groups.filter((g) => g.title?.match(/^\s*mobile\s*(?:form|ui)\s*$/i))[0];
        const nodes = group ? orderNodesForForm(graph._nodes.filter((n) => isGroupContainingNode(group, n))) : [];

        const scroll_top = this.#body_elem.scrollTop;

        // One wrapping container: the form packs short controls side by side and breaks
        // them onto the next line when the screen runs out of room.
        const fields_elem = document.createElement('div');
        fields_elem.classList.add("comfy-mobile-form-fields");
        fields_elem.replaceChildren(...nodes.map((graph_node) => {
            const elem = document.createElement('div');
            if(!createWidgetFromNode(elem, graph_node, this.#text_heights, this.#body_elem)) return null;

            // Subgraphs, multi-line text and notes want the whole line, short controls share one.
            if(isSubgraphNode(graph_node)) elem.classList.add("comfy-mobile-form-widget-full");
            else elem.classList.toggle("comfy-mobile-form-widget-wide", elem.querySelector(".comfy-mobile-form-field-text, .comfy-mobile-form-note") != null);
            return elem;
        }).filter((elem) => elem != null));

        this.#body_elem.replaceChildren(fields_elem);
        // Names are only as long as the room left beside their value box.
        fitLabels(this.#body_elem);
        this.#body_elem.scrollTop = scroll_top;
    }
}

/**
 * A subgraph node carries the controls of a whole nested workflow, so it gets a line of
 * its own instead of sharing one with the node next to it.
 * @param {ComfyUIGraphNode} node
 * @returns {boolean}
 */
function isSubgraphNode(node) {
    return typeof node.isSubgraphNode === "function" && node.isSubgraphNode();
}

/**
 * @param {ComfyUIGraphGroup} group
 * @param {ComfyUIGraphNode} node
 * @returns {boolean}
 */
function isGroupContainingNode(group, node) {
    const [nx, ny] = node.pos;
    const [x, y, w, h] = group._bounding;

    return x <= nx && nx <= x+w && y <= ny && ny <= y+h;
}

/**
 * Reading order for the form: top to bottom, then left to right. Graph rows only decide
 * the order; the form layout decides how many controls fit on a line.
 * @param {Array<ComfyUIGraphNode>} nodes
 * @returns {Array<ComfyUIGraphNode>}
 */
function orderNodesForForm(nodes) {
    return nodes.sort((x, y) => x.pos[1] - y.pos[1] || x.pos[0] - y.pos[0]);
}