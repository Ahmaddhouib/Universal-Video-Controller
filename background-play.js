(function() {
    "use strict";
    if (window.__GVC_BG_PLAY_INJECTED__) return;
    window.__GVC_BG_PLAY_INJECTED__ = true;
    let isEnabled = false;
    let lastUserGesture = 0;
    const GESTURE_EVENTS = [ "pointerdown", "pointerup", "mousedown", "mouseup", "keydown", "keyup", "click", "dblclick", "touchstart", "touchend" ];
    const onGesture = e => {
        if (e && e.isTrusted === false) return;
        lastUserGesture = Date.now();
    };
    GESTURE_EVENTS.forEach(evt => {
        window.addEventListener(evt, onGesture, {
            capture: true,
            passive: true
        });
        if (document) {
            document.addEventListener(evt, onGesture, {
                capture: true,
                passive: true
            });
        }
    });
    let lastMediaSessionAction = 0;
    let isMediaSessionHandling = false;
    const wrapMediaSessionHandler = handler => {
        if (typeof handler !== "function") return handler;
        return function(...args) {
            lastUserGesture = Date.now();
            lastMediaSessionAction = Date.now();
            isMediaSessionHandling = true;
            try {
                if (bgPlayPort) {
                    bgPlayPort.postMessage({
                        type: "gvc-media-session-pause"
                    });
                }
            } catch (_) {}
            try {
                return handler.apply(this, args);
            } finally {
                isMediaSessionHandling = false;
            }
        };
    };
    let protoMediaSessionWrapped = false;
    let origProtoSetActionHandler = null;
    let origNavSetActionHandler = null;
    if (typeof MediaSession !== "undefined" && MediaSession.prototype && MediaSession.prototype.setActionHandler) {
        try {
            origProtoSetActionHandler = MediaSession.prototype.setActionHandler;
            MediaSession.prototype.setActionHandler = function(action, handler) {
                if (action === "pause" || action === "playpause" || action === "stop") {
                    return origProtoSetActionHandler.call(this, action, wrapMediaSessionHandler(handler));
                }
                return origProtoSetActionHandler.apply(this, arguments);
            };
            protoMediaSessionWrapped = true;
        } catch (e) {}
    }
    if (!protoMediaSessionWrapped && typeof navigator !== "undefined" && navigator.mediaSession && typeof navigator.mediaSession.setActionHandler === "function") {
        try {
            origNavSetActionHandler = navigator.mediaSession.setActionHandler;
            navigator.mediaSession.setActionHandler = function(action, handler) {
                if (action === "pause" || action === "playpause" || action === "stop") {
                    return origNavSetActionHandler.call(this, action, wrapMediaSessionHandler(handler));
                }
                return origNavSetActionHandler.apply(this, arguments);
            };
        } catch (e) {}
    }
    const targetOrigin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    const makeHandshakeNonce = () => {
        try {
            const buf = new Uint32Array(4);
            crypto.getRandomValues(buf);
            return Array.from(buf, n => n.toString(36)).join("-");
        } catch (_) {
            return String(Math.random()).slice(2) + "-" + String(Date.now());
        }
    };
    let handshakeNonce = makeHandshakeNonce();
    let nonceIssued = false;
    let tornDown = false;
    let bgPlayPort = null;
    const clearNonceAttr = () => {
        try {
            if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.gvcBgNonce) {
                delete document.documentElement.dataset.gvcBgNonce;
            }
        } catch (_) {}
    };
    const onNonceReq = () => {
        if (bgPlayPort || nonceIssued || tornDown) return;
        try {
            if (document.documentElement && document.documentElement.dataset) {
                nonceIssued = true;
                window.removeEventListener("__gvc_bg_req__", onNonceReq, true);
                document.documentElement.dataset.gvcBgNonce = handshakeNonce;
                Promise.resolve().then(clearNonceAttr);
            }
        } catch (_) {}
    };
    window.addEventListener("__gvc_bg_req__", onNonceReq, true);
    const initHandler = e => {
        if (targetOrigin !== "*" && e.origin !== targetOrigin) return;
        if (e.source === window && e.data && e.data.type === "GVC_BG_PLAY_INIT") {
            e.stopImmediatePropagation();
            if (bgPlayPort || tornDown) {
                if (e.ports && e.ports[0]) {
                    try {
                        e.ports[0].close();
                    } catch (_) {}
                }
                return;
            }
            if (!e.ports || !e.ports[0]) return;
            const nonceValid = typeof e.data.nonce === "string" && e.data.nonce === handshakeNonce;
            if (!nonceValid) {
                try {
                    e.ports[0].close();
                } catch (_) {}
                return;
            }
            clearNonceAttr();
            window.removeEventListener("__gvc_bg_req__", onNonceReq, true);
            bgPlayPort = e.ports[0];
            bgPlayPort.onmessage = msgEvt => {
                if (!msgEvt || !msgEvt.data) return;
                if (msgEvt.data.type === "gvc-teardown") {
                    tornDown = true;
                    isEnabled = false;
                    try {
                        bgPlayPort.close();
                    } catch (_) {}
                    bgPlayPort = null;
                    clearNonceAttr();
                    window.removeEventListener("__gvc_bg_req__", onNonceReq, true);
                    window.removeEventListener("message", initHandler, true);
                    GESTURE_EVENTS.forEach(evt => {
                        try {
                            window.removeEventListener(evt, onGesture, {
                                capture: true
                            });
                        } catch (_) {}
                        try {
                            if (document) document.removeEventListener(evt, onGesture, {
                                capture: true
                            });
                        } catch (_) {}
                    });
                    try {
                        window.removeEventListener("visibilitychange", suppressVisibilityEvent, true);
                    } catch (_) {}
                    try {
                        document.removeEventListener("visibilitychange", suppressVisibilityEvent, true);
                    } catch (_) {}
                    try {
                        window.removeEventListener("webkitvisibilitychange", suppressVisibilityEvent, true);
                    } catch (_) {}
                    try {
                        document.removeEventListener("webkitvisibilitychange", suppressVisibilityEvent, true);
                    } catch (_) {}
                    try {
                        window.removeEventListener("blur", onBlurSuppress, true);
                    } catch (_) {}
                    try {
                        if (nativeVisibilityStateDesc) Object.defineProperty(Document.prototype, "visibilityState", nativeVisibilityStateDesc);
                        delete document.visibilityState;
                    } catch (_) {}
                    try {
                        if (nativeHiddenDesc) Object.defineProperty(Document.prototype, "hidden", nativeHiddenDesc);
                        delete document.hidden;
                    } catch (_) {}
                    try {
                        if (origHasFocus) Document.prototype.hasFocus = origHasFocus;
                    } catch (_) {}
                    try {
                        if (origPause) HTMLMediaElement.prototype.pause = origPause;
                    } catch (_) {}
                    try {
                        if (origPlay) HTMLMediaElement.prototype.play = origPlay;
                    } catch (_) {}
                    try {
                        if (origProtoSetActionHandler && typeof MediaSession !== "undefined" && MediaSession.prototype) MediaSession.prototype.setActionHandler = origProtoSetActionHandler;
                    } catch (_) {}
                    try {
                        if (origNavSetActionHandler && typeof navigator !== "undefined" && navigator.mediaSession) navigator.mediaSession.setActionHandler = origNavSetActionHandler;
                    } catch (_) {}
                    try {
                        delete window.__GVC_BG_PLAY_INJECTED__;
                    } catch (_) {
                        window.__GVC_BG_PLAY_INJECTED__ = false;
                    }
                    return;
                }
                if (typeof msgEvt.data.enabled === "boolean") {
                    isEnabled = msgEvt.data.enabled;
                }
                if (msgEvt.data.type === "user-gesture") {
                    lastUserGesture = Date.now();
                }
                if (msgEvt.data.type === "pause-all-audio") {
                    pauseAllTrackedAudio();
                } else if (msgEvt.data.type === "mute-all-audio") {
                    muteAllTrackedAudio();
                }
            };
            try {
                bgPlayPort.postMessage({
                    type: "GVC_BG_PLAY_ACK",
                    enabled: isEnabled,
                    nonce: handshakeNonce
                });
            } catch (_) {}
        }
    };
    window.addEventListener("message", initHandler, true);
    try {
        window.postMessage({
            type: "GVC_BG_PLAY_READY"
        }, targetOrigin);
    } catch (_) {}
    const nativeVisibilityStateDesc = Object.getOwnPropertyDescriptor(Document.prototype, "visibilityState");
    const nativeHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, "hidden");
    const origHasFocus = Document.prototype.hasFocus;
    const origPause = HTMLMediaElement.prototype.pause;
    const origPlay = HTMLMediaElement.prototype.play;
    try {
        Object.defineProperty(Document.prototype, "visibilityState", {
            get() {
                if (!isEnabled) {
                    return nativeVisibilityStateDesc && nativeVisibilityStateDesc.get ? nativeVisibilityStateDesc.get.call(this) : "visible";
                }
                return "visible";
            },
            configurable: true,
            enumerable: true
        });
    } catch (e) {}
    try {
        Object.defineProperty(document, "visibilityState", {
            get() {
                if (!isEnabled) {
                    return nativeVisibilityStateDesc && nativeVisibilityStateDesc.get ? nativeVisibilityStateDesc.get.call(document) : "visible";
                }
                return "visible";
            },
            configurable: true,
            enumerable: true
        });
    } catch (e) {}
    try {
        Object.defineProperty(Document.prototype, "hidden", {
            get() {
                if (!isEnabled) {
                    return nativeHiddenDesc && nativeHiddenDesc.get ? nativeHiddenDesc.get.call(this) : false;
                }
                return false;
            },
            configurable: true,
            enumerable: true
        });
    } catch (e) {}
    try {
        Object.defineProperty(document, "hidden", {
            get() {
                if (!isEnabled) {
                    return nativeHiddenDesc && nativeHiddenDesc.get ? nativeHiddenDesc.get.call(document) : false;
                }
                return false;
            },
            configurable: true,
            enumerable: true
        });
    } catch (e) {}
    try {
        Document.prototype.hasFocus = function() {
            if (!isEnabled) {
                return origHasFocus.apply(this, arguments);
            }
            return true;
        };
    } catch (e) {}
    const suppressVisibilityEvent = e => {
        if (!isEnabled) return;
        try {
            if (bgPlayPort) {
                bgPlayPort.postMessage({
                    type: "gvc-cleanup-hold-states",
                    event: "visibilitychange"
                });
            }
        } catch (_) {}
        e.stopImmediatePropagation();
        if (typeof e.preventDefault === "function") e.preventDefault();
    };
    window.addEventListener("visibilitychange", suppressVisibilityEvent, true);
    document.addEventListener("visibilitychange", suppressVisibilityEvent, true);
    window.addEventListener("webkitvisibilitychange", suppressVisibilityEvent, true);
    document.addEventListener("webkitvisibilitychange", suppressVisibilityEvent, true);
    let lastWindowBlurAt = 0;
    const isInChildFrame = (() => {
        try {
            return window !== window.top;
        } catch (_) {
            return true;
        }
    })();
    const onBlurSuppress = e => {
        if (!isEnabled) return;
        if (e.target === window || e.target === document) {
            lastWindowBlurAt = Date.now();
            try {
                if (bgPlayPort) {
                    bgPlayPort.postMessage({
                        type: "gvc-cleanup-hold-states",
                        event: "blur"
                    });
                }
            } catch (_) {}
            e.stopImmediatePropagation();
        }
    };
    window.addEventListener("blur", onBlurSuppress, true);
    const checkMediaState = media => {
        try {
            const isPiP = document.pictureInPictureElement === media || media && media.webkitPresentationMode === "picture-in-picture";
            const isVideoEnded = !!media.ended || media.duration > 0 && isFinite(media.duration) && media.currentTime >= media.duration;
            const isExplicitBypass = !!media.__gvc_bypass_pause || media.dataset && !!media.dataset.gvcBypassPause;
            return {
                isPiP: isPiP,
                isVideoEnded: isVideoEnded,
                isExplicitBypass: isExplicitBypass
            };
        } catch (_) {
            return {
                isPiP: false,
                isVideoEnded: false,
                isExplicitBypass: false
            };
        }
    };
    try {
        HTMLMediaElement.prototype.pause = function(...args) {
            if (isEnabled) {
                const isActuallyHidden = nativeHiddenDesc && nativeHiddenDesc.get ? nativeHiddenDesc.get.call(document) : false;
                const isActuallyUnfocused = origHasFocus ? !origHasFocus.call(document) : false;
                const isRecentUserGesture = Date.now() - lastUserGesture < 2e3;
                const isMediaSessionAction = isMediaSessionHandling || Date.now() - lastMediaSessionAction < 2e3;
                const {isPiP: isPiP, isVideoEnded: isVideoEnded, isExplicitBypass: isExplicitBypass} = checkMediaState(this);
                if (isRecentUserGesture || isMediaSessionAction || isPiP || isVideoEnded || isExplicitBypass) {
                    try {
                        if (this.__gvc_bypass_pause) delete this.__gvc_bypass_pause;
                        if (this.dataset && this.dataset.gvcBypassPause) delete this.dataset.gvcBypassPause;
                    } catch (_) {}
                    return origPause.apply(this, args);
                }
                const isRecentTopBlur = !isInChildFrame && isActuallyUnfocused && Date.now() - lastWindowBlurAt < 1500;
                if (isActuallyHidden || isRecentTopBlur) {
                    return;
                }
            }
            return origPause.apply(this, args);
        };
    } catch (e) {}
    const trackedAudioRefs = new Set;
    const trackAudioElement = el => {
        try {
            if (typeof HTMLAudioElement === "undefined" || !(el instanceof HTMLAudioElement)) return;
            if (typeof WeakRef === "function") {
                for (const ref of trackedAudioRefs) {
                    const cur = ref.deref();
                    if (!cur) {
                        trackedAudioRefs.delete(ref);
                    } else if (cur === el) {
                        return;
                    }
                }
                trackedAudioRefs.add(new WeakRef(el));
            } else {
                trackedAudioRefs.add(el);
            }
        } catch (_) {}
    };
    try {
        HTMLMediaElement.prototype.play = function(...args) {
            try {
                if (this.__gvc_bypass_pause) delete this.__gvc_bypass_pause;
                if (this.dataset && this.dataset.gvcBypassPause) delete this.dataset.gvcBypassPause;
                trackAudioElement(this);
            } catch (_) {}
            return origPlay.apply(this, args);
        };
    } catch (e) {}
    function pauseAllTrackedAudio() {
        try {
            for (const entry of Array.from(trackedAudioRefs)) {
                const el = typeof WeakRef === "function" && entry instanceof WeakRef ? entry.deref() : entry;
                if (!el) {
                    trackedAudioRefs.delete(entry);
                    continue;
                }
                if (!el.paused) {
                    try {
                        el.__gvc_bypass_pause = true;
                        origPause.call(el);
                    } catch (_) {} finally {
                        try {
                            if (el.__gvc_bypass_pause) delete el.__gvc_bypass_pause;
                        } catch (_) {}
                    }
                }
            }
        } catch (_) {}
    }
    function muteAllTrackedAudio() {
        try {
            for (const entry of Array.from(trackedAudioRefs)) {
                const el = typeof WeakRef === "function" && entry instanceof WeakRef ? entry.deref() : entry;
                if (!el) {
                    trackedAudioRefs.delete(entry);
                    continue;
                }
                if (!el.muted) {
                    try {
                        el.muted = true;
                    } catch (_) {}
                }
            }
        } catch (_) {}
    }
})();
