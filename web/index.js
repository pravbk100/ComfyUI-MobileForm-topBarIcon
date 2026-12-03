// @ts-check

// @ts-ignore
import { app } from "../../scripts/app.js";
// @ts-ignore
import { api } from "../../scripts/api.js";
import { MobileFormUI, PHONE_ICON_CLASS } from "./ui.js";

const log = console.log.bind(console, "[MobileForm]");
const error = console.error.bind(console, "[MobileForm]");

const BASE_PATH = import.meta.url.replace(/\/[^/]*$/, "");

const ENABLE_BY_DEFAULT = document.location.hash.startsWith("#mobile");

/** @type {MobileFormUI} */
let ui;
document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (ui?.closeViewer()) return;
    if (ui?.visible) ui.toggleVisible();
});

// Every image a node produced during this session goes into the bottom strip.
api.addEventListener("executed", ({ detail }) => {
    const images = [...(detail?.output?.images ?? []), ...(detail?.output?.gifs ?? [])];
    if(images.length > 0) ui?.addImages(images);
});

api.addEventListener("progress", ({ detail }) => {
    ui?.setProgress(detail.max > 0 ? detail.value / detail.max : 0);
});

for(const type of ["execution_success", "execution_error", "execution_interrupted"]) {
    api.addEventListener(type, () => ui?.setProgress(0));
}

app.registerExtension({
    name: "MobileForm",
    async init(app) {
        log("Initializing...");

        const style_elem = document.createElement('link');
        style_elem.rel = "stylesheet";
        style_elem.href = `${BASE_PATH}/style.css`;
        document.head.appendChild(style_elem);

        const ui_root_elem = document.createElement('div');
        ui = new MobileFormUI(app, ui_root_elem);

        const graph_canvas_container = document.querySelector(".graph-canvas-container");
        if(!graph_canvas_container) {
            error("Couldn't find a place to add main MobileForm UI!");
            return;
        }

        graph_canvas_container.appendChild(ui_root_elem);
    },
    setup(_) {
        if(ENABLE_BY_DEFAULT) ui.toggleVisible();
    },
    actionBarButtons: [{ icon: PHONE_ICON_CLASS, tooltip: "Mobile Form", onClick: () => ui?.toggleVisible() }],
    async afterConfigureGraph(_, app) {
        ui?.setGraph(app.graph);
    },
});
