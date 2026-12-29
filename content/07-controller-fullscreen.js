(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const {GVC_SUBTITLE_SELECTOR: GVC_SUBTITLE_SELECTOR, ensurePageFullscreenStyles: ensurePageFullscreenStyles, activeControllers: activeControllers, findPlayerContainerForSubtitles: findPlayerContainerForSubtitles, findSubtitleContainersInRoot: findSubtitleContainersInRoot, isVideoInFullscreen: isVideoInFullscreen, audioGraphMap: audioGraphMap} = GVC;
    GVC.installControllerFullscreen = function installControllerFullscreen(VideoController, ctx) {
        const {isHoldClickActionActive: isHoldClickActionActive, isDomainExcluded: isDomainExcluded} = ctx;
        class _Methods {
            startPiPSubtitleBridge() {
                this.stopPiPSubtitleBridge();
                if (!this.video || typeof VTTCue !== "function") return;
                try {
                    if (this.video.textTracks) {
                        for (let i = 0; i < this.video.textTracks.length; i++) {
                            const tr = this.video.textTracks[i];
                            if (tr && !tr._gvcPipBridge && tr.mode === "showing" && tr.activeCues && tr.activeCues.length > 0) {
                                return;
                            }
                        }
                    }
                } catch (_) {}
                const playerRoot = findPlayerContainerForSubtitles(this.video);
                if (!playerRoot) return;
                const extractSubtitleText = () => {
                    const containers = findSubtitleContainersInRoot(playerRoot, this.video);
                    if (!containers.length) return "";
                    const lines = [];
                    for (const c of containers) {
                        try {
                            const visualLines = c.querySelectorAll(".caption-visual-line, .ytp-caption-segment, .vjs-text-track-cue, .player-timedtext-text-container");
                            if (visualLines.length > 0) {
                                const lineTexts = [];
                                const seen = new Set;
                                visualLines.forEach(node => {
                                    if (node.classList && node.classList.contains("ytp-caption-segment") && node.closest(".caption-visual-line")) return;
                                    const t = (node.textContent || "").replace(/\s+/g, " ").trim();
                                    if (t && !seen.has(t)) {
                                        seen.add(t);
                                        lineTexts.push(t);
                                    }
                                });
                                if (lineTexts.length > 0) {
                                    lines.push(lineTexts.join("\n"));
                                    continue;
                                }
                            }
                            const fallbackText = (c.textContent || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
                            if (fallbackText) lines.push(fallbackText);
                        } catch (_) {}
                    }
                    return lines.join("\n").trim();
                };
                const clearBridgeCues = () => {
                    if (!this._pipSubTrack || !this._pipSubTrack.cues) return;
                    try {
                        while (this._pipSubTrack.cues.length > 0) {
                            this._pipSubTrack.removeCue(this._pipSubTrack.cues[0]);
                        }
                    } catch (_) {}
                };
                const syncBridgeCue = (forceRenew = false) => {
                    if (!this.video || this._isDestroyed) return;
                    const text = extractSubtitleText();
                    if (!forceRenew && text === this._pipLastSubText) return;
                    this._pipLastSubText = text;
                    if (!text) {
                        clearBridgeCues();
                        return;
                    }
                    if (!this._pipSubTrack) {
                        try {
                            const tr = this.video.addTextTrack("captions", "GVC PiP");
                            tr._gvcPipBridge = true;
                            tr.mode = "showing";
                            this._pipSubTrack = tr;
                        } catch (_) {
                            return;
                        }
                    }
                    try {
                        clearBridgeCues();
                        const cur = Number.isFinite(this.video.currentTime) ? this.video.currentTime : 0;
                        const start = Math.max(0, cur - .25);
                        const end = start + 15;
                        this._pipCueEnd = end;
                        const cue = new VTTCue(start, end, text);
                        this._pipSubTrack.addCue(cue);
                        this._pipSubTrack.mode = "hidden";
                        this._pipSubTrack.mode = "showing";
                    } catch (_) {}
                };
                this._pipLastSubText = "";
                this._pipCueEnd = 0;
                this._pipSubRaf = 0;
                const scheduleSync = () => {
                    if (this._pipSubRaf) return;
                    this._pipSubRaf = setTimeout(() => {
                        this._pipSubRaf = 0;
                        syncBridgeCue(false);
                    }, 20);
                };
                try {
                    this._pipSubObserver = new MutationObserver(scheduleSync);
                    this._pipSubObserver.observe(playerRoot, {
                        childList: true,
                        subtree: true,
                        characterData: true
                    });
                } catch (_) {}
                this._pipSubTimeUpdate = () => {
                    if (!this._pipLastSubText || !this.video) return;
                    const cur = this.video.currentTime || 0;
                    if (cur >= (this._pipCueEnd || 0) - 2 || cur < (this._pipCueEnd || 0) - 16) {
                        syncBridgeCue(true);
                    }
                };
                this.video.addEventListener("timeupdate", this._pipSubTimeUpdate, {
                    passive: true
                });
                syncBridgeCue(true);
            }
            stopPiPSubtitleBridge() {
                if (this._pipSubObserver) {
                    try {
                        this._pipSubObserver.disconnect();
                    } catch (_) {}
                    this._pipSubObserver = null;
                }
                if (this._pipSubRaf) {
                    clearTimeout(this._pipSubRaf);
                    this._pipSubRaf = 0;
                }
                if (this._pipSubTimeUpdate && this.video) {
                    try {
                        this.video.removeEventListener("timeupdate", this._pipSubTimeUpdate);
                    } catch (_) {}
                    this._pipSubTimeUpdate = null;
                }
                if (this._pipSubTrack) {
                    try {
                        if (this._pipSubTrack.cues) {
                            while (this._pipSubTrack.cues.length > 0) {
                                this._pipSubTrack.removeCue(this._pipSubTrack.cues[0]);
                            }
                        }
                        this._pipSubTrack.mode = "disabled";
                    } catch (_) {}
                }
                this._pipLastSubText = "";
                this._pipCueEnd = 0;
            }
            _checkAndBoostTinySubtitles(subEl) {
                if (!subEl || !subEl.isConnected) return;
                try {
                    const candidates = subEl.querySelectorAll(".ytp-caption-segment, .caption-visual-line, span, p, div");
                    let sampleFontSize = 0;
                    for (let i = 0; i < candidates.length; i++) {
                        const node = candidates[i];
                        if (!node || !node.textContent || !node.textContent.trim()) continue;
                        const fs = parseFloat(window.getComputedStyle(node).fontSize);
                        if (fs > 0) {
                            sampleFontSize = fs;
                            break;
                        }
                    }
                    if (sampleFontSize === 0 && subEl.textContent && subEl.textContent.trim()) {
                        const fs = parseFloat(window.getComputedStyle(subEl).fontSize);
                        if (fs > 0) sampleFontSize = fs;
                    }
                    if (sampleFontSize > 0) {
                        subEl.dataset.gvcFsSubChecked = "1";
                        if (sampleFontSize < 18) {
                            subEl.classList.add("gvc-fs-sub-boost");
                        }
                    }
                } catch (_) {}
            }
            promoteForcedFullscreenSubtitles() {
                this.restoreForcedFullscreenSubtitles();
                const playerRoot = findPlayerContainerForSubtitles(this.video);
                if (!playerRoot) return;
                this._fsSubElements = [];
                this._fsSubInlineStyles = new Map;
                this._fsSubAncestors = [];
                const promoteEl = subEl => {
                    if (!subEl || this._fsSubInlineStyles.has(subEl)) return;
                    try {
                        this._fsSubInlineStyles.set(subEl, {
                            position: subEl.style.position || "",
                            top: subEl.style.top || "",
                            left: subEl.style.left || "",
                            right: subEl.style.right || "",
                            bottom: subEl.style.bottom || "",
                            width: subEl.style.width || "",
                            height: subEl.style.height || "",
                            zIndex: subEl.style.zIndex || "",
                            pointerEvents: subEl.style.pointerEvents || "",
                            transform: subEl.style.transform || "",
                            visibility: subEl.style.visibility || ""
                        });
                        subEl.classList.add("gvc-page-fullscreen-subtitles");
                        subEl.style.setProperty("position", "fixed", "important");
                        subEl.style.setProperty("top", "0px", "important");
                        subEl.style.setProperty("left", "0px", "important");
                        subEl.style.setProperty("right", "0px", "important");
                        subEl.style.setProperty("bottom", "0px", "important");
                        subEl.style.setProperty("width", "100vw", "important");
                        subEl.style.setProperty("height", "100vh", "important");
                        subEl.style.setProperty("z-index", "2147483642", "important");
                        subEl.style.setProperty("pointer-events", "none", "important");
                        subEl.style.setProperty("visibility", "visible", "important");
                        this._fsSubElements.push(subEl);
                        let anc = subEl.parentElement;
                        while (anc && anc !== document.body && anc !== document.documentElement) {
                            if (this._fsResetAncestors && this._fsResetAncestors.includes(anc)) break;
                            if (!this._fsSubAncestors.some(a => a.el === anc)) {
                                this._fsSubAncestors.push({
                                    el: anc,
                                    zIndex: anc.style.zIndex || "",
                                    transform: anc.style.transform || "",
                                    overflow: anc.style.overflow || "",
                                    visibility: anc.style.visibility || ""
                                });
                                anc.style.setProperty("z-index", "2147483642", "important");
                                anc.style.setProperty("transform", "none", "important");
                                anc.style.setProperty("overflow", "visible", "important");
                                anc.style.setProperty("visibility", "visible", "important");
                            }
                            anc = anc.parentElement;
                        }
                        this._checkAndBoostTinySubtitles(subEl);
                    } catch (_) {}
                };
                findSubtitleContainersInRoot(playerRoot, this.video).forEach(promoteEl);
                try {
                    this._fsSubScanTimer = null;
                    this._fsSubObserver = new MutationObserver(() => {
                        if (!this._isPageFullscreen || this._fsSubScanTimer) return;
                        this._fsSubScanTimer = setTimeout(() => {
                            this._fsSubScanTimer = null;
                            if (!this._isPageFullscreen) return;
                            const found = findSubtitleContainersInRoot(playerRoot, this.video);
                            found.forEach(el => {
                                if (!this._fsSubInlineStyles || !this._fsSubInlineStyles.has(el)) {
                                    promoteEl(el);
                                } else if (el.dataset && !el.dataset.gvcFsSubChecked) {
                                    this._checkAndBoostTinySubtitles(el);
                                }
                            });
                        }, 150);
                    });
                    this._fsSubObserver.observe(playerRoot, {
                        childList: true,
                        subtree: true
                    });
                } catch (_) {}
            }
            restoreForcedFullscreenSubtitles() {
                if (this._fsSubScanTimer) {
                    clearTimeout(this._fsSubScanTimer);
                    this._fsSubScanTimer = null;
                }
                if (this._fsSubObserver) {
                    try {
                        this._fsSubObserver.disconnect();
                    } catch (_) {}
                    this._fsSubObserver = null;
                }
                if (this._fsSubElements && this._fsSubElements.length > 0) {
                    const props = [ "position", "top", "left", "right", "bottom", "width", "height", "z-index", "pointer-events", "transform", "visibility" ];
                    this._fsSubElements.forEach(subEl => {
                        try {
                            subEl.classList.remove("gvc-page-fullscreen-subtitles", "gvc-fs-sub-boost");
                            if (subEl.dataset && subEl.dataset.gvcFsSubChecked) delete subEl.dataset.gvcFsSubChecked;
                            const prev = this._fsSubInlineStyles ? this._fsSubInlineStyles.get(subEl) : null;
                            if (prev) {
                                props.forEach(p => {
                                    const camel = p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                                    if (prev[camel]) subEl.style.setProperty(p, prev[camel]); else subEl.style.removeProperty(p);
                                });
                            }
                        } catch (_) {}
                    });
                }
                if (this._fsSubAncestors && this._fsSubAncestors.length > 0) {
                    this._fsSubAncestors.forEach(item => {
                        try {
                            if (!item || !item.el || !item.el.style) return;
                            if (item.zIndex) item.el.style.setProperty("z-index", item.zIndex); else item.el.style.removeProperty("z-index");
                            if (item.transform) item.el.style.setProperty("transform", item.transform); else item.el.style.removeProperty("transform");
                            if (item.overflow) item.el.style.setProperty("overflow", item.overflow); else item.el.style.removeProperty("overflow");
                            if (item.visibility) item.el.style.setProperty("visibility", item.visibility); else item.el.style.removeProperty("visibility");
                        } catch (_) {}
                    });
                    this._fsSubAncestors = [];
                }
                this._fsSubElements = [];
                if (this._fsSubInlineStyles) this._fsSubInlineStyles.clear();
            }
            _isControlElementRendered(el) {
                if (!el || !el.isConnected) return false;
                try {
                    if (el.disabled) return false;
                    if (el.hasAttribute && (el.hasAttribute("hidden") || el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true")) return false;
                    const style = window.getComputedStyle(el);
                    if (!style || style.display === "none" || style.visibility === "hidden") return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                } catch (e) {
                    return false;
                }
            }
            _isInlinePreviewVideo() {
                if (!this.video || typeof this.video.closest !== "function") return false;
                try {
                    if (this.video.closest('ytd-video-preview, .ytp-inline-preview-mode, [class*="inline-preview" i]')) {
                        return true;
                    }
                } catch (e) {}
                return false;
            }
            findNativeFullscreenButton() {
                if (!this.video) return null;
                const isTikTok = (window.location.hostname || "").includes("tiktok.com");
                if (isTikTok) return null;
                if (this._isInlinePreviewVideo()) return null;
                const fsSelectors = '.ytp-fullscreen-button, button[data-title-no-tooltip="Full screen"], button[aria-label*="Fullscreen" i], button[aria-label*="Full screen" i], button[title*="Fullscreen" i], button[title*="Full screen" i], [data-testid*="fullscreen" i], button[name*="fullscreen" i], .vjs-fullscreen-control, .plyr__control--fullscreen, .jw-icon-fullscreen, shreddit-fullscreen-button, media-fullscreen-button, vds-fullscreen-button, .xgplayer-fullscreen, xg-icon.xgplayer-fullscreen, [data-e2e*="fullscreen" i], [class*="xgplayer-fullscreen" i], [class*="fullscreenBtn" i], .xg-icon-fullscreen, div.xgplayer-icon-fullscreen, button[class*="fullscreen" i]';
                const findVisibleIn = (scope, depth = 0, visited = new Set) => {
                    if (!scope || depth > 4 || visited.has(scope)) return null;
                    visited.add(scope);
                    if (scope.classList && scope.classList.contains("omni-shadow-host")) return null;
                    if (typeof scope.querySelectorAll === "function") {
                        const matches = scope.querySelectorAll(fsSelectors);
                        for (let i = 0; i < matches.length; i++) {
                            const btn = matches[i];
                            if (btn && (!btn.closest || !btn.closest(".omni-shadow-host"))) {
                                if (btn.shadowRoot) {
                                    const innerBtn = findVisibleIn(btn.shadowRoot, depth + 1, visited);
                                    if (innerBtn) return innerBtn;
                                    const anyInnerBtn = btn.shadowRoot.querySelector("button");
                                    if (anyInnerBtn && this._isControlElementRendered(anyInnerBtn)) return anyInnerBtn;
                                }
                                if (this._isControlElementRendered(btn)) {
                                    return btn;
                                }
                            }
                        }
                    }
                    if (scope.shadowRoot) {
                        const fromOwnShadow = findVisibleIn(scope.shadowRoot, depth + 1, visited);
                        if (fromOwnShadow) return fromOwnShadow;
                    }
                    if (typeof scope.querySelectorAll === "function") {
                        const allEls = scope.querySelectorAll("*");
                        const maxScan = Math.min(allEls.length, 1500);
                        for (let i = 0; i < maxScan; i++) {
                            const el = allEls[i];
                            if (el && el.shadowRoot && (!el.classList || !el.classList.contains("omni-shadow-host"))) {
                                const found = findVisibleIn(el.shadowRoot, depth + 1, visited);
                                if (found) return found;
                            }
                        }
                    }
                    return null;
                };
                try {
                    const playerContainer = this.video && typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
                    const fromContainer = findVisibleIn(playerContainer);
                    if (fromContainer) return fromContainer;
                    const rootNode = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                    if (rootNode && rootNode !== document) {
                        const fromShadow = findVisibleIn(rootNode);
                        if (fromShadow) return fromShadow;
                    }
                    const hostEl = rootNode && rootNode.host ? rootNode.host : null;
                    if (hostEl) {
                        const fromHost = findVisibleIn(hostEl);
                        if (fromHost) return fromHost;
                        if (typeof hostEl.closest === "function") {
                            const parentPlayer = hostEl.closest('.html5-video-player, [data-player], .player-container, shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]');
                            const fromParentPlayer = findVisibleIn(parentPlayer);
                            if (fromParentPlayer) return fromParentPlayer;
                        }
                    }
                    const fromParent = findVisibleIn(this.video && this.video.parentElement);
                    if (fromParent) return fromParent;
                } catch (e) {}
                return null;
            }
            _getTightPlayerAncestors(maxDepth = 5) {
                const result = [];
                if (!this.video) return result;
                let vRect = null;
                try {
                    vRect = this.video.getBoundingClientRect();
                } catch (e) {}
                const hasRect = !!(vRect && vRect.width > 0 && vRect.height > 0);
                const getParentOrHost = node => {
                    if (!node) return null;
                    if (node.parentElement) return node.parentElement;
                    const root = typeof node.getRootNode === "function" ? node.getRootNode() : null;
                    return root && root !== document && root.host ? root.host : null;
                };
                let cur = getParentOrHost(this.video);
                let depth = 0;
                while (cur && depth < maxDepth && cur !== document.body && cur !== document.documentElement) {
                    try {
                        if (cur.querySelectorAll && cur.querySelectorAll("video").length > 1) break;
                        if (cur.classList && (cur.classList.contains("video-card") || cur.classList.contains("ytp-inline-preview-mode"))) {
                            cur = getParentOrHost(cur);
                            depth++;
                            continue;
                        }
                        if (hasRect) {
                            const aRect = cur.getBoundingClientRect();
                            if (aRect.width > vRect.width * 1.45 + 40 || aRect.height > vRect.height * 1.6 + 80) {
                                break;
                            }
                        }
                        result.push(cur);
                    } catch (e) {
                        break;
                    }
                    cur = getParentOrHost(cur);
                    depth++;
                }
                return result;
            }
            _isSingleVideoEmbedFrame() {
                if (!this.video || typeof window === "undefined" || window === window.top) return false;
                try {
                    const lightCount = document.querySelectorAll("video").length;
                    const totalVideos = lightCount > 0 ? lightCount : typeof activeControllers !== "undefined" ? activeControllers.size : 0;
                    if (totalVideos !== 1) return false;
                    const vRect = this.video.getBoundingClientRect();
                    return vRect.width >= window.innerWidth * .5 && vRect.height >= window.innerHeight * .5;
                } catch (e) {
                    return false;
                }
            }
            hasNativePlayerControls(preFoundFsBtn) {
                if (!this.video) return false;
                if (window.__TEST_BENCH__ || window.location && (window.location.pathname.includes("test.html") || window.location.pathname.includes("settings.html"))) {
                    return false;
                }
                const isTikTok = (window.location.hostname || "").includes("tiktok.com");
                if (isTikTok) {
                    return false;
                }
                if (this._isInlinePreviewVideo()) {
                    return false;
                }
                const activeFsEl = document.fullscreenElement || document.webkitFullscreenElement;
                if (this._isPageFullscreen || activeFsEl === this.video) {
                    return Boolean(this.video.hasAttribute("controls") || this.video.controls === true);
                }
                try {
                    const fsBtn = preFoundFsBtn !== undefined ? preFoundFsBtn : this.findNativeFullscreenButton();
                    if (fsBtn && fsBtn.isConnected) {
                        return true;
                    }
                } catch (e) {}
                try {
                    const player = this.video && typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, shreddit-player-2, [class*="player-container" i], [class*="video-player" i], .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : this.video ? this.video.parentElement : null;
                    if (player && player !== document.body && player !== document.documentElement) {
                        if (player.classList && (player.classList.contains("video-card") || player.classList.contains("ytp-inline-preview-mode"))) {
                            return false;
                        }
                        const controlsEls = player.querySelectorAll('.ytp-chrome-bottom, .ytp-progress-bar, .vjs-control-bar, .plyr__controls, .jw-controls, .jw-controlbar, .vp-controls, [class*="control-bar" i]:not([class*="omni-"]), [class*="controls-bar" i]:not([class*="omni-"]), [class*="player-controls" i]:not([class*="omni-"])');
                        for (let i = 0; i < controlsEls.length; i++) {
                            if (this._isControlElementRendered(controlsEls[i])) {
                                return true;
                            }
                        }
                        if (player.classList && (player.classList.contains("ytp-fullscreen") || player.classList.contains("vjs-fullscreen") || player.classList.contains("jw-flag-fullscreen") || player.classList.contains("plyr--fullscreen-active") || player.classList.contains("is-fullscreen") || player.classList.contains("fullscreen"))) {
                            return true;
                        }
                        const sliders = player.querySelectorAll('input[type="range"]:not([class*="omni-"]), [role="slider"]:not([class*="omni-"])');
                        for (let i = 0; i < sliders.length; i++) {
                            if (this._isControlElementRendered(sliders[i])) {
                                return true;
                            }
                        }
                        const controlButtons = player.querySelectorAll('button:not([class*="omni-"]), [role="button"]:not([class*="omni-"])');
                        let renderedBtnCount = 0;
                        for (let i = 0; i < controlButtons.length; i++) {
                            if (this._isControlElementRendered(controlButtons[i])) {
                                renderedBtnCount++;
                                if (renderedBtnCount >= 3) return true;
                            }
                        }
                    }
                } catch (e) {}
                try {
                    const strictBarSelector = '.ytp-chrome-bottom, .ytp-progress-bar, .vjs-control-bar, .plyr__controls, .jw-controls, .jw-controlbar, .vp-controls, [class*="control-bar" i]:not([class*="omni-"]), [class*="controls-bar" i]:not([class*="omni-"]), [class*="player-controls" i]:not([class*="omni-"])';
                    const strictSliderSelector = 'input[type="range"]:not([class*="omni-"]), [role="slider"]:not([class*="omni-"]), media-time-range, vds-time-slider';
                    const hasStrictControlsIn = (scope, depth = 0, visited = new Set) => {
                        if (!scope || depth > 4 || visited.has(scope)) return false;
                        visited.add(scope);
                        if (scope.classList && scope.classList.contains("omni-shadow-host")) return false;
                        if (typeof scope.querySelectorAll === "function") {
                            const bars = scope.querySelectorAll(strictBarSelector);
                            for (let i = 0; i < bars.length; i++) {
                                if ((!bars[i].closest || !bars[i].closest(".omni-shadow-host")) && this._isControlElementRendered(bars[i])) return true;
                            }
                            const sliders = scope.querySelectorAll(strictSliderSelector);
                            for (let i = 0; i < sliders.length; i++) {
                                if ((!sliders[i].closest || !sliders[i].closest(".omni-shadow-host")) && this._isControlElementRendered(sliders[i])) return true;
                            }
                        }
                        if (scope.shadowRoot && hasStrictControlsIn(scope.shadowRoot, depth + 1, visited)) return true;
                        if (typeof scope.querySelectorAll === "function") {
                            const allEls = scope.querySelectorAll("*");
                            const maxScan = Math.min(allEls.length, 1500);
                            for (let i = 0; i < maxScan; i++) {
                                const el = allEls[i];
                                if (el && el.shadowRoot && (!el.classList || !el.classList.contains("omni-shadow-host"))) {
                                    if (hasStrictControlsIn(el.shadowRoot, depth + 1, visited)) return true;
                                }
                            }
                        }
                        return false;
                    };
                    const strictVisited = new Set;
                    const videoRoot = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                    if (videoRoot && videoRoot !== document && hasStrictControlsIn(videoRoot, 0, strictVisited)) {
                        return true;
                    }
                    if (activeFsEl && activeFsEl !== this.video && activeFsEl !== document.body && activeFsEl !== document.documentElement && isVideoInFullscreen(this.video, activeFsEl)) {
                        if (hasStrictControlsIn(activeFsEl, 0, strictVisited)) return true;
                    }
                    const tightAncestors = this._getTightPlayerAncestors(5);
                    for (let i = 0; i < tightAncestors.length; i++) {
                        if (hasStrictControlsIn(tightAncestors[i], 0, strictVisited)) return true;
                    }
                    if (this._isSingleVideoEmbedFrame()) {
                        if (hasStrictControlsIn(document.body || document, 0, strictVisited)) return true;
                    }
                } catch (e) {}
                if (this.video.hasAttribute("controls") || this.video.controls === true) {
                    return true;
                }
                return false;
            }
            savePreFullscreenControlsState() {
                if (this._wasControlsForcedBeforeFs === undefined || this._wasControlsForcedBeforeFs === null) {
                    const isCurrentlyActive = !!(this.isControlsForced && this.controlsBar && !this.controlsBar.classList.contains("hidden"));
                    this._wasControlsForcedBeforeFs = isCurrentlyActive;
                    this._wasGlobalForcedBeforeFs = ctx.isControlsForcedGlobal;
                }
            }
            restorePreFullscreenControlsState() {
                if (this._wasControlsForcedBeforeFs !== undefined && this._wasControlsForcedBeforeFs !== null) {
                    const restoreState = this._wasControlsForcedBeforeFs;
                    const restoreGlobal = this._wasGlobalForcedBeforeFs;
                    this._wasControlsForcedBeforeFs = null;
                    this._wasGlobalForcedBeforeFs = null;
                    ctx.isControlsForcedGlobal = restoreGlobal;
                    this.isControlsForced = restoreState;
                    if (this.controlsBar) {
                        if (restoreState) {
                            this.controlsBar.classList.remove("hidden");
                            this.controlsBar.classList.remove("hover-hidden");
                            this.updatePosition();
                            this.invalidateFullscreenCache();
                            this.updateControlsBarState(true);
                            if (ctx.currentConfig.autoHideButtons !== false) {
                                this.scheduleControlsBarAutoHide();
                            }
                        } else {
                            this.controlsBar.classList.add("hover-hidden");
                            this.controlsBar.classList.add("hidden");
                            if (this.controlsBarAutoHideTimer) {
                                clearTimeout(this.controlsBarAutoHideTimer);
                                this.controlsBarAutoHideTimer = null;
                            }
                        }
                    }
                    if (typeof this.updateProgressBarButtonState === "function") {
                        this.updateProgressBarButtonState();
                    }
                }
            }
            ensureCleanViewStyles(rootNode) {
                const targetRoot = rootNode || document;
                const styleId = "gvc-clean-view-styles";
                try {
                    const existing = typeof targetRoot.getElementById === "function" ? targetRoot.getElementById(styleId) : typeof targetRoot.querySelector === "function" ? targetRoot.querySelector(`#${styleId}`) : null;
                    if (existing) return;
                    const styleEl = document.createElement("style");
                    styleEl.id = styleId;
                    styleEl.textContent = `\n          [data-gvc-clean-player="1"] :where(:not(video):not([data-gvc-clean-keep="1"]):not(.omni-shadow-host)) {\n            opacity: 0 !important;\n            visibility: hidden !important;\n            pointer-events: none !important;\n          }\n          [data-gvc-clean-player="1"] video {\n            opacity: 1 !important;\n            visibility: visible !important;\n          }\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [data-gvc-clean-sub="1"],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [data-gvc-clean-sub="1"] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .ytp-caption-window-container,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .ytp-caption-window-container *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .caption-window,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .caption-window *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .vjs-text-track-display,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .vjs-text-track-display *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .plyr__captions,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .plyr__captions *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-captions,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-captions *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-subs,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-subs *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] #subs,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] #subs *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-text-track-container,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-text-track-container *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .vp-captions,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .vp-captions *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .player-timedtext,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .player-timedtext *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .shaka-text-container,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .shaka-text-container *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .art-subtitle,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .art-subtitle *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .dplayer-subtitle,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .dplayer-subtitle *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .xgplayer-texttrack,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .xgplayer-texttrack *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .libassjs-canvas-parent,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .libassjs-canvas-parent *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] canvas.libassjs-canvas,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-text-track-cue,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] .jw-text-track-cue *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="text-track" i],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="text-track" i] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="caption-window" i],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="caption-window" i] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="subtitles-container" i],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="subtitles-container" i] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="subtitle-container" i],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="subtitle-container" i] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="captions-container" i],\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="captions-container" i] *,\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="cue" i]:not(button):not([role="button"]),\n          [data-gvc-clean-player="1"][data-gvc-clean-keep-subs="1"] [class*="cue" i]:not(button):not([role="button"]) * {\n            opacity: 1 !important;\n            visibility: visible !important;\n          }\n          [data-gvc-clean-player="1"] video::-webkit-media-controls,\n          [data-gvc-clean-player="1"] video::-webkit-media-controls-enclosure,\n          [data-gvc-clean-player="1"] video::-webkit-media-controls-panel {\n            display: none !important;\n            opacity: 0 !important;\n            visibility: hidden !important;\n          }\n          [data-gvc-clean-player="1"]:not([data-gvc-clean-keep-subs="1"]) video::-webkit-media-text-track-container {\n            display: none !important;\n            opacity: 0 !important;\n            visibility: hidden !important;\n          }\n        `;
                    if (targetRoot === document) {
                        (document.head || document.documentElement).appendChild(styleEl);
                    } else if (typeof targetRoot.appendChild === "function") {
                        targetRoot.appendChild(styleEl);
                    }
                } catch (e) {}
            }
            restoreCleanView() {
                if (!this._isCleanViewActive) return;
                this._isCleanViewActive = false;
                const wasBarForced = !!this._cleanViewSavedControlsForced;
                const wasBarVisible = !!this._cleanViewSavedControlsVisible;
                this._cleanViewSavedControlsForced = false;
                this._cleanViewSavedControlsVisible = false;
                if (wasBarForced) {
                    this.isControlsForced = true;
                }
                if (this.container) this.updateVisibility();
                if (wasBarForced && wasBarVisible && this.controlsBar && !ctx.isGloballyPaused && !isDomainExcluded() && !ctx.isGloballyHidden && !ctx.isSupportActive) {
                    this.controlsBar.classList.remove("hidden");
                    this.controlsBar.classList.remove("hover-hidden");
                    if (typeof this.updateControlsBarState === "function") this.updateControlsBarState();
                    if (typeof this.updatePosition === "function") this.updatePosition();
                    if (!this.isControlsBarPinned && typeof this.scheduleControlsBarAutoHide === "function") {
                        this.scheduleControlsBarAutoHide();
                    }
                }
                try {
                    if (this._cleanViewContainer) {
                        this._cleanViewContainer.removeAttribute("data-gvc-clean-player");
                        this._cleanViewContainer.removeAttribute("data-gvc-clean-keep-subs");
                        this._cleanViewContainer = null;
                    }
                    if (Array.isArray(this._cleanViewKeptEls)) {
                        this._cleanViewKeptEls.forEach(el => {
                            try {
                                if (el) {
                                    el.removeAttribute("data-gvc-clean-keep");
                                    el.removeAttribute("data-gvc-clean-sub");
                                }
                            } catch (e) {}
                        });
                        this._cleanViewKeptEls = null;
                    }
                    if (this.video) {
                        if (this._cleanViewSavedControls !== undefined) {
                            this.video.controls = this._cleanViewSavedControls;
                            this._cleanViewSavedControls = undefined;
                        }
                        if (Array.isArray(this._cleanViewSavedTracks)) {
                            this._cleanViewSavedTracks.forEach(({track: track, mode: mode}) => {
                                try {
                                    if (track) track.mode = mode;
                                } catch (e) {}
                            });
                            this._cleanViewSavedTracks = null;
                        }
                    }
                } catch (e) {}
            }
            ensureVideoTransformStyles(rootNode) {
                try {
                    const isDoc = !rootNode || rootNode === document;
                    const target = isDoc ? document.head || document.documentElement : rootNode;
                    if (!target) return;
                    const styleId = "gvc-video-transform-styles";
                    const existing = isDoc ? document.getElementById(styleId) : rootNode.querySelector ? rootNode.querySelector("#" + styleId) : null;
                    if (existing) return;
                    const style = document.createElement("style");
                    style.id = styleId;
                    style.textContent = `\n          video.gvc-video-mirrored,\n          video.gvc-page-fullscreen-video.gvc-video-mirrored {\n            transform: scaleX(-1) !important;\n          }\n          video.gvc-video-transformed,\n          video.gvc-page-fullscreen-video.gvc-video-transformed {\n            transform: var(--gvc-video-transform, none) !important;\n            transform-origin: center center !important;\n          }\n          video.gvc-video-zoomed,\n          video.gvc-page-fullscreen-video.gvc-video-zoomed {\n            cursor: grab !important;\n            clip-path: var(--gvc-video-clip-path, none) !important;\n          }\n          video.gvc-video-panning {\n            cursor: grabbing !important;\n            user-select: none !important;\n          }\n          video.gvc-video-fill-stretch,\n          video.gvc-page-fullscreen-video.gvc-video-fill-stretch {\n            object-fit: fill !important;\n            object-position: center center !important;\n          }\n          video.gvc-video-fill-cover,\n          video.gvc-page-fullscreen-video.gvc-video-fill-cover {\n            object-fit: cover !important;\n            object-position: center center !important;\n          }\n          .html5-video-container:has(video.gvc-video-fill) {\n            width: 100% !important;\n            height: 100% !important;\n          }\n          .html5-video-container > video.gvc-video-fill {\n            width: 100% !important;\n            height: 100% !important;\n            left: 0 !important;\n            top: 0 !important;\n          }\n          video.gvc-video-fill:fullscreen,\n          video.gvc-video-fill:-webkit-full-screen {\n            width: 100vw !important;\n            height: 100vh !important;\n          }\n          video.gvc-page-fullscreen-video.gvc-video-fill {\n            width: 100vw !important;\n            height: 100vh !important;\n            top: 0 !important;\n            left: 0 !important;\n          }\n        `;
                    target.appendChild(style);
                } catch (e) {}
            }
            applyVideoTransform() {
                if (!this.video || !this.video.isConnected) return;
                const rootNode = typeof this.video.getRootNode === "function" ? this.video.getRootNode() : document;
                this.ensureVideoTransformStyles(document);
                if (rootNode && rootNode !== document) {
                    this.ensureVideoTransformStyles(rootNode);
                }
                const deg = this.rotateEnabled ? (this._rotateDeg || 0) % 360 : 0;
                const zoom = this._zoomLevel || 1;
                const panX = this._panX || 0;
                const panY = this._panY || 0;
                const mirrored = !!this._isMirrored;
                const isActive = mirrored || deg !== 0 || zoom > 1.001 || panX !== 0 || panY !== 0;
                if (!isActive) {
                    try {
                        this.video.classList.remove("gvc-video-mirrored", "gvc-video-transformed", "gvc-video-zoomed", "gvc-video-panning");
                        this.video.style.removeProperty("--gvc-video-transform");
                        this.video.style.removeProperty("--gvc-video-clip-path");
                        if (this._isPageFullscreen) {
                            this.video.style.setProperty("transform", "none", "important");
                        }
                    } catch (e) {}
                    return;
                }
                const parts = [];
                const tx = Math.round(panX);
                const ty = Math.round(panY);
                if (tx !== 0 || ty !== 0) {
                    parts.push(`translate(${tx}px, ${ty}px)`);
                }
                let scale = zoom;
                const vw = this.video.clientWidth || this.video.offsetWidth || this.video.videoWidth || 16;
                const vh = this.video.clientHeight || this.video.offsetHeight || this.video.videoHeight || 9;
                if (deg !== 0) {
                    if (vw > 0 && vh > 0) {
                        const rad = deg * Math.PI / 180;
                        const cos = Math.abs(Math.cos(rad));
                        const sin = Math.abs(Math.sin(rad));
                        const rotW = vw * cos + vh * sin;
                        const rotH = vw * sin + vh * cos;
                        scale *= Math.min(vw / rotW, vh / rotH);
                    }
                }
                const appliedScale = Math.abs(scale - 1) > .001 ? Number(scale.toFixed(4)) : 1;
                if (appliedScale !== 1) {
                    parts.push(`scale(${appliedScale.toFixed(4)})`);
                }
                if (mirrored) {
                    parts.push("scaleX(-1)");
                }
                if (deg !== 0) {
                    parts.push(`rotate(${deg}deg)`);
                }
                const tStr = parts.join(" ");
                let clipPathVal = "";
                if (zoom > 1.001 && vw > 0 && vh > 0 && appliedScale > 0) {
                    const cx = vw / 2;
                    const cy = vh / 2;
                    const rad = deg * Math.PI / 180;
                    const cos = Math.cos(rad);
                    const sin = Math.sin(rad);
                    const corners = [ [ 0, 0 ], [ vw, 0 ], [ vw, vh ], [ 0, vh ] ];
                    const pts = corners.map(([px, py]) => {
                        const u3 = px - cx - tx;
                        const v3 = py - cy - ty;
                        const u2 = u3 / appliedScale;
                        const v2 = v3 / appliedScale;
                        const u1 = mirrored ? -u2 : u2;
                        const v1 = v2;
                        const u0 = deg !== 0 ? u1 * cos + v1 * sin : u1;
                        const v0 = deg !== 0 ? -u1 * sin + v1 * cos : v1;
                        const lx = (cx + u0) / vw * 100;
                        const ly = (cy + v0) / vh * 100;
                        return `${lx.toFixed(3)}% ${ly.toFixed(3)}%`;
                    });
                    clipPathVal = `polygon(${pts.join(", ")})`;
                }
                try {
                    this.video.classList.remove("gvc-video-mirrored");
                    this.video.classList.add("gvc-video-transformed");
                    this.video.classList.toggle("gvc-video-zoomed", zoom > 1.001);
                    this.video.style.setProperty("--gvc-video-transform", tStr);
                    if (clipPathVal) {
                        this.video.style.setProperty("--gvc-video-clip-path", clipPathVal);
                    } else {
                        this.video.style.removeProperty("--gvc-video-clip-path");
                    }
                    if (this._isPageFullscreen) {
                        this.video.style.setProperty("transform", tStr, "important");
                    }
                } catch (e) {}
            }
            toggleMirror() {
                if (!this.video || !this.video.isConnected) return;
                this._isMirrored = !this._isMirrored;
                this.applyVideoTransform();
                this.showHUD(this._isMirrored ? "Mirror: ON" : "Mirror: OFF", !this._isMirrored);
            }
            toggleFill() {
                if (!this.video || !this.video.isConnected) return;
                const rootNode = typeof this.video.getRootNode === "function" ? this.video.getRootNode() : document;
                this.ensureVideoTransformStyles(document);
                if (rootNode && rootNode !== document) {
                    this.ensureVideoTransformStyles(rootNode);
                }
                const prev = this._fillMode || "normal";
                const next = prev === "normal" ? "stretch" : prev === "stretch" ? "cover" : "normal";
                this._fillMode = next;
                this._isFillActive = next !== "normal";
                this.video.classList.toggle("gvc-video-fill", next !== "normal");
                this.video.classList.toggle("gvc-video-fill-stretch", next === "stretch");
                this.video.classList.toggle("gvc-video-fill-cover", next === "cover");
                if (this._isPageFullscreen && this.video.style) {
                    const fsFit = next === "stretch" ? "fill" : next === "cover" ? "cover" : "contain";
                    this.video.style.setProperty("object-fit", fsFit, "important");
                }
                const hudLabel = next === "stretch" ? "Stretch" : next === "cover" ? "Cover" : "Normal";
                this.showHUD(hudLabel, next === "normal");
            }
            toggleCleanView() {
                if (!this.video || !this.video.isConnected) return;
                if (this._isCleanViewActive) {
                    this.restoreCleanView();
                    this.showHUD("Clean View: OFF", true);
                    return;
                }
                const rootNode = typeof this.video.getRootNode === "function" ? this.video.getRootNode() : document;
                this.ensureCleanViewStyles(document);
                if (rootNode && rootNode !== document) {
                    this.ensureCleanViewStyles(rootNode);
                }
                const isNestedFrame = typeof window !== "undefined" && window !== window.top;
                const vRect = this.video.getBoundingClientRect();
                let container = null;
                if (isNestedFrame && document.body && vRect.width >= window.innerWidth - 40 && vRect.height >= window.innerHeight - 40) {
                    container = document.body;
                }
                if (!container) {
                    container = typeof this.video.closest === "function" ? this.video.closest('.preview-stage, .html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
                }
                if (!container) {
                    let curr = this.video.parentElement;
                    let depth = 0;
                    let best = curr;
                    while (curr && curr !== document.body && curr !== document.documentElement && depth < 5) {
                        const r = curr.getBoundingClientRect();
                        if (r.width > 0 && r.height > 0 && Math.abs(r.width - vRect.width) <= 80 && Math.abs(r.height - vRect.height) <= 100) {
                            best = curr;
                        }
                        curr = curr.parentElement;
                        depth++;
                    }
                    container = best && best !== document.body && best !== document.documentElement ? best : this.video.parentElement;
                }
                const keepSubs = ctx.currentConfig.cleanViewKeepSubtitles !== false;
                const keptEls = [];
                const allowBodyContainer = isNestedFrame && container === document.body;
                if (container && (allowBodyContainer || container !== document.body && container !== document.documentElement)) {
                    const getNextComposedParent = el => {
                        if (!el) return null;
                        if (el.parentElement) return el.parentElement;
                        const root = typeof el.getRootNode === "function" ? el.getRootNode() : null;
                        return root && root instanceof ShadowRoot && root.host ? root.host : null;
                    };
                    let node = getNextComposedParent(this.video);
                    while (node && node !== container && node !== document.documentElement) {
                        node.setAttribute("data-gvc-clean-keep", "1");
                        keptEls.push(node);
                        node = getNextComposedParent(node);
                    }
                    if (keepSubs) {
                        container.setAttribute("data-gvc-clean-keep-subs", "1");
                        const markSubEl = subEl => {
                            if (!subEl || subEl.closest(".omni-shadow-host")) return;
                            if (subEl.closest('button, a, [role="button"], [role="menu"], [role="menuitem"], header, .ytp-chrome-top, .ytp-chrome-bottom')) return;
                            subEl.setAttribute("data-gvc-clean-keep", "1");
                            subEl.setAttribute("data-gvc-clean-sub", "1");
                            keptEls.push(subEl);
                            let anc = subEl.parentElement;
                            while (anc && anc !== container && anc !== document.documentElement) {
                                anc.setAttribute("data-gvc-clean-keep", "1");
                                keptEls.push(anc);
                                anc = anc.parentElement;
                            }
                        };
                        try {
                            const subSelector = GVC_SUBTITLE_SELECTOR;
                            const subEls = container.querySelectorAll(subSelector);
                            subEls.forEach(markSubEl);
                            const vArea = vRect.width * vRect.height;
                            if (vArea > 0) {
                                const canvases = container.querySelectorAll("canvas");
                                canvases.forEach(cv => {
                                    if (!cv || cv.hasAttribute("data-gvc-clean-sub")) return;
                                    if (cv.closest(".omni-shadow-host")) return;
                                    const r = cv.getBoundingClientRect();
                                    if (r.width <= 0 || r.height <= 0) return;
                                    const ix = Math.max(0, Math.min(r.right, vRect.right) - Math.max(r.left, vRect.left));
                                    const iy = Math.max(0, Math.min(r.bottom, vRect.bottom) - Math.max(r.top, vRect.top));
                                    if (ix * iy < vArea * .5) return;
                                    const cs = window.getComputedStyle(cv);
                                    const parentCs = cv.parentElement ? window.getComputedStyle(cv.parentElement) : null;
                                    const isOverlayCanvas = cs.pointerEvents === "none" || parentCs && parentCs.pointerEvents === "none" || cs.position === "absolute" || cs.position === "fixed";
                                    if (isOverlayCanvas) {
                                        markSubEl(cv);
                                    }
                                });
                            }
                        } catch (e) {}
                    }
                    container.setAttribute("data-gvc-clean-player", "1");
                    this._cleanViewContainer = container;
                    this._cleanViewKeptEls = keptEls;
                }
                this._cleanViewSavedControls = !!this.video.controls;
                if (this.video.controls) {
                    this.video.controls = false;
                }
                this._cleanViewSavedTracks = [];
                if (!keepSubs && this.video.textTracks && this.video.textTracks.length > 0) {
                    for (let i = 0; i < this.video.textTracks.length; i++) {
                        const track = this.video.textTracks[i];
                        if (track && track.mode === "showing") {
                            this._cleanViewSavedTracks.push({
                                track: track,
                                mode: track.mode
                            });
                            try {
                                track.mode = "hidden";
                            } catch (e) {}
                        }
                    }
                }
                this._cleanViewSavedControlsForced = !!this.isControlsForced;
                this._cleanViewSavedControlsVisible = !!(this.controlsBar && this.isControlsForced && !this.controlsBar.classList.contains("hidden") && !this.controlsBar.classList.contains("hover-hidden"));
                if (typeof this.clearControlsBarAutoHide === "function") this.clearControlsBarAutoHide();
                this._isCleanViewActive = true;
                if (typeof this.closeAllOverlays === "function") this.closeAllOverlays();
                if (typeof this.setSubControlsVisible === "function") this.setSubControlsVisible(false);
                this.updateVisibility();
                this.showHUD("Clean View: ON");
            }
            async toggleFullscreen() {
                try {
                    ensurePageFullscreenStyles(document);
                    const rootNode = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                    if (rootNode && rootNode !== document) {
                        ensurePageFullscreenStyles(rootNode);
                    }
                    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                    const isNestedFrameEarly = typeof window !== "undefined" && window !== window.top;
                    const isTopFrameFs = isNestedFrameEarly && typeof ctx.getTopFrameNativeFullscreen === "function" && ctx.getTopFrameNativeFullscreen();
                    if (isNestedFrameEarly && !fsEl && !this._isPageFullscreen && !(this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video")) && isTopFrameFs) {
                        this._stopCorruptionWatchdog();
                        try {
                            if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
                                chrome.runtime.sendMessage({
                                    type: "requestTopExitFullscreen"
                                }, () => {
                                    if (chrome.runtime && chrome.runtime.lastError) {}
                                });
                            }
                        } catch (e) {}
                        this.restorePreFullscreenControlsState();
                        return;
                    }
                    const isFullscreen = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video") || document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active") || !!fsEl);
                    const nativeFsBtn = this.findNativeFullscreenButton();
                    if (isFullscreen) {
                        this._stopCorruptionWatchdog();
                        const activeFs = document.fullscreenElement || document.webkitFullscreenElement;
                        if (activeFs) {
                            try {
                                if (document.exitFullscreen) await document.exitFullscreen(); else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
                            } catch (e) {}
                        } else if (nativeFsBtn && typeof nativeFsBtn.click === "function") {
                            try {
                                nativeFsBtn.click();
                            } catch (e) {}
                        }
                        for (const c of activeControllers.values()) {
                            if (c && c !== this && c._isPageFullscreen) {
                                try {
                                    await c.exitForcedFullscreen();
                                } catch (e) {}
                            }
                        }
                        if (this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video")) {
                            try {
                                await this.exitForcedFullscreen();
                            } catch (e) {}
                        }
                        try {
                            if (document.documentElement) document.documentElement.classList.remove("gvc-page-fullscreen-active");
                            if (document.body) document.body.classList.remove("gvc-page-fullscreen-active");
                            document.querySelectorAll("#gvc-fullscreen-backdrop").forEach(b => {
                                try {
                                    b.remove();
                                } catch (e) {}
                            });
                            document.querySelectorAll("#gvc-fs-placeholder, [data-gvc-fs-placeholder]").forEach(el => {
                                try {
                                    el.remove();
                                } catch (e) {}
                            });
                            document.querySelectorAll(".gvc-page-fullscreen-suppressed").forEach(el => {
                                el.classList.remove("gvc-page-fullscreen-suppressed");
                                if (el._gvcPrevDisplay) {
                                    el.style.setProperty("display", el._gvcPrevDisplay, el._gvcPrevDisplayPriority || "");
                                } else {
                                    el.style.removeProperty("display");
                                }
                                delete el._gvcPrevDisplay;
                                delete el._gvcPrevDisplayPriority;
                            });
                            document.querySelectorAll(".gvc-page-fullscreen-ancestor").forEach(el => {
                                el.classList.remove("gvc-page-fullscreen-ancestor");
                            });
                            document.querySelectorAll(".gvc-page-fullscreen-video").forEach(el => {
                                el.classList.remove("gvc-page-fullscreen-video");
                            });
                        } catch (e) {}
                        this.restorePreFullscreenControlsState();
                        this.updatePosition();
                        this.updateControlsBarState();
                        return;
                    }
                    this.savePreFullscreenControlsState();
                    const isNestedFrame = typeof window !== "undefined" && window !== window.top;
                    const hasNativeControls = typeof this.hasNativePlayerControls === "function" && this.hasNativePlayerControls(nativeFsBtn);
                    if (hasNativeControls || isNestedFrame) {
                        if (nativeFsBtn && typeof nativeFsBtn.click === "function") {
                            try {
                                nativeFsBtn.click();
                                this._startCorruptionWatchdog();
                                ctx.activeHoveredCtrl = this;
                                ctx.lastHoveredCtrl = this;
                                if (!this._wasControlsForcedBeforeFs && this.isControlsForced) {
                                    this.isControlsForced = false;
                                    if (this.controlsBar) {
                                        this.controlsBar.classList.add("hidden");
                                        this.controlsBar.classList.add("hover-hidden");
                                        this.updateControlsBarState();
                                    }
                                    if (typeof this.updateProgressBarButtonState === "function") {
                                        this.updateProgressBarButtonState();
                                    }
                                }
                                setTimeout(() => {
                                    try {
                                        if (this.video) {
                                            if (!this.video.hasAttribute("tabindex")) this.video.tabIndex = -1;
                                            this.video.focus({
                                                preventScroll: true
                                            });
                                        }
                                    } catch (e) {}
                                }, 80);
                                return;
                            } catch (e) {}
                        }
                        const playerContainerSelector = '.html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]';
                        let playerContainer = this.video && typeof this.video.closest === "function" ? this.video.closest(playerContainerSelector) : null;
                        if (!playerContainer && this.video && typeof this.video.getRootNode === "function") {
                            let curNode = this.video;
                            for (let hop = 0; hop < 4 && !playerContainer && curNode; hop++) {
                                const root = curNode.getRootNode();
                                const host = root && root.host ? root.host : null;
                                if (!host) break;
                                if (typeof host.matches === "function" && host.matches(playerContainerSelector)) {
                                    playerContainer = host;
                                } else if (typeof host.closest === "function") {
                                    playerContainer = host.closest(playerContainerSelector);
                                }
                                curNode = host;
                            }
                        }
                        let targetFs = playerContainer;
                        if (!targetFs) {
                            const tightAncestors = this._getTightPlayerAncestors(5);
                            for (let i = tightAncestors.length - 1; i >= 0; i--) {
                                const anc = tightAncestors[i];
                                if (anc.querySelector && anc.querySelector('[class*="control-bar" i]:not([class*="omni-"]), [class*="controls-bar" i]:not([class*="omni-"]), [class*="player-controls" i]:not([class*="omni-"]), input[type="range"]:not([class*="omni-"]), [role="slider"]:not([class*="omni-"])')) {
                                    targetFs = anc;
                                    break;
                                }
                            }
                        }
                        if (!targetFs && this._isSingleVideoEmbedFrame() && document.documentElement) {
                            targetFs = document.documentElement;
                        }
                        if (!targetFs && this.video && this.video.parentElement && this.video.parentElement !== document.body && this.video.parentElement !== document.documentElement) {
                            const parent = this.video.parentElement;
                            const nonHostChildren = Array.from(parent.children).filter(c => !c.classList || !c.classList.contains("omni-shadow-host"));
                            if (nonHostChildren.length <= 2) {
                                targetFs = parent;
                            }
                        }
                        if (!targetFs) targetFs = this.video;
                        const fsCandidates = targetFs && targetFs !== this.video ? [ targetFs, this.video ] : [ this.video ];
                        for (const fsCandidate of fsCandidates) {
                            const req = fsCandidate ? fsCandidate.requestFullscreen || fsCandidate.webkitRequestFullscreen : null;
                            if (!req) continue;
                            try {
                                await req.call(fsCandidate);
                                this._startCorruptionWatchdog();
                                ctx.activeHoveredCtrl = this;
                                ctx.lastHoveredCtrl = this;
                                if (!this._wasControlsForcedBeforeFs) {
                                    this.isControlsForced = false;
                                    if (this.controlsBar) {
                                        this.controlsBar.classList.add("hidden");
                                        this.controlsBar.classList.add("hover-hidden");
                                        this.updateControlsBarState();
                                    }
                                }
                                if (typeof this.updateProgressBarButtonState === "function") {
                                    this.updateProgressBarButtonState();
                                }
                                this.attachHost();
                                this.updatePosition();
                                return;
                            } catch (e) {}
                        }
                    }
                    await this.enterForcedFullscreen(hasNativeControls);
                } catch (err) {
                    console.warn("Force fullscreen error:", err);
                }
            }
            async enterForcedFullscreen(precomputedHasNativeControls) {
                ensurePageFullscreenStyles(document);
                const rootNode = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                if (rootNode && rootNode !== document) {
                    ensurePageFullscreenStyles(rootNode);
                }
                const enterSeq = this._fsEnterSeq = (this._fsEnterSeq || 0) + 1;
                this._isPageFullscreen = true;
                this.savePreFullscreenControlsState();
                const savedScrollX = window.scrollX || window.pageXOffset || (document.documentElement ? document.documentElement.scrollLeft : 0) || (document.body ? document.body.scrollLeft : 0) || 0;
                const savedScrollY = window.scrollY || window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || (document.body ? document.body.scrollTop : 0) || 0;
                this._fsSavedScroll = {
                    x: savedScrollX,
                    y: savedScrollY
                };
                if (this._fsScrollBlocker) {
                    window.removeEventListener("wheel", this._fsScrollBlocker, {
                        capture: true
                    });
                    window.removeEventListener("touchmove", this._fsScrollBlocker, {
                        capture: true
                    });
                }
                this._fsScrollBlocker = e => {
                    if (!this._isPageFullscreen) return;
                    if (e.target && e.target.closest && e.target.closest(".omni-custom-select-dropdown")) {
                        return;
                    }
                    e.preventDefault();
                };
                window.addEventListener("wheel", this._fsScrollBlocker, {
                    passive: false,
                    capture: true
                });
                window.addEventListener("touchmove", this._fsScrollBlocker, {
                    passive: false,
                    capture: true
                });
                if (this._fsScrollGuard) {
                    window.removeEventListener("scroll", this._fsScrollGuard, {
                        capture: true
                    });
                }
                this._fsScrollGuard = () => {
                    if (!this._isPageFullscreen || !this._fsSavedScroll) return;
                    const curX = window.scrollX || window.pageXOffset || 0;
                    const curY = window.scrollY || window.pageYOffset || 0;
                    if (Math.abs(curX - this._fsSavedScroll.x) > 2 || Math.abs(curY - this._fsSavedScroll.y) > 2) {
                        try {
                            window.scrollTo({
                                left: this._fsSavedScroll.x,
                                top: this._fsSavedScroll.y,
                                behavior: "instant"
                            });
                        } catch (e) {
                            window.scrollTo(this._fsSavedScroll.x, this._fsSavedScroll.y);
                        }
                    }
                };
                window.addEventListener("scroll", this._fsScrollGuard, {
                    passive: true,
                    capture: true
                });
                try {
                    const allPageVideos = new Set(document.querySelectorAll("video"));
                    if (activeControllers) {
                        for (const v of activeControllers.keys()) {
                            if (v) allPageVideos.add(v);
                        }
                    }
                    allPageVideos.forEach(v => {
                        if (v && v !== this.video && !v.paused) {
                            try {
                                v.pause();
                            } catch (_) {}
                        }
                    });
                } catch (_) {}
                if (this._fsOtherVideoBlocker) {
                    document.removeEventListener("play", this._fsOtherVideoBlocker, true);
                }
                this._fsOtherVideoBlocker = e => {
                    if (!this._isPageFullscreen) return;
                    const t = (e && typeof e.composedPath === "function" ? e.composedPath()[0] : null) || e && e.target;
                    if (t && t.tagName === "VIDEO" && t !== this.video) {
                        try {
                            t.pause();
                        } catch (_) {}
                    }
                };
                document.addEventListener("play", this._fsOtherVideoBlocker, true);
                if (this.video && !this._fsOrigPause) {
                    this._fsOrigPause = this.video.pause;
                    const ctrl = this;
                    this.video.pause = function(...args) {
                        const isPiP = document.pictureInPictureElement === this || this.webkitPresentationMode === "picture-in-picture";
                        const isEnded = !!this.ended || this.duration > 0 && isFinite(this.duration) && this.currentTime >= this.duration;
                        const isExplicitBypass = !!this.__gvc_bypass_pause || this.dataset && !!this.dataset.gvcBypassPause;
                        const isUserGesture = Date.now() - ctx.lastUserInteractionTime < 1e3 || ctrl._userRequestedPause || ctrl._isScrubbing || isPiP || isEnded || isExplicitBypass;
                        if (ctrl._isPageFullscreen && !isUserGesture) {
                            return;
                        }
                        return ctrl._fsOrigPause.apply(this, args);
                    };
                }
                const hasNativeControls = typeof precomputedHasNativeControls === "boolean" ? precomputedHasNativeControls : typeof this.hasNativePlayerControls === "function" && this.hasNativePlayerControls();
                if (!hasNativeControls) {
                    this.isControlsForced = true;
                    if (this.controlsBar) {
                        this.controlsBar.classList.remove("hidden");
                        this.controlsBar.classList.remove("hover-hidden");
                        this.controlsBar.style.display = "";
                        this.controlsBar.style.visibility = "";
                        this.updateControlsBarState();
                        if (ctx.currentConfig.autoHideButtons !== false) {
                            this.scheduleControlsBarAutoHide();
                        }
                    }
                    if (typeof this.updateProgressBarButtonState === "function") {
                        this.updateProgressBarButtonState();
                    }
                } else {
                    if (!this._wasControlsForcedBeforeFs) {
                        this.isControlsForced = false;
                        if (this.controlsBar) {
                            this.controlsBar.classList.add("hidden");
                            this.controlsBar.classList.add("hover-hidden");
                        }
                    }
                }
                this.invalidateFullscreenCache();
                this.updateControlsBarState(true);
                let backdrop = document.getElementById("gvc-fullscreen-backdrop");
                if (!backdrop) {
                    backdrop = document.createElement("div");
                    backdrop.id = "gvc-fullscreen-backdrop";
                    (document.body || document.documentElement).appendChild(backdrop);
                }
                backdrop.style.display = "block";
                if (!backdrop._hasGvcListener) {
                    backdrop._hasGvcListener = true;
                    backdrop.addEventListener("pointerdown", () => {
                        for (const ctrl of activeControllers.values()) {
                            if (ctrl && ctrl._isPageFullscreen) {
                                if (!ctrl.video || ctrl.video.ended || !ctrl.video.isConnected || ctrl.video.offsetWidth === 0) {
                                    ctrl.handlePlaybackCorruption("backdrop click on inactive video");
                                }
                            }
                        }
                    });
                }
                let savedVideoMetrics = null;
                if (this.video && this.video.parentNode) {
                    try {
                        const rect = this.video.getBoundingClientRect();
                        const comp = window.getComputedStyle(this.video);
                        savedVideoMetrics = {
                            w: rect.width > 0 ? rect.width : this.video.clientWidth || 300,
                            h: rect.height > 0 ? rect.height : this.video.clientHeight || 400,
                            display: comp.display === "inline" || comp.display === "inline-block" ? "inline-block" : "block",
                            maxWidth: comp.maxWidth,
                            maxHeight: comp.maxHeight,
                            margin: comp.margin || "0",
                            boxSizing: comp.boxSizing || "border-box"
                        };
                    } catch (_) {}
                }
                this._fsResetAncestors = [];
                this._fsResetInlineStyles = new Map;
                const ancestorPlans = [];
                let el = this.video;
                while (el) {
                    const parent = el.parentElement || (el.getRootNode && el.getRootNode() !== document ? el.getRootNode().host : null) || el.parentNode;
                    if (!parent || parent === document || parent === document.documentElement) break;
                    el = parent;
                    if (el === document.body) break;
                    try {
                        const prev = {
                            position: el.style.position || "",
                            transform: el.style.transform || "",
                            willChange: el.style.willChange || "",
                            contain: el.style.contain || "",
                            perspective: el.style.perspective || "",
                            filter: el.style.filter || "",
                            backdropFilter: el.style.backdropFilter || "",
                            clipPath: el.style.clipPath || "",
                            clip: el.style.clip || "",
                            mask: el.style.mask || "",
                            webkitMask: el.style.webkitMask || "",
                            overflow: el.style.overflow || "",
                            overflowX: el.style.overflowX || "",
                            overflowY: el.style.overflowY || "",
                            contentVisibility: el.style.contentVisibility || "",
                            zIndex: el.style.zIndex || "",
                            marginTop: el.style.marginTop || "",
                            marginLeft: el.style.marginLeft || ""
                        };
                        const comp = window.getComputedStyle(el);
                        const isScrollable = el.scrollHeight > el.clientHeight && (comp.overflowY === "auto" || comp.overflowY === "scroll") || el.scrollWidth > el.clientWidth && (comp.overflowX === "auto" || comp.overflowX === "scroll") || el.scrollTop > 0 || el.scrollLeft > 0;
                        if (isScrollable) {
                            prev.savedScrollTop = el.scrollTop;
                            prev.savedScrollLeft = el.scrollLeft;
                        }
                        ancestorPlans.push({
                            el: el,
                            prev: prev,
                            isScrollable: isScrollable,
                            isStatic: comp.position === "static",
                            needsContainReset: Boolean(comp.contain && comp.contain !== "none" || prev.contain),
                            needsContentVisReset: Boolean(comp.contentVisibility && comp.contentVisibility !== "visible" || prev.contentVisibility)
                        });
                    } catch (e) {}
                }
                for (let i = 0; i < ancestorPlans.length; i++) {
                    const plan = ancestorPlans[i];
                    const anc = plan.el;
                    try {
                        this._fsResetInlineStyles.set(anc, plan.prev);
                        this._fsResetAncestors.push(anc);
                        anc.classList.add("gvc-page-fullscreen-ancestor");
                        anc.style.setProperty("transform", "none", "important");
                        anc.style.setProperty("will-change", "none", "important");
                        if (plan.needsContainReset) {
                            anc.style.setProperty("contain", "none", "important");
                        }
                        anc.style.setProperty("perspective", "none", "important");
                        anc.style.setProperty("filter", "none", "important");
                        anc.style.setProperty("backdrop-filter", "none", "important");
                        anc.style.setProperty("clip-path", "none", "important");
                        anc.style.setProperty("clip", "auto", "important");
                        anc.style.setProperty("mask", "none", "important");
                        anc.style.setProperty("-webkit-mask", "none", "important");
                        if (!plan.isScrollable) {
                            anc.style.setProperty("overflow", "visible", "important");
                            anc.style.setProperty("overflow-x", "visible", "important");
                            anc.style.setProperty("overflow-y", "visible", "important");
                        }
                        if (plan.needsContentVisReset) {
                            anc.style.setProperty("content-visibility", "visible", "important");
                        }
                        anc.style.setProperty("z-index", "2147483640", "important");
                        if (plan.isStatic) {
                            anc.style.setProperty("position", "relative", "important");
                        }
                    } catch (e) {}
                }
                this._fsSuppressedElements = [];
                const hostName = (window.location.hostname || "").toLowerCase();
                const suppressList = [ "header", "nav", "aside", '[role="banner"]', '[role="navigation"]' ];
                if (hostName.includes("youtube.com")) {
                    suppressList.push("#masthead-container", "ytd-masthead", "#guide", "#guide-wrapper", "ytd-guide-renderer", "ytd-mini-guide-renderer", "tp-yt-app-drawer", "ytd-rich-grid-renderer > #header", "#chips-wrapper", "#chips", "ytd-feed-filter-chip-bar-renderer", "yt-related-chip-cloud-renderer", "ytd-video-preview #hover-overlays", "ytd-video-preview .ytp-inline-preview-scrim", "ytd-video-preview .ytp-inline-preview-ui", "ytd-video-preview .ytp-chrome-top", "ytd-video-preview .ytp-chrome-bottom");
                } else if (hostName.includes("reddit.com")) {
                    suppressList.push("reddit-header-large", "reddit-sidebar-nav", "#reddit-header");
                } else if (hostName.includes("tiktok.com")) {
                    suppressList.push('[data-e2e*="side-nav" i]', '[data-e2e*="nav" i]', 'div[class*="DivSideNav" i]', 'div[class*="DivHeaderContainer" i]', 'div[class*="DivHeader" i]', 'header[class*="DivHeader" i]', 'div[class*="DivNavWrapper" i]', 'div[class*="DivProfileNav" i]', '[data-e2e="feed-action-item"]', '[class*="DivActionItemContainer" i]', '[class*="DivContentContainer" i]', '[class*="DivDescription" i]', '[class*="DivMusic" i]', '[data-e2e="browse-floting"]', '[class*="DivFloating" i]');
                }
                const suppressSelectors = suppressList.join(", ");
                const subPlayerRoot = findPlayerContainerForSubtitles(this.video);
                const activeSubEls = subPlayerRoot ? findSubtitleContainersInRoot(subPlayerRoot, this.video) : [];
                const ancestorSet = new Set(this._fsResetAncestors);
                const fixedCandidates = document.querySelectorAll(suppressSelectors);
                fixedCandidates.forEach(cand => {
                    const touchesSub = activeSubEls.length > 0 && activeSubEls.some(s => s === cand || cand.contains(s) || s.contains(cand));
                    if (!touchesSub && !ancestorSet.has(cand) && cand !== this.host && !cand.contains(this.video) && !this.video.contains(cand)) {
                        try {
                            if (!cand.classList.contains("gvc-page-fullscreen-suppressed")) {
                                cand._gvcPrevDisplay = cand.style.getPropertyValue("display");
                                cand._gvcPrevDisplayPriority = cand.style.getPropertyPriority("display");
                            }
                            cand.classList.add("gvc-page-fullscreen-suppressed");
                            cand.style.setProperty("display", "none", "important");
                            this._fsSuppressedElements.push(cand);
                        } catch (e) {}
                    }
                });
                if (document.documentElement) document.documentElement.classList.add("gvc-page-fullscreen-active");
                if (document.body) document.body.classList.add("gvc-page-fullscreen-active");
                if (this.video && this.video.parentNode && savedVideoMetrics) {
                    try {
                        if (this._fsPlaceholder) {
                            try {
                                this._fsPlaceholder.remove();
                            } catch (e) {}
                            this._fsPlaceholder = null;
                        }
                        const ph = document.createElement("div");
                        ph.id = "gvc-fs-placeholder";
                        ph.setAttribute("data-gvc-fs-placeholder", "true");
                        const {w: w, h: h, display: display, maxWidth: maxWidth, maxHeight: maxHeight, margin: margin, boxSizing: boxSizing} = savedVideoMetrics;
                        ph.style.setProperty("display", display, "important");
                        ph.style.setProperty("width", `${w}px`, "important");
                        ph.style.setProperty("height", `${h}px`, "important");
                        ph.style.setProperty("min-width", `${w}px`, "important");
                        ph.style.setProperty("min-height", `${h}px`, "important");
                        ph.style.setProperty("max-width", maxWidth !== "none" ? maxWidth : `${w}px`, "important");
                        ph.style.setProperty("max-height", maxHeight !== "none" ? maxHeight : `${h}px`, "important");
                        ph.style.setProperty("visibility", "hidden", "important");
                        ph.style.setProperty("pointer-events", "none", "important");
                        ph.style.setProperty("opacity", "0", "important");
                        ph.style.setProperty("margin", margin, "important");
                        ph.style.setProperty("padding", "0", "important");
                        ph.style.setProperty("border", "none", "important");
                        ph.style.setProperty("box-sizing", boxSizing, "important");
                        ph.style.setProperty("flex-shrink", "0", "important");
                        this.video.parentNode.insertBefore(ph, this.video);
                        this._fsPlaceholder = ph;
                    } catch (phErr) {}
                }
                if (this.video) {
                    this._fsVideoInlineStyles = {
                        position: this.video.style.position || "",
                        top: this.video.style.top || "",
                        left: this.video.style.left || "",
                        width: this.video.style.width || "",
                        height: this.video.style.height || "",
                        maxWidth: this.video.style.maxWidth || "",
                        maxHeight: this.video.style.maxHeight || "",
                        minWidth: this.video.style.minWidth || "",
                        minHeight: this.video.style.minHeight || "",
                        zIndex: this.video.style.zIndex || "",
                        background: this.video.style.background || "",
                        objectFit: this.video.style.objectFit || "",
                        margin: this.video.style.margin || "",
                        padding: this.video.style.padding || "",
                        transform: this.video.style.transform || "",
                        opacity: this.video.style.opacity || "",
                        visibility: this.video.style.visibility || ""
                    };
                    this.video.classList.add("gvc-page-fullscreen-video");
                    this.video.style.setProperty("position", "fixed", "important");
                    this.video.style.setProperty("top", "0px", "important");
                    this.video.style.setProperty("left", "0px", "important");
                    this.video.style.setProperty("width", "100vw", "important");
                    this.video.style.setProperty("height", "100vh", "important");
                    this.video.style.setProperty("max-width", "100vw", "important");
                    this.video.style.setProperty("max-height", "100vh", "important");
                    this.video.style.setProperty("min-width", "100vw", "important");
                    this.video.style.setProperty("min-height", "100vh", "important");
                    this.video.style.setProperty("z-index", "2147483641", "important");
                    this.video.style.setProperty("background", "#000000", "important");
                    const fsFit = this._fillMode === "stretch" ? "fill" : this._fillMode === "cover" ? "cover" : "contain";
                    this.video.style.setProperty("object-fit", fsFit, "important");
                    this.video.style.setProperty("margin", "0", "important");
                    this.video.style.setProperty("padding", "0", "important");
                    this.video.style.setProperty("opacity", "1", "important");
                    this.video.style.setProperty("visibility", "visible", "important");
                    this.applyVideoTransform();
                    requestAnimationFrame(() => {
                        if (this._isPageFullscreen) this.applyVideoTransform();
                    });
                }
                const hostEl = rootNode && rootNode.host ? rootNode.host : null;
                if (hostEl) {
                    hostEl.classList.add("gvc-page-fullscreen-host");
                    this._fsHostElement = hostEl;
                }
                const playerContainer = this.video && typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, ytd-video-preview, [data-player], .player-container, .video-js, .jwplayer, .plyr, shreddit-player, shreddit-player-2, .video-card, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
                if (playerContainer && playerContainer !== this.video && playerContainer !== hostEl) {
                    this._fsPlayerInlineStyles = {
                        position: playerContainer.style.position || "",
                        top: playerContainer.style.top || "",
                        left: playerContainer.style.left || "",
                        width: playerContainer.style.width || "",
                        height: playerContainer.style.height || "",
                        zIndex: playerContainer.style.zIndex || "",
                        background: playerContainer.style.background || ""
                    };
                    playerContainer.classList.add("gvc-page-fullscreen-player");
                    this._fsPlayerContainer = playerContainer;
                    playerContainer.style.setProperty("position", "fixed", "important");
                    playerContainer.style.setProperty("top", "0px", "important");
                    playerContainer.style.setProperty("left", "0px", "important");
                    playerContainer.style.setProperty("width", "100vw", "important");
                    playerContainer.style.setProperty("height", "100vh", "important");
                    playerContainer.style.setProperty("z-index", "2147483640", "important");
                    playerContainer.style.setProperty("background", "#000000", "important");
                }
                const isTikTok = (window.location.hostname || "").includes("tiktok.com");
                const otherMediaSelector = isTikTok ? 'video, .xgplayer-dynamicbg, [class*="xgplayer-dynamicbg" i]' : "video";
                const allOtherMedia = new Set(document.querySelectorAll(otherMediaSelector));
                if (activeControllers) {
                    for (const v of activeControllers.keys()) {
                        if (v) allOtherMedia.add(v);
                    }
                }
                allOtherMedia.forEach(media => {
                    if (media !== this.video && !this.video.contains(media) && !media.contains(this.video)) {
                        try {
                            if (media.tagName === "VIDEO" && !media.paused) {
                                try {
                                    media.pause();
                                } catch (e) {}
                            }
                            if (!media.classList.contains("gvc-page-fullscreen-suppressed")) {
                                media._gvcPrevDisplay = media.style.getPropertyValue("display");
                                media._gvcPrevDisplayPriority = media.style.getPropertyPriority("display");
                            }
                            media.classList.add("gvc-page-fullscreen-suppressed");
                            media.style.setProperty("display", "none", "important");
                            this._fsSuppressedElements.push(media);
                        } catch (e) {}
                    }
                });
                const previewWrapper = this.video && typeof this.video.closest === "function" ? this.video.closest("ytd-video-preview") : null;
                if (previewWrapper && previewWrapper !== playerContainer && previewWrapper !== hostEl) {
                    this._fsPreviewInlineStyles = {
                        position: previewWrapper.style.position || "",
                        top: previewWrapper.style.top || "",
                        left: previewWrapper.style.left || "",
                        width: previewWrapper.style.width || "",
                        height: previewWrapper.style.height || "",
                        zIndex: previewWrapper.style.zIndex || "",
                        background: previewWrapper.style.background || ""
                    };
                    previewWrapper.classList.add("gvc-page-fullscreen-player");
                    this._fsPreviewWrapper = previewWrapper;
                    previewWrapper.style.setProperty("position", "fixed", "important");
                    previewWrapper.style.setProperty("top", "0px", "important");
                    previewWrapper.style.setProperty("left", "0px", "important");
                    previewWrapper.style.setProperty("width", "100vw", "important");
                    previewWrapper.style.setProperty("height", "100vh", "important");
                    previewWrapper.style.setProperty("z-index", "2147483640", "important");
                    previewWrapper.style.setProperty("background", "#000000", "important");
                }
                if (!playerContainer && !previewWrapper && this.video && this.video.parentNode) {
                    try {
                        const localBg = document.createElement("div");
                        localBg.id = "gvc-fullscreen-video-bg";
                        localBg.setAttribute("data-gvc-fs-placeholder", "1");
                        localBg.style.cssText = "position:fixed !important;inset:0 !important;width:100vw !important;height:100vh !important;background:#000000 !important;z-index:2147483640 !important;pointer-events:none !important;";
                        this.video.parentNode.insertBefore(localBg, this.video);
                        this._fsLocalBackdrop = localBg;
                    } catch (e) {}
                }
                const rootEl = document.documentElement;
                const requestFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
                if (requestFs && !document.fullscreenElement) {
                    try {
                        await requestFs.call(rootEl);
                    } catch (fsErr) {}
                }
                if (!this._isPageFullscreen || this._isDestroyed || !this.video || !this.video.isConnected || this._fsEnterSeq !== enterSeq) {
                    if (document.fullscreenElement === rootEl) {
                        try {
                            const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
                            if (exitFs) {
                                const p = exitFs.call(document);
                                if (p && typeof p.catch === "function") p.catch(() => {});
                            }
                        } catch (_) {}
                    }
                    return;
                }
                this._enteredWithNativeFs = !!document.fullscreenElement;
                if (this._fsSavedScroll) {
                    try {
                        window.scrollTo({
                            left: this._fsSavedScroll.x,
                            top: this._fsSavedScroll.y,
                            behavior: "instant"
                        });
                    } catch (e) {
                        window.scrollTo(this._fsSavedScroll.x, this._fsSavedScroll.y);
                    }
                }
                if (this.isDragging || typeof this._cleanupDragListeners === "function") {
                    if (typeof this._cleanupDragListeners === "function") {
                        this._cleanupDragListeners();
                        this._cleanupDragListeners = null;
                    }
                    this.isDragging = false;
                    this.didDrag = false;
                    this.customPosition = null;
                    this._customPositionWasSetInFs = false;
                }
                this.attachHost();
                this.setHovered(true);
                if (this.container) {
                    this.container.classList.remove("hidden");
                    this.container.classList.remove("hover-hidden");
                    this.container.style.display = "";
                    this.container.style.visibility = "visible";
                }
                ctx.activeHoveredCtrl = this;
                ctx.lastHoveredCtrl = this;
                this.updatePosition();
                try {
                    if (this.video) {
                        if (!this.video.hasAttribute("tabindex")) this.video.tabIndex = -1;
                        this.video.focus({
                            preventScroll: true
                        });
                    }
                } catch (e) {}
                if (typeof ctx.unhideCursor === "function") {
                    ctx.unhideCursor();
                }
                if (typeof ctx.scheduleCursorInactivityTimer === "function") {
                    ctx.scheduleCursorInactivityTimer();
                }
                this._fsInertLinks = [];
                try {
                    const linkSet = new Set;
                    let anc = this.video ? this.video.parentElement : null;
                    while (anc && anc !== document.body && anc !== document.documentElement) {
                        if (anc.tagName === "A" && anc.hasAttribute("href")) linkSet.add(anc);
                        anc = anc.parentElement;
                    }
                    const previewScope = this.video && typeof this.video.closest === "function" ? this.video.closest("ytd-video-preview, .html5-video-player, article") : null;
                    if (previewScope && typeof previewScope.querySelectorAll === "function") {
                        previewScope.querySelectorAll("a[href]").forEach(a => {
                            if (a && !a.closest(".omni-shadow-host")) linkSet.add(a);
                        });
                    }
                    linkSet.forEach(a => {
                        a.classList.add("gvc-page-fullscreen-link-inert");
                        this._fsInertLinks.push(a);
                    });
                } catch (_) {}
                this.promoteForcedFullscreenSubtitles();
                this._startCorruptionWatchdog();
            }
            async exitForcedFullscreen() {
                this._fsEnterSeq = (this._fsEnterSeq || 0) + 1;
                if (this._fsInertLinks && this._fsInertLinks.length > 0) {
                    this._fsInertLinks.forEach(a => {
                        try {
                            a.classList.remove("gvc-page-fullscreen-link-inert");
                        } catch (_) {}
                    });
                    this._fsInertLinks = [];
                }
                this.restoreForcedFullscreenSubtitles();
                this._stopCorruptionWatchdog();
                const wasForcedVideo = Boolean(this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
                this._isPageFullscreen = false;
                this._enteredWithNativeFs = false;
                if (this._fsOtherVideoBlocker) {
                    document.removeEventListener("play", this._fsOtherVideoBlocker, true);
                    this._fsOtherVideoBlocker = null;
                }
                if (this._fsOrigPause && this.video) {
                    this.video.pause = this._fsOrigPause;
                    this._fsOrigPause = null;
                }
                if (this._fsScrollBlocker) {
                    window.removeEventListener("wheel", this._fsScrollBlocker, {
                        capture: true
                    });
                    window.removeEventListener("touchmove", this._fsScrollBlocker, {
                        capture: true
                    });
                    this._fsScrollBlocker = null;
                }
                if (this._fsScrollGuard) {
                    window.removeEventListener("scroll", this._fsScrollGuard, {
                        capture: true
                    });
                    this._fsScrollGuard = null;
                }
                if (this._fsPlaceholder) {
                    try {
                        this._fsPlaceholder.remove();
                    } catch (e) {}
                    this._fsPlaceholder = null;
                }
                document.querySelectorAll("#gvc-fs-placeholder, [data-gvc-fs-placeholder]").forEach(el => {
                    try {
                        el.remove();
                    } catch (e) {}
                });
                this.restorePreFullscreenControlsState();
                if (this._fsLocalBackdrop) {
                    try {
                        this._fsLocalBackdrop.remove();
                    } catch (e) {}
                    this._fsLocalBackdrop = null;
                }
                document.querySelectorAll("#gvc-fullscreen-backdrop").forEach(b => {
                    try {
                        b.remove();
                    } catch (e) {}
                });
                if (this.video) {
                    this.video.classList.remove("gvc-page-fullscreen-video");
                }
                this.invalidateFullscreenCache();
                this.updateControlsBarState(true);
                if (this.video) {
                    const vProps = [ "position", "top", "left", "width", "height", "max-width", "max-height", "min-width", "min-height", "z-index", "background", "object-fit", "margin", "padding", "transform", "opacity", "visibility" ];
                    if (this._fsVideoInlineStyles) {
                        vProps.forEach(p => {
                            const camel = p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                            if (this._fsVideoInlineStyles[camel]) {
                                this.video.style.setProperty(p, this._fsVideoInlineStyles[camel]);
                            } else {
                                this.video.style.removeProperty(p);
                            }
                        });
                        this._fsVideoInlineStyles = null;
                    } else if (wasForcedVideo) {
                        vProps.forEach(p => this.video.style.removeProperty(p));
                    }
                    this.applyVideoTransform();
                    requestAnimationFrame(() => {
                        if (!this._isPageFullscreen && this.video && this.video.isConnected) {
                            this.applyVideoTransform();
                        }
                    });
                }
                if (this._fsHostElement) {
                    this._fsHostElement.classList.remove("gvc-page-fullscreen-host");
                    this._fsHostElement = null;
                }
                if (this._fsPlayerContainer) {
                    this._fsPlayerContainer.classList.remove("gvc-page-fullscreen-player");
                    const pProps = [ "position", "top", "left", "width", "height", "z-index", "background" ];
                    if (this._fsPlayerInlineStyles) {
                        pProps.forEach(p => {
                            const camel = p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                            if (this._fsPlayerInlineStyles[camel]) {
                                this._fsPlayerContainer.style.setProperty(p, this._fsPlayerInlineStyles[camel]);
                            } else {
                                this._fsPlayerContainer.style.removeProperty(p);
                            }
                        });
                        this._fsPlayerInlineStyles = null;
                    } else {
                        pProps.forEach(p => this._fsPlayerContainer.style.removeProperty(p));
                    }
                    this._fsPlayerContainer = null;
                }
                if (this._fsPreviewWrapper) {
                    this._fsPreviewWrapper.classList.remove("gvc-page-fullscreen-player");
                    const pwProps = [ "position", "top", "left", "width", "height", "z-index", "background" ];
                    if (this._fsPreviewInlineStyles) {
                        pwProps.forEach(p => {
                            const camel = p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                            if (this._fsPreviewInlineStyles[camel]) {
                                this._fsPreviewWrapper.style.setProperty(p, this._fsPreviewInlineStyles[camel]);
                            } else {
                                this._fsPreviewWrapper.style.removeProperty(p);
                            }
                        });
                        this._fsPreviewInlineStyles = null;
                    } else {
                        pwProps.forEach(p => this._fsPreviewWrapper.style.removeProperty(p));
                    }
                    this._fsPreviewWrapper = null;
                }
                if (document.documentElement) document.documentElement.classList.remove("gvc-page-fullscreen-active");
                if (document.body) document.body.classList.remove("gvc-page-fullscreen-active");
                const ancestorProps = [ "position", "transform", "will-change", "contain", "perspective", "filter", "backdrop-filter", "clip-path", "clip", "mask", "-webkit-mask", "overflow", "overflow-x", "overflow-y", "content-visibility", "z-index", "margin-top", "margin-left" ];
                if (this._fsResetAncestors) {
                    this._fsResetAncestors.forEach(el => {
                        if (!el) return;
                        try {
                            el.classList.remove("gvc-page-fullscreen-ancestor");
                            if (this._fsResetInlineStyles && this._fsResetInlineStyles.has(el)) {
                                const saved = this._fsResetInlineStyles.get(el);
                                ancestorProps.forEach(prop => {
                                    const camel = prop === "-webkit-mask" ? "webkitMask" : prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                                    if (saved[camel]) {
                                        el.style.setProperty(prop, saved[camel]);
                                    } else {
                                        el.style.removeProperty(prop);
                                    }
                                });
                                if (saved.savedScrollTop !== undefined) el.scrollTop = saved.savedScrollTop;
                                if (saved.savedScrollLeft !== undefined) el.scrollLeft = saved.savedScrollLeft;
                            } else {
                                ancestorProps.forEach(prop => el.style.removeProperty(prop));
                            }
                        } catch (e) {}
                    });
                    this._fsResetAncestors = [];
                    this._fsResetInlineStyles = null;
                }
                if (this._fsSuppressedElements) {
                    this._fsSuppressedElements.forEach(el => {
                        try {
                            el.classList.remove("gvc-page-fullscreen-suppressed");
                            if (el._gvcPrevDisplay) {
                                el.style.setProperty("display", el._gvcPrevDisplay, el._gvcPrevDisplayPriority || "");
                            } else {
                                el.style.removeProperty("display");
                            }
                            delete el._gvcPrevDisplay;
                            delete el._gvcPrevDisplayPriority;
                        } catch (e) {}
                    });
                    this._fsSuppressedElements = [];
                }
                try {
                    document.querySelectorAll(".gvc-page-fullscreen-suppressed").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-suppressed");
                        if (el._gvcPrevDisplay) {
                            el.style.setProperty("display", el._gvcPrevDisplay, el._gvcPrevDisplayPriority || "");
                        } else {
                            el.style.removeProperty("display");
                        }
                        delete el._gvcPrevDisplay;
                        delete el._gvcPrevDisplayPriority;
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-ancestor").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-ancestor");
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-video").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-video");
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-player").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-player");
                    });
                } catch (e) {}
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                if (fsEl) {
                    try {
                        if (document.exitFullscreen) {
                            await document.exitFullscreen();
                        } else if (document.webkitExitFullscreen) {
                            await document.webkitExitFullscreen();
                        }
                    } catch (e) {}
                }
                if (typeof ctx.unhideCursor === "function") {
                    ctx.unhideCursor();
                }
                if (this._fsSavedScroll) {
                    const {x: x, y: y} = this._fsSavedScroll;
                    this._fsSavedScroll = null;
                    try {
                        window.scrollTo({
                            left: x,
                            top: y,
                            behavior: "instant"
                        });
                    } catch (e) {
                        window.scrollTo(x, y);
                    }
                }
                if (this._isDestroyed || ctx.isContextCleanedUp) return;
                this.attachHost();
                this.updateControlsBarState();
                this.updatePosition();
                try {
                    window.dispatchEvent(new Event("resize"));
                } catch (e) {}
            }
            hasPlayerErrorState() {
                if (!this.video) return false;
                try {
                    if (this.video.error) return true;
                    const player = typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, ytd-player, .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, [class*="player-container" i], [class*="video-player" i]') : this.video.parentElement || null;
                    if (player && player !== document.body && player !== document.documentElement) {
                        if (player.classList && (player.classList.contains("ytp-error") || player.classList.contains("vjs-error") || player.classList.contains("plyr--error") || player.classList.contains("jw-error") || player.classList.contains("is-error") || player.classList.contains("has-error"))) {
                            return true;
                        }
                        const errEl = player.querySelector('.ytp-error, .ytp-error-content, .vjs-error-display, .jw-error-msg, [class*="error-screen" i], [class*="playback-error" i]');
                        if (errEl && errEl.isConnected) {
                            const style = window.getComputedStyle(errEl);
                            if (style && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0") {
                                return true;
                            }
                        }
                    }
                } catch (e) {}
                return false;
            }
            handlePlaybackCorruption(reason = "unknown") {
                const isCurrentlyFs = !!(this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video") || document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active") || document.fullscreenElement || document.webkitFullscreenElement);
                if (!isCurrentlyFs) {
                    return;
                }
                if (typeof window !== "undefined" && window.__GVC_DEBUG__) {
                    console.warn(`[GVC] Playback failure / quit detected (${reason}). Auto-quitting fullscreen.`);
                }
                this._stopCorruptionWatchdog();
                const wasForcedFs = Boolean(this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
                if (wasForcedFs) {
                    try {
                        this.exitForcedFullscreen();
                    } catch (err) {}
                }
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
                if (fsEl) {
                    try {
                        const exitRes = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
                        if (exitRes && typeof exitRes.catch === "function") {
                            exitRes.catch(() => {});
                        }
                    } catch (e) {}
                }
                try {
                    if (document.documentElement) document.documentElement.classList.remove("gvc-page-fullscreen-active");
                    if (document.body) document.body.classList.remove("gvc-page-fullscreen-active");
                    document.querySelectorAll("#gvc-fullscreen-backdrop").forEach(b => {
                        try {
                            b.remove();
                        } catch (e) {}
                    });
                    document.querySelectorAll("#gvc-fs-placeholder, [data-gvc-fs-placeholder]").forEach(el => {
                        try {
                            el.remove();
                        } catch (e) {}
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-suppressed").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-suppressed");
                        if (el._gvcPrevDisplay) {
                            el.style.setProperty("display", el._gvcPrevDisplay, el._gvcPrevDisplayPriority || "");
                        } else {
                            el.style.removeProperty("display");
                        }
                        delete el._gvcPrevDisplay;
                        delete el._gvcPrevDisplayPriority;
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-ancestor").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-ancestor");
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-video").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-video");
                        el.style.removeProperty("position");
                        el.style.removeProperty("top");
                        el.style.removeProperty("left");
                        el.style.removeProperty("width");
                        el.style.removeProperty("height");
                        el.style.removeProperty("z-index");
                    });
                } catch (e) {}
                if (typeof ctx.unhideCursor === "function") ctx.unhideCursor();
                const isQuit = reason && (reason.includes("quit") || reason.includes("dismissed") || reason.includes("collapsed") || reason.includes("inactive"));
                const hudMsg = isQuit ? "Video Ended" : "Playback Error";
                this.showHUD(hudMsg);
            }
            _startCorruptionWatchdog() {
                this._stopCorruptionWatchdog();
                this._fsEnterTime = Date.now();
                this._fsInitialTime = this.video ? this.video.currentTime : 0;
                this._fsCollapsedCount = 0;
                this._fsEnteredWhilePaused = Boolean(this.video && this.video.paused);
                this._fsCorruptionWatchdog = setInterval(() => {
                    if (!this._isPageFullscreen && !document.fullscreenElement) {
                        this._stopCorruptionWatchdog();
                        return;
                    }
                    if (!this.video || !this.video.isConnected) {
                        this.handlePlaybackCorruption("video detached from DOM");
                        return;
                    }
                    if (this.video.error) {
                        this.handlePlaybackCorruption(`MediaError code ${this.video.error.code}`);
                        return;
                    }
                    if (this.hasPlayerErrorState()) {
                        this.handlePlaybackCorruption("player error state detected");
                        return;
                    }
                    try {
                        if (document.visibilityState === "hidden" || document.hidden) {
                            this._fsCollapsedCount = 0;
                            return;
                        }
                        if (Date.now() - (this._fsEnterTime || 0) >= 1e3) {
                            const isActivelyPlaying = !!(this.video && this.video.currentTime > 0 && !this.video.paused && !this.video.ended);
                            const vRect = this.video.getBoundingClientRect();
                            const isCollapsed = vRect.width === 0 && vRect.height === 0 && (!this.video.getClientRects || this.video.getClientRects().length === 0);
                            if (isCollapsed) {
                                if (!isActivelyPlaying || !this.video.isConnected) {
                                    this._fsCollapsedCount = (this._fsCollapsedCount || 0) + 1;
                                    if (this._fsCollapsedCount >= 4) {
                                        this.handlePlaybackCorruption("video collapsed to 0x0");
                                        return;
                                    }
                                }
                            } else {
                                this._fsCollapsedCount = 0;
                            }
                            if (!isActivelyPlaying && (this.video.hidden || this.video.style.display === "none" || this.video.style.visibility === "hidden")) {
                                this.handlePlaybackCorruption("video hidden by site");
                                return;
                            }
                            const previewWidget = typeof this.video.closest === "function" ? this.video.closest('ytd-video-preview, [class*="inline-preview"], .video-card') : null;
                            if (previewWidget && !isActivelyPlaying && !this._isScrubbing && !this.video.seeking && !this._userRequestedPause && !this._userExplicitlyToggledPlay) {
                                if (previewWidget.hasAttribute("hidden") || previewWidget.style.display === "none" || previewWidget.offsetWidth === 0) {
                                    this.handlePlaybackCorruption("preview player dismissed by site");
                                    return;
                                }
                            }
                        }
                    } catch (e) {}
                    try {
                        const isFeedVideo = !!(this.video && typeof this.video.closest === "function" && this.video.closest('ytd-video-preview, ytd-rich-grid-media, ytd-rich-item-renderer, ytd-compact-video-renderer, shreddit-post, [data-testid*="tweet"], .video-card'));
                        const elapsed = Date.now() - (this._fsEnterTime || 0);
                        if (isFeedVideo && elapsed >= 450 && elapsed <= 3500) {
                            const isRecentUserAction = Date.now() - (ctx.lastUserInteractionTime || 0) < 1500;
                            if (this.video.paused && !this._fsEnteredWhilePaused && !this._userExplicitlyToggledPlay && !this._userRequestedPause && !isRecentUserAction && !this._isScrubbing && !this.video.seeking) {
                                this.handlePlaybackCorruption("hover-to-play video quit playback");
                                return;
                            }
                        }
                    } catch (e) {}
                }, 300);
            }
            _stopCorruptionWatchdog() {
                if (this._fsCorruptionWatchdog) {
                    clearInterval(this._fsCorruptionWatchdog);
                    this._fsCorruptionWatchdog = null;
                }
                this._fsCollapsedCount = 0;
            }
            nextVideo() {
                ctx.triggerUniversalNextVideo(this.video, this);
            }
            previousVideo() {
                ctx.triggerUniversalPrevVideo(this.video, this);
            }
            onRateChange() {
                if (this._isApplyingSpeed) return;
                if (!this.video) return;
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
                const activeHolds = [];
                if (ctx.clickHoldState && ctx.clickHoldState.isHolding && ctx.clickHoldState.controller === this) {
                    activeHolds.push({
                        startTime: ctx.clickHoldState.startTime || 0,
                        targetSpeed: ctx.clickHoldState.targetSpeed
                    });
                }
                if (ctx.spaceHoldState && ctx.spaceHoldState.isHolding2x && ctx.spaceHoldState.controller === this) {
                    const rawSpaceSpeed = Number.isFinite(ctx.spaceHoldState.targetSpeed) ? ctx.spaceHoldState.targetSpeed : ctx.currentConfig.holdSpaceSpeed !== undefined ? Number(ctx.currentConfig.holdSpaceSpeed) || 2 : 2;
                    activeHolds.push({
                        startTime: ctx.spaceHoldState.startTime || 0,
                        targetSpeed: rawSpaceSpeed
                    });
                }
                if (ctx.superSpeedHoldState && ctx.superSpeedHoldState.isHolding && ctx.superSpeedHoldState.controller === this) {
                    const rawSuperSpeed = Number.isFinite(ctx.superSpeedHoldState.targetSpeed) ? ctx.superSpeedHoldState.targetSpeed : Number(ctx.currentConfig.superSpeed) || 3;
                    activeHolds.push({
                        startTime: ctx.superSpeedHoldState.startTime || 0,
                        targetSpeed: rawSuperSpeed
                    });
                }
                if (ctx.favoriteSpeedHoldState && ctx.favoriteSpeedHoldState.isHolding && ctx.favoriteSpeedHoldState.controller === this) {
                    const rawFavSpeed = Number.isFinite(ctx.favoriteSpeedHoldState.targetSpeed) ? ctx.favoriteSpeedHoldState.targetSpeed : Number(ctx.currentConfig.favoriteSpeed) || 2;
                    activeHolds.push({
                        startTime: ctx.favoriteSpeedHoldState.startTime || 0,
                        targetSpeed: rawFavSpeed
                    });
                }
                if (activeHolds.length > 0) {
                    activeHolds.sort((a, b) => b.startTime - a.startTime);
                    const clampedHoldTarget = Math.min(maxSpd, Math.max(.1, Number(activeHolds[0].targetSpeed) || 2));
                    if (Math.abs(this.video.playbackRate - clampedHoldTarget) > .01) {
                        this.setSpeed(clampedHoldTarget, false, false, false);
                    } else {
                        this.updateState();
                    }
                    return;
                }
                const ytPlayerForSpeedmaster = this.video && typeof this.video.closest === "function" ? this.video.closest("#movie_player, .html5-video-player") : null;
                if (ytPlayerForSpeedmaster && ytPlayerForSpeedmaster.classList && ytPlayerForSpeedmaster.classList.contains("ytp-speedmaster-overlay-active") && !isHoldClickActionActive()) {
                    this.updateState();
                    return;
                }
                if (this._manualSpeedLock && Date.now() <= this._manualSpeedLock.until && this._manualSpeedLock.retries < 3) {
                    if (Math.abs(this.video.playbackRate - this._manualSpeedLock.speed) > .01) {
                        this._manualSpeedLock.retries++;
                        this.setSpeed(this._manualSpeedLock.speed, false, false, false);
                        return;
                    }
                }
                const currentRate = this.video.playbackRate;
                if (!ctx.isGloballyPaused && !isDomainExcluded() && typeof currentRate === "number" && !isNaN(currentRate) && currentRate > maxSpd + .01) {
                    this.setSpeed(maxSpd, false, false, false);
                    return;
                }
                if (typeof currentRate === "number" && !isNaN(currentRate) && currentRate > 0) {
                    this._userConfiguredSpeed = Math.round(currentRate * 100) / 100;
                }
                this.updateState();
            }
            onVolumeChange() {
                if (this._isInternalMuteChange || this._isApplyingVolume) {
                    this.updateState();
                    return;
                }
                if (!this.video) return;
                const isBoostActive = this.effectiveVolume !== undefined && this.effectiveVolume > 1 && ctx.currentConfig.volumeBoostEnabled;
                if (isBoostActive && this.video.volume >= .99) {
                    const graph = audioGraphMap.get(this.video);
                    if (graph && graph.gainNode) {
                        graph.gainNode.gain.value = this.video.muted ? 0 : this.effectiveVolume;
                    }
                    this.updateState();
                    return;
                }
                if (this.video.volume < 1) {
                    this.effectiveVolume = this.video.volume;
                } else if (this.effectiveVolume === undefined || this.effectiveVolume <= 1) {
                    this.effectiveVolume = this.video.volume;
                }
                const graph = audioGraphMap.get(this.video);
                if (graph && graph.gainNode) {
                    if (this.video.muted) {
                        graph.gainNode.gain.value = 0;
                    } else if (this.effectiveVolume && this.effectiveVolume > 1 && ctx.currentConfig.volumeBoostEnabled) {
                        graph.gainNode.gain.value = this.effectiveVolume;
                    } else {
                        graph.gainNode.gain.value = 1;
                    }
                }
                this.updateState();
            }
        }
        for (const key of Object.getOwnPropertyNames(_Methods.prototype)) {
            if (key !== "constructor") {
                Object.defineProperty(VideoController.prototype, key, Object.getOwnPropertyDescriptor(_Methods.prototype, key));
            }
        }
    };
})();
