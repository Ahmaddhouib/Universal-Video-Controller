(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const {activeControllers: activeControllers, getVisibleVideoRect: getVisibleVideoRect, isVideoInFullscreen: isVideoInFullscreen} = GVC;
    const audioGraphMap = new WeakMap;
    let sharedAudioCtx = null;
    function getSharedAudioContext() {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
            try {
                sharedAudioCtx = new AudioContextClass;
            } catch (e) {
                return null;
            }
        }
        return sharedAudioCtx;
    }
    function getOrCreateAudioGraph(video) {
        if (!video) return null;
        if (audioGraphMap.has(video)) {
            const existing = audioGraphMap.get(video);
            if (existing && existing.audioCtx && existing.audioCtx.state !== "closed") {
                return existing;
            }
            audioGraphMap.delete(video);
        }
        const audioCtx = getSharedAudioContext();
        if (!audioCtx) return null;
        try {
            const sourceNode = audioCtx.createMediaElementSource(video);
            const gainNode = audioCtx.createGain();
            sourceNode.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            const graph = {
                audioCtx: audioCtx,
                sourceNode: sourceNode,
                gainNode: gainNode
            };
            audioGraphMap.set(video, graph);
            return graph;
        } catch (err) {
            return null;
        }
    }
    function cleanupAudioGraph(video) {
        if (!video) return;
        const graph = audioGraphMap.get(video);
        if (!graph) return;
        const deferTeardown = cb => {
            if (typeof requestAnimationFrame === "function") {
                requestAnimationFrame(() => {
                    if (typeof queueMicrotask === "function") {
                        queueMicrotask(cb);
                    } else {
                        cb();
                    }
                });
            } else if (typeof queueMicrotask === "function") {
                queueMicrotask(cb);
            } else {
                setTimeout(cb, 0);
            }
        };
        deferTeardown(() => {
            if (video.isConnected) {
                return;
            }
            pendingResumeGraphs.delete(graph);
            try {
                if (graph.gainNode && graph.gainNode.gain) {
                    graph.gainNode.gain.value = 1;
                }
            } catch (e) {}
        });
    }
    function closeSharedAudioContext(forceClose = false) {
        if (!forceClose && typeof activeControllers !== "undefined" && activeControllers && activeControllers.size > 0) {
            return;
        }
        let hasBoundConnectedVideo = false;
        let hasBoundPlayingVideo = false;
        try {
            if (typeof document !== "undefined" && document) {
                const videos = document.querySelectorAll("video");
                for (let i = 0; i < videos.length; i++) {
                    const v = videos[i];
                    if (v && audioGraphMap.has(v)) {
                        hasBoundConnectedVideo = true;
                        if (forceClose) {
                            const g = audioGraphMap.get(v);
                            if (g && g.gainNode && g.gainNode.gain) {
                                try {
                                    g.gainNode.gain.value = 1;
                                } catch (_) {}
                            }
                        }
                        if (!v.paused && !v.ended) {
                            hasBoundPlayingVideo = true;
                        }
                    }
                }
            }
        } catch (e) {}
        if (!forceClose && hasBoundPlayingVideo) {
            return;
        }
        if (sharedAudioCtx && sharedAudioCtx.state !== "closed") {
            try {
                if (forceClose && !hasBoundConnectedVideo) {
                    const p = sharedAudioCtx.close();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                    sharedAudioCtx = null;
                } else if (!hasBoundPlayingVideo && sharedAudioCtx.state === "running" && typeof sharedAudioCtx.suspend === "function") {
                    const p = sharedAudioCtx.suspend();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                }
            } catch (e) {}
        }
        if (forceClose && !hasBoundConnectedVideo) {
            sharedAudioCtx = null;
        }
        pendingResumeGraphs.clear();
    }
    let pageHasUserGesture = false;
    const pendingResumeGraphs = new Set;
    function hasUserGesture() {
        if (pageHasUserGesture) return true;
        if (typeof navigator !== "undefined" && navigator.userActivation && typeof navigator.userActivation.hasBeenActive === "boolean") {
            if (navigator.userActivation.hasBeenActive) {
                pageHasUserGesture = true;
                return true;
            }
        }
        return false;
    }
    function onPageUserGesture() {
        pageHasUserGesture = true;
        if (sharedAudioCtx && (sharedAudioCtx.state === "suspended" || sharedAudioCtx.state === "interrupted")) {
            try {
                const p = sharedAudioCtx.resume();
                if (p && typeof p.catch === "function") {
                    p.catch(() => {});
                }
            } catch (e) {}
        }
        if (pendingResumeGraphs.size > 0) {
            pendingResumeGraphs.forEach(graph => {
                if (graph && graph.audioCtx && (graph.audioCtx.state === "suspended" || graph.audioCtx.state === "interrupted")) {
                    try {
                        const p = graph.audioCtx.resume();
                        if (p && typeof p.catch === "function") {
                            p.catch(() => {});
                        }
                    } catch (e) {}
                }
            });
            pendingResumeGraphs.clear();
        }
    }
    try {
        window.addEventListener("pointerdown", onPageUserGesture, {
            capture: true,
            passive: true
        });
        window.addEventListener("keydown", onPageUserGesture, {
            capture: true,
            passive: true
        });
        window.addEventListener("touchstart", onPageUserGesture, {
            capture: true,
            passive: true
        });
        window.addEventListener("click", onPageUserGesture, {
            capture: true,
            passive: true
        });
    } catch (e) {}
    function resumeAudioGraph(graph) {
        const ctx = graph && graph.audioCtx || sharedAudioCtx;
        if (ctx && (ctx.state === "suspended" || ctx.state === "interrupted")) {
            if (!hasUserGesture()) {
                if (graph) pendingResumeGraphs.add(graph);
                return;
            }
            try {
                const p = ctx.resume();
                if (p && typeof p.catch === "function") {
                    p.catch(() => {});
                }
            } catch (e) {}
        }
    }
    let activeCinemaCtrl = null;
    let cinemaBackdropHost = null;
    let cinemaPanels = null;
    let cinemaTrackingAttached = false;
    let cinemaTrackingRaf = null;
    function ensureCinemaBackdrop() {
        if (cinemaBackdropHost && cinemaBackdropHost.isConnected && cinemaPanels) return cinemaBackdropHost;
        const host = document.createElement("div");
        host.id = "gvc-cinema-backdrop";
        host.style.cssText = "position:fixed !important;inset:0 !important;pointer-events:none !important;z-index:2147483645 !important;opacity:0;transition:opacity 0.22s ease !important;display:none;";
        const mkPanel = () => {
            const p = document.createElement("div");
            p.style.cssText = "position:fixed !important;background:#000000 !important;pointer-events:none !important;margin:0 !important;padding:0 !important;border:none !important;";
            host.appendChild(p);
            return p;
        };
        cinemaPanels = {
            top: mkPanel(),
            bottom: mkPanel(),
            left: mkPanel(),
            right: mkPanel()
        };
        cinemaBackdropHost = host;
        (document.documentElement || document.body).appendChild(host);
        return host;
    }
    function scheduleCinemaBackdropUpdate() {
        if (cinemaTrackingRaf) return;
        cinemaTrackingRaf = requestAnimationFrame(() => {
            cinemaTrackingRaf = null;
            if (activeCinemaCtrl) updateCinemaBackdrop(activeCinemaCtrl);
        });
    }
    function attachCinemaTracking() {
        if (cinemaTrackingAttached) return;
        cinemaTrackingAttached = true;
        window.addEventListener("scroll", scheduleCinemaBackdropUpdate, {
            passive: true,
            capture: true
        });
        window.addEventListener("resize", scheduleCinemaBackdropUpdate, {
            passive: true
        });
    }
    function detachCinemaTracking() {
        if (!cinemaTrackingAttached) return;
        cinemaTrackingAttached = false;
        window.removeEventListener("scroll", scheduleCinemaBackdropUpdate, true);
        window.removeEventListener("resize", scheduleCinemaBackdropUpdate);
        if (cinemaTrackingRaf) {
            cancelAnimationFrame(cinemaTrackingRaf);
            cinemaTrackingRaf = null;
        }
    }
    function hideCinemaBackdrop() {
        detachCinemaTracking();
        if (cinemaBackdropHost) {
            cinemaBackdropHost.style.opacity = "0";
            cinemaBackdropHost.style.display = "none";
        }
    }
    function updateCinemaBackdrop(ctrl) {
        if (!ctrl || !ctrl.cinemaEnabled || !ctrl.video || !ctrl.video.isConnected) {
            if (activeCinemaCtrl === ctrl) {
                activeCinemaCtrl = null;
                hideCinemaBackdrop();
            }
            return;
        }
        if (activeCinemaCtrl && activeCinemaCtrl !== ctrl) {
            const prev = activeCinemaCtrl;
            prev.cinemaEnabled = false;
            if (typeof prev.updateCinemaUI === "function") prev.updateCinemaUI();
        }
        activeCinemaCtrl = ctrl;
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        const isFs = !!(isVideoInFullscreen(ctrl.video, fsEl) || ctrl._isPageFullscreen || ctrl.video.classList && ctrl.video.classList.contains("gvc-page-fullscreen-video"));
        if (isFs) {
            if (cinemaBackdropHost) cinemaBackdropHost.style.display = "none";
            return;
        }
        const rect = getVisibleVideoRect(ctrl.video);
        const vw = window.innerWidth || document.documentElement.clientWidth || 0;
        const vh = window.innerHeight || document.documentElement.clientHeight || 0;
        if (!rect || rect.width < 30 || rect.height < 30 || rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
            if (cinemaBackdropHost) cinemaBackdropHost.style.display = "none";
            return;
        }
        const host = ensureCinemaBackdrop();
        attachCinemaTracking();
        const l = Math.max(0, Math.min(vw, Math.floor(rect.left)));
        const t = Math.max(0, Math.min(vh, Math.floor(rect.top)));
        const r = Math.max(l, Math.min(vw, Math.ceil(rect.right)));
        const b = Math.max(t, Math.min(vh, Math.ceil(rect.bottom)));
        const midH = Math.max(0, b - t);
        cinemaPanels.top.style.left = "0px";
        cinemaPanels.top.style.top = "0px";
        cinemaPanels.top.style.width = vw + "px";
        cinemaPanels.top.style.height = t + "px";
        cinemaPanels.bottom.style.left = "0px";
        cinemaPanels.bottom.style.top = b + "px";
        cinemaPanels.bottom.style.width = vw + "px";
        cinemaPanels.bottom.style.height = Math.max(0, vh - b) + "px";
        cinemaPanels.left.style.left = "0px";
        cinemaPanels.left.style.top = t + "px";
        cinemaPanels.left.style.width = l + "px";
        cinemaPanels.left.style.height = midH + "px";
        cinemaPanels.right.style.left = r + "px";
        cinemaPanels.right.style.top = t + "px";
        cinemaPanels.right.style.width = Math.max(0, vw - r) + "px";
        cinemaPanels.right.style.height = midH + "px";
        const opacity = Math.max(.2, Math.min(.95, Number(ctrl.cinemaOpacity) || .85));
        if (host.style.display === "none") {
            host.style.display = "block";
            requestAnimationFrame(() => {
                if (activeCinemaCtrl === ctrl && ctrl.cinemaEnabled && cinemaBackdropHost) {
                    cinemaBackdropHost.style.opacity = String(opacity);
                }
            });
        } else {
            host.style.opacity = String(opacity);
        }
    }
    function getActiveCinemaCtrl() {
        return activeCinemaCtrl;
    }
    function destroyCinemaBackdrop() {
        activeCinemaCtrl = null;
        hideCinemaBackdrop();
        if (cinemaBackdropHost && cinemaBackdropHost.parentNode) {
            cinemaBackdropHost.remove();
        }
        cinemaBackdropHost = null;
        cinemaPanels = null;
    }
    Object.assign(GVC, {
        audioGraphMap: audioGraphMap,
        getOrCreateAudioGraph: getOrCreateAudioGraph,
        cleanupAudioGraph: cleanupAudioGraph,
        closeSharedAudioContext: closeSharedAudioContext,
        onPageUserGesture: onPageUserGesture,
        resumeAudioGraph: resumeAudioGraph,
        destroyCinemaBackdrop: destroyCinemaBackdrop,
        updateCinemaBackdrop: updateCinemaBackdrop,
        getActiveCinemaCtrl: getActiveCinemaCtrl
    });
})();
