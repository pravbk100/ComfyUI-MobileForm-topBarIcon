// @ts-check

/**
 * @typedef {object} OutputImage
 * @property {string} filename
 * @property {string} subfolder
 * @property {string} type
 */

/** @typedef {{ key: string, url: string, filename: string }} FeedImage */

// @ts-ignore
import { api } from "../../scripts/api.js";

// Thumbnails keep decoded bitmaps alive, so the oldest ones are dropped past this count.
const MAX_IMAGES = 50;

/**
 * Bottom strip of the images generated during this session, and the full size viewer
 * opened by tapping a thumbnail.
 */
export class MobileFormImageFeed {
    /** @type {HTMLDivElement} */
    #strip_elem;

    /** @type {HTMLDivElement} */
    #viewer_elem;

    /** @type {HTMLImageElement} */
    #viewer_img_elem;

    /** Newest first. @type {FeedImage[]} */
    #images = [];

    /** @type {Set<string>} */
    #seen = new Set();

    /** @type {FeedImage?} */
    #opened = null;

    /** A swipe moved the feed; the click that follows it is not a tap. */
    #swiped = false;

    /**
     * Appends both the strip and the viewer to the form element.
     * @param {HTMLDivElement} elem
     */
    constructor(elem) {
        this.#strip_elem = document.createElement('div');
        this.#strip_elem.className = 'comfy-mobile-form-images';
        elem.appendChild(this.#strip_elem);

        this.#viewer_elem = document.createElement('div');
        this.#viewer_elem.className = 'comfy-mobile-form-viewer comfy-mobile-form-hidden';
        this.#viewer_img_elem = document.createElement('img');
        this.#viewer_img_elem.alt = '';

        const close_button = document.createElement('button');
        close_button.className = 'comfy-mobile-form-viewer-close';
        close_button.textContent = 'Close';

        const prev_button = this.#addNavButton('comfy-mobile-form-viewer-prev', '‹', -1);
        const next_button = this.#addNavButton('comfy-mobile-form-viewer-next', '›', 1);

        // Tapping the image switches between fitted and original size, tapping anywhere
        // else leaves the viewer, and the arrows move inside the feed.
        this.#viewer_elem.addEventListener('click', (event) => {
            const target = /** @type {HTMLElement} */ (event.target);
            if(target === prev_button || target === next_button) return;

            // The click a swipe leaves behind is not a tap on the picture.
            if(this.#swiped) {
                this.#swiped = false;
                return;
            }

            if(target === this.#viewer_img_elem) this.#toggle_zoom();
            else this.closeViewer();
        });

        this.#addSwipe(this.#viewer_elem);

        this.#viewer_elem.append(this.#viewer_img_elem, close_button, prev_button, next_button);
        elem.appendChild(this.#viewer_elem);
    }

    get visible() { return !this.#viewer_elem.classList.contains('comfy-mobile-form-hidden'); }

    /**
     * @param {OutputImage[]} images
     */
    add(images) {
        for(const image of images) {
            const key = `${image.subfolder}/${image.filename}`;
            if(this.#seen.has(key)) continue;
            this.#seen.add(key);

            const url = api.apiURL(`/view?filename=${encodeURIComponent(image.filename)}` +
                `&subfolder=${encodeURIComponent(image.subfolder)}&type=${image.type}`);
            const entry = { key, url, filename: image.filename };
            this.#images.unshift(entry);

            const thumb_elem = document.createElement('img');
            thumb_elem.src = url;
            thumb_elem.alt = image.filename;
            thumb_elem.loading = 'lazy';

            const thumb_button = document.createElement('button');
            thumb_button.className = 'comfy-mobile-form-thumb';
            thumb_button.title = image.filename;
            thumb_button.appendChild(thumb_elem);
            thumb_button.addEventListener('click', () => this.open(entry));

            this.#strip_elem.prepend(thumb_button);
        }

        while(this.#images.length > MAX_IMAGES) {
            const last = this.#images.pop();
            if(last) this.#seen.delete(last.key);
            this.#strip_elem.lastElementChild?.remove();
        }
    }

    /**
     * @param {FeedImage} image
     */
    open(image) {
        this.#opened = image;
        this.#viewer_img_elem.src = image.url;
        this.#viewer_img_elem.alt = image.filename;
        this.#viewer_elem.classList.remove('comfy-mobile-form-viewer-zoomed');
        this.#viewer_elem.scrollTop = 0;
        this.#viewer_elem.scrollLeft = 0;
        this.#viewer_elem.classList.remove('comfy-mobile-form-hidden');
    }

    closeViewer() {
        if(!this.visible) return false;

        this.#opened = null;
        this.#viewer_elem.classList.add('comfy-mobile-form-hidden');
        this.#viewer_elem.classList.remove('comfy-mobile-form-viewer-zoomed');
        // Frees the full size bitmap while the viewer is closed.
        this.#viewer_img_elem.removeAttribute('src');
        return true;
    }

    /**
     * @param {string} className
     * @param {string} text
     * @param {number} step
     */
    #addNavButton(className, text, step) {
        const button_elem = document.createElement('button');
        button_elem.className = className;
        button_elem.textContent = text;
        button_elem.addEventListener('click', () => this.#step(step));
        return button_elem;
    }

    /**
     * @param {number} step 
     * @returns {boolean} whether the feed moved
     */
    #step(step) {
        const index = this.#images.indexOf(/** @type {FeedImage} */ (this.#opened));
        const image = this.#images[index + step];
        if(!image) return false;

        this.open(image);
        return true;
    }

    /**
     * Tapping the picture switches between the fitted view and its original size.
     */
    #toggle_zoom() {
        const viewer = this.#viewer_elem;
        if(viewer.classList.contains('comfy-mobile-form-viewer-zoomed')) {
            viewer.classList.remove('comfy-mobile-form-viewer-zoomed');
            return;
        }

        // Nothing is gained by the original size of a picture that already shows at its own
        // pixels: that size is smaller than the screen it just filled.
        const img = this.#viewer_img_elem;
        if(img.naturalWidth > img.clientWidth || img.naturalHeight > img.clientHeight) {
            viewer.classList.add('comfy-mobile-form-viewer-zoomed');
        }
    }

    /**
     * Swiping moves between images when the opened image already fits, otherwise a
     * horizontal drag belongs to the viewer's own panning.
     * @param {HTMLDivElement} elem 
     */
    #addSwipe(elem) {
        let start_x = 0;

        elem.addEventListener('touchstart', (event) => {
            start_x = event.touches[0].clientX;
            this.#swiped = false;
        }, { passive: true });

        elem.addEventListener('touchend', (event) => {
            if(elem.scrollWidth > elem.clientWidth) return;

            const distance = event.changedTouches[0].clientX - start_x;
            if(Math.abs(distance) <= 48) return;

            if(this.#step(distance < 0 ? 1 : -1)) this.#swiped = true;
        }, { passive: true });
    }
}
