(function() {
    "use strict";
    if (window.__GVC_BG_PLAY_INJECTED__) return;
    window.__GVC_BG_PLAY_INJECTED__ = true;
    let isEnabled = true;
    let lastUserGesture = 0;
    const onGesture = () => {
        lastUserGesture = Date.now();
    };
    [ "pointerdown", "pointerup", "mousedown", "mouseup", "keydown", "keyup", "click", "dblclick", "touchstart", "touchend" ].forEach(evt => {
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
                return handler.apply(this, args);
            } finally {
                isMediaSessionHandling = false;
            }
        };
    };
    let protoMediaSessionWrapped = false;
    if (typeof MediaSession !== "undefined" && MediaSession.prototype && MediaSession.prototype.setActionHandler) {
        try {
            const origProtoSetActionHandler = MediaSession.prototype.setActionHandler;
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
            const origNavSetActionHandler = navigator.mediaSession.setActionHandler;
            navigator.mediaSession.setActionHandler = function(action, handler) {
                if (action === "pause" || action === "playpause" || action === "stop") {
                    return origNavSetActionHandler.call(this, action, wrapMediaSessionHandler(handler));
                }
                return origNavSetActionHandler.apply(this, arguments);
            };
        } catch (e) {}
    }
    const targetOrigin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    const handshakeNonce = (() => {
        try {
            const buf = new Uint32Array(4);
            crypto.getRandomValues(buf);
            return Array.from(buf, n => n.toString(36)).join("-");
        } catch (_) {
            return String(Math.random()).slice(2) + "-" + String(Date.now());
        }
    })();
    let bgPlayPort = null;
    const clearNonceAttr = () => {
        try {
            if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.gvcBgNonce) {
                delete document.documentElement.dataset.gvcBgNonce;
            }
        } catch (_) {}
    };
    try {
        if (document.documentElement && document.documentElement.dataset) {
            document.documentElement.dataset.gvcBgNonce = handshakeNonce;
        }
    } catch (_) {}
    const nonceCleanupTimer = setTimeout(clearNonceAttr, 2e3);
    const initHandler = e => {
        if (bgPlayPort) return;
        if (targetOrigin !== "*" && e.origin !== targetOrigin) return;
        if (e.source === window && e.data && e.data.type === "GVC_BG_PLAY_INIT" && e.ports && e.ports[0]) {
            const nonceValid = typeof e.data.nonce === "string" && e.data.nonce === handshakeNonce;
            if (!nonceValid) return;
            e.stopImmediatePropagation();
            clearTimeout(nonceCleanupTimer);
            clearNonceAttr();
            window.removeEventListener("message", initHandler, true);
            bgPlayPort = e.ports[0];
            bgPlayPort.onmessage = msgEvt => {
                if (!msgEvt || !msgEvt.data) return;
                if (typeof msgEvt.data.enabled === "boolean") {
                    isEnabled = msgEvt.data.enabled;
                }
                if (msgEvt.data.type === "user-gesture") {
                    lastUserGesture = Date.now();
                }
            };
            try {
                bgPlayPort.postMessage({
                    type: "GVC_BG_PLAY_ACK",
                    enabled: isEnabled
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
            window.dispatchEvent(new CustomEvent("__gvc_bg_blur__"));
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
    window.addEventListener("blur", e => {
        if (!isEnabled) return;
        if (e.target === window || e.target === document) {
            try {
                window.dispatchEvent(new CustomEvent("__gvc_bg_blur__"));
                if (bgPlayPort) {
                    bgPlayPort.postMessage({
                        type: "gvc-cleanup-hold-states",
                        event: "blur"
                    });
                }
            } catch (_) {}
            e.stopImmediatePropagation();
        }
    }, true);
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
                if (isActuallyHidden || isActuallyUnfocused) {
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
    try {
        window.addEventListener("__gvc_pause_all_audio__", () => {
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
        });
        window.addEventListener("__gvc_mute_all_audio__", () => {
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
        });
    } catch (_) {}
    try {
        const host = (window.location.hostname || "").toLowerCase();
        const isYtDomain = host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com");
        if (isYtDomain) {
            const QUALITY_ORDER = [ "highres", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny" ];
            const getScreenQualityCap = () => {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const physH = Math.max(window.screen ? window.screen.height * dpr : 0, window.innerHeight * dpr);
                if (physH > 1600) return "hd2160";
                if (physH > 1200) return "hd1440";
                return "hd1080";
            };
            window.addEventListener("__gvc_yt_feed_quality__", e => {
                try {
                    const mode = e && typeof e.detail === "string" ? e.detail : "";
                    if (mode !== "high" && mode !== "auto") return;
                    const player = document.querySelector('.html5-video-player[data-gvc-yt-quality-target="1"]') || document.getElementById("inline-preview-player") || document.querySelector("ytd-video-preview .html5-video-player");
                    if (!player) return;
                    if (mode === "high") {
                        if (typeof player.getAvailableQualityLevels === "function") {
                            const levels = player.getAvailableQualityLevels();
                            if (Array.isArray(levels) && levels.length > 0) {
                                const valid = levels.filter(q => q && q !== "auto");
                                if (valid.length === 0) return;
                                const cap = getScreenQualityCap();
                                const capIdx = QUALITY_ORDER.indexOf(cap);
                                let target = valid.find(q => {
                                    const idx = QUALITY_ORDER.indexOf(q);
                                    return idx !== -1 && idx >= capIdx;
                                });
                                if (!target) target = valid[valid.length - 1];
                                const cur = typeof player.getPlaybackQuality === "function" ? player.getPlaybackQuality() : "";
                                const curIdx = QUALITY_ORDER.indexOf(cur);
                                const targetIdx = QUALITY_ORDER.indexOf(target);
                                if (curIdx !== -1 && targetIdx !== -1 && curIdx <= targetIdx) {
                                    return;
                                }
                                if (typeof player.setSize === "function") {
                                    try {
                                        player.setSize();
                                    } catch (_) {}
                                }
                                const minQ = valid.includes("hd720") && QUALITY_ORDER.indexOf("hd720") >= targetIdx ? "hd720" : target;
                                if (typeof player.setPlaybackQualityRange === "function") {
                                    player.setPlaybackQualityRange(minQ, target);
                                }
                                if (typeof player.setPlaybackQuality === "function") {
                                    player.setPlaybackQuality(target);
                                }
                            }
                        }
                    } else {
                        if (typeof player.setPlaybackQualityRange === "function") {
                            player.setPlaybackQualityRange("auto");
                        }
                        if (typeof player.setPlaybackQuality === "function") {
                            player.setPlaybackQuality("default");
                        }
                        if (typeof player.setSize === "function") {
                            try {
                                player.setSize();
                            } catch (_) {}
                        }
                    }
                } catch (_) {}
            });
        }
    } catch (e) {}
})();
