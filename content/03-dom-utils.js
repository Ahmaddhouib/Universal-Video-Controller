(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const activeControllers = GVC.activeControllers = GVC.activeControllers || new Map;
    const {GVC_SUBTITLE_SELECTOR: GVC_SUBTITLE_SELECTOR} = GVC;
    function findAllIframes(root = document, depth = 0) {
        const out = [];
        if (!root || depth > 4) return out;
        try {
            if (typeof root.querySelectorAll === "function") {
                const direct = root.querySelectorAll("iframe");
                for (let i = 0; i < direct.length; i++) out.push(direct[i]);
                const walkRoot = root === document ? document.body || document.documentElement : root;
                if (walkRoot && typeof document.createTreeWalker === "function") {
                    const walker = document.createTreeWalker(walkRoot, NodeFilter.SHOW_ELEMENT);
                    let scanned = 0;
                    let node = walker.nextNode();
                    while (node && scanned < 4e3) {
                        scanned++;
                        if (node.shadowRoot && !(node.classList && node.classList.contains("omni-shadow-host"))) {
                            const nested = findAllIframes(node.shadowRoot, depth + 1);
                            for (let j = 0; j < nested.length; j++) out.push(nested[j]);
                        }
                        node = walker.nextNode();
                    }
                }
            }
        } catch (_) {}
        return out;
    }
    function formatSpeedHUD(rate) {
        const num = Number(rate);
        if (!isFinite(num) || num <= 0) return "1x";
        return `${Number(num.toFixed(2))}x`;
    }
    function findPlayerContainerForSubtitles(video) {
        if (!video) return null;
        const rootNode = typeof video.getRootNode === "function" ? video.getRootNode() : null;
        if (rootNode && rootNode instanceof ShadowRoot) {
            return rootNode;
        }
        if (typeof video.closest !== "function") return null;
        const ytPreview = video.closest("ytd-video-preview");
        if (ytPreview) return ytPreview;
        const matched = video.closest('#movie_player, .html5-video-player, ytd-player, .video-js, .plyr, .jwplayer, .vp-video-wrapper, .watch-video, .shaka-video-container, .art-video-player, .dplayer, .xgplayer, [data-a-target="video-player"], [class*="player" i]');
        if (matched && matched !== document.body && matched !== document.documentElement) {
            return matched;
        }
        let el = video.parentElement;
        let best = el;
        for (let depth = 0; depth < 3 && el && el !== document.body && el !== document.documentElement; depth++) {
            best = el;
            el = el.parentElement;
        }
        return best && best !== document.body && best !== document.documentElement ? best : null;
    }
    function findSubtitleContainersInRoot(root, video = null) {
        if (!root) return [];
        const raw = [];
        const collect = (node, depth = 0) => {
            if (!node || depth > 3) return;
            try {
                if (typeof node.querySelectorAll === "function") {
                    node.querySelectorAll(GVC_SUBTITLE_SELECTOR).forEach(el => {
                        if (!el || typeof el.closest === "function" && el.closest(".omni-shadow-host")) return;
                        if (video && (el === video || el.contains(video)) || el.querySelector && el.querySelector("video, img")) return;
                        const badAnc = typeof el.closest === "function" ? el.closest('button, a, [role="button"], [role="menu"], [role="menuitem"], header, .ytp-chrome-top, .ytp-chrome-bottom') : null;
                        if (badAnc && (!video || !badAnc.contains(video))) return;
                        raw.push(el);
                    });
                    const all = node.querySelectorAll("*");
                    for (let i = 0; i < all.length && i < 500; i++) {
                        if (all[i] && all[i].shadowRoot) collect(all[i].shadowRoot, depth + 1);
                    }
                }
            } catch (_) {}
        };
        collect(root, 0);
        return raw.filter(el => !raw.some(other => other !== el && other.contains(el)));
    }
    function isIpAddress(host) {
        if (!host) return false;
        const clean = host.replace(/^\[|\]$/g, "").trim();
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
        if (clean.includes(":")) return true;
        return false;
    }
    const MULTI_PART_SLDS = new Set([ "co", "com", "org", "net", "edu", "gov", "ac", "mil", "ne", "or", "go", "gr", "ed", "sch", "nhs", "me", "ltd", "plc", "ind", "gen", "nom", "gob", "gouv", "gv" ]);
    function getRootDomain(hostname) {
        if (!hostname) return "";
        const stripped = hostname.toLowerCase().replace(/^www\./, "");
        if (isIpAddress(stripped)) {
            return stripped;
        }
        const parts = stripped.split(".");
        if (parts.length >= 3 && parts[parts.length - 1].length === 2 && MULTI_PART_SLDS.has(parts[parts.length - 2])) {
            return parts.slice(-3).join(".");
        }
        if (parts.length >= 2) {
            return parts.slice(-2).join(".");
        }
        return stripped;
    }
    function isVideoInFullscreen(video, fsEl) {
        if (!video) return false;
        if (!fsEl) {
            fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        }
        if (fsEl) {
            if (fsEl === video) return true;
            if (fsEl.contains && fsEl.contains(video)) return true;
            let curr = video;
            while (curr) {
                if (curr === fsEl) return true;
                if (curr.parentElement) {
                    curr = curr.parentElement;
                } else if (curr.parentNode && curr.parentNode.host) {
                    curr = curr.parentNode.host;
                } else if (curr.assignedSlot) {
                    curr = curr.assignedSlot;
                } else if (curr.host) {
                    curr = curr.host;
                } else {
                    break;
                }
                if (fsEl.contains && fsEl.contains(curr)) return true;
            }
            if (fsEl === document.documentElement || fsEl === document.body) {
                try {
                    const vRect = getUntransformedVideoRect(video);
                    const winW = window.innerWidth;
                    const winH = window.innerHeight;
                    if (vRect && vRect.width >= winW * .45 && vRect.height >= winH * .45) {
                        return true;
                    }
                } catch (e) {}
            }
        }
        if (video.classList && video.classList.contains("gvc-page-fullscreen-video")) return true;
        const fsPlayerSelector = '.html5-video-player, ytd-video-preview, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, shreddit-player-2, [class*="player" i]';
        let player = typeof video.closest === "function" ? video.closest(fsPlayerSelector) : null;
        if (!player && typeof video.getRootNode === "function") {
            let curNode = video;
            for (let hop = 0; hop < 4 && !player && curNode; hop++) {
                const root = curNode.getRootNode();
                const host = root && root.host ? root.host : null;
                if (!host) break;
                if (typeof host.matches === "function" && host.matches(fsPlayerSelector)) {
                    player = host;
                } else if (typeof host.closest === "function") {
                    player = host.closest(fsPlayerSelector);
                }
                curNode = host;
            }
        }
        if (player && player.classList && (player.classList.contains("ytp-fullscreen") || player.classList.contains("vjs-fullscreen") || player.classList.contains("jw-flag-fullscreen") || player.classList.contains("plyr--fullscreen-active") || player.classList.contains("is-fullscreen") || player.classList.contains("fullscreen"))) {
            return true;
        }
        if (typeof window !== "undefined") {
            const isTopWin = window === window.top;
            let isIframeFullscreen = false;
            if (!isTopWin) {
                try {
                    const hasScreen = typeof screen !== "undefined" && screen.width > 0 && screen.height > 0;
                    const screenFs = hasScreen && window.innerWidth >= screen.width - 24 && window.innerHeight >= screen.height - 24;
                    const dmFs = hasScreen && typeof window.matchMedia === "function" && window.matchMedia("(display-mode: fullscreen)").matches && window.innerWidth >= screen.width * .9 && window.innerHeight >= screen.height * .9;
                    isIframeFullscreen = !!(screenFs || dmFs);
                } catch (e) {}
            }
            if (isTopWin || isIframeFullscreen) {
                try {
                    const vRect = getUntransformedVideoRect(video);
                    const winW = window.innerWidth;
                    const winH = window.innerHeight;
                    if (vRect && vRect.width > 0 && vRect.height > 0) {
                        if (vRect.width >= winW - 14 && vRect.height >= winH - 14) {
                            return true;
                        }
                        if (player) {
                            const pRect = player.getBoundingClientRect();
                            if (pRect.width >= winW - 14 && pRect.height >= winH - 14) {
                                return true;
                            }
                        }
                    }
                } catch (e) {}
            }
        }
        return false;
    }
    function getUntransformedVideoRect(video) {
        if (!video || !video.isConnected) return null;
        let raw;
        try {
            raw = video.getBoundingClientRect();
        } catch (e) {
            return null;
        }
        if (!raw || raw.width < 1 || raw.height < 1) return raw;
        if (video.classList && video.classList.contains("gvc-video-transformed")) {
            const ctrl = typeof activeControllers !== "undefined" && activeControllers ? activeControllers.get(video) : null;
            const panX = ctrl ? ctrl._panX || 0 : 0;
            const panY = ctrl ? ctrl._panY || 0 : 0;
            const uw = video.offsetWidth || video.clientWidth || raw.width;
            const uh = video.offsetHeight || video.clientHeight || raw.height;
            const cx = (raw.left + raw.right) / 2 - panX;
            const cy = (raw.top + raw.bottom) / 2 - panY;
            return {
                left: cx - uw / 2,
                top: cy - uh / 2,
                right: cx + uw / 2,
                bottom: cy + uh / 2,
                width: uw,
                height: uh
            };
        }
        return raw;
    }
    function getVisibleVideoRect(video) {
        if (!video || !video.isConnected) return null;
        const raw = getUntransformedVideoRect(video);
        if (!raw || raw.width < 20 || raw.height < 20) return null;
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        const isFullscreen = !!(isVideoInFullscreen(video, fsEl) || video && video.classList && video.classList.contains("gvc-page-fullscreen-video"));
        if (isFullscreen) {
            const contW = fsEl && fsEl.clientWidth || window.innerWidth;
            const contH = fsEl && fsEl.clientHeight || window.innerHeight;
            const left = Math.max(0, Math.min(contW, raw.left));
            const top = Math.max(0, Math.min(contH, raw.top));
            const right = Math.max(left, Math.min(contW, raw.right));
            const bottom = Math.max(top, Math.min(contH, raw.bottom));
            return {
                left: left,
                top: top,
                right: right,
                bottom: bottom,
                width: Math.max(0, right - left),
                height: Math.max(0, bottom - top),
                raw: raw
            };
        }
        let left = raw.left;
        let top = raw.top;
        let right = raw.right;
        let bottom = raw.bottom;
        let el = video.parentElement || (video.parentNode && video.parentNode.host ? video.parentNode.host : null);
        while (el && el !== document.body && el !== document.documentElement) {
            try {
                const style = window.getComputedStyle(el);
                const disp = style.display;
                const canClip = disp !== "inline" && disp !== "contents";
                const ox = style.overflowX;
                const oy = style.overflowY;
                const hasContainPaint = /\b(paint|strict|content)\b/.test(style.contain || "");
                const isClipping = canClip && (ox !== "visible" && ox !== "" || oy !== "visible" && oy !== "" || hasContainPaint);
                let pRect = null;
                if (isClipping) {
                    pRect = el.getBoundingClientRect();
                    if (pRect.width > 0 && pRect.height > 0) {
                        left = Math.max(left, pRect.left);
                        top = Math.max(top, pRect.top);
                        right = Math.min(right, pRect.right);
                        bottom = Math.min(bottom, pRect.bottom);
                    } else if (style.position !== "static" && (pRect.width === 0 || pRect.height === 0)) {
                        right = left;
                        bottom = top;
                    }
                }
                const clipPath = style.clipPath;
                if (clipPath && clipPath !== "none" && clipPath.startsWith("inset(")) {
                    if (!pRect) pRect = el.getBoundingClientRect();
                    if (pRect.width > 0 && pRect.height > 0) {
                        const closeIdx = clipPath.lastIndexOf(")");
                        const inner = (closeIdx > 6 ? clipPath.slice(6, closeIdx) : "").split(/\s+round\b/i)[0].trim();
                        const tokens = inner ? inner.split(/\s+/) : [];
                        const parseInset = (tok, dim) => {
                            if (!tok) return 0;
                            const num = parseFloat(tok);
                            if (!Number.isFinite(num)) return 0;
                            return tok.endsWith("%") ? num / 100 * dim : num;
                        };
                        if (tokens.length >= 1 && tokens.length <= 4) {
                            const tTok = tokens[0];
                            const rTok = tokens[1] !== undefined ? tokens[1] : tTok;
                            const bTok = tokens[2] !== undefined ? tokens[2] : tTok;
                            const lTok = tokens[3] !== undefined ? tokens[3] : rTok;
                            left = Math.max(left, pRect.left + Math.max(0, parseInset(lTok, pRect.width)));
                            top = Math.max(top, pRect.top + Math.max(0, parseInset(tTok, pRect.height)));
                            right = Math.min(right, pRect.right - Math.max(0, parseInset(rTok, pRect.width)));
                            bottom = Math.min(bottom, pRect.bottom - Math.max(0, parseInset(bTok, pRect.height)));
                        }
                    }
                }
                const tag = el.tagName ? el.tagName.toLowerCase() : "";
                const isPlayerContainer = el.classList.contains("html5-video-player") || el.classList.contains("ytd-reel-item-renderer") || el.classList.contains("ytd-reel-video-renderer") || el.id === "player-container" || tag === "ytd-reel-item-renderer" || tag === "ytd-reel-video-renderer" || tag === "ytd-shorts" || tag === "ytd-video-preview" || tag === "shreddit-player";
                if (isPlayerContainer) {
                    const pRect = el.getBoundingClientRect();
                    if (pRect.width > 20 && pRect.height > 20) {
                        left = Math.max(left, pRect.left);
                        top = Math.max(top, pRect.top);
                        right = Math.min(right, pRect.right);
                        bottom = Math.min(bottom, pRect.bottom);
                    }
                }
            } catch (err) {}
            el = el.parentElement || (el.parentNode && el.parentNode.host ? el.parentNode.host : null);
        }
        const width = right - left;
        const height = bottom - top;
        if (width < 30 || height < 30) return null;
        return {
            left: left,
            top: top,
            right: right,
            bottom: bottom,
            width: width,
            height: height,
            raw: raw
        };
    }
    function isAmbientOrDecorativeVideo(video) {
        if (!video) return false;
        const hostname = (window.location.hostname || "").toLowerCase();
        if (hostname !== "tiktok.com" && !hostname.endsWith(".tiktok.com")) return false;
        try {
            if (video.classList && video.classList.contains("xgplayer-dynamicbg")) return true;
            if (video.closest && video.closest(".xgplayer-dynamicbg")) return true;
        } catch (e) {}
        return false;
    }
    function isElementAssociatedWithVideo(el, video) {
        if (!el || !video) return false;
        if (el === video) return true;
        if (video.contains && video.contains(el)) return true;
        if (el.contains && el.contains(video)) return true;
        const parent = video.parentElement || (video.parentNode && video.parentNode.host ? video.parentNode.host : null);
        if (parent && (el === parent || parent.contains && parent.contains(el))) {
            return true;
        }
        const host = video.getRootNode && video.getRootNode().host ? video.getRootNode().host : null;
        if (host && (el === host || host.contains && host.contains(el))) {
            return true;
        }
        if (video.getRootNode && el.getRootNode && video.getRootNode() === el.getRootNode() && video.getRootNode() !== document) {
            return true;
        }
        const playerContainer = video.closest ? video.closest('#movie_player, .html5-video-player, ytd-player, .vp-video-wrapper, [data-player], .video-card, [role="main"], [data-pagelet*="Reels"], .player, .video-player, .video-container, .preview-container, .thumb-container, .video-wrap, shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
        if (playerContainer && (el === playerContainer || playerContainer.contains && playerContainer.contains(el))) {
            return true;
        }
        try {
            const vRect = video.getBoundingClientRect();
            const eRect = el.getBoundingClientRect();
            if (vRect.width > 20 && vRect.height > 20 && eRect.width > 20 && eRect.height > 20) {
                const overlapX = Math.max(0, Math.min(vRect.right, eRect.right) - Math.max(vRect.left, eRect.left));
                const overlapY = Math.max(0, Math.min(vRect.bottom, eRect.bottom) - Math.max(vRect.top, eRect.top));
                if (overlapX * overlapY > Math.min(vRect.width * vRect.height, eRect.width * eRect.height) * .4) {
                    return true;
                }
            }
        } catch (e) {}
        return false;
    }
    function isNodeInsideOurOverlay(node) {
        if (!node) return false;
        try {
            if (node.id === "gvc-cursor-hide-shield") return true;
            if (node.classList && node.classList.contains("omni-shadow-host")) return true;
            if (typeof node.closest === "function" && node.closest(".omni-shadow-host")) return true;
            if (typeof node.getRootNode === "function") {
                const root = node.getRootNode();
                if (root && root.host && root.host.classList && root.host.classList.contains("omni-shadow-host")) {
                    return true;
                }
            }
        } catch (err) {}
        return false;
    }
    function isInteractiveInputElement(e) {
        const target = e.target;
        if (target && target.classList && target.classList.contains("omni-shadow-host") && activeControllers) {
            for (const ctrl of activeControllers.values()) {
                if (ctrl && ctrl.host === target && ctrl.shadow && ctrl.shadow.activeElement) {
                    const inner = ctrl.shadow.activeElement;
                    const innerTag = inner.tagName;
                    if (innerTag === "INPUT" || innerTag === "TEXTAREA" || innerTag === "SELECT" || inner.isContentEditable) {
                        if (innerTag === "INPUT") {
                            const t = (inner.type || "text").toLowerCase();
                            if (t === "range" || t === "checkbox" || t === "radio" || t === "button" || t === "submit") {
                                return false;
                            }
                        }
                        return true;
                    }
                    break;
                }
            }
        }
        if (target) {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
            if (fsEl || isForcedFs) {
                if (target.tagName === "BUTTON" || target.getAttribute && target.getAttribute("role") === "button") {
                    try {
                        if (typeof target.blur === "function") target.blur();
                    } catch (err) {}
                    return false;
                }
                if (fsEl && fsEl !== document.documentElement && fsEl !== document.body && !fsEl.contains(target)) {
                    try {
                        if (typeof target.blur === "function") target.blur();
                    } catch (err) {}
                    return false;
                }
                const isElementHiddenOrDetached = (el, rect) => {
                    if (!el || typeof el.isConnected === "boolean" && !el.isConnected) return true;
                    if (typeof el.checkVisibility === "function") {
                        if (!el.checkVisibility({
                            checkVisibilityCSS: true
                        })) return true;
                    }
                    const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
                    if (style && (style.display === "none" || style.visibility === "hidden")) return true;
                    if (el.offsetParent === null) {
                        const isFixedOrSticky = style && (style.position === "fixed" || style.position === "sticky");
                        if (!isFixedOrSticky) return true;
                    }
                    if (rect && (rect.width <= 0 || rect.height <= 0)) return true;
                    return false;
                };
                if (fsEl === document.documentElement || fsEl === document.body) {
                    const tag = target.tagName;
                    if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable) {
                        const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
                        const isOffscreen = !rect || rect.bottom < 0 || rect.top > window.innerHeight;
                        if (isElementHiddenOrDetached(target, rect) || isOffscreen) {
                            try {
                                if (typeof target.blur === "function") target.blur();
                            } catch (err) {}
                            return false;
                        }
                    }
                }
                if (isForcedFs) {
                    if (target.closest && target.closest(".gvc-page-fullscreen-suppressed")) {
                        try {
                            if (typeof target.blur === "function") target.blur();
                        } catch (err) {}
                        return false;
                    }
                    const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
                    if (isElementHiddenOrDetached(target, rect)) {
                        try {
                            if (typeof target.blur === "function") target.blur();
                        } catch (err) {}
                        return false;
                    }
                }
            }
            if (target.isContentEditable) return true;
            const tag = target.tagName;
            if (tag === "TEXTAREA") return true;
            if (tag === "INPUT") {
                const type = (target.type || "text").toLowerCase();
                const nonTextTypes = [ "range", "button", "checkbox", "radio", "submit", "reset", "file", "image", "color" ];
                if (!nonTextTypes.includes(type)) {
                    return true;
                }
            }
            if (tag === "SELECT") return true;
            const hasEditableAriaRole = el => {
                if (!el || typeof el.getAttribute !== "function") return false;
                const rawRole = el.getAttribute("role");
                if (!rawRole) return false;
                const tokens = rawRole.trim().toLowerCase().split(/\s+/);
                for (let i = 0; i < tokens.length; i++) {
                    const r = tokens[i];
                    if (r === "textbox" || r === "searchbox" || r === "spinbutton" || r === "combobox") return true;
                }
                return false;
            };
            const isInsideEditableAriaRole = node => {
                let cur = node;
                while (cur && cur.nodeType === 1) {
                    if (hasEditableAriaRole(cur)) return true;
                    cur = cur.parentElement;
                }
                return false;
            };
            if (typeof target.closest === "function") {
                if (target.closest("video, .html5-video-player, #movie_player, .vp-video-wrapper, [data-player], .video-card")) {
                    if (tag === "INPUT") {
                        const type = (target.type || "text").toLowerCase();
                        const textTypes = [ "text", "search", "password", "email", "url", "tel", "number" ];
                        return textTypes.includes(type);
                    }
                    if (isInsideEditableAriaRole(target)) return true;
                    return false;
                }
                if (target.closest('textarea, select, [contenteditable="true"], [contenteditable=""]') || isInsideEditableAriaRole(target)) {
                    return true;
                }
                const closestInput = target.closest("input");
                if (closestInput) {
                    const type = (closestInput.type || "text").toLowerCase();
                    const nonTextTypes = [ "range", "button", "checkbox", "radio", "submit", "reset", "file", "image", "color" ];
                    if (!nonTextTypes.includes(type)) return true;
                }
            }
        }
        if (e.composedPath && typeof e.composedPath === "function") {
            const path = e.composedPath();
            for (let i = 0; i < path.length; i++) {
                const el = path[i];
                if (el && el.nodeType === 1) {
                    if (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT") {
                        return true;
                    }
                    if (el.tagName === "INPUT") {
                        const type = (el.type || "text").toLowerCase();
                        const nonTextTypes = [ "range", "button", "checkbox", "radio", "submit", "reset", "file", "image", "color" ];
                        if (!nonTextTypes.includes(type)) return true;
                    }
                    const rawRole = el.getAttribute ? el.getAttribute("role") : null;
                    if (rawRole) {
                        const tokens = rawRole.trim().toLowerCase().split(/\s+/);
                        for (let j = 0; j < tokens.length; j++) {
                            const r = tokens[j];
                            if (r === "textbox" || r === "searchbox" || r === "spinbutton" || r === "combobox") {
                                return true;
                            }
                        }
                    }
                }
            }
        }
        return false;
    }
    function getViewportIntersectionArea(el) {
        if (!el || !el.isConnected) return 0;
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth || document.documentElement.clientWidth;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const visibleWidth = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
        const visibleHeight = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
        return visibleWidth * visibleHeight;
    }
    function stopShortcutEvent(e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
            e.stopImmediatePropagation();
        }
    }
    function findScrollableAncestor(el) {
        if (!el) return null;
        const getParentOrHost = node => {
            if (!node) return null;
            if (node.parentElement) return node.parentElement;
            const root = typeof node.getRootNode === "function" ? node.getRootNode() : null;
            return root && root !== document && root.host ? root.host : null;
        };
        let curr = getParentOrHost(el);
        while (curr && curr !== document.body && curr !== document.documentElement) {
            try {
                const style = window.getComputedStyle(curr);
                const overflowY = style.overflowY || "";
                if ((overflowY === "auto" || overflowY === "scroll") && curr.scrollHeight > curr.clientHeight && curr.clientHeight > 150) {
                    return curr;
                }
            } catch (e) {}
            curr = getParentOrHost(curr);
        }
        return null;
    }
    function isShortFormPlatform(videoElement = null) {
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const isHost = d => host === d || host.endsWith("." + d);
        if (isHost("youtube.com")) {
            return path.includes("/shorts/") || !!(videoElement && videoElement.closest && videoElement.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer"));
        }
        if (isHost("instagram.com")) {
            return path.includes("/reel") || path.includes("/reels") || !!(videoElement && videoElement.closest && videoElement.closest('[data-pagelet*="Reels" i], [aria-label*="Reel" i]'));
        }
        if (isHost("facebook.com")) {
            return path.includes("/reel") || path.includes("/reels") || !!(videoElement && videoElement.closest && videoElement.closest('[data-pagelet*="Reels" i]'));
        }
        if (isHost("snapchat.com")) {
            return path.includes("/spotlight") || host === "story.snapchat.com";
        }
        if (isHost("rumble.com")) {
            return path.includes("/shorts");
        }
        if (isHost("vk.com")) {
            return path.includes("/clips");
        }
        if (isHost("dzen.ru") || isHost("rutube.ru") || isHost("aparat.com")) {
            return path.includes("/shorts");
        }
        if (isHost("chzzk.naver.com")) {
            return path.includes("/clips");
        }
        if (isHost("naver.com")) {
            return path.includes("/shorts");
        }
        if (isHost("sooplive.com")) {
            return path.includes("/catch");
        }
        return isHost("tiktok.com") || isHost("douyin.com") || isHost("kuaishou.com") || isHost("loops.video");
    }
    function tryClickPlatformNavButton(direction, currentVideo, host) {
        const isNext = direction === "next";
        const isHost = d => host === d || host.endsWith("." + d);
        const clickFromRoot = (root, selectors, wordRegex) => {
            if (!root || typeof root.querySelectorAll !== "function") return false;
            for (const sel of selectors) {
                let candidates;
                try {
                    candidates = Array.from(root.querySelectorAll(sel));
                } catch (_) {
                    continue;
                }
                for (const el of candidates) {
                    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") continue;
                    if (el.closest && el.closest(".omni-shadow-host")) continue;
                    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
                    if (!r || r.width < 4 || r.height < 4) continue;
                    const cs = window.getComputedStyle(el);
                    if (!cs || cs.display === "none" || cs.visibility === "hidden") continue;
                    if (wordRegex) {
                        const txt = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""}`;
                        if (!wordRegex.test(txt)) continue;
                    }
                    el.click();
                    return true;
                }
            }
            return false;
        };
        const platformMap = [ {
            match: () => isHost("netflix.com"),
            next: [ '[data-uia="next-episode-seamless-button"]', '[data-uia="control-next"]' ],
            prev: [ '[data-uia="control-prev"]' ]
        }, {
            match: () => isHost("primevideo.com") || /(?:^|\.)amazon\.[a-z.]{2,}$/.test(host),
            next: [ ".atvwebplayersdk-nexttitle-button", '[class*="nextUpCard" i] button', 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("disneyplus.com"),
            next: [ '[data-testid="up-next-play-button"]', 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("hulu.com"),
            next: [ ".UpNextButton", '[data-testid="next-episode-button"]', 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("max.com") || isHost("hbomax.com"),
            next: [ '[data-testid="player-ux-up-next-button"]', 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("peacocktv.com"),
            next: [ 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("paramountplus.com"),
            next: [ ".next-episode-button", 'button[aria-label*="Next Episode" i]' ],
            prev: [ 'button[aria-label*="Previous Episode" i]' ]
        }, {
            match: () => isHost("crunchyroll.com"),
            next: [ '[data-testid="vilos-next_episode_button"]', '[data-testid="next-episode-button"]' ],
            prev: [ '[data-testid="vilos-previous_episode_button"]', '[data-testid="previous-episode-button"]' ]
        }, {
            match: () => isHost("twitch.tv"),
            next: [ '.video-player button[aria-label*="Next" i]' ],
            prev: [ '.video-player button[aria-label*="Previous" i]' ]
        }, {
            match: () => isHost("vimeo.com"),
            next: [ ".vp-next", '.vp-controls button[aria-label*="Next" i]' ],
            prev: [ ".vp-prev", '.vp-controls button[aria-label*="Previous" i]' ]
        }, {
            match: () => isHost("dailymotion.com"),
            next: [ ".np_NextButton", '.dmp_Player button[aria-label*="Next" i]' ],
            prev: [ ".np_PrevButton", '.dmp_Player button[aria-label*="Previous" i]' ]
        }, {
            match: () => isHost("bilibili.com"),
            next: [ ".bpx-player-ctrl-next", ".bilibili-player-video-btn-next" ],
            prev: [ ".bpx-player-ctrl-prev", ".bilibili-player-video-btn-prev" ]
        }, {
            match: () => isHost("udemy.com"),
            next: [ '[data-purpose="go-to-next"]' ],
            prev: [ '[data-purpose="go-to-previous"]' ]
        }, {
            match: () => isHost("coursera.org"),
            next: [ '[data-track-component="item_navigation_next"]', 'button[aria-label*="Next" i][class*="item" i]' ],
            prev: [ '[data-track-component="item_navigation_previous"]', 'button[aria-label*="Previous" i][class*="item" i]' ]
        }, {
            match: () => isHost("khanacademy.org"),
            next: [ '[data-test-id="next-task-button"]', 'a[data-testid*="next" i]' ],
            prev: [ '[data-test-id="previous-task-button"]', 'a[data-testid*="prev" i]' ]
        }, {
            match: () => isHost("linkedin.com"),
            next: [ ".classroom-nav__next-btn", 'button[data-control-name="next_video"]' ],
            prev: [ ".classroom-nav__prev-btn", 'button[data-control-name="previous_video"]' ]
        }, {
            match: () => isHost("plex.tv") || !!document.querySelector(".btnNextTrack, .btnPreviousTrack"),
            next: [ '[data-testid="nextButton"]', ".btnNextTrack", 'button[title="Next Track"]' ],
            prev: [ '[data-testid="previousButton"]', ".btnPreviousTrack", 'button[title="Previous Track"]' ]
        } ];
        for (const p of platformMap) {
            if (p.match()) {
                if (clickFromRoot(document, isNext ? p.next : p.prev, null)) return true;
            }
        }
        const frameworkSelectors = isNext ? [ ".ytp-next-button", ".vjs-next-button", ".jw-icon-next", '.plyr__controls [data-plyr="fast-forward"]', ".dplayer-next-icon", ".art-control-next", ".next-video-button" ] : [ ".ytp-prev-button", ".vjs-prev-button", ".jw-icon-prev", '.plyr__controls [data-plyr="rewind"]', ".dplayer-prev-icon", ".art-control-prev", ".prev-video-button" ];
        if (clickFromRoot(document, frameworkSelectors, null)) return true;
        const playerRoot = currentVideo && typeof currentVideo.closest === "function" ? currentVideo.closest("#movie_player, .html5-video-player, .video-js, .jwplayer, .plyr, .vp-video-wrapper, [data-player], .player-container, .video-player") : null;
        if (playerRoot) {
            const scopedSelectors = isNext ? [ 'button[aria-label*="next" i]', 'button[title*="next" i]', 'a[aria-label*="next" i]', 'a[title*="next" i]', '[data-action="next"]', ".btn-next" ] : [ 'button[aria-label*="previous" i]', 'button[aria-label*="prev" i]', 'button[title*="previous" i]', 'button[title*="prev" i]', 'a[aria-label*="previous" i]', 'a[aria-label*="prev" i]', '[data-action="prev"]', ".btn-prev" ];
            if (clickFromRoot(playerRoot, scopedSelectors, isNext ? /\bnext\b/i : /\b(prev|previous)\b/i)) return true;
        }
        return false;
    }
    function isSpaceKey(code, e) {
        if (code === "Space" || code === "Spacebar") return true;
        if (e && (e.key === " " || e.key === "Spacebar")) return true;
        return false;
    }
    Object.assign(GVC, {
        activeControllers: activeControllers,
        findAllIframes: findAllIframes,
        formatSpeedHUD: formatSpeedHUD,
        findPlayerContainerForSubtitles: findPlayerContainerForSubtitles,
        findSubtitleContainersInRoot: findSubtitleContainersInRoot,
        isIpAddress: isIpAddress,
        getRootDomain: getRootDomain,
        isVideoInFullscreen: isVideoInFullscreen,
        getUntransformedVideoRect: getUntransformedVideoRect,
        getVisibleVideoRect: getVisibleVideoRect,
        isAmbientOrDecorativeVideo: isAmbientOrDecorativeVideo,
        isElementAssociatedWithVideo: isElementAssociatedWithVideo,
        isNodeInsideOurOverlay: isNodeInsideOurOverlay,
        isInteractiveInputElement: isInteractiveInputElement,
        getViewportIntersectionArea: getViewportIntersectionArea,
        stopShortcutEvent: stopShortcutEvent,
        findScrollableAncestor: findScrollableAncestor,
        isShortFormPlatform: isShortFormPlatform,
        tryClickPlatformNavButton: tryClickPlatformNavButton,
        isSpaceKey: isSpaceKey
    });
})();
