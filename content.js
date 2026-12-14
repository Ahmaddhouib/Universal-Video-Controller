(() => {
    if (window.__omniVideoControlLoaded) return;
    window.__omniVideoControlLoaded = true;
    const THEME_PRESETS = {
        cyberNeon: {
            buttonBgColor: "#181926",
            activeColor: "#38bdf8",
            buttonsColor: "#bae6fd",
            activeStateColor: "#a855f7"
        },
        deepAmethyst: {
            buttonBgColor: "#1e162d",
            activeColor: "#c084fc",
            buttonsColor: "#e9d5ff",
            activeStateColor: "#ec4899"
        },
        emeraldWave: {
            buttonBgColor: "#0f1f1a",
            activeColor: "#34d399",
            buttonsColor: "#a7f3d0",
            activeStateColor: "#facc15"
        },
        goldenSunset: {
            buttonBgColor: "#201412",
            activeColor: "#facc15",
            buttonsColor: "#fed7aa",
            activeStateColor: "#f43f5e"
        },
        monochrome: {
            buttonBgColor: "#18181b",
            activeColor: "#e8e8e8",
            buttonsColor: "#71717a",
            activeStateColor: "#ffffff"
        }
    };
    THEME_PRESETS.sunsetBlaze = THEME_PRESETS.goldenSunset;
    const DEFAULT_CONFIG = {
        maxSpeed: 4,
        speedJump: .25,
        volumeJump: .1,
        favoriteSpeed: 1.5,
        superSpeed: 2.5,
        holdSpaceSpeedEnabled: true,
        holdSpaceSpeed: 2,
        doubleTapPlayPauseAction: "default",
        persistentSpeedBoostHUD: true,
        shortSkipDuration: 5,
        longSkipDuration: 10,
        theme: "cyberNeon",
        buttonBgColor: "#181926",
        activeColor: "#38bdf8",
        buttonsColor: "#bae6fd",
        activeStateColor: "#a855f7",
        opacity: .9,
        overlaySize: 1,
        glowEnabled: true,
        showTooltips: true,
        showHotkeyHUD: true,
        autoMinimize: true,
        autoMinimizeTimeout: 2500,
        autoHideButtons: true,
        autoHideButtonsTimeout: 2500,
        controlsBarPinned: false,
        defaultHidden: false,
        videoControls: [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ],
        controllerPosition: "topLeft",
        resetPositionOnHide: true,
        controlsTrigger: "hover",
        controlsFadeInDelay: .2,
        hideControlsDuration: 0,
        volumeBoostEnabled: false,
        backgroundPlay: true,
        singleVideoFocusMode: false,
        focusModeScope: "off",
        pauseAllIncludeAudio: false,
        pauseAllIncludeExcluded: false,
        muteAllIncludeExcluded: false,
        cleanViewKeepSubtitles: true,
        excludedDomains: [],
        siteSpeeds: {},
        siteVolumes: {},
        defaultSpeedEnabled: false,
        defaultSpeed: 1,
        defaultVolumeEnabled: false,
        defaultVolume: 1,
        defaultVideoState: "doNothing",
        defaultAudioState: "doNothing",
        defaultMuted: false,
        siteMuteRules: {},
        defaultLoopState: "doNothing",
        defaultProgressBar: false,
        siteLoopRules: {},
        sitePlayRules: {},
        segmentControl1To9: "force",
        scrollWheelAction: "doNothing",
        shiftScrollWheelAction: "doNothing",
        holdClickAction: "boost",
        deactivateHotkeyMode: "deactivateOnly",
        autoReactivateDelay: 0,
        holdToReactivateDelay: 0,
        siteControlsRules: [],
        hideCursorOnInactivity: true,
        hideCursorTimeout: 2.5,
        autoScrollShorts: false,
        autoScrollShortsCustom: [ "youtube.com/shorts/", "instagram.com/reels/", "facebook.com/reel/" ],
        dismissedSettingsReloadTip: false,
        dismissedPopupReloadTip: false,
        dismissedReviewBanner: false,
        dismissedSettingsReview: false,
        dismissedPopupReview: false,
        uiTheme: "auto",
        keyboardLayout: "qwerty",
        keyboardShortcuts: {
            togglePlay: [ "Space", "NumpadEnter" ],
            speedUp: "KeyD",
            speedDown: "KeyA",
            resetSpeed: "KeyR",
            volumeUp: "KeyW",
            volumeDown: "KeyS",
            toggleMute: "KeyM",
            toggleFavoriteSpeed: "KeyQ",
            toggleSuperSpeed: "KeyE",
            toggleRepeat: "KeyL",
            shortSkipForward: "KeyC",
            shortSkipBackward: "KeyX",
            longSkipForward: "KeyV",
            longSkipBackward: "KeyZ",
            nextVideo: "KeyK",
            prevVideo: "KeyJ",
            frameBackward: "KeyB",
            frameForward: "KeyN",
            popoutVideo: "KeyP",
            forceFullscreen: "KeyF",
            toggleVisibility: "KeyH",
            toggleDeactivate: "KeyT",
            toggleVideoControls: "KeyO",
            toggleCleanView: "KeyY",
            toggleMirror: "KeyU",
            toggleFill: "KeyI",
            pauseAllVideos: [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ],
            muteAllVideos: "Shift+KeyM"
        }
    };
    let currentConfig = Object.assign({}, DEFAULT_CONFIG);
    let cachedSyncConfig = null;
    let cachedLocalConfig = null;
    let bgPlayChannel = null;
    let bgPlayConnected = false;
    let bgPlayRetryTimer = null;
    let bgPlayRetryAttempts = 0;
    const MAX_BG_PLAY_RETRIES = 25;
    let lastSyncedBgPlayEnabled = true;
    let bgPlayHandshakeNonce = null;
    const bgPlayTargetOrigin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    function initBgPlayConnection() {
        if (bgPlayConnected) return;
        try {
            if (typeof MessageChannel === "undefined") return;
            if (bgPlayChannel && bgPlayChannel.port1) {
                try {
                    bgPlayChannel.port1.close();
                } catch (_) {}
            }
            const channel = new MessageChannel;
            bgPlayChannel = channel;
            channel.port1.onmessage = msgEvt => {
                if (!msgEvt || !msgEvt.data) return;
                if (msgEvt.data.type === "GVC_BG_PLAY_ACK") {
                    bgPlayConnected = true;
                    if (bgPlayRetryTimer) {
                        clearInterval(bgPlayRetryTimer);
                        bgPlayRetryTimer = null;
                    }
                    try {
                        window.removeEventListener("message", onBgPlayReadyMessage, true);
                    } catch (_) {}
                    syncBackgroundPlayState(lastSyncedBgPlayEnabled);
                } else if (msgEvt.data.type === "gvc-cleanup-hold-states") {
                    if (typeof onWindowBlur === "function") {
                        onWindowBlur();
                    } else if (typeof releaseAllHoldStates === "function") {
                        releaseAllHoldStates();
                    }
                }
            };
            if (!bgPlayHandshakeNonce) {
                try {
                    if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.gvcBgNonce) {
                        bgPlayHandshakeNonce = document.documentElement.dataset.gvcBgNonce;
                        delete document.documentElement.dataset.gvcBgNonce;
                    }
                } catch (_) {}
            }
            if (!bgPlayHandshakeNonce) return;
            const initMsg = {
                type: "GVC_BG_PLAY_INIT",
                nonce: bgPlayHandshakeNonce
            };
            window.postMessage(initMsg, bgPlayTargetOrigin, [ channel.port2 ]);
        } catch (e) {}
    }
    function startBgPlayHandshake() {
        initBgPlayConnection();
        if (!bgPlayConnected && !bgPlayRetryTimer) {
            bgPlayRetryTimer = setInterval(() => {
                if (bgPlayConnected || bgPlayRetryAttempts >= MAX_BG_PLAY_RETRIES) {
                    if (bgPlayRetryTimer) {
                        clearInterval(bgPlayRetryTimer);
                        bgPlayRetryTimer = null;
                    }
                    if (!bgPlayConnected) {
                        try {
                            window.removeEventListener("message", onBgPlayReadyMessage, true);
                        } catch (_) {}
                    }
                    return;
                }
                bgPlayRetryAttempts++;
                initBgPlayConnection();
            }, 100);
        }
    }
    const onBgPlayReadyMessage = e => {
        if (bgPlayTargetOrigin !== "*" && e.origin !== bgPlayTargetOrigin) return;
        if (e.source === window && e.data && e.data.type === "GVC_BG_PLAY_READY") {
            if (!bgPlayConnected) {
                bgPlayRetryAttempts = 0;
                initBgPlayConnection();
            }
        }
    };
    window.addEventListener("message", onBgPlayReadyMessage, true);
    startBgPlayHandshake();
    function syncBackgroundPlayState(enabled) {
        const isDeactivated = typeof isGloballyPaused !== "undefined" && isGloballyPaused || typeof isTabPaused !== "undefined" && isTabPaused || typeof isDomainExcluded === "function" && isDomainExcluded();
        const effective = enabled !== false && !isDeactivated;
        lastSyncedBgPlayEnabled = effective;
        try {
            if (bgPlayChannel && bgPlayChannel.port1) {
                bgPlayChannel.port1.postMessage({
                    enabled: effective
                });
            }
        } catch (e) {}
    }
    function notifyBackgroundPlayGesture() {
        try {
            if (bgPlayChannel && bgPlayChannel.port1) {
                bgPlayChannel.port1.postMessage({
                    type: "user-gesture"
                });
            }
        } catch (e) {}
    }
    let activeControllers = new Map;
    let isTabPaused = false;
    let isGloballyPaused = false;
    let deactivatedWithoutReload = false;
    let autoReactivateTimer = null;
    let autoReactivateEndTime = 0;
    let selfWriteInProgress = false;
    let isGloballyHidden = false;
    let isControlsForcedGlobal = null;
    let isControlsBarPinnedGlobal = false;
    let hideRestoreTimer = null;
    let isSupportActive = false;
    let supportRestoreTimer = null;
    let activeHoveredCtrl = null;
    let lastHoveredCtrl = null;
    let pointerMoveRaf = null;
    const activeFollowRafs = new WeakMap;
    function cancelFollowVideo(ctrl) {
        if (!ctrl) return;
        const existingRaf = activeFollowRafs.get(ctrl);
        if (existingRaf) {
            cancelAnimationFrame(existingRaf);
            activeFollowRafs.delete(ctrl);
        }
    }
    let globalScrollRaf = null;
    let scrollSettledTimer = null;
    let lastClientX = -1;
    let lastClientY = -1;
    const frameSessionToken = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
    const knownVideoIframes = new Set;
    const iframeTokens = new WeakMap;
    const ALLOWED_CROSS_FRAME_ACTIONS = new Set([ "togglePlay", "speedUp", "speedDown", "resetSpeed", "volumeUp", "volumeDown", "toggleMute", "toggleFavoriteSpeed", "toggleSuperSpeed", "toggleRepeat", "shortSkipForward", "shortSkipBackward", "longSkipForward", "longSkipBackward", "nextVideo", "prevVideo", "frameForward", "frameBackward", "popoutVideo", "forceFullscreen", "toggleVideoControls", "toggleCleanView", "toggleMirror", "toggleFill", "deleteVideo", "pauseAllVideos", "muteAllVideos" ]);
    function pruneDisconnectedVideoIframes() {
        for (const ifr of knownVideoIframes) {
            if (!ifr || !ifr.isConnected) knownVideoIframes.delete(ifr);
        }
    }
    function getIframeTargetOrigin(iframe) {
        if (!iframe) return "*";
        try {
            if (iframe.src) {
                const u = new URL(iframe.src, window.location.href);
                if (u.protocol === "http:" || u.protocol === "https:") return u.origin;
            }
        } catch (_) {}
        return "*";
    }
    function findTargetVideoIframe() {
        pruneDisconnectedVideoIframes();
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        if (fsEl && fsEl.tagName === "IFRAME") return fsEl;
        if (lastClientX >= 0 && lastClientY >= 0) {
            const el = document.elementFromPoint(lastClientX, lastClientY);
            if (el && el.tagName === "IFRAME" && (knownVideoIframes.has(el) || el === fsEl)) return el;
        }
        if (knownVideoIframes.size === 1) {
            const candidate = knownVideoIframes.values().next().value;
            if (candidate && candidate.isConnected) return candidate;
        }
        return null;
    }
    let tabC2PSecret = "";
    let tabP2CSecret = "";
    let tabSecretsLoaded = false;
    try {
        if (isExtensionValid() && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
            chrome.runtime.sendMessage({
                type: "getTabFrameSecrets"
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (res && res.ok && typeof res.c2p === "string" && typeof res.p2c === "string") {
                    tabC2PSecret = res.c2p;
                    tabP2CSecret = res.p2c;
                    tabSecretsLoaded = true;
                    if (window !== window.top && (activeControllers.size > 0 || knownVideoIframes.size > 0)) {
                        notifyParentOfVideoPresence();
                    }
                }
            });
        }
    } catch (_) {}
    function findAllIframes(root = document, depth = 0) {
        const out = [];
        if (!root || depth > 4) return out;
        try {
            if (typeof root.querySelectorAll === "function") {
                const direct = root.querySelectorAll("iframe");
                for (let i = 0; i < direct.length; i++) out.push(direct[i]);
                const all = root.querySelectorAll("*");
                for (let i = 0; i < all.length && i < 400; i++) {
                    if (all[i] && all[i].shadowRoot) {
                        const nested = findAllIframes(all[i].shadowRoot, depth + 1);
                        for (let j = 0; j < nested.length; j++) out.push(nested[j]);
                    }
                }
            }
        } catch (_) {}
        return out;
    }
    function notifyParentOfVideoPresence() {
        if (window === window.top) return;
        if (!tabSecretsLoaded || !tabC2PSecret) return;
        try {
            pruneDisconnectedVideoIframes();
            const hasVideos = !isGloballyPaused && !isDomainExcluded() && (activeControllers.size > 0 || knownVideoIframes.size > 0);
            const parentOrigin = window.location.ancestorOrigins && window.location.ancestorOrigins[0] ? window.location.ancestorOrigins[0] : "*";
            window.parent.postMessage({
                type: "gvc_child_frame_presence",
                hasVideo: hasVideos,
                c2p: tabC2PSecret,
                token: frameSessionToken
            }, parentOrigin);
        } catch (_) {}
    }
    function isExtensionOwnedPage() {
        try {
            if (typeof window !== "undefined" && window.__TEST_BENCH__) return true;
            if (typeof location !== "undefined") {
                const proto = location.protocol;
                if (proto === "chrome-extension:" || proto === "moz-extension:") {
                    return true;
                }
                if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getURL === "function") {
                    const extUrl = chrome.runtime.getURL("");
                    if (extUrl && location.href.startsWith(extUrl)) {
                        return true;
                    }
                }
                if (proto === "file:" && typeof location.pathname === "string" && (location.pathname.endsWith("/settings.html") || location.pathname.endsWith("/shortcuts.html"))) {
                    if (document.title && document.title.includes("Universal Video Controller")) {
                        return true;
                    }
                }
            }
        } catch (_) {}
        return false;
    }
    function setSupportActive(active, maxDurationMs = 12e4) {
        if (supportRestoreTimer) {
            clearTimeout(supportRestoreTimer);
            supportRestoreTimer = null;
        }
        isSupportActive = !!active;
        if (isSupportActive) {
            if (document.documentElement) {
                document.documentElement.classList.add("gvc-support-active");
            }
            if (activeHoveredCtrl) {
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            activeControllers.forEach(ctrl => {
                if (typeof ctrl.closeAllOverlays === "function") ctrl.closeAllOverlays();
                if (typeof ctrl.setSubControlsVisible === "function") ctrl.setSubControlsVisible(false);
                ctrl.updateVisibility();
            });
            const duration = typeof maxDurationMs === "number" && maxDurationMs > 0 ? Math.min(maxDurationMs, 12e4) : 12e4;
            supportRestoreTimer = setTimeout(() => {
                supportRestoreTimer = null;
                if (isSupportActive) {
                    isSupportActive = false;
                    if (document.documentElement) {
                        document.documentElement.classList.remove("gvc-support-active");
                    }
                    activeControllers.forEach(ctrl => ctrl.updateVisibility());
                    reportVideoPresence();
                }
            }, duration);
        } else {
            if (document.documentElement) {
                document.documentElement.classList.remove("gvc-support-active");
            }
            activeControllers.forEach(ctrl => ctrl.updateVisibility());
            reportVideoPresence();
        }
    }
    let onSupportModalState = null;
    let onOmniLiveTheme = null;
    if (isExtensionOwnedPage()) {
        try {
            window.__gvcSetSupportActive = setSupportActive;
            onSupportModalState = e => {
                const detail = e && e.detail || {};
                setSupportActive(detail.open, detail.duration);
            };
            window.addEventListener("gvc-support-modal-state", onSupportModalState);
        } catch (e) {}
    }
    const HOLD_BOOST_THRESHOLD_MS = 650;
    const HOLD_CLICK_THRESHOLD_MS = 350;
    const FRAME_HOLD_INTERVAL_MS = 500;
    let superSpeedHoldState = null;
    let favoriteSpeedHoldState = null;
    let muteHoldState = null;
    let spaceHoldState = null;
    const DOUBLE_TAP_PLAY_FS_MS = 200;
    let lastPlayPauseTap = null;
    function getEffectiveDoubleTapPlayAction() {
        const act = currentConfig.doubleTapPlayPauseAction;
        if (act === "boost") return currentConfig.holdSpaceSpeedEnabled === false ? "default" : "boost";
        if (act === "fullscreen" || act === "default") return act;
        return currentConfig.doubleTapPlayPauseFullscreen === true ? "fullscreen" : "default";
    }
    function handlePlayPauseTap(ctrl, tapTime = Date.now()) {
        if (!ctrl || !ctrl.video || !ctrl.video.isConnected) return;
        const dtAction = getEffectiveDoubleTapPlayAction();
        if (dtAction !== "default" && lastPlayPauseTap && lastPlayPauseTap.controller === ctrl && tapTime - lastPlayPauseTap.time <= DOUBLE_TAP_PLAY_FS_MS) {
            lastPlayPauseTap = null;
            ctrl.togglePlayPause(true);
            if (dtAction === "fullscreen") {
                ctrl.toggleFullscreen();
            } else if (dtAction === "boost") {
                const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
                const rawBoost = currentConfig.holdSpaceSpeed !== undefined && !isNaN(Number(currentConfig.holdSpaceSpeed)) && Number(currentConfig.holdSpaceSpeed) > 0 ? Number(currentConfig.holdSpaceSpeed) : 2;
                const boostSpd = Math.max(.1, Math.min(maxSpd, rawBoost));
                const cur = ctrl.video.playbackRate || 1;
                if (Math.abs(cur - boostSpd) < .05) {
                    ctrl.setSpeed(1, true, false, false);
                    ctrl.showActualSpeedHUD("Speed", 1);
                } else {
                    ctrl.setSpeed(boostSpd, true, false, false);
                    ctrl.showActualSpeedHUD("Speed Boost", boostSpd);
                }
            }
            return;
        }
        if (dtAction !== "default") {
            lastPlayPauseTap = {
                time: Date.now(),
                controller: ctrl
            };
        } else {
            lastPlayPauseTap = null;
        }
        ctrl.togglePlayPause(false);
    }
    let clickHoldState = null;
    let reactivateKeyHoldState = null;
    let frameHoldState = null;
    let shouldSuppressNextClick = false;
    let suppressClickTimeout = null;
    let isGlobalPointerDown = false;
    let isGlobalKeyDown = false;
    let isGlobalKeyReverse = false;
    function isHoldReversed() {
        return isGlobalKeyReverse;
    }
    function isAnyHoldActive() {
        return !!(isGlobalPointerDown || isGlobalKeyDown || spaceHoldState && spaceHoldState.isHolding2x || superSpeedHoldState && superSpeedHoldState.isHolding || favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding || muteHoldState && muteHoldState.isHolding || clickHoldState && clickHoldState.isHolding || frameHoldState && frameHoldState.interval);
    }
    function isSpeedBoostHoldActive(ctrl) {
        if (spaceHoldState && spaceHoldState.isHolding2x) {
            if (!ctrl || spaceHoldState.controller === ctrl) return true;
        }
        if (superSpeedHoldState && superSpeedHoldState.isHolding) {
            if (!ctrl || superSpeedHoldState.controller === ctrl) return true;
        }
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding) {
            if (!ctrl || favoriteSpeedHoldState.controller === ctrl) return true;
        }
        if (muteHoldState && muteHoldState.isHolding) {
            if (!ctrl || muteHoldState.controller === ctrl) return true;
        }
        if (clickHoldState && clickHoldState.isHolding) {
            if (!ctrl || clickHoldState.controller === ctrl) return true;
        }
        return false;
    }
    function onHoldStateReleased() {
        if (typeof activeControllers === "undefined" || !activeControllers) return;
        for (const ctrl of activeControllers.values()) {
            ctrl._isHUDAtLimit = false;
            if (ctrl.hud && ctrl.hud.classList.contains("active") && !ctrl.hud.classList.contains("is-paused")) {
                const svg = ctrl.hud.querySelector(".hud-icon-omni svg");
                if (svg && svg.classList.contains("is-spinning")) {
                    svg.classList.remove("is-spinning", "reverse");
                    if (ctrl._hudAngle !== undefined) {
                        svg.style.transform = `rotate(${ctrl._hudAngle}deg)`;
                    }
                }
                if (!ctrl.hudTimer && !isSpeedBoostHoldActive(ctrl)) {
                    ctrl.hudTimer = setTimeout(() => {
                        if (ctrl.hud) ctrl.hud.classList.remove("active");
                        ctrl.hudTimer = null;
                    }, 1400);
                }
            }
        }
    }
    function isHoldClickActionActive() {
        const action = currentConfig.holdClickAction;
        if (!action || action === "default") return false;
        if (action === "boost" && currentConfig.holdSpaceSpeedEnabled === false) return false;
        return true;
    }
    function ensureYouTubeSpeedmasterSuppressStyle() {
        if (isGloballyPaused || isDomainExcluded() || !isHoldClickActionActive()) {
            restoreYouTubeSpeedmaster();
            return;
        }
        const hostname = (window.location.hostname || "").toLowerCase();
        const isYouTube = hostname.includes("youtube.com") || hostname.includes("youtube-nocookie.com");
        if (!isYouTube) return;
        if (document.getElementById("omni-yt-speedmaster-suppress-style")) return;
        try {
            const style = document.createElement("style");
            style.id = "omni-yt-speedmaster-suppress-style";
            style.textContent = `\n        .ytp-speedmaster-overlay,\n        .ytp-speedmaster,\n        .ytp-speedmaster-user-edu {\n          display: none !important;\n          opacity: 0 !important;\n          visibility: hidden !important;\n          pointer-events: none !important;\n        }\n      `;
            (document.head || document.documentElement).appendChild(style);
        } catch (e) {}
    }
    function restoreYouTubeSpeedmaster() {
        try {
            const styles = document.querySelectorAll("#omni-yt-speedmaster-suppress-style");
            styles.forEach(s => s.remove());
            const overlays = document.querySelectorAll('[class*="ytp-speedmaster"]');
            for (const ov of overlays) {
                if (!ov.classList.contains("html5-video-player")) {
                    ov.style.removeProperty("display");
                    ov.style.removeProperty("opacity");
                    ov.style.removeProperty("visibility");
                    ov.style.removeProperty("pointer-events");
                }
            }
        } catch (_) {}
    }
    function dismissYouTubeSpeedmaster() {
        if (isGloballyPaused || isDomainExcluded()) return;
        const hostname = (window.location.hostname || "").toLowerCase();
        const isYouTube = hostname.includes("youtube.com") || hostname.includes("youtube-nocookie.com");
        if (!isYouTube) return;
        try {
            ensureYouTubeSpeedmasterSuppressStyle();
            const overlays = document.querySelectorAll(".ytp-speedmaster-overlay, .ytp-speedmaster, .ytp-speedmaster-user-edu");
            for (const ov of overlays) {
                ov.style.setProperty("display", "none", "important");
                ov.style.setProperty("opacity", "0", "important");
                ov.style.setProperty("visibility", "hidden", "important");
                ov.style.setProperty("pointer-events", "none", "important");
            }
            const player = document.querySelector("#movie_player, .html5-video-player");
            if (player) {
                if (typeof player.classList !== "undefined") {
                    player.classList.remove("ytp-speedmaster-overlay-active");
                }
                try {
                    const cancelEvt = new PointerEvent("pointercancel", {
                        bubbles: false,
                        cancelable: true
                    });
                    cancelEvt._gvcSynthetic = true;
                    player.dispatchEvent(cancelEvt);
                } catch (_) {}
            }
        } catch (_) {}
    }
    function formatSpeedHUD(rate) {
        const num = Number(rate);
        if (!isFinite(num) || num <= 0) return "1x";
        return `${Number(num.toFixed(2))}x`;
    }
    function startClickHold(e) {
        if (!e || e.button !== undefined && e.button !== 0) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (!isHoldClickActionActive()) return;
        const action = currentConfig.holdClickAction;
        ensureYouTubeSpeedmasterSuppressStyle();
        if (typeof isInteractiveInputElement === "function" && isInteractiveInputElement(e)) return;
        if (e.target && typeof e.target.closest === "function") {
            if (e.target.closest(".omni-controls-container, .omni-speed-picker, .omni-ctx-menu, .omni-loop-container, .omni-sub-controls, " + 'input, select, textarea, [role="slider"], [role="menuitem"], [role="tab"], ' + ".ytp-chrome-bottom, .ytp-chrome-top, .ytp-progress-bar, .ytp-volume-panel, .vjs-control-bar")) {
                return;
            }
        }
        let targetCtrl = null;
        if (typeof findControllerUnderPointer === "function") {
            targetCtrl = findControllerUnderPointer(e.clientX, e.clientY);
        }
        if (!targetCtrl && e.target && typeof activeControllers !== "undefined") {
            for (const [video, ctrl] of activeControllers.entries()) {
                if (!video.isConnected) continue;
                if (e.target === video || typeof e.target.closest === "function" && e.target.closest("video") === video || ctrl.container && ctrl.container.contains(e.target)) {
                    targetCtrl = ctrl;
                    break;
                }
            }
        }
        if (!targetCtrl || !targetCtrl.video || !targetCtrl.video.isConnected) return;
        if (typeof targetCtrl.isPointOverController === "function" && targetCtrl.isPointOverController(e.clientX, e.clientY)) {
            return;
        }
        if (e.target && typeof e.target.closest === "function") {
            const interactiveHit = e.target.closest('button, a, [role="button"]');
            if (interactiveHit && interactiveHit !== targetCtrl.video && !interactiveHit.contains(targetCtrl.video)) {
                return;
            }
        }
        if (clickHoldState && clickHoldState.timer) {
            clearTimeout(clickHoldState.timer);
            clickHoldState = null;
        }
        let targetSpeed = 2;
        if (action === "boost") {
            targetSpeed = currentConfig.holdSpaceSpeed !== undefined ? Number(currentConfig.holdSpaceSpeed) || 2 : 2;
        } else if (action === "favorite") {
            targetSpeed = currentConfig.favoriteSpeed !== undefined ? Number(currentConfig.favoriteSpeed) || 2 : 2;
        } else if (action === "super") {
            targetSpeed = currentConfig.superSpeed !== undefined ? Number(currentConfig.superSpeed) || 3 : 3;
        }
        const hudText = formatSpeedHUD(targetSpeed);
        const currentRate = targetCtrl.video.playbackRate || 1;
        const wasPaused = targetCtrl.video.paused;
        const timer = setTimeout(() => {
            if (!isGlobalPointerDown) {
                clickHoldState = null;
                return;
            }
            if (clickHoldState && !clickHoldState.isHolding) {
                clickHoldState.isHolding = true;
                const ctrl = clickHoldState.controller;
                if (ctrl && ctrl.video && ctrl.video.isConnected) {
                    if (ctrl.video.paused) {
                        ctrl.video.play().catch(() => {});
                    }
                    ctrl.setSpeed(clickHoldState.targetSpeed, false, false, false);
                    ctrl.showHUD(clickHoldState.hudText);
                    dismissYouTubeSpeedmaster();
                    try {
                        const ytPlayer = ctrl.video && ctrl.video.closest ? ctrl.video.closest("#movie_player, .html5-video-player") : null;
                        if (ytPlayer) {
                            const cancelEvt = new PointerEvent("pointercancel", {
                                bubbles: false,
                                cancelable: true
                            });
                            cancelEvt._gvcSynthetic = true;
                            ytPlayer.dispatchEvent(cancelEvt);
                        }
                    } catch (_) {}
                }
            }
        }, HOLD_CLICK_THRESHOLD_MS);
        clickHoldState = {
            controller: targetCtrl,
            startTime: Date.now(),
            startX: e.clientX,
            startY: e.clientY,
            previousSpeed: currentRate,
            wasPaused: wasPaused,
            targetSpeed: targetSpeed,
            hudText: hudText,
            timer: timer,
            isHolding: false
        };
    }
    function onGlobalPointerUp(e) {
        if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) {
            return;
        }
        if (isGlobalPointerDown) {
            isGlobalPointerDown = false;
        }
        if (isGloballyPaused || isDomainExcluded()) {
            if (clickHoldState && clickHoldState.timer) {
                clearTimeout(clickHoldState.timer);
            }
            clickHoldState = null;
            return;
        }
        if (clickHoldState) {
            if (clickHoldState.timer) {
                clearTimeout(clickHoldState.timer);
                clickHoldState.timer = null;
            }
            const wasHolding = clickHoldState.isHolding;
            const ctrl = clickHoldState.controller;
            const prevSpeed = clickHoldState.previousSpeed;
            const wasPaused = clickHoldState.wasPaused;
            clickHoldState.isHolding = false;
            clickHoldState = null;
            onHoldStateReleased();
            if (wasHolding && ctrl && ctrl.video && ctrl.video.isConnected) {
                ctrl.setSpeed(prevSpeed, true, false, false);
                if (wasPaused) {
                    ctrl.video.pause();
                    ctrl.showHUD("Paused", false, true);
                } else {
                    ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                }
                dismissYouTubeSpeedmaster();
                setTimeout(() => {
                    if (ctrl && ctrl.video && ctrl.video.isConnected) {
                        if (Math.abs(ctrl.video.playbackRate - prevSpeed) > .01) {
                            ctrl.setSpeed(prevSpeed, true, false, false);
                        }
                        dismissYouTubeSpeedmaster();
                    }
                }, 50);
                shouldSuppressNextClick = true;
                if (suppressClickTimeout) clearTimeout(suppressClickTimeout);
                suppressClickTimeout = setTimeout(() => {
                    shouldSuppressNextClick = false;
                }, 250);
            }
        } else {
            onHoldStateReleased();
        }
    }
    let lastFsClickTime = 0;
    let lastFsDoubleClickTime = 0;
    function actLikePressingSpace(targetCtrl) {
        if (!targetCtrl || !targetCtrl.video || !targetCtrl.video.isConnected) return;
        if (typeof activeControllers !== "undefined" && activeControllers) {
            for (const [v, ctrl] of activeControllers.entries()) {
                if (v && v !== targetCtrl.video && !v.paused) {
                    try {
                        v.pause();
                    } catch (_) {}
                }
            }
        }
        targetCtrl.togglePlayPause();
    }
    function isNativePlayerControlOrInteractive(target, targetCtrl, clientX, clientY) {
        if (!target) return false;
        if (target.tagName === "VIDEO") {
            if (target.controls && clientY !== undefined && clientX !== undefined) {
                try {
                    const vRect = target.getBoundingClientRect();
                    if (clientY >= vRect.bottom - 52 && clientY <= vRect.bottom && clientX >= vRect.left && clientX <= vRect.right) {
                        return true;
                    }
                } catch (_) {}
            }
            return false;
        }
        if (typeof target.closest === "function") {
            const anchor = target.closest("a");
            if (anchor) {
                const isVideoBackdropLink = targetCtrl && targetCtrl.video && anchor.contains(targetCtrl.video) || anchor.href && (anchor.href.includes("/reel/") || anchor.href.includes("/reels/") || anchor.href.includes("/p/")) && !anchor.querySelector('button, [role="button"]');
                if (!isVideoBackdropLink) {
                    return true;
                }
            }
            if (target.closest("button, input, select, textarea, label, " + '[role="button"], [role="slider"], [role="menuitem"], [role="menuitemcheckbox"], ' + '[role="menuitemradio"], [role="menu"], [role="menubar"], [role="tab"], ' + '[role="switch"], [role="option"], [role="listbox"], [role="combobox"], ' + '[role="dialog"], [role="tooltip"], [contenteditable="true"]')) {
                return true;
            }
            if (target.closest(".ytp-chrome-bottom, .ytp-chrome-top, .ytp-popup, .ytp-panel, .ytp-menu, " + ".ytp-settings-menu, .ytp-contextmenu, .ytp-progress-bar-container, .ytp-progress-bar, " + ".ytp-volume-panel, .ytp-volume-slider, .ytp-volume-area, .ytp-time-display, " + ".ytp-tooltip, .ytp-ce-element, .ytp-cards-teaser, .ytp-cards-button, " + ".ytp-ad-overlay-container, .ytp-ad-skip-button-container, .ytp-ad-text, " + '[class*="ytp-button"], [class*="ytp-menu"], [class*="ytp-panel"], [class*="ytp-settings"], ' + ".watch-video--bottom-controls, .watch-video--back-container, .watch-video--top-controls, " + '[class*="PlayerControlsNeo"], [data-uia*="control"], [data-uia*="timeline"], [data-uia*="audio-subtitle"], [data-uia*="video-title"], ' + ".vjs-control-bar, .vjs-menu, .vjs-modal-dialog, " + ".plyr__controls, .plyr__control, " + ".jw-controls, .jw-controlbar, .jw-settings-menu, .jw-preview, " + ".vp-controls, " + ".bpx-player-control-wrap, .bpx-player-control-bottom, " + '[class*="control-bar" i]:not([class*="omni-"]), ' + '[class*="controls-bar" i]:not([class*="omni-"]), ' + '[class*="player-controls" i]:not([class*="omni-"]), ' + '[class*="player-control" i]:not([class*="omni-"]), ' + '[class*="video-controls" i]:not([class*="omni-"]), ' + '[class*="controls-container" i]:not([class*="omni-"]), ' + '[class*="player-bottom" i]:not([class*="omni-"]), ' + '[class*="controlBar" i]:not([class*="omni-"]), ' + '[class*="controlsBar" i]:not([class*="omni-"]), ' + '[class*="playerControls" i]:not([class*="omni-"])')) {
                return true;
            }
        }
        return false;
    }
    function onGlobalClickCapture(e) {
        if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) {
            return;
        }
        if (isGloballyPaused || isDomainExcluded()) {
            shouldSuppressNextClick = false;
            return;
        }
        if (shouldSuppressNextClick) {
            shouldSuppressNextClick = false;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return;
        }
        if (clickHoldState && !clickHoldState.isHolding) {
            if (clickHoldState.timer) clearTimeout(clickHoldState.timer);
            clickHoldState = null;
            isGlobalPointerDown = false;
        }
        if (e.button !== undefined && e.button !== 0) return;
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
        const isFs = isForcedFs || !!fsEl;
        if (isFs) {
            if (e.target && typeof e.target.closest === "function") {
                if (e.target.closest(".omni-controls-container, .omni-speed-picker, .omni-ctx-menu, .omni-loop-container, .omni-sub-controls, " + '.omni-controls-bar, .omni-hud, [class*="omni-"]')) {
                    return;
                }
            }
            let targetCtrl = typeof getActiveTargetController === "function" ? getActiveTargetController() : null;
            if (!targetCtrl && typeof findControllerUnderPointer === "function") {
                targetCtrl = findControllerUnderPointer(e.clientX, e.clientY);
            }
            if (!targetCtrl && typeof activeControllers !== "undefined") {
                for (const ctrl of activeControllers.values()) {
                    if (ctrl && (ctrl._isPageFullscreen || fsEl && typeof isVideoInFullscreen === "function" && isVideoInFullscreen(ctrl.video, fsEl))) {
                        targetCtrl = ctrl;
                        break;
                    }
                }
            }
            if (targetCtrl && targetCtrl.video && targetCtrl.video.isConnected) {
                if (typeof targetCtrl.isPointOverController === "function" && targetCtrl.isPointOverController(e.clientX, e.clientY)) {
                    return;
                }
                if (isNativePlayerControlOrInteractive(e.target, targetCtrl, e.clientX, e.clientY)) {
                    return;
                }
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                const isDoubleClick = e.detail && e.detail >= 2 || Date.now() - lastFsClickTime < 300 && lastFsClickTime > 0;
                if (isDoubleClick) {
                    lastFsClickTime = 0;
                    lastFsDoubleClickTime = Date.now();
                    actLikePressingSpace(targetCtrl);
                    targetCtrl.toggleFullscreen();
                    return;
                }
                lastFsClickTime = Date.now();
                actLikePressingSpace(targetCtrl);
            }
        }
    }
    function onGlobalDblClickCapture(e) {
        if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (Date.now() - lastFsDoubleClickTime < 500) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return;
        }
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
        const isFs = isForcedFs || !!fsEl;
        if (!isFs) return;
        if (e.target && typeof e.target.closest === "function") {
            if (e.target.closest(".omni-controls-container, .omni-speed-picker, .omni-ctx-menu, .omni-loop-container, .omni-sub-controls, " + '.omni-controls-bar, .omni-hud, [class*="omni-"]')) {
                return;
            }
        }
        let targetCtrl = typeof getActiveTargetController === "function" ? getActiveTargetController() : null;
        if (!targetCtrl && typeof findControllerUnderPointer === "function") {
            targetCtrl = findControllerUnderPointer(e.clientX, e.clientY);
        }
        if (!targetCtrl && typeof activeControllers !== "undefined") {
            for (const ctrl of activeControllers.values()) {
                if (ctrl && (ctrl._isPageFullscreen || fsEl && typeof isVideoInFullscreen === "function" && isVideoInFullscreen(ctrl.video, fsEl))) {
                    targetCtrl = ctrl;
                    break;
                }
            }
        }
        if (targetCtrl && targetCtrl.video && targetCtrl.video.isConnected) {
            if (typeof targetCtrl.isPointOverController === "function" && targetCtrl.isPointOverController(e.clientX, e.clientY)) {
                return;
            }
            if (isNativePlayerControlOrInteractive(e.target, targetCtrl, e.clientX, e.clientY)) {
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            if (Date.now() - lastFsDoubleClickTime < 500) {
                return;
            }
            lastFsDoubleClickTime = Date.now();
            if (Date.now() - lastFsClickTime < 400 && lastFsClickTime > 0) {
                actLikePressingSpace(targetCtrl);
            }
            targetCtrl.toggleFullscreen();
        }
    }
    let lastAudibleVolume = 1;
    let lastUserInteractionTime = 0;
    let lastUserVolumeInteractionTime = 0;
    let observer = null;
    let periodicCleanupInterval = null;
    let isContextCleanedUp = false;
    let pendingUnmuteInteractionSet = false;
    function setupPendingUnmuteOnUserInteraction() {
        if (pendingUnmuteInteractionSet) return;
        pendingUnmuteInteractionSet = true;
        const onFirstUserGesture = e => {
            if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) return;
            window.removeEventListener("pointerdown", onFirstUserGesture, true);
            window.removeEventListener("keydown", onFirstUserGesture, true);
            window.removeEventListener("click", onFirstUserGesture, true);
            pendingUnmuteInteractionSet = false;
        };
        window.addEventListener("pointerdown", onFirstUserGesture, {
            capture: true
        });
        window.addEventListener("keydown", onFirstUserGesture, {
            capture: true
        });
        window.addEventListener("click", onFirstUserGesture, {
            capture: true
        });
    }
    function onYtSpeedmasterMouseDown(e) {
        if (!e || e.button !== 0 || e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic) return;
        if (isGloballyPaused || isDomainExcluded() || !isHoldClickActionActive()) return;
        if (clickHoldState && clickHoldState._blockYtMouseDownUntil && Date.now() <= clickHoldState._blockYtMouseDownUntil) {
            clickHoldState._blockYtMouseDownUntil = 0;
            e.stopPropagation();
        }
    }
    function onUserInteraction(e) {
        if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) return;
        if (typeof unhideCursor === "function") unhideCursor();
        if (typeof scheduleCursorInactivityTimer === "function" && (activeHoveredCtrl || isAnyFullscreenForCursor())) {
            scheduleCursorInactivityTimer();
        }
        lastUserInteractionTime = Date.now();
        if (e && e.type === "pointerdown" && (e.button === undefined || e.button === 0)) {
            if (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic) return;
            isGlobalPointerDown = true;
            if (isGloballyPaused || isDomainExcluded()) return;
            startClickHold(e);
            if (clickHoldState && isHoldClickActionActive()) {
                const host = (window.location.hostname || "").toLowerCase();
                if (host.includes("youtube.com") || host.includes("youtube-nocookie.com")) {
                    e.stopPropagation();
                    clickHoldState._blockYtMouseDownUntil = Date.now() + 80;
                }
            }
            if (typeof activeControllers !== "undefined" && activeControllers) {
                for (const ctrl of activeControllers.values()) {
                    if (ctrl.hud && ctrl.hud.classList.contains("active") && !ctrl.hud.classList.contains("is-paused")) {
                        const svg = ctrl.hud.querySelector(".hud-icon-omni svg");
                        if (svg) {
                            svg.classList.remove("is-landing");
                            svg.classList.add("is-spinning");
                        }
                    }
                }
            }
        }
        if (e && e.target && typeof e.target.closest === "function") {
            const volEl = e.target.closest(".ytp-volume-slider, .ytp-volume-panel, .ytp-volume-area, .ytp-mute-button, " + '[aria-label*="volume" i], [aria-label*="mute" i], [aria-label*="unmute" i], ' + '[aria-label*="sound" i], [aria-label*="audio" i], ' + '[data-a-target*="volume" i], [data-a-target*="mute" i], ' + '[data-testid*="volume" i], [data-testid*="mute" i], [data-e2e*="volume" i], ' + ".vjs-volume-panel, .vjs-volume-control, .jw-slider-volume, " + 'input[type="range"][name*="vol" i], input[type="range"][id*="vol" i], ' + '.volume-slider, .volume-bar, [class*="volume-slider" i], [class*="volume-bar" i]');
            if (volEl) {
                lastUserVolumeInteractionTime = Date.now();
            }
            const fsBtn = e.target.closest('.ytp-fullscreen-button, button[data-title-no-tooltip="Full screen"], ' + 'button[aria-label*="Fullscreen" i], button[aria-label*="Full screen" i], ' + 'button[title*="Fullscreen" i], button[title*="Full screen" i], ' + '[data-testid*="fullscreen" i], button[name*="fullscreen" i], ' + ".vjs-fullscreen-control, .plyr__control--fullscreen, .jw-icon-fullscreen, " + 'shreddit-fullscreen-button, [class*="fullscreen-button" i], [class*="fullscreen-control" i]');
            if (fsBtn) {
                if (typeof activeControllers !== "undefined" && activeControllers) {
                    activeControllers.forEach(ctrl => {
                        if (ctrl && typeof ctrl.savePreFullscreenControlsState === "function") {
                            ctrl.savePreFullscreenControlsState();
                            if (!ctrl._wasControlsForcedBeforeFs) {
                                ctrl.isControlsForced = false;
                                if (ctrl.controlsBar) {
                                    ctrl.controlsBar.classList.add("hidden");
                                    ctrl.controlsBar.classList.add("hover-hidden");
                                    ctrl.updateControlsBarState();
                                }
                            }
                        }
                    });
                }
            }
        }
        pendingUnmuteInteractionSet = false;
    }
    function getSavedAudibleVolume() {
        if (lastAudibleVolume > 0) return lastAudibleVolume;
        try {
            const stored = parseFloat(sessionStorage.getItem("__omni_site_volume_v2") || sessionStorage.getItem("__omni_site_volume"));
            if (stored > 0 && isFinite(stored)) {
                lastAudibleVolume = Math.min(1, stored);
                return lastAudibleVolume;
            }
        } catch (e) {}
        return 1;
    }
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
    function closeSharedAudioContext() {
        if (typeof activeControllers !== "undefined" && activeControllers && activeControllers.size > 0) {
            return;
        }
        try {
            if (typeof document !== "undefined" && document) {
                const videos = document.querySelectorAll("video");
                for (let i = 0; i < videos.length; i++) {
                    const v = videos[i];
                    if (v && (v.isConnected || !v.paused || v.currentTime > 0)) {
                        return;
                    }
                }
            }
        } catch (e) {}
        if (sharedAudioCtx && sharedAudioCtx.state !== "closed") {
            try {
                const p = sharedAudioCtx.close();
                if (p && typeof p.catch === "function") {
                    p.catch(() => {});
                }
            } catch (e) {}
        }
        sharedAudioCtx = null;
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
        if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
            try {
                const p = sharedAudioCtx.resume();
                if (p && typeof p.catch === "function") {
                    p.catch(() => {});
                }
            } catch (e) {}
        }
        if (pendingResumeGraphs.size > 0) {
            pendingResumeGraphs.forEach(graph => {
                if (graph && graph.audioCtx && graph.audioCtx.state === "suspended") {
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
        if (ctx && ctx.state === "suspended") {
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
    const ICONS = {
        omni: `<svg viewBox="0 0 24 24"><polygon points="8.25,5.5 19.5,12 8.25,18.5" /></svg>`,
        minimize: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /></svg>`,
        settings: `<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>`,
        superspeed: `<svg viewBox="0 0 24 24"><path d="M12 2l-7 12h5v8l7-12h-5z"/></svg>`,
        favorite: `<svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`,
        forwardShort: `<svg viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>`,
        forwardLong: `<svg viewBox="0 0 24 24"><path d="M4 18l7.5-6L4 6v12zm8 0l7.5-6L12 6v12zM20 6v12h2V6h-2z"/></svg>`,
        backwardShort: `<svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm9-12l-8.5 6 8.5 6V6z"/></svg>`,
        backwardLong: `<svg viewBox="0 0 24 24"><path d="M12 18V6l-7.5 6 7.5 6zm8 0V6l-7.5 6 7.5 6zM2 6v12h2V6H2z"/></svg>`,
        mute: `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>`,
        unmute: `<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>`,
        repeat: `<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>`,
        pip: `<svg viewBox="0 0 24 24"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>`,
        plus: `<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`,
        minus: `<svg viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2z"/></svg>`,
        loopSync: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>`,
        speed: `<svg viewBox="0 0 24 24"><path d="M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.28-10.43zM10.59 15.41a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z"/></svg>`,
        volume: `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>`,
        hide: `<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`,
        play: `<svg viewBox="0 0 24 24"><polygon points="8.25,5.5 19.5,12 8.25,18.5" /></svg>`,
        pause: `<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`,
        fullscreen: `<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>`,
        fullscreenExit: `<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>`,
        lock: `<svg viewBox="0 0 24 24"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>`,
        unlock: `<svg viewBox="0 0 24 24"><path d="M18 8H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm0-16c2.76 0 5 2.24 5 5v2h-2V6c0-1.66-1.34-3-3-3S9 4.34 9 6h-2c0-2.76 2.24-5 5-5z"/></svg>`,
        contrast: `<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18V4a8 8 0 0 1 0 16z"/></svg>`,
        brightness: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="4.8"/><line x1="12" y1="19.2" x2="12" y2="22"/><line x1="2" y1="12" x2="4.8" y2="12"/><line x1="19.2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="6.91" y2="6.91"/><line x1="17.09" y1="17.09" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="17.09" y2="6.91"/><line x1="6.91" y1="17.09" x2="4.93" y2="19.07"/></g></svg>`,
        saturate: `<svg viewBox="0 0 24 24"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0L12 2.69zm0 2.83L7.76 9.76a6 6 0 0 0 4.24 10.24V5.52z"/></svg>`,
        sepia: `<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>`,
        grayscale: `<svg viewBox="0 0 24 24"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V5l14 14z"/></svg>`,
        blur: `<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.5"/><circle cx="14" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.2"/><circle cx="6" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.9"/><circle cx="14" cy="10" r="1.9"/><circle cx="18" cy="10" r="1.5"/><circle cx="6" cy="14" r="1.5"/><circle cx="10" cy="14" r="1.9"/><circle cx="14" cy="14" r="1.9"/><circle cx="18" cy="14" r="1.5"/><circle cx="6" cy="18" r="1.2"/><circle cx="10" cy="18" r="1.5"/><circle cx="14" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.2"/></svg>`,
        hueRotate: `<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8.5" r="4.8"/><circle cx="8.7" cy="14.2" r="4.8"/><circle cx="15.3" cy="14.2" r="4.8"/></g></svg>`,
        cinema: `<svg viewBox="0 0 24 24"><path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4h-4z"/></svg>`,
        progressBar: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="11" width="20" height="2" rx="1"/><circle cx="9" cy="12" r="3.5"/></svg>`,
        rotate: `<svg viewBox="0 0 24 24"><path d="M15.55 5.55L11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42l1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z"/></svg>`,
        zoom: `<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm2.5-4h-2v2H9v-2H7V9h2V7h1v2h2v1z"/></svg>`,
        screenshot: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>`,
        chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>`
    };
    const _svgIconCache = new Map;
    const _svgParser = typeof DOMParser !== "undefined" ? new DOMParser : null;
    function setSvgIcon(el, svgMarkup) {
        if (!el) return;
        if (!svgMarkup || typeof svgMarkup !== "string") {
            el.replaceChildren();
            return;
        }
        let cached = _svgIconCache.get(svgMarkup);
        if (!cached && _svgParser) {
            const normalized = svgMarkup.includes("xmlns=") ? svgMarkup : svgMarkup.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
            const doc = _svgParser.parseFromString(normalized, "image/svg+xml");
            if (doc && doc.documentElement && doc.documentElement.tagName.toLowerCase() === "svg") {
                cached = doc.documentElement;
                _svgIconCache.set(svgMarkup, cached);
            }
        }
        if (cached) {
            el.replaceChildren(document.importNode(cached, true));
        } else {
            el.replaceChildren();
        }
    }
    function buildHudContents(hudEl) {
        if (!hudEl) return;
        const iconWrap = document.createElement("span");
        iconWrap.className = "hud-icon";
        const omniWrap = document.createElement("span");
        omniWrap.className = "hud-icon-omni";
        setSvgIcon(omniWrap, ICONS.omni);
        const pauseWrap = document.createElement("span");
        pauseWrap.className = "hud-icon-pause";
        setSvgIcon(pauseWrap, ICONS.pause);
        const mutedWrap = document.createElement("span");
        mutedWrap.className = "hud-icon-muted";
        setSvgIcon(mutedWrap, ICONS.unmute);
        const unmutedWrap = document.createElement("span");
        unmutedWrap.className = "hud-icon-unmuted";
        setSvgIcon(unmutedWrap, ICONS.mute);
        iconWrap.appendChild(omniWrap);
        iconWrap.appendChild(pauseWrap);
        iconWrap.appendChild(mutedWrap);
        iconWrap.appendChild(unmutedWrap);
        const textSpan = document.createElement("span");
        textSpan.className = "hud-text";
        const chevronWrap = document.createElement("span");
        chevronWrap.className = "hud-icon-chevron";
        setSvgIcon(chevronWrap, ICONS.chevronRight);
        hudEl.replaceChildren(iconWrap, textSpan, chevronWrap);
    }
    const GVC_SUBTITLE_SELECTOR = '.ytp-caption-window-container, .caption-window, .vjs-text-track-display, .plyr__captions, .jw-captions, .jw-subs, #subs, .jw-text-track-container, .jw-text-track-cue, .vp-captions, .player-timedtext, .shaka-text-container, .art-subtitle, .dplayer-subtitle, .xgplayer-texttrack, .libassjs-canvas-parent, canvas.libassjs-canvas, [data-a-target="player-captions-container"], [class*="caption-window" i], [class*="text-track" i], [class*="subtitles-container" i], [class*="subtitle-container" i], [class*="captions-container" i], [class*="cue" i]';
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
                    for (let i = 0; i < all.length && i < 200; i++) {
                        if (all[i] && all[i].shadowRoot) collect(all[i].shadowRoot, depth + 1);
                    }
                }
            } catch (_) {}
        };
        collect(root, 0);
        return raw.filter(el => !raw.some(other => other !== el && other.contains(el)));
    }
    const LAYOUT_PRESETS = {
        qwerty: {
            togglePlay: [ "Space", "NumpadEnter" ],
            speedUp: "KeyD",
            speedDown: "KeyA",
            resetSpeed: "KeyR",
            volumeUp: "KeyW",
            volumeDown: "KeyS",
            toggleMute: "KeyM",
            toggleFavoriteSpeed: "KeyQ",
            toggleSuperSpeed: "KeyE",
            toggleRepeat: "KeyL",
            shortSkipForward: "KeyC",
            shortSkipBackward: "KeyX",
            longSkipForward: "KeyV",
            longSkipBackward: "KeyZ",
            nextVideo: "KeyK",
            prevVideo: "KeyJ",
            frameBackward: "KeyB",
            frameForward: "KeyN",
            popoutVideo: "KeyP",
            forceFullscreen: "KeyF",
            toggleVisibility: "KeyH",
            toggleDeactivate: "KeyT",
            toggleVideoControls: "KeyO",
            toggleCleanView: "KeyY",
            toggleMirror: "KeyU",
            toggleFill: "KeyI",
            pauseAllVideos: [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ],
            muteAllVideos: "Shift+KeyM"
        },
        azerty: {
            togglePlay: [ "Space", "NumpadEnter" ],
            speedUp: "KeyD",
            speedDown: "KeyA",
            resetSpeed: "KeyR",
            volumeUp: "KeyW",
            volumeDown: "KeyS",
            toggleMute: "Semicolon",
            toggleFavoriteSpeed: "KeyQ",
            toggleSuperSpeed: "KeyE",
            toggleRepeat: "KeyL",
            shortSkipForward: "KeyC",
            shortSkipBackward: "KeyX",
            longSkipForward: "KeyV",
            longSkipBackward: "KeyZ",
            nextVideo: "KeyK",
            prevVideo: "KeyJ",
            frameBackward: "KeyB",
            frameForward: "KeyN",
            popoutVideo: "KeyP",
            forceFullscreen: "KeyF",
            toggleVisibility: "KeyH",
            toggleDeactivate: "KeyT",
            toggleVideoControls: "KeyO",
            toggleCleanView: "KeyY",
            toggleMirror: "KeyU",
            toggleFill: "KeyI",
            pauseAllVideos: [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ],
            muteAllVideos: "Shift+Semicolon"
        },
        qwertz: {
            togglePlay: [ "Space", "NumpadEnter" ],
            speedUp: "KeyD",
            speedDown: "KeyA",
            resetSpeed: "KeyR",
            volumeUp: "KeyW",
            volumeDown: "KeyS",
            toggleMute: "KeyM",
            toggleFavoriteSpeed: "KeyQ",
            toggleSuperSpeed: "KeyE",
            toggleRepeat: "KeyL",
            shortSkipForward: "KeyC",
            shortSkipBackward: "KeyX",
            longSkipForward: "KeyV",
            longSkipBackward: "KeyY",
            nextVideo: "KeyK",
            prevVideo: "KeyJ",
            frameBackward: "KeyB",
            frameForward: "KeyN",
            popoutVideo: "KeyP",
            forceFullscreen: "KeyF",
            toggleVisibility: "KeyH",
            toggleDeactivate: "KeyT",
            toggleVideoControls: "KeyO",
            toggleCleanView: "KeyZ",
            toggleMirror: "KeyU",
            toggleFill: "KeyI",
            pauseAllVideos: [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ],
            muteAllVideos: "Shift+KeyM"
        }
    };
    LAYOUT_PRESETS.cyrillic = Object.assign({}, LAYOUT_PRESETS.qwerty);
    LAYOUT_PRESETS.arabic = Object.assign({}, LAYOUT_PRESETS.qwerty);
    let physicalLayoutMap = null;
    let physicalLayoutDetected = null;
    const CYRILLIC_KEY_LABELS = {
        Backquote: "Ё",
        KeyQ: "Й",
        KeyW: "Ц",
        KeyE: "У",
        KeyR: "К",
        KeyT: "Е",
        KeyY: "Н",
        KeyU: "Г",
        KeyI: "Ш",
        KeyO: "Щ",
        KeyP: "З",
        BracketLeft: "Х",
        BracketRight: "Ъ",
        KeyA: "Ф",
        KeyS: "Ы",
        KeyD: "В",
        KeyF: "А",
        KeyG: "П",
        KeyH: "Р",
        KeyJ: "О",
        KeyK: "Л",
        KeyL: "Д",
        Semicolon: "Ж",
        Quote: "Э",
        KeyZ: "Я",
        KeyX: "Ч",
        KeyC: "С",
        KeyV: "М",
        KeyB: "И",
        KeyN: "Т",
        KeyM: "Ь",
        Comma: "Б",
        Period: "Ю",
        Slash: "."
    };
    const ARABIC_KEY_LABELS = {
        Backquote: "ذ",
        KeyQ: "ض",
        KeyW: "ص",
        KeyE: "ث",
        KeyR: "ق",
        KeyT: "ف",
        KeyY: "غ",
        KeyU: "ع",
        KeyI: "ه",
        KeyO: "خ",
        KeyP: "ح",
        BracketLeft: "ج",
        BracketRight: "د",
        KeyA: "ش",
        KeyS: "س",
        KeyD: "ي",
        KeyF: "ب",
        KeyG: "ل",
        KeyH: "ا",
        KeyJ: "ت",
        KeyK: "ن",
        KeyL: "م",
        Semicolon: "ك",
        Quote: "ط",
        KeyZ: "ئ",
        KeyX: "ء",
        KeyC: "ؤ",
        KeyV: "ر",
        KeyB: "لا",
        KeyN: "ى",
        KeyM: "ة",
        Comma: "و",
        Period: "ز",
        Slash: "ظ"
    };
    async function initKeyboardLayout() {
        try {
            if (navigator.keyboard && typeof navigator.keyboard.getLayoutMap === "function") {
                physicalLayoutMap = await navigator.keyboard.getLayoutMap();
                let hasArabic = false;
                let hasCyrillic = false;
                for (const val of physicalLayoutMap.values()) {
                    if (!val) continue;
                    if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(val)) {
                        hasArabic = true;
                        break;
                    }
                    if (/[\u0400-\u04FF]/.test(val)) {
                        hasCyrillic = true;
                        break;
                    }
                }
                if (hasArabic) {
                    physicalLayoutDetected = "arabic";
                } else if (hasCyrillic) {
                    physicalLayoutDetected = "cyrillic";
                } else {
                    const qVal = (physicalLayoutMap.get("KeyQ") || "").toLowerCase();
                    const wVal = (physicalLayoutMap.get("KeyW") || "").toLowerCase();
                    const zVal = (physicalLayoutMap.get("KeyZ") || "").toLowerCase();
                    if (qVal === "a" || wVal === "z") {
                        physicalLayoutDetected = "azerty";
                    } else if (zVal === "y") {
                        physicalLayoutDetected = "qwertz";
                    } else if (qVal === "q") {
                        physicalLayoutDetected = "qwerty";
                    }
                }
            }
        } catch (e) {}
        if (!physicalLayoutDetected) {
            const lang = (navigator.language || "").toLowerCase();
            if (lang.startsWith("fr")) physicalLayoutDetected = "azerty"; else if (lang.startsWith("de")) physicalLayoutDetected = "qwertz"; else if (lang.startsWith("ru") || lang.startsWith("uk") || lang.startsWith("bg") || lang.startsWith("be") || lang.startsWith("sr")) physicalLayoutDetected = "cyrillic"; else if (lang.startsWith("ar")) physicalLayoutDetected = "arabic"; else physicalLayoutDetected = "qwerty";
        }
    }
    function formatKeyDisplay(code, layout) {
        if (!code) return "";
        if (typeof code === "string" && code.startsWith("Shift+")) {
            return "Shift + " + formatKeyDisplay(code.slice(6), layout);
        }
        let l = (layout || currentConfig.keyboardLayout || physicalLayoutDetected || "qwerty").toLowerCase();
        if (l === "custom" || ![ "qwerty", "azerty", "qwertz", "cyrillic", "arabic" ].includes(l)) {
            l = (physicalLayoutDetected || "qwerty").toLowerCase();
        }
        if (!layout && physicalLayoutMap && typeof physicalLayoutMap.get === "function") {
            const mappedChar = physicalLayoutMap.get(code);
            if (mappedChar) {
                if (l === "arabic") {
                    if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(mappedChar)) return mappedChar;
                } else if (l === "cyrillic") {
                    if (/[\u0400-\u04FF]/.test(mappedChar)) return mappedChar.toUpperCase();
                } else if (l === (physicalLayoutDetected || "qwerty")) {
                    return mappedChar.toUpperCase();
                }
            }
        }
        if (l === "azerty") {
            if (code === "KeyW") return "Z";
            if (code === "KeyA") return "Q";
            if (code === "KeyQ") return "A";
            if (code === "KeyZ") return "W";
            if (code === "Semicolon") return "M";
            if (code === "KeyM") return ",";
            if (code === "Comma") return ";";
            if (code === "Period") return ":";
            if (code === "Slash") return "!";
            if (code === "Quote") return "ù";
            if (code === "BracketLeft") return "^";
            if (code === "BracketRight") return "$";
            if (code === "Backslash") return "*";
            if (code === "Backquote") return "²";
            if (code === "Minus") return ")";
            if (code === "Equal") return "=";
        } else if (l === "qwertz") {
            if (code === "Backquote") return "^";
            if (code === "KeyZ") return "Y";
            if (code === "KeyY") return "Z";
            if (code === "Minus") return "ß";
            if (code === "Equal") return "´";
            if (code === "BracketLeft") return "Ü";
            if (code === "BracketRight") return "+";
            if (code === "Backslash") return "#";
            if (code === "Semicolon") return "Ö";
            if (code === "Quote") return "Ä";
            if (code === "Slash") return "-";
        } else if (l === "cyrillic") {
            if (CYRILLIC_KEY_LABELS[code]) return CYRILLIC_KEY_LABELS[code];
        } else if (l === "arabic") {
            if (ARABIC_KEY_LABELS[code]) return ARABIC_KEY_LABELS[code];
        }
        if (code.startsWith("Key")) return code.slice(3);
        if (code.startsWith("Digit")) return code.slice(5);
        if (code === "ArrowUp") return "↑";
        if (code === "ArrowDown") return "↓";
        if (code === "ArrowLeft") return "←";
        if (code === "ArrowRight") return "→";
        if (code === "Space") return "Space";
        if (code === "Enter") return "Enter";
        if (code === "NumpadEnter") return "Numpad Enter";
        if (code === "BracketLeft") return "[";
        if (code === "BracketRight") return "]";
        if (code === "Semicolon") return ";";
        if (code === "Quote") return "'";
        if (code === "Comma") return ",";
        if (code === "Period") return ".";
        if (code === "Slash") return "/";
        if (code === "Minus") return "-";
        if (code === "Equal") return "=";
        if (code === "Backquote") return "`";
        if (code === "Backslash") return "\\";
        return code;
    }
    function isExtensionValid() {
        try {
            if (typeof window !== "undefined" && window.__TEST_BENCH__) return true;
            return Boolean(typeof chrome !== "undefined" && chrome.runtime && !!chrome.runtime.id);
        } catch (e) {
            return false;
        }
    }
    let onGlobalFullscreen = null;
    let onSPANavigation = null;
    let onGlobalVisibilityChange = null;
    let onGlobalLayoutTransition = null;
    function cleanupIfInvalidated() {
        if (isContextCleanedUp) return true;
        if (!isExtensionValid()) {
            isContextCleanedUp = true;
            try {
                if (observer) {
                    observer.disconnect();
                    observer = null;
                }
            } catch (e) {}
            try {
                if (typeof disconnectAllShadowObservers === "function") {
                    disconnectAllShadowObservers();
                }
            } catch (e) {}
            try {
                if (periodicCleanupInterval) {
                    clearInterval(periodicCleanupInterval);
                    periodicCleanupInterval = null;
                }
            } catch (e) {}
            if (autoReactivateTimer) {
                clearTimeout(autoReactivateTimer);
                autoReactivateTimer = null;
                autoReactivateEndTime = 0;
            }
            if (typeof cursorInactivityTimer !== "undefined" && cursorInactivityTimer) {
                clearTimeout(cursorInactivityTimer);
                cursorInactivityTimer = null;
            }
            if (globalScrollRaf) {
                cancelAnimationFrame(globalScrollRaf);
                globalScrollRaf = null;
            }
            if (scrollSettledTimer) {
                clearTimeout(scrollSettledTimer);
                scrollSettledTimer = null;
            }
            if (typeof mutationFlushTimer !== "undefined" && mutationFlushTimer) {
                clearTimeout(mutationFlushTimer);
                mutationFlushTimer = null;
            }
            if (typeof pendingMutationAddedNodes !== "undefined") {
                pendingMutationAddedNodes.clear();
            }
            if (typeof reportVideoPresenceTimer !== "undefined" && reportVideoPresenceTimer) {
                clearTimeout(reportVideoPresenceTimer);
                reportVideoPresenceTimer = null;
            }
            if (bgPlayRetryTimer) {
                clearInterval(bgPlayRetryTimer);
                bgPlayRetryTimer = null;
            }
            if (bgPlayChannel && bgPlayChannel.port1) {
                try {
                    bgPlayChannel.port1.close();
                } catch (_) {}
            }
            bgPlayChannel = null;
            bgPlayConnected = false;
            try {
                if (typeof onBgPlayReadyMessage === "function") {
                    window.removeEventListener("message", onBgPlayReadyMessage, true);
                }
            } catch (_) {}
            if (typeof lastReportedVideoCount !== "undefined") {
                lastReportedVideoCount = -1;
            }
            if (typeof unhideCursor === "function") unhideCursor();
            try {
                window.removeEventListener("keydown", handleKeyboardShortcut, true);
                window.removeEventListener("keyup", handleKeyboardKeyUp, true);
                window.removeEventListener("keypress", handleKeyboardKeyPress, true);
                document.removeEventListener("keydown", handleKeyboardShortcut, true);
                document.removeEventListener("keyup", handleKeyboardKeyUp, true);
                document.removeEventListener("keypress", handleKeyboardKeyPress, true);
                window.removeEventListener("blur", onWindowBlur, true);
                window.removeEventListener("blur", onWindowBlur);
                window.removeEventListener("__gvc_bg_blur__", onWindowBlur, true);
                if (typeof onCrossFrameMessage === "function") {
                    window.removeEventListener("message", onCrossFrameMessage);
                }
                if (typeof suppressClickTimeout !== "undefined" && suppressClickTimeout) {
                    clearTimeout(suppressClickTimeout);
                    suppressClickTimeout = null;
                }
                if (typeof transitionUpdateRaf !== "undefined" && transitionUpdateRaf) {
                    cancelAnimationFrame(transitionUpdateRaf);
                    transitionUpdateRaf = null;
                }
                if (onSupportModalState) {
                    window.removeEventListener("gvc-support-modal-state", onSupportModalState);
                }
                if (typeof onOmniLiveTheme === "function") {
                    window.removeEventListener("omni-live-theme", onOmniLiveTheme);
                }
                if (onGlobalVisibilityChange) {
                    document.removeEventListener("visibilitychange", onGlobalVisibilityChange, true);
                    document.removeEventListener("visibilitychange", onGlobalVisibilityChange);
                    window.removeEventListener("visibilitychange", onGlobalVisibilityChange, true);
                }
                window.removeEventListener("pointermove", onGlobalPointerMove, {
                    passive: true
                });
                window.removeEventListener("pointerover", onGlobalPointerOver, {
                    passive: true
                });
                window.removeEventListener("pointerdown", onUserInteraction, {
                    capture: true,
                    passive: true
                });
                window.removeEventListener("mousedown", onYtSpeedmasterMouseDown, {
                    capture: true,
                    passive: true
                });
                window.removeEventListener("pointerup", onGlobalPointerUp, {
                    capture: true,
                    passive: false
                });
                window.removeEventListener("pointercancel", onGlobalPointerUp, {
                    capture: true,
                    passive: false
                });
                window.removeEventListener("mouseup", onGlobalPointerUp, {
                    capture: true,
                    passive: false
                });
                window.removeEventListener("scroll", onGlobalScroll, {
                    capture: true,
                    passive: true
                });
                document.removeEventListener("mouseleave", onGlobalPointerLeaveDoc, {
                    passive: true
                });
                if (typeof onGlobalOverlayLeaveGuard === "function") {
                    window.removeEventListener("pointerout", onGlobalOverlayLeaveGuard, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("mouseout", onGlobalOverlayLeaveGuard, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("pointerleave", onGlobalOverlayLeaveGuard, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("mouseleave", onGlobalOverlayLeaveGuard, {
                        capture: true,
                        passive: true
                    });
                }
                window.removeEventListener("wheel", onGlobalWheel, {
                    capture: true,
                    passive: false
                });
                if (typeof isWheelListenerAttached !== "undefined") isWheelListenerAttached = false;
                window.removeEventListener("click", onGlobalClickCapture, true);
                window.removeEventListener("dblclick", onGlobalDblClickCapture, true);
                if (onGlobalLayoutTransition) {
                    document.removeEventListener("transitionend", onGlobalLayoutTransition, {
                        passive: true
                    });
                    document.removeEventListener("animationend", onGlobalLayoutTransition, {
                        passive: true
                    });
                }
                if (onGlobalFullscreen) {
                    document.removeEventListener("fullscreenchange", onGlobalFullscreen);
                    document.removeEventListener("webkitfullscreenchange", onGlobalFullscreen);
                }
                if (onSPANavigation) {
                    window.removeEventListener("yt-navigate-finish", onSPANavigation);
                    window.removeEventListener("popstate", onSPANavigation);
                    window.removeEventListener("hashchange", onSPANavigation);
                }
                if (typeof onPageUserGesture === "function") {
                    window.removeEventListener("pointerdown", onPageUserGesture, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("keydown", onPageUserGesture, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("touchstart", onPageUserGesture, {
                        capture: true,
                        passive: true
                    });
                    window.removeEventListener("click", onPageUserGesture, {
                        capture: true,
                        passive: true
                    });
                }
            } catch (e) {}
            try {
                activeControllers.forEach(ctrl => ctrl.destroy());
                activeControllers.clear();
                activeHoveredCtrl = null;
                if (typeof hideCinemaBackdrop === "function") {
                    activeCinemaCtrl = null;
                    hideCinemaBackdrop();
                    if (cinemaBackdropHost && cinemaBackdropHost.parentNode) {
                        cinemaBackdropHost.remove();
                    }
                    cinemaBackdropHost = null;
                    cinemaPanels = null;
                }
                try {
                    if (topHUDTimer) {
                        clearTimeout(topHUDTimer);
                        topHUDTimer = null;
                    }
                } catch (e) {}
                try {
                    if (topHUDHost && topHUDHost.parentNode) topHUDHost.remove();
                    topHUDHost = null;
                } catch (e) {}
                try {
                    if (hideRestoreTimer) {
                        clearTimeout(hideRestoreTimer);
                        hideRestoreTimer = null;
                    }
                } catch (e) {}
                try {
                    if (supportRestoreTimer) {
                        clearTimeout(supportRestoreTimer);
                        supportRestoreTimer = null;
                    }
                } catch (e) {}
                try {
                    if (pointerMoveRaf) {
                        cancelAnimationFrame(pointerMoveRaf);
                        pointerMoveRaf = null;
                    }
                } catch (e) {}
                try {
                    const gToast = document.getElementById("gvc-global-action-toast");
                    if (gToast) {
                        if (gToast._gvcHideTimer) clearTimeout(gToast._gvcHideTimer);
                        if (gToast._gvcRemoveTimer) clearTimeout(gToast._gvcRemoveTimer);
                        gToast.remove();
                    }
                } catch (e) {}
                closeSharedAudioContext();
            } catch (e) {}
            return true;
        }
        return false;
    }
    const BLOCKED_PROTOTYPE_KEYS = new Set([ "__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString" ]);
    function isIpAddress(host) {
        if (!host) return false;
        const clean = host.replace(/^\[|\]$/g, "").trim();
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
        if (clean.includes(":")) return true;
        return false;
    }
    function getRootDomain(hostname) {
        if (!hostname) return "";
        const stripped = hostname.toLowerCase().replace(/^www\./, "");
        if (isIpAddress(stripped)) {
            return stripped;
        }
        const parts = stripped.split(".");
        if (parts.length >= 2) {
            return parts.slice(-2).join(".");
        }
        return stripped;
    }
    let resolvedTopUrl = "";
    let cachedTopUrlRaw = "";
    let cachedTopUrlParsed = null;
    function setResolvedTopUrl(url) {
        if (url && typeof url === "string" && /^https?:|^file:/i.test(url)) {
            resolvedTopUrl = url;
            cachedTopUrlRaw = "";
            cachedTopUrlParsed = null;
        }
    }
    function fetchTopFrameUrl() {
        return new Promise(resolve => {
            if (window === window.top) {
                resolve(window.location.href || "");
                return;
            }
            try {
                if (!isExtensionValid() || !chrome.runtime || !chrome.runtime.sendMessage) {
                    resolve("");
                    return;
                }
                chrome.runtime.sendMessage({
                    type: "getTopFrameUrl"
                }, res => {
                    if (chrome.runtime && chrome.runtime.lastError) {
                        resolve("");
                        return;
                    }
                    if (res && typeof res.url === "string" && res.url) {
                        setResolvedTopUrl(res.url);
                        resolve(res.url);
                    } else {
                        resolve("");
                    }
                });
            } catch (e) {
                resolve("");
            }
        });
    }
    function getEffectivePageLocation() {
        if (window === window.top) {
            return window.location;
        }
        let rawUrl = resolvedTopUrl;
        if (!rawUrl && window.location && window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
            const topOrigin = window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1];
            if (topOrigin && topOrigin !== "null") {
                rawUrl = topOrigin;
            }
        }
        if (rawUrl) {
            if (rawUrl === cachedTopUrlRaw && cachedTopUrlParsed) {
                return cachedTopUrlParsed;
            }
            try {
                const u = new URL(rawUrl);
                cachedTopUrlRaw = rawUrl;
                cachedTopUrlParsed = {
                    host: u.host || "",
                    hostname: u.hostname || "",
                    pathname: u.pathname || "",
                    protocol: u.protocol || "",
                    href: u.href || rawUrl
                };
                return cachedTopUrlParsed;
            } catch (e) {}
        }
        return window.location;
    }
    function syncTabDomainStatus(enabled, excludedDomains) {
        try {
            if (!isExtensionValid() || !chrome.runtime || !chrome.runtime.sendMessage) return;
            chrome.runtime.sendMessage({
                type: "syncTabDomainStatus",
                enabled: !!enabled,
                excludedDomains: Array.isArray(excludedDomains) ? excludedDomains : undefined,
                sourceToken: frameSessionToken || undefined
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {}
            });
        } catch (e) {}
    }
    function getDomainCandidates() {
        const loc = getEffectivePageLocation();
        const host = (loc.host || "").toLowerCase();
        const hostname = (loc.hostname || (loc.protocol === "file:" ? "local_file" : "")).toLowerCase();
        const hostStripped = host.replace(/^www\./, "");
        const hostnameStripped = hostname.replace(/^www\./, "");
        const rootKey = getRootDomain(hostname);
        const candidates = [];
        if (hostStripped) candidates.push(hostStripped);
        if (host && host !== hostStripped) candidates.push(host);
        if (hostnameStripped && !candidates.includes(hostnameStripped)) candidates.push(hostnameStripped);
        if (hostname && !candidates.includes(hostname)) candidates.push(hostname);
        if (rootKey && !candidates.includes(rootKey)) candidates.push(rootKey);
        return candidates;
    }
    function lookupDomainRule(dict) {
        if (!dict || typeof dict !== "object") return null;
        const candidates = getDomainCandidates();
        for (const c of candidates) {
            if (!c || BLOCKED_PROTOTYPE_KEYS.has(c)) continue;
            if (Object.hasOwn(dict, c) && dict[c] !== undefined) {
                return dict[c];
            }
        }
        return null;
    }
    function matchesDomainRuleList(list) {
        if (!list) return false;
        const arr = Array.isArray(list) ? list : Object.keys(list);
        if (arr.length === 0) return false;
        const candidates = getDomainCandidates();
        const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
        const path = (getEffectivePageLocation().pathname || "").toLowerCase();
        return arr.some(d => {
            let norm = String(d).toLowerCase().trim().replace(/^https?:\/\//, "");
            if (!norm || BLOCKED_PROTOTYPE_KEYS.has(norm)) return false;
            if (norm.includes("/")) {
                const slashIdx = norm.indexOf("/");
                const ruleHost = norm.slice(0, slashIdx);
                const rulePath = norm.slice(slashIdx);
                if (ruleHost) {
                    const ruleHostStripped = ruleHost.replace(/^www\./, "");
                    const hostMatches = candidateSet.has(ruleHost) || candidateSet.has(ruleHostStripped);
                    if (!hostMatches) return false;
                    if (!rulePath || rulePath === "/") return true;
                    const cleanRulePath = rulePath.endsWith("/") ? rulePath.slice(0, -1) : rulePath;
                    return path === cleanRulePath || path.startsWith(cleanRulePath + "/");
                }
                const cleanNorm = norm.endsWith("/") ? norm.slice(0, -1) : norm;
                return path === cleanNorm || path.startsWith(cleanNorm + "/");
            }
            norm = norm.replace(/\/.*$/, "");
            const normStripped = norm.replace(/^www\./, "");
            return candidateSet.has(norm) || candidateSet.has(normStripped);
        });
    }
    function isDomainControlsForced() {
        const _proto = getEffectivePageLocation().protocol;
        if (_proto !== "chrome-extension:" && _proto !== "moz-extension:") {
            const rules = currentConfig.siteControlsRules;
            if (rules && matchesDomainRuleList(rules)) {
                return true;
            }
        }
        if (currentConfig.defaultProgressBar === true || currentConfig.defaultProgressBarState === "show") {
            return true;
        }
        return false;
    }
    function isDomainExcluded() {
        const _proto = getEffectivePageLocation().protocol;
        if (_proto === "chrome-extension:" || _proto === "moz-extension:") return false;
        if (!currentConfig.excludedDomains || !Array.isArray(currentConfig.excludedDomains)) return false;
        return matchesDomainRuleList(currentConfig.excludedDomains);
    }
    function getDomainSpeed() {
        const val = lookupDomainRule(currentConfig.siteSpeeds);
        if (val !== null && val !== undefined) {
            const num = Number(val);
            if (!isNaN(num) && num > 0) {
                return Math.min(100, num);
            }
        }
        return null;
    }
    function getDomainVolume() {
        const raw = lookupDomainRule(currentConfig.siteVolumes);
        if (raw !== null && raw !== undefined) {
            const num = Number(raw);
            if (!isNaN(num) && num >= 0) {
                const maxVal = currentConfig.volumeBoostEnabled === true ? 6 : 1;
                return Math.min(maxVal, num);
            }
        }
        return null;
    }
    function getDomainMuteRule() {
        const sVol = getDomainVolume();
        if (sVol !== null && sVol === 0) {
            return "mute";
        }
        return lookupDomainRule(currentConfig.siteMuteRules);
    }
    function getEffectiveMutePreference() {
        const siteRule = getDomainMuteRule();
        if (siteRule === "unmute" || siteRule === "unmuted") {
            return {
                shouldApply: true,
                muted: false
            };
        }
        if (siteRule === "mute" || siteRule === "muted") {
            return {
                shouldApply: true,
                muted: true
            };
        }
        if (currentConfig.defaultAudioState === "unmute") {
            return {
                shouldApply: true,
                muted: false
            };
        }
        if (currentConfig.defaultVolumeEnabled === true && (currentConfig.defaultAudioState === "mute" || currentConfig.defaultMuted)) {
            return {
                shouldApply: true,
                muted: true
            };
        }
        return {
            shouldApply: false
        };
    }
    function getDomainLoopRule() {
        return lookupDomainRule(currentConfig.siteLoopRules);
    }
    function getDomainPlayRule() {
        return lookupDomainRule(currentConfig.sitePlayRules);
    }
    function getEffectiveLoopPreference(controller) {
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const isYouTubeWatch = host.includes("youtube.com") && !path.startsWith("/shorts/") && (!controller || !controller.video || !controller.video.closest || !controller.video.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer"));
        const isInstagramStory = host.includes("instagram.com") && (path.includes("/stories") || path.startsWith("/stories") || controller && controller.video && controller.video.closest && !!controller.video.closest('section._ab37, [aria-label*="Story" i], [aria-label*="Stories" i], [data-story-id], [role="dialog"]'));
        const isFacebookStory = host.includes("facebook.com") && (path.includes("/stories") || path.startsWith("/stories") || controller && controller.video && controller.video.closest && !!controller.video.closest('[aria-label*="Story" i], [aria-label*="Stories" i], [data-pagelet*="Story" i]'));
        if (isYouTubeWatch || isInstagramStory || isFacebookStory) {
            if (currentConfig.defaultLoopState === "loop") return true;
            if (currentConfig.defaultLoopState === "unloop") return false;
            return false;
        }
        const siteRule = getDomainLoopRule();
        if (siteRule === "loop") return true;
        if (siteRule === "unloop") return false;
        if (currentConfig.defaultLoopState === "loop") return true;
        if (currentConfig.defaultLoopState === "unloop") return false;
        return controller && typeof controller.isPlatformDefaultLoop === "function" ? controller.isPlatformDefaultLoop() : false;
    }
    function isVideoLoopingActive(ctrl) {
        if (!ctrl) return false;
        if (ctrl.isLooping) return true;
        if (ctrl.userExplicitlyToggledLoop && ctrl.loopEnabled) return true;
        if (!isAutoScrollShortsActiveForCurrentPage(ctrl)) {
            const domainRule = getDomainLoopRule();
            if (domainRule === "loop") return true;
            if (currentConfig.defaultLoopState === "loop") return true;
        }
        return false;
    }
    let lastGlobalAutoScrollNavTimestamp = 0;
    let lastGlobalScrollNavTime = 0;
    function isAutoScrollShortsActiveForCurrentPage(ctrl) {
        if (!currentConfig.autoScrollShorts) return false;
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const cleanUrl = (window.location.href || "").split(/[?#]/)[0].toLowerCase();
        const list = Array.isArray(currentConfig.autoScrollShortsCustom) ? currentConfig.autoScrollShortsCustom : [ "youtube.com/shorts/", "instagram.com/reels/", "facebook.com/reel/" ];
        for (const pattern of list) {
            if (!pattern) continue;
            const p = pattern.trim().toLowerCase();
            if (!p) continue;
            if (p.includes("youtube.com/shorts") && host.includes("youtube.com")) {
                if (path.includes("/shorts/") || path.startsWith("/shorts/")) return true;
                if (ctrl && ctrl.video && ctrl.video.closest && ctrl.video.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer")) {
                    return true;
                }
            }
            if (p.includes("instagram.com/reel") && host.includes("instagram.com")) {
                if (path.includes("/reels/") || path.includes("/reel/") || path.startsWith("/reels") || path.startsWith("/reel")) {
                    return true;
                }
            }
            if (p.includes("facebook.com/reel") && host.includes("facebook.com")) {
                if (path.includes("/reel/") || path.includes("/reels/") || path.startsWith("/reel") || path.startsWith("/reels")) {
                    return true;
                }
            }
            const normP = p.replace(/^https?:\/\//, "");
            if (normP.includes("/")) {
                const slashIdx = normP.indexOf("/");
                const pHost = normP.slice(0, slashIdx).replace(/^www\./, "");
                const pPath = normP.slice(slashIdx);
                const hostStripped = host.replace(/^www\./, "");
                if (pHost) {
                    if ((hostStripped === pHost || hostStripped.endsWith("." + pHost)) && (!pPath || pPath === "/" || path.startsWith(pPath) || path.includes(pPath))) {
                        return true;
                    }
                } else if (path.startsWith(pPath) || path.includes(pPath)) {
                    return true;
                }
            } else {
                const pHost = normP.replace(/^www\./, "");
                const hostStripped = host.replace(/^www\./, "");
                if (pHost && (hostStripped === pHost || hostStripped.endsWith("." + pHost))) {
                    return true;
                }
            }
            if (cleanUrl.includes(p) || p.startsWith("/") && path.startsWith(p)) {
                return true;
            }
        }
        return false;
    }
    function loadConfig() {
        return new Promise(resolve => {
            if (typeof window !== "undefined" && window.__TEST_BENCH__ && (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.sync)) {
                currentConfig = Object.assign({}, DEFAULT_CONFIG);
                resolve(currentConfig);
                return;
            }
            if (cleanupIfInvalidated()) {
                resolve(currentConfig);
                return;
            }
            try {
                chrome.storage.sync.get("config", async res => {
                    if (cleanupIfInvalidated()) {
                        resolve(currentConfig);
                        return;
                    }
                    cachedSyncConfig = res && res.config && typeof res.config === "object" ? {
                        ...res.config
                    } : null;
                    cachedLocalConfig = null;
                    let saved = cachedSyncConfig ? {
                        ...cachedSyncConfig
                    } : {};
                    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
                        try {
                            const localRes = await new Promise(r => chrome.storage.local.get("config", r));
                            if (localRes && localRes.config && typeof localRes.config === "object") {
                                cachedLocalConfig = {
                                    ...localRes.config
                                };
                                saved = {
                                    ...saved,
                                    ...cachedLocalConfig
                                };
                            }
                        } catch (e) {}
                    }
                    if (!saved.layoutDetected) {
                        ensurePageFullscreenStyles();
                        await initKeyboardLayout();
                        if (saved.keyboardLayout !== "custom") {
                            const detected = physicalLayoutDetected || "qwerty";
                            saved.keyboardLayout = detected;
                            saved.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS[detected] || LAYOUT_PRESETS.qwerty);
                        }
                        saved.layoutDetected = true;
                        try {
                            if (!cleanupIfInvalidated()) {
                                const initialCfg = Object.assign(JSON.parse(JSON.stringify(DEFAULT_CONFIG)), saved);
                                await chrome.storage.sync.set({
                                    config: initialCfg
                                });
                                cachedSyncConfig = Object.assign({}, initialCfg);
                            }
                        } catch (e) {}
                    }
                    currentConfig = Object.assign(JSON.parse(JSON.stringify(DEFAULT_CONFIG)), saved);
                    if (currentConfig.keyboardLayout !== "custom" && ![ "qwerty", "azerty", "qwertz", "cyrillic", "arabic" ].includes(currentConfig.keyboardLayout)) {
                        const sc = currentConfig.keyboardShortcuts || {};
                        const hasKey = (val, key) => val === key || Array.isArray(val) && val.includes(key);
                        if (hasKey(sc.toggleMute, "Semicolon") || hasKey(sc.muteAllVideos, "Shift+Semicolon") || (navigator.language || "").toLowerCase().startsWith("fr")) {
                            currentConfig.keyboardLayout = "azerty";
                        } else if (hasKey(sc.longSkipBackward, "KeyY") || hasKey(sc.toggleCleanView, "KeyZ") || (navigator.language || "").toLowerCase().startsWith("de")) {
                            currentConfig.keyboardLayout = "qwertz";
                        } else {
                            currentConfig.keyboardLayout = physicalLayoutDetected || "qwerty";
                        }
                    }
                    const defaultShortcuts = JSON.parse(JSON.stringify(DEFAULT_CONFIG.keyboardShortcuts));
                    currentConfig.keyboardShortcuts = Object.assign({}, defaultShortcuts, saved.keyboardShortcuts || {});
                    if (currentConfig.keyboardShortcuts.forceFullscreen === undefined) {
                        currentConfig.keyboardShortcuts.forceFullscreen = "KeyF";
                    }
                    if (currentConfig.keyboardShortcuts.toggleDeactivate === undefined) {
                        currentConfig.keyboardShortcuts.toggleDeactivate = "KeyT";
                    }
                    if (currentConfig.keyboardShortcuts.nextVideo === undefined) {
                        currentConfig.keyboardShortcuts.nextVideo = "KeyK";
                    }
                    if (currentConfig.keyboardShortcuts.prevVideo === undefined) {
                        currentConfig.keyboardShortcuts.prevVideo = "KeyJ";
                    }
                    if (currentConfig.keyboardShortcuts.toggleVideoControls === undefined) {
                        currentConfig.keyboardShortcuts.toggleVideoControls = "KeyO";
                    }
                    if (currentConfig.keyboardShortcuts.toggleCleanView === undefined) {
                        currentConfig.keyboardShortcuts.toggleCleanView = currentConfig.keyboardLayout === "qwertz" ? "KeyZ" : "KeyY";
                    }
                    if (currentConfig.keyboardShortcuts.toggleMirror === undefined) {
                        currentConfig.keyboardShortcuts.toggleMirror = "KeyU";
                    }
                    if (currentConfig.keyboardShortcuts.toggleFill === undefined) {
                        currentConfig.keyboardShortcuts.toggleFill = "KeyI";
                    }
                    if (currentConfig.keyboardShortcuts.pauseAllVideos === undefined) {
                        currentConfig.keyboardShortcuts.pauseAllVideos = [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ];
                    }
                    if (currentConfig.keyboardShortcuts.muteAllVideos === undefined) {
                        currentConfig.keyboardShortcuts.muteAllVideos = currentConfig.keyboardLayout === "azerty" ? "Shift+Semicolon" : "Shift+KeyM";
                    }
                    let shortcutMigrationNeedsSave = false;
                    if (!saved.shortcutsDefaultsUpdatedV2) {
                        const sc = currentConfig.keyboardShortcuts;
                        if (sc && saved.keyboardLayout !== "custom") {
                            if (sc.togglePlay === "Space" || Array.isArray(sc.togglePlay) && sc.togglePlay.length === 1 && sc.togglePlay[0] === "Space") {
                                sc.togglePlay = [ "Space", "NumpadEnter" ];
                                shortcutMigrationNeedsSave = true;
                            }
                            const ensureDefaultKey = (actId, defaultKey, keyToAdd) => {
                                let v = sc[actId];
                                if (v === defaultKey || Array.isArray(v) && v.length === 1 && v[0] === defaultKey) {
                                    sc[actId] = [ defaultKey, keyToAdd ];
                                    shortcutMigrationNeedsSave = true;
                                }
                            };
                        }
                        saved.shortcutsDefaultsUpdatedV2 = true;
                    }
                    if (!saved.shortcutsDefaultsUpdatedV3) {
                        const sc = currentConfig.keyboardShortcuts;
                        if (sc && saved.keyboardLayout !== "custom") {
                            const removeDefaultKey = (actId, keyToRemove, defaultKeys) => {
                                let v = sc[actId];
                                if (Array.isArray(v) && v.length === 2 && v.includes(keyToRemove) && defaultKeys.some(dk => v.includes(dk))) {
                                    sc[actId] = v.filter(k => k !== keyToRemove);
                                    if (sc[actId].length === 1) sc[actId] = sc[actId][0];
                                    shortcutMigrationNeedsSave = true;
                                }
                            };
                            removeDefaultKey("volumeUp", "ArrowUp", [ "KeyW", "KeyZ" ]);
                            removeDefaultKey("volumeDown", "ArrowDown", [ "KeyS" ]);
                        }
                        saved.shortcutsDefaultsUpdatedV3 = true;
                    }
                    if (!saved.shortcutsDefaultsUpdatedV4) {
                        const sc = currentConfig.keyboardShortcuts;
                        if (sc && sc.togglePlay && saved.keyboardLayout !== "custom") {
                            const tp = sc.togglePlay;
                            if (Array.isArray(tp) && tp.length === 3 && tp.includes("Space") && tp.includes("Enter") && tp.includes("NumpadEnter")) {
                                sc.togglePlay = [ "Space", "NumpadEnter" ];
                                shortcutMigrationNeedsSave = true;
                            }
                        }
                        saved.shortcutsDefaultsUpdatedV4 = true;
                    }
                    if (shortcutMigrationNeedsSave) {
                        saved.keyboardShortcuts = currentConfig.keyboardShortcuts;
                        selfWriteInProgress = true;
                        try {
                            if (!cleanupIfInvalidated()) {
                                await chrome.storage.sync.set({
                                    config: {
                                        ...DEFAULT_CONFIG,
                                        ...saved
                                    }
                                });
                            }
                        } catch (e) {} finally {
                            selfWriteInProgress = false;
                        }
                    }
                    if (Array.isArray(currentConfig.siteControlsRules) && currentConfig.siteControlsRules.length === 1 && currentConfig.siteControlsRules[0] === "instagram.com") {
                        currentConfig.siteControlsRules = [];
                    }
                    currentConfig.siteSpeeds = Object.assign({}, DEFAULT_CONFIG.siteSpeeds, saved.siteSpeeds || {});
                    currentConfig.siteVolumes = Object.assign({}, DEFAULT_CONFIG.siteVolumes, saved.siteVolumes || {});
                    currentConfig.siteMuteRules = Object.assign({}, DEFAULT_CONFIG.siteMuteRules, saved.siteMuteRules || {});
                    currentConfig.siteLoopRules = Object.assign({}, DEFAULT_CONFIG.siteLoopRules, saved.siteLoopRules || {});
                    currentConfig.sitePlayRules = Object.assign({}, DEFAULT_CONFIG.sitePlayRules, saved.sitePlayRules || {});
                    currentConfig.defaultVideoState = saved.defaultVideoState || DEFAULT_CONFIG.defaultVideoState || "doNothing";
                    currentConfig.maxSpeed = saved.maxSpeed !== undefined ? Math.max(2, Math.min(16, Number(saved.maxSpeed) || 4)) : 4;
                    currentConfig.defaultSpeed = saved.defaultSpeed !== undefined ? Number(saved.defaultSpeed) : 1;
                    currentConfig.defaultSpeedEnabled = saved.defaultSpeedEnabled !== undefined ? !!saved.defaultSpeedEnabled : saved.defaultSpeed !== undefined && Math.abs(Number(saved.defaultSpeed) - 1) > .01;
                    currentConfig.defaultVolume = saved.defaultVolume !== undefined ? saved.defaultVolume : 1;
                    currentConfig.defaultAudioState = saved.defaultAudioState || (saved.defaultMuted ? "mute" : "doNothing");
                    currentConfig.defaultMuted = saved.defaultMuted !== undefined ? !!saved.defaultMuted : currentConfig.defaultAudioState === "mute";
                    const normDefVol = Number(currentConfig.defaultVolume) > 6 ? Number(currentConfig.defaultVolume) / 100 : Number(currentConfig.defaultVolume);
                    currentConfig.defaultVolumeEnabled = saved.defaultVolumeEnabled !== undefined ? !!saved.defaultVolumeEnabled : !!(currentConfig.defaultMuted || currentConfig.defaultAudioState === "mute" || !isNaN(normDefVol) && Math.abs(normDefVol - 1) > .01);
                    currentConfig.defaultLoopState = saved.defaultLoopState || DEFAULT_CONFIG.defaultLoopState || "doNothing";
                    currentConfig.defaultProgressBar = saved.defaultProgressBar !== undefined ? !!saved.defaultProgressBar : saved.defaultProgressBarState === "show";
                    currentConfig.videoControls = Array.isArray(saved.videoControls) ? [ ...saved.videoControls ] : [ ...DEFAULT_CONFIG.videoControls ];
                    if (!currentConfig.videoControls.includes("hide")) {
                        isGloballyHidden = false;
                    }
                    currentConfig.controllerPosition = saved.controllerPosition === "topRight" ? "topRight" : "topLeft";
                    currentConfig.controlsTrigger = saved.controlsTrigger === "click" ? "click" : "hover";
                    const rawFadeDelay = parseFloat(saved.controlsFadeInDelay);
                    currentConfig.controlsFadeInDelay = saved.controlsFadeInDelay !== undefined && !isNaN(rawFadeDelay) && rawFadeDelay >= 0 ? rawFadeDelay : .2;
                    currentConfig.hideControlsDuration = saved.hideControlsDuration !== undefined ? parseFloat(saved.hideControlsDuration) || 0 : 0;
                    currentConfig.segmentControl1To9 = saved.segmentControl1To9 === "doNothing" ? "doNothing" : "force";
                    currentConfig.scrollWheelAction = saved.scrollWheelAction || DEFAULT_CONFIG.scrollWheelAction || "doNothing";
                    currentConfig.holdClickAction = saved.holdClickAction || DEFAULT_CONFIG.holdClickAction || "boost";
                    currentConfig.hideCursorOnInactivity = saved.hideCursorOnInactivity !== undefined ? !!saved.hideCursorOnInactivity : true;
                    currentConfig.hideCursorTimeout = saved.hideCursorTimeout !== undefined ? parseFloat(saved.hideCursorTimeout) || 2.5 : 2.5;
                    currentConfig.deactivateHotkeyMode = saved.deactivateHotkeyMode || DEFAULT_CONFIG.deactivateHotkeyMode || "deactivateOnly";
                    currentConfig.autoReactivateDelay = saved.autoReactivateDelay !== undefined ? parseFloat(saved.autoReactivateDelay) || 0 : 0;
                    currentConfig.holdToReactivateDelay = saved.holdToReactivateDelay !== undefined ? parseFloat(saved.holdToReactivateDelay) || 0 : 0;
                    currentConfig.uiTheme = saved.uiTheme || DEFAULT_CONFIG.uiTheme || "auto";
                    currentConfig.autoScrollShorts = saved.autoScrollShorts !== undefined ? !!saved.autoScrollShorts : false;
                    if (Array.isArray(saved.autoScrollShortsCustom) && saved.autoScrollShortsCustom.length > 0) {
                        currentConfig.autoScrollShortsCustom = [ ...saved.autoScrollShortsCustom ];
                    } else if (saved.autoScrollShortsPresets) {
                        currentConfig.autoScrollShortsCustom = [];
                        if (saved.autoScrollShortsPresets.youtube !== false) currentConfig.autoScrollShortsCustom.push("youtube.com/shorts/");
                        if (saved.autoScrollShortsPresets.instagram !== false) currentConfig.autoScrollShortsCustom.push("instagram.com/reels/");
                        if (saved.autoScrollShortsPresets.facebook !== false) currentConfig.autoScrollShortsCustom.push("facebook.com/reel/");
                        if (Array.isArray(saved.autoScrollShortsCustom)) {
                            for (const c of saved.autoScrollShortsCustom) {
                                if (!currentConfig.autoScrollShortsCustom.includes(c)) currentConfig.autoScrollShortsCustom.push(c);
                            }
                        }
                    } else if (Array.isArray(saved.autoScrollShortsCustom)) {
                        currentConfig.autoScrollShortsCustom = [ ...saved.autoScrollShortsCustom ];
                    } else {
                        currentConfig.autoScrollShortsCustom = [ "youtube.com/shorts/", "instagram.com/reels/", "facebook.com/reel/" ];
                    }
                    currentConfig.showHotkeyHUD = saved.showHotkeyHUD !== undefined ? !!saved.showHotkeyHUD : true;
                    currentConfig.glowEnabled = saved.glowEnabled !== undefined ? saved.glowEnabled !== false : true;
                    currentConfig.showTooltips = saved.showTooltips !== undefined ? saved.showTooltips !== false : true;
                    currentConfig.holdSpaceSpeedEnabled = saved.holdSpaceSpeedEnabled !== undefined ? !!saved.holdSpaceSpeedEnabled : true;
                    if (saved.doubleTapPlayPauseAction === "fullscreen" || saved.doubleTapPlayPauseAction === "boost" || saved.doubleTapPlayPauseAction === "default") {
                        currentConfig.doubleTapPlayPauseAction = saved.doubleTapPlayPauseAction;
                    } else {
                        currentConfig.doubleTapPlayPauseAction = saved.doubleTapPlayPauseFullscreen === true ? "fullscreen" : "default";
                    }
                    if (currentConfig.controlsBarPinned !== undefined) {
                        isControlsBarPinnedGlobal = !!currentConfig.controlsBarPinned;
                    }
                    syncBackgroundPlayState(currentConfig.backgroundPlay !== false);
                    resolve(currentConfig);
                });
            } catch (e) {
                cleanupIfInvalidated();
                resolve(currentConfig);
            }
        });
    }
    try {
        if (isExtensionValid()) {
            chrome.storage.onChanged.addListener((changes, area) => {
                if (cleanupIfInvalidated()) return;
                if ((area === "sync" || area === "local") && changes.config && !selfWriteInProgress) {
                    const incoming = changes.config.newValue && typeof changes.config.newValue === "object" ? {
                        ...changes.config.newValue
                    } : null;
                    if (area === "sync") {
                        cachedSyncConfig = incoming;
                    } else {
                        cachedLocalConfig = incoming;
                    }
                    if (!cachedSyncConfig && !cachedLocalConfig) {
                        return;
                    }
                    const prevCfgSnapshot = currentConfig;
                    const mergedNewConfig = Object.assign({}, cachedSyncConfig || {}, cachedLocalConfig || {});
                    const prevExcluded = isDomainExcluded();
                    currentConfig = Object.assign({}, DEFAULT_CONFIG, mergedNewConfig);
                    const newExcluded = isDomainExcluded();
                    const wasDeactivated = isGloballyPaused || prevExcluded;
                    if (autoReactivateTimer !== null) {
                        isGloballyPaused = true;
                    } else if (prevExcluded !== newExcluded) {
                        isGloballyPaused = newExcluded || isTabPaused;
                    }
                    if (isGloballyPaused) {
                        restoreYouTubeSpeedmaster();
                        releaseAllHoldStates();
                        if (!wasDeactivated) {
                            deactivatedWithoutReload = true;
                        }
                    } else {
                        ensureYouTubeSpeedmasterSuppressStyle();
                        if (wasDeactivated) {
                            deactivatedWithoutReload = false;
                        }
                    }
                    if (typeof syncWheelListener === "function") syncWheelListener();
                    currentConfig.keyboardShortcuts = Object.assign({}, DEFAULT_CONFIG.keyboardShortcuts, mergedNewConfig.keyboardShortcuts || {});
                    if (currentConfig.keyboardShortcuts.forceFullscreen === undefined) {
                        currentConfig.keyboardShortcuts.forceFullscreen = "KeyF";
                    }
                    if (currentConfig.keyboardShortcuts.toggleVideoControls === undefined) {
                        currentConfig.keyboardShortcuts.toggleVideoControls = "KeyO";
                    }
                    if (currentConfig.keyboardShortcuts.toggleCleanView === undefined) {
                        currentConfig.keyboardShortcuts.toggleCleanView = currentConfig.keyboardLayout === "qwertz" ? "KeyZ" : "KeyY";
                    }
                    if (currentConfig.keyboardShortcuts.toggleMirror === undefined) {
                        currentConfig.keyboardShortcuts.toggleMirror = "KeyU";
                    }
                    if (currentConfig.keyboardShortcuts.toggleFill === undefined) {
                        currentConfig.keyboardShortcuts.toggleFill = "KeyI";
                    }
                    if (currentConfig.keyboardShortcuts.pauseAllVideos === undefined) {
                        currentConfig.keyboardShortcuts.pauseAllVideos = [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ];
                    }
                    if (currentConfig.keyboardShortcuts.muteAllVideos === undefined) {
                        currentConfig.keyboardShortcuts.muteAllVideos = currentConfig.keyboardLayout === "azerty" ? "Shift+Semicolon" : "Shift+KeyM";
                    }
                    currentConfig.siteSpeeds = Object.assign({}, mergedNewConfig.siteSpeeds || {});
                    currentConfig.siteVolumes = Object.assign({}, mergedNewConfig.siteVolumes || {});
                    currentConfig.siteMuteRules = Object.assign({}, mergedNewConfig.siteMuteRules || {});
                    currentConfig.siteLoopRules = Object.assign({}, mergedNewConfig.siteLoopRules || {});
                    currentConfig.sitePlayRules = Object.assign({}, mergedNewConfig.sitePlayRules || {});
                    if (mergedNewConfig) {
                        const oldCfg = prevCfgSnapshot || {};
                        const newCfg = mergedNewConfig;
                        const rulesChanged = JSON.stringify(oldCfg.siteControlsRules || []) !== JSON.stringify(newCfg.siteControlsRules || []);
                        const defBarChanged = oldCfg.defaultProgressBar !== newCfg.defaultProgressBar || oldCfg.defaultProgressBarState !== newCfg.defaultProgressBarState;
                        if (rulesChanged || defBarChanged) {
                            if (newCfg.siteControlsRules !== undefined) {
                                currentConfig.siteControlsRules = Array.isArray(newCfg.siteControlsRules) ? [ ...newCfg.siteControlsRules ] : [];
                            }
                            if (newCfg.defaultProgressBar !== undefined) {
                                currentConfig.defaultProgressBar = !!newCfg.defaultProgressBar;
                            } else if (newCfg.defaultProgressBarState !== undefined) {
                                currentConfig.defaultProgressBar = newCfg.defaultProgressBarState === "show";
                            }
                            const forced = isDomainControlsForced();
                            isControlsForcedGlobal = forced;
                            activeControllers.forEach(ctrl => {
                                ctrl.isControlsForced = forced;
                                if (ctrl.controlsBar) {
                                    if (forced) {
                                        ctrl.controlsBar.classList.remove("hidden");
                                        ctrl.controlsBar.classList.remove("hover-hidden");
                                        ctrl.updatePosition();
                                        ctrl.updateControlsBarState();
                                        if (ctrl.isControlsBarPinned) {
                                            ctrl.clearControlsBarAutoHide();
                                        } else if (currentConfig.autoHideButtons !== false) {
                                            ctrl.scheduleControlsBarAutoHide();
                                        }
                                    } else {
                                        ctrl.controlsBar.classList.add("hidden");
                                        ctrl.controlsBar.classList.add("hover-hidden");
                                    }
                                }
                                if (typeof ctrl.updateProgressBarButtonState === "function") {
                                    ctrl.updateProgressBarButtonState();
                                }
                            });
                        }
                    }
                    if (mergedNewConfig && mergedNewConfig.controlsBarPinned !== undefined) {
                        isControlsBarPinnedGlobal = !!mergedNewConfig.controlsBarPinned;
                        activeControllers.forEach(ctrl => {
                            ctrl.isControlsBarPinned = isControlsBarPinnedGlobal;
                            if (typeof ctrl.updateControlsBarLockState === "function") {
                                ctrl.updateControlsBarLockState();
                            }
                        });
                    }
                    if (mergedNewConfig && mergedNewConfig.showHotkeyHUD !== undefined) {
                        currentConfig.showHotkeyHUD = !!mergedNewConfig.showHotkeyHUD;
                    }
                    if (mergedNewConfig && mergedNewConfig.glowEnabled !== undefined) {
                        currentConfig.glowEnabled = mergedNewConfig.glowEnabled !== false;
                    }
                    if (mergedNewConfig && mergedNewConfig.showTooltips !== undefined) {
                        currentConfig.showTooltips = mergedNewConfig.showTooltips !== false;
                    }
                    if (mergedNewConfig && mergedNewConfig.backgroundPlay !== undefined) {
                        currentConfig.backgroundPlay = mergedNewConfig.backgroundPlay !== false;
                        syncBackgroundPlayState(currentConfig.backgroundPlay);
                    }
                    if (mergedNewConfig && mergedNewConfig.singleVideoFocusMode !== undefined) {
                        currentConfig.singleVideoFocusMode = !!mergedNewConfig.singleVideoFocusMode;
                    }
                    if (mergedNewConfig && mergedNewConfig.focusModeScope !== undefined) {
                        currentConfig.focusModeScope = mergedNewConfig.focusModeScope === "allTabs" ? "allTabs" : mergedNewConfig.focusModeScope === "samePage" ? "samePage" : "off";
                    }
                    if (mergedNewConfig && mergedNewConfig.resetPositionOnHide !== undefined) {
                        currentConfig.resetPositionOnHide = mergedNewConfig.resetPositionOnHide !== false;
                    }
                    if (mergedNewConfig && mergedNewConfig.cleanViewKeepSubtitles !== undefined) {
                        currentConfig.cleanViewKeepSubtitles = mergedNewConfig.cleanViewKeepSubtitles !== false;
                    }
                    if (mergedNewConfig && mergedNewConfig.holdClickAction !== undefined) {
                        currentConfig.holdClickAction = mergedNewConfig.holdClickAction;
                    }
                    if (mergedNewConfig && mergedNewConfig.doubleTapPlayPauseAction !== undefined) {
                        currentConfig.doubleTapPlayPauseAction = mergedNewConfig.doubleTapPlayPauseAction;
                    } else if (mergedNewConfig && mergedNewConfig.doubleTapPlayPauseFullscreen === true) {
                        currentConfig.doubleTapPlayPauseAction = "fullscreen";
                    }
                    if (mergedNewConfig && mergedNewConfig.segmentControl1To9 !== undefined) {
                        currentConfig.segmentControl1To9 = mergedNewConfig.segmentControl1To9;
                    }
                    if (mergedNewConfig && mergedNewConfig.hideCursorOnInactivity !== undefined) {
                        currentConfig.hideCursorOnInactivity = !!mergedNewConfig.hideCursorOnInactivity;
                        if (!currentConfig.hideCursorOnInactivity && typeof unhideCursor === "function") {
                            unhideCursor();
                        }
                    }
                    if (mergedNewConfig && mergedNewConfig.hideCursorTimeout !== undefined) {
                        currentConfig.hideCursorTimeout = parseFloat(mergedNewConfig.hideCursorTimeout) || 2.5;
                    }
                    if (mergedNewConfig && mergedNewConfig.holdToReactivateDelay !== undefined) {
                        currentConfig.holdToReactivateDelay = parseFloat(mergedNewConfig.holdToReactivateDelay) || 0;
                    }
                    if (mergedNewConfig && mergedNewConfig.autoReactivateDelay !== undefined) {
                        currentConfig.autoReactivateDelay = parseFloat(mergedNewConfig.autoReactivateDelay) || 0;
                    }
                    if (mergedNewConfig && mergedNewConfig.videoControls !== undefined) {
                        currentConfig.videoControls = Array.isArray(mergedNewConfig.videoControls) ? [ ...mergedNewConfig.videoControls ] : [];
                        if (!currentConfig.videoControls.includes("hide") && isGloballyHidden) {
                            restoreControlsVisibility();
                        }
                    }
                    if (!currentConfig.volumeBoostEnabled) {
                        activeControllers.forEach(ctrl => {
                            if (ctrl && ctrl.getEffectiveVolume() > 1) {
                                ctrl.setEffectiveVolume(1, false);
                            }
                        });
                    }
                    const sVol = getDomainVolume();
                    if (sVol !== null && sVol >= 0) {
                        setAllVideosVolume(sVol, false);
                    } else {
                        activeControllers.forEach(ctrl => {
                            if (ctrl && typeof ctrl.applyEffectiveVolume === "function") {
                                ctrl._userExplicitlyAdjustedNativeVolume = false;
                                ctrl.applyEffectiveVolume(true);
                            }
                        });
                    }
                    if (mergedNewConfig && (mergedNewConfig.autoMinimize !== undefined || mergedNewConfig.autoMinimizeTimeout !== undefined)) {
                        currentConfig.autoMinimize = mergedNewConfig.autoMinimize !== false;
                        if (mergedNewConfig.autoMinimizeTimeout !== undefined) {
                            currentConfig.autoMinimizeTimeout = mergedNewConfig.autoMinimizeTimeout;
                        }
                        activeControllers.forEach(ctrl => {
                            if (ctrl && ctrl.isAnyOverlayOpen()) {
                                if (currentConfig.autoMinimize && !ctrl.isHoveringAnyOverlay()) {
                                    ctrl.scheduleOverlaysAutoMinimize();
                                } else if (!currentConfig.autoMinimize) {
                                    ctrl.clearOverlaysAutoMinimizeTimer();
                                }
                            }
                        });
                    }
                    const sSpeed = getDomainSpeed();
                    if (sSpeed !== null && sSpeed > 0) {
                        setAllVideosSpeed(sSpeed, false);
                    }
                    activeControllers.forEach(ctrl => ctrl.updateThemeAndConfig());
                    reportVideoPresence();
                }
            });
        }
    } catch (e) {}
    if (isExtensionOwnedPage()) {
        onOmniLiveTheme = e => {
            if (e && e.detail && typeof e.detail === "object") {
                const allowedKeys = [ "uiTheme", "theme", "buttonBgColor", "activeColor", "buttonsColor", "activeStateColor", "opacity", "overlaySize", "glowEnabled", "showTooltips", "showHotkeyHUD", "videoControls", "controllerPosition", "controlsTrigger", "controlsFadeInDelay", "hideControlsDuration", "defaultProgressBar" ];
                for (const key of allowedKeys) {
                    if (e.detail[key] !== undefined) {
                        currentConfig[key] = e.detail[key];
                    }
                }
                if (e.detail.defaultProgressBar !== undefined) {
                    const forced = isDomainControlsForced();
                    isControlsForcedGlobal = forced;
                    activeControllers.forEach(ctrl => {
                        ctrl.isControlsForced = forced;
                        if (ctrl.controlsBar) {
                            if (forced) {
                                ctrl.controlsBar.classList.remove("hidden");
                                ctrl.controlsBar.classList.remove("hover-hidden");
                                ctrl.updatePosition();
                                ctrl.updateControlsBarState();
                                if (ctrl.isControlsBarPinned) {
                                    ctrl.clearControlsBarAutoHide();
                                } else if (currentConfig.autoHideButtons !== false) {
                                    ctrl.scheduleControlsBarAutoHide();
                                }
                            } else {
                                ctrl.controlsBar.classList.add("hidden");
                                ctrl.controlsBar.classList.add("hover-hidden");
                            }
                        }
                        if (typeof ctrl.updateProgressBarButtonState === "function") {
                            ctrl.updateProgressBarButtonState();
                        }
                    });
                }
                activeControllers.forEach(ctrl => {
                    ctrl.updateThemeAndConfig();
                });
            }
        };
        window.addEventListener("omni-live-theme", onOmniLiveTheme);
    }
    function syncTabPauseState(paused) {
        try {
            if (isExtensionValid() && chrome.runtime && chrome.runtime.sendMessage) {
                const loc = getEffectivePageLocation();
                const domain = (loc.hostname || (loc.protocol === "file:" ? "local_file" : "")).toLowerCase().replace(/^www\./, "");
                chrome.runtime.sendMessage({
                    type: "setTabPauseState",
                    paused: !!paused,
                    domain: domain,
                    sourceToken: frameSessionToken
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                });
            }
        } catch (e) {}
    }
    function applyTabPauseState(paused) {
        isTabPaused = !!paused;
        const shouldPause = isTabPaused || isDomainExcluded();
        isGloballyPaused = shouldPause;
        if (shouldPause) {
            deactivatedWithoutReload = true;
            if (activeHoveredCtrl) {
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            releaseAllHoldStates();
            restoreYouTubeSpeedmaster();
        } else {
            deactivatedWithoutReload = false;
            scanVideos();
            ensureYouTubeSpeedmasterSuppressStyle();
        }
        if (typeof syncWheelListener === "function") syncWheelListener();
        syncBackgroundPlayState(currentConfig.backgroundPlay !== false);
        activeControllers.forEach(ctrl => ctrl.updateVisibility());
        reportVideoPresence();
    }
    let lastFocusModeTriggerAt = 0;
    function triggerSingleVideoFocusMode(playingCtrl) {
        if (!currentConfig.singleVideoFocusMode || currentConfig.focusModeScope === "off") return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (document.hidden || document.visibilityState !== "visible") return;
        const vid = playingCtrl && playingCtrl.video;
        if (!vid || !vid.isConnected || vid.paused) return;
        if (vid.muted || vid.volume <= 0) return;
        const rect = vid.getBoundingClientRect ? vid.getBoundingClientRect() : null;
        const hasSize = vid.videoWidth > 0 && vid.videoHeight > 0 || rect && rect.width >= 80 && rect.height >= 80;
        if (!hasSize) return;
        const now = Date.now();
        if (now - lastFocusModeTriggerAt < 250) return;
        lastFocusModeTriggerAt = now;
        const bypassPause = media => {
            try {
                if (media.dataset) media.dataset.gvcBypassPause = "1";
                media.pause();
            } catch (e) {} finally {
                setTimeout(() => {
                    try {
                        if (media && media.dataset && media.dataset.gvcBypassPause) {
                            delete media.dataset.gvcBypassPause;
                        }
                    } catch (e) {}
                }, 150);
            }
        };
        activeControllers.forEach(ctrl => {
            if (ctrl && ctrl !== playingCtrl && ctrl.video && ctrl.video !== vid && ctrl.video.isConnected && !ctrl.video.paused) {
                try {
                    ctrl._userRequestedPause = true;
                    bypassPause(ctrl.video);
                    ctrl.updateState();
                } catch (e) {}
            }
        });
        try {
            const allAudios = document.querySelectorAll ? document.querySelectorAll("audio") : [];
            for (const a of allAudios) {
                if (a && a.isConnected && !a.paused) {
                    bypassPause(a);
                }
            }
        } catch (e) {}
        if (currentConfig.focusModeScope === "allTabs") {
            try {
                if (isExtensionValid() && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        type: "pauseOtherTabsVideos"
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                }
            } catch (e) {}
        }
    }
    function showGlobalActionHUD(hudLabel, preferredCtrl = null) {
        const notifyCtrl = preferredCtrl || (typeof getActiveTargetController === "function" ? getActiveTargetController() : null) || activeHoveredCtrl || (activeControllers.size > 0 ? activeControllers.values().next().value : null);
        const inFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || typeof isAnyFullscreenActive === "function" && isAnyFullscreenActive());
        if (inFullscreen && notifyCtrl && typeof notifyCtrl.showHUD === "function") {
            notifyCtrl.showHUD(hudLabel, false, true);
        } else if (currentConfig.showHotkeyHUD !== false && document.body) {
            try {
                const themePreset = currentConfig.theme && currentConfig.theme !== "custom" && THEME_PRESETS[currentConfig.theme] ? THEME_PRESETS[currentConfig.theme] : null;
                const btnBg = themePreset ? themePreset.buttonBgColor : currentConfig.buttonBgColor || "#181926";
                const activeCol = themePreset ? themePreset.activeColor : currentConfig.activeColor || "#38bdf8";
                const buttonsCol = themePreset ? themePreset.buttonsColor : currentConfig.buttonsColor || "#e2e8f0";
                const scale = Math.max(.7, Math.min(1.6, parseFloat(currentConfig.overlaySize) || 1));
                const targetOpacity = currentConfig.opacity !== undefined ? Math.max(.25, Math.min(1, parseFloat(currentConfig.opacity))) : .92;
                const glowOn = currentConfig.glowEnabled !== false;
                let toast = document.getElementById("gvc-global-action-toast");
                if (!toast) {
                    toast = document.createElement("div");
                    toast.id = "gvc-global-action-toast";
                    toast.setAttribute("role", "status");
                    toast.setAttribute("aria-live", "polite");
                    toast.style.cssText = "position:fixed;top:24px;left:50%;transform-origin:top center;z-index:2147483647;padding:8px 16px;border-radius:10px;font:600 13px/1.3 system-ui,-apple-system,sans-serif;pointer-events:none;transition:opacity 0.2s ease;opacity:0;";
                    document.body.appendChild(toast);
                }
                toast.style.transform = `translateX(-50%) scale(${scale})`;
                toast.style.background = btnBg;
                toast.style.color = buttonsCol;
                toast.style.border = `1px solid color-mix(in srgb, ${activeCol} 55%, transparent)`;
                toast.style.boxShadow = glowOn ? `0 8px 24px rgba(0,0,0,0.45), 0 0 16px color-mix(in srgb, ${activeCol} 45%, transparent)` : "0 8px 24px rgba(0,0,0,0.45)";
                toast.style.textShadow = glowOn ? `0 0 8px color-mix(in srgb, ${activeCol} 40%, transparent)` : "none";
                toast.textContent = hudLabel;
                toast.style.opacity = String(targetOpacity);
                if (toast._gvcHideTimer) clearTimeout(toast._gvcHideTimer);
                if (toast._gvcRemoveTimer) clearTimeout(toast._gvcRemoveTimer);
                toast._gvcHideTimer = setTimeout(() => {
                    toast.style.opacity = "0";
                    toast._gvcRemoveTimer = setTimeout(() => {
                        try {
                            toast.remove();
                        } catch (_) {}
                    }, 220);
                }, 1300);
            } catch (_) {}
        }
    }
    function toggleSiteDeactivation(initiatingCtrl = null) {
        if (cleanupIfInvalidated()) return false;
        if (autoReactivateTimer) {
            clearTimeout(autoReactivateTimer);
            autoReactivateTimer = null;
            autoReactivateEndTime = 0;
        }
        const _proto = getEffectivePageLocation().protocol;
        if (_proto === "chrome-extension:" || _proto === "moz-extension:") {
            showGlobalActionHUD("Can't deactivate on Settings page", initiatingCtrl);
            return false;
        }
        if (isDomainExcluded()) return false;
        const nextPaused = !isGloballyPaused;
        const nowActive = !nextPaused;
        applyTabPauseState(nextPaused);
        syncTabPauseState(nextPaused);
        showGlobalActionHUD(nowActive ? "Extension Activated" : "Extension Deactivated", initiatingCtrl);
        return nowActive;
    }
    try {
        if (isExtensionValid()) {
            chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
                if (cleanupIfInvalidated()) return;
                if (!msg) return;
                if (msg.type === "muteAllVideosInFrame") {
                    const allowExcluded = currentConfig.muteAllIncludeExcluded !== undefined ? currentConfig.muteAllIncludeExcluded === true : currentConfig.globalActionsIncludeExcluded === true;
                    if (!isTabPaused && (!isDomainExcluded() || allowExcluded)) {
                        activeControllers.forEach(ctrl => {
                            if (ctrl && ctrl.video && ctrl.video.isConnected && !ctrl.video.muted) {
                                try {
                                    ctrl.video.muted = true;
                                    ctrl.updateState();
                                } catch (e) {}
                            }
                        });
                        try {
                            const allVids = findAllVideos(document);
                            for (const v of allVids) {
                                if (v && v.isConnected && !v.muted) {
                                    try {
                                        v.muted = true;
                                    } catch (e) {}
                                }
                            }
                            const allAudios = findAllAudios(document);
                            for (const a of allAudios) {
                                if (a && a.isConnected && !a.muted) {
                                    try {
                                        a.muted = true;
                                    } catch (e) {}
                                }
                            }
                            try {
                                window.dispatchEvent(new CustomEvent("__gvc_mute_all_audio__"));
                            } catch (e) {}
                        } catch (e) {}
                    }
                    if (typeof sendResponse === "function") sendResponse({
                        status: "ok"
                    });
                    return;
                } else if (msg.type === "pauseAllVideosInFrame") {
                    const allowExcluded = currentConfig.pauseAllIncludeExcluded !== undefined ? currentConfig.pauseAllIncludeExcluded === true : currentConfig.globalActionsIncludeExcluded === true;
                    if (!isTabPaused && (!isDomainExcluded() || allowExcluded)) {
                        const bypassAndPause = media => {
                            try {
                                if (media.dataset) media.dataset.gvcBypassPause = "1";
                                media.pause();
                            } catch (e) {} finally {
                                setTimeout(() => {
                                    try {
                                        if (media && media.dataset && media.dataset.gvcBypassPause) {
                                            delete media.dataset.gvcBypassPause;
                                        }
                                    } catch (e) {}
                                }, 150);
                            }
                        };
                        activeControllers.forEach(ctrl => {
                            if (ctrl && ctrl.video && ctrl.video.isConnected && !ctrl.video.paused) {
                                try {
                                    ctrl._userRequestedPause = true;
                                    bypassAndPause(ctrl.video);
                                    ctrl.updateState();
                                } catch (e) {}
                            }
                        });
                        try {
                            const allVids = findAllVideos(document);
                            for (const v of allVids) {
                                if (v && v.isConnected && !v.paused) {
                                    bypassAndPause(v);
                                }
                            }
                            if (currentConfig.pauseAllIncludeAudio === true) {
                                const allAudios = findAllAudios(document);
                                for (const a of allAudios) {
                                    if (a && a.isConnected && !a.paused) {
                                        bypassAndPause(a);
                                    }
                                }
                                try {
                                    window.dispatchEvent(new CustomEvent("__gvc_pause_all_audio__"));
                                } catch (e) {}
                            }
                        } catch (e) {}
                    }
                    if (typeof sendResponse === "function") sendResponse({
                        status: "ok"
                    });
                    return;
                } else if (msg.type === "queryVideoPresence") {
                    const count = isGloballyPaused || isDomainExcluded() ? 0 : activeControllers.size;
                    sendResponse({
                        hasVideo: count > 0,
                        videoCount: count
                    });
                    return true;
                } else if (msg.type === "supportModalState") {
                    setSupportActive(msg.open, msg.duration);
                    if (typeof sendResponse === "function") sendResponse({
                        status: "ok"
                    });
                    return;
                } else if (msg.type === "setDomainStatus") {
                    if (msg.sourceToken && frameSessionToken && msg.sourceToken === frameSessionToken) {
                        return;
                    }
                    if (autoReactivateTimer) {
                        clearTimeout(autoReactivateTimer);
                        autoReactivateTimer = null;
                        autoReactivateEndTime = 0;
                    }
                    if (reactivateKeyHoldState) {
                        if (reactivateKeyHoldState.timer) clearTimeout(reactivateKeyHoldState.timer);
                        if (reactivateKeyHoldState.hudTimer) clearTimeout(reactivateKeyHoldState.hudTimer);
                        reactivateKeyHoldState = null;
                    }
                    if (Array.isArray(msg.excludedDomains)) {
                        currentConfig.excludedDomains = msg.excludedDomains;
                    } else {
                        const candidates = getDomainCandidates();
                        const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
                        let list = Array.from(currentConfig.excludedDomains || []);
                        if (msg.enabled) {
                            list = list.filter(d => {
                                const norm = String(d).toLowerCase().replace(/^www\./, "");
                                return !candidateSet.has(norm) && !candidateSet.has(String(d).toLowerCase());
                            });
                        } else {
                            const isCurrentlyExcluded = list.some(d => {
                                const norm = String(d).toLowerCase().replace(/^www\./, "");
                                return candidateSet.has(norm) || candidateSet.has(String(d).toLowerCase());
                            });
                            if (!isCurrentlyExcluded && candidates[0]) {
                                list.push(candidates[0]);
                            }
                        }
                        currentConfig.excludedDomains = list;
                    }
                    if (msg.clearTabPause) {
                        isTabPaused = false;
                    }
                    const isExc = isDomainExcluded();
                    const shouldPause = isExc || isTabPaused;
                    if (!shouldPause) {
                        isGloballyPaused = false;
                        deactivatedWithoutReload = false;
                        scanVideos();
                        ensureYouTubeSpeedmasterSuppressStyle();
                    } else {
                        isGloballyPaused = true;
                        deactivatedWithoutReload = true;
                        if (activeHoveredCtrl) {
                            activeHoveredCtrl.setHovered(false);
                            activeHoveredCtrl = null;
                        }
                        releaseAllHoldStates();
                        restoreYouTubeSpeedmaster();
                    }
                    activeControllers.forEach(ctrl => ctrl.updateVisibility());
                    reportVideoPresence();
                    if (typeof syncWheelListener === "function") syncWheelListener();
                    syncBackgroundPlayState(currentConfig.backgroundPlay !== false);
                    const isAct = !isGloballyPaused && !isExc;
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            enabled: isAct,
                            isActive: isAct,
                            isTabPaused: isTabPaused,
                            isGloballyPaused: isGloballyPaused,
                            isExcluded: isExc,
                            videoCount: activeControllers.size,
                            needsReload: !isAct && deactivatedWithoutReload
                        });
                    }
                    return true;
                } else if (msg.type === "setTabPauseState") {
                    if (msg.sourceToken && msg.sourceToken === frameSessionToken) {
                        if (typeof sendResponse === "function") {
                            const isExc = isDomainExcluded();
                            const isAct = !isGloballyPaused && !isExc;
                            sendResponse({
                                enabled: isAct,
                                isActive: isAct,
                                isGloballyPaused: isGloballyPaused,
                                isExcluded: isExc,
                                videoCount: activeControllers.size,
                                needsReload: !isAct && deactivatedWithoutReload
                            });
                        }
                        return true;
                    }
                    if (autoReactivateTimer) {
                        clearTimeout(autoReactivateTimer);
                        autoReactivateTimer = null;
                        autoReactivateEndTime = 0;
                    }
                    applyTabPauseState(!!msg.paused);
                    const isExc = isDomainExcluded();
                    const isAct = !isGloballyPaused && !isExc;
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            enabled: isAct,
                            isActive: isAct,
                            isGloballyPaused: isGloballyPaused,
                            isExcluded: isExc,
                            videoCount: activeControllers.size,
                            needsReload: !isAct && deactivatedWithoutReload
                        });
                    }
                    return true;
                } else if (msg.type === "getDomainStatus") {
                    if (window !== window.top) return;
                    const hostname = window.location.hostname || (window.location.protocol === "file:" ? "local_file" : "");
                    let activeVol = 1;
                    let activeSpeed = 1;
                    if (activeControllers.size > 0) {
                        const firstCtrl = activeControllers.values().next().value;
                        if (firstCtrl) {
                            activeVol = firstCtrl.getEffectiveVolume();
                            if (firstCtrl.video && firstCtrl.video.playbackRate) {
                                activeSpeed = firstCtrl.video.playbackRate;
                            }
                        }
                    }
                    const isExcluded = isDomainExcluded();
                    const isDeactivated = isGloballyPaused || isExcluded;
                    sendResponse({
                        enabled: !isDeactivated,
                        isActive: !isDeactivated,
                        isTabPaused: isTabPaused,
                        isExcluded: isExcluded,
                        domain: hostname,
                        videoCount: activeControllers.size,
                        currentSpeed: activeSpeed,
                        currentVolume: activeVol,
                        isGloballyPaused: isGloballyPaused,
                        isGloballyHidden: isGloballyHidden,
                        siteSpeed: getDomainSpeed(),
                        siteVolume: getDomainVolume(),
                        needsReload: isDeactivated && deactivatedWithoutReload
                    });
                    return true;
                } else if (msg.type === "setSiteSpeed") {
                    const effHost = (getEffectivePageLocation().hostname || "").toLowerCase();
                    const hostname = effHost.replace(/^www\./, "");
                    if (!currentConfig.siteSpeeds) currentConfig.siteSpeeds = {};
                    if (msg.speed === null || msg.speed === undefined || msg.speed === "") {
                        delete currentConfig.siteSpeeds[hostname];
                        delete currentConfig.siteSpeeds["www." + hostname];
                        delete currentConfig.siteSpeeds[effHost];
                        const rootKey = getRootDomain(hostname);
                        if (rootKey) delete currentConfig.siteSpeeds[rootKey];
                        const rawDef = Number(currentConfig.defaultSpeed);
                        const defSpd = !isNaN(rawDef) && rawDef > 0 ? rawDef : 1;
                        setAllVideosSpeed(defSpd, false);
                    } else {
                        const rawVal = Number(msg.speed);
                        if (!isNaN(rawVal) && rawVal > 0) {
                            const val = Math.max(.05, Math.min(100, rawVal));
                            currentConfig.siteSpeeds[hostname] = val;
                            setAllVideosSpeed(val, false);
                        }
                    }
                    sendResponse({
                        status: "ok",
                        siteSpeed: getDomainSpeed()
                    });
                } else if (msg.type === "setSiteVolume") {
                    const effHost = (getEffectivePageLocation().hostname || "").toLowerCase();
                    const hostname = effHost.replace(/^www\./, "");
                    if (!currentConfig.siteVolumes) currentConfig.siteVolumes = {};
                    if (msg.volume === null || msg.volume === undefined) {
                        delete currentConfig.siteVolumes[hostname];
                        delete currentConfig.siteVolumes["www." + hostname];
                        delete currentConfig.siteVolumes[effHost];
                        const rootKey = getRootDomain(hostname);
                        if (rootKey) delete currentConfig.siteVolumes[rootKey];
                        const rawDef = Number(currentConfig.defaultVolume);
                        const defVol = !isNaN(rawDef) && rawDef >= 0 ? rawDef > 6 ? rawDef / 100 : rawDef : 1;
                        const targetVol = Math.max(0, Math.min(currentConfig.volumeBoostEnabled ? 6 : 1, defVol));
                        setAllVideosVolume(targetVol, false);
                    } else {
                        const maxVol = currentConfig.volumeBoostEnabled ? 6 : 1;
                        const val = Math.max(0, Math.min(maxVol, Number(msg.volume)));
                        currentConfig.siteVolumes[hostname] = val;
                        setAllVideosVolume(val, false);
                    }
                    sendResponse({
                        status: "ok",
                        siteVolume: getDomainVolume()
                    });
                }
                return true;
            });
        }
    } catch (e) {}
    function setAllVideosSpeed(speed, isManual = true) {
        const rawVal = Number(speed);
        const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
        const val = !isNaN(rawVal) && rawVal > 0 ? Math.max(.05, Math.min(maxSpd, Math.round(rawVal * 100) / 100)) : 1;
        activeControllers.forEach((ctrl, video) => {
            if (isManual) {
                ctrl._userConfiguredSpeed = val;
            }
            ctrl._isApplyingSpeed = true;
            try {
                const nativeSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate")?.set;
                if (nativeSetter) {
                    nativeSetter.call(video, val);
                } else {
                    video.playbackRate = val;
                }
            } catch (e) {
                try {
                    video.playbackRate = val;
                } catch (err) {}
            } finally {
                setTimeout(() => {
                    ctrl._isApplyingSpeed = false;
                }, 80);
            }
            ctrl.showHUD(formatSpeedHUD(val));
            ctrl.updateState();
        });
        dismissYouTubeSpeedmaster();
    }
    function setAllVideosVolume(volume, isManual = false) {
        const maxVol = currentConfig.volumeBoostEnabled ? 6 : 1;
        const val = Math.max(0, Math.min(maxVol, Number(volume)));
        activeControllers.forEach(ctrl => {
            ctrl._userExplicitlyAdjustedNativeVolume = false;
            ctrl.setEffectiveVolume(val, isManual);
        });
    }
    function isVideoInFullscreen(video, fsEl) {
        if (!video) return false;
        if (!fsEl) {
            fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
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
            try {
                const vRect = getUntransformedVideoRect(video);
                const winW = window.innerWidth;
                const winH = window.innerHeight;
                if (vRect && vRect.width >= winW * .45 && vRect.height >= winH * .45) {
                    return true;
                }
            } catch (e) {}
        }
        if (video.classList && video.classList.contains("gvc-page-fullscreen-video")) return true;
        const player = typeof video.closest === "function" ? video.closest('.html5-video-player, ytd-video-preview, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, [class*="player" i]') : null;
        if (player && player.classList && (player.classList.contains("ytp-fullscreen") || player.classList.contains("vjs-fullscreen") || player.classList.contains("jw-flag-fullscreen") || player.classList.contains("plyr--fullscreen-active") || player.classList.contains("is-fullscreen") || player.classList.contains("fullscreen"))) {
            return true;
        }
        if (typeof window !== "undefined" && window === window.top) {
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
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
                const isClipping = canClip && (ox !== "visible" && ox !== "" || oy !== "visible" && oy !== "" || style.contain === "paint" || style.contain === "strict");
                if (isClipping) {
                    const pRect = el.getBoundingClientRect();
                    if (pRect.width > 0 && pRect.height > 0) {
                        left = Math.max(left, pRect.left);
                        top = Math.max(top, pRect.top);
                        right = Math.min(right, pRect.right);
                        bottom = Math.min(bottom, pRect.bottom);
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
    const OMNI_CSS = `/* Universal Video Controller - Injected Shadow DOM Styles */\n\n:host {\n  all: initial !important;\n  position: absolute !important;\n  top: 0 !important;\n  left: 0 !important;\n  width: 0 !important;\n  height: 0 !important;\n  z-index: 2147483647 !important;\n  pointer-events: none !important;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;\n  font-size: 14px !important;\n  line-height: normal !important;\n  direction: ltr !important;\n  text-align: left !important;\n  letter-spacing: normal !important;\n  user-select: none !important;\n  -webkit-user-select: none !important;\n}\n\n* {\n  box-sizing: border-box;\n}\n\n.omni-container {\n  position: fixed !important;\n  cursor: default;\n  width: 32px;\n  height: 32px;\n  border-radius: 50%;\n  pointer-events: auto !important;\n  z-index: 2147483647 !important;\n  transition: opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.22s;\n  opacity: var(--omni-opacity, 0.90);\n  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.45));\n  visibility: visible;\n  transform: scale(var(--omni-scale, 1.0));\n  transform-origin: top left;\n}\n\n.omni-container::before {\n  display: none;\n  content: "";\n  position: absolute;\n  top: 0;\n  left: 0;\n  width: calc(36px / var(--omni-scale, 1.0));\n  height: calc(36px / var(--omni-scale, 1.0));\n  pointer-events: auto;\n  z-index: 0;\n}\n\n.omni-container.expanded {\n  width: calc(36px / var(--omni-scale, 1.0));\n  min-width: 36px;\n  height: auto;\n  border-radius: 0;\n}\n\n.omni-container.expanded::before {\n  display: block;\n}\n\n.omni-container.position-top-left {\n  transform-origin: top left;\n}\n\n.omni-container.position-top-right {\n  transform-origin: top right;\n}\n\n.omni-container.position-top-right::before {\n  left: auto;\n  right: 0;\n}\n\n.omni-container.hover-hidden {\n  opacity: 0 !important;\n  pointer-events: none !important;\n  visibility: hidden !important;\n  transform: scale(calc(var(--omni-scale, 1.0) * 0.85)) !important;\n}\n\n.omni-container.hidden {\n  opacity: 0 !important;\n  pointer-events: none !important;\n  visibility: hidden !important;\n  transform: scale(calc(var(--omni-scale, 1.0) * 0.85)) !important;\n}\n\n.omni-container.omni-cursor-hidden,\n.omni-container.omni-cursor-hidden *,\n.omni-controls-bar.omni-cursor-hidden,\n.omni-controls-bar.omni-cursor-hidden * {\n  cursor: none !important;\n}\n\n:host-context(html.omni-cursor-hidden) *,\n:host-context(body.omni-cursor-hidden) * {\n  cursor: none !important;\n}\n\n@keyframes omniPulse {\n  0% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 0 transparent; }\n  50% { box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55), 0 0 17px var(--omni-active-color, #38bdf8); }\n  100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 0 transparent; }\n}\n\n@keyframes omniPulseHover {\n  0% { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 0 transparent; }\n  50% { box-shadow: 0 6px 22px rgba(0, 0, 0, 0.62), 0 0 22px var(--omni-active-color, #38bdf8); }\n  100% { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 0 transparent; }\n}\n\n@keyframes omniPulseExpanded {\n  0% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 10px var(--omni-active-color, #38bdf8); }\n  50% { box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55), 0 0 17px var(--omni-active-color, #38bdf8); }\n  100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 10px var(--omni-active-color, #38bdf8); }\n}\n\n@keyframes omniPulseHoverExpanded {\n  0% { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 16px var(--omni-active-color, #38bdf8); }\n  50% { box-shadow: 0 6px 22px rgba(0, 0, 0, 0.62), 0 0 22px var(--omni-active-color, #38bdf8); }\n  100% { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 16px var(--omni-active-color, #38bdf8); }\n}\n\n@keyframes omniSubPulse {\n  0% { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 6px currentColor; }\n  50% { box-shadow: 0 3px 14px rgba(0, 0, 0, 0.6), 0 0 16px currentColor; }\n  100% { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 6px currentColor; }\n}\n\n@keyframes omniSubPulseHover {\n  0% { box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor; }\n  50% { box-shadow: 0 4px 16px rgba(0, 0, 0, 0.65), 0 0 18px currentColor; }\n  100% { box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor; }\n}\n\n/* Controller Button (32px circular icon) */\n.omni-minimized {\n  width: 32px;\n  height: 32px;\n  border-radius: 50%;\n  background: var(--omni-btn-bg, #181926);\n  border: 1.5px solid var(--omni-active-color, #38bdf8);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);\n  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.2s, box-shadow 0.2s;\n  overflow: hidden;\n  position: relative;\n  z-index: 5;\n  pointer-events: auto;\n  touch-action: none;\n  -webkit-user-drag: none;\n}\n\n.omni-minimized:hover {\n  transform: scale(1.18);\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6);\n  background: var(--omni-btn-hover-bg, #24273a);\n}\n\n.omni-minimized.omni-pulsing {\n  animation: omniPulse 1.2s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n.omni-minimized.omni-pulsing:hover {\n  animation: omniPulseHover 1.2s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n/* Controller button glows when controls are expanded */\n.omni-container.expanded .omni-minimized {\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 0 10px var(--omni-active-color, #38bdf8);\n}\n\n.omni-container.expanded .omni-minimized:hover {\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6), 0 0 16px var(--omni-active-color, #38bdf8);\n}\n\n.omni-container.expanded .omni-minimized.omni-pulsing {\n  animation: omniPulseExpanded 1.2s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n.omni-container.expanded .omni-minimized.omni-pulsing:hover {\n  animation: omniPulseHoverExpanded 1.2s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n/* Sub-controls pulsing when hovered or clicked */\n.omni-sub-btn.omni-pulsing {\n  animation: omniSubPulse 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n.omni-sub-btn.omni-pulsing:hover {\n  animation: omniSubPulseHover 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n.omni-minimized svg {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  translate: -50% -50%;\n  width: 16px;\n  height: 16px;\n  fill: var(--omni-active-color, #38bdf8);\n  display: block;\n  transform-origin: center;\n  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n\n.omni-minimized:hover svg {\n  transform: rotate(120deg);\n}\n\n/* Sub-controls column container */\n.omni-sub-controls {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  margin-top: 8px;\n  padding-bottom: 6px;\n  width: 32px;\n  opacity: 0;\n  visibility: hidden;\n  pointer-events: none;\n  transform-origin: top center;\n  transform: translateY(-20px) scale(0.75);\n  transition: opacity 0.20s cubic-bezier(0.4, 0, 1, 1), transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.22s;\n  position: relative;\n  z-index: 1;\n}\n\n.omni-sub-controls.visible {\n  opacity: 1;\n  visibility: visible;\n  pointer-events: auto;\n  transform-origin: top center;\n  transform: translateY(0) scale(1);\n  transition: opacity 0.24s cubic-bezier(0.16, 1, 0.3, 1), transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.24s;\n}\n\n.omni-container.position-top-right .omni-sub-controls {\n  align-items: center;\n}\n\n.omni-container.position-top-left .omni-sub-controls {\n  align-items: center;\n}\n\n@keyframes omniTriggerFlash {\n  0% { transform: scale(1); filter: brightness(1); }\n  50% { transform: scale(0.92); filter: brightness(1.5) drop-shadow(0 0 10px var(--omni-active-color, #38bdf8)); }\n  100% { transform: scale(1); filter: brightness(1); }\n}\n\n.omni-minimized.trigger-flash {\n  animation: omniTriggerFlash 0.28s ease-out;\n}\n\n/* Sub-control circular action buttons (~26px diameter) - Color 2: Controls Default */\n.omni-sub-btn {\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: var(--omni-btn-bg, #181926);\n  border: 1.5px solid var(--omni-controls-color, #38bdf8);\n  color: var(--omni-controls-color, #38bdf8);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  padding: 0;\n  outline: none;\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5), 0 0 6px color-mix(in srgb, var(--omni-controls-color, #38bdf8) 45%, transparent);\n  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;\n  flex-shrink: 0;\n  line-height: 1;\n  position: relative;\n  box-sizing: border-box;\n}\n\n@keyframes omniCtrlJiggle {\n  0%, 100% { transform: rotate(-4.5deg) translateY(0px); }\n  25% { transform: rotate(5deg) translateY(-0.6px); }\n  50% { transform: rotate(-5deg) translateY(0.5px); }\n  75% { transform: rotate(4.5deg) translateY(-0.4px); }\n}\n\n.omni-sub-controls.is-reordering .omni-sub-item:not(.is-dragging-ctrl) .omni-sub-btn {\n  animation: omniCtrlJiggle 0.26s ease-in-out infinite;\n}\n\n.omni-sub-controls.is-reordering .omni-sub-item:nth-child(even):not(.is-dragging-ctrl) .omni-sub-btn {\n  animation-delay: -0.13s;\n}\n\n.omni-sub-item.is-dragging-ctrl {\n  position: relative;\n  z-index: 25;\n  pointer-events: none;\n}\n\n.omni-sub-controls.is-reordering,\n.omni-container.dragging {\n  cursor: grabbing !important;\n}\n\n.omni-sub-item.is-dragging-ctrl .omni-sub-btn {\n  cursor: grabbing !important;\n  border-color: var(--omni-active-color, #38bdf8);\n  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55), 0 0 12px var(--omni-active-color, #38bdf8);\n}\n\n.omni-sub-btn svg {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  translate: -50% -50%;\n  width: 14px;\n  height: 14px;\n  fill: currentColor;\n  display: block;\n}\n\n.omni-sub-btn[data-control="loop"] svg {\n  fill: none;\n  stroke: currentColor;\n  stroke-width: 2.6;\n}\n\n.omni-sub-btn[data-control="brightness"] svg {\n  transform-origin: center;\n  transform: rotate(0deg);\n  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n\n.omni-sub-btn[data-control="brightness"]:hover svg {\n  transform: rotate(90deg);\n}\n\n/* Slick hover micro-animations */\n.omni-sub-btn:hover {\n  transform: scale(1.18) translateY(-1px);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n  background: var(--omni-btn-hover-bg, #24273a);\n}\n\n.omni-sub-btn[data-control="loop"]:hover {\n  transform: rotate(180deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="rotate"]:hover,\n.omni-sub-btn[data-control="contrast"]:hover {\n  transform: rotate(360deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="hueRotate"]:hover {\n  transform: rotate(120deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="grayscale"]:hover,\n.omni-sub-btn[data-control="blur"]:hover {\n  transform: rotate(90deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="settings"]:hover {\n  transform: rotate(60deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="speed"]:hover,\n.omni-sub-btn[data-control="volume"]:hover,\n.omni-sub-btn[data-control="pip"]:hover,\n.omni-sub-btn[data-control="progressBar"]:hover {\n  transform: scale(1.18) translateY(-1px);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n.omni-sub-btn[data-control="hide"]:hover {\n  transform: rotate(180deg) scale(1.15);\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6), 0 0 10px currentColor;\n}\n\n@keyframes omniBtnPopGlow {\n  0% { transform: scale(1); }\n  50% { transform: scale(1.22) translateY(-1px); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-active-color, #38bdf8); background: var(--omni-btn-hover-bg, #24273a); }\n  100% { transform: scale(1); }\n}\n\n@keyframes omniBtnSpinLoop {\n  0% { transform: scale(1) rotate(0deg); }\n  50% { transform: scale(1.24) rotate(180deg); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px currentColor; background: var(--omni-btn-hover-bg, #24273a); }\n  100% { transform: scale(1) rotate(360deg); }\n}\n\n@keyframes omniBtnSpin180 {\n  0% { transform: scale(1) rotate(0deg); }\n  50% { transform: scale(1.2) rotate(180deg); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-active-color, #38bdf8); background: var(--omni-btn-hover-bg, #24273a); }\n  100% { transform: scale(1) rotate(0deg); }\n}\n\n@keyframes omniBtnSpinSettings {\n  0% { transform: scale(1) rotate(0deg); }\n  50% { transform: scale(1.2) rotate(60deg); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-active-color, #38bdf8); background: var(--omni-btn-hover-bg, #24273a); }\n  100% { transform: scale(1) rotate(0deg); }\n}\n\n.omni-sub-btn.trigger-anim {\n  animation: omniBtnPopGlow 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) !important;\n}\n\n.omni-sub-btn[data-control="loop"].trigger-anim {\n  animation: omniBtnSpinLoop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) !important;\n}\n\n.omni-sub-btn[data-control="hide"].trigger-anim {\n  animation: omniBtnSpin180 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) !important;\n}\n\n.omni-sub-btn[data-control="settings"].trigger-anim {\n  animation: omniBtnSpinSettings 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) !important;\n}\n\n/* Active State: Color for Loop Active, Speed != 1x, Muted, PiP, and Progress Bar */\n.omni-sub-btn[data-control="loop"].is-looping,\n.omni-sub-btn[data-control="speed"].is-active,\n.omni-sub-btn[data-control="volume"].is-muted,\n.omni-sub-btn[data-control="pip"].is-active,\n.omni-sub-btn[data-control="progressBar"].is-active,\n.omni-sub-btn.is-looping,\n.omni-sub-btn.is-active,\n.omni-sub-btn.is-muted {\n  border-color: var(--omni-state-color, #a855f7) !important;\n  color: var(--omni-state-color, #a855f7) !important;\n  background: color-mix(in srgb, var(--omni-state-color, #a855f7) 22%, var(--omni-btn-bg, #181926)) !important;\n  box-shadow: 0 0 10px var(--omni-state-color, #a855f7);\n}\n\n.omni-sub-btn[data-control="loop"].is-looping:hover,\n.omni-sub-btn[data-control="speed"].is-active:hover,\n.omni-sub-btn[data-control="volume"].is-muted:hover,\n.omni-sub-btn[data-control="pip"].is-active:hover,\n.omni-sub-btn[data-control="progressBar"].is-active:hover,\n.omni-sub-btn.is-looping:hover,\n.omni-sub-btn.is-active:hover,\n.omni-sub-btn.is-muted:hover {\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-state-color, #a855f7);\n  border-color: var(--omni-state-color, #a855f7) !important;\n  color: var(--omni-state-color, #a855f7) !important;\n  background: color-mix(in srgb, var(--omni-state-color, #a855f7) 32%, var(--omni-btn-bg, #181926)) !important;\n}\n\n/* Active buttons pulse with their active state color */\n.omni-sub-btn.is-looping.omni-pulsing,\n.omni-sub-btn.is-active.omni-pulsing,\n.omni-sub-btn.is-muted.omni-pulsing {\n  animation: omniSubPulseActive 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n.omni-sub-btn.is-looping.omni-pulsing:hover,\n.omni-sub-btn.is-active.omni-pulsing:hover,\n.omni-sub-btn.is-muted.omni-pulsing:hover {\n  animation: omniSubPulseActiveHover 0.7s cubic-bezier(0.4, 0, 0.2, 1) forwards !important;\n}\n\n@keyframes omniSubPulseActive {\n  0% { box-shadow: 0 0 10px var(--omni-state-color, #a855f7); }\n  50% { box-shadow: 0 2px 14px rgba(0, 0, 0, 0.6), 0 0 18px var(--omni-state-color, #a855f7); }\n  100% { box-shadow: 0 0 10px var(--omni-state-color, #a855f7); }\n}\n\n@keyframes omniSubPulseActiveHover {\n  0% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-state-color, #a855f7); }\n  50% { box-shadow: 0 4px 18px rgba(0, 0, 0, 0.65), 0 0 22px var(--omni-state-color, #a855f7); }\n  100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6), 0 0 14px var(--omni-state-color, #a855f7); }\n}\n\n/* Expanded state for open sliders when not active */\n.omni-sub-btn.is-expanded:not(.is-looping):not(.is-active):not(.is-muted) {\n  border-color: var(--omni-controls-color, #38bdf8);\n  background: color-mix(in srgb, var(--omni-controls-color, #38bdf8) 20%, var(--omni-btn-bg, #181926));\n  box-shadow: 0 0 8px var(--omni-controls-color, #38bdf8);\n}\n\n/* ON-SCREEN DISPLAY (OSD / HUD TOAST) */\n.omni-hud {\n  position: fixed;\n  top: 24px;\n  left: 50%;\n  max-width: calc(100% - 24px);\n  box-sizing: border-box;\n  white-space: nowrap;\n  transform: translateX(-50%) translateY(-6px) scale(var(--omni-hud-scale, 1));\n  transform-origin: center top;\n  background: transparent;\n  border: none;\n  color: #ffffff;\n  padding: 0;\n  border-radius: 0;\n  font-size: 14px;\n  font-weight: 700;\n  letter-spacing: 0.3px;\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  box-shadow: none;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  pointer-events: none;\n  opacity: 0;\n  text-shadow: 0 0 8px color-mix(in srgb, var(--omni-active-color, #38bdf8) 45%, transparent),\n               0 1px 2px rgba(0, 0, 0, 0.9),\n               0 2px 5px rgba(0, 0, 0, 0.85);\n  transition: opacity 0.25s ease-out, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);\n  z-index: 2147483647 !important;\n}\n\n.omni-hud.active {\n  opacity: var(--omni-opacity, 0.95);\n  transform: translateX(-50%) translateY(0) scale(var(--omni-hud-scale, 1));\n}\n\n.omni-hud.is-center-icon {\n  gap: 0;\n  transform-origin: center center;\n  transform: translate(-50%, -50%) scale(var(--omni-hud-scale, 1));\n  transition: opacity 0.2s ease-out;\n}\n\n.omni-hud.is-center-icon.active {\n  transform: translate(-50%, -50%) scale(var(--omni-hud-scale, 1));\n}\n\n.omni-hud.is-center-icon .hud-text {\n  display: none;\n}\n\n.omni-hud.is-center-icon .hud-icon {\n  filter: drop-shadow(0 0 12px color-mix(in srgb, var(--omni-active-color, #38bdf8) 55%, transparent)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.85));\n}\n\n.omni-hud.is-center-icon .hud-icon svg {\n  width: 84px;\n  height: 84px;\n}\n\n.omni-hud .hud-icon-chevron {\n  display: none;\n}\n\n.omni-hud.is-skip-hud {\n  gap: 10px;\n  font-size: 30px;\n  font-weight: 700;\n  line-height: 1;\n  letter-spacing: 0.4px;\n  transform-origin: center center;\n  transform: translate(-50%, -50%) scale(var(--omni-hud-scale, 1));\n  transition: opacity 0.2s ease-out;\n}\n\n.omni-hud.is-skip-hud .hud-text {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  line-height: 1;\n}\n\n.omni-hud.is-skip-hud .hud-skip-sign {\n  display: inline-block;\n  line-height: 1;\n  transform: translateY(-0.07em);\n}\n\n.omni-hud.is-skip-hud .hud-skip-num {\n  display: inline-block;\n  line-height: 1;\n}\n\n.omni-hud.is-skip-hud.active {\n  transform: translate(-50%, -50%) scale(var(--omni-hud-scale, 1));\n}\n\n.omni-hud.is-skip-hud .hud-icon {\n  display: none;\n}\n\n.omni-hud.is-skip-hud .hud-icon-chevron {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--omni-active-color, #38bdf8);\n  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--omni-active-color, #38bdf8) 50%, transparent)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9));\n}\n\n.omni-hud.is-skip-hud .hud-icon-chevron svg {\n  width: 32px;\n  height: 32px;\n  fill: none;\n  stroke: currentColor;\n  transform: translateY(1px);\n}\n\n.omni-hud.is-skip-backward {\n  flex-direction: row-reverse;\n}\n\n.omni-hud.is-skip-backward .hud-icon-chevron svg {\n  transform: translateY(1px) rotate(180deg);\n}\n\n.omni-hud.is-skip-forward .hud-icon-chevron.is-drifting {\n  animation: omniHudChevronDriftRight 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards;\n}\n\n.omni-hud.is-skip-backward .hud-icon-chevron.is-drifting {\n  animation: omniHudChevronDriftLeft 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards;\n}\n\n@keyframes omniHudChevronDriftRight {\n  0% {\n    transform: translateX(-3px);\n  }\n  100% {\n    transform: translateX(7px);\n  }\n}\n\n@keyframes omniHudChevronDriftLeft {\n  0% {\n    transform: translateX(3px);\n  }\n  100% {\n    transform: translateX(-7px);\n  }\n}\n\n.omni-hud .hud-icon {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  filter: drop-shadow(0 0 5px color-mix(in srgb, var(--omni-active-color, #38bdf8) 45%, transparent)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9));\n}\n\n.omni-hud .hud-icon-omni,\n.omni-hud .hud-icon-pause,\n.omni-hud .hud-icon-muted,\n.omni-hud .hud-icon-unmuted {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n\n.omni-hud .hud-icon-pause,\n.omni-hud .hud-icon-muted,\n.omni-hud .hud-icon-unmuted {\n  position: absolute;\n  top: 0;\n  left: 0;\n  width: 100%;\n  height: 100%;\n  visibility: hidden;\n  opacity: 0;\n}\n\n.omni-hud.is-paused .hud-icon-omni,\n.omni-hud.is-muted .hud-icon-omni,\n.omni-hud.is-unmuted .hud-icon-omni {\n  visibility: hidden;\n  opacity: 0;\n}\n\n.omni-hud.is-paused .hud-icon-pause,\n.omni-hud.is-muted .hud-icon-muted,\n.omni-hud.is-unmuted .hud-icon-unmuted {\n  visibility: visible;\n  opacity: 1;\n}\n\n.omni-hud .hud-icon svg {\n  width: 17px;\n  height: 17px;\n  fill: var(--omni-active-color, #38bdf8);\n  transform-origin: center;\n  will-change: transform;\n}\n\n.omni-hud .hud-icon-omni svg {\n  transform: rotate(0deg);\n  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n\n.omni-hud .hud-icon-pause svg,\n.omni-hud .hud-icon-muted svg,\n.omni-hud .hud-icon-unmuted svg {\n  transform: none !important;\n  transition: none !important;\n}\n\n.omni-hud .hud-icon svg.is-spinning {\n  animation: omniHudTriangleSpin 0.48s linear infinite !important;\n  transition: none !important;\n}\n\n.omni-hud .hud-icon svg.is-spinning.reverse {\n  animation: omniHudTriangleSpinReverse 0.48s linear infinite !important;\n  transition: none !important;\n}\n\n@keyframes omniHudTriangleSpin {\n  0% {\n    transform: rotate(0deg);\n  }\n  100% {\n    transform: rotate(360deg);\n  }\n}\n\n@keyframes omniHudTriangleSpinReverse {\n  0% {\n    transform: rotate(0deg);\n  }\n  100% {\n    transform: rotate(-360deg);\n  }\n}\n\n/* TOP-RIGHT LOOP OVERLAY */\n/* Sub-controls item wrapper */\n.omni-sub-item {\n  position: relative;\n  width: 26px;\n  height: 26px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n\n/* Loop Timer Bar (anchored horizontally adjacent to loop button) */\n.omni-loop-bar,\n.omni-speed-bar,\n.omni-volume-bar {\n  position: absolute;\n  top: 50%;\n  transform: translateY(-50%);\n  display: flex;\n  align-items: center;\n  height: 28px;\n  box-sizing: border-box;\n  gap: 6px;\n  background: var(--omni-panel-bg, rgba(24, 25, 38, 0.95));\n  border: 1px solid var(--omni-panel-border, rgba(255, 255, 255, 0.18));\n  color: var(--omni-text-color, #ffffff);\n  border-radius: 6px;\n  padding: 3px 8px;\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  white-space: nowrap;\n  z-index: 2147483647 !important;\n  pointer-events: auto;\n  user-select: none;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;\n  transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);\n  max-width: calc(100vw - 48px);\n}\n\n.omni-container.position-top-left:not(.flyout-left) .omni-loop-bar,\n.omni-container.position-top-left:not(.flyout-left) .omni-speed-bar,\n.omni-container.position-top-left:not(.flyout-left) .omni-volume-bar,\n.omni-container:not(.position-top-right):not(.flyout-left) .omni-loop-bar,\n.omni-container:not(.position-top-right):not(.flyout-left) .omni-speed-bar,\n.omni-container:not(.position-top-right):not(.flyout-left) .omni-volume-bar,\n.omni-container.flyout-right .omni-loop-bar,\n.omni-container.flyout-right .omni-speed-bar,\n.omni-container.flyout-right .omni-volume-bar {\n  left: calc(100% + 10px);\n  right: auto;\n  transform-origin: left center;\n}\n\n.omni-container.position-top-right:not(.flyout-right) .omni-loop-bar,\n.omni-container.position-top-right:not(.flyout-right) .omni-speed-bar,\n.omni-container.position-top-right:not(.flyout-right) .omni-volume-bar,\n.omni-container.flyout-left .omni-loop-bar,\n.omni-container.flyout-left .omni-speed-bar,\n.omni-container.flyout-left .omni-volume-bar {\n  right: calc(100% + 10px);\n  left: auto;\n  transform-origin: right center;\n}\n\n.omni-loop-bar.collapsed,\n.omni-speed-bar.collapsed,\n.omni-volume-bar.collapsed {\n  display: none !important;\n}\n\n/* Speed Slider & Readout & Presets */\n.omni-speed-slider {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 105px;\n  height: 4px;\n  flex-shrink: 0;\n  background: rgba(255, 255, 255, 0.22);\n  border-radius: 2px;\n  outline: none;\n  margin: 0;\n  padding: 0;\n  cursor: pointer;\n}\n\n.omni-speed-slider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--omni-active-color, #38bdf8);\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n  cursor: pointer;\n  transition: transform 0.1s, box-shadow 0.1s;\n}\n\n.omni-speed-slider::-webkit-slider-thumb:hover {\n  transform: scale(1.2);\n  box-shadow: 0 0 8px var(--omni-active-color, #38bdf8);\n}\n\n.omni-speed-slider::-moz-range-thumb {\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--omni-active-color, #38bdf8);\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n  cursor: pointer;\n}\n\n.omni-speed-readout {\n  color: var(--omni-text-color, #ffffff);\n  font-size: 11px;\n  font-weight: 700;\n  min-width: 44px;\n  flex-shrink: 0;\n  text-align: center;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: -0.2px;\n}\n\n.omni-speed-presets {\n  display: flex;\n  align-items: center;\n  flex-shrink: 0;\n  gap: 3px;\n}\n\n.omni-preset-btn {\n  background: var(--omni-preset-bg, rgba(255, 255, 255, 0.1));\n  border: 1px solid var(--omni-preset-border, rgba(255, 255, 255, 0.2));\n  border-radius: 4px;\n  color: var(--omni-preset-color, #e4e4e7);\n  font-size: 10px;\n  font-weight: 600;\n  padding: 2px 5px;\n  height: 20px;\n  line-height: 14px;\n  box-sizing: border-box;\n  cursor: pointer;\n  transition: all 0.15s ease;\n  user-select: none;\n}\n\n.omni-preset-btn:hover {\n  background: color-mix(in srgb, var(--omni-active-color, #38bdf8) 25%, transparent);\n  border-color: var(--omni-active-color, #38bdf8);\n  color: #ffffff;\n  transform: translateY(-1px);\n}\n\n.omni-preset-fav:hover,\n.omni-preset-super:hover,\n.omni-preset-boost:hover {\n  background: color-mix(in srgb, var(--omni-state-color, #a855f7) 25%, transparent);\n  border-color: var(--omni-state-color, #a855f7);\n}\n\n.omni-preset-btn:active {\n  transform: translateY(0);\n}\n\n.omni-preset-btn.is-active {\n  background: var(--omni-active-color, #38bdf8);\n  border-color: #ffffff;\n  color: #0f111a;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n}\n\n.omni-speed-bar.is-active-state .omni-preset-btn.is-active {\n  background: var(--omni-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-state-color, #a855f7);\n}\n\n.omni-speed-bar.is-active-state .omni-speed-slider::-webkit-slider-thumb {\n  background: var(--omni-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-state-color, #a855f7);\n}\n\n.omni-speed-bar.is-active-state .omni-speed-slider::-webkit-slider-thumb:hover {\n  box-shadow: 0 0 8px var(--omni-state-color, #a855f7);\n}\n\n.omni-speed-bar.is-active-state .omni-speed-slider::-moz-range-thumb {\n  background: var(--omni-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-state-color, #a855f7);\n}\n\n/* Volume Slider & Readout */\n.omni-volume-slider {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 105px;\n  height: 4px;\n  flex-shrink: 0;\n  background: rgba(255, 255, 255, 0.22);\n  border-radius: 2px;\n  outline: none;\n  margin: 0;\n  padding: 0;\n  cursor: pointer;\n}\n\n.omni-volume-slider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--omni-active-color, #38bdf8);\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n  cursor: pointer;\n  transition: transform 0.1s, box-shadow 0.1s;\n}\n\n.omni-volume-slider::-webkit-slider-thumb:hover {\n  transform: scale(1.2);\n  box-shadow: 0 0 8px var(--omni-active-color, #38bdf8);\n}\n\n.omni-volume-slider::-moz-range-thumb {\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--omni-active-color, #38bdf8);\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n  cursor: pointer;\n}\n\n.omni-volume-slider.is-muted::-webkit-slider-thumb {\n  background: var(--omni-active-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-active-state-color, #a855f7);\n}\n\n.omni-volume-slider.is-muted::-webkit-slider-thumb:hover {\n  box-shadow: 0 0 8px var(--omni-active-state-color, #a855f7);\n}\n\n.omni-volume-slider.is-muted::-moz-range-thumb {\n  background: var(--omni-active-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-active-state-color, #a855f7);\n}\n\n.omni-contrast-bar.is-active-state .omni-contrast-slider::-webkit-slider-thumb,\n.omni-brightness-bar.is-active-state .omni-brightness-slider::-webkit-slider-thumb,\n.omni-cinema-bar.is-active-state .omni-cinema-slider::-webkit-slider-thumb,\n.omni-filter-bar.is-active-state .omni-filter-slider::-webkit-slider-thumb {\n  background: var(--omni-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-state-color, #a855f7);\n}\n\n.omni-contrast-bar.is-active-state .omni-contrast-slider::-webkit-slider-thumb:hover,\n.omni-brightness-bar.is-active-state .omni-brightness-slider::-webkit-slider-thumb:hover,\n.omni-cinema-bar.is-active-state .omni-cinema-slider::-webkit-slider-thumb:hover,\n.omni-filter-bar.is-active-state .omni-filter-slider::-webkit-slider-thumb:hover {\n  box-shadow: 0 0 8px var(--omni-state-color, #a855f7);\n}\n\n.omni-contrast-bar.is-active-state .omni-contrast-slider::-moz-range-thumb,\n.omni-brightness-bar.is-active-state .omni-brightness-slider::-moz-range-thumb,\n.omni-cinema-bar.is-active-state .omni-cinema-slider::-moz-range-thumb,\n.omni-filter-bar.is-active-state .omni-filter-slider::-moz-range-thumb {\n  background: var(--omni-state-color, #a855f7);\n  box-shadow: 0 0 6px var(--omni-state-color, #a855f7);\n}\n\n.omni-volume-readout {\n  color: var(--omni-text-color, #ffffff);\n  font-size: 11px;\n  font-weight: 700;\n  min-width: 44px;\n  flex-shrink: 0;\n  text-align: center;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: -0.2px;\n}\n\n.omni-loop-label {\n  color: var(--omni-text-color, #ffffff);\n  font-size: 12px;\n  font-weight: 700;\n  letter-spacing: -0.2px;\n}\n\n.omni-loop-colon {\n  color: var(--omni-text-color, #ffffff);\n  font-size: 13px;\n  font-weight: 700;\n  line-height: 1;\n}\n\n.omni-loop-input {\n  width: 26px;\n  height: 20px;\n  background: #ffffff;\n  color: #000000;\n  border: 1px solid #d1d5db;\n  border-radius: 2px;\n  font-size: 12px;\n  font-weight: 700;\n  text-align: center;\n  padding: 0;\n  outline: none;\n  font-family: inherit;\n  -moz-appearance: textfield;\n  appearance: textfield;\n}\n\n.omni-loop-input::-webkit-outer-spin-button,\n.omni-loop-input::-webkit-inner-spin-button {\n  -webkit-appearance: none;\n  appearance: none;\n  margin: 0;\n}\n\n.omni-loop-input:focus {\n  border-color: #3b82f6;\n  box-shadow: 0 0 0 1px #3b82f6;\n}\n\n/* Toggle Switch */\n.omni-loop-switch,\n.omni-volume-switch {\n  position: relative;\n  display: inline-block;\n  width: 30px;\n  height: 17px;\n  margin-right: 2px;\n  cursor: pointer;\n  flex-shrink: 0;\n}\n\n.omni-loop-switch input,\n.omni-volume-switch input {\n  opacity: 0;\n  width: 0;\n  height: 0;\n}\n\n.omni-loop-slider,\n.omni-volume-slider-knob {\n  position: absolute;\n  cursor: pointer;\n  top: 0;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  background-color: #4b5563;\n  transition: 0.22s ease;\n  border-radius: 17px;\n}\n\n.omni-loop-slider:before,\n.omni-volume-slider-knob:before {\n  position: absolute;\n  content: "";\n  height: 13px;\n  width: 13px;\n  left: 2px;\n  bottom: 2px;\n  background-color: white;\n  transition: 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);\n  border-radius: 50%;\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);\n}\n\n.omni-loop-switch input:checked + .omni-loop-slider {\n  background-color: var(--omni-state-color, #f43f5e);\n  box-shadow: 0 0 6px var(--omni-state-color, #f43f5e);\n}\n\n.omni-volume-switch input:checked + .omni-volume-slider-knob {\n  background-color: var(--omni-state-color, #f43f5e);\n  box-shadow: 0 0 6px var(--omni-state-color, #f43f5e);\n}\n\n.omni-loop-switch input:checked + .omni-loop-slider:before,\n.omni-volume-switch input:checked + .omni-volume-slider-knob:before {\n  transform: translateX(13px);\n}\n\n/* Modern Floating Video Controls Bar (Theme-Reactive, Instagram/Reels Style) */\n.omni-controls-bar {\n  position: fixed !important;\n  height: 30px;\n  background: var(--omni-btn-bg, rgba(18, 20, 32, 0.90));\n  opacity: var(--omni-opacity, 0.90);\n  transform: scale(var(--omni-scale, 1.0));\n  transform-origin: bottom left;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  border: 1px solid rgba(255, 255, 255, 0.16);\n  border-radius: 9px;\n  display: flex;\n  align-items: center;\n  padding: 0 8px;\n  gap: 6px;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65), 0 0 14px rgba(0, 0, 0, 0.4);\n  z-index: 2147483647 !important;\n  pointer-events: auto;\n  user-select: none;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n  transition: opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), left 0.18s ease, width 0.18s ease;\n  box-sizing: border-box;\n  min-width: min-content;\n}\n\n.omni-controls-bar.hover-hidden {\n  opacity: 0 !important;\n  pointer-events: none !important;\n  visibility: hidden !important;\n  transform: translateY(6px) scale(calc(var(--omni-scale, 1.0) * 0.96)) !important;\n}\n\n.omni-controls-bar.hidden {\n  display: none !important;\n}\n\n.omni-cbar-btn {\n  background: transparent;\n  border: none;\n  padding: 0;\n  width: 24px;\n  height: 24px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  border-radius: 5px;\n  cursor: pointer;\n  color: #e2e8f0;\n  transition: background 0.15s, color 0.15s, transform 0.1s;\n  flex-shrink: 0;\n  position: relative;\n}\n\n.omni-cbar-btn::before {\n  content: "";\n  position: absolute;\n  top: -4px;\n  bottom: -4px;\n  left: -4px;\n  right: -4px;\n  pointer-events: auto;\n}\n\n.omni-cbar-btn svg,\n.omni-cbar-btn svg * {\n  width: 14px;\n  height: 14px;\n  fill: currentColor;\n  transition: fill 0.15s ease;\n  pointer-events: none !important;\n}\n\n.omni-cbar-btn:hover {\n  background: rgba(255, 255, 255, 0.14);\n  color: var(--omni-active-color, #38bdf8);\n  transform: scale(1.08);\n}\n\n.omni-cbar-btn:active {\n  transform: scale(0.96);\n}\n\n.omni-cbar-btn.omni-cbar-hide-btn svg {\n  transition: fill 0.15s ease, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n\n.omni-cbar-btn.omni-cbar-hide-btn:hover svg {\n  transform: rotate(180deg);\n}\n\n.omni-cbar-btn.omni-cbar-play-btn svg {\n  transform-origin: center;\n  transition: fill 0.15s ease, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n\n.omni-cbar-btn.omni-cbar-play-btn.is-paused:hover svg {\n  transform: rotate(120deg);\n}\n\n.omni-cbar-btn.omni-cbar-cc-btn {\n  opacity: 0.60;\n  transition: opacity 0.15s, background 0.15s, color 0.15s, transform 0.1s;\n}\n\n.omni-cbar-btn.omni-cbar-cc-btn.is-active {\n  opacity: 1;\n  color: var(--omni-active-color, #38bdf8);\n}\n\n.omni-cbar-btn.omni-cbar-cc-btn:hover {\n  opacity: 1;\n  background: rgba(255, 255, 255, 0.14);\n  color: var(--omni-active-color, #38bdf8);\n  transform: scale(1.08);\n}\n\n.omni-controls-bar:not(.no-glow) .omni-cbar-cc-btn.is-active {\n  filter: drop-shadow(0 0 5px var(--omni-active-color, #38bdf8));\n}\n\n.omni-cbar-btn.omni-cbar-cc-settings-btn {\n  opacity: 0.60;\n  transition: opacity 0.15s, background 0.15s, color 0.15s, transform 0.1s;\n}\n\n.omni-cbar-btn.omni-cbar-cc-settings-btn:hover,\n.omni-cbar-btn.omni-cbar-cc-settings-btn.is-open {\n  opacity: 1;\n  background: rgba(255, 255, 255, 0.14);\n  color: var(--omni-active-color, #38bdf8);\n  transform: scale(1.08);\n}\n\n.omni-controls-bar:not(.no-glow) .omni-cbar-cc-settings-btn.is-open {\n  filter: drop-shadow(0 0 5px var(--omni-active-color, #38bdf8));\n}\n\n.omni-cbar-btn.omni-cbar-lock-btn {\n  opacity: 0.65;\n  transition: opacity 0.15s, background 0.15s, color 0.15s, transform 0.1s;\n}\n\n.omni-cbar-btn.omni-cbar-lock-btn.is-active {\n  opacity: 1;\n  color: var(--omni-active-color, #38bdf8);\n}\n\n.omni-cbar-btn.omni-cbar-lock-btn:hover {\n  opacity: 1;\n  background: rgba(255, 255, 255, 0.14);\n  color: var(--omni-active-color, #38bdf8);\n  transform: scale(1.08);\n}\n\n.omni-controls-bar:not(.no-glow) .omni-cbar-lock-btn.is-active {\n  filter: drop-shadow(0 0 5px var(--omni-active-color, #38bdf8));\n}\n\n.omni-cbar-time {\n  font-size: 10.5px;\n  font-weight: 700;\n  color: var(--omni-text-color, #f1f5f9);\n  letter-spacing: -0.2px;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n  user-select: none;\n  flex-shrink: 0;\n}\n\n.omni-cbar-timeline-wrap {\n  flex: 1;\n  min-width: 60px;\n  height: 18px;\n  display: flex;\n  align-items: center;\n  position: relative;\n  cursor: pointer;\n  touch-action: none;\n}\n\n.omni-cbar-timeline-track {\n  width: 100%;\n  height: 3px;\n  background: rgba(255, 255, 255, 0.22);\n  border-radius: 2px;\n  position: relative;\n  transition: height 0.15s ease;\n}\n\n.omni-cbar-timeline-wrap:hover .omni-cbar-timeline-track,\n.omni-cbar-timeline-wrap.scrubbing .omni-cbar-timeline-track {\n  height: 4.5px;\n}\n\n.omni-cbar-buffered {\n  position: absolute;\n  top: 0;\n  left: 0;\n  height: 100%;\n  background: rgba(255, 255, 255, 0.35);\n  border-radius: 2px;\n  width: 0%;\n  pointer-events: none;\n}\n\n.omni-cbar-progress {\n  position: absolute;\n  top: 0;\n  left: 0;\n  height: 100%;\n  background: var(--omni-active-color, #38bdf8);\n  border-radius: 2px;\n  width: 0%;\n  pointer-events: none;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n}\n\n.omni-cbar-thumb {\n  position: absolute;\n  top: 50%;\n  left: 0%;\n  transform: translate(-50%, -50%) scale(0);\n  width: 9px;\n  height: 9px;\n  border-radius: 50%;\n  background: #ffffff;\n  border: 1.5px solid var(--omni-active-color, #38bdf8);\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n  pointer-events: none;\n  transition: transform 0.15s ease;\n}\n\n.omni-cbar-timeline-wrap:hover .omni-cbar-thumb,\n.omni-cbar-timeline-wrap.scrubbing .omni-cbar-thumb {\n  transform: translate(-50%, -50%) scale(1);\n}\n\n.omni-cbar-time-tooltip {\n  position: absolute;\n  bottom: calc(100% + 5px);\n  left: 0;\n  transform: translateX(-50%);\n  background: var(--omni-tooltip-bg, rgba(15, 17, 26, 0.95));\n  border: 1px solid var(--omni-tooltip-border, rgba(255, 255, 255, 0.2));\n  color: var(--omni-tooltip-color, #ffffff);\n  font-size: 10px;\n  font-weight: 700;\n  padding: 2px 6px;\n  border-radius: 4px;\n  pointer-events: none;\n  opacity: 0;\n  transition: opacity 0.1s ease;\n  white-space: nowrap;\n}\n\n.omni-cbar-timeline-wrap:hover .omni-cbar-time-tooltip {\n  opacity: 1;\n}\n\n.omni-cbar-vol-slider-wrap {\n  width: 0px;\n  overflow: hidden;\n  transition: width 0.2s ease, margin 0.2s ease;\n  display: flex;\n  align-items: center;\n}\n\n.omni-cbar-vol-wrap:hover .omni-cbar-vol-slider-wrap,\n.omni-cbar-vol-wrap.active .omni-cbar-vol-slider-wrap {\n  width: 55px;\n  margin-left: 4px;\n  margin-right: 2px;\n}\n\n.omni-cbar-vol-slider {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 55px;\n  height: 4px;\n  background: rgba(255, 255, 255, 0.25);\n  border-radius: 2px;\n  outline: none;\n  cursor: pointer;\n  margin: 0;\n  padding: 0;\n}\n\n.omni-cbar-vol-slider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 10px;\n  height: 10px;\n  border-radius: 50%;\n  background: var(--omni-active-color, #38bdf8);\n  border: 1.5px solid #ffffff;\n  cursor: pointer;\n  box-shadow: 0 0 6px var(--omni-active-color, #38bdf8);\n}\n\n/* Responsive Compact Modes for Constrained / Narrow Video Players */\n.omni-controls-bar.is-compact {\n  padding: 0 6px !important;\n  gap: 4px !important;\n}\n\n.omni-controls-bar.is-compact .omni-cbar-lock-btn,\n.omni-controls-bar.is-compact .omni-cbar-fs-btn,\n.omni-controls-bar.is-compact .omni-cbar-cc-settings-btn {\n  display: none !important;\n}\n\n.omni-controls-bar.is-compact .omni-cbar-btn {\n  width: 22px !important;\n  height: 22px !important;\n  border-radius: 4px !important;\n}\n\n.omni-controls-bar.is-compact .omni-cbar-btn svg,\n.omni-controls-bar.is-compact .omni-cbar-btn svg * {\n  width: 12px !important;\n  height: 12px !important;\n}\n\n.omni-controls-bar.is-compact .omni-cbar-timeline-wrap {\n  min-width: 36px !important;\n}\n\n.omni-controls-bar.is-compact .omni-cbar-time {\n  font-size: 10px !important;\n}\n\n/* Ultra-Compact Layout (< 210px) */\n.omni-controls-bar.is-ultra-compact {\n  padding: 0 4px !important;\n  gap: 3px !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-btn::before {\n  left: -1px !important;\n  right: -1px !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-dur-time,\n.omni-controls-bar.is-ultra-compact .omni-cbar-cc-btn {\n  display: none !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-btn {\n  width: 20px !important;\n  height: 20px !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-btn svg,\n.omni-controls-bar.is-ultra-compact .omni-cbar-btn svg * {\n  width: 11px !important;\n  height: 11px !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-timeline-wrap {\n  min-width: 26px !important;\n}\n\n.omni-controls-bar.is-ultra-compact .omni-cbar-time {\n  font-size: 9.5px !important;\n}\n\n/* Micro Layout (< 160px) */\n.omni-controls-bar.is-micro .omni-cbar-hide-btn {\n  display: none !important;\n}\n\n/* Fullscreen Controls Bar Styles (Full-width, Thicker Scrubber, Larger Buttons) */\n.omni-controls-bar.is-fullscreen {\n  height: 48px !important;\n  border-radius: 12px !important;\n  padding: 0 16px !important;\n  gap: 12px !important;\n  transform: none !important;\n  backdrop-filter: none !important;\n  -webkit-backdrop-filter: none !important;\n  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.75), 0 0 16px rgba(0, 0, 0, 0.45) !important;\n}\n\n.omni-controls-bar.is-fullscreen.hover-hidden {\n  opacity: 0 !important;\n  pointer-events: none !important;\n  visibility: hidden !important;\n  transform: translateY(10px) !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-btn {\n  width: 34px !important;\n  height: 34px !important;\n  border-radius: 7px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-btn svg,\n.omni-controls-bar.is-fullscreen .omni-cbar-btn svg * {\n  width: 18px !important;\n  height: 18px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-time {\n  font-size: 13.5px !important;\n  font-weight: 700 !important;\n  letter-spacing: 0px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-timeline-wrap {\n  height: 28px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-timeline-track {\n  height: 6px !important;\n  border-radius: 3px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-timeline-wrap:hover .omni-cbar-timeline-track,\n.omni-controls-bar.is-fullscreen .omni-cbar-timeline-wrap.scrubbing .omni-cbar-timeline-track {\n  height: 9px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-buffered,\n.omni-controls-bar.is-fullscreen .omni-cbar-progress {\n  border-radius: 3px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-progress {\n  box-shadow: 0 0 8px var(--omni-active-color, #38bdf8) !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-thumb {\n  width: 14px !important;\n  height: 14px !important;\n  border-width: 2px !important;\n  box-shadow: 0 0 8px var(--omni-active-color, #38bdf8) !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-time-tooltip {\n  font-size: 12px !important;\n  padding: 3px 8px !important;\n  bottom: calc(100% + 8px) !important;\n  border-radius: 5px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-vol-wrap:hover .omni-cbar-vol-slider-wrap,\n.omni-controls-bar.is-fullscreen .omni-cbar-vol-wrap.active .omni-cbar-vol-slider-wrap {\n  width: 75px !important;\n  margin-left: 6px !important;\n  margin-right: 4px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-vol-slider {\n  width: 75px !important;\n  height: 6px !important;\n  border-radius: 3px !important;\n}\n\n.omni-controls-bar.is-fullscreen .omni-cbar-vol-slider::-webkit-slider-thumb {\n  width: 13px !important;\n  height: 13px !important;\n}\n\n\n/* No-Glow Mode */\n.omni-container.no-glow .omni-minimized,\n.omni-container.no-glow.expanded .omni-minimized {\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5) !important;\n}\n\n.omni-container.no-glow .omni-minimized:hover,\n.omni-container.no-glow.expanded .omni-minimized:hover {\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6) !important;\n}\n\n.omni-container.no-glow .omni-minimized.omni-pulsing,\n.omni-container.no-glow.expanded .omni-minimized.omni-pulsing {\n  animation: none !important;\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5) !important;\n}\n\n.omni-container.no-glow .omni-minimized.omni-pulsing:hover,\n.omni-container.no-glow.expanded .omni-minimized.omni-pulsing:hover {\n  animation: none !important;\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6) !important;\n}\n\n.omni-container.no-glow .omni-minimized.trigger-flash {\n  animation: none !important;\n}\n\n.omni-container.no-glow .omni-sub-btn,\n.omni-container.no-glow .omni-sub-btn.is-expanded,\n.omni-container.no-glow .omni-sub-btn[data-control="loop"].is-looping,\n.omni-container.no-glow .omni-sub-btn[data-control="speed"].is-active,\n.omni-container.no-glow .omni-sub-btn[data-control="volume"].is-muted,\n.omni-container.no-glow .omni-sub-btn[data-control="pip"].is-active,\n.omni-container.no-glow .omni-sub-btn[data-control="progressBar"].is-active,\n.omni-container.no-glow .omni-sub-btn.is-looping,\n.omni-container.no-glow .omni-sub-btn.is-active,\n.omni-container.no-glow .omni-sub-btn.is-muted {\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5) !important;\n}\n\n.omni-container.no-glow .omni-sub-btn:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="loop"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="speed"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="volume"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="pip"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="progressBar"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="hide"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="settings"]:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="speed"].is-active:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="volume"].is-muted:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="pip"].is-active:hover,\n.omni-container.no-glow .omni-sub-btn[data-control="progressBar"].is-active:hover,\n.omni-container.no-glow .omni-sub-btn.is-looping:hover,\n.omni-container.no-glow .omni-sub-btn.is-active:hover,\n.omni-container.no-glow .omni-sub-btn.is-muted:hover {\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6) !important;\n}\n\n.omni-container.no-glow .omni-sub-btn.omni-pulsing,\n.omni-container.no-glow .omni-sub-btn.omni-pulsing:hover,\n.omni-container.no-glow .omni-sub-btn.trigger-anim,\n.omni-container.no-glow .omni-sub-btn[data-control="loop"].trigger-anim,\n.omni-container.no-glow .omni-sub-btn[data-control="hide"].trigger-anim,\n.omni-container.no-glow .omni-sub-btn[data-control="settings"].trigger-anim {\n  animation: none !important;\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5) !important;\n}\n\n.omni-container.no-glow .omni-speed-slider::-webkit-slider-thumb,\n.omni-container.no-glow .omni-speed-slider::-webkit-slider-thumb:hover,\n.omni-container.no-glow .omni-speed-slider::-moz-range-thumb,\n.omni-container.no-glow .omni-volume-slider::-webkit-slider-thumb,\n.omni-container.no-glow .omni-volume-slider::-webkit-slider-thumb:hover,\n.omni-container.no-glow .omni-volume-slider::-moz-range-thumb,\n.omni-container.no-glow .omni-loop-switch input:checked + .omni-loop-slider,\n.omni-container.no-glow .omni-volume-switch input:checked + .omni-volume-slider-knob,\n.omni-container.no-glow .omni-preset-btn.is-active,\n.omni-controls-bar.no-glow .omni-cbar-progress,\n.omni-controls-bar.no-glow .omni-cbar-thumb,\n.omni-controls-bar.no-glow .omni-cbar-vol-slider::-webkit-slider-thumb {\n  box-shadow: none !important;\n}\n\n.omni-hud.no-glow {\n  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9), 0 2px 5px rgba(0, 0, 0, 0.85) !important;\n}\n\n.omni-hud.no-glow .hud-icon {\n  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.9)) !important;\n}\n\n`;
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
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
    const EXTRA_FILTER_SPECS = [ {
        id: "saturate",
        label: "Saturation",
        cssFn: "saturate",
        min: 0,
        max: 300,
        step: 5,
        defaultVal: 130,
        resetVal: 100,
        offVal: 100,
        unit: "%",
        isNeutral: v => v === 100,
        toFilter: v => `saturate(${(v / 100).toFixed(2)})`
    }, {
        id: "sepia",
        label: "Sepia",
        cssFn: "sepia",
        min: 0,
        max: 100,
        step: 5,
        defaultVal: 50,
        resetVal: 50,
        offVal: 0,
        unit: "%",
        isNeutral: v => v === 0,
        toFilter: v => `sepia(${(v / 100).toFixed(2)})`
    }, {
        id: "grayscale",
        label: "Grayscale",
        cssFn: "grayscale",
        min: 0,
        max: 100,
        step: 5,
        defaultVal: 100,
        resetVal: 100,
        offVal: 0,
        unit: "%",
        isNeutral: v => v === 0,
        toFilter: v => `grayscale(${(v / 100).toFixed(2)})`
    }, {
        id: "blur",
        label: "Blur",
        cssFn: "blur",
        min: 0,
        max: 20,
        step: 1,
        defaultVal: 6,
        resetVal: 6,
        offVal: 0,
        unit: "px",
        isNeutral: v => v === 0,
        toFilter: v => `blur(${v}px)`
    }, {
        id: "hueRotate",
        label: "Hue Rotate",
        cssFn: "hue-rotate",
        min: 0,
        max: 360,
        step: 5,
        defaultVal: 90,
        resetVal: 0,
        offVal: 0,
        unit: "°",
        isNeutral: v => v === 0 || v === 360,
        toFilter: v => `hue-rotate(${v}deg)`
    } ];
    const EXTRA_FILTER_MAP = Object.fromEntries(EXTRA_FILTER_SPECS.map(s => [ s.id, s ]));
    class VideoController {
        constructor(video) {
            this.video = video;
            this.isDragging = false;
            this.isHovered = false;
            this.isHovering = false;
            this.isMinimized = currentConfig.autoMinimize;
            this.autoMinimizeTimer = null;
            this.hudTimer = null;
            this.customPosition = null;
            this.isLoopBarOpen = false;
            this.isLooping = false;
            this.isLoopHovering = false;
            this.isSpeedBarOpen = false;
            this.isSpeedHovering = false;
            this.isVolumeBarOpen = false;
            this.isVolumeHovering = false;
            this.isContrastBarOpen = false;
            this.isContrastHovering = false;
            this.contrastEnabled = false;
            this.contrastValue = 1.25;
            this.isBrightnessBarOpen = false;
            this.isBrightnessHovering = false;
            this.brightnessEnabled = false;
            this.brightnessValue = 1.25;
            this.isCinemaBarOpen = false;
            this.isCinemaHovering = false;
            this.cinemaEnabled = false;
            this.cinemaOpacity = .85;
            this.isRotateBarOpen = false;
            this.isRotateHovering = false;
            this.rotateEnabled = false;
            this._rotateDeg = 0;
            this.isZoomBarOpen = false;
            this.isZoomHovering = false;
            this._zoomLevel = 1;
            this._lastZoomLevel = 1.5;
            this._panX = 0;
            this._panY = 0;
            this._isPanning = false;
            this._panDidDrag = false;
            this._panListenersAttached = false;
            this.extraFilters = {};
            EXTRA_FILTER_SPECS.forEach(spec => {
                this.extraFilters[spec.id] = {
                    spec: spec,
                    enabled: false,
                    value: spec.defaultVal,
                    isOpen: false,
                    isHovering: false,
                    bar: null,
                    slider: null,
                    readout: null,
                    toggle: null,
                    btn: null
                };
            });
            this.isRepeatBtnHovered = false;
            this.isMinBubbleHovered = false;
            this.isSubControlsHovered = false;
            this.isSubControlsVisible = false;
            this._hoverDismissed = false;
            this.controlsBar = null;
            this.isControlsForced = isControlsForcedGlobal !== null ? isControlsForcedGlobal : isDomainControlsForced();
            this.isControlsBarPinned = isControlsBarPinnedGlobal;
            this.cbarLockBtn = null;
            this._wasControlsForcedBeforeFs = null;
            this._wasGlobalForcedBeforeFs = null;
            this._isScrubbing = false;
            this.controlsBarAutoHideTimer = null;
            this.isControlsBarHovered = false;
            this.didDrag = false;
            this.subControlsFadeInTimer = null;
            this.subControlsFadeOutTimer = null;
            this.isBridgeHovered = false;
            this.fadeHoverLeaveTimer = null;
            this.overlaysAutoMinimizeTimer = null;
            this.loopAutoMinimizeTimer = null;
            this.isSliderDragging = false;
            this.autoHideButtonsTimer = null;
            this.userExplicitlyToggledLoop = false;
            this._userToggledMuteOnThisVideo = false;
            this._userExplicitlyAdjustedNativeVolume = false;
            this._shouldStayUnmuted = false;
            this._wasAudibleBeforePause = false;
            this._lastAudibleVolume = this.video.volume > 0 ? this.video.volume : lastAudibleVolume || 1;
            this._lastPauseTime = 0;
            this._muteOverrideAttempts = 0;
            this._lastMuteOverrideReset = Date.now();
            this._userExplicitlyToggledPlay = false;
            this._hasAppliedInitialPlayState = false;
            this._lastVideoSrc = this.video.currentSrc || this.video.src || "";
            this.loopEnabled = false;
            this.init();
        }
        init() {
            ensureGlobalOmniHostStyle();
            this.host = document.createElement("div");
            this.host.className = "omni-shadow-host";
            this.applyHostStyles();
            this.shadow = this.host.attachShadow({
                mode: "open"
            });
            this.loadCSS();
            this.buildDOM();
            this.attachHost();
            this.bindEvents();
            this.initLoopObserver();
            this.updateState();
            this.updateThemeAndConfig();
            this.updatePosition();
            this.applyAutoScrollLoopPolicy();
            this.container.classList.add("hover-hidden");
            if (currentConfig.defaultHidden || isGloballyHidden || isSupportActive) {
                this.container.classList.add("hidden");
            }
            this.applyEffectiveSpeed(true);
            setTimeout(() => {
                if (this.video && this.video.isConnected) {
                    this.applyEffectiveSpeed();
                }
            }, 100);
            setTimeout(() => {
                if (this.video && this.video.isConnected) {
                    this.applyEffectiveSpeed();
                }
            }, 350);
            this.applyEffectiveVolume(true);
            setTimeout(() => {
                if (this.video && this.video.isConnected) {
                    this.applyEffectiveVolume();
                }
            }, 100);
            setTimeout(() => {
                if (this.video && this.video.isConnected) {
                    this.applyEffectiveVolume();
                }
            }, 350);
            this.applyInitialVideoState();
            setTimeout(() => {
                if (!this._userExplicitlyToggledPlay && this.video && this.video.isConnected) {
                    this.applyInitialVideoState();
                }
            }, 120);
            setTimeout(() => {
                if (!this._userExplicitlyToggledPlay && this.video && this.video.isConnected) {
                    this.applyInitialVideoState();
                }
            }, 350);
            this.applySiteMutePreference();
            setTimeout(() => {
                if (!this._userToggledMuteOnThisVideo && this.video && this.video.isConnected) {
                    this.applySiteMutePreference();
                }
            }, 100);
            setTimeout(() => {
                if (!this._userToggledMuteOnThisVideo && this.video && this.video.isConnected) {
                    this.applySiteMutePreference();
                }
            }, 350);
            setTimeout(() => {
                if (!this.userExplicitlyToggledLoop && this.video && this.video.isConnected) {
                    this.applyAutoScrollLoopPolicy();
                }
            }, 150);
        }
        loadCSS() {
            try {
                const style = document.createElement("style");
                style.textContent = OMNI_CSS;
                this.shadow.appendChild(style);
            } catch (e) {}
        }
        buildDOM() {
            this.container = document.createElement("div");
            this.container.className = "omni-container" + (currentConfig.glowEnabled === false ? " no-glow" : "");
            this.minBubble = document.createElement("div");
            this.minBubble.className = "omni-minimized";
            setSvgIcon(this.minBubble, ICONS.omni);
            this.minBubble.title = "Universal Video Controller";
            this.loopBar = document.createElement("div");
            this.loopBar.className = "omni-loop-bar collapsed";
            this.loopBar.innerHTML = `\n        <label class="omni-loop-switch" title="Toggle Loop">\n          <input type="checkbox" class="omni-loop-toggle" />\n          <span class="omni-loop-slider"></span>\n        </label>\n        <span class="omni-loop-label">Start:</span>\n        <input type="number" class="omni-loop-input omni-loop-start-m" min="0" max="999" value="0" />\n        <span class="omni-loop-colon">:</span>\n        <input type="number" class="omni-loop-input omni-loop-start-s" min="0" max="59" value="0" />\n        <span class="omni-loop-label" style="margin-left: 4px;">End:</span>\n        <input type="number" class="omni-loop-input omni-loop-end-m" min="0" max="999" value="0" />\n        <span class="omni-loop-colon">:</span>\n        <input type="number" class="omni-loop-input omni-loop-end-s" min="0" max="59" value="0" />\n      `;
            this.startMInput = this.loopBar.querySelector(".omni-loop-start-m");
            this.startSInput = this.loopBar.querySelector(".omni-loop-start-s");
            this.endMInput = this.loopBar.querySelector(".omni-loop-end-m");
            this.endSInput = this.loopBar.querySelector(".omni-loop-end-s");
            this.loopToggle = this.loopBar.querySelector(".omni-loop-toggle");
            if (this.loopToggle) {
                this.loopToggle.checked = this.isLoopActive();
            }
            this.resetLoopInputs();
            this.speedBar = document.createElement("div");
            this.speedBar.className = "omni-speed-bar collapsed";
            this.speedBar.innerHTML = `\n        <div class="omni-speed-presets">\n          <button type="button" class="omni-preset-btn omni-preset-normal" title="Normal Speed (1.0x)">1.0x</button>\n          <button type="button" class="omni-preset-btn omni-preset-fav" title="Favorite Speed">Fav</button>\n          <button type="button" class="omni-preset-btn omni-preset-super" title="Super Speed">Super</button>\n          <button type="button" class="omni-preset-btn omni-preset-boost" title="Speed Boost">Boost</button>\n        </div>\n        <input type="range" class="omni-speed-slider" min="0.1" max="16.0" step="0.05" value="1.0" title="Playback Speed" />\n        <span class="omni-speed-readout">1.00x</span>\n      `;
            this.speedSlider = this.speedBar.querySelector(".omni-speed-slider");
            if (this.speedSlider) {
                const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
                this.speedSlider.max = String(Math.min(4, maxSpd));
                if (this.video && !isGloballyPaused && !isDomainExcluded() && this.video.playbackRate > maxSpd + .01) {
                    this.setSpeed(maxSpd, false, false, false);
                }
            }
            this.speedReadout = this.speedBar.querySelector(".omni-speed-readout");
            this.presetNormalBtn = this.speedBar.querySelector(".omni-preset-normal");
            this.presetFavBtn = this.speedBar.querySelector(".omni-preset-fav");
            this.presetSuperBtn = this.speedBar.querySelector(".omni-preset-super");
            this.presetBoostBtn = this.speedBar.querySelector(".omni-preset-boost");
            if (this.presetBoostBtn) {
                this.presetBoostBtn.style.display = currentConfig.holdSpaceSpeedEnabled !== false ? "" : "none";
            }
            this.volumeBar = document.createElement("div");
            this.volumeBar.className = "omni-volume-bar collapsed";
            const maxVolPct = currentConfig.volumeBoostEnabled ? 600 : 100;
            this.volumeBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Mute (M)">\n          <input type="checkbox" class="omni-volume-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider" min="0" max="100" step="1" value="100" title="Volume" />\n        <span class="omni-volume-readout">100%</span>\n      `;
            this.volumeSlider = this.volumeBar.querySelector(".omni-volume-slider");
            if (this.volumeSlider) this.volumeSlider.max = String(maxVolPct);
            this.volumeReadout = this.volumeBar.querySelector(".omni-volume-readout");
            this.volumeToggle = this.volumeBar.querySelector(".omni-volume-toggle");
            this.contrastBar = document.createElement("div");
            this.contrastBar.className = "omni-volume-bar omni-contrast-bar collapsed";
            this.contrastBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Contrast">\n          <input type="checkbox" class="omni-contrast-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-contrast-slider" min="50" max="200" step="5" value="125" title="Contrast" />\n        <span class="omni-volume-readout omni-contrast-readout" style="cursor:pointer" title="Click to reset to 100%">125%</span>\n      `;
            this.contrastSlider = this.contrastBar.querySelector(".omni-contrast-slider");
            this.contrastReadout = this.contrastBar.querySelector(".omni-contrast-readout");
            this.contrastToggle = this.contrastBar.querySelector(".omni-contrast-toggle");
            this.brightnessBar = document.createElement("div");
            this.brightnessBar.className = "omni-volume-bar omni-brightness-bar collapsed";
            this.brightnessBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Brightness">\n          <input type="checkbox" class="omni-brightness-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-brightness-slider" min="50" max="200" step="5" value="125" title="Brightness" />\n        <span class="omni-volume-readout omni-brightness-readout" style="cursor:pointer" title="Click to reset to 100%">125%</span>\n      `;
            this.brightnessSlider = this.brightnessBar.querySelector(".omni-brightness-slider");
            this.brightnessReadout = this.brightnessBar.querySelector(".omni-brightness-readout");
            this.brightnessToggle = this.brightnessBar.querySelector(".omni-brightness-toggle");
            this.cinemaBar = document.createElement("div");
            this.cinemaBar.className = "omni-volume-bar omni-cinema-bar collapsed";
            this.cinemaBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Cinema Mode">\n          <input type="checkbox" class="omni-cinema-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-cinema-slider" min="20" max="95" step="5" value="85" title="Backdrop Dimming" />\n        <span class="omni-volume-readout omni-cinema-readout" style="cursor:pointer" title="Click to reset to 85%">85%</span>\n      `;
            this.cinemaSlider = this.cinemaBar.querySelector(".omni-cinema-slider");
            this.cinemaReadout = this.cinemaBar.querySelector(".omni-cinema-readout");
            this.cinemaToggle = this.cinemaBar.querySelector(".omni-cinema-toggle");
            this.rotateBar = document.createElement("div");
            this.rotateBar.className = "omni-volume-bar omni-rotate-bar collapsed";
            this.rotateBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Rotate">\n          <input type="checkbox" class="omni-rotate-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <div class="omni-speed-presets">\n          <button type="button" class="omni-preset-btn omni-rotate-90" title="Rotate +90°">90°</button>\n          <button type="button" class="omni-preset-btn omni-rotate-180" title="Rotate +180°">180°</button>\n        </div>\n        <input type="range" class="omni-volume-slider omni-rotate-slider" min="0" max="360" step="1" value="0" title="Rotation Angle (0°–360°)" />\n        <span class="omni-volume-readout omni-rotate-readout" role="button" tabindex="0" style="cursor:pointer" title="Click to reset to 0°">0°</span>\n      `;
            this.rotateToggle = this.rotateBar.querySelector(".omni-rotate-toggle");
            this.rotate90Btn = this.rotateBar.querySelector(".omni-rotate-90");
            this.rotate180Btn = this.rotateBar.querySelector(".omni-rotate-180");
            this.rotateSlider = this.rotateBar.querySelector(".omni-rotate-slider");
            this.rotateReadout = this.rotateBar.querySelector(".omni-rotate-readout");
            this.zoomBar = document.createElement("div");
            this.zoomBar.className = "omni-volume-bar omni-zoom-bar collapsed";
            this.zoomBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Zoom">\n          <input type="checkbox" class="omni-zoom-toggle" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-zoom-slider" min="100" max="400" step="10" value="100" title="Zoom (drag video to pan)" />\n        <span class="omni-volume-readout omni-zoom-readout" role="button" tabindex="0" style="cursor:pointer" title="Click to reset zoom & pan">1.0×</span>\n      `;
            this.zoomSlider = this.zoomBar.querySelector(".omni-zoom-slider");
            this.zoomReadout = this.zoomBar.querySelector(".omni-zoom-readout");
            this.zoomToggle = this.zoomBar.querySelector(".omni-zoom-toggle");
            EXTRA_FILTER_SPECS.forEach(spec => {
                const st = this.extraFilters[spec.id];
                const bar = document.createElement("div");
                bar.className = `omni-volume-bar omni-filter-bar omni-${spec.id}-bar collapsed`;
                const fLabel = document.createElement("label");
                fLabel.className = "omni-volume-switch";
                fLabel.title = `Toggle ${spec.label}`;
                const fToggle = document.createElement("input");
                fToggle.type = "checkbox";
                fToggle.className = "omni-filter-toggle";
                const fKnob = document.createElement("span");
                fKnob.className = "omni-volume-slider-knob";
                fLabel.appendChild(fToggle);
                fLabel.appendChild(fKnob);
                const fSlider = document.createElement("input");
                fSlider.type = "range";
                fSlider.className = "omni-volume-slider omni-filter-slider";
                fSlider.min = String(spec.min);
                fSlider.max = String(spec.max);
                fSlider.step = String(spec.step);
                fSlider.value = String(spec.defaultVal);
                fSlider.title = spec.label;
                const fReadout = document.createElement("span");
                fReadout.className = "omni-volume-readout omni-filter-readout";
                fReadout.style.cursor = "pointer";
                fReadout.title = `Click to reset to ${spec.resetVal}${spec.unit}`;
                fReadout.textContent = `${spec.defaultVal}${spec.unit}`;
                bar.appendChild(fLabel);
                bar.appendChild(fSlider);
                bar.appendChild(fReadout);
                st.bar = bar;
                st.slider = fSlider;
                st.readout = fReadout;
                st.toggle = fToggle;
            });
            this.subControlsContainer = document.createElement("div");
            this.subControlsContainer.className = "omni-sub-controls";
            this.buildSubControls();
            this.hud = document.createElement("div");
            this.hud.className = "omni-hud" + (currentConfig.glowEnabled === false ? " no-glow" : "");
            buildHudContents(this.hud);
            this.auxHud = document.createElement("div");
            this.auxHud.className = "omni-hud" + (currentConfig.glowEnabled === false ? " no-glow" : "");
            buildHudContents(this.auxHud);
            this.container.appendChild(this.minBubble);
            this.container.appendChild(this.subControlsContainer);
            this.shadow.appendChild(this.container);
            this.shadow.appendChild(this.hud);
            this.shadow.appendChild(this.auxHud);
            this.buildControlsBar();
        }
        formatVideoTime(seconds) {
            if (!seconds || isNaN(seconds) || seconds < 0) return "0:00";
            const totalSecs = Math.floor(seconds);
            const hrs = Math.floor(totalSecs / 3600);
            const mins = Math.floor(totalSecs % 3600 / 60);
            const secs = totalSecs % 60;
            const padSecs = String(secs).padStart(2, "0");
            if (hrs > 0) {
                return `${hrs}:${String(mins).padStart(2, "0")}:${padSecs}`;
            }
            return `${mins}:${padSecs}`;
        }
        buildControlsBar() {
            const shouldForce = isControlsForcedGlobal !== null ? isControlsForcedGlobal : isDomainControlsForced();
            this.isControlsForced = shouldForce;
            this.controlsBar = document.createElement("div");
            this.controlsBar.className = "omni-controls-bar" + (shouldForce ? "" : " hidden hover-hidden") + (currentConfig.glowEnabled === false ? " no-glow" : "");
            this.cbarPlayBtn = document.createElement("button");
            this.cbarPlayBtn.type = "button";
            this.cbarPlayBtn.className = "omni-cbar-btn omni-cbar-play-btn";
            this.cbarPlayBtn.title = "Play / Pause (Space)";
            setSvgIcon(this.cbarPlayBtn, ICONS.play);
            this.cbarTime = document.createElement("span");
            this.cbarTime.className = "omni-cbar-time";
            this.cbarCurTime = document.createElement("span");
            this.cbarCurTime.className = "omni-cbar-cur-time";
            this.cbarCurTime.textContent = "0:00";
            this.cbarDurTime = document.createElement("span");
            this.cbarDurTime.className = "omni-cbar-dur-time";
            this.cbarDurTime.textContent = " / 0:00";
            this.cbarTime.appendChild(this.cbarCurTime);
            this.cbarTime.appendChild(this.cbarDurTime);
            this.cbarTimelineWrap = document.createElement("div");
            this.cbarTimelineWrap.className = "omni-cbar-timeline-wrap";
            this.cbarTimelineTrack = document.createElement("div");
            this.cbarTimelineTrack.className = "omni-cbar-timeline-track";
            this.cbarBuffered = document.createElement("div");
            this.cbarBuffered.className = "omni-cbar-buffered";
            this.cbarProgress = document.createElement("div");
            this.cbarProgress.className = "omni-cbar-progress";
            this.cbarThumb = document.createElement("div");
            this.cbarThumb.className = "omni-cbar-thumb";
            this.cbarTooltip = document.createElement("div");
            this.cbarTooltip.className = "omni-cbar-time-tooltip";
            this.cbarTooltip.textContent = "0:00";
            this.cbarTimelineTrack.appendChild(this.cbarBuffered);
            this.cbarTimelineTrack.appendChild(this.cbarProgress);
            this.cbarTimelineTrack.appendChild(this.cbarThumb);
            this.cbarTimelineWrap.appendChild(this.cbarTimelineTrack);
            this.cbarTimelineWrap.appendChild(this.cbarTooltip);
            this.cbarHideBtn = document.createElement("button");
            this.cbarHideBtn.type = "button";
            this.cbarHideBtn.className = "omni-cbar-btn omni-cbar-hide-btn";
            this.cbarHideBtn.title = "Hide Progress Bar";
            setSvgIcon(this.cbarHideBtn, ICONS.hide);
            this.cbarLockBtn = document.createElement("button");
            this.cbarLockBtn.type = "button";
            this.cbarLockBtn.className = "omni-cbar-btn omni-cbar-lock-btn" + (this.isControlsBarPinned ? " is-active" : "");
            this.cbarLockBtn.title = this.isControlsBarPinned ? "Unlock Progress Bar (Auto-Hide)" : "Lock Progress Bar (Keep Visible)";
            setSvgIcon(this.cbarLockBtn, this.isControlsBarPinned ? ICONS.lock : ICONS.unlock);
            this.cbarFsBtn = document.createElement("button");
            this.cbarFsBtn.type = "button";
            this.cbarFsBtn.className = "omni-cbar-btn omni-cbar-fs-btn";
            this.cbarFsBtn.title = "Fullscreen";
            setSvgIcon(this.cbarFsBtn, ICONS.fullscreen);
            this.controlsBar.appendChild(this.cbarPlayBtn);
            this.controlsBar.appendChild(this.cbarTime);
            this.controlsBar.appendChild(this.cbarTimelineWrap);
            this.controlsBar.appendChild(this.cbarHideBtn);
            this.controlsBar.appendChild(this.cbarLockBtn);
            this.controlsBar.appendChild(this.cbarFsBtn);
            this.shadow.appendChild(this.controlsBar);
            this.bindControlsBarEvents();
            this.updateControlsBarState();
            this.updateProgressBarButtonState();
            if (shouldForce) {
                this.controlsBar.classList.remove("hidden");
                this.controlsBar.classList.remove("hover-hidden");
                this.updatePosition();
                if (this.isControlsBarPinned) {
                    this.clearControlsBarAutoHide();
                } else if (currentConfig.autoHideButtons !== false) {
                    this.scheduleControlsBarAutoHide();
                }
            }
        }
        updateProgressBarButtonState() {
            const isShown = !!(this.isControlsForced && this.controlsBar && !this.controlsBar.classList.contains("hidden"));
            if (this.progressBarBtn) {
                this.progressBarBtn.classList.toggle("is-active", isShown);
            }
            if (this.subButtons && this.subButtons["progressBar"]) {
                const wasActive = this.subButtons["progressBar"].classList.contains("is-active");
                this.subButtons["progressBar"].classList.toggle("is-active", isShown);
                if (wasActive !== isShown) {
                    this.triggerSubBtnPulse(this.subButtons["progressBar"]);
                }
            }
        }
        updateControlsBarResponsive(width) {
            if (!this.controlsBar) return;
            const w = Number(width) || 0;
            this.controlsBar.classList.toggle("is-compact", w < 285);
            this.controlsBar.classList.toggle("is-ultra-compact", w < 210);
            this.controlsBar.classList.toggle("is-micro", w < 160);
        }
        updateControlsBarProgress() {
            if (!this.controlsBar || !this.video) return;
            const cur = this.video.currentTime || 0;
            const dur = this.video.duration;
            const hasDur = dur && isFinite(dur) && dur > 0;
            if (this.cbarTime) {
                const curFormatted = this.formatVideoTime(cur);
                if (this._lastRenderedCurTime !== curFormatted || this._lastRenderedDur !== dur) {
                    this._lastRenderedCurTime = curFormatted;
                    this._lastRenderedDur = dur;
                    if (!this.cbarCurTime || !this.cbarDurTime) {
                        this.cbarCurTime = this.cbarTime.querySelector(".omni-cbar-cur-time");
                        this.cbarDurTime = this.cbarTime.querySelector(".omni-cbar-dur-time");
                    }
                    if (this.cbarCurTime) {
                        this.cbarCurTime.textContent = curFormatted;
                    }
                    if (this.cbarDurTime) {
                        this.cbarDurTime.textContent = hasDur ? ` / ${this.formatVideoTime(dur)}` : "";
                    }
                }
            }
            if (!this._isScrubbing && hasDur) {
                const pct = Math.max(0, Math.min(100, cur / dur * 100));
                if (this.cbarProgress) this.cbarProgress.style.width = `${pct}%`;
                if (this.cbarThumb) this.cbarThumb.style.left = `${pct}%`;
            }
            if (hasDur && this.video.buffered && this.video.buffered.length > 0 && this.cbarBuffered) {
                try {
                    const bufEnd = this.video.buffered.end(this.video.buffered.length - 1);
                    const bufPct = Math.max(0, Math.min(100, bufEnd / dur * 100));
                    this.cbarBuffered.style.width = `${bufPct}%`;
                } catch (e) {}
            }
        }
        getIsFullscreen(force = false) {
            const now = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
            if (!force && this._cachedIsFs !== undefined && now - (this._cachedIsFsTime || 0) < 1500) {
                return this._cachedIsFs;
            }
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            const isFs = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
            this._cachedIsFs = isFs;
            this._cachedIsFsTime = now;
            return isFs;
        }
        invalidateFullscreenCache() {
            this._cachedIsFs = undefined;
            this._cachedIsFsTime = 0;
        }
        updateControlsBarState(forceFullscreen = false) {
            if (!this.controlsBar || !this.video) return;
            if (this.cbarPlayBtn) {
                setSvgIcon(this.cbarPlayBtn, this.video.paused ? ICONS.play : ICONS.pause);
                this.cbarPlayBtn.title = this.video.paused ? "Play (Space)" : "Pause (Space)";
                this.cbarPlayBtn.classList.toggle("is-paused", !!this.video.paused);
            }
            this.updateControlsBarProgress();
            const isFs = this.getIsFullscreen(forceFullscreen);
            if (this.cbarFsBtn) {
                setSvgIcon(this.cbarFsBtn, isFs ? ICONS.fullscreenExit : ICONS.fullscreen);
                this.cbarFsBtn.title = isFs ? "Exit Fullscreen" : "Fullscreen";
            }
            if (this.controlsBar) {
                this.controlsBar.classList.toggle("is-fullscreen", isFs);
            }
            this.updateProgressBarButtonState();
            if (this.cbarLockBtn) {
                setSvgIcon(this.cbarLockBtn, this.isControlsBarPinned ? ICONS.lock : ICONS.unlock);
                this.cbarLockBtn.title = this.isControlsBarPinned ? "Unlock Progress Bar (Auto-Hide)" : "Lock Progress Bar (Keep Visible)";
                this.cbarLockBtn.classList.toggle("is-active", !!this.isControlsBarPinned);
            }
        }
        bindControlsBarEvents() {
            if (!this.controlsBar) return;
            this.controlsBar.addEventListener("click", e => e.stopPropagation());
            this.controlsBar.addEventListener("mousedown", e => e.stopPropagation());
            this.controlsBar.addEventListener("pointerdown", e => e.stopPropagation());
            this.cbarPlayBtn.addEventListener("click", e => {
                e.stopPropagation();
                this.togglePlayPause();
            });
            this.cbarHideBtn.addEventListener("click", e => {
                e.stopPropagation();
                toggleGlobalControlsBar(this);
            });
            if (this.cbarLockBtn) {
                this.cbarLockBtn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.toggleControlsBarLock();
                });
            }
            this.cbarFsBtn.addEventListener("click", e => {
                e.stopPropagation();
                this.toggleFullscreen();
            });
            const seekToEvent = e => {
                const dur = this.video.duration;
                if (!dur || !isFinite(dur) || dur <= 0) return;
                const rect = this.cbarTimelineTrack.getBoundingClientRect();
                if (!rect.width) return;
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const targetTime = ratio * dur;
                try {
                    this.video.currentTime = targetTime;
                } catch (err) {}
                if (this._isScrubbing && !this.video.paused) {
                    try {
                        this.video.pause();
                    } catch (err) {}
                }
                if (this.cbarProgress) this.cbarProgress.style.width = `${ratio * 100}%`;
                if (this.cbarThumb) this.cbarThumb.style.left = `${ratio * 100}%`;
                if (this.cbarTime) {
                    if (!this.cbarCurTime || !this.cbarDurTime) {
                        this.cbarCurTime = this.cbarTime.querySelector(".omni-cbar-cur-time");
                        this.cbarDurTime = this.cbarTime.querySelector(".omni-cbar-dur-time");
                    }
                    if (this.cbarCurTime) {
                        this.cbarCurTime.textContent = this.formatVideoTime(targetTime);
                    }
                    if (this.cbarDurTime) {
                        this.cbarDurTime.textContent = dur && isFinite(dur) && dur > 0 ? ` / ${this.formatVideoTime(dur)}` : "";
                    }
                }
                if (this.cbarTooltip) {
                    this.cbarTooltip.textContent = this.formatVideoTime(targetTime);
                    this.cbarTooltip.style.left = `${ratio * 100}%`;
                }
            };
            const onScrubPointerMove = e => {
                if (!this._isScrubbing) return;
                if (e.cancelable) e.preventDefault();
                e.stopPropagation();
                if (!this.video.paused) {
                    try {
                        this.video.pause();
                    } catch (err) {}
                }
                seekToEvent(e);
            };
            const onScrubPointerUp = e => {
                if (!this._isScrubbing) return;
                if (e && e.type !== "blur") {
                    e.stopPropagation();
                    if (e.cancelable) e.preventDefault();
                }
                this._isScrubbing = false;
                this.cbarTimelineWrap.classList.remove("scrubbing");
                if (this._cleanupScrubEvents) {
                    this._cleanupScrubEvents();
                }
                const wasPlaying = !!this._wasPlayingBeforeScrub;
                this._wasPlayingBeforeScrub = false;
                if (wasPlaying) {
                    this._userExplicitlyToggledPlay = true;
                    this._hasAppliedInitialPlayState = true;
                    this._userRequestedPause = false;
                    if (this.video) {
                        try {
                            const playPromise = this.video.play();
                            if (playPromise && typeof playPromise.catch === "function") {
                                playPromise.catch(() => {});
                            }
                        } catch (err) {}
                    }
                } else {
                    this._userRequestedPause = true;
                    if (this.video) {
                        try {
                            this.video.pause();
                        } catch (err) {}
                    }
                }
                this.updateControlsBarState();
                if (this.isControlsBarPinned) {
                    this.clearControlsBarAutoHide();
                } else if (this.isHovered && currentConfig.autoHideButtons !== false) {
                    this.scheduleControlsBarAutoHide();
                } else if (!this.isHovered && !this.isControlsBarHovered) {
                    this.controlsBar.classList.add("hover-hidden");
                }
            };
            this._cleanupScrubEvents = () => {
                window.removeEventListener("pointermove", onScrubPointerMove, {
                    capture: true,
                    passive: false
                });
                window.removeEventListener("pointerup", onScrubPointerUp, {
                    capture: true
                });
                window.removeEventListener("pointercancel", onScrubPointerUp, {
                    capture: true
                });
                window.removeEventListener("blur", onScrubPointerUp);
            };
            const onScrubStart = e => {
                if (e.button !== undefined && e.button !== 0) return;
                if (this._isScrubbing) return;
                e.stopPropagation();
                if (e.cancelable) e.preventDefault();
                this._isScrubbing = true;
                this._wasPlayingBeforeScrub = !this.video.paused;
                try {
                    this.video.pause();
                } catch (err) {}
                this.cbarTimelineWrap.classList.add("scrubbing");
                this.clearControlsBarAutoHide();
                seekToEvent(e);
                if (this._cleanupScrubEvents) {
                    this._cleanupScrubEvents();
                }
                window.addEventListener("pointermove", onScrubPointerMove, {
                    capture: true,
                    passive: false
                });
                window.addEventListener("pointerup", onScrubPointerUp, {
                    capture: true
                });
                window.addEventListener("pointercancel", onScrubPointerUp, {
                    capture: true
                });
                window.addEventListener("blur", onScrubPointerUp);
            };
            this.cbarTimelineWrap.addEventListener("pointerdown", onScrubStart);
            this.cbarTimelineWrap.addEventListener("pointermove", e => {
                if (this._isScrubbing) return;
                const dur = this.video.duration;
                if (!dur || !isFinite(dur) || dur <= 0) return;
                const rect = this.cbarTimelineTrack.getBoundingClientRect();
                if (!rect.width) return;
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                if (this.cbarTooltip) {
                    this.cbarTooltip.textContent = this.formatVideoTime(ratio * dur);
                    this.cbarTooltip.style.left = `${ratio * 100}%`;
                }
            });
            this.controlsBar.addEventListener("pointerenter", () => {
                this.isControlsBarHovered = true;
                this.setHovered(true);
                this.clearControlsBarAutoHide();
                this.clearButtonsAutoHide();
            });
            this.controlsBar.addEventListener("pointermove", () => {
                this.isControlsBarHovered = true;
                if (this.controlsBar.classList.contains("hover-hidden")) {
                    this.controlsBar.classList.remove("hover-hidden");
                    this.updatePosition();
                }
                this.clearControlsBarAutoHide();
                this.clearButtonsAutoHide();
            });
            this.controlsBar.addEventListener("pointerleave", () => {
                this.isControlsBarHovered = false;
                if (this.isHovered && !this._isScrubbing) {
                    if (!this.isControlsBarPinned && currentConfig.autoHideButtons !== false) {
                        this.scheduleControlsBarAutoHide();
                    }
                    this.scheduleButtonsAutoHide();
                }
            });
        }
        clearControlsBarAutoHide() {
            if (this.controlsBarAutoHideTimer) {
                clearTimeout(this.controlsBarAutoHideTimer);
                this.controlsBarAutoHideTimer = null;
            }
        }
        scheduleControlsBarAutoHide() {
            this.clearControlsBarAutoHide();
            if (this.isControlsBarPinned) return;
            if (currentConfig.autoHideButtons === false) return;
            if (this._isScrubbing) return;
            if (!this.controlsBar) return;
            const delay = currentConfig.autoHideButtonsTimeout !== undefined ? currentConfig.autoHideButtonsTimeout : 2500;
            if (delay <= 0) return;
            this.controlsBarAutoHideTimer = setTimeout(() => {
                this.controlsBarAutoHideTimer = null;
                if (this._isScrubbing || this.isControlsBarPinned) return;
                const shouldKeepVisible = this.isControlsBarHovered || this.isPointerOverController || this.isMinBubbleHovered || this.isSubControlsHovered || this.isAnySubOverlayOpen();
                if (shouldKeepVisible) {
                    this.scheduleControlsBarAutoHide();
                    return;
                }
                this.controlsBar.classList.add("hover-hidden");
                if (currentConfig.hideCursorOnInactivity && !isCursorCurrentlyHidden && typeof scheduleCursorInactivityTimer === "function") {
                    scheduleCursorInactivityTimer();
                }
            }, delay);
        }
        toggleControlsBarLock() {
            const newState = !this.isControlsBarPinned;
            this.isControlsBarPinned = newState;
            isControlsBarPinnedGlobal = newState;
            currentConfig.controlsBarPinned = newState;
            if (typeof chrome !== "undefined" && chrome.storage && !cleanupIfInvalidated()) {
                (async () => {
                    try {
                        let mergedStored = {};
                        if (chrome.storage.sync) {
                            try {
                                const syncRes = await chrome.storage.sync.get("config");
                                if (syncRes && syncRes.config) mergedStored = Object.assign(mergedStored, syncRes.config);
                            } catch (_) {}
                        }
                        if (chrome.storage.local) {
                            try {
                                const localRes = await chrome.storage.local.get("config");
                                if (localRes && localRes.config) mergedStored = Object.assign(mergedStored, localRes.config);
                            } catch (_) {}
                        }
                        if (cleanupIfInvalidated()) return;
                        const nextCfg = Object.assign({}, DEFAULT_CONFIG, currentConfig, mergedStored, {
                            controlsBarPinned: newState
                        });
                        currentConfig.controlsBarPinned = newState;
                        selfWriteInProgress = true;
                        try {
                            if (chrome.storage.sync) {
                                await chrome.storage.sync.set({
                                    config: nextCfg
                                });
                                cachedSyncConfig = Object.assign({}, nextCfg);
                                if (chrome.storage.local) {
                                    try {
                                        const remP = chrome.storage.local.remove("config");
                                        if (remP && typeof remP.catch === "function") await remP.catch(() => {});
                                    } catch (_) {}
                                    cachedLocalConfig = null;
                                }
                            } else if (chrome.storage.local) {
                                await chrome.storage.local.set({
                                    config: nextCfg
                                });
                                cachedLocalConfig = Object.assign({}, nextCfg);
                            }
                        } catch (_) {
                            if (chrome.storage.local) {
                                try {
                                    await chrome.storage.local.set({
                                        config: nextCfg
                                    });
                                    cachedLocalConfig = Object.assign({}, nextCfg);
                                } catch (_2) {}
                            }
                        } finally {
                            setTimeout(() => {
                                selfWriteInProgress = false;
                            }, 100);
                        }
                    } catch (_) {
                        selfWriteInProgress = false;
                    }
                })();
            }
            activeControllers.forEach(ctrl => {
                ctrl.isControlsBarPinned = newState;
                if (typeof ctrl.updateControlsBarLockState === "function") {
                    ctrl.updateControlsBarLockState();
                }
            });
            this.showHUD(newState ? "Progress Bar: Locked" : "Progress Bar: Unlocked");
        }
        updateControlsBarLockState() {
            if (this.cbarLockBtn) {
                setSvgIcon(this.cbarLockBtn, this.isControlsBarPinned ? ICONS.lock : ICONS.unlock);
                this.cbarLockBtn.title = this.isControlsBarPinned ? "Unlock Progress Bar (Auto-Hide)" : "Lock Progress Bar (Keep Visible)";
                this.cbarLockBtn.classList.toggle("is-active", !!this.isControlsBarPinned);
            }
            if (this.isControlsBarPinned && this.controlsBar) {
                this.clearControlsBarAutoHide();
                if (this.isControlsForced) {
                    this.controlsBar.classList.remove("hover-hidden");
                }
            } else if (!this.isControlsBarPinned && !this.isHovered && !this.isControlsBarHovered && this.controlsBar) {
                this.controlsBar.classList.add("hover-hidden");
            } else if (!this.isControlsBarPinned && currentConfig.autoHideButtons !== false) {
                this.scheduleControlsBarAutoHide();
            }
        }
        toggleControlsBar() {
            toggleGlobalControlsBar(this);
        }
        buildSubControls() {
            if (typeof this._cleanupSubReorderDrag === "function") {
                this._cleanupSubReorderDrag(null);
            }
            if (!this.subControlsContainer) return;
            this.subControlsContainer.innerHTML = "";
            this.subButtons = {};
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            activeControls.forEach(ctrlId => {
                const item = document.createElement("div");
                item.className = `omni-sub-item omni-sub-item-${ctrlId}`;
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `omni-sub-btn omni-sub-btn-${ctrlId}`;
                btn.dataset.control = ctrlId;
                let title = "";
                let svg = "";
                switch (ctrlId) {
                  case "loop":
                    title = "Loop (L)";
                    svg = ICONS.loopSync;
                    break;

                  case "speed":
                    title = "Speed";
                    svg = ICONS.speed;
                    break;

                  case "volume":
                    title = "Volume";
                    svg = ICONS.volume;
                    break;

                  case "contrast":
                    title = "Contrast";
                    svg = ICONS.contrast;
                    break;

                  case "brightness":
                    title = "Brightness";
                    svg = ICONS.brightness;
                    break;

                  case "saturate":
                  case "sepia":
                  case "grayscale":
                  case "blur":
                  case "hueRotate":
                    {
                        const spec = EXTRA_FILTER_MAP[ctrlId];
                        title = spec ? spec.label : ctrlId;
                        svg = ICONS[ctrlId] || "";
                        break;
                    }

                  case "pip":
                    title = "Picture-in-Picture (P)";
                    svg = ICONS.pip;
                    break;

                  case "cinema":
                    title = "Cinema Mode";
                    svg = ICONS.cinema;
                    break;

                  case "settings":
                    title = "Settings";
                    svg = ICONS.settings;
                    break;

                  case "hide":
                    title = "Hide (H)";
                    svg = ICONS.hide;
                    break;

                  case "progressBar":
                    title = "Toggle Video Progress Bar";
                    svg = ICONS.progressBar;
                    break;

                  case "rotate":
                    title = "Rotate (Right-click to reset)";
                    svg = ICONS.rotate;
                    break;

                  case "zoom":
                    title = "Zoom & Pan";
                    svg = ICONS.zoom;
                    break;

                  case "screenshot":
                    title = "Screenshot (Save & Copy PNG)";
                    svg = ICONS.screenshot;
                    break;
                }
                btn.title = title;
                setSvgIcon(btn, svg);
                item.appendChild(btn);
                if (ctrlId === "loop") {
                    this.loopBtn = btn;
                    if (this.isLoopActive()) {
                        this.loopBtn.classList.add("is-looping");
                    }
                    if (this.isLoopBarOpen) {
                        this.loopBtn.classList.add("is-expanded");
                    }
                    if (this.loopBar) {
                        item.appendChild(this.loopBar);
                    }
                } else if (ctrlId === "speed") {
                    this.speedBtn = btn;
                    if (this.isSpeedBarOpen) {
                        this.speedBtn.classList.add("is-expanded");
                    }
                    if (this.speedBar) {
                        item.appendChild(this.speedBar);
                    }
                } else if (ctrlId === "volume") {
                    this.volumeBtn = btn;
                    if (this.isVolumeBarOpen) {
                        this.volumeBtn.classList.add("is-expanded");
                    }
                    if (this.volumeBar) {
                        item.appendChild(this.volumeBar);
                    }
                } else if (ctrlId === "contrast") {
                    this.contrastBtn = btn;
                    if (this.contrastEnabled) {
                        this.contrastBtn.classList.add("is-active");
                    }
                    if (this.isContrastBarOpen) {
                        this.contrastBtn.classList.add("is-expanded");
                    }
                    if (this.contrastBar) {
                        item.appendChild(this.contrastBar);
                    }
                } else if (ctrlId === "brightness") {
                    this.brightnessBtn = btn;
                    if (this.brightnessEnabled) {
                        this.brightnessBtn.classList.add("is-active");
                    }
                    if (this.isBrightnessBarOpen) {
                        this.brightnessBtn.classList.add("is-expanded");
                    }
                    if (this.brightnessBar) {
                        item.appendChild(this.brightnessBar);
                    }
                } else if (ctrlId === "pip") {
                    this.pipBtn = btn;
                    const isPoppedOut = !!(document.pictureInPictureElement && document.pictureInPictureElement === this.video || this.video && this.video.webkitPresentationMode === "picture-in-picture");
                    if (isPoppedOut) {
                        btn.classList.add("is-active");
                    }
                } else if (EXTRA_FILTER_MAP[ctrlId]) {
                    const st = this.extraFilters[ctrlId];
                    st.btn = btn;
                    if (st.enabled) btn.classList.add("is-active");
                    if (st.isOpen) btn.classList.add("is-expanded");
                    if (st.bar) item.appendChild(st.bar);
                } else if (ctrlId === "cinema") {
                    this.cinemaBtn = btn;
                    if (this.cinemaEnabled) {
                        this.cinemaBtn.classList.add("is-active");
                    }
                    if (this.isCinemaBarOpen) {
                        this.cinemaBtn.classList.add("is-expanded");
                    }
                    if (this.cinemaBar) {
                        item.appendChild(this.cinemaBar);
                    }
                } else if (ctrlId === "rotate") {
                    this.rotateBtn = btn;
                    if (this.rotateEnabled && this._rotateDeg % 360 !== 0) {
                        this.rotateBtn.classList.add("is-active");
                    }
                    if (this.isRotateBarOpen) {
                        this.rotateBtn.classList.add("is-expanded");
                    }
                    if (this.rotateBar) {
                        item.appendChild(this.rotateBar);
                    }
                } else if (ctrlId === "zoom") {
                    this.zoomBtn = btn;
                    if (this._zoomLevel > 1.001) {
                        this.zoomBtn.classList.add("is-active");
                    }
                    if (this.isZoomBarOpen) {
                        this.zoomBtn.classList.add("is-expanded");
                    }
                    if (this.zoomBar) {
                        item.appendChild(this.zoomBar);
                    }
                } else if (ctrlId === "screenshot") {
                    this.screenshotBtn = btn;
                } else if (ctrlId === "settings") {
                    this.settingsBtn = btn;
                } else if (ctrlId === "hide") {
                    this.hideBtn = btn;
                }
                this.subControlsContainer.appendChild(item);
                this.subButtons[ctrlId] = btn;
            });
            if (this.isSubControlsVisible) {
                this.subControlsContainer.classList.add("visible");
                if (this.container) this.container.classList.add("expanded");
            } else {
                this.subControlsContainer.classList.remove("visible");
                if (this.container) this.container.classList.remove("expanded");
            }
        }
        triggerPulse() {
            if (currentConfig.glowEnabled === false) return;
            if (!this.minBubble) return;
            if (this.pulseEndTimer) {
                clearTimeout(this.pulseEndTimer);
                this.pulseEndTimer = null;
            }
            this.minBubble.classList.remove("omni-pulsing");
            void this.minBubble.offsetWidth;
            this.minBubble.classList.add("omni-pulsing");
            this.pulseEndTimer = setTimeout(() => {
                this.pulseEndTimer = null;
                if (this.minBubble) this.minBubble.classList.remove("omni-pulsing");
            }, 1250);
        }
        triggerSubBtnPulse(btn) {
            if (currentConfig.glowEnabled === false) return;
            if (!btn) return;
            if (btn._subPulseTimer) {
                clearTimeout(btn._subPulseTimer);
                btn._subPulseTimer = null;
            }
            btn.classList.remove("omni-pulsing");
            void btn.offsetWidth;
            btn.classList.add("omni-pulsing");
            btn._subPulseTimer = setTimeout(() => {
                btn._subPulseTimer = null;
                if (btn) btn.classList.remove("omni-pulsing");
            }, 750);
        }
        setSubControlsVisible(visible) {
            const wasVisible = this.isSubControlsVisible;
            this.isSubControlsVisible = !!visible;
            if (!this.subControlsContainer) return;
            if (this.isSubControlsVisible) {
                this.subControlsContainer.classList.add("visible");
                if (this.container) this.container.classList.add("expanded");
            } else {
                this.subControlsContainer.classList.remove("visible");
                if (this.container) this.container.classList.remove("expanded");
                if (wasVisible && this.container && !this.container.classList.contains("hover-hidden") && !this.container.classList.contains("hidden")) {
                    this.triggerPulse();
                }
            }
            this.updatePosition();
        }
        toggleSubControls() {
            if (this.minBubble) {
                this.minBubble.classList.remove("trigger-flash");
                void this.minBubble.offsetWidth;
                this.minBubble.classList.add("trigger-flash");
                setTimeout(() => {
                    if (this.minBubble) this.minBubble.classList.remove("trigger-flash");
                }, 300);
            }
            if (this.isSubControlsVisible) {
                this.closeAllOverlays();
                this.setSubControlsVisible(false);
                this.clearButtonsAutoHide();
                this.clearSubControlsHoverTimers();
                this._hoverDismissed = true;
            } else {
                this._hoverDismissed = false;
                this.triggerPulse();
                this.setSubControlsVisible(true);
                this.scheduleButtonsAutoHide();
            }
        }
        triggerSubControlsAnimation() {
            if (!this.subButtons) return;
            if (this.triggerAnimTimers) {
                this.triggerAnimTimers.forEach(t => clearTimeout(t));
            }
            this.triggerAnimTimers = [];
            const btns = Object.values(this.subButtons);
            btns.forEach((btn, idx) => {
                if (!btn) return;
                btn.classList.remove("trigger-anim");
                void btn.offsetWidth;
                const t = setTimeout(() => {
                    if (btn && this.isSubControlsVisible) btn.classList.add("trigger-anim");
                }, 70 + idx * 35);
                this.triggerAnimTimers.push(t);
            });
            const endTimer = setTimeout(() => {
                btns.forEach(btn => {
                    if (btn) btn.classList.remove("trigger-anim");
                });
            }, 770);
            this.triggerAnimTimers.push(endTimer);
        }
        isAnySubOverlayOpen() {
            return !!(this.isLoopBarOpen || this.isSpeedBarOpen || this.isVolumeBarOpen || this.isContrastBarOpen || this.isBrightnessBarOpen || this.isCinemaBarOpen || this.isRotateBarOpen || this.isZoomBarOpen || this.isAnyExtraFilterBarOpen() || typeof this.isAnyLoopInputFocused === "function" && this.isAnyLoopInputFocused());
        }
        clearSubControlsHoverTimers() {
            if (this.subControlsFadeInTimer) {
                clearTimeout(this.subControlsFadeInTimer);
                this.subControlsFadeInTimer = null;
            }
            if (this.subControlsFadeOutTimer) {
                clearTimeout(this.subControlsFadeOutTimer);
                this.subControlsFadeOutTimer = null;
            }
            if (this.triggerAnimTimers) {
                this.triggerAnimTimers.forEach(t => clearTimeout(t));
                this.triggerAnimTimers = null;
            }
        }
        onSubControlsHoverEnter() {
            if (this._hoverDismissed) return;
            if (this.subControlsFadeOutTimer) {
                clearTimeout(this.subControlsFadeOutTimer);
                this.subControlsFadeOutTimer = null;
            }
            if (this.isSubControlsVisible) return;
            if (this.subControlsFadeInTimer) return;
            const rawDelay = parseFloat(currentConfig.controlsFadeInDelay);
            const delay = (!isNaN(rawDelay) && rawDelay >= 0 ? rawDelay : .2) * 1e3;
            if (delay <= 0) {
                this.setSubControlsVisible(true);
            } else {
                this.subControlsFadeInTimer = setTimeout(() => {
                    this.subControlsFadeInTimer = null;
                    if (this.isPointerOverController || this.isMinBubbleHovered || this.isSubControlsHovered) {
                        this.setSubControlsVisible(true);
                    }
                }, delay);
            }
        }
        onSubControlsHoverLeave() {
            if (this._isReorderingSubControls) return;
            if (this.subControlsFadeInTimer) {
                clearTimeout(this.subControlsFadeInTimer);
                this.subControlsFadeInTimer = null;
            }
            if (!this.isSubControlsVisible) return;
            if (this.subControlsFadeOutTimer) return;
            this.subControlsFadeOutTimer = setTimeout(() => {
                this.subControlsFadeOutTimer = null;
                if (!this.isPointerOverController && !this.isAnySubOverlayOpen()) {
                    this.setSubControlsVisible(false);
                }
            }, 150);
        }
        applyHostStyles() {
            if (!this.host) return;
            const isPopover = this.host.hasAttribute("popover");
            if (this._hostStylesApplied && this._hostStylesIsPopover === isPopover) return;
            this._hostStylesApplied = true;
            this._hostStylesIsPopover = isPopover;
            this.host.style.setProperty("position", isPopover ? "fixed" : "absolute", "important");
            this.host.style.setProperty("top", "0", "important");
            this.host.style.setProperty("left", "0", "important");
            this.host.style.setProperty("width", "0", "important");
            this.host.style.setProperty("height", "0", "important");
            if (isPopover) {
                this.host.style.setProperty("margin", "0", "important");
                this.host.style.setProperty("padding", "0", "important");
                this.host.style.setProperty("border", "none", "important");
                this.host.style.setProperty("outline", "none", "important");
                this.host.style.setProperty("background", "transparent", "important");
                this.host.style.setProperty("overflow", "visible", "important");
            }
            this.host.style.setProperty("z-index", "2147483647", "important");
            this.host.style.setProperty("pointer-events", "none", "important");
            this.host.style.setProperty("display", "block", "important");
            this.host.style.setProperty("visibility", "visible", "important");
            this.host.style.setProperty("opacity", "1", "important");
            this.host.style.setProperty("transform", "none", "important");
            this.host.style.setProperty("filter", "none", "important");
            this.host.style.setProperty("clip", "auto", "important");
            this.host.style.setProperty("clip-path", "none", "important");
            this.host.style.setProperty("contain", "none", "important");
        }
        attachHost() {
            try {
                if (!this.host) return;
                ensureGlobalOmniHostStyle();
                if (this._isAmbientClone && !this._isPageFullscreen) {
                    if (this.host.parentNode) this.host.remove();
                    return;
                }
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                const isThisVideoInFs = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
                let targetParent = null;
                if (this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video")) {
                    targetParent = document.body || document.documentElement;
                } else if (isThisVideoInFs) {
                    let targetFsContainer = fsEl;
                    if (!fsEl || fsEl === this.video) {
                        targetFsContainer = document.body || document.documentElement;
                    } else if (fsEl === document.documentElement && document.body) {
                        targetFsContainer = document.body;
                    }
                    if (targetFsContainer && targetFsContainer.shadowRoot && targetFsContainer.shadowRoot.mode === "open") {
                        targetParent = targetFsContainer.shadowRoot;
                        ensureGlobalOmniHostStyle(targetParent);
                    } else {
                        targetParent = targetFsContainer;
                    }
                } else {
                    targetParent = document.body || document.documentElement;
                }
                if (targetParent && this.host.parentNode !== targetParent) {
                    targetParent.appendChild(this.host);
                }
                if (isThisVideoInFs && fsEl === this.video) {
                    if (typeof this.host.showPopover === "function") {
                        try {
                            if (!this.host.hasAttribute("popover")) {
                                this.host.setAttribute("popover", "manual");
                            }
                            const isHostOpen = typeof this.host.matches === "function" && this.host.matches(":popover-open");
                            if (!isHostOpen) {
                                this.host.showPopover();
                            }
                        } catch (e) {}
                    }
                } else {
                    if (this.host.hasAttribute("popover")) {
                        try {
                            if (typeof this.host.hidePopover === "function" && this.host.matches && this.host.matches(":popover-open")) {
                                this.host.hidePopover();
                            }
                        } catch (e) {}
                        this.host.removeAttribute("popover");
                    }
                }
                this.applyHostStyles();
            } catch (err) {
                try {
                    if (this.host && document.body && this.host.parentNode !== document.body) {
                        document.body.appendChild(this.host);
                    }
                } catch (e) {}
                this.applyHostStyles();
            }
        }
        bindEvents() {
            this._boundRateChange = () => this.onRateChange();
            this._boundVolumeChange = () => this.onVolumeChange();
            this._boundLoadStart = () => {
                const currentSrc = this.video.currentSrc || this.video.src || "";
                this._lastVideoSrc = currentSrc;
                this._userExplicitlyToggledPlay = false;
                this._hasAppliedInitialPlayState = false;
                this._userExplicitlyAdjustedNativeVolume = false;
                this.applyInitialVideoState();
                this.applyEffectiveSpeed();
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                    }
                }, 80);
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                    }
                }, 250);
                this.applyEffectiveVolume();
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveVolume();
                    }
                }, 80);
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveVolume();
                    }
                }, 250);
            };
            this._boundPlay = () => {
                if (this._isScrubbing) {
                    try {
                        this.video.pause();
                    } catch (e) {}
                    return;
                }
                const currentSrc = this.video.currentSrc || this.video.src || "";
                if (this._lastVideoSrc && currentSrc && this._lastVideoSrc !== currentSrc) {
                    this.userExplicitlyToggledLoop = false;
                    this._userToggledMuteOnThisVideo = false;
                    this._shouldStayUnmuted = false;
                    this._wasAudibleBeforePause = false;
                    this._lastAudibleVolume = this.video.volume > 0 ? this.video.volume : lastAudibleVolume || 1;
                    this._userExplicitlyToggledPlay = false;
                    this._hasAppliedInitialPlayState = false;
                    this._lastVideoSrc = currentSrc;
                    this.resetPerVideoVisualState();
                }
                if (lastClientX >= 0 && lastClientY >= 0) {
                    updateHoveredVideo(lastClientX, lastClientY, false);
                }
                const isNativeLoopPlatform = this.isPlatformDefaultLoop();
                if (isNativeLoopPlatform && this.video.duration && isFinite(this.video.duration) && Math.abs(this.video.currentTime - this.video.duration) < .05) {
                    this.video.currentTime = 0;
                }
                const domainPlayRule = getDomainPlayRule();
                const effectivePlayState = domainPlayRule || currentConfig.defaultVideoState;
                if (!this._hasAppliedInitialPlayState && !this._userExplicitlyToggledPlay && effectivePlayState === "pause") {
                    if (Date.now() - lastUserInteractionTime > 500) {
                        try {
                            this.video.pause();
                            this._hasAppliedInitialPlayState = true;
                        } catch (e) {}
                    }
                }
                if (!this._hasAppliedInitialMediaState) {
                    this._hasAppliedInitialMediaState = true;
                    this.applyEffectiveSpeed();
                    this.applyEffectiveVolume();
                }
                this._boundUpdateState();
            };
            this._boundPlaying = () => {
                if (this._isScrubbing) {
                    try {
                        this.video.pause();
                    } catch (e) {}
                    return;
                }
                if (lastClientX >= 0 && lastClientY >= 0) {
                    updateHoveredVideo(lastClientX, lastClientY, false);
                }
                followVideoUntilStable(this);
                triggerSingleVideoFocusMode(this);
            };
            this._boundEndedCapture = e => {
                if (!isVideoLoopingActive(this)) {
                    if (isAutoScrollShortsActiveForCurrentPage(this)) {
                        e.stopImmediatePropagation();
                        this.checkAndTriggerAutoScroll("ended");
                        return;
                    }
                    const isNativeLoopPlatform = this.isPlatformDefaultLoop();
                    if (isNativeLoopPlatform) {
                        e.stopImmediatePropagation();
                        this.video.pause();
                        if (this.video.duration && isFinite(this.video.duration)) {
                            this.video.currentTime = this.video.duration;
                        }
                    }
                } else if (!this.isLooping) {
                    this.video.currentTime = 0;
                    const p = this.video.play();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                }
            };
            this._boundUpdateState = () => {
                this.updateState();
                this.updatePosition();
            };
            this._boundLoadedMetadata = () => {
                this.updatePosition();
                if (!this.isHovered && lastClientX >= 0 && lastClientY >= 0) {
                    updateHoveredVideo(lastClientX, lastClientY, false);
                }
                const currentSrc = this.video.currentSrc || this.video.src || "";
                if (this._lastVideoSrc && currentSrc && this._lastVideoSrc !== currentSrc) {
                    this.userExplicitlyToggledLoop = false;
                    this._userToggledMuteOnThisVideo = false;
                    this._userExplicitlyToggledPlay = false;
                    this._hasAppliedInitialPlayState = false;
                    this._userExplicitlyAdjustedNativeVolume = false;
                    this.resetPerVideoVisualState();
                }
                this._lastVideoSrc = currentSrc;
                if (!this._userExplicitlyToggledPlay) {
                    this.applyInitialVideoState();
                }
                this.applySiteMutePreference();
                this.applyEffectiveSpeed();
                this.applyEffectiveVolume();
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                        this.applyEffectiveVolume();
                    }
                }, 150);
                setTimeout(() => {
                    if (this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                        this.applyEffectiveVolume();
                    }
                }, 400);
                if (!this.userExplicitlyToggledLoop) {
                    this.applyAutoScrollLoopPolicy();
                }
                if (!this.isLooping && (!this.loopToggle || !this.loopToggle.checked)) {
                    this.resetLoopInputs();
                } else {
                    this.initLoopTimersIfUnset();
                }
                this.updateState();
            };
            this._boundLoopTimeUpdate = () => {
                if (this._isScrubbing) return;
                if (this.isLooping) {
                    const s = this.getLoopStartTime();
                    const e = this.getLoopEndTime();
                    if (e > s && this.video.currentTime >= e) {
                        this.video.currentTime = s;
                    }
                    return;
                }
                const dur = this.video.duration;
                const cur = this.video.currentTime;
                if (isAutoScrollShortsActiveForCurrentPage(this) && !isVideoLoopingActive(this)) {
                    if (dur && isFinite(dur) && dur > .5) {
                        if (cur >= dur - .25 && !this.video.seeking) {
                            this.checkAndTriggerAutoScroll("timeupdate_near_end");
                            return;
                        }
                        if (this._lastReportedTime > dur - .8 && cur < .35 && !this.video.seeking) {
                            this.checkAndTriggerAutoScroll("timeupdate_native_loop_detected");
                            return;
                        }
                    }
                    this._lastReportedTime = cur;
                    return;
                }
                this._lastReportedTime = cur;
                if (!this.isLoopActive() && !isVideoLoopingActive(this)) {
                    const isNativeLoopPlatform = this.isPlatformDefaultLoop();
                    if (isNativeLoopPlatform) {
                        if (dur && isFinite(dur) && dur > .5) {
                            if (cur >= dur - .2 && !this.video.paused && !this.video.seeking) {
                                this.video.pause();
                                this.video.currentTime = dur;
                            }
                        }
                    }
                }
            };
            this.video.addEventListener("ratechange", this._boundRateChange);
            this.video.addEventListener("volumechange", this._boundVolumeChange);
            this.video.addEventListener("play", this._boundPlay);
            this._boundPause = () => {
                this._lastPauseTime = Date.now();
                this._boundUpdateState();
            };
            this.video.addEventListener("pause", this._boundPause);
            this._boundSeeking = () => {
                if (this._isScrubbing) {
                    try {
                        this.video.pause();
                    } catch (e) {}
                }
                this._lastSeekTime = Date.now();
            };
            this.video.addEventListener("seeking", this._boundSeeking);
            this._boundSeeked = () => {
                if (this._isScrubbing) {
                    try {
                        this.video.pause();
                    } catch (e) {}
                }
                this._lastSeekTime = Date.now();
                this._boundUpdateState();
            };
            this.video.addEventListener("seeked", this._boundSeeked);
            this.video.addEventListener("loadstart", this._boundLoadStart);
            this.video.addEventListener("loadedmetadata", this._boundLoadedMetadata);
            this.video.addEventListener("timeupdate", this._boundLoopTimeUpdate);
            this._boundControlsTimeUpdate = () => {
                if (this.controlsBar && (this.isControlsForced || !this.controlsBar.classList.contains("hidden"))) {
                    this.updateControlsBarProgress();
                }
            };
            this._boundControlsProgress = () => {
                if (this.controlsBar && (this.isControlsForced || !this.controlsBar.classList.contains("hidden"))) {
                    this.updateControlsBarProgress();
                }
            };
            this.video.addEventListener("timeupdate", this._boundControlsTimeUpdate);
            this.video.addEventListener("progress", this._boundControlsProgress);
            this.video.addEventListener("ended", this._boundEndedCapture, true);
            this._boundVideoError = () => {
                const errCode = this.video && this.video.error ? this.video.error.code : 0;
                this.handlePlaybackCorruption(`MediaError code ${errCode}`);
            };
            this.video.addEventListener("error", this._boundVideoError);
            this._boundEnterPiP = () => {
                if (this.pipBtn) this.pipBtn.classList.add("is-active");
                if (this.subButtons && this.subButtons["pip"]) {
                    this.subButtons["pip"].classList.add("is-active");
                }
                this.startPiPSubtitleBridge();
            };
            this._boundLeavePiP = () => {
                if (this.pipBtn) this.pipBtn.classList.remove("is-active");
                if (this.subButtons && this.subButtons["pip"]) {
                    this.subButtons["pip"].classList.remove("is-active");
                }
                this.stopPiPSubtitleBridge();
            };
            this.video.addEventListener("enterpictureinpicture", this._boundEnterPiP);
            this.video.addEventListener("leavepictureinpicture", this._boundLeavePiP);
            this._boundVideoPointerDown = () => {
                this._userExplicitlyToggledPlay = true;
                this._hasAppliedInitialPlayState = true;
            };
            this.video.addEventListener("pointerdown", this._boundVideoPointerDown, {
                passive: true
            });
            this.resizeObserver = new ResizeObserver(() => {
                this.invalidateFullscreenCache();
                this.updatePosition();
            });
            this.resizeObserver.observe(this.video);
            if (this.video.parentElement) {
                this.resizeObserver.observe(this.video.parentElement);
            }
            const hostEl = this.video.getRootNode && this.video.getRootNode().host ? this.video.getRootNode().host : null;
            if (hostEl) {
                this.resizeObserver.observe(hostEl);
            }
            const playerContainer = this.video.closest ? this.video.closest(".html5-video-player, #movie_player, #player, .player-container, ytd-watch-flexy") : null;
            if (playerContainer && playerContainer !== this.video.parentElement && playerContainer !== hostEl) {
                this.resizeObserver.observe(playerContainer);
            }
            this._boundUpdatePosition = () => {
                this.invalidateFullscreenCache();
                this.updatePosition();
            };
            this._boundFullscreenChange = () => {
                this.invalidateFullscreenCache();
                this.onFullscreenChange();
            };
            this.video.addEventListener("resize", this._boundUpdatePosition, {
                passive: true
            });
            window.addEventListener("resize", this._boundUpdatePosition, {
                passive: true
            });
            document.addEventListener("fullscreenchange", this._boundFullscreenChange);
            document.addEventListener("webkitfullscreenchange", this._boundFullscreenChange);
            this._boundVideoPointerEnter = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
                if (activeHoveredCtrl && activeHoveredCtrl !== this) {
                    activeHoveredCtrl.setHovered(false);
                }
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
            };
            this.video.addEventListener("pointerenter", this._boundVideoPointerEnter);
            this.minBubble.addEventListener("pointerenter", () => {
                this.isMinBubbleHovered = true;
                this.triggerPulse();
            });
            this.minBubble.addEventListener("animationend", e => {
                if (e.animationName && e.animationName.startsWith("omniPulse")) {
                    this.minBubble.classList.remove("omni-pulsing");
                }
            });
            this.minBubble.addEventListener("click", e => {
                e.stopPropagation();
                if (this.didDrag) {
                    this.didDrag = false;
                    return;
                }
                this.toggleSubControls();
            });
            this._boundOutsideClick = e => {
                if (!this.isSubControlsVisible) return;
                const path = typeof e.composedPath === "function" ? e.composedPath() : [];
                const isInside = this.container && this.container.contains(e.target) || this.host && (e.target === this.host || this.host.contains(e.target)) || path.includes(this.container) || path.includes(this.host);
                if (isInside) return;
                this.closeAllOverlays();
                this.setSubControlsVisible(false);
                this.clearButtonsAutoHide();
                this.clearSubControlsHoverTimers();
                this._hoverDismissed = true;
            };
            document.addEventListener("pointerdown", this._boundOutsideClick, true);
            const onMinBubbleEnter = () => {
                this.isMinBubbleHovered = true;
                this.clearButtonsAutoHide();
                if (this.controlsBar && this.isControlsForced) {
                    this.controlsBar.classList.remove("hidden");
                    this.controlsBar.classList.remove("hover-hidden");
                    this.clearControlsBarAutoHide();
                    this.updatePosition();
                }
                if (currentConfig.controlsTrigger === "hover" && !this._hoverDismissed) {
                    this.onSubControlsHoverEnter();
                }
            };
            const onMinBubbleLeave = () => {
                this.isMinBubbleHovered = false;
                if (!this.isSubControlsHovered && !this.isPointerOverController) {
                    this._hoverDismissed = false;
                }
                if (currentConfig.controlsTrigger === "hover" && !this.isPointerOverController) {
                    this.onSubControlsHoverLeave();
                } else if (!this.isPointerOverController && this.isHovered && (this.isSubControlsVisible || currentConfig.autoHideButtons)) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.controlsBar && this.isControlsForced && !this.isControlsBarPinned && !this._isScrubbing && currentConfig.autoHideButtons !== false) {
                    this.scheduleControlsBarAutoHide();
                }
            };
            this.minBubble.addEventListener("pointerenter", onMinBubbleEnter);
            this.minBubble.addEventListener("pointerleave", onMinBubbleLeave);
            const onSubControlsEnter = () => {
                this.isSubControlsHovered = true;
                this.clearButtonsAutoHide();
                if (this.isSubControlsVisible && currentConfig.controlsTrigger === "hover" && !this._hoverDismissed) {
                    this.onSubControlsHoverEnter();
                }
            };
            const onSubControlsLeave = () => {
                this.isSubControlsHovered = false;
                if (!this.isMinBubbleHovered && !this.isPointerOverController) {
                    this._hoverDismissed = false;
                }
                if (this._isReorderingSubControls) return;
                if (currentConfig.controlsTrigger === "hover" && !this.isPointerOverController) {
                    this.onSubControlsHoverLeave();
                } else if (!this.isPointerOverController && this.isHovered && this.isSubControlsVisible) {
                    this.scheduleButtonsAutoHide();
                }
            };
            if (this.subControlsContainer) {
                this.subControlsContainer.addEventListener("pointerenter", onSubControlsEnter);
                this.subControlsContainer.addEventListener("pointerleave", onSubControlsLeave);
            }
            this.isHovering = false;
            this.isPointerOverController = false;
            const onCtrlEnter = e => {
                this.isHovering = true;
                this.isPointerOverController = true;
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                if (this.autoMinimizeTimer) {
                    clearTimeout(this.autoMinimizeTimer);
                    this.autoMinimizeTimer = null;
                }
                if (this.isSubControlsVisible && currentConfig.controlsTrigger === "hover" && !this._hoverDismissed) {
                    this.onSubControlsHoverEnter();
                }
            };
            const onCtrlMove = e => {
                this.isHovering = true;
                this.isPointerOverController = true;
            };
            const onCtrlLeave = e => {
                if (this._isReorderingSubControls) return;
                this.isHovering = false;
                this.isPointerOverController = false;
                this.isMinBubbleHovered = false;
                this.isSubControlsHovered = false;
                this._hoverDismissed = false;
                if (currentConfig.controlsTrigger === "hover") {
                    this.onSubControlsHoverLeave();
                }
                const x = e ? e.clientX : -1;
                const y = e ? e.clientY : -1;
                const vRect = getVisibleVideoRect(this.video);
                const isStillOverVideo = vRect && (x >= vRect.left && x <= vRect.right && y >= vRect.top && y <= vRect.bottom);
                const related = e ? e.relatedTarget || e.toElement : null;
                if (!isStillOverVideo && (!related || !isElementAssociatedWithVideo(related, this.video))) {
                    if (!this.isHovered) {
                        this.container.classList.add("hover-hidden");
                    }
                }
            };
            this.container.addEventListener("pointerenter", onCtrlEnter);
            this.container.addEventListener("pointermove", onCtrlMove);
            this.container.addEventListener("pointerleave", onCtrlLeave);
            if (this.subControlsContainer) {
                this.subControlsContainer.addEventListener("pointerdown", e => {
                    if (typeof this._cleanupSubReorderDrag === "function") {
                        this._cleanupSubReorderDrag(null);
                    }
                    const btn = e.target.closest(".omni-sub-btn");
                    if (btn) this.triggerSubBtnPulse(btn);
                    e.stopPropagation();
                    if (e.button !== 0 || !btn) return;
                    const dragItem = btn.closest(".omni-sub-item");
                    if (!dragItem) return;
                    const siblingsCount = this.subControlsContainer.querySelectorAll(".omni-sub-item").length;
                    if (siblingsCount < 2) return;
                    e.preventDefault();
                    if (typeof unhideCursor === "function") unhideCursor();
                    const pointerId = e.pointerId;
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let anchorX = e.clientX;
                    let anchorY = e.clientY;
                    let isDraggingCtrl = false;
                    let scale = 1;
                    try {
                        const cssScale = parseFloat(window.getComputedStyle(this.container).getPropertyValue("--omni-scale"));
                        if (cssScale && isFinite(cssScale) && cssScale > .1) scale = cssScale;
                    } catch (err) {}
                    const cachedDragVRect = getVisibleVideoRect(this.video);
                    const onMove = ev => {
                        if (typeof ev.pointerId === "number" && ev.pointerId !== pointerId) return;
                        if (this._isDestroyed || !dragItem.isConnected) {
                            onUp(null);
                            return;
                        }
                        if (ev.pointerType === "mouse" && ev.buttons === 0) {
                            onUp(ev);
                            return;
                        }
                        const dx = ev.clientX - startX;
                        const dy = ev.clientY - startY;
                        if (!isDraggingCtrl) {
                            if (Math.hypot(dx, dy) < 5) return;
                            isDraggingCtrl = true;
                            this._isReorderingSubControls = true;
                            this.closeAllOverlays();
                            this.clearButtonsAutoHide();
                            this.clearSubControlsHoverTimers();
                            this.subControlsContainer.classList.add("is-reordering");
                            dragItem.classList.add("is-dragging-ctrl");
                            setGlobalDragCursor(true);
                            dragItem.style.transition = "none";
                        }
                        const prev = dragItem.previousElementSibling;
                        if (prev && prev.classList && prev.classList.contains("omni-sub-item")) {
                            const pRect = prev.getBoundingClientRect();
                            if (ev.clientY < pRect.top + pRect.height / 2) {
                                dragItem.style.transform = "";
                                const beforeTop = dragItem.getBoundingClientRect().top;
                                this.subControlsContainer.insertBefore(dragItem, prev);
                                const afterTop = dragItem.getBoundingClientRect().top;
                                anchorY += afterTop - beforeTop;
                            }
                        }
                        const next = dragItem.nextElementSibling;
                        if (next && next.classList && next.classList.contains("omni-sub-item")) {
                            const nRect = next.getBoundingClientRect();
                            if (ev.clientY > nRect.top + nRect.height / 2) {
                                dragItem.style.transform = "";
                                const beforeTop = dragItem.getBoundingClientRect().top;
                                this.subControlsContainer.insertBefore(next, dragItem);
                                const afterTop = dragItem.getBoundingClientRect().top;
                                anchorY += afterTop - beforeTop;
                            }
                        }
                        let clampedX = ev.clientX;
                        let clampedY = ev.clientY;
                        const vRect = cachedDragVRect;
                        if (vRect && vRect.width > 30 && vRect.height > 30) {
                            const pad = Math.max(12, 15 * scale);
                            clampedX = Math.max(vRect.left + pad, Math.min(vRect.right - pad, clampedX));
                            clampedY = Math.max(vRect.top + pad, Math.min(vRect.bottom - pad, clampedY));
                        }
                        const offsetX = (clampedX - anchorX) / scale;
                        const offsetY = (clampedY - anchorY) / scale;
                        dragItem.style.transform = `translate(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px) scale(1.16)`;
                    };
                    let reorderEnded = false;
                    const onKeyDown = keyEv => {
                        if (keyEv.key === "Escape") onUp(null);
                    };
                    const onVisChange = () => {
                        if (document.hidden) onUp(null);
                    };
                    const onBlurWindow = blurEv => {
                        if (!blurEv || blurEv.target === window) onUp(null);
                    };
                    const onUp = upEv => {
                        if (upEv && typeof upEv.pointerId === "number" && upEv.pointerId !== pointerId) return;
                        if (reorderEnded) return;
                        reorderEnded = true;
                        window.removeEventListener("pointermove", onMove, true);
                        window.removeEventListener("pointerup", onUp, true);
                        window.removeEventListener("pointercancel", onUp, true);
                        window.removeEventListener("mouseup", onUp, true);
                        window.removeEventListener("blur", onBlurWindow);
                        window.removeEventListener("keydown", onKeyDown, true);
                        document.removeEventListener("visibilitychange", onVisChange);
                        if (this._cleanupSubReorderDrag === onUp) this._cleanupSubReorderDrag = null;
                        if (!isDraggingCtrl) return;
                        setGlobalDragCursor(false);
                        this._isReorderingSubControls = false;
                        this._suppressSubBtnClickUntil = Date.now() + 260;
                        if (this.subControlsContainer) this.subControlsContainer.classList.remove("is-reordering");
                        dragItem.classList.remove("is-dragging-ctrl");
                        dragItem.style.transition = "transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)";
                        dragItem.style.transform = "";
                        setTimeout(() => {
                            dragItem.style.transition = "";
                        }, 220);
                        const hasCoords = upEv && typeof upEv.clientX === "number" && typeof upEv.clientY === "number";
                        if (hasCoords && typeof this.isPointOverController === "function" && !this.isPointOverController(upEv.clientX, upEv.clientY)) {
                            this.isPointerOverController = false;
                            this.isSubControlsHovered = false;
                            if (currentConfig.controlsTrigger === "hover") {
                                this.onSubControlsHoverLeave();
                            } else if (this.isHovered) {
                                this.scheduleButtonsAutoHide();
                            }
                        }
                        if (this._isDestroyed || !this.subControlsContainer) return;
                        const newOrder = Array.from(this.subControlsContainer.querySelectorAll(".omni-sub-item > .omni-sub-btn")).map(b => b.dataset.control).filter(Boolean);
                        const prevOrder = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [];
                        if (newOrder.length > 0 && JSON.stringify(newOrder) !== JSON.stringify(prevOrder)) {
                            currentConfig.videoControls = newOrder;
                            activeControllers.forEach(ctrl => {
                                if (ctrl && ctrl !== this && typeof ctrl.buildSubControls === "function") {
                                    ctrl.buildSubControls();
                                }
                            });
                            this.showHUD("Controls Reordered");
                            (async () => {
                                try {
                                    if (!isExtensionValid() || !chrome.storage) return;
                                    let mergedStored = {};
                                    if (chrome.storage.sync) {
                                        try {
                                            const syncRes = await chrome.storage.sync.get("config");
                                            if (syncRes && syncRes.config) mergedStored = Object.assign(mergedStored, syncRes.config);
                                        } catch (e) {}
                                    }
                                    if (chrome.storage.local) {
                                        try {
                                            const localRes = await chrome.storage.local.get("config");
                                            if (localRes && localRes.config) mergedStored = Object.assign(mergedStored, localRes.config);
                                        } catch (e) {}
                                    }
                                    if (cleanupIfInvalidated()) return;
                                    const nextCfg = Object.assign({}, DEFAULT_CONFIG, currentConfig, mergedStored, {
                                        videoControls: newOrder
                                    });
                                    selfWriteInProgress = true;
                                    try {
                                        if (chrome.storage.sync) {
                                            await chrome.storage.sync.set({
                                                config: nextCfg
                                            });
                                            cachedSyncConfig = Object.assign({}, nextCfg);
                                            if (chrome.storage.local) {
                                                try {
                                                    const remP = chrome.storage.local.remove("config");
                                                    if (remP && typeof remP.catch === "function") await remP.catch(() => {});
                                                } catch (e) {}
                                                cachedLocalConfig = null;
                                            }
                                        } else if (chrome.storage.local) {
                                            await chrome.storage.local.set({
                                                config: nextCfg
                                            });
                                            cachedLocalConfig = Object.assign({}, nextCfg);
                                        }
                                    } catch (syncErr) {
                                        if (chrome.storage.local) {
                                            try {
                                                await chrome.storage.local.set({
                                                    config: nextCfg
                                                });
                                                cachedLocalConfig = Object.assign({}, nextCfg);
                                            } catch (e2) {}
                                        }
                                    } finally {
                                        setTimeout(() => {
                                            selfWriteInProgress = false;
                                        }, 150);
                                    }
                                } catch (err) {}
                            })();
                        }
                    };
                    this._cleanupSubReorderDrag = onUp;
                    window.addEventListener("pointermove", onMove, true);
                    window.addEventListener("pointerup", onUp, true);
                    window.addEventListener("pointercancel", onUp, true);
                    window.addEventListener("mouseup", onUp, true);
                    window.addEventListener("blur", onBlurWindow);
                    window.addEventListener("keydown", onKeyDown, true);
                    document.addEventListener("visibilitychange", onVisChange);
                });
                this.subControlsContainer.addEventListener("pointerover", e => {
                    if (this._isReorderingSubControls) return;
                    const btn = e.target.closest(".omni-sub-btn");
                    if (btn && (!e.relatedTarget || !btn.contains(e.relatedTarget))) {
                        this.triggerSubBtnPulse(btn);
                    }
                });
                this.subControlsContainer.addEventListener("animationend", e => {
                    if (e.animationName && (e.animationName.startsWith("omniSubPulse") || e.animationName === "omniPulseActive")) {
                        if (e.target && e.target.classList) {
                            e.target.classList.remove("omni-pulsing");
                        }
                    }
                });
                this.subControlsContainer.addEventListener("click", e => {
                    if (this._suppressSubBtnClickUntil && Date.now() < this._suppressSubBtnClickUntil) {
                        e.stopPropagation();
                        e.preventDefault();
                        return;
                    }
                    const btn = e.target.closest(".omni-sub-btn");
                    if (!btn) return;
                    this.triggerSubBtnPulse(btn);
                    e.stopPropagation();
                    const ctrlId = btn.dataset.control;
                    if (ctrlId === "loop") {
                        this.toggleLoopBar();
                    } else if (ctrlId === "speed") {
                        this.toggleSpeedBar();
                    } else if (ctrlId === "volume") {
                        this.toggleVolumeBar();
                    } else if (ctrlId === "contrast") {
                        this.toggleContrastBar();
                    } else if (ctrlId === "brightness") {
                        this.toggleBrightnessBar();
                    } else if (ctrlId === "cinema") {
                        this.toggleCinemaBar();
                    } else if (ctrlId === "zoom") {
                        this.toggleZoomBar();
                    } else if (ctrlId === "rotate") {
                        this.toggleRotateBar();
                    } else if (ctrlId === "screenshot") {
                        this.captureScreenshot();
                    } else if (EXTRA_FILTER_MAP[ctrlId]) {
                        this.toggleExtraFilterBar(ctrlId);
                    } else if (ctrlId === "progressBar") {
                        this.toggleControlsBar();
                    } else {
                        this.handleAction(ctrlId);
                    }
                });
                this.subControlsContainer.addEventListener("contextmenu", e => {
                    const btn = e.target.closest(".omni-sub-btn");
                    if (btn && btn.dataset.control === "rotate") {
                        e.preventDefault();
                        e.stopPropagation();
                        this.resetRotate();
                    }
                });
            }
            if (this.loopBar) {
                this.loopBar.addEventListener("click", e => e.stopPropagation());
                this.loopBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.loopToggle) {
                this.loopToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.onLoopToggleChange();
                });
            }
            const loopInputs = [ this.startMInput, this.startSInput, this.endMInput, this.endSInput ];
            loopInputs.forEach(inp => {
                if (!inp) return;
                const stopAll = e => e.stopPropagation();
                inp.addEventListener("keydown", stopAll);
                inp.addEventListener("keyup", stopAll);
                inp.addEventListener("keypress", stopAll);
                inp.addEventListener("click", stopAll);
                inp.addEventListener("pointerdown", stopAll);
                inp.addEventListener("input", () => {
                    if (this.isLooping || this.isLoopActive() || this.loopToggle && this.loopToggle.checked) {
                        this.onLoopInputsChanged();
                    }
                });
                inp.addEventListener("change", () => {
                    this.normalizeLoopInputs();
                    if (this.isLooping || this.isLoopActive() || this.loopToggle && this.loopToggle.checked) {
                        this.onLoopInputsChanged();
                    }
                });
                inp.addEventListener("focus", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
                inp.addEventListener("blur", () => {
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            });
            const onLoopEnter = () => {
                this.isLoopHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onLoopLeave = () => {
                this.isLoopHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isAnyOverlayOpen() && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.loopBar) {
                this.loopBar.addEventListener("pointerenter", onLoopEnter);
                this.loopBar.addEventListener("pointerleave", onLoopLeave);
                this.loopBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.speedBar) {
                this.speedBar.addEventListener("click", e => e.stopPropagation());
                this.speedBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.speedSlider) {
                const onSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const rate = parseFloat(this.speedSlider.value);
                    const prevRate = this.video ? this.video.playbackRate || 1 : 1;
                    if (!isNaN(rate) && rate >= .1 && rate <= 16) {
                        this.setSpeed(rate, true, rate < prevRate);
                    }
                };
                this.speedSlider.addEventListener("input", onSliderUpdate);
                this.speedSlider.addEventListener("change", e => {
                    onSliderUpdate(e);
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.speedSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.speedSlider.addEventListener("pointerup", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.speedSlider.addEventListener("focus", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.speedSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.speedSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.speedSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.presetNormalBtn) {
                this.presetNormalBtn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.setSpeed(1, true);
                    this.clearOverlaysAutoMinimizeTimer();
                    if (!this.isHoveringAnyOverlay()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            }
            if (this.presetFavBtn) {
                this.presetFavBtn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.toggleFavoriteSpeed();
                    this.clearOverlaysAutoMinimizeTimer();
                    if (!this.isHoveringAnyOverlay()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            }
            if (this.presetSuperBtn) {
                this.presetSuperBtn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.toggleSuperSpeed();
                    this.clearOverlaysAutoMinimizeTimer();
                    if (!this.isHoveringAnyOverlay()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            }
            if (this.presetBoostBtn) {
                this.presetBoostBtn.addEventListener("click", e => {
                    e.stopPropagation();
                    const boostSpd = currentConfig.holdSpaceSpeed !== undefined && !isNaN(Number(currentConfig.holdSpaceSpeed)) && Number(currentConfig.holdSpaceSpeed) > 0 ? Number(currentConfig.holdSpaceSpeed) : 2;
                    const cur = this.video ? this.video.playbackRate || 1 : 1;
                    this.setSpeed(Math.abs(cur - boostSpd) < .02 ? 1 : boostSpd, true);
                    this.clearOverlaysAutoMinimizeTimer();
                    if (!this.isHoveringAnyOverlay()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            }
            const onSpeedEnter = () => {
                this.isSpeedHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onSpeedLeave = () => {
                this.isSpeedHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isAnyOverlayOpen() && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.speedBar) {
                this.speedBar.addEventListener("pointerenter", onSpeedEnter);
                this.speedBar.addEventListener("pointerleave", onSpeedLeave);
                this.speedBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.volumeBar) {
                this.volumeBar.addEventListener("click", e => e.stopPropagation());
                this.volumeBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.volumeSlider) {
                const onSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const pct = parseInt(this.volumeSlider.value, 10);
                    if (!isNaN(pct)) {
                        const vol = pct / 100;
                        const prevVol = this.getEffectiveVolume();
                        this.setEffectiveVolume(vol, true, vol < prevVol);
                    }
                };
                this.volumeSlider.addEventListener("input", onSliderUpdate);
                this.volumeSlider.addEventListener("change", e => {
                    onSliderUpdate(e);
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.volumeSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.volumeSlider.addEventListener("pointerup", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.volumeSlider.addEventListener("focus", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.volumeSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.volumeSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.volumeSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.volumeToggle) {
                this.volumeToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.toggleMute();
                    this.clearOverlaysAutoMinimizeTimer();
                    if (!this.isHoveringAnyOverlay()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
            }
            const onVolumeEnter = () => {
                this.isVolumeHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onVolumeLeave = () => {
                this.isVolumeHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isAnyOverlayOpen() && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.volumeBar) {
                this.volumeBar.addEventListener("pointerenter", onVolumeEnter);
                this.volumeBar.addEventListener("pointerleave", onVolumeLeave);
                this.volumeBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.contrastBar) {
                this.contrastBar.addEventListener("click", e => e.stopPropagation());
                this.contrastBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.contrastToggle) {
                this.contrastToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.contrastEnabled = !!this.contrastToggle.checked;
                    if (this.contrastEnabled && Math.round(this.contrastValue * 100) === 100) {
                        this.contrastValue = 1.25;
                    }
                    this.applyContrastFilter();
                    const pct = Math.round(this.contrastValue * 100);
                    this.showHUD(this.contrastEnabled ? `Contrast: ${pct}%` : "Contrast: OFF");
                });
            }
            if (this.contrastSlider) {
                const onContrastSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const pct = parseInt(this.contrastSlider.value, 10);
                    if (!isNaN(pct)) {
                        const clamped = Math.max(50, Math.min(200, pct));
                        this.contrastValue = clamped / 100;
                        this.contrastEnabled = clamped !== 100;
                        this.applyContrastFilter();
                    }
                };
                this.contrastSlider.addEventListener("input", onContrastSliderUpdate);
                this.contrastSlider.addEventListener("change", e => {
                    onContrastSliderUpdate(e);
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.contrastSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.contrastSlider.addEventListener("pointerup", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.contrastSlider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                this.contrastSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.contrastSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.contrastSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.contrastReadout) {
                this.contrastReadout.addEventListener("click", e => {
                    e.stopPropagation();
                    this.contrastValue = 1;
                    this.applyContrastFilter();
                    this.showHUD("Contrast: 100%");
                });
            }
            const onContrastEnter = () => {
                this.isContrastHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onContrastLeave = () => {
                this.isContrastHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isContrastBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.contrastBar) {
                this.contrastBar.addEventListener("pointerenter", onContrastEnter);
                this.contrastBar.addEventListener("pointerleave", onContrastLeave);
                this.contrastBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.brightnessBar) {
                this.brightnessBar.addEventListener("click", e => e.stopPropagation());
                this.brightnessBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.brightnessToggle) {
                this.brightnessToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.brightnessEnabled = !!this.brightnessToggle.checked;
                    if (this.brightnessEnabled && Math.round(this.brightnessValue * 100) === 100) {
                        this.brightnessValue = 1.25;
                    }
                    this.applyBrightnessFilter();
                    const pct = Math.round(this.brightnessValue * 100);
                    this.showHUD(this.brightnessEnabled ? `Brightness: ${pct}%` : "Brightness: OFF");
                });
            }
            if (this.brightnessSlider) {
                const onBrightnessSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const pct = parseInt(this.brightnessSlider.value, 10);
                    if (!isNaN(pct)) {
                        const clamped = Math.max(50, Math.min(200, pct));
                        this.brightnessValue = clamped / 100;
                        this.brightnessEnabled = clamped !== 100;
                        this.applyBrightnessFilter();
                    }
                };
                this.brightnessSlider.addEventListener("input", onBrightnessSliderUpdate);
                this.brightnessSlider.addEventListener("change", e => {
                    onBrightnessSliderUpdate(e);
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.brightnessSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.brightnessSlider.addEventListener("pointerup", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.brightnessSlider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                this.brightnessSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.brightnessSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.brightnessSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.brightnessReadout) {
                this.brightnessReadout.addEventListener("click", e => {
                    e.stopPropagation();
                    this.brightnessValue = 1;
                    this.applyBrightnessFilter();
                    this.showHUD("Brightness: 100%");
                });
            }
            const onBrightnessEnter = () => {
                this.isBrightnessHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onBrightnessLeave = () => {
                this.isBrightnessHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isBrightnessBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.brightnessBar) {
                this.brightnessBar.addEventListener("pointerenter", onBrightnessEnter);
                this.brightnessBar.addEventListener("pointerleave", onBrightnessLeave);
                this.brightnessBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.rotateBar) {
                this.rotateBar.addEventListener("click", e => e.stopPropagation());
                this.rotateBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.rotateToggle) {
                this.rotateToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    if (this.rotateToggle.checked) {
                        this.rotateEnabled = true;
                        if (this._rotateDeg % 360 === 0) {
                            this._rotateDeg = 90;
                        }
                        this.applyVideoTransform();
                        this.updateRotateUI();
                        this.showHUD(`Rotate: ${this._rotateDeg}°`);
                    } else {
                        this.rotateEnabled = false;
                        this.applyVideoTransform();
                        this.updateRotateUI();
                        this.showHUD("Rotate: OFF");
                    }
                });
            }
            if (this.rotate90Btn) {
                this.rotate90Btn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.rotateVideo(90);
                });
            }
            if (this.rotate180Btn) {
                this.rotate180Btn.addEventListener("click", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.rotateVideo(180);
                });
            }
            if (this.rotateSlider) {
                const onRotateSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const deg = parseInt(this.rotateSlider.value, 10);
                    if (!isNaN(deg)) {
                        const clamped = Math.max(0, Math.min(360, deg));
                        this._rotateDeg = clamped;
                        this.rotateEnabled = clamped !== 0 && clamped !== 360;
                        this.applyVideoTransform();
                        this.updateRotateUI();
                    }
                };
                this.rotateSlider.addEventListener("input", onRotateSliderUpdate);
                this.rotateSlider.addEventListener("change", onRotateSliderUpdate);
                this.rotateSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                const endRotateDrag = () => {
                    if (this.isSliderDragging) {
                        this.isSliderDragging = false;
                        try {
                            this.rotateSlider.blur();
                        } catch (e) {}
                        if (this.isRotateBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                            if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                        }
                    }
                };
                this.rotateSlider.addEventListener("pointerup", endRotateDrag);
                this.rotateSlider.addEventListener("pointercancel", endRotateDrag);
                this.rotateSlider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                this.rotateSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (this.isRotateBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.rotateSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.rotateSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.rotateReadout) {
                this.rotateReadout.addEventListener("click", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.resetRotate();
                });
                this.rotateReadout.addEventListener("keydown", e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        this.clearOverlaysAutoMinimizeTimer();
                        this.resetRotate();
                    }
                });
            }
            const onRotateEnter = () => {
                this.isRotateHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onRotateLeave = () => {
                this.isRotateHovering = false;
                if (this.isHovered) this.scheduleButtonsAutoHide();
                if (this.isRotateBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                }
            };
            if (this.rotateBar) {
                this.rotateBar.addEventListener("pointerenter", onRotateEnter);
                this.rotateBar.addEventListener("pointerleave", onRotateLeave);
                this.rotateBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.zoomBar) {
                this.zoomBar.addEventListener("click", e => e.stopPropagation());
                this.zoomBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.zoomToggle) {
                this.zoomToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    if (this.zoomToggle.checked) {
                        this.setZoomLevel(this._lastZoomLevel > 1.05 ? this._lastZoomLevel : 1.5, true);
                    } else {
                        this.resetZoomAndPan(true);
                    }
                });
            }
            if (this.zoomSlider) {
                const onZoomSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const pct = parseInt(this.zoomSlider.value, 10);
                    if (!isNaN(pct)) {
                        this.setZoomLevel(Math.max(1, Math.min(4, pct / 100)), false);
                    }
                };
                this.zoomSlider.addEventListener("input", onZoomSliderUpdate);
                this.zoomSlider.addEventListener("change", onZoomSliderUpdate);
                this.zoomSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                const endZoomDrag = () => {
                    if (this.isSliderDragging) {
                        this.isSliderDragging = false;
                        try {
                            this.zoomSlider.blur();
                        } catch (e) {}
                        if (this.isZoomBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                            if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                        }
                    }
                };
                this.zoomSlider.addEventListener("pointerup", endZoomDrag);
                this.zoomSlider.addEventListener("pointercancel", endZoomDrag);
                this.zoomSlider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                this.zoomSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (this.isZoomBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.zoomSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.zoomSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.zoomReadout) {
                this.zoomReadout.addEventListener("click", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.resetZoomAndPan(true);
                });
                this.zoomReadout.addEventListener("keydown", e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        this.clearOverlaysAutoMinimizeTimer();
                        this.resetZoomAndPan(true);
                    }
                });
            }
            const onZoomEnter = () => {
                this.isZoomHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onZoomLeave = () => {
                this.isZoomHovering = false;
                if (this.isHovered) this.scheduleButtonsAutoHide();
                if (this.isZoomBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) this.scheduleOverlaysAutoMinimize();
                }
            };
            if (this.zoomBar) {
                this.zoomBar.addEventListener("pointerenter", onZoomEnter);
                this.zoomBar.addEventListener("pointerleave", onZoomLeave);
                this.zoomBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            if (this.cinemaBar) {
                this.cinemaBar.addEventListener("click", e => e.stopPropagation());
                this.cinemaBar.addEventListener("pointerdown", e => e.stopPropagation());
            }
            if (this.cinemaToggle) {
                this.cinemaToggle.addEventListener("change", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    this.cinemaEnabled = !!this.cinemaToggle.checked;
                    this.applyCinemaMode();
                    const pct = Math.round(this.cinemaOpacity * 100);
                    this.showHUD(this.cinemaEnabled ? `Cinema Mode: ${pct}%` : "Cinema Mode: OFF");
                });
            }
            if (this.cinemaSlider) {
                const onCinemaSliderUpdate = e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                    const pct = parseInt(this.cinemaSlider.value, 10);
                    if (!isNaN(pct)) {
                        this.cinemaOpacity = Math.max(.2, Math.min(.95, pct / 100));
                        this.cinemaEnabled = true;
                        this.applyCinemaMode();
                    }
                };
                this.cinemaSlider.addEventListener("input", onCinemaSliderUpdate);
                this.cinemaSlider.addEventListener("change", e => {
                    onCinemaSliderUpdate(e);
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.cinemaSlider.addEventListener("pointerdown", e => {
                    e.stopPropagation();
                    this.isSliderDragging = true;
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.cinemaSlider.addEventListener("pointerup", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.cinemaSlider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                this.cinemaSlider.addEventListener("blur", () => {
                    this.isSliderDragging = false;
                    if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                });
                this.cinemaSlider.addEventListener("keydown", e => {
                    e.stopPropagation();
                    this.clearOverlaysAutoMinimizeTimer();
                });
                this.cinemaSlider.addEventListener("keyup", e => e.stopPropagation());
            }
            if (this.cinemaReadout) {
                this.cinemaReadout.addEventListener("click", e => {
                    e.stopPropagation();
                    this.cinemaOpacity = .85;
                    this.applyCinemaMode();
                    this.showHUD("Cinema Mode: 85%");
                });
            }
            const onCinemaEnter = () => {
                this.isCinemaHovering = true;
                this.isSubControlsHovered = true;
                this.isPointerOverController = true;
                this.clearButtonsAutoHide();
                this.setHovered(true);
                activeHoveredCtrl = this;
                lastHoveredCtrl = this;
                this.clearOverlaysAutoMinimizeTimer();
            };
            const onCinemaLeave = () => {
                this.isCinemaHovering = false;
                if (this.isHovered) {
                    this.scheduleButtonsAutoHide();
                }
                if (this.isCinemaBarOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                    if (currentConfig.autoMinimize) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                }
            };
            if (this.cinemaBar) {
                this.cinemaBar.addEventListener("pointerenter", onCinemaEnter);
                this.cinemaBar.addEventListener("pointerleave", onCinemaLeave);
                this.cinemaBar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            }
            EXTRA_FILTER_SPECS.forEach(spec => {
                const st = this.extraFilters[spec.id];
                if (!st || !st.bar) return;
                st.bar.addEventListener("click", e => e.stopPropagation());
                st.bar.addEventListener("pointerdown", e => e.stopPropagation());
                if (st.toggle) {
                    st.toggle.addEventListener("change", e => {
                        e.stopPropagation();
                        this.clearOverlaysAutoMinimizeTimer();
                        st.enabled = !!st.toggle.checked;
                        if (st.enabled && spec.isNeutral && spec.isNeutral(st.value)) {
                            st.value = spec.defaultVal;
                        }
                        this.applyExtraFilter(spec.id);
                        this.showHUD(st.enabled ? `${spec.label}: ${st.value}${spec.unit}` : `${spec.label}: OFF`);
                    });
                }
                if (st.slider) {
                    const onFilterSliderUpdate = e => {
                        e.stopPropagation();
                        this.clearOverlaysAutoMinimizeTimer();
                        const val = parseFloat(st.slider.value);
                        if (!isNaN(val)) {
                            st.value = Math.max(spec.min, Math.min(spec.max, val));
                            st.enabled = !(spec.isNeutral && spec.isNeutral(st.value));
                            this.applyExtraFilter(spec.id);
                        }
                    };
                    st.slider.addEventListener("input", onFilterSliderUpdate);
                    st.slider.addEventListener("change", e => {
                        onFilterSliderUpdate(e);
                        this.isSliderDragging = false;
                        if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                            this.scheduleOverlaysAutoMinimize();
                        }
                    });
                    st.slider.addEventListener("pointerdown", e => {
                        e.stopPropagation();
                        this.isSliderDragging = true;
                        this.clearOverlaysAutoMinimizeTimer();
                    });
                    st.slider.addEventListener("pointerup", () => {
                        this.isSliderDragging = false;
                        if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                            this.scheduleOverlaysAutoMinimize();
                        }
                    });
                    st.slider.addEventListener("focus", () => this.clearOverlaysAutoMinimizeTimer());
                    st.slider.addEventListener("blur", () => {
                        this.isSliderDragging = false;
                        if (!this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                            this.scheduleOverlaysAutoMinimize();
                        }
                    });
                    st.slider.addEventListener("keydown", e => {
                        e.stopPropagation();
                        this.clearOverlaysAutoMinimizeTimer();
                    });
                    st.slider.addEventListener("keyup", e => e.stopPropagation());
                }
                if (st.readout) {
                    st.readout.addEventListener("click", e => {
                        e.stopPropagation();
                        st.value = spec.resetVal;
                        this.applyExtraFilter(spec.id);
                        this.showHUD(`${spec.label}: ${spec.resetVal}${spec.unit}`);
                    });
                }
                const onEnter = () => {
                    st.isHovering = true;
                    this.isSubControlsHovered = true;
                    this.isPointerOverController = true;
                    this.clearButtonsAutoHide();
                    this.setHovered(true);
                    activeHoveredCtrl = this;
                    lastHoveredCtrl = this;
                    this.clearOverlaysAutoMinimizeTimer();
                };
                const onLeave = () => {
                    st.isHovering = false;
                    if (this.isHovered) {
                        this.scheduleButtonsAutoHide();
                    }
                    if (st.isOpen && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused() && !this.isSliderDragging) {
                        if (currentConfig.autoMinimize) {
                            this.scheduleOverlaysAutoMinimize();
                        }
                    }
                };
                st.bar.addEventListener("pointerenter", onEnter);
                st.bar.addEventListener("pointerleave", onLeave);
                st.bar.addEventListener("pointermove", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
            });
            this.initDragging();
        }
        initDragging() {
            let startX, startY, initX, initY;
            let headX = 0, headY = 0;
            let dragScale = 1;
            let snakeSegments = [];
            let snakeRafId = null;
            let snakeSnapTimer = null;
            let snakeActive = false;
            let snakeLastTime = 0;
            const clearSnakeImmediate = () => {
                if (snakeRafId) {
                    cancelAnimationFrame(snakeRafId);
                    snakeRafId = null;
                }
                if (snakeSnapTimer) {
                    clearTimeout(snakeSnapTimer);
                    snakeSnapTimer = null;
                }
                snakeSegments.forEach(seg => {
                    if (seg && seg.el) {
                        seg.el.style.transition = "";
                        seg.el.style.transform = "";
                        seg.el.style.willChange = "";
                    }
                });
                snakeSegments = [];
                snakeActive = false;
            };
            const startSnakeTrail = () => {
                if (snakeActive || !this.isSubControlsVisible || !this.subControlsContainer) return;
                if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                const children = Array.from(this.subControlsContainer.children || []);
                if (children.length === 0) return;
                if (snakeRafId) {
                    cancelAnimationFrame(snakeRafId);
                    snakeRafId = null;
                }
                const headRect = this.minBubble ? this.minBubble.getBoundingClientRect() : this.container.getBoundingClientRect();
                const headCenterY = headRect.top + headRect.height / 2;
                snakeSegments = [];
                let prevRestY = 0;
                for (let i = 0; i < children.length; i++) {
                    const el = children[i];
                    el.style.transition = "none";
                    el.style.transform = "";
                    el.style.willChange = "transform";
                    const r = el.getBoundingClientRect();
                    const restY = r.top + r.height / 2 - headCenterY;
                    const chainLen = Math.max(18 * dragScale, i === 0 ? restY : restY - prevRestY);
                    prevRestY = restY;
                    snakeSegments.push({
                        el: el,
                        x: headX,
                        y: headY + restY,
                        vx: 0,
                        vy: 0,
                        restY: restY,
                        chainLen: chainLen
                    });
                }
                snakeActive = true;
                snakeLastTime = performance.now();
                const stepSnake = now => {
                    if (!snakeActive || snakeSegments.length === 0) return;
                    const dt = Math.min(.032, Math.max(.004, (now - snakeLastTime) / 1e3));
                    snakeLastTime = now;
                    let allSettled = !this.isDragging;
                    for (let i = 0; i < snakeSegments.length; i++) {
                        const seg = snakeSegments[i];
                        const prevX = i === 0 ? headX : snakeSegments[i - 1].x;
                        const prevY = i === 0 ? headY : snakeSegments[i - 1].y;
                        const restTargetX = prevX;
                        const restTargetY = prevY + seg.chainLen;
                        const stiffness = Math.max(100, 185 - i * 13);
                        const damping = this.isDragging ? 14 : 15.5;
                        const ax = (restTargetX - seg.x) * stiffness - seg.vx * damping;
                        const ay = (restTargetY - seg.y) * stiffness - seg.vy * damping;
                        seg.vx += ax * dt;
                        seg.vy += ay * dt;
                        seg.x += seg.vx * dt;
                        seg.y += seg.vy * dt;
                        const dx = seg.x - prevX;
                        const dy = seg.y - prevY;
                        const dist = Math.hypot(dx, dy);
                        const maxDist = seg.chainLen * 1.4;
                        if (dist > maxDist && dist > .001) {
                            const excess = (dist - maxDist) * .65;
                            const nx = dx / dist;
                            const ny = dy / dist;
                            seg.x -= nx * excess;
                            seg.y -= ny * excess;
                            const radialVel = seg.vx * nx + seg.vy * ny;
                            if (radialVel > 0) {
                                seg.vx -= nx * radialVel * .5;
                                seg.vy -= ny * radialVel * .5;
                            }
                        }
                        const ox = (seg.x - headX) / dragScale;
                        const oy = (seg.y - (headY + seg.restY)) / dragScale;
                        seg.el.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
                        if (allSettled) {
                            if (Math.abs(ox) > .35 || Math.abs(oy) > .35 || Math.abs(seg.vx) > 2.5 || Math.abs(seg.vy) > 2.5) {
                                allSettled = false;
                            }
                        }
                    }
                    if (allSettled) {
                        clearSnakeImmediate();
                        return;
                    }
                    snakeRafId = requestAnimationFrame(stepSnake);
                };
                snakeRafId = requestAnimationFrame(stepSnake);
            };
            const snapSnakeBack = () => {};
            let dragBounds = null;
            let dragMoveRaf = 0;
            let pendingDragX = 0;
            let pendingDragY = 0;
            let lastFlyoutSide = "";
            const flushDragPosition = () => {
                dragMoveRaf = 0;
                if (!this.isDragging || !dragBounds || !this.container) return;
                const newX = pendingDragX;
                const newY = pendingDragY;
                this.container.style.left = `${newX}px`;
                this.container.style.top = `${newY}px`;
                const {pad: pad, contW: contW, flyoutEstWidth: flyoutEstWidth} = dragBounds;
                let nextSide = "";
                if (newX + pad + flyoutEstWidth > contW && newX >= flyoutEstWidth) {
                    nextSide = "left";
                } else if (newX < flyoutEstWidth && contW - (newX + pad) >= flyoutEstWidth) {
                    nextSide = "right";
                }
                if (nextSide !== lastFlyoutSide) {
                    lastFlyoutSide = nextSide;
                    this.container.classList.toggle("flyout-left", nextSide === "left");
                    this.container.classList.toggle("flyout-right", nextSide === "right");
                }
            };
            const onPointerMove = e => {
                if (!this.isDragging || !dragBounds) return;
                if (e.pointerType === "mouse" && e.buttons === 0) {
                    stopDrag();
                    return;
                }
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                    if (!this.didDrag) setGlobalDragCursor(true);
                    this.didDrag = true;
                    if (e.cancelable) e.preventDefault();
                    if (!snakeActive) {
                        startSnakeTrail();
                    }
                }
                const {minX: minX, maxX: maxX, minY: minY, maxY: maxY, hasVideoBounds: hasVideoBounds, vLeft: vLeft, vTop: vTop, isVideoFs: isVideoFs} = dragBounds;
                const newX = Math.max(minX, Math.min(maxX, initX + dx));
                const newY = Math.max(minY, Math.min(maxY, initY + dy));
                headX = newX;
                headY = newY;
                pendingDragX = newX;
                pendingDragY = newY;
                this._customPositionWasSetInFs = isVideoFs;
                this.customPosition = hasVideoBounds ? {
                    x: newX,
                    y: newY,
                    relX: newX - vLeft,
                    relY: newY - vTop
                } : {
                    x: newX,
                    y: newY
                };
                if (!dragMoveRaf) {
                    dragMoveRaf = requestAnimationFrame(flushDragPosition);
                }
            };
            const stopDrag = () => {
                if (dragMoveRaf) {
                    cancelAnimationFrame(dragMoveRaf);
                    dragMoveRaf = 0;
                    if (this.isDragging && dragBounds) flushDragPosition();
                }
                dragBounds = null;
                this.isDragging = false;
                setGlobalDragCursor(false);
                if (this.container) {
                    this.container.classList.remove("dragging");
                }
                snapSnakeBack();
                window.removeEventListener("pointermove", onPointerMove);
                window.removeEventListener("pointerup", stopDrag);
                window.removeEventListener("pointercancel", stopDrag);
                window.removeEventListener("blur", stopDrag);
                this._cleanupDragListeners = null;
                setTimeout(() => {
                    this.didDrag = false;
                }, 120);
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                const inFs = !!(this._isPageFullscreen || isVideoInFullscreen(this.video, fsEl));
                if (inFs) {
                    this.setHovered(true);
                    activeHoveredCtrl = this;
                    lastHoveredCtrl = this;
                    if (this.container) {
                        this.container.classList.remove("hover-hidden");
                        this.container.classList.remove("hidden");
                        this.container.style.display = "";
                    }
                } else if (this.container && !this.isHovered && !this.isHovering) {
                    this.container.classList.add("hover-hidden");
                }
            };
            const onPointerDown = e => {
                if (e.button !== undefined && e.button !== 0) return;
                if (e.target.closest(".omni-sub-btn") || e.target.closest(".omni-loop-input") || e.target.closest(".omni-loop-switch") || e.target.closest(".omni-loop-bar") || e.target.closest(".omni-speed-bar") || e.target.closest(".omni-volume-bar") || e.target.closest(".omni-contrast-bar") || e.target.closest(".omni-brightness-bar") || e.target.closest(".omni-cinema-bar") || e.target.closest(".omni-rotate-bar") || e.target.closest(".omni-zoom-bar") || e.target.closest(".omni-filter-bar")) return;
                if (e.cancelable) e.preventDefault();
                e.stopPropagation();
                if (typeof unhideCursor === "function") unhideCursor();
                if (typeof this._cleanupDragListeners === "function") {
                    this._cleanupDragListeners();
                    this._cleanupDragListeners = null;
                }
                if (snakeSnapTimer || snakeRafId) {
                    clearSnakeImmediate();
                }
                this.didDrag = false;
                this.isDragging = true;
                this.container.classList.add("dragging");
                startX = e.clientX;
                startY = e.clientY;
                dragScale = parseFloat(currentConfig.overlaySize) || 1;
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                const isHostInFsEl = !!(fsEl && fsEl !== this.video && fsEl !== document.documentElement && this.host && (this.host.parentNode === fsEl || fsEl && fsEl.shadowRoot && this.host.parentNode === fsEl.shadowRoot));
                const fsRect = isHostInFsEl ? fsEl.getBoundingClientRect() : {
                    left: 0,
                    top: 0
                };
                const contW = isHostInFsEl ? fsEl.clientWidth || window.innerWidth : window.innerWidth;
                const contH = isHostInFsEl ? fsEl.clientHeight || window.innerHeight : window.innerHeight;
                const pad = Math.round(40 * dragScale);
                const ctrlSize = Math.round(32 * dragScale);
                let minX = 10;
                let maxX = Math.max(minX, contW - pad);
                let minY = 10;
                let maxY = Math.max(minY, contH - pad);
                const vRect = this.video ? getVisibleVideoRect(this.video) : null;
                let hasVideoBounds = false;
                let vLeft = 0;
                let vTop = 0;
                if (vRect && vRect.width > 0 && vRect.height > 0) {
                    hasVideoBounds = true;
                    vLeft = vRect.left - fsRect.left;
                    vTop = vRect.top - fsRect.top;
                    const vRight = vRect.right - fsRect.left;
                    const vBottom = vRect.bottom - fsRect.top;
                    minX = Math.max(0, vLeft);
                    maxX = Math.max(minX, Math.min(contW - ctrlSize, vRight - ctrlSize));
                    minY = Math.max(0, vTop);
                    maxY = Math.max(minY, Math.min(contH - ctrlSize, vBottom - ctrlSize));
                }
                dragBounds = {
                    pad: pad,
                    contW: contW,
                    flyoutEstWidth: Math.round(230 * dragScale),
                    minX: minX,
                    maxX: maxX,
                    minY: minY,
                    maxY: maxY,
                    hasVideoBounds: hasVideoBounds,
                    vLeft: vLeft,
                    vTop: vTop,
                    isVideoFs: isVideoInFullscreen(this.video, fsEl)
                };
                lastFlyoutSide = this.container.classList.contains("flyout-left") ? "left" : this.container.classList.contains("flyout-right") ? "right" : "";
                this.container.style.right = "auto";
                this.container.style.bottom = "auto";
                const rect = this.container.getBoundingClientRect();
                initX = rect.left - fsRect.left;
                initY = rect.top - fsRect.top;
                headX = initX;
                headY = initY;
                pendingDragX = initX;
                pendingDragY = initY;
                window.addEventListener("pointermove", onPointerMove);
                window.addEventListener("pointerup", stopDrag);
                window.addEventListener("pointercancel", stopDrag);
                window.addEventListener("blur", stopDrag);
                this._cleanupDragListeners = () => {
                    if (dragMoveRaf) {
                        cancelAnimationFrame(dragMoveRaf);
                        dragMoveRaf = 0;
                    }
                    dragBounds = null;
                    this.isDragging = false;
                    setGlobalDragCursor(false);
                    clearSnakeImmediate();
                    if (this.container) {
                        this.container.classList.remove("dragging");
                    }
                    window.removeEventListener("pointermove", onPointerMove);
                    window.removeEventListener("pointerup", stopDrag);
                    window.removeEventListener("pointercancel", stopDrag);
                    window.removeEventListener("blur", stopDrag);
                };
            };
            this.minBubble.draggable = false;
            this.minBubble.addEventListener("dragstart", ev => {
                ev.preventDefault();
                ev.stopPropagation();
            });
            this._boundMinBubblePointerDown = onPointerDown;
            this.minBubble.addEventListener("pointerdown", onPointerDown);
        }
        onFullscreenChange() {
            this.invalidateFullscreenCache();
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (!fsEl && this._isPageFullscreen) {
                this._enteredWithNativeFs = false;
                this.exitForcedFullscreen();
                return;
            }
            const isFsNow = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
            if (!isFsNow) {
                this.restorePreFullscreenControlsState();
            } else {
                if (this.isDragging || typeof this._cleanupDragListeners === "function") {
                    if (typeof this._cleanupDragListeners === "function") {
                        this._cleanupDragListeners();
                        this._cleanupDragListeners = null;
                    }
                    this.isDragging = false;
                    this.didDrag = false;
                    this.customPosition = null;
                    this._customPositionWasSetInFs = false;
                    if (this.container) {
                        this.container.classList.remove("dragging", "hover-hidden", "hidden");
                        this.container.style.display = "";
                    }
                    this.setHovered(true);
                    activeHoveredCtrl = this;
                    lastHoveredCtrl = this;
                }
                this.savePreFullscreenControlsState();
                const hasNativeControls = typeof this.hasNativePlayerControls === "function" && this.hasNativePlayerControls();
                if (!hasNativeControls) {
                    this.isControlsForced = true;
                    if (this.controlsBar) {
                        this.controlsBar.classList.remove("hidden");
                        this.controlsBar.classList.remove("hover-hidden");
                        this.updateControlsBarState();
                        if (currentConfig.autoHideButtons !== false) {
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
                            this.updateControlsBarState();
                        }
                        if (typeof this.updateProgressBarButtonState === "function") {
                            this.updateProgressBarButtonState();
                        }
                    }
                }
                if (this._isPageFullscreen && this._fsSavedScroll) {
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
            }
            this.attachHost();
            this.updatePosition();
            this.updateControlsBarState(true);
            if (this._fsRafId) {
                cancelAnimationFrame(this._fsRafId);
                this._fsRafId = null;
            }
            const startTime = performance.now();
            const duration = 200;
            const step = () => {
                this.updatePosition();
                if (performance.now() - startTime < duration) {
                    this._fsRafId = requestAnimationFrame(step);
                } else {
                    this.updatePosition();
                    this._fsRafId = null;
                }
            };
            this._fsRafId = requestAnimationFrame(step);
        }
        updatePosition(precomputedRect = null, precomputedFsRect = null, options = {}) {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            const isFs = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
            const fsRect = precomputedFsRect || (isFs && fsEl !== this.video && fsEl !== document.documentElement && this.host && (this.host.parentNode === fsEl || fsEl && fsEl.shadowRoot && this.host.parentNode === fsEl.shadowRoot) ? fsEl.getBoundingClientRect() : {
                left: 0,
                top: 0,
                width: window.innerWidth,
                height: window.innerHeight
            });
            const rect = precomputedRect || getVisibleVideoRect(this.video);
            if (this.host && !this.host.isConnected && !this._isAmbientClone) {
                this.attachHost();
            }
            this.applyHostStyles();
            const scale = currentConfig.overlaySize || 1;
            const margin = 16;
            let mainLeft = 0;
            let mainTop = 0;
            const userScale = parseFloat(currentConfig.overlaySize) || 1;
            const numSubBtns = this.subControlsContainer && this.isSubControlsVisible ? this.subControlsContainer.children.length : 0;
            const unscaledContainerHeight = this.isSubControlsVisible && numSubBtns > 0 ? 32 + numSubBtns * 34 + 6 : 32;
            if (this.customPosition && (!isFs || this._customPositionWasSetInFs)) {
                if (!rect || rect.width < 50 || rect.height < 50 || !this.video.isConnected) {
                    this.container.style.display = "none";
                } else {
                    this.container.style.display = "";
                    const vLeft = rect.left - fsRect.left;
                    const vTop = rect.top - fsRect.top;
                    const vRight = rect.right - fsRect.left;
                    const vBottom = rect.bottom - fsRect.top;
                    const ctrlSize = Math.round(32 * userScale);
                    if (this.customPosition.relX !== undefined && this.customPosition.relY !== undefined) {
                        const minX = vLeft;
                        const maxX = Math.max(minX, vRight - ctrlSize);
                        const minY = vTop;
                        const maxY = Math.max(minY, vBottom - ctrlSize);
                        mainLeft = Math.max(minX, Math.min(maxX, vLeft + this.customPosition.relX));
                        mainTop = Math.max(minY, Math.min(maxY, vTop + this.customPosition.relY));
                    } else {
                        mainLeft = this.customPosition.x;
                        mainTop = this.customPosition.y;
                    }
                    this.container.style.left = `${mainLeft}px`;
                    this.container.style.top = `${mainTop}px`;
                    const overlayScale = parseFloat(currentConfig.overlaySize) || 1;
                    const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
                    const isBarActive = activeControls.includes("progressBar") || this.isControlsForced !== false && isControlsForcedGlobal !== false || this.controlsBar && !this.controlsBar.classList.contains("hidden");
                    const barActualHeight = (isFs ? 48 : 30) * overlayScale;
                    const barTop = vBottom - (isFs ? 18 : 10) - barActualHeight;
                    const bottomLimit = isBarActive ? barTop - 8 : vBottom - 8;
                    const maxAvailHeight = Math.max(32, bottomLimit - mainTop);
                    const neededHeight = unscaledContainerHeight * userScale;
                    let effectiveContainerScale = userScale;
                    if (neededHeight > maxAvailHeight && unscaledContainerHeight > 0) {
                        const squishScale = maxAvailHeight / unscaledContainerHeight;
                        effectiveContainerScale = Math.max(.4, Math.min(userScale, squishScale));
                    }
                    if (this.container && this.container.style) {
                        this.container.style.setProperty("--omni-scale", effectiveContainerScale);
                    }
                }
            } else {
                if (!rect || rect.width < 50 || rect.height < 50 || !this.video.isConnected) {
                    this.container.style.display = "none";
                } else {
                    this.container.style.display = "";
                    const vLeft = rect.left - fsRect.left;
                    const vTop = rect.top - fsRect.top;
                    const vRight = rect.right - fsRect.left;
                    const vBottom = rect.bottom - fsRect.top;
                    const vHeight = rect.height;
                    const contWidth = fsRect.width || window.innerWidth;
                    const contHeight = fsRect.height || window.innerHeight;
                    const topMargin = vHeight < 360 ? Math.max(8, Math.min(16, vHeight * .04)) : 16;
                    const targetY = Math.max(8, Math.min(vTop + topMargin, contHeight - 40));
                    const overlayScale = parseFloat(currentConfig.overlaySize) || 1;
                    const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
                    const isBarActive = activeControls.includes("progressBar") || this.isControlsForced !== false && isControlsForcedGlobal !== false || this.controlsBar && !this.controlsBar.classList.contains("hidden");
                    const barActualHeight = (isFs ? 48 : 30) * overlayScale;
                    const barTop = vBottom - (isFs ? 18 : 10) - barActualHeight;
                    const bottomLimit = isBarActive ? barTop - 8 : vBottom - 8;
                    const maxAvailHeight = Math.max(32, bottomLimit - targetY);
                    const neededHeight = unscaledContainerHeight * userScale;
                    let effectiveContainerScale = userScale;
                    if (neededHeight > maxAvailHeight && unscaledContainerHeight > 0) {
                        const squishScale = maxAvailHeight / unscaledContainerHeight;
                        effectiveContainerScale = Math.max(.4, Math.min(userScale, squishScale));
                    }
                    if (this.container && this.container.style) {
                        this.container.style.setProperty("--omni-scale", effectiveContainerScale);
                    }
                    const baseBtnWidth = 32;
                    let targetX;
                    if (currentConfig.controllerPosition === "topRight") {
                        targetX = vRight - baseBtnWidth - topMargin;
                    } else {
                        targetX = vLeft + topMargin;
                    }
                    targetX = Math.max(8, Math.min(targetX, contWidth - baseBtnWidth - 8));
                    mainLeft = targetX;
                    mainTop = targetY;
                    this.container.style.left = `${targetX}px`;
                    this.container.style.top = `${targetY}px`;
                }
            }
            if (this.controlsBar) {
                let vRect = null;
                try {
                    vRect = rect || (this.video ? this.video.getBoundingClientRect() : null);
                } catch (e) {}
                const contW = fsRect.width || window.innerWidth;
                const contH = fsRect.height || window.innerHeight;
                const isTooSmallOrOffscreen = !vRect || vRect.width < 120 || vRect.height < 60 || !this.video.isConnected || !isFs && (vRect.bottom < 40 || vRect.top > contH - 20);
                if (isTooSmallOrOffscreen) {
                    this.controlsBar.style.display = "none";
                } else {
                    this.controlsBar.style.display = "";
                    this.controlsBar.classList.toggle("is-fullscreen", isFs);
                    const vLeft = vRect.left - fsRect.left;
                    const vBottom = vRect.bottom - fsRect.top;
                    const vRight = vRect.right - fsRect.left;
                    const vWidth = vRect.width;
                    if (isFs) {
                        const fsBarHeight = 48;
                        const fsMarginX = Math.max(16, Math.min(32, Math.round(contW * .02)));
                        const fsMarginBottom = 18;
                        const targetW = Math.max(vWidth, contW);
                        const fullW = Math.max(200, targetW - fsMarginX * 2);
                        let left = fsMarginX;
                        let top = contH - fsBarHeight - fsMarginBottom;
                        if (left < 0) left = 0;
                        if (left + fullW > contW) {
                            left = Math.max(0, (contW - fullW) / 2);
                        }
                        if (top + fsBarHeight > contH - 8) {
                            top = Math.max(0, contH - fsBarHeight - 8);
                        }
                        this.controlsBar.style.left = `${Math.round(left)}px`;
                        this.controlsBar.style.top = `${Math.round(top)}px`;
                        this.controlsBar.style.width = `${Math.round(fullW)}px`;
                        this.updateControlsBarResponsive(fullW);
                    } else {
                        const barHeight = 30;
                        const isInstagram = window.location.hostname.includes("instagram.com") || isDomainControlsForced();
                        const marginR = isInstagram ? 54 : 20;
                        const marginL = 10;
                        const scale = parseFloat(currentConfig.overlaySize) || 1;
                        const availWidth = Math.max(140, vWidth - marginL - marginR);
                        const maxAllowed = scale > 1 ? availWidth / scale : availWidth;
                        const maxW = Math.max(140, Math.min(maxAllowed, Math.max(140, contW - marginL - marginR), 600));
                        let left;
                        if (vWidth <= 720 || isInstagram) {
                            left = vLeft + marginL;
                        } else {
                            left = Math.max(vLeft + marginL, vLeft + (vWidth - maxW) / 2);
                            if (left + maxW > vRight - marginR) {
                                left = Math.max(vLeft + marginL, vRight - marginR - maxW);
                            }
                        }
                        const barTop = Math.max(4, Math.min(vBottom - barHeight - 10, contH - barHeight - 8));
                        const clampedLeft = Math.max(4, Math.min(contW - maxW - 4, left));
                        const top = barTop;
                        this.controlsBar.style.left = `${clampedLeft}px`;
                        this.controlsBar.style.top = `${top}px`;
                        this.controlsBar.style.width = `${maxW}px`;
                        this.updateControlsBarResponsive(maxW);
                    }
                }
            }
            if (currentConfig.controllerPosition === "topRight") {
                this.container.classList.add("position-top-right");
                this.container.classList.remove("position-top-left");
            } else {
                this.container.classList.add("position-top-left");
                this.container.classList.remove("position-top-right");
            }
            const contWidth = fsRect.width || window.innerWidth;
            const flyoutEstWidth = Math.round(230 * userScale);
            const btnWidth = Math.round(36 * userScale);
            if (mainLeft + btnWidth + flyoutEstWidth > contWidth && mainLeft >= flyoutEstWidth) {
                this.container.classList.add("flyout-left");
                this.container.classList.remove("flyout-right");
            } else if (mainLeft < flyoutEstWidth && contWidth - (mainLeft + btnWidth) >= flyoutEstWidth) {
                this.container.classList.add("flyout-right");
                this.container.classList.remove("flyout-left");
            } else {
                this.container.classList.remove("flyout-left");
                this.container.classList.remove("flyout-right");
            }
            if (this.cinemaEnabled) {
                updateCinemaBackdrop(this);
            }
            if (this.hud && this.hud.classList.contains("active")) {
                this.updateHUDPosition(rect, fsRect);
            }
        }
        resetPosition() {
            this.customPosition = null;
            if (this.container) {
                this.container.classList.remove("flyout-left", "flyout-right");
            }
            this.updatePosition();
            this.showHUD("Position Reset");
        }
        updateState() {
            const isLoopActive = this.isLoopActive();
            if (this.loopBtn) {
                this.loopBtn.classList.toggle("is-looping", isLoopActive);
            }
            if (this.subButtons && this.subButtons["loop"]) {
                this.subButtons["loop"].classList.toggle("is-looping", isLoopActive);
            }
            if (this.loopToggle) {
                this.loopToggle.checked = isLoopActive;
            }
            const isPoppedOut = !!(document.pictureInPictureElement && document.pictureInPictureElement === this.video || this.video && this.video.webkitPresentationMode === "picture-in-picture");
            if (this.pipBtn) {
                this.pipBtn.classList.toggle("is-active", isPoppedOut);
            }
            if (this.subButtons && this.subButtons["pip"]) {
                this.subButtons["pip"].classList.toggle("is-active", isPoppedOut);
            }
            this.updateSpeedUI();
            this.updateVolumeUI();
            if (this.updateControlsBarState) {
                this.updateControlsBarState();
            }
            this.minBubble.style.display = "flex";
            this.container.classList.remove("is-expanded");
            this.container.classList.add("is-minimized");
        }
        hide() {
            if (hideRestoreTimer) {
                clearTimeout(hideRestoreTimer);
                hideRestoreTimer = null;
            }
            this.closeAllOverlays();
            this.setSubControlsVisible(false);
            this.container.classList.add("hidden");
            isGloballyHidden = true;
            if (activeHoveredCtrl) {
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            activeControllers.forEach(ctrl => {
                if (typeof ctrl.closeAllOverlays === "function") ctrl.closeAllOverlays();
                if (typeof ctrl.setSubControlsVisible === "function") ctrl.setSubControlsVisible(false);
                ctrl.updateVisibility();
            });
            this.showHUD("Controls Hidden");
            const duration = parseFloat(currentConfig.hideControlsDuration) || 0;
            if (duration > 0) {
                hideRestoreTimer = setTimeout(() => {
                    hideRestoreTimer = null;
                    if (isGloballyHidden) {
                        restoreControlsVisibility(this);
                    }
                }, duration * 1e3);
            }
        }
        updateVisibility() {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            const isAnyFs = !!fsEl;
            const isThisVideoInFs = isVideoInFullscreen(this.video, fsEl);
            if (isGloballyPaused || isDomainExcluded() || isGloballyHidden || isSupportActive || this._isCleanViewActive || isAnyFs && !isThisVideoInFs) {
                this.container.classList.add("hidden");
                if (this.controlsBar) this.controlsBar.classList.add("hidden");
            } else {
                this.container.classList.remove("hidden");
                if (this.controlsBar && this.isControlsForced) {
                    this.controlsBar.classList.remove("hidden");
                }
            }
        }
        syncTooltipsVisibility() {
            if (!this.shadow) return;
            if (!this._tooltipGuardAttached) {
                this._tooltipGuardAttached = true;
                this.shadow.addEventListener("pointerover", e => {
                    if (currentConfig.showTooltips !== false) return;
                    let el = e.target;
                    while (el && el !== this.shadow) {
                        if (el.hasAttribute && el.hasAttribute("title")) {
                            const t = el.getAttribute("title");
                            if (t) el.setAttribute("data-gvc-title", t);
                            el.removeAttribute("title");
                        }
                        el = el.parentElement;
                    }
                }, true);
            }
            const hide = currentConfig.showTooltips === false;
            try {
                const nodes = this.shadow.querySelectorAll("[title], [data-gvc-title]");
                for (let i = 0; i < nodes.length; i++) {
                    const el = nodes[i];
                    if (hide) {
                        if (el.hasAttribute("title")) {
                            const t = el.getAttribute("title");
                            if (t) el.setAttribute("data-gvc-title", t);
                            el.removeAttribute("title");
                        }
                    } else {
                        if (!el.hasAttribute("title") && el.hasAttribute("data-gvc-title")) {
                            el.setAttribute("title", el.getAttribute("data-gvc-title"));
                        }
                    }
                }
            } catch (e) {}
        }
        updateThemeAndConfig() {
            this.updateVisibility();
            if (currentConfig.showHotkeyHUD === false && this.hud) {
                this.hud.classList.remove("active");
                if (this.hudTimer) {
                    clearTimeout(this.hudTimer);
                    this.hudTimer = null;
                }
            }
            const scale = parseFloat(currentConfig.overlaySize) || 1;
            const opacity = currentConfig.opacity !== undefined ? parseFloat(currentConfig.opacity) : .9;
            if (this.host) {
                this.host.removeAttribute("data-theme");
            }
            if (this.container) {
                this.container.removeAttribute("data-theme");
            }
            if (this.controlsBar) {
                this.controlsBar.removeAttribute("data-theme");
            }
            if (this.hud) {
                this.hud.removeAttribute("data-theme");
            }
            if (this.speedSlider) {
                const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
                this.speedSlider.max = String(Math.min(4, maxSpd));
                if (this.video && !isGloballyPaused && !isDomainExcluded() && this.video.playbackRate > maxSpd + .01) {
                    this.setSpeed(maxSpd, false, false, false);
                }
            }
            const style = this.host.style;
            style.setProperty("--omni-opacity", opacity);
            style.setProperty("--omni-scale", scale);
            const themePreset = currentConfig.theme && currentConfig.theme !== "custom" && THEME_PRESETS[currentConfig.theme] ? THEME_PRESETS[currentConfig.theme] : null;
            let btnBg = themePreset ? themePreset.buttonBgColor : currentConfig.buttonBgColor || "#181926";
            let activeCol = themePreset ? themePreset.activeColor : currentConfig.activeColor || "#38bdf8";
            let buttonsCol = themePreset ? themePreset.buttonsColor : currentConfig.buttonsColor || "#bae6fd";
            let stateCol = themePreset ? themePreset.activeStateColor : currentConfig.activeStateColor || "#a855f7";
            style.setProperty("--omni-btn-bg", btnBg);
            style.setProperty("--omni-active-color", activeCol);
            style.setProperty("--omni-controls-color", buttonsCol);
            style.setProperty("--omni-state-color", stateCol);
            let btnHoverBg = "#24273a";
            if (currentConfig.theme === "custom" && currentConfig.buttonBgColor) {
                btnHoverBg = `color-mix(in srgb, ${btnBg} 80%, #ffffff 20%)`;
            }
            style.setProperty("--omni-btn-hover-bg", btnHoverBg);
            if (this.container) {
                this.container.classList.toggle("no-glow", currentConfig.glowEnabled === false);
            }
            if (this.controlsBar) {
                this.controlsBar.classList.toggle("no-glow", currentConfig.glowEnabled === false);
            }
            if (this.hud) {
                this.hud.classList.toggle("no-glow", currentConfig.glowEnabled === false);
            }
            if (this.auxHud) {
                this.auxHud.classList.toggle("no-glow", currentConfig.glowEnabled === false);
            }
            this.syncTooltipsVisibility();
            if (this.presetBoostBtn) {
                this.presetBoostBtn.style.display = currentConfig.holdSpaceSpeedEnabled !== false ? "" : "none";
            }
            if (this.container && this.container.style) {
                this.container.style.setProperty("--omni-opacity", opacity);
                this.container.style.setProperty("--omni-scale", scale);
            }
            if (this.controlsBar && this.controlsBar.style) {
                this.controlsBar.style.setProperty("--omni-opacity", opacity);
                this.controlsBar.style.setProperty("--omni-scale", scale);
            }
            if (!currentConfig.volumeBoostEnabled && this.getEffectiveVolume() > 1) {
                this.setEffectiveVolume(1);
            }
            this.buildSubControls();
            if (this.controlsBar) {
                const isForced = isControlsForcedGlobal !== null ? isControlsForcedGlobal : isDomainControlsForced();
                this.isControlsForced = isForced;
                if (isForced) {
                    this.controlsBar.classList.remove("hidden");
                    this.controlsBar.classList.remove("hover-hidden");
                    this.updatePosition();
                    this.updateControlsBarState();
                } else {
                    this.controlsBar.classList.add("hidden");
                    this.controlsBar.classList.add("hover-hidden");
                }
                if (typeof this.updateProgressBarButtonState === "function") {
                    this.updateProgressBarButtonState();
                }
            }
            this.updateState();
            this.updatePosition();
        }
        clearButtonsAutoHide() {
            if (this.autoHideButtonsTimer) {
                clearTimeout(this.autoHideButtonsTimer);
                this.autoHideButtonsTimer = null;
            }
        }
        scheduleButtonsAutoHide() {
            this.clearButtonsAutoHide();
            if (this._isReorderingSubControls) return;
            if (currentConfig.autoHideButtons === false) return;
            if (!this.isMinimized) return;
            const delay = currentConfig.autoHideButtonsTimeout !== undefined ? currentConfig.autoHideButtonsTimeout : 2500;
            if (delay <= 0) return;
            this.autoHideButtonsTimer = setTimeout(() => {
                this.autoHideButtonsTimer = null;
                const shouldKeepVisible = !this.isMinimized || this.isDragging || this.isPointerOverController || this.isMinBubbleHovered || this.isSubControlsHovered || this.isHoveringAnyOverlay() || this.isAnySubOverlayOpen();
                if (shouldKeepVisible) {
                    this.scheduleButtonsAutoHide();
                    return;
                }
                if (this.isHovered) {
                    this.container.classList.add("hover-hidden");
                    if (this.isSubControlsVisible) {
                        this.setSubControlsVisible(false);
                    }
                } else {
                    if (this.isSubControlsVisible) {
                        this.setSubControlsVisible(false);
                    }
                }
            }, delay);
        }
        onPointerActivity() {
            if (!this.isHovered) return;
            if (this.isDragging || this._isReorderingSubControls) return;
            this._isPointerActive = true;
            if (this._pointerInactiveTimer) {
                clearTimeout(this._pointerInactiveTimer);
            }
            this._pointerInactiveTimer = setTimeout(() => {
                this._pointerInactiveTimer = null;
                this._isPointerActive = false;
            }, 2500);
            if (this.isMinimized && this.container.classList.contains("hover-hidden")) {
                if (currentConfig.resetPositionOnHide !== false) {
                    this.customPosition = null;
                    this._customPositionWasSetInFs = false;
                }
                this.container.classList.remove("hover-hidden");
            }
            if (this.controlsBar && this.isControlsForced) {
                if (this.controlsBar.classList.contains("hover-hidden")) {
                    this.controlsBar.classList.remove("hover-hidden");
                }
                if (!this.isControlsBarPinned && currentConfig.autoHideButtons !== false) {
                    this.scheduleControlsBarAutoHide();
                }
            }
            this.updatePosition();
            this.scheduleButtonsAutoHide();
        }
        setHovered(hovered) {
            if (!hovered && this._isReorderingSubControls) return;
            this.isHovered = hovered;
            if (hovered) {
                lastHoveredCtrl = this;
                if (this.host && !this.host.isConnected && !this._isAmbientClone) {
                    this.attachHost();
                }
                this.updateVisibility();
                const wasHidden = this.container && this.container.classList.contains("hover-hidden");
                if (wasHidden && currentConfig.resetPositionOnHide !== false) {
                    this.customPosition = null;
                    this._customPositionWasSetInFs = false;
                }
                this.container.classList.remove("hover-hidden");
                if (wasHidden) {
                    this.triggerPulse();
                }
                if (this.controlsBar && this.isControlsForced) {
                    this.controlsBar.classList.remove("hidden");
                    this.controlsBar.classList.remove("hover-hidden");
                    this.updatePosition();
                    if (!this.isControlsBarPinned && currentConfig.autoHideButtons !== false) {
                        this.scheduleControlsBarAutoHide();
                    }
                }
                this.updatePosition();
                this.scheduleButtonsAutoHide();
            } else {
                cancelFollowVideo(this);
                this._isPointerActive = false;
                if (this._pointerInactiveTimer) {
                    clearTimeout(this._pointerInactiveTimer);
                    this._pointerInactiveTimer = null;
                }
                if (this.controlsBar && !this._isScrubbing && !this.isControlsBarHovered) {
                    if (!this.isControlsBarPinned) {
                        this.controlsBar.classList.add("hover-hidden");
                        if (this.controlsBarAutoHideTimer) {
                            clearTimeout(this.controlsBarAutoHideTimer);
                            this.controlsBarAutoHideTimer = null;
                        }
                    }
                }
                if (this.isDragging || !this.isMinimized && this.isHovering) {
                    return;
                }
                this.clearButtonsAutoHide();
                this.isPointerOverController = false;
                this.isMinBubbleHovered = false;
                this.isSubControlsHovered = false;
                this.isRepeatBtnHovered = false;
                this.isLoopHovering = false;
                this.isSpeedHovering = false;
                this.isVolumeHovering = false;
                this.isContrastHovering = false;
                this.isBrightnessHovering = false;
                this.isCinemaHovering = false;
                this.isRotateHovering = false;
                this.isZoomHovering = false;
                if (this.extraFilters) {
                    Object.values(this.extraFilters).forEach(st => {
                        if (st) st.isHovering = false;
                    });
                }
                this.isBridgeHovered = false;
                this.clearSubControlsHoverTimers();
                this._hoverDismissed = false;
                if (currentConfig.controlsTrigger === "hover" && !this.isAnySubOverlayOpen()) {
                    this.setSubControlsVisible(false);
                }
                if (this.fadeHoverLeaveTimer) {
                    clearTimeout(this.fadeHoverLeaveTimer);
                    this.fadeHoverLeaveTimer = null;
                }
                this.container.classList.add("hover-hidden");
                if (this.isAnyOverlayOpen() && currentConfig.autoMinimize && !this.isHoveringAnyOverlay() && !this.isAnyOverlayInputFocused()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            }
        }
        isPointOverController(x, y) {
            if (x < 0 || y < 0) return false;
            if (!this.container || !this.container.isConnected) return false;
            if (this.container.classList.contains("hidden") || this.container.classList.contains("hover-hidden")) {
                return false;
            }
            const cRect = this.container.getBoundingClientRect();
            if (x >= cRect.left && x <= cRect.right && y >= cRect.top && y <= cRect.bottom) {
                return true;
            }
            if (this.isLoopBarOpen && this.loopBar && !this.loopBar.classList.contains("collapsed")) {
                const lRect = this.loopBar.getBoundingClientRect();
                if (x >= lRect.left - 4 && x <= lRect.right + 4 && y >= lRect.top - 4 && y <= lRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isSpeedBarOpen && this.speedBar && !this.speedBar.classList.contains("collapsed")) {
                const sRect = this.speedBar.getBoundingClientRect();
                if (x >= sRect.left - 4 && x <= sRect.right + 4 && y >= sRect.top - 4 && y <= sRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isVolumeBarOpen && this.volumeBar && !this.volumeBar.classList.contains("collapsed")) {
                const vRect = this.volumeBar.getBoundingClientRect();
                if (x >= vRect.left - 4 && x <= vRect.right + 4 && y >= vRect.top - 4 && y <= vRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isContrastBarOpen && this.contrastBar && !this.contrastBar.classList.contains("collapsed")) {
                const cRect = this.contrastBar.getBoundingClientRect();
                if (x >= cRect.left - 4 && x <= cRect.right + 4 && y >= cRect.top - 4 && y <= cRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isBrightnessBarOpen && this.brightnessBar && !this.brightnessBar.classList.contains("collapsed")) {
                const bRect = this.brightnessBar.getBoundingClientRect();
                if (x >= bRect.left - 4 && x <= bRect.right + 4 && y >= bRect.top - 4 && y <= bRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isCinemaBarOpen && this.cinemaBar && !this.cinemaBar.classList.contains("collapsed")) {
                const cmRect = this.cinemaBar.getBoundingClientRect();
                if (x >= cmRect.left - 4 && x <= cmRect.right + 4 && y >= cmRect.top - 4 && y <= cmRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isRotateBarOpen && this.rotateBar && !this.rotateBar.classList.contains("collapsed")) {
                const rRect = this.rotateBar.getBoundingClientRect();
                if (x >= rRect.left - 4 && x <= rRect.right + 4 && y >= rRect.top - 4 && y <= rRect.bottom + 4) {
                    return true;
                }
            }
            if (this.isZoomBarOpen && this.zoomBar && !this.zoomBar.classList.contains("collapsed")) {
                const zRect = this.zoomBar.getBoundingClientRect();
                if (x >= zRect.left - 4 && x <= zRect.right + 4 && y >= zRect.top - 4 && y <= zRect.bottom + 4) {
                    return true;
                }
            }
            if (this.extraFilters) {
                for (const st of Object.values(this.extraFilters)) {
                    if (st && st.isOpen && st.bar && !st.bar.classList.contains("collapsed")) {
                        const fRect = st.bar.getBoundingClientRect();
                        if (x >= fRect.left - 4 && x <= fRect.right + 4 && y >= fRect.top - 4 && y <= fRect.bottom + 4) {
                            return true;
                        }
                    }
                }
            }
            if (this.controlsBar && !this.controlsBar.classList.contains("hidden") && !this.controlsBar.classList.contains("hover-hidden")) {
                const cbRect = this.controlsBar.getBoundingClientRect();
                if (x >= cbRect.left - 4 && x <= cbRect.right + 4 && y >= cbRect.top - 4 && y <= cbRect.bottom + 4) {
                    return true;
                }
            }
            return false;
        }
        handleAction(action) {
            switch (action) {
              case "settings":
                if (cleanupIfInvalidated()) return;
                try {
                    chrome.runtime.sendMessage({
                        type: "openSettingsPage"
                    });
                } catch (e) {
                    cleanupIfInvalidated();
                }
                break;

              case "favoriteSpeed":
                this.toggleFavoriteSpeed();
                break;

              case "superspeed":
                this.toggleSuperSpeed();
                break;

              case "forwardShort":
                this.seek(currentConfig.shortSkipDuration || 5);
                break;

              case "forwardLong":
                this.seek(currentConfig.longSkipDuration || 10);
                break;

              case "backwardShort":
                this.seek(-(currentConfig.shortSkipDuration || 5));
                break;

              case "backwardLong":
                this.seek(-(currentConfig.longSkipDuration || 10));
                break;

              case "mute":
                this.toggleMute();
                break;

              case "repeat":
                this.toggleRepeat();
                break;

              case "pip":
                this.togglePiP();
                break;

              case "progressBar":
                this.toggleControlsBar();
                break;

              case "hide":
                this.hide();
                break;

              case "volUp":
                this.adjustVolume(currentConfig.volumeJump || .1);
                break;

              case "volDown":
                this.adjustVolume(-(currentConfig.volumeJump || .1));
                break;

              case "spdUp":
                this.adjustSpeed(currentConfig.speedJump || .25);
                break;

              case "spdDown":
                this.adjustSpeed(-(currentConfig.speedJump || .25));
                break;
            }
        }
        getEffectiveVolume() {
            if (this.effectiveVolume !== undefined) {
                return this.effectiveVolume;
            }
            return this.video ? this.video.volume : 1;
        }
        setEffectiveVolume(targetVol, isManual = true, isReverse = false) {
            if (this._applyingVolumeTimeout) {
                clearTimeout(this._applyingVolumeTimeout);
                this._applyingVolumeTimeout = null;
            }
            if (this._internalMuteResetTimer) {
                clearTimeout(this._internalMuteResetTimer);
                this._internalMuteResetTimer = null;
                this._isInternalMuteChange = false;
            }
            this._isApplyingVolume = true;
            try {
                if (isManual) {
                    this._userExplicitlyAdjustedNativeVolume = true;
                }
                const prevVol = this.effectiveVolume !== undefined ? this.effectiveVolume : this.video ? this.video.volume : 1;
                const maxVol = currentConfig.volumeBoostEnabled ? 6 : 1;
                let newVol = Math.round(targetVol * 100) / 100;
                newVol = Math.max(0, Math.min(maxVol, newVol));
                this.effectiveVolume = newVol;
                const nativeVolSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume")?.set;
                const setNativeVolume = v => {
                    try {
                        if (nativeVolSetter) {
                            nativeVolSetter.call(this.video, v);
                        } else {
                            this.video.volume = v;
                        }
                    } catch (e) {
                        try {
                            this.video.volume = v;
                        } catch (err) {}
                    }
                };
                if (newVol > 1 && currentConfig.volumeBoostEnabled) {
                    const graph = getOrCreateAudioGraph(this.video);
                    if (graph) {
                        resumeAudioGraph(graph);
                        setNativeVolume(1);
                        if (graph.gainNode) {
                            graph.gainNode.gain.value = this.video.muted ? 0 : newVol;
                        }
                    } else {
                        newVol = 1;
                        this.effectiveVolume = 1;
                        setNativeVolume(1);
                    }
                } else {
                    setNativeVolume(newVol);
                    const graph = audioGraphMap.get(this.video);
                    if (graph && graph.gainNode) {
                        graph.gainNode.gain.value = this.video.muted ? 0 : 1;
                    }
                }
                if (isManual && this.video.muted && newVol > 0) {
                    try {
                        const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                        if (nativeMutedSetter) {
                            nativeMutedSetter.call(this.video, false);
                        } else {
                            this.video.muted = false;
                        }
                    } catch (e) {
                        this.video.muted = false;
                    }
                    this.video.defaultMuted = false;
                    this.video.removeAttribute("muted");
                    const graph = audioGraphMap.get(this.video);
                    if (graph && graph.gainNode) {
                        graph.gainNode.gain.value = newVol > 1 ? newVol : 1;
                    }
                }
                if (isManual && newVol > 0) {
                    this._shouldStayUnmuted = true;
                    this._wasAudibleBeforePause = true;
                    this._lastAudibleVolume = Math.min(1, newVol);
                } else if (isManual && newVol === 0) {
                    this._shouldStayUnmuted = false;
                    this._wasAudibleBeforePause = false;
                }
                if (isManual) {
                    this._userConfiguredVolume = newVol;
                    const displayPct = Math.round(newVol * 100);
                    const prevPct = Math.round(prevVol * 100);
                    let hudMsg = `${displayPct}%`;
                    if (!currentConfig.volumeBoostEnabled && displayPct === 100 && targetVol > 1) {
                        hudMsg = `100% (Boost Off)`;
                    }
                    const isAtLimit = displayPct === 0 || !currentConfig.volumeBoostEnabled && displayPct === 100 || newVol >= maxVol - .005;
                    const volChanged = displayPct !== prevPct;
                    const stopSpin = isAtLimit && !volChanged;
                    this.showHUD(hudMsg, isReverse, stopSpin);
                }
                this.updateState();
            } finally {
                if (this._applyingVolumeTimeout) {
                    clearTimeout(this._applyingVolumeTimeout);
                }
                this._applyingVolumeTimeout = setTimeout(() => {
                    this._isApplyingVolume = false;
                    this._applyingVolumeTimeout = null;
                }, 80);
            }
        }
        adjustVolume(delta) {
            const current = this.getEffectiveVolume();
            this.setEffectiveVolume(current + delta, true, delta < 0);
        }
        unmuteAndRestoreAudio(reason = "") {
            if (!this.video || !this.video.isConnected) return;
            if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
                return;
            }
            const now = Date.now();
            if (now - (this._lastMuteOverrideReset || 0) > 1e3 || reason.includes("seek") || reason.includes("resume") || reason.includes("pause") || reason.includes("user") || reason.includes("override")) {
                this._muteOverrideAttempts = 0;
                this._lastMuteOverrideReset = now;
            }
            if ((this._muteOverrideAttempts || 0) > 25) return;
            this._muteOverrideAttempts = (this._muteOverrideAttempts || 0) + 1;
            this._isInternalMuteChange = true;
            try {
                const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                if (nativeMutedSetter) {
                    nativeMutedSetter.call(this.video, false);
                } else {
                    this.video.muted = false;
                }
            } catch (e) {
                try {
                    this.video.muted = false;
                } catch (err) {}
            }
            this.video.defaultMuted = false;
            this.video.removeAttribute("muted");
            if (this.video.volume === 0) {
                const audible = this._lastAudibleVolume || lastAudibleVolume || getSavedAudibleVolume() || 1;
                try {
                    const nativeVolSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume")?.set;
                    if (nativeVolSetter) {
                        nativeVolSetter.call(this.video, Math.min(1, audible));
                    } else {
                        this.video.volume = Math.min(1, audible);
                    }
                } catch (e) {
                    this.video.volume = Math.min(1, audible);
                }
            }
            const graph = audioGraphMap.get(this.video);
            if (graph && graph.gainNode) {
                const effective = this.getEffectiveVolume();
                graph.gainNode.gain.value = effective > 1 ? effective : 1;
                resumeAudioGraph(graph);
            }
            if (this.video.muted) {
                try {
                    const container = this.video.closest('article, [role="presentation"], [data-testid="videoComponent"]') || document;
                    const muteSvg = container.querySelector('svg[aria-label="Audio is muted"], svg[aria-label="Audio is unavailable"], [data-e2e="video-sound-button"]');
                    if (muteSvg) {
                        const btn = muteSvg.closest('button, [role="button"]') || muteSvg;
                        btn.click();
                    }
                } catch (e) {}
            }
            this.updateState();
            this._scheduleInternalMuteReset(50);
        }
        _scheduleInternalMuteReset(delayMs = 50) {
            if (this._internalMuteResetTimer) {
                clearTimeout(this._internalMuteResetTimer);
            }
            this._internalMuteResetTimer = setTimeout(() => {
                this._internalMuteResetTimer = null;
                this._isInternalMuteChange = false;
            }, delayMs);
        }
        applySiteMutePreference() {
            if (this._userToggledMuteOnThisVideo) return;
            const pref = getEffectiveMutePreference();
            if (!pref || !pref.shouldApply) return;
            this._isInternalMuteChange = true;
            try {
                if (pref.muted) {
                    this._shouldStayUnmuted = false;
                    this._wasAudibleBeforePause = false;
                    if (!this.video.muted) {
                        try {
                            const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                            if (nativeMutedSetter) {
                                nativeMutedSetter.call(this.video, true);
                            } else {
                                this.video.muted = true;
                            }
                        } catch (e) {
                            this.video.muted = true;
                        }
                        this.video.defaultMuted = true;
                        this.video.setAttribute("muted", "");
                        const graph = audioGraphMap.get(this.video);
                        if (graph && graph.gainNode) {
                            graph.gainNode.gain.value = 0;
                        }
                        try {
                            this.video.dispatchEvent(new Event("volumechange", {
                                bubbles: true
                            }));
                        } catch (e) {}
                        this.updateState();
                    }
                } else {
                    if (typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
                        setupPendingUnmuteOnUserInteraction();
                        return;
                    }
                    this._shouldStayUnmuted = true;
                    this._wasAudibleBeforePause = true;
                    const wasPlaying = !this.video.paused;
                    let stateChanged = false;
                    if (this.video.muted) {
                        try {
                            const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                            if (nativeMutedSetter) {
                                nativeMutedSetter.call(this.video, false);
                            } else {
                                this.video.muted = false;
                            }
                        } catch (e) {
                            this.video.muted = false;
                        }
                        this.video.defaultMuted = false;
                        this.video.removeAttribute("muted");
                        stateChanged = true;
                    }
                    if (this.video.volume === 0) {
                        const audible = this._lastAudibleVolume || getSavedAudibleVolume() || 1;
                        try {
                            const nativeVolSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume")?.set;
                            if (nativeVolSetter) {
                                nativeVolSetter.call(this.video, Math.min(1, audible));
                            } else {
                                this.video.volume = Math.min(1, audible);
                            }
                        } catch (e) {
                            this.video.volume = Math.min(1, audible);
                        }
                        this._lastAudibleVolume = Math.min(1, audible);
                        stateChanged = true;
                    }
                    if (wasPlaying && this.video.paused) {
                        const p = this.video.play();
                        if (p && typeof p.catch === "function") {
                            p.catch(() => {
                                this.video.muted = true;
                                this._shouldStayUnmuted = false;
                                this._wasAudibleBeforePause = false;
                                const p2 = this.video.play();
                                if (p2 && typeof p2.catch === "function") p2.catch(() => {});
                                setupPendingUnmuteOnUserInteraction();
                            });
                        }
                    }
                    const graph = audioGraphMap.get(this.video);
                    if (graph && graph.gainNode) {
                        const effective = this.effectiveVolume && this.effectiveVolume > 1 && currentConfig.volumeBoostEnabled ? this.effectiveVolume : 1;
                        graph.gainNode.gain.value = effective;
                    }
                    if (stateChanged) {
                        try {
                            this.video.dispatchEvent(new Event("volumechange", {
                                bubbles: true
                            }));
                        } catch (e) {}
                        this.updateState();
                    }
                    if (this.video.muted) {
                        try {
                            const container = this.video.closest('article, [role="presentation"], [data-testid="videoComponent"]') || document;
                            const muteSvg = container.querySelector('svg[aria-label="Audio is muted"], svg[aria-label="Audio is unavailable"], [data-e2e="video-sound-button"]');
                            if (muteSvg) {
                                const btn = muteSvg.closest('button, [role="button"]') || muteSvg;
                                btn.click();
                            }
                        } catch (e) {}
                    }
                }
            } finally {
                this._scheduleInternalMuteReset(50);
            }
        }
        toggleMute() {
            if (!this.video) return;
            this._userToggledMuteOnThisVideo = true;
            lastUserVolumeInteractionTime = Date.now();
            const isCurrentlyMuted = !!(this.video.muted || this.video.volume === 0);
            const targetMuted = !isCurrentlyMuted;
            this._shouldStayUnmuted = !targetMuted;
            this._isInternalMuteChange = true;
            try {
                if (!targetMuted) {
                    this._wasAudibleBeforePause = true;
                } else {
                    this._wasAudibleBeforePause = false;
                }
                let siteButtonClicked = false;
                const tryClickNativeMute = el => {
                    if (!el) return false;
                    const btn = typeof el.closest === "function" && el.closest('button, [role="button"]') || el;
                    if (!btn || typeof btn.closest === "function" && btn.closest(".omni-shadow-host")) return false;
                    if (btn.disabled || typeof btn.getAttribute === "function" && btn.getAttribute("aria-disabled") === "true") return false;
                    try {
                        const br = typeof btn.getBoundingClientRect === "function" ? btn.getBoundingClientRect() : null;
                        if (!br || br.width < 4 || br.height < 4) return false;
                        const bcs = window.getComputedStyle(btn);
                        if (!bcs || bcs.display === "none" || bcs.visibility === "hidden") return false;
                    } catch (_) {}
                    if (typeof btn.click === "function") {
                        btn.click();
                        return true;
                    }
                    return false;
                };
                const clickMatchingDeep = (root, selector, maxDepth = 4) => {
                    if (!root) return false;
                    try {
                        if (typeof root.querySelectorAll === "function") {
                            const matches = root.querySelectorAll(selector);
                            for (let m = 0; m < matches.length; m++) {
                                if (tryClickNativeMute(matches[m])) return true;
                            }
                        }
                    } catch (_) {}
                    if (maxDepth <= 0) return false;
                    try {
                        if (root.shadowRoot && clickMatchingDeep(root.shadowRoot, selector, maxDepth - 1)) {
                            return true;
                        }
                        const nodes = typeof root.querySelectorAll === "function" ? root.querySelectorAll("*") : [];
                        for (let i = 0; i < nodes.length && i < 250; i++) {
                            if (nodes[i] && nodes[i].shadowRoot && clickMatchingDeep(nodes[i].shadowRoot, selector, maxDepth - 1)) {
                                return true;
                            }
                        }
                    } catch (_) {}
                    return false;
                };
                const searchRoots = [];
                const addRoot = r => {
                    if (r && r !== document && r !== document.documentElement && r !== document.body && !searchRoots.includes(r)) {
                        searchRoots.push(r);
                    }
                };
                const videoRoot = typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                if (videoRoot && videoRoot instanceof ShadowRoot) {
                    addRoot(videoRoot);
                    if (videoRoot.host) addRoot(videoRoot.host);
                }
                const primaryContainer = this.video.closest && this.video.closest("ytd-video-preview, #movie_player, .html5-video-player, ytd-player, ytd-shorts, ytd-reel-video-renderer, " + 'shreddit-player, shreddit-player-2, [data-testid="videoComponent"], [data-testid="videoPlayer"], ' + "[data-video-id], .vp-video-wrapper, [data-player], .video-js, .plyr, .jwplayer, .video-card, " + 'article, [role="presentation"]') || null;
                addRoot(primaryContainer);
                const ytPreviewRoot = this.video.closest && this.video.closest("ytd-video-preview") || null;
                addRoot(ytPreviewRoot);
                let walkEl = primaryContainer || this.video.parentElement;
                for (let step = 0; step < 5 && walkEl && walkEl !== document.body && walkEl !== document.documentElement; step++) {
                    try {
                        const vidCount = typeof walkEl.querySelectorAll === "function" ? walkEl.querySelectorAll("video").length : 1;
                        if (vidCount > 1) break;
                        addRoot(walkEl);
                    } catch (_) {
                        break;
                    }
                    walkEl = walkEl.parentElement || (walkEl.getRootNode && walkEl.getRootNode() instanceof ShadowRoot ? walkEl.getRootNode().host : null);
                }
                const unmuteSelector = ".ytp-mute-button, " + 'svg[aria-label="Audio is muted"], svg[aria-label="Audio is unavailable"], ' + '[data-e2e="video-sound-button"], [data-testid="volume"], [data-a-target="player-mute-unmute-button"], ' + '.vjs-mute-control, [data-plyr="mute"], .jw-icon-volume, ' + 'button[aria-label="Toggle audio" i], [role="button"][aria-label="Toggle audio" i], ' + 'button[aria-label*="unmute" i], [role="button"][aria-label*="unmute" i], ' + 'button[title*="unmute" i], [role="button"][title*="unmute" i], ' + 'button[aria-label*="volume off" i], [role="button"][aria-label*="volume off" i], ' + 'button[aria-label*="sound off" i], [role="button"][aria-label*="sound off" i]';
                const muteSelector = ".ytp-mute-button, " + 'svg[aria-label="Audio is playing"], ' + '[data-e2e="video-sound-button"], [data-testid="volume"], [data-a-target="player-mute-unmute-button"], ' + '.vjs-mute-control, [data-plyr="mute"], .jw-icon-volume, ' + 'button[aria-label="Toggle audio" i], [role="button"][aria-label="Toggle audio" i], ' + 'button[aria-label*="sound on" i], [role="button"][aria-label*="sound on" i], ' + 'button[aria-label*="mute" i]:not([aria-label*="unmute" i]), ' + '[role="button"][aria-label*="mute" i]:not([aria-label*="unmute" i]), ' + 'button[title*="mute" i]:not([title*="unmute" i]), ' + '[role="button"][title*="mute" i]:not([title*="unmute" i])';
                const activeSelector = targetMuted ? muteSelector : unmuteSelector;
                for (let i = 0; i < searchRoots.length && !siteButtonClicked; i++) {
                    if (clickMatchingDeep(searchRoots[i], activeSelector)) {
                        siteButtonClicked = true;
                    }
                }
                if (!siteButtonClicked) {
                    try {
                        const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                        if (nativeMutedSetter) {
                            nativeMutedSetter.call(this.video, targetMuted);
                        } else {
                            this.video.muted = targetMuted;
                        }
                    } catch (e) {
                        this.video.muted = targetMuted;
                    }
                    if (!targetMuted) {
                        this.video.defaultMuted = false;
                        this.video.removeAttribute("muted");
                        if (this.video.volume === 0 || this.effectiveVolume === 0) {
                            const audible = this._lastAudibleVolume || getSavedAudibleVolume() || 1;
                            const nativeTarget = Math.min(1, audible);
                            try {
                                const nativeVolSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume")?.set;
                                if (nativeVolSetter) {
                                    nativeVolSetter.call(this.video, nativeTarget);
                                } else {
                                    this.video.volume = nativeTarget;
                                }
                            } catch (e) {
                                this.video.volume = nativeTarget;
                            }
                            this._lastAudibleVolume = nativeTarget;
                            this.effectiveVolume = currentConfig.volumeBoostEnabled ? audible : nativeTarget;
                        }
                    } else {
                        this.video.defaultMuted = true;
                        this.video.setAttribute("muted", "");
                    }
                }
                const graph = audioGraphMap.get(this.video);
                if (graph && graph.gainNode) {
                    if (targetMuted) {
                        graph.gainNode.gain.value = 0;
                    } else {
                        const effective = this.getEffectiveVolume();
                        graph.gainNode.gain.value = effective > 1 ? effective : 1;
                        resumeAudioGraph(graph);
                    }
                }
            } finally {
                this._scheduleInternalMuteReset(150);
            }
            setTimeout(() => {
                if (this.video && this.video.isConnected) {
                    const currentlyMuted = !!(this.video.muted || this.video.volume === 0);
                    if (currentlyMuted !== targetMuted) {
                        try {
                            const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                            if (nativeMutedSetter) {
                                nativeMutedSetter.call(this.video, targetMuted);
                            } else {
                                this.video.muted = targetMuted;
                            }
                        } catch (e) {}
                        if (!targetMuted && (this.video.volume === 0 || this.effectiveVolume === 0)) {
                            const audible = this._lastAudibleVolume || getSavedAudibleVolume() || 1;
                            const nativeTarget = Math.min(1, audible);
                            try {
                                this.video.volume = nativeTarget;
                            } catch (e) {}
                            this.effectiveVolume = currentConfig.volumeBoostEnabled ? audible : nativeTarget;
                        }
                        this.updateState();
                    }
                }
            }, 80);
            const initialActualMuted = !!(this.video.muted || this.video.volume === 0);
            const muteRejectedNow = initialActualMuted !== targetMuted;
            this.showHUD(initialActualMuted ? "Muted" : "Unmuted", !initialActualMuted, muteRejectedNow);
            this.updateState();
            const muteHudToken = (this._muteHudCheckToken || 0) + 1;
            this._muteHudCheckToken = muteHudToken;
            let lastShownMuted = initialActualMuted;
            const syncMuteHudToActual = () => {
                if (this._isDestroyed || !this.video || !this.video.isConnected) return;
                if (this._muteHudCheckToken !== muteHudToken) return;
                const actualMuted = !!(this.video.muted || this.video.volume === 0);
                if (actualMuted !== lastShownMuted) {
                    lastShownMuted = actualMuted;
                    if (this.hud && this.hud.classList.contains("active")) {
                        this.showHUD(actualMuted ? "Muted" : "Unmuted", false, true);
                    }
                    this.updateState();
                }
            };
            setTimeout(syncMuteHudToActual, 180);
            setTimeout(syncMuteHudToActual, 420);
        }
        adjustSpeed(delta) {
            const currentRate = this.video ? this.video.playbackRate || 1 : 1;
            let newSpeed;
            if (delta > 0 && currentRate <= .105 && Math.abs(delta - .1) > .01 && Math.abs(delta - .05) > .01) {
                newSpeed = Math.round(delta * 100) / 100;
            } else {
                newSpeed = Math.round((currentRate + delta) * 100) / 100;
            }
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            newSpeed = Math.max(.1, Math.min(maxSpd, newSpeed));
            this.setSpeed(newSpeed, true, delta < 0);
        }
        applyInitialVideoState() {
            if (!this.video || this._userExplicitlyToggledPlay) return;
            const domainPlayRule = getDomainPlayRule();
            const effectivePlayState = domainPlayRule || currentConfig.defaultVideoState;
            if (effectivePlayState === "pause") {
                if (!this.video.paused) {
                    try {
                        this.video.pause();
                        this._hasAppliedInitialPlayState = true;
                    } catch (e) {}
                }
            } else if (effectivePlayState === "play") {
                if (this.video.paused) {
                    try {
                        const p = this.video.play();
                        if (p && typeof p.catch === "function") p.catch(() => {});
                        this._hasAppliedInitialPlayState = true;
                    } catch (e) {}
                }
            }
        }
        applyEffectiveSpeed(force = false) {
            if (!this.video) return;
            if (!force && this._userConfiguredSpeed !== undefined) {
                return;
            }
            const domainSpeed = getDomainSpeed();
            let targetSpeed = null;
            if (domainSpeed !== null && domainSpeed > 0) {
                targetSpeed = domainSpeed;
            } else if (currentConfig.defaultSpeedEnabled === true && currentConfig.defaultSpeed !== undefined && currentConfig.defaultSpeed !== null && !isNaN(currentConfig.defaultSpeed) && Number(currentConfig.defaultSpeed) > 0) {
                targetSpeed = Number(currentConfig.defaultSpeed);
            } else if (force) {
                targetSpeed = 1;
            }
            if (targetSpeed !== null && targetSpeed > 0) {
                const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
                targetSpeed = Math.max(.1, Math.min(maxSpd, targetSpeed));
                if (force || Math.abs(this.video.playbackRate - targetSpeed) > .01) {
                    this._isApplyingSpeed = true;
                    try {
                        const nativeSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate")?.set;
                        if (nativeSetter) {
                            nativeSetter.call(this.video, targetSpeed);
                        } else {
                            this.video.playbackRate = targetSpeed;
                        }
                    } catch (e) {
                        try {
                            this.video.playbackRate = targetSpeed;
                        } catch (err) {}
                    } finally {
                        setTimeout(() => {
                            this._isApplyingSpeed = false;
                        }, 80);
                    }
                    this.updateState();
                }
            }
        }
        applyEffectiveVolume(force = false) {
            if (!this.video) return;
            if (this._isApplyingVolume && !force) return;
            if (!force && this._userConfiguredVolume !== undefined) {
                return;
            }
            const domainVol = getDomainVolume();
            let targetVol = null;
            if (domainVol !== null && domainVol >= 0) {
                targetVol = domainVol;
            } else if (currentConfig.defaultVolumeEnabled === true && currentConfig.defaultVolume !== undefined && currentConfig.defaultVolume !== null && !isNaN(currentConfig.defaultVolume)) {
                const rawDef = Number(currentConfig.defaultVolume);
                const defVol = rawDef > 6 ? rawDef / 100 : rawDef;
                targetVol = Math.max(0, Math.min(currentConfig.volumeBoostEnabled ? 6 : 1, defVol));
            } else if (force) {
                targetVol = 1;
            }
            if (targetVol === null) return;
            const currentVol = this.getEffectiveVolume();
            const expectedVideoVol = Math.min(1, targetVol);
            if (force || Math.abs(currentVol - targetVol) > .02 || Math.abs(this.video.volume - expectedVideoVol) > .02) {
                this.setEffectiveVolume(targetVol, false);
            }
        }
        setSpeed(speed, isManual = true, isReverse = false, showHud = true, stopSpin = false) {
            const prevSpeed = this.video ? this.video.playbackRate || 1 : 1;
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            const val = Math.max(.1, Math.min(maxSpd, Math.round(Number(speed) * 100) / 100));
            if (isManual) {
                this._userConfiguredSpeed = val;
                this._manualSpeedLock = {
                    speed: val,
                    until: Date.now() + 800,
                    retries: 0
                };
            }
            this._isApplyingSpeed = true;
            try {
                const nativeSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate")?.set;
                if (nativeSetter) {
                    nativeSetter.call(this.video, val);
                } else {
                    this.video.playbackRate = val;
                }
            } catch (e) {
                try {
                    this.video.playbackRate = val;
                } catch (err) {}
            } finally {
                setTimeout(() => {
                    this._isApplyingSpeed = false;
                }, 80);
            }
            const actualRate = this.getActualPlaybackRate(val);
            const speedRejected = Math.abs(actualRate - val) > .02;
            const isAtLimit = actualRate <= .105 || actualRate >= maxSpd - .005;
            const speedChanged = Math.abs(actualRate - prevSpeed) > .005;
            const effectiveStopSpin = stopSpin || speedRejected || isAtLimit && !speedChanged;
            if (showHud) {
                this.showActualSpeedHUD("Speed", val, isReverse, effectiveStopSpin);
            }
            this.updateState();
            dismissYouTubeSpeedmaster();
        }
        getActualPlaybackRate(fallback = 1) {
            if (this.video && typeof this.video.playbackRate === "number" && !isNaN(this.video.playbackRate) && this.video.playbackRate > 0) {
                return Math.round(this.video.playbackRate * 100) / 100;
            }
            return fallback;
        }
        showActualSpeedHUD(label, expectedSpeed, isReverse = false, stopSpin = false) {
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            const clampedExpected = Math.max(.1, Math.min(maxSpd, Math.round(Number(expectedSpeed) * 100) / 100));
            const actual = this.getActualPlaybackRate(clampedExpected);
            const speedRejected = Math.abs(actual - clampedExpected) > .02;
            if (speedRejected) {
                this.showHUD(formatSpeedHUD(actual), false, true);
            } else {
                this.showHUD(formatSpeedHUD(actual), isReverse, stopSpin);
            }
            if (this._speedVerifyTimer) {
                clearTimeout(this._speedVerifyTimer);
            }
            this._speedVerifyTimer = setTimeout(() => {
                this._speedVerifyTimer = null;
                if (!this.video || !this.video.isConnected) return;
                const postActual = this.getActualPlaybackRate(clampedExpected);
                if (Math.abs(postActual - clampedExpected) > .02 && this.hud && this.hud.classList.contains("active")) {
                    this.showHUD(formatSpeedHUD(postActual), false, true);
                    this.updateState();
                }
            }, 120);
        }
        toggleSuperSpeed() {
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            const rawTarget = currentConfig.superSpeed !== undefined && !isNaN(Number(currentConfig.superSpeed)) && Number(currentConfig.superSpeed) > 0 ? Number(currentConfig.superSpeed) : 2.5;
            const target = Math.max(.1, Math.min(maxSpd, rawTarget));
            if (Math.abs(this.video.playbackRate - target) < .05) {
                this.setSpeed(1, true, false, false);
                this.showActualSpeedHUD("Speed", 1);
            } else {
                this.setSpeed(target, true, false, false);
                this.showActualSpeedHUD("Super Speed", target);
            }
        }
        toggleFavoriteSpeed() {
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            const rawTarget = currentConfig.favoriteSpeed !== undefined && !isNaN(Number(currentConfig.favoriteSpeed)) && Number(currentConfig.favoriteSpeed) > 0 ? Number(currentConfig.favoriteSpeed) : 1.5;
            const target = Math.max(.1, Math.min(maxSpd, rawTarget));
            if (Math.abs(this.video.playbackRate - target) < .05) {
                this.setSpeed(1, true, false, false);
                this.showActualSpeedHUD("Speed", 1);
            } else {
                this.setSpeed(target, true, false, false);
                this.showActualSpeedHUD("Favorite Speed", target);
            }
        }
        isPlatformDefaultLoop() {
            if (!this.video) return false;
            const host = (window.location.hostname || "").toLowerCase();
            const path = (window.location.pathname || "").toLowerCase();
            if (host.includes("youtube.com")) {
                if (path.startsWith("/shorts/") || path.includes("/shorts/")) return true;
                if (this.video.closest && this.video.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer")) {
                    return true;
                }
                return false;
            }
            if (host.includes("instagram.com")) {
                const isStory = path.includes("/stories") || path.startsWith("/stories") || this.video.closest && !!this.video.closest('section._ab37, [aria-label*="Story" i], [aria-label*="Stories" i], [data-story-id], [role="dialog"]');
                if (isStory) {
                    return false;
                }
                const isReel = path.includes("/reels") || path.includes("/reel") || this.video.closest && !!this.video.closest('[data-pagelet*="Reels" i], [aria-label*="Reel" i]');
                if (isReel) {
                    return true;
                }
                return true;
            }
            if (host.includes("facebook.com")) {
                const isStory = path.includes("/stories") || path.startsWith("/stories") || this.video.closest && !!this.video.closest('[aria-label*="Story" i], [aria-label*="Stories" i], [data-pagelet*="Story" i]');
                if (isStory) {
                    return false;
                }
                const isReel = path.includes("/reel") || path.includes("/reels") || this.video.closest && !!this.video.closest('[data-pagelet*="Reels" i]');
                if (isReel) {
                    return true;
                }
                return false;
            }
            if (isShortFormPlatform(this.video)) {
                return true;
            }
            if (this.video.hasAttribute("loop") && this.video.loop) return true;
            return false;
        }
        isLoopActive() {
            if (this.isLooping) return true;
            return Boolean(this.loopEnabled);
        }
        initLoopObserver() {
            if (this.loopAttributeObserver) return;
            this.loopAttributeObserver = new MutationObserver(() => {
                if (!this.isPlatformDefaultLoop()) {
                    if (!this.isLoopActive() && (this.video.loop || this.video.hasAttribute("loop"))) {
                        this.video.loop = false;
                        this.video.removeAttribute("loop");
                    }
                    return;
                }
                if (isAutoScrollShortsActiveForCurrentPage(this) && !isVideoLoopingActive(this)) {
                    this.loopEnabled = false;
                    if (this.video.loop || this.video.hasAttribute("loop")) {
                        this.video.loop = false;
                        this.video.removeAttribute("loop");
                    }
                    return;
                }
                if (!this.userExplicitlyToggledLoop) {
                    this.applyAutoScrollLoopPolicy();
                } else if (!this.isLoopActive()) {
                    if (this.video.loop || this.video.hasAttribute("loop")) {
                        this.video.loop = false;
                        this.video.removeAttribute("loop");
                    }
                }
            });
            this.loopAttributeObserver.observe(this.video, {
                attributes: true,
                attributeFilter: [ "loop" ]
            });
        }
        getLoopStartTime() {
            const m = Math.max(0, parseInt(this.startMInput.value, 10) || 0);
            const s = Math.max(0, Math.min(59, parseInt(this.startSInput.value, 10) || 0));
            return m * 60 + s;
        }
        getLoopEndTime() {
            const m = Math.max(0, parseInt(this.endMInput.value, 10) || 0);
            const s = Math.max(0, Math.min(59, parseInt(this.endSInput.value, 10) || 0));
            return m * 60 + s;
        }
        resetLoopInputs() {
            if (this.startMInput) this.startMInput.value = 0;
            if (this.startSInput) this.startSInput.value = 0;
            if (this.video && typeof this.video.duration === "number" && !isNaN(this.video.duration) && isFinite(this.video.duration) && this.video.duration > 0) {
                const dur = Math.floor(this.video.duration);
                if (this.endMInput) this.endMInput.value = Math.floor(dur / 60);
                if (this.endSInput) this.endSInput.value = dur % 60;
            } else {
                if (this.endMInput) this.endMInput.value = 0;
                if (this.endSInput) this.endSInput.value = 0;
            }
        }
        initLoopTimersIfUnset() {
            if (!this.video || typeof this.video.duration !== "number" || isNaN(this.video.duration) || !isFinite(this.video.duration) || this.video.duration <= 0) {
                return;
            }
            const currentEnd = this.getLoopEndTime();
            if (currentEnd === 0) {
                const dur = Math.floor(this.video.duration);
                this.endMInput.value = Math.floor(dur / 60);
                this.endSInput.value = dur % 60;
            }
        }
        normalizeLoopInputs() {
            const sM = Math.max(0, parseInt(this.startMInput.value, 10) || 0);
            const sS = Math.max(0, Math.min(59, parseInt(this.startSInput.value, 10) || 0));
            this.startMInput.value = sM;
            this.startSInput.value = sS;
            let eM = Math.max(0, parseInt(this.endMInput.value, 10) || 0);
            let eS = Math.max(0, Math.min(59, parseInt(this.endSInput.value, 10) || 0));
            this.endMInput.value = eM;
            this.endSInput.value = eS;
        }
        onLoopInputsChanged() {
            this.normalizeLoopInputs();
            const s = this.getLoopStartTime();
            const e = this.getLoopEndTime();
            const toggleOn = this.isLooping || this.isLoopActive() || this.loopToggle && this.loopToggle.checked;
            if (toggleOn && e > s) {
                const promotedFromNormalLoop = !this.isLooping;
                if (promotedFromNormalLoop) {
                    this.isLooping = true;
                    this.loopEnabled = true;
                    this.userExplicitlyToggledLoop = true;
                    this.video.loop = false;
                    if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                    if (this.loopToggle) this.loopToggle.checked = true;
                    if (this.loopBtn) this.loopBtn.classList.add("is-looping");
                    if (this.subButtons && this.subButtons["loop"]) this.subButtons["loop"].classList.add("is-looping");
                }
                if (this.video.currentTime < s || this.video.currentTime >= e) {
                    this.video.currentTime = s;
                }
                if (promotedFromNormalLoop) {
                    const sStr = `${this.startMInput.value}:${String(this.startSInput.value).padStart(2, "0")}`;
                    const eStr = `${this.endMInput.value}:${String(this.endSInput.value).padStart(2, "0")}`;
                    this.showHUD(`Loop: ${sStr} - ${eStr}`);
                    this.updateState();
                }
            }
        }
        isAnyOverlayOpen() {
            return !!(this.isLoopBarOpen || this.isSpeedBarOpen || this.isVolumeBarOpen || this.isContrastBarOpen || this.isBrightnessBarOpen || this.isCinemaBarOpen || this.isRotateBarOpen || this.isZoomBarOpen || this.isAnyExtraFilterBarOpen());
        }
        isHoveringAnyOverlay() {
            return !!(this.isLoopHovering || this.isSpeedHovering || this.isVolumeHovering || this.isContrastHovering || this.isBrightnessHovering || this.isCinemaHovering || this.isRotateHovering || this.isZoomHovering || this.isHoveringAnyExtraFilterBar());
        }
        isAnyOverlayInputFocused() {
            if (!this.shadow) return false;
            const active = this.shadow.activeElement || document.activeElement;
            if (!active) return false;
            return active === this.startMInput || active === this.startSInput || active === this.endMInput || active === this.endSInput;
        }
        isAnyLoopInputFocused() {
            return this.isAnyOverlayInputFocused();
        }
        clearOverlaysAutoMinimizeTimer() {
            if (this.overlaysAutoMinimizeTimer) {
                clearTimeout(this.overlaysAutoMinimizeTimer);
                this.overlaysAutoMinimizeTimer = null;
            }
            if (this.loopAutoMinimizeTimer) {
                clearTimeout(this.loopAutoMinimizeTimer);
                this.loopAutoMinimizeTimer = null;
            }
        }
        scheduleOverlaysAutoMinimize() {
            this.clearOverlaysAutoMinimizeTimer();
            if (!currentConfig.autoMinimize || !this.isAnyOverlayOpen()) return;
            const timeout = currentConfig.autoMinimizeTimeout !== undefined ? currentConfig.autoMinimizeTimeout : 2500;
            this.overlaysAutoMinimizeTimer = setTimeout(() => {
                if (this.isHoveringAnyOverlay() || this.isAnyOverlayInputFocused() || this.isSliderDragging) {
                    if (this.isAnyOverlayOpen()) {
                        this.scheduleOverlaysAutoMinimize();
                    }
                    return;
                }
                this.closeAllOverlays();
            }, timeout);
            this.loopAutoMinimizeTimer = this.overlaysAutoMinimizeTimer;
        }
        closeAllOverlays() {
            this.clearOverlaysAutoMinimizeTimer();
            if (this.isLoopBarOpen) {
                this.setLoopBarOpen(false);
            }
            if (this.isSpeedBarOpen) {
                this.setSpeedBarOpen(false);
            }
            if (this.isVolumeBarOpen) {
                this.setVolumeBarOpen(false);
            }
            if (this.isContrastBarOpen) {
                this.setContrastBarOpen(false);
            }
            if (this.isBrightnessBarOpen) {
                this.setBrightnessBarOpen(false);
            }
            if (this.isCinemaBarOpen) {
                this.setCinemaBarOpen(false);
            }
            if (this.isRotateBarOpen) {
                this.setRotateBarOpen(false);
            }
            if (this.isZoomBarOpen) {
                this.setZoomBarOpen(false);
            }
            this.closeAllExtraFilterBars();
        }
        toggleLoopBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("loop")) return;
            this.setLoopBarOpen(!this.isLoopBarOpen);
        }
        setLoopBarOpen(open) {
            this.isLoopBarOpen = open;
            if (open) {
                if (this.isSpeedBarOpen) {
                    this.setSpeedBarOpen(false);
                }
                if (this.isVolumeBarOpen) {
                    this.setVolumeBarOpen(false);
                }
                if (this.isContrastBarOpen) {
                    this.setContrastBarOpen(false);
                }
                if (this.isBrightnessBarOpen) {
                    this.setBrightnessBarOpen(false);
                }
                if (this.isCinemaBarOpen) {
                    this.setCinemaBarOpen(false);
                }
                this.closeAllExtraFilterBars();
                if (this.loopToggle) {
                    this.loopToggle.checked = this.isLoopActive();
                }
                this.initLoopTimersIfUnset();
                this.loopBar.classList.remove("collapsed");
                if (this.loopBtn) {
                    this.loopBtn.classList.add("is-expanded");
                }
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                this.loopBar.classList.add("collapsed");
                if (this.loopBtn) {
                    this.loopBtn.classList.remove("is-expanded");
                }
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
                if (!this.isLooping && (!this.loopToggle || !this.loopToggle.checked)) {
                    this.resetLoopInputs();
                }
            }
            this.updatePosition();
        }
        toggleSpeedBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("speed")) return;
            this.setSpeedBarOpen(!this.isSpeedBarOpen);
        }
        setSpeedBarOpen(open) {
            this.isSpeedBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) {
                    this.setLoopBarOpen(false);
                }
                if (this.isVolumeBarOpen) {
                    this.setVolumeBarOpen(false);
                }
                if (this.isContrastBarOpen) {
                    this.setContrastBarOpen(false);
                }
                if (this.isBrightnessBarOpen) {
                    this.setBrightnessBarOpen(false);
                }
                if (this.isCinemaBarOpen) {
                    this.setCinemaBarOpen(false);
                }
                this.closeAllExtraFilterBars();
                if (this.speedBar) this.speedBar.classList.remove("collapsed");
                if (this.speedBtn) {
                    this.speedBtn.classList.add("is-expanded");
                }
                this.updateSpeedUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.speedBar) this.speedBar.classList.add("collapsed");
                if (this.speedBtn) {
                    this.speedBtn.classList.remove("is-expanded");
                }
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateSpeedUI() {
            if (!this.video) return;
            const rate = this.video.playbackRate || 1;
            if (this.speedSlider) {
                this.speedSlider.value = rate;
            }
            if (this.speedReadout) {
                this.speedReadout.textContent = `${rate.toFixed(2)}x`;
            }
            if (this.presetNormalBtn) {
                this.presetNormalBtn.classList.toggle("is-active", Math.abs(rate - 1) < .02);
            }
            if (this.presetFavBtn) {
                const fav = currentConfig.favoriteSpeed || 1.5;
                this.presetFavBtn.classList.toggle("is-active", Math.abs(rate - fav) < .02);
            }
            if (this.presetSuperBtn) {
                const superSpd = currentConfig.superSpeed || 2.5;
                this.presetSuperBtn.classList.toggle("is-active", Math.abs(rate - superSpd) < .02);
            }
            if (this.presetBoostBtn) {
                const boostEnabled = currentConfig.holdSpaceSpeedEnabled !== false;
                this.presetBoostBtn.style.display = boostEnabled ? "" : "none";
                const boostSpd = currentConfig.holdSpaceSpeed !== undefined && !isNaN(Number(currentConfig.holdSpaceSpeed)) && Number(currentConfig.holdSpaceSpeed) > 0 ? Number(currentConfig.holdSpaceSpeed) : 2;
                this.presetBoostBtn.classList.toggle("is-active", boostEnabled && Math.abs(rate - boostSpd) < .02);
            }
            const isNonDefaultSpeed = Math.abs(rate - 1) >= .02;
            if (this.speedBar) {
                this.speedBar.classList.toggle("is-active-state", isNonDefaultSpeed);
            }
            if (this.speedBtn) {
                this.speedBtn.classList.toggle("is-active", isNonDefaultSpeed);
            }
        }
        toggleVolumeBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("volume")) return;
            this.setVolumeBarOpen(!this.isVolumeBarOpen);
        }
        setVolumeBarOpen(open) {
            this.isVolumeBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) {
                    this.setLoopBarOpen(false);
                }
                if (this.isSpeedBarOpen) {
                    this.setSpeedBarOpen(false);
                }
                if (this.isContrastBarOpen) {
                    this.setContrastBarOpen(false);
                }
                if (this.isBrightnessBarOpen) {
                    this.setBrightnessBarOpen(false);
                }
                if (this.isCinemaBarOpen) {
                    this.setCinemaBarOpen(false);
                }
                this.closeAllExtraFilterBars();
                if (this.volumeBar) this.volumeBar.classList.remove("collapsed");
                if (this.volumeBtn) {
                    this.volumeBtn.classList.add("is-expanded");
                }
                this.updateVolumeUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.volumeBar) this.volumeBar.classList.add("collapsed");
                if (this.volumeBtn) {
                    this.volumeBtn.classList.remove("is-expanded");
                }
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        toggleContrastBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("contrast")) return;
            this.setContrastBarOpen(!this.isContrastBarOpen);
        }
        setContrastBarOpen(open) {
            this.isContrastBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isBrightnessBarOpen) this.setBrightnessBarOpen(false);
                if (this.isCinemaBarOpen) this.setCinemaBarOpen(false);
                this.closeAllExtraFilterBars();
                if (this.contrastBar) this.contrastBar.classList.remove("collapsed");
                if (this.contrastBtn) this.contrastBtn.classList.add("is-expanded");
                this.updateContrastUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.contrastBar) this.contrastBar.classList.add("collapsed");
                if (this.contrastBtn) this.contrastBtn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateContrastUI() {
            const pct = this.contrastEnabled ? Math.round(this.contrastValue * 100) : 100;
            if (this.contrastToggle) {
                this.contrastToggle.checked = !!this.contrastEnabled;
            }
            if (this.contrastSlider) {
                this.contrastSlider.value = String(pct);
            }
            if (this.contrastReadout) {
                this.contrastReadout.textContent = `${pct}%`;
            }
            if (this.contrastBar) {
                this.contrastBar.classList.toggle("is-active-state", !!this.contrastEnabled);
            }
            if (this.contrastBtn) {
                this.contrastBtn.classList.toggle("is-active", !!this.contrastEnabled);
            }
        }
        applyContrastFilter() {
            if (this.video && this.video.style) {
                try {
                    const currentFilter = (this.video.style.filter || "").replace(/\bcontrast\([^)]*\)/g, "").trim();
                    if (this.contrastEnabled) {
                        const token = `contrast(${this.contrastValue.toFixed(2)})`;
                        this.video.style.filter = currentFilter ? `${currentFilter} ${token}` : token;
                    } else {
                        this.video.style.filter = currentFilter;
                    }
                } catch (e) {}
            }
            this.updateContrastUI();
        }
        toggleBrightnessBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("brightness")) return;
            this.setBrightnessBarOpen(!this.isBrightnessBarOpen);
        }
        setBrightnessBarOpen(open) {
            this.isBrightnessBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isContrastBarOpen) this.setContrastBarOpen(false);
                if (this.isCinemaBarOpen) this.setCinemaBarOpen(false);
                this.closeAllExtraFilterBars();
                if (this.brightnessBar) this.brightnessBar.classList.remove("collapsed");
                if (this.brightnessBtn) this.brightnessBtn.classList.add("is-expanded");
                this.updateBrightnessUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.brightnessBar) this.brightnessBar.classList.add("collapsed");
                if (this.brightnessBtn) this.brightnessBtn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateBrightnessUI() {
            const pct = this.brightnessEnabled ? Math.round(this.brightnessValue * 100) : 100;
            if (this.brightnessToggle) {
                this.brightnessToggle.checked = !!this.brightnessEnabled;
            }
            if (this.brightnessSlider) {
                this.brightnessSlider.value = String(pct);
            }
            if (this.brightnessReadout) {
                this.brightnessReadout.textContent = `${pct}%`;
            }
            if (this.brightnessBar) {
                this.brightnessBar.classList.toggle("is-active-state", !!this.brightnessEnabled);
            }
            if (this.brightnessBtn) {
                this.brightnessBtn.classList.toggle("is-active", !!this.brightnessEnabled);
            }
        }
        applyBrightnessFilter() {
            if (this.video && this.video.style) {
                try {
                    const currentFilter = (this.video.style.filter || "").replace(/\bbrightness\([^)]*\)/g, "").trim();
                    if (this.brightnessEnabled) {
                        const token = `brightness(${this.brightnessValue.toFixed(2)})`;
                        this.video.style.filter = currentFilter ? `${currentFilter} ${token}` : token;
                    } else {
                        this.video.style.filter = currentFilter;
                    }
                } catch (e) {}
            }
            this.updateBrightnessUI();
        }
        toggleCinemaBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("cinema")) return;
            this.setCinemaBarOpen(!this.isCinemaBarOpen);
        }
        setCinemaBarOpen(open) {
            this.isCinemaBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isContrastBarOpen) this.setContrastBarOpen(false);
                if (this.isBrightnessBarOpen) this.setBrightnessBarOpen(false);
                this.closeAllExtraFilterBars();
                if (this.cinemaBar) this.cinemaBar.classList.remove("collapsed");
                if (this.cinemaBtn) this.cinemaBtn.classList.add("is-expanded");
                this.updateCinemaUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.cinemaBar) this.cinemaBar.classList.add("collapsed");
                if (this.cinemaBtn) this.cinemaBtn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateCinemaUI() {
            const pct = Math.round(this.cinemaOpacity * 100);
            if (this.cinemaToggle) {
                this.cinemaToggle.checked = !!this.cinemaEnabled;
            }
            if (this.cinemaSlider) {
                this.cinemaSlider.value = String(pct);
            }
            if (this.cinemaReadout) {
                this.cinemaReadout.textContent = `${pct}%`;
            }
            if (this.cinemaBar) {
                this.cinemaBar.classList.toggle("is-active-state", !!this.cinemaEnabled);
            }
            if (this.cinemaBtn) {
                this.cinemaBtn.classList.toggle("is-active", !!this.cinemaEnabled);
            }
        }
        applyCinemaMode() {
            updateCinemaBackdrop(this);
            this.updateCinemaUI();
        }
        isAnyExtraFilterBarOpen() {
            return !!(this.extraFilters && Object.values(this.extraFilters).some(st => st && st.isOpen));
        }
        isHoveringAnyExtraFilterBar() {
            return !!(this.extraFilters && Object.values(this.extraFilters).some(st => st && st.isHovering));
        }
        closeAllExtraFilterBars(exceptId = null) {
            if (exceptId !== "__rotate__" && this.isRotateBarOpen) {
                this.setRotateBarOpen(false);
            }
            if (exceptId !== "__zoom__" && this.isZoomBarOpen) {
                this.setZoomBarOpen(false);
            }
            if (!this.extraFilters) return;
            for (const [id, st] of Object.entries(this.extraFilters)) {
                if (id !== exceptId && st && st.isOpen) {
                    this.setExtraFilterBarOpen(id, false);
                }
            }
        }
        toggleExtraFilterBar(id) {
            const st = this.extraFilters && this.extraFilters[id];
            if (!st) return;
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes(id)) return;
            this.setExtraFilterBarOpen(id, !st.isOpen);
        }
        setExtraFilterBarOpen(id, open) {
            const st = this.extraFilters && this.extraFilters[id];
            if (!st) return;
            st.isOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isContrastBarOpen) this.setContrastBarOpen(false);
                if (this.isBrightnessBarOpen) this.setBrightnessBarOpen(false);
                if (this.isCinemaBarOpen) this.setCinemaBarOpen(false);
                this.closeAllExtraFilterBars(id);
                if (st.bar) st.bar.classList.remove("collapsed");
                if (st.btn) st.btn.classList.add("is-expanded");
                this.updateExtraFilterUI(id);
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (st.bar) st.bar.classList.add("collapsed");
                if (st.btn) st.btn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateExtraFilterUI(id) {
            const st = this.extraFilters && this.extraFilters[id];
            if (!st) return;
            const spec = st.spec;
            const displayVal = st.enabled ? st.value : spec.offVal !== undefined ? spec.offVal : 0;
            if (st.toggle) st.toggle.checked = !!st.enabled;
            if (st.slider) st.slider.value = String(displayVal);
            if (st.readout) st.readout.textContent = `${displayVal}${spec.unit}`;
            if (st.bar) st.bar.classList.toggle("is-active-state", !!st.enabled);
            if (st.btn) st.btn.classList.toggle("is-active", !!st.enabled);
        }
        applyExtraFilter(id) {
            const st = this.extraFilters && this.extraFilters[id];
            if (!st) return;
            const spec = st.spec;
            if (this.video && this.video.style) {
                try {
                    const fnRe = new RegExp("\\b" + spec.cssFn + "\\([^)]*\\)", "g");
                    const currentFilter = (this.video.style.filter || "").replace(fnRe, "").replace(/\s+/g, " ").trim();
                    if (st.enabled) {
                        const token = spec.toFilter(st.value);
                        this.video.style.filter = currentFilter ? `${currentFilter} ${token}` : token;
                    } else {
                        this.video.style.filter = currentFilter;
                    }
                } catch (e) {}
            }
            this.updateExtraFilterUI(id);
        }
        toggleZoomBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("zoom")) return;
            this.setZoomBarOpen(!this.isZoomBarOpen);
        }
        setZoomBarOpen(open) {
            this.isZoomBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isContrastBarOpen) this.setContrastBarOpen(false);
                if (this.isBrightnessBarOpen) this.setBrightnessBarOpen(false);
                if (this.isCinemaBarOpen) this.setCinemaBarOpen(false);
                this.closeAllExtraFilterBars("__zoom__");
                if (this.zoomBar) this.zoomBar.classList.remove("collapsed");
                if (this.zoomBtn) this.zoomBtn.classList.add("is-expanded");
                this.updateZoomUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.zoomBar) this.zoomBar.classList.add("collapsed");
                if (this.zoomBtn) this.zoomBtn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateZoomUI() {
            const z = this._zoomLevel || 1;
            const isZoomed = z > 1.001;
            const pct = Math.round(z * 100);
            if (this.zoomToggle) this.zoomToggle.checked = isZoomed;
            if (this.zoomSlider) this.zoomSlider.value = String(pct);
            if (this.zoomReadout) this.zoomReadout.textContent = `${z.toFixed(1)}×`;
            if (this.zoomBar) this.zoomBar.classList.toggle("is-active-state", isZoomed);
            if (this.zoomBtn) this.zoomBtn.classList.toggle("is-active", isZoomed);
        }
        setZoomLevel(level, showHud = false) {
            const z = Math.max(1, Math.min(4, Math.round(level * 10) / 10));
            this._zoomLevel = z;
            if (z > 1.001) {
                this._lastZoomLevel = z;
                this._clampPan();
                this._attachPanListeners();
            } else {
                this._panX = 0;
                this._panY = 0;
                this._detachPanListeners();
            }
            this.applyVideoTransform();
            this.updateZoomUI();
            if (showHud) {
                this.showHUD(z > 1.001 ? `Zoom: ${z.toFixed(1)}×` : "Zoom: 1×");
            }
        }
        resetZoomAndPan(showHud = false) {
            this._zoomLevel = 1;
            this._panX = 0;
            this._panY = 0;
            this._detachPanListeners();
            this.applyVideoTransform();
            this.updateZoomUI();
            if (showHud) this.showHUD("Zoom: 1×");
        }
        _clampPan() {
            if (!this.video || this._zoomLevel <= 1.001) {
                this._panX = 0;
                this._panY = 0;
                return;
            }
            const w = this.video.clientWidth || 640;
            const h = this.video.clientHeight || 360;
            const maxX = Math.max(0, (this._zoomLevel - 1) * w / 2);
            const maxY = Math.max(0, (this._zoomLevel - 1) * h / 2);
            this._panX = Math.max(-maxX, Math.min(maxX, this._panX));
            this._panY = Math.max(-maxY, Math.min(maxY, this._panY));
        }
        _attachPanListeners() {
            if (this._panListenersAttached) return;
            this._panListenersAttached = true;
            this._onPanDown = e => {
                if (e.button !== 0 || this._zoomLevel <= 1.001 || !this.video || !this.video.isConnected) return;
                if (isNodeInsideOurOverlay(e.target)) return;
                if (typeof isNativePlayerControlOrInteractive === "function" && isNativePlayerControlOrInteractive(e.target, this, e.clientX, e.clientY)) return;
                const rect = getVisibleVideoRect(this.video) || getUntransformedVideoRect(this.video);
                if (!rect || e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
                this._isPanning = true;
                this._panDidDrag = false;
                this._panStartX = e.clientX;
                this._panStartY = e.clientY;
                this._panOrigX = this._panX;
                this._panOrigY = this._panY;
                if (this.video.classList) this.video.classList.add("gvc-video-panning");
            };
            this._onPanMove = e => {
                if (!this._isPanning) return;
                const dx = e.clientX - this._panStartX;
                const dy = e.clientY - this._panStartY;
                if (!this._panDidDrag && Math.hypot(dx, dy) > 4) {
                    this._panDidDrag = true;
                }
                if (this._panDidDrag) {
                    this._panX = this._panOrigX + dx;
                    this._panY = this._panOrigY + dy;
                    this._clampPan();
                    this.applyVideoTransform();
                }
            };
            this._onPanUp = () => {
                if (!this._isPanning) return;
                this._isPanning = false;
                if (this.video && this.video.classList) this.video.classList.remove("gvc-video-panning");
                if (this._panDidDrag) {
                    shouldSuppressNextClick = true;
                    if (suppressClickTimeout) clearTimeout(suppressClickTimeout);
                    suppressClickTimeout = setTimeout(() => {
                        shouldSuppressNextClick = false;
                    }, 120);
                }
                this._panDidDrag = false;
            };
            this._onPanBlur = ev => {
                if (ev && ev.target !== window) return;
                if (this._onPanUp) this._onPanUp();
            };
            window.addEventListener("pointerdown", this._onPanDown, true);
            window.addEventListener("pointermove", this._onPanMove, true);
            window.addEventListener("pointerup", this._onPanUp, true);
            window.addEventListener("pointercancel", this._onPanUp, true);
            window.addEventListener("blur", this._onPanBlur);
        }
        _detachPanListeners() {
            if (!this._panListenersAttached) return;
            this._panListenersAttached = false;
            this._isPanning = false;
            this._panDidDrag = false;
            if (this.video && this.video.classList) this.video.classList.remove("gvc-video-panning");
            if (this._onPanDown) window.removeEventListener("pointerdown", this._onPanDown, true);
            if (this._onPanMove) window.removeEventListener("pointermove", this._onPanMove, true);
            if (this._onPanUp) {
                window.removeEventListener("pointerup", this._onPanUp, true);
                window.removeEventListener("pointercancel", this._onPanUp, true);
            }
            if (this._onPanBlur) window.removeEventListener("blur", this._onPanBlur);
        }
        toggleRotateBar() {
            const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
            if (!activeControls.includes("rotate")) return;
            this.setRotateBarOpen(!this.isRotateBarOpen);
        }
        setRotateBarOpen(open) {
            this.isRotateBarOpen = open;
            if (open) {
                if (this.isLoopBarOpen) this.setLoopBarOpen(false);
                if (this.isSpeedBarOpen) this.setSpeedBarOpen(false);
                if (this.isVolumeBarOpen) this.setVolumeBarOpen(false);
                if (this.isContrastBarOpen) this.setContrastBarOpen(false);
                if (this.isBrightnessBarOpen) this.setBrightnessBarOpen(false);
                if (this.isCinemaBarOpen) this.setCinemaBarOpen(false);
                if (this.isZoomBarOpen) this.setZoomBarOpen(false);
                this.closeAllExtraFilterBars("__rotate__");
                if (this.rotateBar) this.rotateBar.classList.remove("collapsed");
                if (this.rotateBtn) this.rotateBtn.classList.add("is-expanded");
                this.updateRotateUI();
                if (!this.isHoveringAnyOverlay()) {
                    this.scheduleOverlaysAutoMinimize();
                }
            } else {
                if (this.rotateBar) this.rotateBar.classList.add("collapsed");
                if (this.rotateBtn) this.rotateBtn.classList.remove("is-expanded");
                if (!this.isAnyOverlayOpen()) {
                    this.clearOverlaysAutoMinimizeTimer();
                }
            }
            this.updatePosition();
        }
        updateRotateUI() {
            const deg = this._rotateDeg || 0;
            const active = !!(this.rotateEnabled && deg % 360 !== 0);
            const displayDeg = active ? deg : 0;
            if (this.rotateToggle) this.rotateToggle.checked = active;
            if (this.rotateSlider) this.rotateSlider.value = String(displayDeg);
            if (this.rotateReadout) this.rotateReadout.textContent = `${displayDeg}°`;
            if (this.rotateBar) this.rotateBar.classList.toggle("is-active-state", active);
            if (this.rotateBtn) this.rotateBtn.classList.toggle("is-active", active);
        }
        rotateVideo(deltaDeg = 90) {
            if (!this.video || !this.video.isConnected) return;
            const base = this.rotateEnabled ? this._rotateDeg || 0 : 0;
            this._rotateDeg = (base + deltaDeg) % 360;
            if (this._rotateDeg < 0) this._rotateDeg += 360;
            this.rotateEnabled = this._rotateDeg !== 0;
            this.applyVideoTransform();
            this.updateRotateUI();
            this.showHUD(`Rotate: ${this._rotateDeg}°`);
        }
        resetRotate() {
            if (!this.video || !this.video.isConnected) return;
            this._rotateDeg = 0;
            this.rotateEnabled = false;
            this.applyVideoTransform();
            this.updateRotateUI();
            this.showHUD("Rotate: 0°");
        }
        captureScreenshot() {
            if (!this.video || !this.video.isConnected) return;
            const vw = this.video.videoWidth;
            const vh = this.video.videoHeight;
            if (!vw || !vh) {
                this.showHUD("Screenshot: No Frame");
                return;
            }
            try {
                const deg = this.rotateEnabled ? (this._rotateDeg || 0) % 360 : 0;
                const rad = deg * Math.PI / 180;
                const cos = Math.abs(Math.cos(rad));
                const sin = Math.abs(Math.sin(rad));
                const cw = Math.max(1, Math.round(vw * cos + vh * sin));
                const ch = Math.max(1, Math.round(vw * sin + vh * cos));
                const canvas = document.createElement("canvas");
                canvas.width = cw;
                canvas.height = ch;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    this.showHUD("Screenshot Failed");
                    return;
                }
                const activeFilter = this.video.style && this.video.style.filter;
                if (activeFilter && activeFilter !== "none") {
                    ctx.filter = activeFilter;
                }
                ctx.translate(cw / 2, ch / 2);
                if (this._isMirrored) ctx.scale(-1, 1);
                if (deg) ctx.rotate(deg * Math.PI / 180);
                ctx.drawImage(this.video, -vw / 2, -vh / 2, vw, vh);
                const host = (window.location.hostname || "video").replace(/^www\./, "").replace(/[^a-z0-9.-]/gi, "_");
                const timeStr = this.formatVideoTime(this.video.currentTime || 0).replace(/:/g, "-");
                const filename = `screenshot-${host}-${timeStr}.png`;
                canvas.toBlob(blob => {
                    if (!blob) {
                        this.showHUD("Screenshot Blocked");
                        return;
                    }
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = filename;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 5e3);
                    if (navigator.clipboard && typeof navigator.clipboard.write === "function" && typeof ClipboardItem !== "undefined") {
                        navigator.clipboard.write([ new ClipboardItem({
                            "image/png": blob
                        }) ]).then(() => this.showHUD("Screenshot Saved & Copied")).catch(() => this.showHUD("Screenshot Saved"));
                    } else {
                        this.showHUD("Screenshot Saved");
                    }
                }, "image/png");
            } catch (err) {
                this.showHUD("Screenshot Blocked");
            }
        }
        resetPerVideoVisualState() {
            if (this.cinemaEnabled || activeCinemaCtrl === this) {
                this.cinemaEnabled = false;
                updateCinemaBackdrop(this);
                this.updateCinemaUI();
            }
            if (this._isMirrored || this.rotateEnabled || this._rotateDeg !== 0 || this._zoomLevel > 1.001 || this._panX !== 0 || this._panY !== 0) {
                this._isMirrored = false;
                this.rotateEnabled = false;
                this._rotateDeg = 0;
                this._zoomLevel = 1;
                this._panX = 0;
                this._panY = 0;
                this._detachPanListeners();
                this.applyVideoTransform();
                this.updateRotateUI();
                this.updateZoomUI();
            }
            if ((this._isFillActive || this._fillMode && this._fillMode !== "normal") && this.video && this.video.classList) {
                try {
                    this.video.classList.remove("gvc-video-fill", "gvc-video-fill-stretch", "gvc-video-fill-cover");
                } catch (e) {}
                this._isFillActive = false;
                this._fillMode = "normal";
            }
            if (this._isCleanViewActive) {
                this.restoreCleanView();
            }
            if (this.contrastEnabled) {
                this.contrastEnabled = false;
                this.applyContrastFilter();
            }
            if (this.brightnessEnabled) {
                this.brightnessEnabled = false;
                this.applyBrightnessFilter();
            }
            if (this.extraFilters) {
                for (const [id, st] of Object.entries(this.extraFilters)) {
                    if (st && st.enabled) {
                        st.enabled = false;
                        this.applyExtraFilter(id);
                    }
                }
            }
        }
        updateVolumeUI() {
            if (!this.video) return;
            const effective = this.getEffectiveVolume();
            const isMuted = !!(this.video.muted || this.video.volume === 0 || effective === 0);
            const pct = Math.round(effective * 100);
            const maxPct = currentConfig.volumeBoostEnabled ? 600 : 100;
            if (this.volumeSlider) {
                this.volumeSlider.max = maxPct;
                this.volumeSlider.value = isMuted ? 0 : Math.min(maxPct, pct);
                this.volumeSlider.classList.toggle("is-muted", isMuted);
            }
            if (this.volumeReadout) {
                if (isMuted) {
                    this.volumeReadout.textContent = "Muted";
                } else {
                    this.volumeReadout.textContent = `${pct}%`;
                }
            }
            if (this.volumeToggle) {
                this.volumeToggle.checked = isMuted;
                if (this.volumeToggle.parentElement) {
                    this.volumeToggle.parentElement.title = isMuted ? "Unmute (M)" : "Mute (M)";
                }
            }
            if (this.volumeBtn) {
                setSvgIcon(this.volumeBtn, isMuted ? ICONS.unmute : ICONS.volume);
                this.volumeBtn.title = isMuted ? "Volume (Muted)" : "Volume";
                this.volumeBtn.classList.toggle("is-muted", isMuted);
            }
        }
        onLoopToggleChange() {
            this.normalizeLoopInputs();
            let s = this.getLoopStartTime();
            let e = this.getLoopEndTime();
            if (this.loopToggle.checked) {
                if (e <= s) {
                    if (this.video.duration && this.video.duration > s) {
                        const dur = Math.floor(this.video.duration);
                        this.endMInput.value = Math.floor(dur / 60);
                        this.endSInput.value = dur % 60;
                        e = this.getLoopEndTime();
                    } else {
                        e = s + 5;
                        this.endMInput.value = Math.floor(e / 60);
                        this.endSInput.value = e % 60;
                    }
                }
                this.isLooping = true;
                this.loopEnabled = true;
                this.userExplicitlyToggledLoop = true;
                this.video.loop = false;
                if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                if (this.loopBtn) {
                    this.loopBtn.classList.add("is-looping");
                    this.triggerSubBtnPulse(this.loopBtn);
                }
                if (this.subButtons && this.subButtons["loop"]) {
                    this.subButtons["loop"].classList.add("is-looping");
                    this.triggerSubBtnPulse(this.subButtons["loop"]);
                }
                if (this.video.currentTime < s || this.video.currentTime >= e) {
                    this.video.currentTime = s;
                }
                const sStr = `${this.startMInput.value}:${String(this.startSInput.value).padStart(2, "0")}`;
                const eStr = `${this.endMInput.value}:${String(this.endSInput.value).padStart(2, "0")}`;
                const isAutoScroll = isAutoScrollShortsActiveForCurrentPage(this);
                this.showHUD(`Loop: ${sStr} - ${eStr}`);
            } else {
                this.isLooping = false;
                this.loopEnabled = false;
                this.video.loop = false;
                if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                this.userExplicitlyToggledLoop = true;
                if (this.loopBtn) {
                    this.loopBtn.classList.remove("is-looping");
                    this.triggerSubBtnPulse(this.loopBtn);
                }
                if (this.subButtons && this.subButtons["loop"]) {
                    this.subButtons["loop"].classList.remove("is-looping");
                    this.triggerSubBtnPulse(this.subButtons["loop"]);
                }
                const isAutoScroll = isAutoScrollShortsActiveForCurrentPage(this);
                this.showHUD("Loop: OFF", true);
            }
            this.updateState();
        }
        toggleRepeat() {
            this.userExplicitlyToggledLoop = true;
            const isAutoScroll = isAutoScrollShortsActiveForCurrentPage(this);
            if (this.isLooping) {
                this.isLooping = false;
                if (this.loopToggle) this.loopToggle.checked = false;
                this.loopEnabled = false;
                this.video.loop = false;
                if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                if (!this.isLoopBarOpen) {
                    this.resetLoopInputs();
                }
                this.showHUD("Loop: OFF", true);
            } else {
                const nextState = !this.isLoopActive();
                this.loopEnabled = nextState;
                this.video.loop = nextState;
                if (nextState) {
                    this.video.setAttribute("loop", "");
                    this.resetLoopInputs();
                } else {
                    if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                }
                if (this.loopToggle) {
                    this.loopToggle.checked = nextState;
                }
                if (nextState) {
                    this.showHUD("Loop: ON");
                } else {
                    this.showHUD("Loop: OFF", true);
                }
            }
            this.updateState();
        }
        applyAutoScrollLoopPolicy() {
            if (!this.video || !this.video.isConnected) return;
            if (this.userExplicitlyToggledLoop) {
                return;
            }
            if (isAutoScrollShortsActiveForCurrentPage(this)) {
                if (this.loopEnabled || this.video.loop || this.video.hasAttribute("loop")) {
                    this.loopEnabled = false;
                    this.video.loop = false;
                    if (this.video.hasAttribute("loop")) {
                        this.video.removeAttribute("loop");
                    }
                    if (this.container) {
                        this.updateState();
                    }
                }
            } else {
                const desiredLoop = getEffectiveLoopPreference(this);
                if (this.loopEnabled !== desiredLoop || this.video.loop !== desiredLoop || desiredLoop && !this.video.hasAttribute("loop")) {
                    this.loopEnabled = desiredLoop;
                    this.video.loop = desiredLoop;
                    if (!desiredLoop && this.video.hasAttribute("loop")) {
                        this.video.removeAttribute("loop");
                    } else if (desiredLoop) {
                        this.video.setAttribute("loop", "");
                    }
                    if (this.container) {
                        this.updateState();
                    }
                }
            }
        }
        checkAndTriggerAutoScroll(reason) {
            if (!isAutoScrollShortsActiveForCurrentPage(this)) return;
            if (isVideoLoopingActive(this)) return;
            const now = Date.now();
            if (now - lastGlobalAutoScrollNavTimestamp < 1800) {
                return;
            }
            if (this._lastAutoScrollTrigger && now - this._lastAutoScrollTrigger < 1800) {
                return;
            }
            lastGlobalAutoScrollNavTimestamp = now;
            this._lastAutoScrollTrigger = now;
            try {
                if (this.video && !this.video.paused) {
                    pauseVideoBypassingBgPlay(this.video);
                }
            } catch (e) {}
            setTimeout(() => {
                if (!isAutoScrollShortsActiveForCurrentPage(this)) return;
                if (isVideoLoopingActive(this)) return;
                triggerUniversalNextVideo(this.video, this);
            }, 50);
        }
        seek(seconds) {
            if (!this.video) return;
            if (typeof seconds !== "number" || !Number.isFinite(seconds)) return;
            const duration = this.video.duration;
            let maxDuration = Infinity;
            if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
                maxDuration = duration;
            } else if (duration === Infinity) {
                maxDuration = Infinity;
                if (this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        maxDuration = this.video.seekable.end(this.video.seekable.length - 1);
                    } catch (e) {}
                }
            } else if (this.video.seekable && this.video.seekable.length > 0) {
                try {
                    maxDuration = this.video.seekable.end(this.video.seekable.length - 1);
                } catch (e) {}
            } else {
                return;
            }
            const curTime = typeof this.video.currentTime === "number" && Number.isFinite(this.video.currentTime) ? this.video.currentTime : 0;
            const targetTime = Math.max(0, Math.min(maxDuration, curTime + seconds));
            if (!Number.isFinite(targetTime) || isNaN(targetTime)) return;
            this._lastSeekTime = Date.now();
            try {
                this.video.currentTime = targetTime;
            } catch (e) {
                return;
            }
            const absSecs = Math.abs(seconds);
            const sign = seconds > 0 ? `+ ${absSecs}` : `- ${absSecs}`;
            const isReverse = seconds < 0;
            this.showHUD(sign, isReverse);
        }
        seekToSegment(digit) {
            if (!this.video) return;
            const duration = this.video.duration;
            if (!duration || isNaN(duration) || !isFinite(duration) || duration <= 0) {
                return;
            }
            this._lastSeekTime = Date.now();
            const fraction = digit / 10;
            const prevTime = typeof this.video.currentTime === "number" && Number.isFinite(this.video.currentTime) ? this.video.currentTime : 0;
            const targetTime = Math.max(0, Math.min(duration, duration * fraction));
            if (!Number.isFinite(targetTime) || isNaN(targetTime)) return;
            try {
                this.video.currentTime = targetTime;
            } catch (e) {
                return;
            }
            const isReverse = targetTime < prevTime;
            this.showHUD(this.formatVideoTime(targetTime), isReverse);
        }
        stepFrame(frames) {
            if (!this.video) return;
            if (typeof frames !== "number" || !Number.isFinite(frames) || frames === 0) return;
            const duration = this.video.duration;
            let maxDuration = Infinity;
            if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
                maxDuration = duration;
            } else if (duration === Infinity) {
                maxDuration = Infinity;
                if (this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        maxDuration = this.video.seekable.end(this.video.seekable.length - 1);
                    } catch (e) {}
                }
            } else if (this.video.seekable && this.video.seekable.length > 0) {
                try {
                    maxDuration = this.video.seekable.end(this.video.seekable.length - 1);
                } catch (e) {}
            } else {
                return;
            }
            try {
                if (!this.video.paused) {
                    notifyBackgroundPlayGesture();
                    try {
                        this.video.__gvc_bypass_pause = true;
                        if (this.video.dataset) this.video.dataset.gvcBypassPause = "true";
                    } catch (_) {}
                    try {
                        this.video.pause();
                    } finally {
                        try {
                            delete this.video.__gvc_bypass_pause;
                            if (this.video.dataset && this.video.dataset.gvcBypassPause) {
                                delete this.video.dataset.gvcBypassPause;
                            }
                        } catch (_) {}
                    }
                }
            } catch (e) {}
            const frameDelta = 1 / 30 * frames;
            const curTime = typeof this.video.currentTime === "number" && Number.isFinite(this.video.currentTime) ? this.video.currentTime : 0;
            const targetTime = Math.max(0, Math.min(maxDuration, curTime + frameDelta));
            if (!Number.isFinite(targetTime) || isNaN(targetTime)) return;
            try {
                this.video.currentTime = targetTime;
            } catch (e) {
                return;
            }
            const label = frames > 0 ? "+1 Frame" : "-1 Frame";
            this.showHUD(label, frames < 0);
        }
        togglePlay() {
            this.togglePlayPause();
        }
        togglePlayPause(silent = false) {
            notifyBackgroundPlayGesture();
            this._userExplicitlyToggledPlay = true;
            this._wasPlayingOnCtrlEnter = false;
            this._hasAppliedInitialPlayState = true;
            const playHudToken = (this._playHudCheckToken || 0) + 1;
            this._playHudCheckToken = playHudToken;
            let lastShownPaused = null;
            const syncPlayHudToActual = () => {
                if (silent || this._isDestroyed || !this.video || !this.video.isConnected) return;
                if (this._playHudCheckToken !== playHudToken) return;
                const actualPaused = !!(this.video.paused || this.video.ended);
                if (lastShownPaused !== null && actualPaused !== lastShownPaused) {
                    lastShownPaused = actualPaused;
                    if (this.hud && this.hud.classList.contains("active")) {
                        this.showHUD(actualPaused ? "Paused" : "Playing", false, true);
                    }
                    this.updateState();
                }
            };
            if (this.video.paused || this.video.ended) {
                try {
                    if (this.video) {
                        delete this.video.__gvc_bypass_pause;
                        if (this.video.dataset && this.video.dataset.gvcBypassPause) {
                            delete this.video.dataset.gvcBypassPause;
                        }
                    }
                } catch (_) {}
                this._userRequestedPause = false;
                if (this.video.ended || this.video.duration && isFinite(this.video.duration) && Math.abs(this.video.currentTime - this.video.duration) < .3) {
                    this.video.currentTime = 0;
                }
                const playPromise = this.video.play();
                if (playPromise !== undefined && typeof playPromise.catch === "function") {
                    playPromise.catch(err => {
                        try {
                            if (this.video) {
                                delete this.video.__gvc_bypass_pause;
                                if (this.video.dataset && this.video.dataset.gvcBypassPause) {
                                    delete this.video.dataset.gvcBypassPause;
                                }
                            }
                        } catch (_) {}
                        syncPlayHudToActual();
                    });
                }
                if (!silent) {
                    lastShownPaused = false;
                    this.showHUD("Playing");
                    setTimeout(syncPlayHudToActual, 180);
                    setTimeout(syncPlayHudToActual, 420);
                }
            } else {
                this._userRequestedPause = true;
                try {
                    if (this.video) {
                        this.video.__gvc_bypass_pause = true;
                        if (this.video.dataset) this.video.dataset.gvcBypassPause = "true";
                    }
                } catch (_) {}
                try {
                    this.video.pause();
                } finally {
                    try {
                        if (this.video) {
                            delete this.video.__gvc_bypass_pause;
                            if (this.video.dataset && this.video.dataset.gvcBypassPause) {
                                delete this.video.dataset.gvcBypassPause;
                            }
                        }
                    } catch (_) {}
                }
                if (!silent) {
                    const actualPausedNow = !!(this.video.paused || this.video.ended);
                    lastShownPaused = actualPausedNow;
                    this.showHUD(actualPausedNow ? "Paused" : "Playing", false, !actualPausedNow);
                    setTimeout(syncPlayHudToActual, 180);
                    setTimeout(syncPlayHudToActual, 420);
                }
                const v = this.video;
                const ensurePaused = () => {
                    if (v && v.isConnected && !v.paused && this._userExplicitlyToggledPlay && this._userRequestedPause) {
                        try {
                            v.__gvc_bypass_pause = true;
                            if (v.dataset) v.dataset.gvcBypassPause = "true";
                        } catch (_) {}
                        try {
                            v.pause();
                        } catch (e) {} finally {
                            try {
                                delete v.__gvc_bypass_pause;
                                if (v.dataset && v.dataset.gvcBypassPause) {
                                    delete v.dataset.gvcBypassPause;
                                }
                            } catch (_) {}
                        }
                    }
                };
                setTimeout(ensurePaused, 30);
                setTimeout(ensurePaused, 100);
                setTimeout(ensurePaused, 250);
            }
        }
        async togglePiP() {
            const updatePipVisual = active => {
                if (this.pipBtn) this.pipBtn.classList.toggle("is-active", active);
                if (this.subButtons && this.subButtons["pip"]) this.subButtons["pip"].classList.toggle("is-active", active);
            };
            try {
                if (document.pictureInPictureElement === this.video) {
                    await document.exitPictureInPicture();
                    updatePipVisual(false);
                } else if (document.pictureInPictureElement) {
                    try {
                        await document.exitPictureInPicture();
                    } catch (e) {}
                    if (this.video && typeof this.video.requestPictureInPicture === "function") {
                        await this.video.requestPictureInPicture();
                        updatePipVisual(true);
                    }
                } else {
                    if (this.video && typeof this.video.requestPictureInPicture === "function") {
                        await this.video.requestPictureInPicture();
                        updatePipVisual(true);
                    } else if (this.video && this.video.webkitSetPresentationMode) {
                        const isPip = this.video.webkitPresentationMode === "picture-in-picture";
                        this.video.webkitSetPresentationMode(isPip ? "inline" : "picture-in-picture");
                        updatePipVisual(!isPip);
                    }
                }
            } catch (err) {
                try {
                    if (document.pictureInPictureElement) {
                        await document.exitPictureInPicture();
                        updatePipVisual(false);
                    }
                } catch (e2) {}
            }
        }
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
                this._fsSubObserver = new MutationObserver(() => {
                    if (!this._isPageFullscreen) return;
                    const found = findSubtitleContainersInRoot(playerRoot, this.video);
                    found.forEach(el => {
                        if (!this._fsSubInlineStyles || !this._fsSubInlineStyles.has(el)) {
                            promoteEl(el);
                        } else if (el.dataset && !el.dataset.gvcFsSubChecked) {
                            this._checkAndBoostTinySubtitles(el);
                        }
                    });
                });
                this._fsSubObserver.observe(playerRoot, {
                    childList: true,
                    subtree: true
                });
            } catch (_) {}
        }
        restoreForcedFullscreenSubtitles() {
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
                if (el.hasAttribute && el.hasAttribute("hidden")) return false;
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
            const fsSelectors = '.ytp-fullscreen-button, button[data-title-no-tooltip="Full screen"], button[aria-label*="Fullscreen" i], button[aria-label*="Full screen" i], button[title*="Fullscreen" i], button[title*="Full screen" i], [data-testid*="fullscreen" i], button[name*="fullscreen" i], .vjs-fullscreen-control, .plyr__control--fullscreen, .jw-icon-fullscreen, shreddit-fullscreen-button, .xgplayer-fullscreen, xg-icon.xgplayer-fullscreen, [data-e2e*="fullscreen" i], [class*="xgplayer-fullscreen" i], [class*="fullscreenBtn" i], .xg-icon-fullscreen, div.xgplayer-icon-fullscreen, button[class*="fullscreen" i]';
            const findVisibleIn = scope => {
                if (!scope || typeof scope.querySelectorAll !== "function") return null;
                const matches = scope.querySelectorAll(fsSelectors);
                for (let i = 0; i < matches.length; i++) {
                    const btn = matches[i];
                    if (btn && !btn.closest(".omni-shadow-host") && this._isControlElementRendered(btn)) {
                        return btn;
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
        hasNativePlayerControls() {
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
            const activeFsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (activeFsEl === this.video) {
                return Boolean(this.video.hasAttribute("controls") || this.video.controls === true);
            }
            try {
                const fsBtn = this.findNativeFullscreenButton();
                if (fsBtn && fsBtn.isConnected) {
                    return true;
                }
            } catch (e) {}
            try {
                const player = this.video && typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, [class*="player-container" i], [class*="video-player" i], .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : this.video ? this.video.parentElement : null;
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
                const strictSliderSelector = 'input[type="range"]:not([class*="omni-"]), [role="slider"]:not([class*="omni-"])';
                const hasStrictControlsIn = scope => {
                    if (!scope || typeof scope.querySelectorAll !== "function") return false;
                    const bars = scope.querySelectorAll(strictBarSelector);
                    for (let i = 0; i < bars.length; i++) {
                        if (!bars[i].closest(".omni-shadow-host") && this._isControlElementRendered(bars[i])) return true;
                    }
                    const sliders = scope.querySelectorAll(strictSliderSelector);
                    for (let i = 0; i < sliders.length; i++) {
                        if (!sliders[i].closest(".omni-shadow-host") && this._isControlElementRendered(sliders[i])) return true;
                    }
                    return false;
                };
                if (activeFsEl && activeFsEl !== this.video && activeFsEl !== document.body && activeFsEl !== document.documentElement && isVideoInFullscreen(this.video, activeFsEl)) {
                    if (hasStrictControlsIn(activeFsEl)) return true;
                }
                const tightAncestors = this._getTightPlayerAncestors(5);
                for (let i = 0; i < tightAncestors.length; i++) {
                    if (hasStrictControlsIn(tightAncestors[i])) return true;
                }
                if (this._isSingleVideoEmbedFrame()) {
                    if (hasStrictControlsIn(document.body || document)) return true;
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
                this._wasGlobalForcedBeforeFs = isControlsForcedGlobal;
            }
        }
        restorePreFullscreenControlsState() {
            if (this._wasControlsForcedBeforeFs !== undefined && this._wasControlsForcedBeforeFs !== null) {
                const restoreState = this._wasControlsForcedBeforeFs;
                const restoreGlobal = this._wasGlobalForcedBeforeFs;
                this._wasControlsForcedBeforeFs = null;
                this._wasGlobalForcedBeforeFs = null;
                isControlsForcedGlobal = restoreGlobal;
                this.isControlsForced = restoreState;
                if (this.controlsBar) {
                    if (restoreState) {
                        this.controlsBar.classList.remove("hidden");
                        this.controlsBar.classList.remove("hover-hidden");
                        this.updatePosition();
                        this.invalidateFullscreenCache();
                        this.updateControlsBarState(true);
                        if (currentConfig.autoHideButtons !== false) {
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
            if (wasBarForced && wasBarVisible && this.controlsBar && !isGloballyPaused && !isDomainExcluded() && !isGloballyHidden && !isSupportActive) {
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
            this.showHUD(this._isMirrored ? "Mirrored: ON" : "Mirrored: OFF", !this._isMirrored);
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
                this.showHUD("Clean Video: OFF", true);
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
            const keepSubs = currentConfig.cleanViewKeepSubtitles !== false;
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
                    try {
                        const subSelector = GVC_SUBTITLE_SELECTOR;
                        const subEls = container.querySelectorAll(subSelector);
                        subEls.forEach(subEl => {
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
                        });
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
            this.showHUD("Clean Video: ON");
        }
        async toggleFullscreen() {
            try {
                ensurePageFullscreenStyles(document);
                const rootNode = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
                if (rootNode && rootNode !== document) {
                    ensurePageFullscreenStyles(rootNode);
                }
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                const isFullscreen = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video") || document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active") || !!fsEl);
                const nativeFsBtn = this.findNativeFullscreenButton();
                if (isFullscreen) {
                    this._stopCorruptionWatchdog();
                    const activeFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                    if (activeFs) {
                        try {
                            if (document.exitFullscreen) await document.exitFullscreen(); else if (document.webkitExitFullscreen) await document.webkitExitFullscreen(); else if (document.mozCancelFullScreen) await document.mozCancelFullScreen(); else if (document.msExitFullscreen) await document.msExitFullscreen();
                        } catch (e) {}
                    } else if (nativeFsBtn && typeof nativeFsBtn.click === "function") {
                        try {
                            nativeFsBtn.click();
                        } catch (e) {}
                    }
                    if (this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video") || document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active")) {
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
                            el.style.removeProperty("display");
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
                const hasNativeControls = typeof this.hasNativePlayerControls === "function" && this.hasNativePlayerControls();
                if (hasNativeControls || isNestedFrame) {
                    if (nativeFsBtn && typeof nativeFsBtn.click === "function") {
                        try {
                            nativeFsBtn.click();
                            this._startCorruptionWatchdog();
                            activeHoveredCtrl = this;
                            lastHoveredCtrl = this;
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
                    const playerContainer = this.video && typeof this.video.closest === "function" ? this.video.closest('.html5-video-player, [data-player], .player-container, .video-js, .jwplayer, .plyr, .vimeo-player, shreddit-player, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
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
                        const req = fsCandidate ? fsCandidate.requestFullscreen || fsCandidate.webkitRequestFullscreen || fsCandidate.mozRequestFullScreen || fsCandidate.msRequestFullscreen : null;
                        if (!req) continue;
                        try {
                            await req.call(fsCandidate);
                            this._startCorruptionWatchdog();
                            activeHoveredCtrl = this;
                            lastHoveredCtrl = this;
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
                await this.enterForcedFullscreen();
            } catch (err) {
                console.warn("Force fullscreen error:", err);
            }
        }
        async enterForcedFullscreen() {
            ensurePageFullscreenStyles(document);
            const rootNode = this.video && typeof this.video.getRootNode === "function" ? this.video.getRootNode() : null;
            if (rootNode && rootNode !== document) {
                ensurePageFullscreenStyles(rootNode);
            }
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
            if (this.video && !this._fsOrigPause) {
                this._fsOrigPause = this.video.pause;
                const ctrl = this;
                this.video.pause = function(...args) {
                    const isUserGesture = Date.now() - lastUserInteractionTime < 450 || ctrl._userRequestedPause || ctrl._isScrubbing;
                    if (ctrl._isPageFullscreen && !isUserGesture) {
                        return;
                    }
                    return ctrl._fsOrigPause.apply(this, args);
                };
            }
            const hasNativeControls = typeof this.hasNativePlayerControls === "function" && this.hasNativePlayerControls();
            if (!hasNativeControls) {
                this.isControlsForced = true;
                if (this.controlsBar) {
                    this.controlsBar.classList.remove("hidden");
                    this.controlsBar.classList.remove("hover-hidden");
                    this.controlsBar.style.display = "";
                    this.controlsBar.style.visibility = "";
                    this.updateControlsBarState();
                    if (currentConfig.autoHideButtons !== false) {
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
                            if (!ctrl.video || ctrl.video.paused || ctrl.video.ended || !ctrl.video.isConnected || ctrl.video.offsetWidth === 0) {
                                ctrl.handlePlaybackCorruption("backdrop click on inactive video");
                            }
                        }
                    }
                });
            }
            this._fsResetAncestors = [];
            this._fsResetInlineStyles = new Map;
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
                    this._fsResetInlineStyles.set(el, prev);
                    this._fsResetAncestors.push(el);
                    el.classList.add("gvc-page-fullscreen-ancestor");
                    el.style.setProperty("transform", "none", "important");
                    el.style.setProperty("will-change", "none", "important");
                    el.style.setProperty("contain", "none", "important");
                    el.style.setProperty("perspective", "none", "important");
                    el.style.setProperty("filter", "none", "important");
                    el.style.setProperty("backdrop-filter", "none", "important");
                    el.style.setProperty("clip-path", "none", "important");
                    el.style.setProperty("clip", "auto", "important");
                    el.style.setProperty("mask", "none", "important");
                    el.style.setProperty("-webkit-mask", "none", "important");
                    const comp = window.getComputedStyle(el);
                    const isScrollable = el.scrollHeight > el.clientHeight && (comp.overflowY === "auto" || comp.overflowY === "scroll") || el.scrollWidth > el.clientWidth && (comp.overflowX === "auto" || comp.overflowX === "scroll") || el.scrollTop > 0 || el.scrollLeft > 0;
                    if (isScrollable) {
                        prev.savedScrollTop = el.scrollTop;
                        prev.savedScrollLeft = el.scrollLeft;
                    } else {
                        el.style.setProperty("overflow", "visible", "important");
                        el.style.setProperty("overflow-x", "visible", "important");
                        el.style.setProperty("overflow-y", "visible", "important");
                    }
                    el.style.setProperty("content-visibility", "visible", "important");
                    el.style.setProperty("z-index", "2147483640", "important");
                    if (comp.position === "static") {
                        el.style.setProperty("position", "relative", "important");
                    }
                } catch (e) {}
            }
            this._fsSuppressedElements = [];
            const suppressSelectors = [ "#masthead-container", "ytd-masthead", "#guide", "#guide-wrapper", "ytd-guide-renderer", "ytd-mini-guide-renderer", "tp-yt-app-drawer", "ytd-rich-grid-renderer > #header", "#chips-wrapper", "#chips", "ytd-feed-filter-chip-bar-renderer", "yt-related-chip-cloud-renderer", "header", "nav", "aside", '[role="banner"]', '[role="navigation"]', "reddit-header-large", "reddit-sidebar-nav", "#reddit-header", "ytd-video-preview #hover-overlays", "ytd-video-preview .ytp-inline-preview-scrim", "ytd-video-preview .ytp-inline-preview-ui", "ytd-video-preview .ytp-chrome-top", "ytd-video-preview .ytp-chrome-bottom", '[data-e2e*="side-nav" i]', '[data-e2e*="nav" i]', 'div[class*="DivSideNav" i]', 'div[class*="DivHeaderContainer" i]', 'div[class*="DivHeader" i]', 'header[class*="DivHeader" i]', 'div[class*="DivNavWrapper" i]', 'div[class*="DivProfileNav" i]', '[data-e2e="feed-action-item"]', '[class*="DivActionItemContainer" i]', '[class*="DivContentContainer" i]', '[class*="DivDescription" i]', '[class*="DivMusic" i]', '[data-e2e="browse-floting"]', '[class*="DivFloating" i]' ].join(", ");
            const subPlayerRoot = findPlayerContainerForSubtitles(this.video);
            const activeSubEls = subPlayerRoot ? findSubtitleContainersInRoot(subPlayerRoot, this.video) : [];
            const fixedCandidates = document.querySelectorAll(suppressSelectors);
            fixedCandidates.forEach(cand => {
                const touchesSub = activeSubEls.some(s => s === cand || cand.contains(s) || s.contains(cand));
                if (!touchesSub && !this._fsResetAncestors.includes(cand) && cand !== this.host && !cand.contains(this.video) && !this.video.contains(cand)) {
                    try {
                        cand.classList.add("gvc-page-fullscreen-suppressed");
                        cand.style.setProperty("display", "none", "important");
                        this._fsSuppressedElements.push(cand);
                    } catch (e) {}
                }
            });
            if (document.documentElement) document.documentElement.classList.add("gvc-page-fullscreen-active");
            if (document.body) document.body.classList.add("gvc-page-fullscreen-active");
            if (this.video && this.video.parentNode) {
                try {
                    if (this._fsPlaceholder) {
                        try {
                            this._fsPlaceholder.remove();
                        } catch (e) {}
                        this._fsPlaceholder = null;
                    }
                    const rect = this.video.getBoundingClientRect();
                    const comp = window.getComputedStyle(this.video);
                    const ph = document.createElement("div");
                    ph.id = "gvc-fs-placeholder";
                    ph.setAttribute("data-gvc-fs-placeholder", "true");
                    const w = rect.width > 0 ? rect.width : this.video.clientWidth || 300;
                    const h = rect.height > 0 ? rect.height : this.video.clientHeight || 400;
                    ph.style.setProperty("display", comp.display === "inline" || comp.display === "inline-block" ? "inline-block" : "block", "important");
                    ph.style.setProperty("width", `${w}px`, "important");
                    ph.style.setProperty("height", `${h}px`, "important");
                    ph.style.setProperty("min-width", `${w}px`, "important");
                    ph.style.setProperty("min-height", `${h}px`, "important");
                    ph.style.setProperty("max-width", comp.maxWidth !== "none" ? comp.maxWidth : `${w}px`, "important");
                    ph.style.setProperty("max-height", comp.maxHeight !== "none" ? comp.maxHeight : `${h}px`, "important");
                    ph.style.setProperty("visibility", "hidden", "important");
                    ph.style.setProperty("pointer-events", "none", "important");
                    ph.style.setProperty("opacity", "0", "important");
                    ph.style.setProperty("margin", comp.margin || "0", "important");
                    ph.style.setProperty("padding", "0", "important");
                    ph.style.setProperty("border", "none", "important");
                    ph.style.setProperty("box-sizing", comp.boxSizing || "border-box", "important");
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
                this.video.style.setProperty("transform", this._isMirrored ? "scaleX(-1)" : "none", "important");
                this.video.style.setProperty("opacity", "1", "important");
                this.video.style.setProperty("visibility", "visible", "important");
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
            }
            const isTikTok = (window.location.hostname || "").includes("tiktok.com");
            const otherMediaSelector = isTikTok ? 'video, .xgplayer-dynamicbg, [class*="xgplayer-dynamicbg" i]' : "video";
            const allOtherMedia = document.querySelectorAll(otherMediaSelector);
            allOtherMedia.forEach(media => {
                if (media !== this.video && !this.video.contains(media) && !media.contains(this.video)) {
                    try {
                        if (media.tagName === "VIDEO" && !media.paused) {
                            try {
                                media.pause();
                            } catch (e) {}
                        }
                        media.classList.add("gvc-page-fullscreen-suppressed");
                        media.style.setProperty("display", "none", "important");
                        this._fsSuppressedElements.push(media);
                    } catch (e) {}
                }
            });
            const previewWrapper = this.video && typeof this.video.closest === "function" ? this.video.closest("ytd-video-preview") : null;
            if (previewWrapper && previewWrapper !== playerContainer && previewWrapper !== hostEl) {
                previewWrapper.classList.add("gvc-page-fullscreen-player");
                this._fsPreviewWrapper = previewWrapper;
                previewWrapper.style.setProperty("position", "fixed", "important");
                previewWrapper.style.setProperty("top", "0px", "important");
                previewWrapper.style.setProperty("left", "0px", "important");
                previewWrapper.style.setProperty("width", "100vw", "important");
                previewWrapper.style.setProperty("height", "100vh", "important");
                previewWrapper.style.setProperty("z-index", "2147483640", "important");
            }
            const rootEl = document.documentElement;
            const requestFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen || rootEl.mozRequestFullScreen || rootEl.msRequestFullscreen;
            if (requestFs && !document.fullscreenElement) {
                try {
                    await requestFs.call(rootEl);
                } catch (fsErr) {}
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
            activeHoveredCtrl = this;
            lastHoveredCtrl = this;
            this.updatePosition();
            try {
                if (this.video) {
                    if (!this.video.hasAttribute("tabindex")) this.video.tabIndex = -1;
                    this.video.focus({
                        preventScroll: true
                    });
                }
            } catch (e) {}
            if (typeof unhideCursor === "function") {
                unhideCursor();
            }
            if (typeof scheduleCursorInactivityTimer === "function") {
                scheduleCursorInactivityTimer();
            }
            try {
                const h = (window.location.hostname || "").toLowerCase();
                const isYtHost = h.includes("youtube.com") || h.includes("youtube-nocookie.com");
                const ytPlayer = isYtHost && this.video && typeof this.video.closest === "function" ? this.video.closest(".html5-video-player") : null;
                const isYtInlinePlayer = !!(ytPlayer && ytPlayer.id !== "movie_player");
                if (isYtInlinePlayer) {
                    document.querySelectorAll('.html5-video-player[data-gvc-yt-quality-target="1"]').forEach(el => {
                        if (el !== ytPlayer) delete el.dataset.gvcYtQualityTarget;
                    });
                    ytPlayer.dataset.gvcYtQualityTarget = "1";
                    this._ytQualityPlayer = ytPlayer;
                    this._ytFeedQualityBoosted = true;
                    window.dispatchEvent(new CustomEvent("__gvc_yt_feed_quality__", {
                        detail: "high"
                    }));
                    [ 350, 900 ].forEach(delay => {
                        setTimeout(() => {
                            if (this._isPageFullscreen && this._ytFeedQualityBoosted) {
                                try {
                                    window.dispatchEvent(new CustomEvent("__gvc_yt_feed_quality__", {
                                        detail: "high"
                                    }));
                                } catch (_) {}
                            }
                        }, delay);
                    });
                }
            } catch (_) {}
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
            this._isPageFullscreen = false;
            this._enteredWithNativeFs = false;
            if (this._ytFeedQualityBoosted) {
                this._ytFeedQualityBoosted = false;
                try {
                    window.dispatchEvent(new CustomEvent("__gvc_yt_feed_quality__", {
                        detail: "auto"
                    }));
                } catch (_) {}
                try {
                    if (this._ytQualityPlayer && this._ytQualityPlayer.dataset) {
                        delete this._ytQualityPlayer.dataset.gvcYtQualityTarget;
                    }
                } catch (_) {}
                this._ytQualityPlayer = null;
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
                } else {
                    vProps.forEach(p => this.video.style.removeProperty(p));
                }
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
                [ "position", "top", "left", "width", "height", "z-index", "background" ].forEach(p => this._fsPreviewWrapper.style.removeProperty(p));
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
                                const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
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
                        el.style.removeProperty("display");
                    } catch (e) {}
                });
                this._fsSuppressedElements = [];
            }
            try {
                document.querySelectorAll(".gvc-page-fullscreen-suppressed").forEach(el => {
                    el.classList.remove("gvc-page-fullscreen-suppressed");
                    el.style.removeProperty("display");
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
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fsEl) {
                try {
                    if (document.exitFullscreen) {
                        await document.exitFullscreen();
                    } else if (document.webkitExitFullscreen) {
                        await document.webkitExitFullscreen();
                    } else if (document.mozCancelFullScreen) {
                        await document.mozCancelFullScreen();
                    } else if (document.msExitFullscreen) {
                        await document.msExitFullscreen();
                    }
                } catch (e) {}
            }
            if (typeof unhideCursor === "function") {
                unhideCursor();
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
            if (this._isDestroyed || isContextCleanedUp) return;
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
            const isCurrentlyFs = !!(this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video") || document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active") || document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
            if (!isCurrentlyFs) {
                return;
            }
            if (typeof window !== "undefined" && window.__GVC_DEBUG__) {
                console.warn(`[GVC] Playback failure / quit detected (${reason}). Auto-quitting fullscreen.`);
            }
            this._stopCorruptionWatchdog();
            try {
                this.exitForcedFullscreen();
            } catch (err) {}
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fsEl) {
                try {
                    if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); else if (document.mozCancelFullScreen) document.mozCancelFullScreen(); else if (document.msExitFullscreen) document.msExitFullscreen();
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
                    el.style.removeProperty("display");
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
            if (typeof unhideCursor === "function") unhideCursor();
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
                    if (Date.now() - (this._fsEnterTime || 0) < 1e3) {
                        return;
                    }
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
                    if (previewWidget && !isActivelyPlaying) {
                        if (previewWidget.hasAttribute("hidden") || previewWidget.style.display === "none" || previewWidget.offsetWidth === 0) {
                            this.handlePlaybackCorruption("preview player dismissed by site");
                            return;
                        }
                    }
                } catch (e) {}
                try {
                    const isFeedVideo = !!(this.video && typeof this.video.closest === "function" && this.video.closest('ytd-video-preview, ytd-rich-grid-media, ytd-rich-item-renderer, ytd-compact-video-renderer, shreddit-post, [data-testid*="tweet"], .video-card'));
                    const elapsed = Date.now() - (this._fsEnterTime || 0);
                    if (isFeedVideo && elapsed >= 450 && elapsed <= 3500) {
                        if (this.video.paused && !this._fsEnteredWhilePaused && !this._userExplicitlyToggledPlay) {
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
            triggerUniversalNextVideo(this.video, this);
        }
        previousVideo() {
            triggerUniversalPrevVideo(this.video, this);
        }
        onRateChange() {
            if (this._isApplyingSpeed) return;
            if (!this.video) return;
            if (clickHoldState && clickHoldState.isHolding && clickHoldState.controller === this) {
                if (Math.abs(this.video.playbackRate - clickHoldState.targetSpeed) > .01) {
                    this.setSpeed(clickHoldState.targetSpeed, false, false, false);
                    return;
                }
            }
            if (spaceHoldState && spaceHoldState.isHolding2x && spaceHoldState.controller === this) {
                const targetHoldSpeed = currentConfig.holdSpaceSpeed !== undefined ? Number(currentConfig.holdSpaceSpeed) || 2 : 2;
                if (Math.abs(this.video.playbackRate - targetHoldSpeed) > .01) {
                    this.setSpeed(targetHoldSpeed, false, false, false);
                    return;
                }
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
            const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
            if (!isGloballyPaused && !isDomainExcluded() && typeof currentRate === "number" && !isNaN(currentRate) && currentRate > maxSpd + .01) {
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
            const isBoostActive = this.effectiveVolume !== undefined && this.effectiveVolume > 1 && currentConfig.volumeBoostEnabled;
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
                } else if (this.effectiveVolume && this.effectiveVolume > 1 && currentConfig.volumeBoostEnabled) {
                    graph.gainNode.gain.value = this.effectiveVolume;
                } else {
                    graph.gainNode.gain.value = 1;
                }
            }
            this.updateState();
        }
        updateHUDPosition(precomputedRect = null, precomputedFsRect = null) {
            const hudActive = !!(this.hud && this.hud.classList.contains("active"));
            const auxActive = !!(this.auxHud && this.auxHud.classList.contains("active"));
            if (!hudActive && !auxActive) return;
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            const isFs = !!(isVideoInFullscreen(this.video, fsEl) || this._isPageFullscreen || this.video && this.video.classList && this.video.classList.contains("gvc-page-fullscreen-video"));
            let cbRect = precomputedFsRect || null;
            if (!cbRect) {
                const isTopLayer = !!(this.host && this.host.hasAttribute("popover") && typeof this.host.matches === "function" && this.host.matches(":popover-open"));
                if (isTopLayer) {
                    cbRect = {
                        left: 0,
                        top: 0,
                        width: window.innerWidth,
                        height: window.innerHeight
                    };
                } else {
                    let cbEl = null;
                    let curr = this.host ? this.host.parentElement : null;
                    while (curr && curr !== document.documentElement) {
                        const cs = window.getComputedStyle(curr);
                        if (cs.transform !== "none" || cs.perspective !== "none" || cs.filter !== "none" || cs.backdropFilter !== "none" || cs.contain && /paint|layout|strict|content/.test(cs.contain) || cs.willChange && /transform|perspective|filter/.test(cs.willChange)) {
                            cbEl = curr;
                            break;
                        }
                        curr = curr.parentElement;
                    }
                    if (!cbEl && document.body) {
                        const bs = window.getComputedStyle(document.body);
                        if (bs.transform !== "none" || bs.perspective !== "none" || bs.filter !== "none" || bs.backdropFilter !== "none" || bs.contain && /paint|layout|strict|content/.test(bs.contain) || bs.willChange && /transform|perspective|filter/.test(bs.willChange)) {
                            cbEl = document.body;
                        }
                    }
                    if (cbEl) {
                        cbRect = cbEl.getBoundingClientRect();
                    } else if (isFs && fsEl && fsEl !== this.video && fsEl !== document.documentElement && this.host && (this.host.parentNode === fsEl || fsEl && fsEl.shadowRoot && this.host.parentNode === fsEl.shadowRoot)) {
                        cbRect = fsEl.getBoundingClientRect();
                    } else {
                        cbRect = {
                            left: 0,
                            top: 0,
                            width: window.innerWidth,
                            height: window.innerHeight
                        };
                    }
                }
            }
            const rect = precomputedRect || getVisibleVideoRect(this.video) || (this.video ? this.video.getBoundingClientRect() : null);
            const contWidth = cbRect.width || window.innerWidth;
            const contHeight = cbRect.height || window.innerHeight;
            if (!rect || rect.width < 50 || rect.height < 50 || rect.bottom < 10 || rect.top > contHeight - 10 || rect.right < 10 || rect.left > contWidth - 10) {
                if (this.hud) this.hud.style.visibility = "hidden";
                if (this.auxHud) this.auxHud.style.visibility = "hidden";
                return;
            }
            if (this.hud) this.hud.style.visibility = "";
            if (this.auxHud) this.auxHud.style.visibility = "";
            const vLeft = rect.left - cbRect.left;
            const vTop = rect.top - cbRect.top;
            const vWidth = rect.width;
            const vHeight = rect.height;
            let hudScale = 1;
            if (!isFs && vWidth > 0 && vHeight > 0 && (vWidth < 520 || vHeight < 300)) {
                const ratioW = vWidth / 520;
                const ratioH = vHeight / 300;
                hudScale = Math.max(.62, Math.min(1, Math.min(ratioW, ratioH)));
            }
            this.hud.style.setProperty("--omni-hud-scale", hudScale.toFixed(3));
            const isCenterIcon = this.hud.classList.contains("is-center-icon");
            const isSkipForward = this.hud.classList.contains("is-skip-forward");
            const isSkipBackward = this.hud.classList.contains("is-skip-backward");
            let left = Math.round(vLeft + vWidth / 2);
            let top;
            if (isCenterIcon) {
                const rawCenterY = Math.round(vTop + vHeight / 2);
                if (!isFs && (rawCenterY < 20 || rawCenterY > contHeight - 20)) {
                    if (this.hud) this.hud.style.visibility = "hidden";
                    if (this.auxHud) this.auxHud.style.visibility = "hidden";
                    return;
                }
                left = isFs ? Math.round(contWidth / 2) : Math.max(24, Math.min(contWidth - 24, left));
                top = isFs ? Math.round(contHeight / 2) : Math.max(24, Math.min(contHeight - 24, rawCenterY));
            } else if (isSkipForward || isSkipBackward) {
                const xRatio = isSkipForward ? .93 : .07;
                const skipHudW = Math.round(this.hud ? this.hud.offsetWidth * hudScale || 100 : 100);
                const halfSkipW = Math.max(36, Math.round(skipHudW / 2));
                if (isFs) {
                    left = Math.max(halfSkipW + 20, Math.min(contWidth - halfSkipW - 20, Math.round(contWidth * xRatio)));
                    top = Math.round(contHeight / 2);
                } else {
                    const edgeMin = Math.max(halfSkipW + 12, Math.round(vLeft + halfSkipW + 14));
                    const edgeMax = Math.min(contWidth - halfSkipW - 12, Math.round(vLeft + vWidth - halfSkipW - 14));
                    const rawLeft = Math.round(vLeft + vWidth * xRatio);
                    left = edgeMin <= edgeMax ? Math.max(edgeMin, Math.min(edgeMax, rawLeft)) : Math.round(vLeft + vWidth / 2);
                    top = Math.max(24, Math.min(contHeight - 24, Math.round(vTop + vHeight / 2)));
                }
            } else {
                const hudWidth = Math.round(this.hud ? this.hud.offsetWidth * hudScale || this.hud.getBoundingClientRect && this.hud.getBoundingClientRect().width || 120 : 120);
                const halfHudW = Math.max(16, Math.round(hudWidth / 2));
                const minLeft = 12 + halfHudW;
                const maxLeft = Math.max(minLeft, contWidth - halfHudW - 12);
                if (isFs || contWidth < hudWidth + 24) {
                    left = Math.round(contWidth / 2);
                } else {
                    left = Math.max(minLeft, Math.min(maxLeft, left));
                }
                const topMargin = Math.max(8, Math.round(20 * hudScale));
                top = isFs ? Math.max(24, Math.round(vTop + 24)) : Math.max(8, Math.round(vTop + topMargin));
            }
            if (hudActive) {
                this.hud.style.left = `${left}px`;
                this.hud.style.top = `${top}px`;
            }
            if (auxActive && this.auxHud) {
                this.auxHud.style.setProperty("--omni-hud-scale", hudScale.toFixed(3));
                const auxW = Math.round(this.auxHud.offsetWidth * hudScale || this.auxHud.getBoundingClientRect && this.auxHud.getBoundingClientRect().width || 80);
                const halfAuxW = Math.max(16, Math.round(auxW / 2));
                const auxMinLeft = 12 + halfAuxW;
                const auxMaxLeft = Math.max(auxMinLeft, contWidth - halfAuxW - 12);
                let auxLeft = Math.round(vLeft + vWidth / 2);
                if (isFs || contWidth < auxW + 24) {
                    auxLeft = Math.round(contWidth / 2);
                } else {
                    auxLeft = Math.max(auxMinLeft, Math.min(auxMaxLeft, auxLeft));
                }
                const auxTopMargin = Math.max(8, Math.round(20 * hudScale));
                const auxTop = isFs ? Math.max(24, Math.round(vTop + 24)) : Math.max(8, Math.round(vTop + auxTopMargin));
                this.auxHud.style.left = `${auxLeft}px`;
                this.auxHud.style.top = `${auxTop}px`;
            }
        }
        hideAuxHUD() {
            if (this.auxHud) {
                this.auxHud.classList.remove("active");
            }
            if (this._auxHudTimer) {
                clearTimeout(this._auxHudTimer);
                this._auxHudTimer = null;
            }
        }
        showAuxHUD(text, isReverse = false, stopSpin = false) {
            if (!this.auxHud || currentConfig.showHotkeyHUD === false) return;
            const auxText = this.auxHud.querySelector(".hud-text");
            if (auxText) auxText.textContent = text;
            const auxIcon = this.auxHud.querySelector(".hud-icon-omni");
            if (auxIcon) auxIcon.style.display = "none";
            this.auxHud.classList.add("active");
            this.updateHUDPosition();
            if (this._auxHudTimer) {
                clearTimeout(this._auxHudTimer);
            }
            this._auxHudTimer = setTimeout(() => {
                if (this.auxHud) this.auxHud.classList.remove("active");
                this._auxHudTimer = null;
            }, 650);
        }
        hideHUD() {
            if (this.hud) {
                this.hud.classList.remove("active");
            }
            if (this.hudTimer) {
                clearTimeout(this.hudTimer);
                this.hudTimer = null;
            }
            if (this._hudFadeTimer) {
                clearTimeout(this._hudFadeTimer);
                this._hudFadeTimer = null;
            }
            this.hideAuxHUD();
        }
        showHUD(text, isReverse = false, stopSpin = false) {
            if (currentConfig.showHotkeyHUD === false) {
                if (this.hud) {
                    this.hud.classList.remove("active");
                }
                if (this.hudTimer) {
                    clearTimeout(this.hudTimer);
                    this.hudTimer = null;
                }
                return;
            }
            if (window !== window.top && !document.fullscreenElement && !this._isPageFullscreen) {
                if (window.innerWidth < 450 || window.innerHeight < 280) {
                    try {
                        const parentOrigin = window.location.ancestorOrigins && window.location.ancestorOrigins[0] ? window.location.ancestorOrigins[0] : "*";
                        if (!tabSecretsLoaded || !tabC2PSecret) return;
                        window.parent.postMessage({
                            type: "gvc_child_hud_osd",
                            text: text,
                            isReverse: !!isReverse,
                            stopSpin: !!stopSpin,
                            c2p: tabC2PSecret,
                            token: frameSessionToken
                        }, parentOrigin);
                    } catch (_) {}
                    return;
                }
            }
            const isPaused = text === "Paused";
            const isMutedHud = text === "Muted";
            const isUnmutedHud = text === "Unmuted";
            const isCenterIconOnly = isPaused || text === "Playing" || isMutedHud || isUnmutedHud;
            const isSkipForward = typeof text === "string" && /^\+\s*\d+(\.\d+)?$/.test(text);
            const isSkipBackward = typeof text === "string" && /^-\s*\d+(\.\d+)?$/.test(text);
            const isSkipHud = isSkipForward || isSkipBackward;
            this.hud.classList.toggle("is-center-icon", isCenterIconOnly);
            this.hud.classList.toggle("is-paused", isPaused);
            this.hud.classList.toggle("is-muted", isMutedHud);
            this.hud.classList.toggle("is-unmuted", isUnmutedHud);
            this.hud.classList.toggle("is-skip-hud", isSkipHud);
            this.hud.classList.toggle("is-skip-forward", isSkipForward);
            this.hud.classList.toggle("is-skip-backward", isSkipBackward);
            const hudText = this.hud.querySelector(".hud-text");
            if (hudText) {
                if (isCenterIconOnly) {
                    hudText.textContent = "";
                } else if (isSkipHud) {
                    const signSpan = document.createElement("span");
                    signSpan.className = "hud-skip-sign";
                    signSpan.textContent = isSkipForward ? "+" : "-";
                    const numSpan = document.createElement("span");
                    numSpan.className = "hud-skip-num";
                    numSpan.textContent = text.replace(/^[+-]\s*/, "");
                    hudText.replaceChildren(signSpan, numSpan);
                } else {
                    hudText.textContent = text;
                }
            }
            if (isMutedHud) {
                this.showAuxHUD("0%", isReverse, stopSpin);
            } else if (isUnmutedHud) {
                const volPct = Math.round((typeof this.getEffectiveVolume === "function" ? this.getEffectiveVolume() : this.video ? this.video.volume : 1) * 100);
                this.showAuxHUD(`${volPct}%`, isReverse, stopSpin);
            } else {
                this.hideAuxHUD();
            }
            this.hud.classList.add("active");
            this.updateHUDPosition();
            if (isSkipHud) {
                const chevronEl = this.hud.querySelector(".hud-icon-chevron");
                if (chevronEl) {
                    chevronEl.classList.remove("is-drifting");
                    void chevronEl.offsetWidth;
                    chevronEl.classList.add("is-drifting");
                }
            }
            const iconSvg = this.hud.querySelector(".hud-icon-omni svg");
            if (iconSvg && !isPaused && !isMutedHud && !isUnmutedHud && !isSkipHud) {
                iconSvg.style.transition = "";
                const isHolding = typeof isAnyHoldActive === "function" && isAnyHoldActive();
                const shouldReverse = isReverse || isHolding && (typeof isHoldReversed === "function" ? isHoldReversed() : false);
                this._isHUDAtLimit = !!stopSpin;
                if (isHolding && !stopSpin) {
                    iconSvg.classList.remove("reverse");
                    if (shouldReverse) {
                        iconSvg.classList.add("reverse");
                        this._lastHUDWasReverse = true;
                    } else {
                        this._lastHUDWasReverse = false;
                    }
                    iconSvg.classList.add("is-spinning");
                } else {
                    iconSvg.classList.remove("is-spinning", "reverse", "is-landing");
                    if (!stopSpin) {
                        if (this._hudAngle === undefined) this._hudAngle = 0;
                        this._hudAngle += shouldReverse ? -120 : 120;
                        this._lastHUDWasReverse = shouldReverse;
                        iconSvg.style.transform = `rotate(${this._hudAngle}deg)`;
                    } else {
                        if (this._hudAngle === undefined) this._hudAngle = 0;
                        iconSvg.style.transform = `rotate(${this._hudAngle}deg)`;
                    }
                }
            }
            if (this.hudTimer) {
                clearTimeout(this.hudTimer);
                this.hudTimer = null;
            }
            if (this._hudFadeTimer) {
                clearTimeout(this._hudFadeTimer);
                this._hudFadeTimer = null;
            }
            const keepOnHold = currentConfig.persistentSpeedBoostHUD !== false && isSpeedBoostHoldActive(this);
            if (!keepOnHold) {
                const hudDurationMs = isCenterIconOnly ? 480 : 1400;
                this.hudTimer = setTimeout(() => {
                    this.hud.classList.remove("active");
                    this._hudFadeTimer = setTimeout(() => {
                        if (!this.hud.classList.contains("active")) {
                            const isStillHolding = typeof isAnyHoldActive === "function" && isAnyHoldActive();
                            if (!isStillHolding && iconSvg) {
                                iconSvg.classList.remove("is-spinning", "reverse");
                                if (!isPaused && this._hudAngle && this._hudAngle > 720) {
                                    iconSvg.style.transition = "none";
                                    this._hudAngle = (this._hudAngle % 360 + 360) % 360;
                                    iconSvg.style.transform = `rotate(${this._hudAngle}deg)`;
                                    void iconSvg.offsetWidth;
                                    iconSvg.style.transition = "";
                                }
                            }
                        }
                        this._hudFadeTimer = null;
                    }, 320);
                }, hudDurationMs);
            }
        }
        destroy() {
            this._isDestroyed = true;
            this.hideAuxHUD();
            if (this._fsInertLinks && this._fsInertLinks.length > 0) {
                this._fsInertLinks.forEach(a => {
                    try {
                        a.classList.remove("gvc-page-fullscreen-link-inert");
                    } catch (_) {}
                });
                this._fsInertLinks = [];
            }
            this.stopPiPSubtitleBridge();
            this.restoreForcedFullscreenSubtitles();
            if (this.contrastEnabled && this.video && this.video.style) {
                try {
                    this.video.style.filter = (this.video.style.filter || "").replace(/\bcontrast\([^)]*\)/g, "").trim();
                } catch (e) {}
                this.contrastEnabled = false;
            }
            if (this.brightnessEnabled && this.video && this.video.style) {
                try {
                    this.video.style.filter = (this.video.style.filter || "").replace(/\bbrightness\([^)]*\)/g, "").trim();
                } catch (e) {}
                this.brightnessEnabled = false;
            }
            if (this.cinemaEnabled || activeCinemaCtrl === this) {
                this.cinemaEnabled = false;
                updateCinemaBackdrop(this);
            }
            if (typeof this._cleanupSubReorderDrag === "function") {
                this._cleanupSubReorderDrag(null);
            }
            this._detachPanListeners();
            if (this.video && this.video.classList) {
                try {
                    this.video.classList.remove("gvc-video-transformed", "gvc-video-zoomed", "gvc-video-panning");
                    if (this.video.style) this.video.style.removeProperty("--gvc-video-transform");
                } catch (e) {}
            }
            if (this.extraFilters && this.video && this.video.style) {
                for (const st of Object.values(this.extraFilters)) {
                    if (st && st.enabled) {
                        try {
                            const fnRe = new RegExp("\\b" + st.spec.cssFn + "\\([^)]*\\)", "g");
                            this.video.style.filter = (this.video.style.filter || "").replace(fnRe, "").replace(/\s+/g, " ").trim();
                        } catch (e) {}
                        st.enabled = false;
                    }
                }
            }
            if (this._isMirrored && this.video && this.video.classList) {
                try {
                    this.video.classList.remove("gvc-video-mirrored");
                } catch (e) {}
                this._isMirrored = false;
            }
            if ((this._isFillActive || this._fillMode && this._fillMode !== "normal") && this.video && this.video.classList) {
                try {
                    this.video.classList.remove("gvc-video-fill", "gvc-video-fill-stretch", "gvc-video-fill-cover");
                } catch (e) {}
                this._isFillActive = false;
                this._fillMode = "normal";
            }
            cancelFollowVideo(this);
            cleanupAudioGraph(this.video);
            if (this._applyingVolumeTimeout) {
                clearTimeout(this._applyingVolumeTimeout);
                this._applyingVolumeTimeout = null;
            }
            if (this._speedVerifyTimer) {
                clearTimeout(this._speedVerifyTimer);
                this._speedVerifyTimer = null;
            }
            if (this._internalMuteResetTimer) {
                clearTimeout(this._internalMuteResetTimer);
                this._internalMuteResetTimer = null;
            }
            this._stopCorruptionWatchdog();
            if (this._boundCheckRemoval && this.video) {
                try {
                    this.video.removeEventListener("emptied", this._boundCheckRemoval);
                } catch (e) {}
                this._boundCheckRemoval = null;
            }
            if (this._boundVideoError && this.video) {
                try {
                    this.video.removeEventListener("error", this._boundVideoError);
                } catch (e) {}
                this._boundVideoError = null;
            }
            if (this._isPageFullscreen) {
                this.exitForcedFullscreen();
            }
            if (this._cleanupScrubEvents) {
                this._cleanupScrubEvents();
                this._cleanupScrubEvents = null;
            }
            if (this._cleanupDragListeners) {
                this._cleanupDragListeners();
                this._cleanupDragListeners = null;
            }
            if (this.minBubble && this._boundMinBubblePointerDown) {
                this.minBubble.removeEventListener("pointerdown", this._boundMinBubblePointerDown);
                this._boundMinBubblePointerDown = null;
            }
            if (this._fsRafId) {
                cancelAnimationFrame(this._fsRafId);
                this._fsRafId = null;
            }
            if (activeHoveredCtrl === this) {
                activeHoveredCtrl = null;
            }
            if (lastHoveredCtrl === this) {
                lastHoveredCtrl = null;
            }
            if (this.resizeObserver) this.resizeObserver.disconnect();
            if (this._boundUpdatePosition) {
                window.removeEventListener("resize", this._boundUpdatePosition);
                if (this.video) {
                    this.video.removeEventListener("resize", this._boundUpdatePosition);
                }
            }
            if (this._boundFullscreenChange) {
                document.removeEventListener("fullscreenchange", this._boundFullscreenChange);
                document.removeEventListener("webkitfullscreenchange", this._boundFullscreenChange);
            }
            if (this._boundOutsideClick) {
                document.removeEventListener("pointerdown", this._boundOutsideClick, true);
                this._boundOutsideClick = null;
            }
            if (this._boundVideoPointerEnter) {
                this.video.removeEventListener("pointerenter", this._boundVideoPointerEnter);
            }
            if (this._boundEndedCapture) {
                this.video.removeEventListener("ended", this._boundEndedCapture, true);
            }
            if (this._boundVideoPointerDown) {
                this.video.removeEventListener("pointerdown", this._boundVideoPointerDown);
            }
            if (this._boundLoadStart) {
                this.video.removeEventListener("loadstart", this._boundLoadStart);
            }
            if (this._boundPlay) {
                this.video.removeEventListener("play", this._boundPlay);
            }
            if (this._boundPlaying) {
                this.video.removeEventListener("playing", this._boundPlaying);
            }
            if (this._boundRateChange) this.video.removeEventListener("ratechange", this._boundRateChange);
            if (this._boundVolumeChange) this.video.removeEventListener("volumechange", this._boundVolumeChange);
            if (this._boundPause) {
                this.video.removeEventListener("pause", this._boundPause);
            }
            if (this._boundSeeking && this.video) {
                this.video.removeEventListener("seeking", this._boundSeeking);
            }
            if (this._boundSeeked && this.video) {
                this.video.removeEventListener("seeked", this._boundSeeked);
            }
            if (this._boundUpdateState) {
                this.video.removeEventListener("play", this._boundUpdateState);
                this.video.removeEventListener("pause", this._boundUpdateState);
            }
            if (this._boundLoadedMetadata) {
                this.video.removeEventListener("loadedmetadata", this._boundLoadedMetadata);
            }
            if (this._boundLoopTimeUpdate) {
                this.video.removeEventListener("timeupdate", this._boundLoopTimeUpdate);
            }
            if (this._boundControlsTimeUpdate && this.video) {
                this.video.removeEventListener("timeupdate", this._boundControlsTimeUpdate);
                this._boundControlsTimeUpdate = null;
            }
            if (this._boundControlsProgress && this.video) {
                this.video.removeEventListener("progress", this._boundControlsProgress);
                this._boundControlsProgress = null;
            }
            if (this.loopAttributeObserver) {
                this.loopAttributeObserver.disconnect();
                this.loopAttributeObserver = null;
            }
            if (spaceHoldState && spaceHoldState.controller === this) {
                if (spaceHoldState.timer) clearTimeout(spaceHoldState.timer);
                spaceHoldState = null;
            }
            if (clickHoldState && clickHoldState.controller === this) {
                if (clickHoldState.timer) clearTimeout(clickHoldState.timer);
                clickHoldState = null;
            }
            if (superSpeedHoldState && superSpeedHoldState.controller === this) {
                if (superSpeedHoldState.timer) clearTimeout(superSpeedHoldState.timer);
                superSpeedHoldState = null;
            }
            if (favoriteSpeedHoldState && favoriteSpeedHoldState.controller === this) {
                if (favoriteSpeedHoldState.timer) clearTimeout(favoriteSpeedHoldState.timer);
                favoriteSpeedHoldState = null;
            }
            if (muteHoldState && muteHoldState.controller === this) {
                if (muteHoldState.timer) clearTimeout(muteHoldState.timer);
                muteHoldState = null;
            }
            if (frameHoldState && frameHoldState.controller === this) {
                if (frameHoldState.interval) clearInterval(frameHoldState.interval);
                frameHoldState = null;
            }
            if (typeof this.restoreCleanView === "function") {
                try {
                    this.restoreCleanView();
                } catch (e) {}
            }
            if (this.autoMinimizeTimer) {
                clearTimeout(this.autoMinimizeTimer);
                this.autoMinimizeTimer = null;
            }
            if (this.pulseEndTimer) {
                clearTimeout(this.pulseEndTimer);
                this.pulseEndTimer = null;
            }
            if (this.controlsBarAutoHideTimer) {
                clearTimeout(this.controlsBarAutoHideTimer);
                this.controlsBarAutoHideTimer = null;
            }
            if (this.autoHideButtonsTimer) {
                clearTimeout(this.autoHideButtonsTimer);
                this.autoHideButtonsTimer = null;
            }
            if (this.overlaysAutoMinimizeTimer) {
                clearTimeout(this.overlaysAutoMinimizeTimer);
                this.overlaysAutoMinimizeTimer = null;
            }
            if (this.loopAutoMinimizeTimer) {
                clearTimeout(this.loopAutoMinimizeTimer);
                this.loopAutoMinimizeTimer = null;
            }
            if (this.fadeHoverLeaveTimer) {
                clearTimeout(this.fadeHoverLeaveTimer);
                this.fadeHoverLeaveTimer = null;
            }
            if (this.hudTimer) {
                clearTimeout(this.hudTimer);
                this.hudTimer = null;
            }
            if (this._hudFadeTimer) {
                clearTimeout(this._hudFadeTimer);
                this._hudFadeTimer = null;
            }
            if (this._pointerInactiveTimer) {
                clearTimeout(this._pointerInactiveTimer);
                this._pointerInactiveTimer = null;
            }
            this.clearSubControlsHoverTimers();
            if (this._boundEnterPiP && this.video) {
                this.video.removeEventListener("enterpictureinpicture", this._boundEnterPiP);
            }
            if (this._boundLeavePiP && this.video) {
                this.video.removeEventListener("leavepictureinpicture", this._boundLeavePiP);
            }
            if (this.host) {
                try {
                    if (typeof this.host.hidePopover === "function" && this.host.matches && this.host.matches(":popover-open")) {
                        this.host.hidePopover();
                    }
                } catch (e) {}
                this.host.removeAttribute("popover");
                if (this.host.parentNode) {
                    this.host.parentNode.removeChild(this.host);
                }
            }
        }
    }
    let reportVideoPresenceTimer = null;
    let lastReportedVideoCount = -1;
    function reportVideoPresence(force = false) {
        if (reportVideoPresenceTimer) clearTimeout(reportVideoPresenceTimer);
        reportVideoPresenceTimer = setTimeout(() => {
            reportVideoPresenceTimer = null;
            if (cleanupIfInvalidated()) return;
            const count = isGloballyPaused || isDomainExcluded() ? 0 : activeControllers.size;
            if (!force && count === lastReportedVideoCount) {
                return;
            }
            lastReportedVideoCount = count;
            notifyParentOfVideoPresence();
            try {
                if (isExtensionValid()) {
                    chrome.runtime.sendMessage({
                        type: "videoPresence",
                        hasVideo: count > 0,
                        videoCount: count
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                }
            } catch (e) {}
        }, 60);
    }
    function isAmbientOrDecorativeVideo(video) {
        if (!video) return false;
        const hostname = window.location.hostname || "";
        if (!hostname.includes("tiktok.com")) return false;
        try {
            if (video.classList && video.classList.contains("xgplayer-dynamicbg")) return true;
            if (video.closest && video.closest(".xgplayer-dynamicbg")) return true;
        } catch (e) {}
        return false;
    }
    function attachToVideo(video) {
        if (cleanupIfInvalidated()) return;
        if (activeControllers.has(video)) return;
        try {
            const ctrl = new VideoController(video);
            if (isAmbientOrDecorativeVideo(video)) {
                ctrl._isAmbientClone = true;
            }
            activeControllers.set(video, ctrl);
            reportVideoPresence();
            if (lastClientX >= 0 && lastClientY >= 0) {
                requestAnimationFrame(() => {
                    if (video.isConnected && lastClientX >= 0 && lastClientY >= 0) {
                        updateHoveredVideo(lastClientX, lastClientY);
                    }
                });
            }
            const checkRemoval = () => {
                if (!video.isConnected) {
                    if (activeHoveredCtrl === ctrl) activeHoveredCtrl = null;
                    if (lastHoveredCtrl === ctrl) lastHoveredCtrl = null;
                    ctrl.destroy();
                    activeControllers.delete(video);
                    reportVideoPresence();
                }
            };
            ctrl._boundCheckRemoval = checkRemoval;
            video.addEventListener("emptied", checkRemoval);
        } catch (e) {
            cleanupIfInvalidated();
        }
    }
    function cleanupVideo(video) {
        if (video && video.isConnected) return;
        cleanupAudioGraph(video);
        const ctrl = activeControllers.get(video);
        if (ctrl) {
            if (activeHoveredCtrl === ctrl) activeHoveredCtrl = null;
            if (lastHoveredCtrl === ctrl) lastHoveredCtrl = null;
            ctrl.destroy();
            activeControllers.delete(video);
            reportVideoPresence();
        }
    }
    const shadowObservers = new Map;
    function disconnectAllShadowObservers() {
        for (const [sr, obs] of shadowObservers.entries()) {
            try {
                obs.disconnect();
            } catch (e) {}
        }
        shadowObservers.clear();
    }
    function unobserveShadowRoot(shadowRoot) {
        if (!shadowRoot) return;
        const obs = shadowObservers.get(shadowRoot);
        if (obs) {
            try {
                obs.disconnect();
            } catch (e) {}
            shadowObservers.delete(shadowRoot);
        }
    }
    function unobserveSubtreeShadowRoots(root) {
        if (!root || shadowObservers.size === 0) return;
        if (root.shadowRoot) {
            unobserveShadowRoot(root.shadowRoot);
        }
        for (const [sr, obs] of shadowObservers.entries()) {
            try {
                const host = sr.host;
                if (!host || !host.isConnected || host === root || root.contains && root.contains(host)) {
                    obs.disconnect();
                    shadowObservers.delete(sr);
                }
            } catch (e) {}
        }
    }
    function cleanupDisconnectedShadowObservers() {
        if (shadowObservers.size === 0) return;
        for (const [sr, obs] of shadowObservers.entries()) {
            try {
                const host = sr.host;
                if (!host || !host.isConnected) {
                    obs.disconnect();
                    shadowObservers.delete(sr);
                }
            } catch (e) {}
        }
    }
    const pendingMutationAddedNodes = new Set;
    let pendingMutationRemovedCheck = false;
    let mutationFlushTimer = null;
    function flushPendingMutations() {
        mutationFlushTimer = null;
        if (cleanupIfInvalidated()) return;
        if (pendingMutationRemovedCheck) {
            pendingMutationRemovedCheck = false;
            for (const [video] of activeControllers.entries()) {
                if (!video.isConnected) {
                    cleanupVideo(video);
                }
            }
            cleanupDisconnectedShadowObservers();
        }
        if (pendingMutationAddedNodes.size > 0) {
            const nodes = Array.from(pendingMutationAddedNodes);
            pendingMutationAddedNodes.clear();
            if (!isGloballyPaused && !isDomainExcluded()) {
                for (let i = 0; i < nodes.length; i++) {
                    const node = nodes[i];
                    if (!node || !node.isConnected) continue;
                    let hasAncestorInBatch = false;
                    let p = node.parentElement;
                    while (p) {
                        if (nodes.includes(p)) {
                            hasAncestorInBatch = true;
                            break;
                        }
                        p = p.parentElement;
                    }
                    if (hasAncestorInBatch) continue;
                    if (node.tagName === "VIDEO") {
                        attachToVideo(node);
                    } else {
                        findAllVideos(node).forEach(v => attachToVideo(v));
                    }
                }
            }
        }
        reportVideoPresence();
    }
    function scheduleMutationFlush() {
        if (mutationFlushTimer) return;
        mutationFlushTimer = setTimeout(flushPendingMutations, 80);
    }
    function queueMutationsForScan(mutations) {
        let needsFlush = false;
        const isInactive = isGloballyPaused || isDomainExcluded();
        for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            if (m.removedNodes && m.removedNodes.length > 0) {
                for (let j = 0; j < m.removedNodes.length; j++) {
                    const node = m.removedNodes[j];
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === "VIDEO") {
                            cleanupVideo(node);
                            needsFlush = true;
                        } else if ((activeControllers.size > 0 || shadowObservers.size > 0) && (node.children && node.children.length > 0 || node.shadowRoot)) {
                            pendingMutationRemovedCheck = true;
                            needsFlush = true;
                        }
                    }
                }
            }
            if (isInactive) continue;
            if (m.addedNodes && m.addedNodes.length > 0) {
                for (let j = 0; j < m.addedNodes.length; j++) {
                    const node = m.addedNodes[j];
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === "VIDEO") {
                            attachToVideo(node);
                            needsFlush = true;
                        } else if (node.children && node.children.length > 0 || node.shadowRoot) {
                            pendingMutationAddedNodes.add(node);
                            needsFlush = true;
                        }
                    }
                }
            }
        }
        if (needsFlush) {
            scheduleMutationFlush();
        }
    }
    function observeShadowRoot(shadowRoot) {
        if (!shadowRoot || shadowObservers.has(shadowRoot)) return;
        try {
            const shadowObs = new MutationObserver(mutations => {
                if (cleanupIfInvalidated()) return;
                queueMutationsForScan(mutations);
            });
            shadowObs.observe(shadowRoot, {
                childList: true,
                subtree: true
            });
            shadowObservers.set(shadowRoot, shadowObs);
        } catch (e) {}
    }
    function findAllVideos(root = document) {
        const results = [];
        if (!root) return results;
        if (root.nodeType === Node.ELEMENT_NODE && root.tagName === "VIDEO") {
            results.push(root);
        }
        if (typeof root.querySelectorAll === "function") {
            try {
                const vids = root.querySelectorAll("video");
                for (let i = 0; i < vids.length; i++) {
                    results.push(vids[i]);
                }
            } catch (e) {}
        }
        if (root.shadowRoot) {
            observeShadowRoot(root.shadowRoot);
            const shadowVids = findAllVideos(root.shadowRoot);
            for (let i = 0; i < shadowVids.length; i++) {
                results.push(shadowVids[i]);
            }
        }
        const doc = root.ownerDocument || (root.nodeType === Node.DOCUMENT_NODE ? root : document);
        if (doc && typeof doc.createTreeWalker === "function" && root.children && root.children.length > 0) {
            try {
                const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
                let el = walker.nextNode();
                while (el) {
                    if (el.shadowRoot) {
                        observeShadowRoot(el.shadowRoot);
                        const shadowVids = findAllVideos(el.shadowRoot);
                        for (let i = 0; i < shadowVids.length; i++) {
                            results.push(shadowVids[i]);
                        }
                    }
                    el = walker.nextNode();
                }
            } catch (e) {}
        }
        return results;
    }
    function findAllAudios(root = document) {
        const results = [];
        if (!root) return results;
        if (root.nodeType === Node.ELEMENT_NODE && root.tagName === "AUDIO") {
            results.push(root);
        }
        if (typeof root.querySelectorAll === "function") {
            try {
                const audios = root.querySelectorAll("audio");
                for (let i = 0; i < audios.length; i++) {
                    results.push(audios[i]);
                }
            } catch (e) {}
        }
        if (root.shadowRoot) {
            const shadowAudios = findAllAudios(root.shadowRoot);
            for (let i = 0; i < shadowAudios.length; i++) {
                results.push(shadowAudios[i]);
            }
        }
        const doc = root.ownerDocument || (root.nodeType === Node.DOCUMENT_NODE ? root : document);
        if (doc && typeof doc.createTreeWalker === "function" && root.children && root.children.length > 0) {
            try {
                const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
                let el = walker.nextNode();
                while (el) {
                    if (el.shadowRoot) {
                        const shadowAudios = findAllAudios(el.shadowRoot);
                        for (let i = 0; i < shadowAudios.length; i++) {
                            results.push(shadowAudios[i]);
                        }
                    }
                    el = walker.nextNode();
                }
            } catch (e) {}
        }
        return results;
    }
    function scanVideos() {
        if (cleanupIfInvalidated()) return;
        if (isGloballyPaused || isDomainExcluded()) {
            reportVideoPresence();
            return;
        }
        const videos = findAllVideos(document);
        videos.forEach(v => attachToVideo(v));
        reportVideoPresence();
    }
    observer = new MutationObserver(mutations => {
        if (cleanupIfInvalidated()) return;
        queueMutationsForScan(mutations);
    });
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
    function findControllerUnderPointer(clientX, clientY) {
        if (clientX < 0 || clientY < 0) return null;
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
        if (fsEl || isForcedFs) {
            for (const [video, ctrl] of activeControllers.entries()) {
                if (!video.isConnected) continue;
                if (ctrl && (ctrl._isPageFullscreen || isVideoInFullscreen(video, fsEl))) {
                    return ctrl;
                }
            }
        }
        let bestContainerCtrl = null;
        let bestContainerArea = -1;
        let bestContainerPlaying = false;
        for (const [video, ctrl] of activeControllers.entries()) {
            if (!video.isConnected || ctrl._isAmbientClone) continue;
            const vArea = getViewportIntersectionArea(video);
            if (vArea <= 0) continue;
            const isOverCtrl = ctrl.isPointOverController(clientX, clientY);
            if (isOverCtrl) {
                const isPlaying = !video.paused && video.currentTime > 0;
                if (!bestContainerCtrl) {
                    bestContainerCtrl = ctrl;
                    bestContainerArea = vArea;
                    bestContainerPlaying = isPlaying;
                } else if (isPlaying && !bestContainerPlaying) {
                    bestContainerCtrl = ctrl;
                    bestContainerArea = vArea;
                    bestContainerPlaying = isPlaying;
                } else if (isPlaying === bestContainerPlaying && vArea > bestContainerArea) {
                    bestContainerCtrl = ctrl;
                    bestContainerArea = vArea;
                }
            }
        }
        if (bestContainerCtrl) {
            return bestContainerCtrl;
        }
        const matching = [];
        for (const [video, ctrl] of activeControllers.entries()) {
            if (!video.isConnected || ctrl._isAmbientClone) continue;
            const vRect = getVisibleVideoRect(video);
            if (!vRect) continue;
            if (clientX >= vRect.left && clientX <= vRect.right && clientY >= vRect.top && clientY <= vRect.bottom) {
                const isPlaying = !video.paused && video.currentTime > 0;
                const visibleArea = getViewportIntersectionArea(video);
                matching.push({
                    ctrl: ctrl,
                    video: video,
                    isPlaying: isPlaying,
                    visibleArea: visibleArea,
                    vRect: vRect
                });
            }
        }
        if (matching.length === 0) return null;
        if (matching.length === 1) return matching[0].ctrl;
        matching.sort((a, b) => {
            if (a.isPlaying !== b.isPlaying) {
                return a.isPlaying ? -1 : 1;
            }
            if (Math.abs(a.visibleArea - b.visibleArea) > 500) {
                return b.visibleArea - a.visibleArea;
            }
            return 0;
        });
        try {
            const topElements = document.elementsFromPoint(clientX, clientY);
            for (const el of topElements) {
                if (!el || el.tagName === "BODY" || el.tagName === "HTML" || el.getAttribute("role") === "main") continue;
                for (const m of matching) {
                    if (m.video === el || m.video.contains(el) || el.contains && el.contains(m.video) && m.video.parentElement === el || el.shadowRoot && (el.shadowRoot === m.video.getRootNode() || el.shadowRoot.contains(m.video))) {
                        return m.ctrl;
                    }
                }
            }
        } catch (e) {}
        return matching[0].ctrl;
    }
    function updateHoveredVideo(clientX, clientY, isPointerMove = true) {
        if (clientX < 0 || clientY < 0) return;
        lastClientX = clientX;
        lastClientY = clientY;
        for (const ctrl of activeControllers.values()) {
            if (ctrl && ctrl._isPageFullscreen) {
                const changed = activeHoveredCtrl !== ctrl;
                if (activeHoveredCtrl && activeHoveredCtrl !== ctrl) {
                    activeHoveredCtrl.setHovered(false);
                }
                activeHoveredCtrl = ctrl;
                lastHoveredCtrl = ctrl;
                if (changed || isPointerMove) {
                    if (changed || !ctrl.isHovered) ctrl.setHovered(true);
                    if (isPointerMove) ctrl.onPointerActivity();
                }
                return;
            }
        }
        let hasForcedControlsBar = !!isControlsForcedGlobal;
        if (!hasForcedControlsBar) {
            for (const ctrl of activeControllers.values()) {
                if (ctrl && ctrl.isControlsForced) {
                    hasForcedControlsBar = true;
                    break;
                }
            }
        }
        if (isGloballyPaused || isDomainExcluded() || isSupportActive || isGloballyHidden && !hasForcedControlsBar) {
            if (activeHoveredCtrl) {
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            return;
        }
        const candidate = findControllerUnderPointer(clientX, clientY);
        if (candidate !== activeHoveredCtrl) {
            if (activeHoveredCtrl && activeHoveredCtrl !== candidate) {
                activeHoveredCtrl.setHovered(false);
            }
            if (candidate && activeCinemaCtrl && activeCinemaCtrl !== candidate) {
                const prevCinema = activeCinemaCtrl;
                prevCinema.cinemaEnabled = false;
                updateCinemaBackdrop(prevCinema);
                if (typeof prevCinema.updateCinemaUI === "function") prevCinema.updateCinemaUI();
            }
            if (candidate) {
                activeControllers.forEach(otherCtrl => {
                    if (otherCtrl && otherCtrl !== candidate && typeof otherCtrl.hideHUD === "function") {
                        otherCtrl.hideHUD();
                    }
                });
                if (typeof topHUDEl !== "undefined" && topHUDEl) {
                    topHUDEl.classList.remove("active");
                    if (typeof topHUDTimer !== "undefined" && topHUDTimer) {
                        clearTimeout(topHUDTimer);
                        topHUDTimer = null;
                    }
                }
                candidate.setHovered(true);
                followVideoUntilStable(candidate);
                lastHoveredCtrl = candidate;
                if (candidate.video && !candidate.isDragging && !candidate._isReorderingSubControls && !candidate.isSliderDragging && document.activeElement !== candidate.video) {
                    const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                    const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
                    if (fsEl || isForcedFs) {
                        const act = document.activeElement;
                        const isActInput = act && (act === candidate.host || act.tagName === "INPUT" || act.tagName === "TEXTAREA" || act.isContentEditable);
                        if (!isActInput) {
                            try {
                                if (!candidate.video.hasAttribute("tabindex")) candidate.video.tabIndex = -1;
                                candidate.video.focus({
                                    preventScroll: true
                                });
                            } catch (err) {}
                        }
                    }
                }
            }
            activeHoveredCtrl = candidate;
            if (candidate && typeof scheduleCursorInactivityTimer === "function") {
                scheduleCursorInactivityTimer();
            }
        } else if (candidate) {
            lastHoveredCtrl = candidate;
            if (isPointerMove) {
                candidate.onPointerActivity();
            }
            if (candidate.video && !candidate.isDragging && !candidate._isReorderingSubControls && !candidate.isSliderDragging && document.activeElement !== candidate.video) {
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                const isForcedFs = document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active") || document.body && document.body.classList.contains("gvc-page-fullscreen-active");
                if (fsEl || isForcedFs) {
                    const act = document.activeElement;
                    const isActInput = act && (act === candidate.host || act.tagName === "INPUT" || act.tagName === "TEXTAREA" || act.isContentEditable);
                    if (!isActInput) {
                        try {
                            if (!candidate.video.hasAttribute("tabindex")) candidate.video.tabIndex = -1;
                            candidate.video.focus({
                                preventScroll: true
                            });
                        } catch (err) {}
                    }
                }
            }
        }
    }
    function toggleGlobalControlsBar(initiatingCtrl = null) {
        const activeCtrl = initiatingCtrl || (typeof targetController !== "undefined" && targetController && targetController.container && targetController.container.isConnected ? targetController : null) || getActiveTargetController() || activeHoveredCtrl || lastHoveredCtrl;
        let currentIsActive = false;
        if (activeCtrl && activeCtrl.controlsBar) {
            currentIsActive = activeCtrl.isControlsForced && !activeCtrl.controlsBar.classList.contains("hidden");
        } else if (isControlsForcedGlobal !== null) {
            currentIsActive = isControlsForcedGlobal;
        } else {
            currentIsActive = isDomainControlsForced();
        }
        const newState = !currentIsActive;
        isControlsForcedGlobal = newState;
        activeControllers.forEach(ctrl => {
            ctrl.isControlsForced = newState;
            if (ctrl.controlsBar) {
                if (newState) {
                    ctrl.controlsBar.classList.remove("hidden");
                    ctrl.controlsBar.classList.remove("hover-hidden");
                    ctrl.updatePosition();
                    ctrl.updateControlsBarState();
                    if (ctrl.isControlsBarPinned) {
                        ctrl.clearControlsBarAutoHide();
                    } else {
                        ctrl.scheduleControlsBarAutoHide();
                    }
                } else {
                    ctrl.controlsBar.classList.add("hover-hidden");
                    ctrl.controlsBar.classList.add("hidden");
                    if (ctrl.controlsBarAutoHideTimer) {
                        clearTimeout(ctrl.controlsBarAutoHideTimer);
                        ctrl.controlsBarAutoHideTimer = null;
                    }
                }
            }
            if (typeof ctrl.updateProgressBarButtonState === "function") {
                ctrl.updateProgressBarButtonState();
            }
        });
    }
    function restoreControlsVisibility(targetCtrl = null) {
        if (hideRestoreTimer) {
            clearTimeout(hideRestoreTimer);
            hideRestoreTimer = null;
        }
        isGloballyHidden = false;
        activeControllers.forEach(ctrl => {
            ctrl.customPosition = null;
            ctrl._customPositionWasSetInFs = false;
            ctrl.updateVisibility();
            if (ctrl.container) {
                ctrl.container.classList.remove("hover-hidden");
            }
            ctrl.updatePosition();
            ctrl.scheduleButtonsAutoHide();
        });
        let candidate = null;
        if (typeof lastClientX === "number" && typeof lastClientY === "number" && lastClientX >= 0 && lastClientY >= 0) {
            candidate = findControllerUnderPointer(lastClientX, lastClientY);
        }
        const preferred = candidate || (targetCtrl && targetCtrl.container && targetCtrl.container.isConnected ? targetCtrl : null) || (activeHoveredCtrl && activeHoveredCtrl.container && activeHoveredCtrl.container.isConnected ? activeHoveredCtrl : null) || (lastHoveredCtrl && lastHoveredCtrl.container && lastHoveredCtrl.container.isConnected ? lastHoveredCtrl : null) || (activeControllers.size > 0 ? activeControllers.values().next().value : null);
        if (preferred) {
            preferred.setHovered(true);
            activeHoveredCtrl = preferred;
            lastHoveredCtrl = preferred;
            if (typeof preferred.showHUD === "function") {
                preferred.showHUD("Controls Restored");
            }
        }
    }
    let cursorInactivityTimer = null;
    let isCursorCurrentlyHidden = false;
    function ensureGlobalOmniHostStyle(targetRoot) {
        const root = targetRoot || document;
        if (!root) return;
        const styleId = "omni-global-host-style";
        const isShadow = typeof ShadowRoot !== "undefined" && root instanceof ShadowRoot;
        try {
            const existing = isShadow ? root.getElementById ? root.getElementById(styleId) : root.querySelector ? root.querySelector("#" + styleId) : null : document.getElementById(styleId);
            if (existing) return;
            const doc = root.ownerDocument || (root.nodeType === Node.DOCUMENT_NODE ? root : document);
            const style = doc.createElement("style");
            style.id = styleId;
            style.textContent = `\n        .omni-shadow-host {\n          position: absolute !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 0 !important;\n          height: 0 !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n          outline: none !important;\n          background: transparent !important;\n          overflow: visible !important;\n          z-index: 2147483647 !important;\n          pointer-events: none !important;\n          display: block !important;\n          visibility: visible !important;\n          opacity: 1 !important;\n          transform: none !important;\n          filter: none !important;\n          clip: auto !important;\n          clip-path: none !important;\n          contain: none !important;\n          direction: ltr !important;\n          text-align: left !important;\n          font-size: 14px !important;\n          line-height: normal !important;\n        }\n        html.gvc-is-dragging-controls,\n        html.gvc-is-dragging-controls body,\n        html.gvc-is-dragging-controls *,\n        html.gvc-is-dragging-controls .html5-video-player.ytp-autohide,\n        html.gvc-is-dragging-controls .html5-video-player.ytp-autohide *,\n        .gvc-is-dragging-controls,\n        .gvc-is-dragging-controls * {\n          cursor: grabbing !important;\n        }\n        .omni-shadow-host[popover],\n        .omni-shadow-host:popover-open {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 0 !important;\n          height: 0 !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n          outline: none !important;\n          background: transparent !important;\n          overflow: visible !important;\n          pointer-events: none !important;\n          z-index: 2147483647 !important;\n        }\n        .omni-shadow-host::backdrop {\n          display: none !important;\n          background: transparent !important;\n          pointer-events: none !important;\n        }\n        :fullscreen .omni-shadow-host,\n        :-webkit-full-screen .omni-shadow-host,\n        :-moz-full-screen .omni-shadow-host,\n        html.gvc-page-fullscreen-active .omni-shadow-host,\n        body.gvc-page-fullscreen-active .omni-shadow-host {\n          position: absolute !important;\n          z-index: 2147483647 !important;\n          pointer-events: none !important;\n        }\n      `;
            if (isShadow) {
                root.appendChild(style);
            } else {
                (document.head || document.documentElement).appendChild(style);
            }
        } catch (e) {}
    }
    function ensurePageFullscreenStyles(targetRoot) {
        const root = targetRoot || document;
        if (!root) return;
        const styleId = "omni-page-fullscreen-style";
        const isShadow = typeof ShadowRoot !== "undefined" && root instanceof ShadowRoot;
        try {
            let style = root.getElementById ? root.getElementById(styleId) : root.querySelector && root.querySelector("#" + styleId);
            if (!style) {
                style = document.createElement("style");
                style.id = styleId;
                (isShadow ? root : document.head || document.documentElement).appendChild(style);
            }
            if (isShadow) {
                style.textContent = `\n          :host(.gvc-page-fullscreen-host) {\n            position: fixed !important;\n            top: 0 !important;\n            left: 0 !important;\n            width: 100vw !important;\n            height: 100vh !important;\n            max-width: 100vw !important;\n            max-height: 100vh !important;\n            z-index: 2147483640 !important;\n            background: #000000 !important;\n            margin: 0 !important;\n            padding: 0 !important;\n            border: none !important;\n            box-shadow: none !important;\n            transform: none !important;\n          }\n          .gvc-page-fullscreen-video {\n            position: fixed !important;\n            top: 0 !important;\n            left: 0 !important;\n            width: 100vw !important;\n            height: 100vh !important;\n            max-width: 100vw !important;\n            max-height: 100vh !important;\n            min-width: 100vw !important;\n            min-height: 100vh !important;\n            z-index: 2147483640 !important;\n            background: #000000 !important;\n            object-fit: contain !important;\n            margin: 0 !important;\n            padding: 0 !important;\n            border: none !important;\n            box-shadow: none !important;\n            transform: none !important;\n          }\n          .gvc-page-fullscreen-ancestor {\n            transform: none !important;\n            filter: none !important;\n            contain: none !important;\n            perspective: none !important;\n            clip-path: none !important;\n            clip: auto !important;\n            mask: none !important;\n            -webkit-mask: none !important;\n            will-change: none !important;\n            backdrop-filter: none !important;\n            content-visibility: visible !important;\n            z-index: 2147483640 !important;\n          }\n        `;
                return;
            }
            style.textContent = `\n        html.gvc-page-fullscreen-active,\n        body.gvc-page-fullscreen-active {\n          scrollbar-width: none !important;\n          -ms-overflow-style: none !important;\n          overscroll-behavior: none !important;\n          background: #000000 !important;\n          background-color: #000000 !important;\n        }\n        html.gvc-page-fullscreen-active::-webkit-scrollbar,\n        body.gvc-page-fullscreen-active::-webkit-scrollbar {\n          display: none !important;\n          width: 0 !important;\n          height: 0 !important;\n        }\n        #gvc-fullscreen-backdrop {\n          display: none !important;\n        }\n        html.gvc-page-fullscreen-active #gvc-fullscreen-backdrop {\n          display: block !important;\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          background: #000000 !important;\n          background-color: #000000 !important;\n          z-index: 2147483630 !important;\n          pointer-events: none !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n        }\n        .gvc-page-fullscreen-host {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          max-width: 100vw !important;\n          max-height: 100vh !important;\n          z-index: 2147483640 !important;\n          background: #000000 !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n          box-shadow: none !important;\n          transform: none !important;\n        }\n        .gvc-page-fullscreen-video {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          max-width: 100vw !important;\n          max-height: 100vh !important;\n          min-width: 100vw !important;\n          min-height: 100vh !important;\n          z-index: 2147483641 !important;\n          background: #000000 !important;\n          object-fit: contain !important;\n          pointer-events: auto !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n          box-shadow: none !important;\n          transform: none !important;\n          opacity: 1 !important;\n          visibility: visible !important;\n        }\n        .gvc-page-fullscreen-link-inert {\n          pointer-events: none !important;\n        }\n        .gvc-page-fullscreen-ancestor {\n          transform: none !important;\n          filter: none !important;\n          contain: none !important;\n          perspective: none !important;\n          clip-path: none !important;\n          clip: auto !important;\n          mask: none !important;\n          -webkit-mask: none !important;\n          will-change: none !important;\n          backdrop-filter: none !important;\n          content-visibility: visible !important;\n          z-index: 2147483640 !important;\n        }\n        .gvc-page-fullscreen-player {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          max-width: 100vw !important;\n          max-height: 100vh !important;\n          z-index: 2147483640 !important;\n          background: transparent !important;\n          margin: 0 !important;\n          padding: 0 !important;\n          border: none !important;\n          box-shadow: none !important;\n          transform: none !important;\n        }\n        .gvc-page-fullscreen-subtitles {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          right: 0 !important;\n          bottom: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          max-width: 100vw !important;\n          max-height: 100vh !important;\n          z-index: 2147483642 !important;\n          pointer-events: none !important;\n          overflow: visible !important;\n          transform: none !important;\n          visibility: visible !important;\n        }\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost,\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost .ytp-caption-segment,\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost .caption-visual-line,\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost .captions-text,\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost span,\n        .gvc-page-fullscreen-subtitles.gvc-fs-sub-boost p {\n          font-size: clamp(22px, 2.5vw, 38px) !important;\n          line-height: 1.3 !important;\n        }\n        .gvc-page-fullscreen-suppressed {\n          display: none !important;\n          z-index: 0 !important;\n          visibility: hidden !important;\n          pointer-events: none !important;\n          opacity: 0 !important;\n        }\n        html.gvc-page-fullscreen-active ytd-page-manager,\n        html.gvc-page-fullscreen-active ytd-browse,\n        html.gvc-page-fullscreen-active ytd-rich-grid-renderer {\n          margin: 0 !important;\n          padding: 0 !important;\n        }\n        html.gvc-page-fullscreen-active:not(.omni-cursor-hidden) *,\n        body.gvc-page-fullscreen-active:not(.omni-cursor-hidden) * {\n          cursor: auto !important;\n        }\n        html.gvc-page-fullscreen-active .omni-shadow-host,\n        body.gvc-page-fullscreen-active .omni-shadow-host,\n        :fullscreen .omni-shadow-host,\n        :-webkit-full-screen .omni-shadow-host {\n          position: fixed !important;\n          top: 0 !important;\n          left: 0 !important;\n          width: 100vw !important;\n          height: 100vh !important;\n          z-index: 2147483647 !important;\n          pointer-events: none !important;\n        }\n        .omni-shadow-host {\n          position: absolute !important;\n          top: 0 !important;\n          left: 0 !important;\n          z-index: 2147483647 !important;\n          pointer-events: none !important;\n        }\n\n        html.gvc-page-fullscreen-active #masthead-container,\n        html.gvc-page-fullscreen-active #guide,\n        html.gvc-page-fullscreen-active ytd-masthead,\n        html.gvc-page-fullscreen-active tp-yt-app-drawer,\n        html.gvc-page-fullscreen-active #guide-wrapper,\n        html.gvc-page-fullscreen-active ytd-guide-renderer,\n        html.gvc-page-fullscreen-active #chips-wrapper,\n        html.gvc-page-fullscreen-active #chips,\n        html.gvc-page-fullscreen-active ytd-mini-guide-renderer,\n        html.gvc-page-fullscreen-active yt-related-chip-cloud-renderer,\n        html.gvc-page-fullscreen-active ytd-feed-filter-chip-bar-renderer,\n        html.gvc-page-fullscreen-active ytd-rich-grid-renderer > #header,\n        html.gvc-page-fullscreen-active ytd-video-preview #hover-overlays,\n        html.gvc-page-fullscreen-active ytd-video-preview .ytp-inline-preview-scrim,\n        html.gvc-page-fullscreen-active ytd-video-preview .ytp-inline-preview-ui,\n        html.gvc-page-fullscreen-active ytd-video-preview .ytp-chrome-top,\n        html.gvc-page-fullscreen-active ytd-video-preview .ytp-chrome-bottom,\n        html.gvc-page-fullscreen-active reddit-header-large,\n        html.gvc-page-fullscreen-active reddit-sidebar-nav,\n        html.gvc-page-fullscreen-active #reddit-header {\n          display: none !important;\n          visibility: hidden !important;\n          pointer-events: none !important;\n          opacity: 0 !important;\n          z-index: 0 !important;\n        }\n\n      `;
            (document.head || document.documentElement).appendChild(style);
        } catch (e) {}
    }
    function ensureCursorHideStyle() {
        if (document.getElementById("omni-cursor-hide-style")) return;
        try {
            const style = document.createElement("style");
            style.id = "omni-cursor-hide-style";
            style.textContent = `\n        html.omni-cursor-hidden,\n        html.omni-cursor-hidden *,\n        body.omni-cursor-hidden,\n        body.omni-cursor-hidden *,\n        :fullscreen.omni-cursor-hidden,\n        :fullscreen.omni-cursor-hidden *,\n        :-webkit-full-screen.omni-cursor-hidden,\n        :-webkit-full-screen.omni-cursor-hidden *,\n        html.omni-cursor-hidden .gvc-page-fullscreen-video,\n        html.omni-cursor-hidden .gvc-page-fullscreen-player,\n        html.omni-cursor-hidden .gvc-page-fullscreen-player *,\n        html.omni-cursor-hidden ytd-video-preview,\n        html.omni-cursor-hidden ytd-video-preview *,\n        html.omni-cursor-hidden .html5-video-player,\n        html.omni-cursor-hidden .html5-video-player *,\n        html.omni-cursor-hidden #gvc-fullscreen-backdrop {\n          cursor: none !important;\n        }\n      `;
            (document.head || document.documentElement).appendChild(style);
        } catch (e) {}
    }
    function isAnyFullscreenForCursor() {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        if (fsEl) return true;
        if (document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active")) return true;
        if (document.body && document.body.classList.contains("gvc-page-fullscreen-active")) return true;
        for (const ctrl of activeControllers.values()) {
            if (ctrl && ctrl._isPageFullscreen) return true;
        }
        return false;
    }
    let lastCursorHiddenFsEl = null;
    let cursorHiddenInlineTargets = [];
    let cursorHideShieldEl = null;
    function removeCursorHideShield() {
        if (cursorHideShieldEl) {
            try {
                cursorHideShieldEl.remove();
            } catch (e) {}
            cursorHideShieldEl = null;
        }
    }
    function mountCursorHideShield() {
        removeCursorHideShield();
        try {
            const shield = document.createElement("div");
            shield.id = "gvc-cursor-hide-shield";
            shield.style.cssText = "position:fixed !important;inset:0 !important;top:0 !important;left:0 !important;width:100vw !important;height:100vh !important;margin:0 !important;padding:0 !important;border:none !important;outline:none !important;z-index:2147483646 !important;background:transparent !important;cursor:none !important;pointer-events:auto !important;user-select:none !important;";
            shield.addEventListener("pointerdown", () => {
                unhideCursor();
            }, {
                passive: true
            });
            const mountParent = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || document.body || document.documentElement;
            if (mountParent && mountParent.appendChild) {
                mountParent.appendChild(shield);
                try {
                    if (typeof shield.showPopover === "function") {
                        shield.setAttribute("popover", "manual");
                        shield.showPopover();
                    }
                } catch (_) {}
                cursorHideShieldEl = shield;
            }
        } catch (e) {}
    }
    function restoreCursorHiddenInlineTargets() {
        if (!cursorHiddenInlineTargets.length) return;
        for (const item of cursorHiddenInlineTargets) {
            try {
                if (!item || !item.el || !item.el.style) continue;
                if (item.prev) {
                    item.el.style.cursor = item.prev;
                } else {
                    item.el.style.removeProperty("cursor");
                }
            } catch (e) {}
        }
        cursorHiddenInlineTargets = [];
    }
    function applyCursorHiddenInline(el) {
        if (!el || !el.style) return;
        if (cursorHiddenInlineTargets.some(item => item.el === el)) return;
        try {
            const rawPrev = el.style.cursor || "";
            const prev = rawPrev.trim().toLowerCase() === "none" ? "" : rawPrev;
            cursorHiddenInlineTargets.push({
                el: el,
                prev: prev
            });
            el.style.setProperty("cursor", "none", "important");
        } catch (e) {}
    }
    function unhideCursor() {
        if (isCursorCurrentlyHidden) {
            isCursorCurrentlyHidden = false;
            document.documentElement.classList.remove("omni-cursor-hidden");
            if (document.body) document.body.classList.remove("omni-cursor-hidden");
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fsEl && fsEl.classList) fsEl.classList.remove("omni-cursor-hidden");
            if (lastCursorHiddenFsEl && lastCursorHiddenFsEl.classList) {
                try {
                    lastCursorHiddenFsEl.classList.remove("omni-cursor-hidden");
                } catch (e) {}
            }
            lastCursorHiddenFsEl = null;
            removeCursorHideShield();
            restoreCursorHiddenInlineTargets();
            activeControllers.forEach(ctrl => {
                if (!ctrl) return;
                if (ctrl.container) ctrl.container.classList.remove("omni-cursor-hidden");
                if (ctrl.controlsBar) ctrl.controlsBar.classList.remove("omni-cursor-hidden");
                if (ctrl.video && ctrl.video.style && ctrl.video.style.cursor === "none") {
                    try {
                        ctrl.video.style.removeProperty("cursor");
                    } catch (e) {}
                }
            });
        }
    }
    let lastDragCursorFsEl = null;
    function setGlobalDragCursor(active) {
        try {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (active) {
                ensureGlobalOmniHostStyle();
                if (document.documentElement) document.documentElement.classList.add("gvc-is-dragging-controls");
                if (fsEl && fsEl.classList) {
                    fsEl.classList.add("gvc-is-dragging-controls");
                    lastDragCursorFsEl = fsEl;
                }
            } else {
                if (document.documentElement) document.documentElement.classList.remove("gvc-is-dragging-controls");
                if (fsEl && fsEl.classList) fsEl.classList.remove("gvc-is-dragging-controls");
                if (lastDragCursorFsEl && lastDragCursorFsEl.classList) {
                    lastDragCursorFsEl.classList.remove("gvc-is-dragging-controls");
                }
                lastDragCursorFsEl = null;
            }
        } catch (e) {}
    }
    function isHoveringOurOverlayForCursor(ctrl) {
        if (!ctrl) return false;
        if (ctrl.isSliderDragging || ctrl.isDragging || ctrl._isReorderingSubControls) return true;
        const anyHoverFlag = !!(ctrl.isPointerOverController || ctrl.isMinBubbleHovered || ctrl.isSubControlsHovered || ctrl.isControlsBarHovered || typeof ctrl.isHoveringAnyOverlay === "function" && ctrl.isHoveringAnyOverlay());
        if (!anyHoverFlag) return false;
        if (lastCursorPointerX >= 0 && lastCursorPointerY >= 0) {
            const overCtrl = typeof ctrl.isPointOverController === "function" && ctrl.isPointOverController(lastCursorPointerX, lastCursorPointerY);
            let overBar = false;
            if (!overCtrl && ctrl.controlsBar && ctrl.controlsBar.isConnected && !ctrl.controlsBar.classList.contains("hidden") && !ctrl.controlsBar.classList.contains("hover-hidden")) {
                try {
                    const bRect = ctrl.controlsBar.getBoundingClientRect();
                    overBar = lastCursorPointerX >= bRect.left && lastCursorPointerX <= bRect.right && lastCursorPointerY >= bRect.top && lastCursorPointerY <= bRect.bottom;
                } catch (e) {}
            }
            if (!overCtrl && !overBar) {
                ctrl.isPointerOverController = false;
                ctrl.isMinBubbleHovered = false;
                ctrl.isSubControlsHovered = false;
                ctrl.isControlsBarHovered = false;
                return false;
            }
        }
        return true;
    }
    function hideCursor() {
        if (isCursorCurrentlyHidden) return;
        if (!currentConfig.hideCursorOnInactivity) return;
        const isFs = isAnyFullscreenForCursor();
        if (!activeHoveredCtrl && !isFs) return;
        if (isHoveringOurOverlayForCursor(activeHoveredCtrl)) return;
        if (!isFs && document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA")) return;
        ensureCursorHideStyle();
        isCursorCurrentlyHidden = true;
        document.documentElement.classList.add("omni-cursor-hidden");
        if (document.body) document.body.classList.add("omni-cursor-hidden");
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        if (fsEl && fsEl.classList) {
            fsEl.classList.add("omni-cursor-hidden");
            lastCursorHiddenFsEl = fsEl;
            applyCursorHiddenInline(fsEl);
        }
        applyCursorHiddenInline(document.documentElement);
        if (document.body) applyCursorHiddenInline(document.body);
        if (isFs) {
            mountCursorHideShield();
        } else {
            try {
                if (lastCursorPointerX >= 0 && lastCursorPointerY >= 0 && typeof document.elementFromPoint === "function") {
                    const underEl = document.elementFromPoint(lastCursorPointerX, lastCursorPointerY);
                    if (underEl) {
                        applyCursorHiddenInline(underEl);
                        if (underEl.parentElement) applyCursorHiddenInline(underEl.parentElement);
                    }
                }
            } catch (e) {}
        }
        activeControllers.forEach(ctrl => {
            if (!ctrl) return;
            if (ctrl.container) ctrl.container.classList.add("omni-cursor-hidden");
            if (ctrl.controlsBar) ctrl.controlsBar.classList.add("omni-cursor-hidden");
            if (isFs) {
                if (ctrl._fsPlayerContainer) applyCursorHiddenInline(ctrl._fsPlayerContainer);
                if (ctrl._fsPreviewWrapper) applyCursorHiddenInline(ctrl._fsPreviewWrapper);
            }
            if (ctrl.video && ctrl.video.style && (ctrl === activeHoveredCtrl || isFs)) {
                applyCursorHiddenInline(ctrl.video);
            }
        });
    }
    function scheduleCursorInactivityTimer() {
        if (cursorInactivityTimer) {
            clearTimeout(cursorInactivityTimer);
            cursorInactivityTimer = null;
        }
        if (!currentConfig.hideCursorOnInactivity) return;
        if (!activeHoveredCtrl && !isAnyFullscreenForCursor()) return;
        const timeoutSec = typeof currentConfig.hideCursorTimeout === "number" && currentConfig.hideCursorTimeout > 0 ? currentConfig.hideCursorTimeout : parseFloat(currentConfig.hideCursorTimeout) || 2.5;
        const timeoutMs = Math.max(500, Math.round(timeoutSec * 1e3));
        cursorInactivityTimer = setTimeout(() => {
            cursorInactivityTimer = null;
            const isFs = isAnyFullscreenForCursor();
            if (!activeHoveredCtrl && !isFs) return;
            if (isHoveringOurOverlayForCursor(activeHoveredCtrl)) {
                scheduleCursorInactivityTimer();
                return;
            }
            hideCursor();
        }, timeoutMs);
    }
    let lastCursorPointerX = -1;
    let lastCursorPointerY = -1;
    function onGlobalPointerMove(e) {
        if (e && e.isTrusted === false) return;
        if (clickHoldState) {
            if (e.pointerType === "mouse" && e.buttons === 0) {
                onGlobalPointerUp(e);
            } else if (!clickHoldState.isHolding) {
                const dist = Math.hypot(e.clientX - clickHoldState.startX, e.clientY - clickHoldState.startY);
                if (dist > 15) {
                    if (clickHoldState.timer) clearTimeout(clickHoldState.timer);
                    clickHoldState = null;
                }
            }
        }
        const x = e.clientX;
        const y = e.clientY;
        const movedEnough = lastCursorPointerX < 0 || Math.abs(x - lastCursorPointerX) >= 2 || Math.abs(y - lastCursorPointerY) >= 2;
        if (!movedEnough) return;
        lastCursorPointerX = x;
        lastCursorPointerY = y;
        if (isCursorCurrentlyHidden) {
            unhideCursor();
        }
        if (window === window.top) {
            const fs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fs && fs.tagName === "IFRAME") {
                if (document.activeElement !== fs) {
                    try {
                        fs.focus({
                            preventScroll: true
                        });
                    } catch (err) {}
                }
            }
        }
        if (pointerMoveRaf) return;
        pointerMoveRaf = requestAnimationFrame(() => {
            pointerMoveRaf = null;
            updateHoveredVideo(x, y);
            if (activeHoveredCtrl || isAnyFullscreenForCursor()) {
                scheduleCursorInactivityTimer();
            } else {
                if (cursorInactivityTimer) {
                    clearTimeout(cursorInactivityTimer);
                    cursorInactivityTimer = null;
                }
                unhideCursor();
            }
        });
    }
    function onScrollSettled() {
        scrollSettledTimer = null;
        if (isContextCleanedUp) return;
        const viewH = window.innerHeight;
        const viewW = window.innerWidth;
        const pendingSettled = [];
        activeControllers.forEach(ctrl => {
            if (!ctrl.video || !ctrl.video.isConnected) return;
            if (ctrl === activeHoveredCtrl || ctrl._isPageFullscreen) {
                const preRect = getVisibleVideoRect(ctrl.video);
                pendingSettled.push({
                    ctrl: ctrl,
                    preRect: preRect
                });
                return;
            }
            try {
                const rect = ctrl.video.getBoundingClientRect();
                if (rect.bottom >= 0 && rect.top <= viewH && rect.right >= 0 && rect.left <= viewW) {
                    const preRect = getVisibleVideoRect(ctrl.video);
                    pendingSettled.push({
                        ctrl: ctrl,
                        preRect: preRect
                    });
                }
            } catch (e) {}
        });
        for (let i = 0; i < pendingSettled.length; i++) {
            const item = pendingSettled[i];
            item.ctrl.updatePosition(item.preRect, null, {
                skipReorder: true
            });
        }
        if (lastClientX >= 0 && lastClientY >= 0) {
            updateHoveredVideo(lastClientX, lastClientY);
        }
    }
    function runThrottledScrollUpdates() {
        globalScrollRaf = null;
        if (isContextCleanedUp) return;
        const viewH = window.innerHeight;
        const viewW = window.innerWidth;
        const pendingUpdates = [];
        activeControllers.forEach(ctrl => {
            if (!ctrl.video || !ctrl.video.isConnected) return;
            if (ctrl === activeHoveredCtrl || ctrl._isPageFullscreen) {
                const preRect = getVisibleVideoRect(ctrl.video);
                pendingUpdates.push({
                    ctrl: ctrl,
                    preRect: preRect
                });
                return;
            }
            if (ctrl.container && (ctrl.container.classList.contains("hidden") || ctrl.container.style.display === "none")) {
                return;
            }
            try {
                const rect = ctrl.video.getBoundingClientRect();
                if (rect.bottom < -150 || rect.top > viewH + 150 || rect.right < -150 || rect.left > viewW + 150) {
                    return;
                }
                const preRect = getVisibleVideoRect(ctrl.video);
                pendingUpdates.push({
                    ctrl: ctrl,
                    preRect: preRect
                });
            } catch (e) {
                return;
            }
        });
        for (let i = 0; i < pendingUpdates.length; i++) {
            const item = pendingUpdates[i];
            item.ctrl.updatePosition(item.preRect, null, {
                skipReorder: true
            });
        }
        if (activeHoveredCtrl) {
            scheduleCursorInactivityTimer();
        }
    }
    function onGlobalScroll() {
        unhideCursor();
        if (scrollSettledTimer) {
            clearTimeout(scrollSettledTimer);
        }
        scrollSettledTimer = setTimeout(onScrollSettled, 120);
        if (globalScrollRaf) return;
        globalScrollRaf = requestAnimationFrame(runThrottledScrollUpdates);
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
    function onGlobalOverlayLeaveGuard(e) {
        if (!e || isGloballyPaused || isDomainExcluded()) return;
        if (activeControllers.size === 0) return;
        const rel = e.relatedTarget || e.toElement;
        if (!rel || !isNodeInsideOurOverlay(rel)) return;
        if (e.target && isNodeInsideOurOverlay(e.target)) return;
        const cx = e.clientX;
        const cy = e.clientY;
        if (typeof cx === "number" && typeof cy === "number") {
            for (const [video] of activeControllers.entries()) {
                if (!video || !video.isConnected) continue;
                try {
                    const rect = video.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0 && cx >= rect.left - 8 && cx <= rect.right + 8 && cy >= rect.top - 8 && cy <= rect.bottom + 8) {
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        return;
                    }
                } catch (err) {}
            }
        }
    }
    function onGlobalPointerLeaveDoc(e) {
        if (isAnyFullscreenForCursor()) {
            return;
        }
        if (cursorInactivityTimer) {
            clearTimeout(cursorInactivityTimer);
            cursorInactivityTimer = null;
        }
        unhideCursor();
        if (!e.relatedTarget && !e.toElement) {
            if (activeHoveredCtrl && !activeHoveredCtrl.isDragging && (activeHoveredCtrl.isMinimized || !activeHoveredCtrl.isHovering)) {
                activeHoveredCtrl.isBridgeHovered = false;
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            lastClientX = -1;
            lastClientY = -1;
        }
    }
    let wheelDeltaAccumulator = 0;
    let wheelResetTimer = null;
    let isWheelListenerAttached = false;
    function syncWheelListener() {
        if (isContextCleanedUp) {
            if (isWheelListenerAttached) {
                window.removeEventListener("wheel", onGlobalWheel, {
                    capture: true,
                    passive: false
                });
                isWheelListenerAttached = false;
            }
            return;
        }
        const action = currentConfig.scrollWheelAction;
        const shiftAction = currentConfig.shiftScrollWheelAction;
        const hasWheelAction = action && action !== "doNothing" || shiftAction && shiftAction !== "doNothing";
        const shouldAttach = !isGloballyPaused && !isDomainExcluded() && hasWheelAction;
        if (shouldAttach && !isWheelListenerAttached) {
            window.addEventListener("wheel", onGlobalWheel, {
                capture: true,
                passive: false
            });
            isWheelListenerAttached = true;
        } else if (!shouldAttach && isWheelListenerAttached) {
            window.removeEventListener("wheel", onGlobalWheel, {
                capture: true,
                passive: false
            });
            isWheelListenerAttached = false;
        }
    }
    function onGlobalWheel(e) {
        if (e && (e.isTrusted === false || e._gvcSynthetic || e._omniSynthetic)) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const action = e.shiftKey ? currentConfig.shiftScrollWheelAction : currentConfig.scrollWheelAction;
        if (!action || action === "doNothing") return;
        const rawDelta = e.shiftKey ? e.deltaY !== 0 ? e.deltaY : e.deltaX : e.deltaY;
        if (rawDelta === 0) return;
        if (isInteractiveInputElement(e)) return;
        if (e.target && typeof e.target.closest === "function") {
            if (e.target.closest(".omni-speed-picker, .omni-ctx-menu, .omni-loop-container, .omni-sub-controls")) {
                return;
            }
        }
        const clientX = e.clientX;
        const clientY = e.clientY;
        lastClientX = clientX;
        lastClientY = clientY;
        let targetCtrl = findControllerUnderPointer(clientX, clientY);
        if (!targetCtrl && e.target) {
            for (const [video, ctrl] of activeControllers.entries()) {
                if (!video.isConnected) continue;
                if (e.target === video || typeof e.target.closest === "function" && e.target.closest("video") === video || ctrl.container && ctrl.container.contains(e.target)) {
                    targetCtrl = ctrl;
                    break;
                }
            }
        }
        if (!targetCtrl) return;
        e.preventDefault();
        e.stopPropagation();
        const pixelDelta = e.deltaMode === 1 ? rawDelta * 40 : e.deltaMode === 2 ? rawDelta * 800 : rawDelta;
        if (Math.sign(pixelDelta) !== Math.sign(wheelDeltaAccumulator)) {
            wheelDeltaAccumulator = 0;
        }
        wheelDeltaAccumulator += pixelDelta;
        if (wheelResetTimer) clearTimeout(wheelResetTimer);
        wheelResetTimer = setTimeout(() => {
            wheelDeltaAccumulator = 0;
        }, 250);
        if (Math.abs(wheelDeltaAccumulator) >= 40) {
            const direction = wheelDeltaAccumulator < 0 ? 1 : -1;
            wheelDeltaAccumulator = 0;
            if (action === "volume") {
                const jump = currentConfig.volumeJump || .1;
                targetCtrl.adjustVolume(direction > 0 ? jump : -jump);
            } else if (action === "speed") {
                const jump = currentConfig.speedJump || .25;
                targetCtrl.adjustSpeed(direction > 0 ? jump : -jump);
            }
        }
    }
    function isInteractiveInputElement(e) {
        const target = e.target;
        if (target) {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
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
            if (typeof target.closest === "function") {
                if (target.closest("video, .html5-video-player, #movie_player, .vp-video-wrapper, [data-player], .video-card")) {
                    if (tag === "INPUT") {
                        const type = (target.type || "text").toLowerCase();
                        const textTypes = [ "text", "search", "password", "email", "url", "tel", "number" ];
                        return textTypes.includes(type);
                    }
                    return false;
                }
                if (target.closest('textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"], [role="searchbox"]')) {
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
                    const role = el.getAttribute ? el.getAttribute("role") : null;
                    if (role === "textbox" || role === "searchbox") {
                        if (el.closest && el.closest("video, .html5-video-player, #movie_player, .vp-video-wrapper, [data-player], .video-card")) {
                            continue;
                        }
                        return true;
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
    function followVideoUntilStable(ctrl) {
        if (!ctrl || !ctrl.video || !ctrl.video.isConnected) return;
        cancelFollowVideo(ctrl);
        let lastTop = null;
        let lastLeft = null;
        let lastWidth = null;
        let lastHeight = null;
        let stableFrames = 0;
        let totalFrames = 0;
        const maxFrames = 45;
        const initialRect = getVisibleVideoRect(ctrl.video);
        if (initialRect) {
            ctrl.updatePosition(initialRect, null, {
                skipReorder: true
            });
            const raw = initialRect.raw || (ctrl.video ? ctrl.video.getBoundingClientRect() : null);
            if (raw) {
                lastTop = raw.top;
                lastLeft = raw.left;
                lastWidth = raw.width;
                lastHeight = raw.height;
            }
        }
        function step() {
            if (!ctrl.video || !ctrl.video.isConnected) {
                activeFollowRafs.delete(ctrl);
                return;
            }
            if (!ctrl.isHovered && activeHoveredCtrl !== ctrl) {
                activeFollowRafs.delete(ctrl);
                return;
            }
            let raw;
            try {
                raw = ctrl.video.getBoundingClientRect();
            } catch (e) {
                activeFollowRafs.delete(ctrl);
                return;
            }
            if (!raw || raw.width < 20 || raw.height < 20) {
                activeFollowRafs.delete(ctrl);
                return;
            }
            const isStationary = lastTop !== null && Math.abs(raw.top - lastTop) < .5 && Math.abs(raw.left - lastLeft) < .5 && Math.abs(raw.width - lastWidth) < .5 && Math.abs(raw.height - lastHeight) < .5;
            if (isStationary) {
                stableFrames++;
                if (stableFrames >= 3) {
                    activeFollowRafs.delete(ctrl);
                    return;
                }
            } else {
                stableFrames = 0;
                lastTop = raw.top;
                lastLeft = raw.left;
                lastWidth = raw.width;
                lastHeight = raw.height;
                const rect = getVisibleVideoRect(ctrl.video);
                if (rect) {
                    ctrl.updatePosition(rect, null, {
                        skipReorder: true
                    });
                }
            }
            totalFrames++;
            if (totalFrames < maxFrames) {
                const id = requestAnimationFrame(step);
                activeFollowRafs.set(ctrl, id);
            } else {
                activeFollowRafs.delete(ctrl);
            }
        }
        const id = requestAnimationFrame(step);
        activeFollowRafs.set(ctrl, id);
    }
    function scheduleHoverCheckAfterNavigation() {
        if (activeHoveredCtrl) {
            followVideoUntilStable(activeHoveredCtrl);
        }
        const delays = [ 50, 120, 220, 350, 500, 750 ];
        delays.forEach(delay => {
            setTimeout(() => {
                if (lastClientX >= 0 && lastClientY >= 0) {
                    updateHoveredVideo(lastClientX, lastClientY);
                }
                if (activeHoveredCtrl) {
                    activeHoveredCtrl.updatePosition();
                    followVideoUntilStable(activeHoveredCtrl);
                }
            }, delay);
        });
    }
    function getActiveTargetController() {
        for (const ctrl of activeControllers.values()) {
            if (ctrl && (ctrl._isPageFullscreen || ctrl.video && ctrl.video.classList && ctrl.video.classList.contains("gvc-page-fullscreen-video"))) {
                return ctrl;
            }
        }
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
        if (fsEl) {
            if (fsEl !== document.documentElement && fsEl !== document.body) {
                const directCtrl = activeControllers.get(fsEl);
                if (directCtrl && directCtrl.video && directCtrl.video.isConnected) {
                    return directCtrl;
                }
                for (const [v, ctrl] of activeControllers.entries()) {
                    if (v.isConnected && (v === fsEl || fsEl.contains && fsEl.contains(v))) {
                        return ctrl;
                    }
                }
            }
            let bestFsCtrl = null;
            let bestFsScore = -1;
            for (const [v, ctrl] of activeControllers.entries()) {
                if (!v.isConnected || ctrl._isAmbientClone) continue;
                let score = 0;
                if (ctrl._isPageFullscreen || v.classList && v.classList.contains("gvc-page-fullscreen-video")) {
                    score += 1e4;
                }
                if (!v.paused && v.currentTime > 0) {
                    score += 5e3;
                }
                try {
                    const vRect = v.getBoundingClientRect();
                    if (vRect) {
                        if (vRect.width >= window.innerWidth * .75 && vRect.height >= window.innerHeight * .75) {
                            score += 3e3;
                        }
                        score += Math.min(2e3, vRect.width * vRect.height / 1e3);
                    }
                } catch (e) {}
                if (ctrl === activeHoveredCtrl || ctrl === lastHoveredCtrl) {
                    score += 500;
                }
                if (score > bestFsScore) {
                    bestFsScore = score;
                    bestFsCtrl = ctrl;
                }
            }
            if (bestFsCtrl && bestFsScore > 0) {
                return bestFsCtrl;
            }
        }
        const isVideoRenderedAlive = v => {
            if (!v || !v.isConnected) return false;
            try {
                if (!v.currentSrc && !v.src && v.readyState === 0) return false;
                const r = v.getBoundingClientRect();
                if (!r || r.width < 40 || r.height < 40) return false;
                const cs = window.getComputedStyle(v);
                if (!cs || cs.display === "none") return false;
                const ctrl = activeControllers.get(v);
                const isForcedFs = !!(ctrl && ctrl._isPageFullscreen);
                const ytPreview = typeof v.closest === "function" ? v.closest("ytd-video-preview") : null;
                if (ytPreview) {
                    if (!isForcedFs) {
                        if (typeof v.checkVisibility === "function" && !v.checkVisibility({
                            checkOpacity: true,
                            checkVisibilityCSS: true
                        })) {
                            return false;
                        }
                        if (cs.visibility === "hidden" || parseFloat(cs.opacity) <= .01) return false;
                        if (ytPreview.hasAttribute("hidden")) return false;
                        const pcs = window.getComputedStyle(ytPreview);
                        if (!pcs || pcs.display === "none" || pcs.visibility === "hidden" || parseFloat(pcs.opacity) <= .05 || pcs.pointerEvents === "none") {
                            return false;
                        }
                        const pr = ytPreview.getBoundingClientRect();
                        if (!pr || pr.width < 40 || pr.height < 40) return false;
                        if (getViewportIntersectionArea(v) < 1600) return false;
                    }
                } else {
                    const hasStarted = !v.paused && !v.ended || v.currentTime > 0;
                    if (!hasStarted && (cs.visibility === "hidden" || parseFloat(cs.opacity) <= .01)) {
                        return false;
                    }
                }
                if (ytPreview && !isForcedFs && typeof document.elementFromPoint === "function") {
                    const visLeft = Math.max(0, r.left);
                    const visRight = Math.min(window.innerWidth, r.right);
                    const visTop = Math.max(0, r.top);
                    const visBottom = Math.min(window.innerHeight, r.bottom);
                    if (visRight - visLeft >= 2 && visBottom - visTop >= 2) {
                        const cx = Math.round((visLeft + visRight) / 2);
                        const cy = Math.round((visTop + visBottom) / 2);
                        const topEl = document.elementFromPoint(cx, cy);
                        if (topEl && topEl !== v && !v.contains(topEl)) {
                            const topIsOurOverlay = !!(topEl.closest && topEl.closest(".omni-shadow-host"));
                            const topInPreview = ytPreview === topEl || ytPreview.contains(topEl);
                            if (!topIsOurOverlay && !topInPreview) {
                                return false;
                            }
                        }
                    }
                }
                return true;
            } catch (_) {
                return false;
            }
        };
        let underPointer = null;
        if (lastClientX >= 0 && lastClientY >= 0) {
            underPointer = findControllerUnderPointer(lastClientX, lastClientY);
            if (underPointer && underPointer.video && isVideoRenderedAlive(underPointer.video)) {
                if (underPointer !== activeHoveredCtrl) {
                    if (activeHoveredCtrl) activeHoveredCtrl.setHovered(false);
                    underPointer.setHovered(true);
                    activeHoveredCtrl = underPointer;
                    followVideoUntilStable(underPointer);
                }
                lastHoveredCtrl = underPointer;
                underPointer.updatePosition();
                return underPointer;
            }
        }
        let bestPlayingVisible = null;
        let bestPlayingAny = null;
        let bestVisibleArea = 0;
        let bestVisibleCtrl = null;
        for (const [v, ctrl] of activeControllers.entries()) {
            if (!v.isConnected || ctrl._isAmbientClone) continue;
            if (!isVideoRenderedAlive(v)) continue;
            const area = getViewportIntersectionArea(v);
            const isPlaying = !v.paused && !v.ended && v.currentTime > 0;
            if (isPlaying) {
                const isAudible = !v.muted && v.volume > 0;
                if (!bestPlayingAny && (isAudible || area >= 1600)) {
                    bestPlayingAny = ctrl;
                }
                if (area >= 1600) {
                    if (!bestPlayingVisible || area > bestPlayingVisible.area) {
                        bestPlayingVisible = {
                            ctrl: ctrl,
                            area: area
                        };
                    }
                }
            }
            if (area >= 1600 && area > bestVisibleArea) {
                bestVisibleArea = area;
                bestVisibleCtrl = ctrl;
            }
        }
        const isShortFormFeed = isShortFormPlatform(bestPlayingVisible ? bestPlayingVisible.ctrl.video : null) || (window.location.hostname || "").includes("instagram.com");
        if (isShortFormFeed && bestPlayingVisible) {
            lastHoveredCtrl = bestPlayingVisible.ctrl;
            return bestPlayingVisible.ctrl;
        }
        if (activeHoveredCtrl && activeHoveredCtrl.video) {
            if (isVideoRenderedAlive(activeHoveredCtrl.video) && getViewportIntersectionArea(activeHoveredCtrl.video) >= 1600) {
                lastHoveredCtrl = activeHoveredCtrl;
                return activeHoveredCtrl;
            } else {
                activeHoveredCtrl = null;
            }
        }
        if (lastHoveredCtrl && lastHoveredCtrl.video && !lastHoveredCtrl._isAmbientClone) {
            if (!isVideoRenderedAlive(lastHoveredCtrl.video)) {
                if (activeHoveredCtrl === lastHoveredCtrl) activeHoveredCtrl = null;
                lastHoveredCtrl = null;
            } else {
                const lastArea = getViewportIntersectionArea(lastHoveredCtrl.video);
                const lastPlaying = !lastHoveredCtrl.video.paused && !lastHoveredCtrl.video.ended && lastHoveredCtrl.video.currentTime > 0;
                if (bestPlayingVisible && (!lastPlaying || lastArea <= 0) && bestPlayingVisible.ctrl !== lastHoveredCtrl) {
                    lastHoveredCtrl = bestPlayingVisible.ctrl;
                    return bestPlayingVisible.ctrl;
                }
                if (lastArea > 0 || lastPlaying) {
                    return lastHoveredCtrl;
                }
            }
        }
        if (document.activeElement) {
            if (document.activeElement.tagName === "VIDEO") {
                const ctrl = activeControllers.get(document.activeElement);
                if (ctrl && ctrl.video && !ctrl._isAmbientClone && isVideoRenderedAlive(ctrl.video)) {
                    const a = getViewportIntersectionArea(ctrl.video);
                    const p = !ctrl.video.paused && !ctrl.video.ended && ctrl.video.currentTime > 0;
                    if (a > 0 || p) {
                        lastHoveredCtrl = ctrl;
                        return ctrl;
                    }
                }
            }
            for (const [v, ctrl] of activeControllers.entries()) {
                if (ctrl._isAmbientClone || !isVideoRenderedAlive(v)) continue;
                const a = getViewportIntersectionArea(v);
                const p = !v.paused && !v.ended && v.currentTime > 0;
                if (a <= 0 && !p) continue;
                if (v === document.activeElement || v.contains && v.contains(document.activeElement)) {
                    lastHoveredCtrl = ctrl;
                    return ctrl;
                }
                const hostEl = v.getRootNode && v.getRootNode().host ? v.getRootNode().host : null;
                if (hostEl && (hostEl === document.activeElement || hostEl.contains && hostEl.contains(document.activeElement))) {
                    lastHoveredCtrl = ctrl;
                    return ctrl;
                }
                const playerContainer = v.closest ? v.closest('#movie_player, .html5-video-player, ytd-player, .vp-video-wrapper, [data-player], .video-card, [role="main"], [data-pagelet*="Reels"], shreddit-player, shreddit-player-2, .xgplayer, .xgplayer-container, [class*="DivPlayerContainer"], [class*="DivVideoWrapper"], [class*="DivVideoContainer"], [data-e2e="browse-video"]') : null;
                if (playerContainer && playerContainer.contains(document.activeElement)) {
                    lastHoveredCtrl = ctrl;
                    return ctrl;
                }
            }
        }
        if (bestPlayingVisible) {
            return bestPlayingVisible.ctrl;
        }
        if (bestPlayingAny) {
            return bestPlayingAny;
        }
        if (bestVisibleCtrl && bestVisibleArea > 0) {
            return bestVisibleCtrl;
        }
        const allVideos = findAllVideos(document);
        for (const anyVideo of allVideos) {
            if (isAmbientOrDecorativeVideo(anyVideo)) continue;
            if (!isVideoRenderedAlive(anyVideo)) continue;
            const a = getViewportIntersectionArea(anyVideo);
            const p = !anyVideo.paused && !anyVideo.ended && anyVideo.currentTime > 0;
            if (a <= 0 && !p) continue;
            attachToVideo(anyVideo);
            const ctrl = activeControllers.get(anyVideo);
            if (ctrl && !ctrl._isAmbientClone) return ctrl;
        }
        return null;
    }
    const activeInterceptedKeys = new Set;
    function stopShortcutEvent(e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
            e.stopImmediatePropagation();
        }
    }
    function findScrollableAncestor(el) {
        if (!el) return null;
        let curr = el.parentElement;
        while (curr && curr !== document.body && curr !== document.documentElement) {
            try {
                const style = window.getComputedStyle(curr);
                const overflowY = style.overflowY || "";
                if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "hidden") && curr.scrollHeight > curr.clientHeight && curr.clientHeight > 150) {
                    return curr;
                }
            } catch (e) {}
            curr = curr.parentElement;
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
        if (host === "pinterest.com" || /(^|\.)pinterest\.[a-z.]+$/.test(host)) {
            return path.includes("/watch");
        }
        return isHost("tiktok.com") || isHost("douyin.com") || isHost("kuaishou.com") || isHost("kwai.com") || isHost("channels.weixin.qq.com") || isHost("xiaohongshu.com") || isHost("xhslink.com") || isHost("mojapp.in") || isHost("myjosh.in") || isHost("likee.video") || isHost("like.video") || isHost("triller.co") || isHost("clapperapp.com");
    }
    function triggerUniversalShortFormNav(direction = "down", videoElement = null, ctrl = null) {
        const now = Date.now();
        if (now - lastGlobalScrollNavTime < 1e3) {
            return;
        }
        lastGlobalScrollNavTime = now;
        const isDown = direction === "down";
        const video = videoElement || (ctrl ? ctrl.video : null);
        const key = isDown ? "ArrowDown" : "ArrowUp";
        const code = isDown ? "ArrowDown" : "ArrowUp";
        const keyCode = isDown ? 40 : 38;
        const eventInit = {
            key: key,
            code: code,
            keyCode: keyCode,
            which: keyCode,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        };
        let active = document.activeElement;
        if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)) {
            active.blur();
            active = null;
        }
        const target = video && video.isConnected ? video : active && active !== document.body ? active : document.body || document.documentElement || window;
        try {
            if (target && typeof target.dispatchEvent === "function") {
                target.dispatchEvent(new KeyboardEvent("keydown", eventInit));
            }
        } catch (e) {}
        setTimeout(() => {
            try {
                if (target && typeof target.dispatchEvent === "function") {
                    target.dispatchEvent(new KeyboardEvent("keyup", eventInit));
                }
            } catch (e) {}
        }, 100);
        showGlobalActionHUD(isDown ? "Next Video" : "Previous Video", ctrl);
    }
    function triggerUniversalNextVideo(currentVideo, ctrl) {
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const isYouTube = host.includes("youtube.com");
        if (isShortFormPlatform(currentVideo) || isAutoScrollShortsActiveForCurrentPage(ctrl)) {
            triggerUniversalShortFormNav("down", currentVideo, ctrl);
            return;
        }
        if (isYouTube) {
            const ytNextBtn = document.querySelector(".ytp-next-button") || document.querySelector("a.ytp-next-button");
            if (ytNextBtn && ytNextBtn.getAttribute("aria-disabled") !== "true") {
                ytNextBtn.click();
                showGlobalActionHUD("Next Video", ctrl);
                return;
            }
            const ytPlayer = document.querySelector("#movie_player") || currentVideo;
            if (ytPlayer) {
                ytPlayer.dispatchEvent(new KeyboardEvent("keydown", {
                    key: "N",
                    code: "KeyN",
                    keyCode: 78,
                    which: 78,
                    shiftKey: true,
                    bubbles: true
                }));
                showGlobalActionHUD("Next Video", ctrl);
                return;
            }
        }
        const isExtPageNext = window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:";
        if (!isExtPageNext) {
            const genericNextSelectors = [ ".ytp-next-button", '[data-uia="next-episode-seamless-button"]', '[data-uia="control-next"]', ".vjs-next-button", ".jw-icon-next", '.plyr__controls [data-plyr="fast-forward"]', 'button[aria-label*="next" i]', 'button[title*="next" i]', 'a[aria-label*="next" i]', 'a[title*="next" i]', '[data-action="next"]', ".next-video-button", ".btn-next" ];
            for (const sel of genericNextSelectors) {
                const isAttrSel = sel.includes("aria-label*=") || sel.includes("title*=");
                const candidates = isAttrSel ? Array.from(document.querySelectorAll(sel)) : [ document.querySelector(sel) ];
                for (const el of candidates) {
                    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true" || el.offsetParent === null) continue;
                    if (isAttrSel) {
                        const txt = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""}`;
                        if (!/\bnext\b/i.test(txt)) continue;
                    }
                    el.click();
                    showGlobalActionHUD("Next Video", ctrl);
                    return;
                }
            }
        }
        const feedVideos = findAllVideos(document).filter(v => v && v.isConnected && v.offsetWidth > 40 && v.offsetHeight > 40).map(v => {
            const r = v.getBoundingClientRect();
            return {
                v: v,
                cy: r.top + r.height / 2,
                top: r.top,
                bottom: r.bottom
            };
        }).sort((a, b) => a.cy - b.cy);
        const viewH = window.innerHeight;
        const viewMid = viewH / 2;
        let curEntry = currentVideo ? feedVideos.find(e => e.v === currentVideo) : null;
        if (!curEntry || curEntry.bottom < 0 || curEntry.top > viewH) {
            curEntry = feedVideos.reduce((best, item) => !best || Math.abs(item.cy - viewMid) < Math.abs(best.cy - viewMid) ? item : best, null);
        }
        const refY = curEntry ? curEntry.cy : viewMid;
        const nextEntry = feedVideos.find(e => e.v !== (curEntry && curEntry.v) && e.cy > refY + 40);
        if (nextEntry) {
            if (curEntry && curEntry.v) {
                feedNavHistory.push({
                    video: curEntry.v,
                    scrollY: window.scrollY || window.pageYOffset || 0
                });
                if (feedNavHistory.length > 30) feedNavHistory.shift();
                if (!curEntry.v.paused) curEntry.v.pause();
            }
            startFeedVideoScroll({
                direction: "down",
                originVideo: curEntry && curEntry.v || currentVideo || null,
                targetVideo: nextEntry.v,
                ctrl: ctrl
            });
            return;
        }
        const curScrollY = window.scrollY || window.pageYOffset || 0;
        const maxScrollY = Math.max(0, (document.documentElement ? document.documentElement.scrollHeight : 0) - viewH);
        if (maxScrollY - curScrollY > 30) {
            if (curEntry && curEntry.v) {
                feedNavHistory.push({
                    video: curEntry.v,
                    scrollY: curScrollY
                });
                if (feedNavHistory.length > 30) feedNavHistory.shift();
                if (!curEntry.v.paused) curEntry.v.pause();
            }
            startFeedVideoScroll({
                direction: "down",
                originVideo: curEntry && curEntry.v || currentVideo || null,
                targetVideo: null,
                ctrl: ctrl
            });
            return;
        }
        showGlobalActionHUD("No Next Video Detected", ctrl);
    }
    const feedNavHistory = [];
    let activeFeedScroll = null;
    function cancelActiveFeedScroll() {
        if (!activeFeedScroll) return;
        const st = activeFeedScroll;
        activeFeedScroll = null;
        if (st.rafId) cancelAnimationFrame(st.rafId);
        if (st.onCancel) {
            window.removeEventListener("wheel", st.onCancel, true);
            window.removeEventListener("touchstart", st.onCancel, true);
            window.removeEventListener("touchmove", st.onCancel, true);
        }
        if (st.onKeyDown) {
            window.removeEventListener("keydown", st.onKeyDown, true);
        }
    }
    function startFeedVideoScroll({direction: direction, originVideo: originVideo, targetVideo: targetVideo, ctrl: ctrl, fallbackScrollY: fallbackScrollY = null}) {
        cancelActiveFeedScroll();
        const isDown = direction === "down";
        const startTime = performance.now();
        const maxDurationMs = 3600;
        let currentTarget = targetVideo || null;
        let lastScanTime = 0;
        let lastScrollY = window.scrollY || window.pageYOffset || 0;
        const startOriginAbsY = (() => {
            if (originVideo && originVideo.isConnected) {
                const or = originVideo.getBoundingClientRect();
                return lastScrollY + or.top + or.height / 2;
            }
            return lastScrollY + window.innerHeight / 2;
        })();
        let stuckFrames = 0;
        let hudShown = false;
        const showFoundHUD = vid => {
            if (hudShown) return;
            hudShown = true;
            const targetCtrl = vid && activeControllers.get(vid) || ctrl;
            const label = isDown ? "Next Video" : "Previous Video";
            if (targetCtrl) {
                lastHoveredCtrl = targetCtrl;
                if (activeHoveredCtrl) activeHoveredCtrl = targetCtrl;
            }
            showGlobalActionHUD(label, targetCtrl);
        };
        const showNotFoundHUD = () => {
            if (hudShown) return;
            hudShown = true;
            const label = isDown ? "No Next Video Detected" : "No Previous Video Detected";
            showGlobalActionHUD(label, ctrl);
        };
        const landOnVideo = vid => {
            cancelActiveFeedScroll();
            if (vid && vid.isConnected) {
                try {
                    vid.play().catch(() => {});
                } catch (_) {}
                const targetCtrl = activeControllers.get(vid) || ctrl;
                if (targetCtrl) {
                    lastHoveredCtrl = targetCtrl;
                    if (activeHoveredCtrl) activeHoveredCtrl = targetCtrl;
                }
                showFoundHUD(vid);
            }
        };
        if (currentTarget) {
            showFoundHUD(currentTarget);
        }
        const onCancel = () => cancelActiveFeedScroll();
        const onKeyDown = e => {
            if (!e) return;
            const k = e.key;
            if (k === "Escape" || k === "ArrowUp" || k === "ArrowDown" || k === "PageUp" || k === "PageDown" || k === "Home" || k === "End") {
                cancelActiveFeedScroll();
            }
        };
        const state = {
            rafId: 0,
            onCancel: onCancel,
            onKeyDown: onKeyDown
        };
        activeFeedScroll = state;
        window.addEventListener("wheel", onCancel, {
            passive: true,
            capture: true
        });
        window.addEventListener("touchstart", onCancel, {
            passive: true,
            capture: true
        });
        window.addEventListener("touchmove", onCancel, {
            passive: true,
            capture: true
        });
        window.addEventListener("keydown", onKeyDown, {
            passive: true,
            capture: true
        });
        const scanForBetterVideo = now => {
            if (now - lastScanTime < 90) return;
            lastScanTime = now;
            const viewH = window.innerHeight;
            const viewMid = viewH / 2;
            const curScrollTop = window.scrollY || window.pageYOffset || 0;
            const vids = findAllVideos(document).filter(v => v && v.isConnected && v !== originVideo && v.offsetWidth > 40 && v.offsetHeight > 40).map(v => {
                const r = v.getBoundingClientRect();
                const cy = r.top + r.height / 2;
                return {
                    v: v,
                    cy: cy,
                    absY: curScrollTop + cy
                };
            }).filter(e => isDown ? e.absY > startOriginAbsY + 40 : e.absY < startOriginAbsY - 40).sort((a, b) => a.cy - b.cy);
            if (!vids.length) return;
            if (currentTarget && currentTarget.isConnected) {
                const tr = currentTarget.getBoundingClientRect();
                const targetCy = tr.top + tr.height / 2;
                if (isDown) {
                    const closer = vids.find(e => e.v !== currentTarget && e.cy > viewMid + 10 && e.cy < targetCy - 40);
                    if (closer) currentTarget = closer.v;
                } else {
                    const closerCandidates = vids.filter(e => e.v !== currentTarget && e.cy < viewMid - 10 && e.cy > targetCy + 40);
                    if (closerCandidates.length > 0) currentTarget = closerCandidates[closerCandidates.length - 1].v;
                }
            } else {
                if (isDown) {
                    const found = vids.find(e => e.cy > viewMid - 10);
                    if (found) {
                        currentTarget = found.v;
                        showFoundHUD(currentTarget);
                    }
                } else {
                    const foundCandidates = vids.filter(e => e.cy < viewMid + 10);
                    if (foundCandidates.length > 0) {
                        currentTarget = foundCandidates[foundCandidates.length - 1].v;
                        showFoundHUD(currentTarget);
                    }
                }
            }
        };
        const step = now => {
            if (activeFeedScroll !== state) return;
            if (now - startTime > maxDurationMs) {
                if (currentTarget && currentTarget.isConnected) {
                    landOnVideo(currentTarget);
                } else {
                    cancelActiveFeedScroll();
                    if (fallbackScrollY === null) showNotFoundHUD();
                }
                return;
            }
            scanForBetterVideo(now);
            const curY = window.scrollY || window.pageYOffset || 0;
            const viewH = window.innerHeight;
            const viewMid = viewH / 2;
            if (currentTarget && currentTarget.isConnected) {
                const r = currentTarget.getBoundingClientRect();
                const delta = r.top + r.height / 2 - viewMid;
                if (Math.abs(delta) <= 5) {
                    landOnVideo(currentTarget);
                    return;
                }
                const move = Math.sign(delta) * Math.max(8, Math.min(85, Math.abs(delta) * .22));
                window.scrollBy(0, move);
            } else if (fallbackScrollY !== null) {
                const delta = fallbackScrollY - curY;
                if (Math.abs(delta) <= 5) {
                    cancelActiveFeedScroll();
                    return;
                }
                const move = Math.sign(delta) * Math.max(8, Math.min(85, Math.abs(delta) * .22));
                window.scrollBy(0, move);
            } else {
                const glideStep = Math.max(18, Math.min(34, Math.round(viewH * .032)));
                window.scrollBy(0, isDown ? glideStep : -glideStep);
            }
            const afterY = window.scrollY || window.pageYOffset || 0;
            if (Math.abs(afterY - lastScrollY) < 1) {
                stuckFrames++;
                const maxStuck = currentTarget ? 4 : 22;
                if (stuckFrames >= maxStuck) {
                    if (currentTarget && currentTarget.isConnected) {
                        landOnVideo(currentTarget);
                    } else {
                        cancelActiveFeedScroll();
                        if (fallbackScrollY === null) showNotFoundHUD();
                    }
                    return;
                }
            } else {
                stuckFrames = 0;
                lastScrollY = afterY;
            }
            state.rafId = requestAnimationFrame(step);
        };
        state.rafId = requestAnimationFrame(step);
    }
    function triggerUniversalPrevVideo(currentVideo, ctrl) {
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const isYouTube = host.includes("youtube.com");
        if (isShortFormPlatform(currentVideo) || isAutoScrollShortsActiveForCurrentPage(ctrl)) {
            triggerUniversalShortFormNav("up", currentVideo, ctrl);
            return;
        }
        if (isYouTube) {
            const ytPrevBtn = document.querySelector(".ytp-prev-button") || document.querySelector("a.ytp-prev-button");
            if (ytPrevBtn && ytPrevBtn.getAttribute("aria-disabled") !== "true") {
                ytPrevBtn.click();
                showGlobalActionHUD("Previous Video", ctrl);
                return;
            }
            const ytPlayer = document.querySelector("#movie_player") || currentVideo;
            if (ytPlayer) {
                ytPlayer.dispatchEvent(new KeyboardEvent("keydown", {
                    key: "P",
                    code: "KeyP",
                    keyCode: 80,
                    which: 80,
                    shiftKey: true,
                    bubbles: true
                }));
            }
        }
        const isExtPagePrev = window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:";
        if (!isExtPagePrev) {
            const genericPrevSelectors = [ ".ytp-prev-button", '[data-uia="control-prev"]', ".vjs-prev-button", ".jw-icon-prev", '.plyr__controls [data-plyr="rewind"]', 'button[aria-label*="previous" i]', 'button[aria-label*="prev" i]', 'button[title*="previous" i]', 'button[title*="prev" i]', 'a[aria-label*="previous" i]', 'a[aria-label*="prev" i]', 'a[title*="previous" i]', 'a[title*="prev" i]', '[data-action="prev"]', ".prev-video-button", ".btn-prev" ];
            for (const sel of genericPrevSelectors) {
                const isAttrSel = sel.includes("aria-label*=") || sel.includes("title*=");
                const candidates = isAttrSel ? Array.from(document.querySelectorAll(sel)) : [ document.querySelector(sel) ];
                for (const el of candidates) {
                    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true" || el.offsetParent === null) continue;
                    if (isAttrSel) {
                        const txt = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""}`;
                        if (!/\b(prev|previous)\b/i.test(txt)) continue;
                    }
                    el.click();
                    showGlobalActionHUD("Previous Video", ctrl);
                    return;
                }
            }
        }
        const feedVideos = findAllVideos(document).filter(v => v && v.isConnected && v.offsetWidth > 40 && v.offsetHeight > 40).map(v => {
            const r = v.getBoundingClientRect();
            return {
                v: v,
                cy: r.top + r.height / 2,
                top: r.top,
                bottom: r.bottom
            };
        }).sort((a, b) => a.cy - b.cy);
        const viewH = window.innerHeight;
        const viewMid = viewH / 2;
        let curEntry = currentVideo ? feedVideos.find(e => e.v === currentVideo) : null;
        if (!curEntry || curEntry.bottom < 0 || curEntry.top > viewH) {
            curEntry = feedVideos.reduce((best, item) => !best || Math.abs(item.cy - viewMid) < Math.abs(best.cy - viewMid) ? item : best, null);
        }
        const refY = curEntry ? curEntry.cy : viewMid;
        const prevCandidates = feedVideos.filter(e => e.v !== (curEntry && curEntry.v) && e.cy < refY - 40);
        const prevEntry = prevCandidates.length > 0 ? prevCandidates[prevCandidates.length - 1] : null;
        if (prevEntry) {
            if (feedNavHistory.length > 0 && feedNavHistory[feedNavHistory.length - 1].video === prevEntry.v) {
                feedNavHistory.pop();
            }
            if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
            startFeedVideoScroll({
                direction: "up",
                originVideo: curEntry && curEntry.v || currentVideo || null,
                targetVideo: prevEntry.v,
                ctrl: ctrl
            });
            return;
        }
        const curScrollY = window.scrollY || window.pageYOffset || 0;
        while (feedNavHistory.length > 0) {
            const prevHist = feedNavHistory.pop();
            const hasMountedHist = !!(prevHist.video && prevHist.video.isConnected && prevHist.video.offsetHeight > 40);
            if (hasMountedHist) {
                const hr = prevHist.video.getBoundingClientRect();
                const hCy = hr.top + hr.height / 2;
                if (hCy >= refY - 40) continue;
            } else if (prevHist.scrollY >= curScrollY - 40) {
                continue;
            }
            if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
            if (!hasMountedHist) {
                showGlobalActionHUD("Previous Video", ctrl);
            }
            startFeedVideoScroll({
                direction: "up",
                originVideo: curEntry && curEntry.v || currentVideo || null,
                targetVideo: hasMountedHist ? prevHist.video : null,
                ctrl: ctrl,
                fallbackScrollY: hasMountedHist ? null : Math.max(0, prevHist.scrollY)
            });
            return;
        }
        if (curScrollY > 30) {
            if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
            startFeedVideoScroll({
                direction: "up",
                originVideo: curEntry && curEntry.v || currentVideo || null,
                targetVideo: null,
                ctrl: ctrl
            });
            return;
        }
        showGlobalActionHUD("No Previous Video Detected", ctrl);
    }
    function isSpaceKey(code, e) {
        if (code === "Space" || code === "Spacebar") return true;
        if (e && (e.key === " " || e.key === "Spacebar" || e.keyCode === 32 || e.which === 32)) return true;
        return false;
    }
    function isAnyFullscreenActive() {
        if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) return true;
        if (document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active")) return true;
        if (document.body && document.body.classList.contains("gvc-page-fullscreen-active")) return true;
        if (typeof activeControllers !== "undefined" && activeControllers) {
            for (const ctrl of activeControllers.values()) {
                if (ctrl && (ctrl._isPageFullscreen || ctrl.video && ctrl.video.classList && ctrl.video.classList.contains("gvc-page-fullscreen-video"))) {
                    return true;
                }
            }
        }
        return false;
    }
    function matchKeyToAction(actionVal, code, e, isPlayCheck, isFsCheck) {
        if (actionVal === undefined || actionVal === null) return false;
        let list;
        if (Array.isArray(actionVal)) {
            list = actionVal;
        } else if (typeof actionVal === "string" && actionVal.length > 0) {
            list = [ actionVal ];
        } else {
            return false;
        }
        for (let i = 0; i < list.length; i++) {
            const k = list[i];
            if (!k) continue;
            const isShiftCombo = k.startsWith("Shift+");
            const baseKey = isShiftCombo ? k.slice(6) : k;
            if (e && e.type !== "keyup") {
                if (isShiftCombo && !e.shiftKey) continue;
                if (!isShiftCombo && e.shiftKey) continue;
            }
            if (code && code === baseKey) return true;
            if (isPlayCheck && (baseKey === "Space" || baseKey === "Spacebar") && isSpaceKey(code, e)) return true;
            if (isFsCheck && baseKey === "KeyF" && (code === "KeyF" || e && (e.key === "f" || e.key === "F"))) return true;
        }
        return false;
    }
    function getMatchingHotkeyAction(code, shortcuts, e) {
        if (!code && !e) return null;
        const sc = shortcuts || currentConfig.keyboardShortcuts || {};
        const playPauseKey = sc.togglePlay !== undefined ? sc.togglePlay : "Space";
        if (matchKeyToAction(playPauseKey, code, e, true, false)) return "togglePlay";
        const deactivateKey = sc.toggleDeactivate !== undefined ? sc.toggleDeactivate : "KeyT";
        if (matchKeyToAction(deactivateKey, code, e, false, false)) return "toggleDeactivate";
        if (matchKeyToAction(sc.speedUp, code, e, false, false)) return "speedUp";
        if (matchKeyToAction(sc.speedDown, code, e, false, false)) return "speedDown";
        if (matchKeyToAction(sc.resetSpeed, code, e, false, false)) return "resetSpeed";
        if (matchKeyToAction(sc.volumeUp, code, e, false, false)) return "volumeUp";
        if (matchKeyToAction(sc.volumeDown, code, e, false, false)) return "volumeDown";
        if (matchKeyToAction(sc.toggleMute, code, e, false, false)) return "toggleMute";
        if (matchKeyToAction(sc.toggleFavoriteSpeed, code, e, false, false)) return "toggleFavoriteSpeed";
        if (matchKeyToAction(sc.toggleSuperSpeed, code, e, false, false)) return "toggleSuperSpeed";
        if (matchKeyToAction(sc.toggleRepeat, code, e, false, false)) return "toggleRepeat";
        if (matchKeyToAction(sc.shortSkipForward, code, e, false, false)) return "shortSkipForward";
        if (matchKeyToAction(sc.shortSkipBackward, code, e, false, false)) return "shortSkipBackward";
        if (matchKeyToAction(sc.longSkipForward, code, e, false, false)) return "longSkipForward";
        if (matchKeyToAction(sc.longSkipBackward, code, e, false, false)) return "longSkipBackward";
        if (matchKeyToAction(sc.nextVideo, code, e, false, false)) return "nextVideo";
        if (matchKeyToAction(sc.prevVideo, code, e, false, false)) return "prevVideo";
        if (matchKeyToAction(sc.frameForward, code, e, false, false)) return "frameForward";
        if (matchKeyToAction(sc.frameBackward, code, e, false, false)) return "frameBackward";
        if (matchKeyToAction(sc.popoutVideo, code, e, false, false)) return "popoutVideo";
        const fsKey = sc.forceFullscreen !== undefined ? sc.forceFullscreen : "KeyF";
        if (matchKeyToAction(fsKey, code, e, false, true)) return "forceFullscreen";
        if (matchKeyToAction(sc.toggleVisibility, code, e, false, false)) return "toggleVisibility";
        if (matchKeyToAction(sc.toggleVideoControls, code, e, false, false)) return "toggleVideoControls";
        const cleanKey = sc.toggleCleanView !== undefined ? sc.toggleCleanView : currentConfig.keyboardLayout === "qwertz" ? "KeyZ" : "KeyY";
        if (matchKeyToAction(cleanKey, code, e, false, false)) return "toggleCleanView";
        const mirrorKey = sc.toggleMirror !== undefined ? sc.toggleMirror : "KeyU";
        if (matchKeyToAction(mirrorKey, code, e, false, false)) return "toggleMirror";
        const fillKey = sc.toggleFill !== undefined ? sc.toggleFill : "KeyI";
        if (matchKeyToAction(fillKey, code, e, false, false)) return "toggleFill";
        const pauseAllKey = sc.pauseAllVideos !== undefined ? sc.pauseAllVideos : [ "KeyG", "Shift+Space", "Shift+NumpadEnter" ];
        if (matchKeyToAction(pauseAllKey, code, e, true, false)) return "pauseAllVideos";
        const muteAllKey = sc.muteAllVideos !== undefined ? sc.muteAllVideos : currentConfig.keyboardLayout === "azerty" ? "Shift+Semicolon" : "Shift+KeyM";
        if (matchKeyToAction(muteAllKey, code, e, false, false)) return "muteAllVideos";
        return null;
    }
    function isSettingsRecordingModalActive() {
        if (!isExtensionOwnedPage()) return false;
        return !!(document.querySelector("#recordingModal.active") || document.querySelector(".recording-modal.active") || document.querySelector("#uvc-recording-modal.active") || document.querySelector(".uvc-recording-modal.active"));
    }
    function handleKeyboardShortcut(e) {
        if (cleanupIfInvalidated()) return;
        if (!e.isTrusted) return;
        lastUserInteractionTime = Date.now();
        if (e.key === "Escape" || e.code === "Escape") {
            let didExit = false;
            for (const ctrl of activeControllers.values()) {
                if (ctrl) {
                    ctrl._stopCorruptionWatchdog();
                    if (ctrl._isPageFullscreen) {
                        ctrl.exitForcedFullscreen();
                        didExit = true;
                    }
                }
            }
            if (document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active")) {
                document.documentElement.classList.remove("gvc-page-fullscreen-active");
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
                    el.style.removeProperty("display");
                });
                document.querySelectorAll(".gvc-page-fullscreen-ancestor").forEach(el => {
                    el.classList.remove("gvc-page-fullscreen-ancestor");
                });
                if (document.fullscreenElement) {
                    try {
                        document.exitFullscreen();
                    } catch (e) {}
                }
                didExit = true;
            }
            if (didExit && !document.fullscreenElement) {
                stopShortcutEvent(e);
                return;
            }
        }
        if (isSettingsRecordingModalActive()) return;
        if (!isAnyFullscreenForCursor() || !isCursorCurrentlyHidden) {
            if (typeof unhideCursor === "function") unhideCursor();
            if (typeof scheduleCursorInactivityTimer === "function" && (activeHoveredCtrl || isAnyFullscreenForCursor())) {
                scheduleCursorInactivityTimer();
            }
        }
        if (isInteractiveInputElement(e)) {
            return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) {
            return;
        }
        let detectedDynamicLayout = null;
        if (e.code === "KeyQ" && e.key && e.key.toLowerCase() === "a") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "KeyW" && e.key && e.key.toLowerCase() === "z") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "KeyA" && e.key && e.key.toLowerCase() === "q") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "KeyZ" && e.key && e.key.toLowerCase() === "w") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "Semicolon" && e.key && e.key.toLowerCase() === "m") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "KeyM" && e.key === ",") {
            detectedDynamicLayout = "azerty";
        } else if (e.code === "KeyY" && e.key && e.key.toLowerCase() === "z") {
            detectedDynamicLayout = "qwertz";
        } else if (e.code === "KeyZ" && e.key && e.key.toLowerCase() === "y") {
            detectedDynamicLayout = "qwertz";
        } else if (e.key && /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(e.key)) {
            detectedDynamicLayout = "arabic";
        } else if (e.key && /[\u0400-\u04FF]/.test(e.key)) {
            detectedDynamicLayout = "cyrillic";
        }
        if (detectedDynamicLayout) {
            physicalLayoutDetected = detectedDynamicLayout;
            if (currentConfig.keyboardLayout !== "custom") {
                currentConfig.keyboardLayout = detectedDynamicLayout;
            }
        }
        const shortcuts = currentConfig.keyboardShortcuts || {};
        const code = e.code || (isSpaceKey(null, e) ? "Space" : "");
        let action = getMatchingHotkeyAction(code, shortcuts, e);
        if (!action && !e.shiftKey && (code === "KeyF" || e && (e.key === "f" || e.key === "F")) && isAnyFullscreenActive()) {
            action = "forceFullscreen";
        }
        let digitMatch = null;
        if (code.startsWith("Digit")) {
            const d = parseInt(code.slice(5), 10);
            if (d >= 0 && d <= 9) digitMatch = d;
        } else if (code.startsWith("Numpad")) {
            const d = parseInt(code.slice(6), 10);
            if (d >= 0 && d <= 9) digitMatch = d;
        } else if (e.key && e.key.length === 1 && e.key >= "0" && e.key <= "9") {
            digitMatch = parseInt(e.key, 10);
        }
        if (digitMatch !== null && e.shiftKey && e.key !== String(digitMatch)) {
            digitMatch = null;
        }
        const isSegmentForced = currentConfig.segmentControl1To9 === "force";
        const isSegmentHandled = !action && digitMatch !== null && isSegmentForced;
        if (!action && !isSegmentHandled) {
            if (code === "ArrowDown" || code === "ArrowUp" || code === "PageDown" || code === "PageUp" || code === "KeyJ" || code === "KeyK") {
                scheduleHoverCheckAfterNavigation();
            }
            return;
        }
        if (action === "toggleDeactivate") {
            const _proto = getEffectivePageLocation().protocol;
            if (_proto === "chrome-extension:" || _proto === "moz-extension:") {
                stopShortcutEvent(e);
                activeInterceptedKeys.add(code);
                if (!e.repeat) {
                    showGlobalActionHUD("Can't deactivate on Settings page", getActiveTargetController());
                }
                return;
            }
            const isCurrentlyDeactivated = isGloballyPaused || isDomainExcluded();
            const delay = parseFloat(currentConfig.autoReactivateDelay) || 0;
            const holdToReactivate = parseFloat(currentConfig.holdToReactivateDelay) || 0;
            if (autoReactivateTimer !== null) {
                return;
            }
            if (isCurrentlyDeactivated && currentConfig.deactivateHotkeyMode !== "deactivateOnly" && holdToReactivate > 0) {
                if (e.repeat) {
                    if (reactivateKeyHoldState && reactivateKeyHoldState.hudShown) {
                        stopShortcutEvent(e);
                    }
                    return;
                }
                if (reactivateKeyHoldState) {
                    if (reactivateKeyHoldState.timer) clearTimeout(reactivateKeyHoldState.timer);
                    if (reactivateKeyHoldState.hudTimer) clearTimeout(reactivateKeyHoldState.hudTimer);
                }
                const targetController = getActiveTargetController();
                const hudTimer = setTimeout(() => {
                    if (reactivateKeyHoldState && !reactivateKeyHoldState.triggered) {
                        reactivateKeyHoldState.hudShown = true;
                        showGlobalActionHUD(`Hold to Reactivate (${holdToReactivate}s)...`, targetController);
                    }
                }, 200);
                const timer = setTimeout(() => {
                    if (reactivateKeyHoldState) {
                        reactivateKeyHoldState.triggered = true;
                        if (isDomainExcluded()) return;
                        applyTabPauseState(false);
                        syncTabPauseState(false);
                        showGlobalActionHUD("Extension Reactivated", targetController);
                    }
                }, holdToReactivate * 1e3);
                reactivateKeyHoldState = {
                    code: code,
                    startTime: Date.now(),
                    timer: timer,
                    hudTimer: hudTimer,
                    hudShown: false,
                    triggered: false
                };
                return;
            }
            if (currentConfig.deactivateHotkeyMode === "deactivateOnly" && isCurrentlyDeactivated) {
                return;
            }
            const targetController = getActiveTargetController();
            if (!isCurrentlyDeactivated && currentConfig.deactivateHotkeyMode === "toggle" && delay > 0) {
                stopShortcutEvent(e);
                activeInterceptedKeys.add(code);
                if (e.repeat) return;
                applyTabPauseState(true);
                syncTabPauseState(true);
                showGlobalActionHUD(`Extension Deactivated (${delay}s)`, targetController);
                autoReactivateEndTime = Date.now() + delay * 1e3;
                autoReactivateTimer = setTimeout(() => {
                    autoReactivateTimer = null;
                    autoReactivateEndTime = 0;
                    applyTabPauseState(false);
                    syncTabPauseState(false);
                    showGlobalActionHUD("Extension Reactivated");
                }, delay * 1e3);
                return;
            }
            stopShortcutEvent(e);
            activeInterceptedKeys.add(code);
            if (e.repeat) return;
            toggleSiteDeactivation(targetController);
            return;
        }
        if (isGloballyPaused || isDomainExcluded()) {
            return;
        }
        if (action === "pauseAllVideos" || action === "muteAllVideos") {
            stopShortcutEvent(e);
            activeInterceptedKeys.add(code);
            if (e.repeat) return;
            const isMuteAll = action === "muteAllVideos";
            try {
                if (isExtensionValid() && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        type: isMuteAll ? "muteAllTabsVideos" : "pauseAllTabsVideos"
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                }
            } catch (err) {}
            showGlobalActionHUD(isMuteAll ? "Muted All Videos" : currentConfig.pauseAllIncludeAudio === true ? "Paused All Media" : "Paused All Videos");
            return;
        }
        if (e.repeat) {
            isGlobalKeyDown = true;
            if (action === "speedDown" || action === "volumeDown" || action === "shortSkipBackward" || action === "longSkipBackward" || action === "frameBackward") {
                isGlobalKeyReverse = true;
            } else if (action === "speedUp" || action === "volumeUp" || action === "shortSkipForward" || action === "longSkipForward" || action === "frameForward" || action === "togglePlay" || action === "toggleSuperSpeed" || action === "toggleFavoriteSpeed" || action === "toggleMute") {
                isGlobalKeyReverse = false;
            }
            if (typeof activeControllers !== "undefined" && activeControllers) {
                for (const ctrl of activeControllers.values()) {
                    if (ctrl.hud && ctrl.hud.classList.contains("active") && !ctrl.hud.classList.contains("is-paused")) {
                        if (ctrl._isHUDAtLimit) {
                            continue;
                        }
                        const svg = ctrl.hud.querySelector(".hud-icon-omni svg");
                        if (svg) {
                            svg.classList.remove("is-landing");
                            svg.classList.add("is-spinning");
                            if (isGlobalKeyReverse) {
                                svg.classList.add("reverse");
                                ctrl._lastHUDWasReverse = true;
                            } else {
                                svg.classList.remove("reverse");
                                ctrl._lastHUDWasReverse = false;
                            }
                        }
                    }
                }
            }
        }
        if (isSegmentHandled) {
            let targetController = getActiveTargetController();
            if (!targetController || !targetController.video || !targetController.video.isConnected) {
                scanVideos();
                targetController = getActiveTargetController();
            }
            if (!targetController || !targetController.video) {
                return;
            }
            stopShortcutEvent(e);
            activeInterceptedKeys.add(code);
            if (e.repeat) return;
            targetController.seekToSegment(digitMatch);
            return;
        }
        let targetController = getActiveTargetController();
        if (!targetController || !targetController.video || !targetController.video.isConnected) {
            scanVideos();
            targetController = getActiveTargetController();
        }
        if (!targetController || !targetController.video) {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fsEl && fsEl !== document.documentElement && fsEl !== document.body) {
                const anyVid = fsEl.tagName === "VIDEO" ? fsEl : fsEl.querySelector ? fsEl.querySelector("video") : null;
                if (anyVid) {
                    scanVideos();
                    targetController = activeControllers.get(anyVid) || getActiveTargetController();
                }
            }
        }
        if (!targetController || !targetController.video) {
            if (action === "nextVideo" && (isShortFormPlatform(null) || isAutoScrollShortsActiveForCurrentPage(null))) {
                stopShortcutEvent(e);
                activeInterceptedKeys.add(code);
                if (e.repeat) return;
                triggerUniversalNextVideo(null, null);
                return;
            }
            if (action === "prevVideo" && (isShortFormPlatform(null) || isAutoScrollShortsActiveForCurrentPage(null))) {
                stopShortcutEvent(e);
                activeInterceptedKeys.add(code);
                if (e.repeat) return;
                triggerUniversalPrevVideo(null, null);
                return;
            }
            if (action === "forceFullscreen") {
                if (isAnyFullscreenActive()) {
                    stopShortcutEvent(e);
                    activeInterceptedKeys.add(code);
                    const activeFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                    if (activeFs) {
                        try {
                            if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
                        } catch (err) {}
                    }
                    for (const c of activeControllers.values()) {
                        if (c && c._isPageFullscreen) {
                            try {
                                c.exitForcedFullscreen();
                            } catch (err) {}
                        }
                    }
                    if (document.documentElement) document.documentElement.classList.remove("gvc-page-fullscreen-active");
                    if (document.body) document.body.classList.remove("gvc-page-fullscreen-active");
                    document.querySelectorAll("#gvc-fullscreen-backdrop").forEach(b => {
                        try {
                            b.remove();
                        } catch (e) {}
                    });
                    return;
                } else {
                    const targetIframe = findTargetVideoIframe();
                    if (targetIframe) {
                        stopShortcutEvent(e);
                        activeInterceptedKeys.add(code);
                        const req = targetIframe.requestFullscreen || targetIframe.webkitRequestFullscreen || targetIframe.mozRequestFullScreen || targetIframe.msRequestFullscreen;
                        if (req) {
                            try {
                                const p = req.call(targetIframe);
                                if (p && typeof p.catch === "function") p.catch(() => {});
                            } catch (_) {}
                        }
                        return;
                    }
                }
                return;
            }
            if (action === "toggleVideoControls") {
                stopShortcutEvent(e);
                activeInterceptedKeys.add(code);
                if (e.repeat) return;
                toggleGlobalControlsBar();
                return;
            }
            if (action && !isInteractiveInputElement(e)) {
                const targetIframe = findTargetVideoIframe();
                if (targetIframe && targetIframe.contentWindow) {
                    stopShortcutEvent(e);
                    activeInterceptedKeys.add(code);
                    const token = iframeTokens.get(targetIframe) || "";
                    const targetOrigin = getIframeTargetOrigin(targetIframe);
                    try {
                        if (tabSecretsLoaded && tabP2CSecret) {
                            targetIframe.contentWindow.postMessage({
                                type: "gvc_forward_shortcut",
                                action: action,
                                code: code,
                                p2c: tabP2CSecret,
                                token: token,
                                repeat: !!e.repeat
                            }, targetOrigin);
                        }
                    } catch (err) {}
                    return;
                }
            }
            return;
        }
        if (!action) {
            return;
        }
        stopShortcutEvent(e);
        activeInterceptedKeys.add(code);
        executeShortcutAction(action, targetController, e, code);
    }
    function executeShortcutAction(action, targetController, e, code) {
        if (!targetController || !targetController.video) return;
        switch (action) {
          case "togglePlay":
            if (!currentConfig.holdSpaceSpeedEnabled) {
                if (!e.repeat) {
                    handlePlayPauseTap(targetController);
                }
                break;
            }
            const targetHoldSpeed = currentConfig.holdSpaceSpeed !== undefined ? Number(currentConfig.holdSpaceSpeed) || 2 : 2;
            if (!e.repeat) {
                if (spaceHoldState && spaceHoldState.timer) {
                    clearTimeout(spaceHoldState.timer);
                }
                const currentRate = targetController.video.playbackRate || 1;
                const wasPaused = targetController.video.paused;
                const timer = setTimeout(() => {
                    if (spaceHoldState && !spaceHoldState.isHolding2x) {
                        spaceHoldState.isHolding2x = true;
                        const ctrl = spaceHoldState.controller || targetController;
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if (ctrl.video.paused) {
                                ctrl.video.play().catch(() => {});
                            }
                            ctrl.setSpeed(targetHoldSpeed, false, false, false);
                            ctrl.showActualSpeedHUD("Speed Boost", targetHoldSpeed);
                        }
                    }
                }, HOLD_BOOST_THRESHOLD_MS);
                spaceHoldState = {
                    code: code,
                    startTime: Date.now(),
                    previousSpeed: currentRate,
                    wasPaused: wasPaused,
                    controller: targetController,
                    timer: timer,
                    isHolding2x: false
                };
            } else if (spaceHoldState) {
                if (!spaceHoldState.isHolding2x && Date.now() - spaceHoldState.startTime >= HOLD_BOOST_THRESHOLD_MS) {
                    if (spaceHoldState.timer) {
                        clearTimeout(spaceHoldState.timer);
                        spaceHoldState.timer = null;
                    }
                    spaceHoldState.isHolding2x = true;
                    const ctrl = spaceHoldState.controller || targetController;
                    if (ctrl && ctrl.video && ctrl.video.isConnected) {
                        if (ctrl.video.paused) {
                            ctrl.video.play().catch(() => {});
                        }
                        ctrl.setSpeed(targetHoldSpeed, false, false, false);
                        ctrl.showActualSpeedHUD("Speed Boost", targetHoldSpeed);
                    }
                }
            }
            break;

          case "speedUp":
            isGlobalKeyReverse = false;
            targetController.adjustSpeed(currentConfig.speedJump || .25);
            break;

          case "speedDown":
            isGlobalKeyReverse = true;
            targetController.adjustSpeed(-(currentConfig.speedJump || .25));
            break;

          case "resetSpeed":
            isGlobalKeyReverse = false;
            targetController.setSpeed(1);
            break;

          case "volumeUp":
            isGlobalKeyReverse = false;
            targetController.adjustVolume(currentConfig.volumeJump || .1);
            break;

          case "volumeDown":
            isGlobalKeyReverse = true;
            targetController.adjustVolume(-(currentConfig.volumeJump || .1));
            break;

          case "toggleMute":
            if (!e.repeat) {
                if (muteHoldState && muteHoldState.timer) {
                    clearTimeout(muteHoldState.timer);
                }
                const expectedHoldMuted = !(targetController.video && (targetController.video.muted || targetController.video.volume === 0));
                targetController.toggleMute();
                const pinMuteHoldHud = (ctrl, expectedMuted) => {
                    if (currentConfig.persistentSpeedBoostHUD !== false && ctrl && ctrl.video && ctrl.video.isConnected) {
                        const actualMuted = !!(ctrl.video.muted || ctrl.video.volume === 0);
                        const muteBlocked = actualMuted !== expectedMuted;
                        ctrl.showHUD(actualMuted ? "Muted" : "Unmuted", !actualMuted, muteBlocked);
                    }
                };
                const timer = setTimeout(() => {
                    if (muteHoldState && !muteHoldState.isHolding) {
                        muteHoldState.isHolding = true;
                        pinMuteHoldHud(muteHoldState.controller || targetController, muteHoldState.expectedMuted);
                    }
                }, HOLD_BOOST_THRESHOLD_MS);
                muteHoldState = {
                    code: code,
                    startTime: Date.now(),
                    controller: targetController,
                    expectedMuted: expectedHoldMuted,
                    timer: timer,
                    isHolding: false
                };
            } else if (muteHoldState && !muteHoldState.isHolding && Date.now() - muteHoldState.startTime >= HOLD_BOOST_THRESHOLD_MS) {
                if (muteHoldState.timer) {
                    clearTimeout(muteHoldState.timer);
                    muteHoldState.timer = null;
                }
                muteHoldState.isHolding = true;
                const ctrl = muteHoldState.controller || targetController;
                if (currentConfig.persistentSpeedBoostHUD !== false && ctrl && ctrl.video && ctrl.video.isConnected) {
                    const actualMuted = !!(ctrl.video.muted || ctrl.video.volume === 0);
                    const muteBlocked = actualMuted !== muteHoldState.expectedMuted;
                    ctrl.showHUD(actualMuted ? "Muted" : "Unmuted", !actualMuted, muteBlocked);
                }
            } else if (muteHoldState && muteHoldState.isHolding) {
                const ctrl = muteHoldState.controller || targetController;
                if (ctrl && ctrl.video && ctrl.video.isConnected) {
                    const actualMuted = !!(ctrl.video.muted || ctrl.video.volume === 0);
                    if (actualMuted !== muteHoldState.expectedMuted && !ctrl._isHUDAtLimit) {
                        ctrl.showHUD(actualMuted ? "Muted" : "Unmuted", false, true);
                    }
                }
            }
            break;

          case "toggleFavoriteSpeed":
            {
                const targetFav = currentConfig.favoriteSpeed !== undefined && !isNaN(Number(currentConfig.favoriteSpeed)) && Number(currentConfig.favoriteSpeed) > 0 ? Number(currentConfig.favoriteSpeed) : 1.5;
                if (!e.repeat) {
                    if (favoriteSpeedHoldState && favoriteSpeedHoldState.timer) {
                        clearTimeout(favoriteSpeedHoldState.timer);
                    }
                    const currentRate = targetController.video.playbackRate || 1;
                    const wasPaused = targetController.video.paused;
                    const timer = setTimeout(() => {
                        if (favoriteSpeedHoldState && !favoriteSpeedHoldState.isHolding) {
                            favoriteSpeedHoldState.isHolding = true;
                            const ctrl = favoriteSpeedHoldState.controller || targetController;
                            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                                if (ctrl.video.paused) {
                                    ctrl.video.play().catch(() => {});
                                }
                                ctrl.setSpeed(targetFav, false, false, false);
                                ctrl.showActualSpeedHUD("Favorite Speed", targetFav);
                            }
                        }
                    }, HOLD_BOOST_THRESHOLD_MS);
                    favoriteSpeedHoldState = {
                        code: code,
                        startTime: Date.now(),
                        previousSpeed: currentRate,
                        wasPaused: wasPaused,
                        controller: targetController,
                        timer: timer,
                        isHolding: false,
                        repeated: false
                    };
                } else if (favoriteSpeedHoldState) {
                    favoriteSpeedHoldState.repeated = true;
                    if (!favoriteSpeedHoldState.isHolding && Date.now() - favoriteSpeedHoldState.startTime >= HOLD_BOOST_THRESHOLD_MS) {
                        if (favoriteSpeedHoldState.timer) {
                            clearTimeout(favoriteSpeedHoldState.timer);
                            favoriteSpeedHoldState.timer = null;
                        }
                        favoriteSpeedHoldState.isHolding = true;
                        const ctrl = favoriteSpeedHoldState.controller || targetController;
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if (ctrl.video.paused) {
                                ctrl.video.play().catch(() => {});
                            }
                            ctrl.setSpeed(targetFav, false, false, false);
                            ctrl.showActualSpeedHUD("Favorite Speed", targetFav);
                        }
                    }
                }
                break;
            }

          case "toggleSuperSpeed":
            {
                const targetSuper = currentConfig.superSpeed !== undefined && !isNaN(Number(currentConfig.superSpeed)) && Number(currentConfig.superSpeed) > 0 ? Number(currentConfig.superSpeed) : 2.5;
                if (!e.repeat) {
                    if (superSpeedHoldState && superSpeedHoldState.timer) {
                        clearTimeout(superSpeedHoldState.timer);
                    }
                    const currentRate = targetController.video.playbackRate || 1;
                    const wasPaused = targetController.video.paused;
                    const timer = setTimeout(() => {
                        if (superSpeedHoldState && !superSpeedHoldState.isHolding) {
                            superSpeedHoldState.isHolding = true;
                            const ctrl = superSpeedHoldState.controller || targetController;
                            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                                if (ctrl.video.paused) {
                                    ctrl.video.play().catch(() => {});
                                }
                                ctrl.setSpeed(targetSuper, false, false, false);
                                ctrl.showActualSpeedHUD("Super Speed", targetSuper);
                            }
                        }
                    }, HOLD_BOOST_THRESHOLD_MS);
                    superSpeedHoldState = {
                        code: code,
                        startTime: Date.now(),
                        previousSpeed: currentRate,
                        wasPaused: wasPaused,
                        controller: targetController,
                        timer: timer,
                        isHolding: false,
                        repeated: false
                    };
                } else if (superSpeedHoldState) {
                    superSpeedHoldState.repeated = true;
                    if (!superSpeedHoldState.isHolding && Date.now() - superSpeedHoldState.startTime >= HOLD_BOOST_THRESHOLD_MS) {
                        if (superSpeedHoldState.timer) {
                            clearTimeout(superSpeedHoldState.timer);
                            superSpeedHoldState.timer = null;
                        }
                        superSpeedHoldState.isHolding = true;
                        const ctrl = superSpeedHoldState.controller || targetController;
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if (ctrl.video.paused) {
                                ctrl.video.play().catch(() => {});
                            }
                            ctrl.setSpeed(targetSuper, false, false, false);
                            ctrl.showActualSpeedHUD("Super Speed", targetSuper);
                        }
                    }
                }
                break;
            }

          case "toggleRepeat":
            targetController.toggleRepeat();
            break;

          case "shortSkipForward":
            isGlobalKeyReverse = false;
            targetController.seek(currentConfig.shortSkipDuration || 5);
            break;

          case "shortSkipBackward":
            isGlobalKeyReverse = true;
            targetController.seek(-(currentConfig.shortSkipDuration || 5));
            break;

          case "longSkipForward":
            isGlobalKeyReverse = false;
            targetController.seek(currentConfig.longSkipDuration || 10);
            break;

          case "longSkipBackward":
            isGlobalKeyReverse = true;
            targetController.seek(-(currentConfig.longSkipDuration || 10));
            break;

          case "nextVideo":
            if (e.repeat) return;
            targetController.nextVideo();
            scheduleHoverCheckAfterNavigation();
            break;

          case "prevVideo":
            if (e.repeat) return;
            targetController.previousVideo();
            scheduleHoverCheckAfterNavigation();
            break;

          case "frameForward":
          case "frameBackward":
            {
                const dir = action === "frameForward" ? 1 : -1;
                isGlobalKeyReverse = dir === -1;
                if (e.repeat) return;
                if (frameHoldState && frameHoldState.interval) {
                    clearInterval(frameHoldState.interval);
                    frameHoldState = null;
                }
                targetController.stepFrame(dir);
                const interval = setInterval(() => {
                    if (frameHoldState && frameHoldState.controller && frameHoldState.controller.video && frameHoldState.controller.video.isConnected) {
                        frameHoldState.controller.stepFrame(dir);
                    } else {
                        if (frameHoldState && frameHoldState.interval) {
                            clearInterval(frameHoldState.interval);
                        }
                        frameHoldState = null;
                    }
                }, FRAME_HOLD_INTERVAL_MS);
                frameHoldState = {
                    code: code,
                    action: action,
                    interval: interval,
                    controller: targetController
                };
                break;
            }

          case "popoutVideo":
            targetController.togglePiP();
            break;

          case "forceFullscreen":
            targetController.toggleFullscreen();
            break;

          case "toggleVideoControls":
            toggleGlobalControlsBar(targetController);
            break;

          case "toggleCleanView":
            targetController.toggleCleanView();
            break;

          case "toggleMirror":
            targetController.toggleMirror();
            break;

          case "toggleFill":
            targetController.toggleFill();
            break;

          case "toggleVisibility":
            if (hideRestoreTimer) {
                clearTimeout(hideRestoreTimer);
                hideRestoreTimer = null;
            }
            if (isGloballyHidden) {
                restoreControlsVisibility(targetController);
            } else {
                isGloballyHidden = true;
                if (activeHoveredCtrl) {
                    activeHoveredCtrl.setHovered(false);
                    activeHoveredCtrl = null;
                }
                activeControllers.forEach(ctrl => {
                    if (typeof ctrl.closeAllOverlays === "function") ctrl.closeAllOverlays();
                    if (typeof ctrl.setSubControlsVisible === "function") ctrl.setSubControlsVisible(false);
                    ctrl.updateVisibility();
                });
                targetController.showHUD("Controls Hidden");
                const duration = parseFloat(currentConfig.hideControlsDuration) || 0;
                if (duration > 0 && !currentConfig.defaultHidden) {
                    hideRestoreTimer = setTimeout(() => {
                        hideRestoreTimer = null;
                        if (isGloballyHidden) {
                            restoreControlsVisibility(targetController);
                        }
                    }, duration * 1e3);
                }
            }
            break;
        }
    }
    function handleKeyboardKeyUp(e) {
        if (cleanupIfInvalidated()) return;
        if (!e.isTrusted && !e.isForwarded) return;
        if (isSettingsRecordingModalActive()) return;
        if (isInteractiveInputElement(e)) return;
        if (e.ctrlKey || e.metaKey || e.altKey) {
            const hasActiveHoldOrIntercept = activeInterceptedKeys && activeInterceptedKeys.size > 0 || spaceHoldState || superSpeedHoldState || favoriteSpeedHoldState || muteHoldState || frameHoldState || reactivateKeyHoldState || isGlobalKeyDown || typeof isAnyHoldActive === "function" && isAnyHoldActive();
            if (!hasActiveHoldOrIntercept) return;
        }
        const code = e.code || (isSpaceKey(null, e) ? "Space" : "");
        const shortcuts = currentConfig.keyboardShortcuts || {};
        if (window === window.top || knownVideoIframes.size > 0) {
            const targetIframe = findTargetVideoIframe();
            if (targetIframe && targetIframe.contentWindow) {
                const token = iframeTokens.get(targetIframe) || "";
                const targetOrigin = getIframeTargetOrigin(targetIframe);
                try {
                    if (tabSecretsLoaded && tabP2CSecret) {
                        targetIframe.contentWindow.postMessage({
                            type: "gvc_forward_shortcut_keyup",
                            code: code,
                            p2c: tabP2CSecret,
                            token: token
                        }, targetOrigin);
                    }
                } catch (err) {}
            }
        }
        if (isGloballyPaused || isDomainExcluded()) {
            const deactivateKey = shortcuts.toggleDeactivate !== undefined ? shortcuts.toggleDeactivate : "KeyT";
            if (reactivateKeyHoldState && (matchKeyToAction(deactivateKey, code, e, false, false) || !deactivateKey && code === "KeyT" || reactivateKeyHoldState.code && code === reactivateKeyHoldState.code)) {
                if (reactivateKeyHoldState.timer) {
                    clearTimeout(reactivateKeyHoldState.timer);
                    reactivateKeyHoldState.timer = null;
                }
                if (reactivateKeyHoldState.hudTimer) {
                    clearTimeout(reactivateKeyHoldState.hudTimer);
                    reactivateKeyHoldState.hudTimer = null;
                }
                if (reactivateKeyHoldState.triggered || reactivateKeyHoldState.hudShown) {
                    stopShortcutEvent(e);
                }
                reactivateKeyHoldState = null;
            }
            activeInterceptedKeys.clear();
            isGlobalKeyDown = false;
            onHoldStateReleased();
            isGlobalKeyReverse = false;
            return;
        }
        const playKey = shortcuts.togglePlay !== undefined ? shortcuts.togglePlay : "Space";
        const isPlaySpaceAssigned = matchKeyToAction(playKey, "Space", null, false, false);
        const isSpaceRelease = isPlaySpaceAssigned && isSpaceKey(code, e) || spaceHoldState && (code === spaceHoldState.code || isSpaceKey(spaceHoldState.code, null));
        const isIntercepted = activeInterceptedKeys.has(code) || isSpaceRelease && activeInterceptedKeys.has("Space");
        activeInterceptedKeys.delete(code);
        if (isSpaceRelease) activeInterceptedKeys.delete("Space");
        if (isIntercepted || isPlaySpaceAssigned && isSpaceRelease) {
            stopShortcutEvent(e);
        }
        if (spaceHoldState && (isSpaceRelease || code === spaceHoldState.code || isPlaySpaceAssigned && code === "Space" || matchKeyToAction(playKey, code, e, true, false))) {
            if (spaceHoldState.timer) {
                clearTimeout(spaceHoldState.timer);
                spaceHoldState.timer = null;
            }
            const holdTime = Date.now() - spaceHoldState.startTime;
            const ctrl = spaceHoldState.controller;
            const prevSpeed = spaceHoldState.previousSpeed;
            const wasHolding = spaceHoldState.isHolding2x || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    lastPlayPauseTap = null;
                    spaceHoldState.isHolding2x = false;
                    ctrl.setSpeed(prevSpeed, true, false, false);
                    dismissYouTubeSpeedmaster();
                    if (spaceHoldState.wasPaused) {
                        pauseVideoBypassingBgPlay(ctrl.video);
                        ctrl.showHUD("Paused", false, true);
                    } else {
                        ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                    }
                    setTimeout(() => {
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if (Math.abs(ctrl.video.playbackRate - prevSpeed) > .01) {
                                ctrl.setSpeed(prevSpeed, true, false, false);
                            }
                            dismissYouTubeSpeedmaster();
                        }
                    }, 50);
                } else {
                    handlePlayPauseTap(ctrl, spaceHoldState.startTime);
                }
            }
            spaceHoldState = null;
        }
        if (muteHoldState && (code === muteHoldState.code || matchKeyToAction(shortcuts.toggleMute, code, e, false, false))) {
            if (muteHoldState.timer) {
                clearTimeout(muteHoldState.timer);
                muteHoldState.timer = null;
            }
            const holdTime = Date.now() - muteHoldState.startTime;
            const ctrl = muteHoldState.controller;
            const wasHolding = muteHoldState.isHolding || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            muteHoldState = null;
            if (wasHolding && ctrl && ctrl.video && ctrl.video.isConnected) {
                ctrl.toggleMute();
            }
        }
        if (superSpeedHoldState && (code === superSpeedHoldState.code || matchKeyToAction(shortcuts.toggleSuperSpeed, code, e, false, false))) {
            if (superSpeedHoldState.timer) {
                clearTimeout(superSpeedHoldState.timer);
                superSpeedHoldState.timer = null;
            }
            const holdTime = Date.now() - superSpeedHoldState.startTime;
            const ctrl = superSpeedHoldState.controller;
            const prevSpeed = superSpeedHoldState.previousSpeed;
            const wasHolding = superSpeedHoldState.isHolding || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    superSpeedHoldState.isHolding = false;
                    ctrl.setSpeed(prevSpeed, true, false, false);
                    dismissYouTubeSpeedmaster();
                    if (superSpeedHoldState.wasPaused) {
                        pauseVideoBypassingBgPlay(ctrl.video);
                        ctrl.showHUD("Paused", false, true);
                    } else {
                        ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                    }
                } else {
                    ctrl.toggleSuperSpeed();
                }
            }
            superSpeedHoldState = null;
        }
        if (favoriteSpeedHoldState && (code === favoriteSpeedHoldState.code || matchKeyToAction(shortcuts.toggleFavoriteSpeed, code, e, false, false))) {
            if (favoriteSpeedHoldState.timer) {
                clearTimeout(favoriteSpeedHoldState.timer);
                favoriteSpeedHoldState.timer = null;
            }
            const holdTime = Date.now() - favoriteSpeedHoldState.startTime;
            const ctrl = favoriteSpeedHoldState.controller;
            const prevSpeed = favoriteSpeedHoldState.previousSpeed;
            const wasHolding = favoriteSpeedHoldState.isHolding || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    favoriteSpeedHoldState.isHolding = false;
                    ctrl.setSpeed(prevSpeed, true, false, false);
                    dismissYouTubeSpeedmaster();
                    if (favoriteSpeedHoldState.wasPaused) {
                        pauseVideoBypassingBgPlay(ctrl.video);
                        ctrl.showHUD("Paused", false, true);
                    } else {
                        ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                    }
                } else {
                    ctrl.toggleFavoriteSpeed();
                }
            }
            favoriteSpeedHoldState = null;
        }
        if (frameHoldState && (code === frameHoldState.code || matchKeyToAction(shortcuts.frameForward, code, e, false, false) || matchKeyToAction(shortcuts.frameBackward, code, e, false, false))) {
            if (frameHoldState.interval) {
                clearInterval(frameHoldState.interval);
            }
            frameHoldState = null;
        }
        const deactivateKey = shortcuts.toggleDeactivate !== undefined ? shortcuts.toggleDeactivate : "KeyT";
        if (reactivateKeyHoldState && (code === reactivateKeyHoldState.code || matchKeyToAction(deactivateKey, code, e, false, false))) {
            if (reactivateKeyHoldState.timer) {
                clearTimeout(reactivateKeyHoldState.timer);
                reactivateKeyHoldState.timer = null;
            }
            if (reactivateKeyHoldState.hudTimer) {
                clearTimeout(reactivateKeyHoldState.hudTimer);
                reactivateKeyHoldState.hudTimer = null;
            }
            if (reactivateKeyHoldState.triggered || reactivateKeyHoldState.hudShown) {
                stopShortcutEvent(e);
            }
            reactivateKeyHoldState = null;
        }
        isGlobalKeyDown = false;
        onHoldStateReleased();
        isGlobalKeyReverse = false;
    }
    function handleKeyboardKeyPress(e) {
        if (cleanupIfInvalidated()) return;
        if (!e.isTrusted) return;
        if (isSettingsRecordingModalActive()) return;
        if (isInteractiveInputElement(e)) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (activeControllers.size === 0) return;
        const playKey = currentConfig.keyboardShortcuts && currentConfig.keyboardShortcuts.togglePlay !== undefined ? currentConfig.keyboardShortcuts.togglePlay : "Space";
        if (matchKeyToAction(playKey, e.code, e, true, false) || activeInterceptedKeys.has(e.code) || getMatchingHotkeyAction(e.code, null, e)) {
            stopShortcutEvent(e);
            return;
        }
    }
    function pauseVideoBypassingBgPlay(video) {
        if (!video) return;
        try {
            video.__gvc_bypass_pause = true;
            if (video.dataset) video.dataset.gvcBypassPause = "true";
        } catch (_) {}
        try {
            video.pause();
        } catch (_) {} finally {
            try {
                delete video.__gvc_bypass_pause;
                if (video.dataset && video.dataset.gvcBypassPause) {
                    delete video.dataset.gvcBypassPause;
                }
            } catch (_) {}
        }
    }
    function releaseAllHoldStates() {
        isGlobalPointerDown = false;
        isGlobalKeyDown = false;
        isGlobalKeyReverse = false;
        onHoldStateReleased();
        activeInterceptedKeys.clear();
        if (spaceHoldState && spaceHoldState.controller) {
            if (spaceHoldState.timer) clearTimeout(spaceHoldState.timer);
            const ctrl = spaceHoldState.controller;
            if (ctrl.video && ctrl.video.isConnected && spaceHoldState.isHolding2x) {
                ctrl.setSpeed(spaceHoldState.previousSpeed, true, false, false);
                if (spaceHoldState.wasPaused) {
                    pauseVideoBypassingBgPlay(ctrl.video);
                }
            }
            spaceHoldState = null;
        }
        if (muteHoldState && muteHoldState.controller) {
            if (muteHoldState.timer) clearTimeout(muteHoldState.timer);
            const ctrl = muteHoldState.controller;
            const wasHolding = muteHoldState.isHolding;
            muteHoldState = null;
            if (wasHolding && ctrl && ctrl.video && ctrl.video.isConnected) {
                ctrl.toggleMute();
            }
        }
        if (superSpeedHoldState && superSpeedHoldState.controller) {
            if (superSpeedHoldState.timer) clearTimeout(superSpeedHoldState.timer);
            const ctrl = superSpeedHoldState.controller;
            if (ctrl.video && ctrl.video.isConnected && superSpeedHoldState.isHolding) {
                ctrl.setSpeed(superSpeedHoldState.previousSpeed, true, false, false);
                dismissYouTubeSpeedmaster();
                if (superSpeedHoldState.wasPaused) {
                    pauseVideoBypassingBgPlay(ctrl.video);
                }
            }
            superSpeedHoldState = null;
        }
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.controller) {
            if (favoriteSpeedHoldState.timer) clearTimeout(favoriteSpeedHoldState.timer);
            const ctrl = favoriteSpeedHoldState.controller;
            if (ctrl.video && ctrl.video.isConnected && favoriteSpeedHoldState.isHolding) {
                ctrl.setSpeed(favoriteSpeedHoldState.previousSpeed, true, false, false);
                dismissYouTubeSpeedmaster();
                if (favoriteSpeedHoldState.wasPaused) {
                    pauseVideoBypassingBgPlay(ctrl.video);
                }
            }
            favoriteSpeedHoldState = null;
        }
        if (clickHoldState && clickHoldState.controller) {
            if (clickHoldState.timer) clearTimeout(clickHoldState.timer);
            const ctrl = clickHoldState.controller;
            if (ctrl.video && ctrl.video.isConnected && clickHoldState.isHolding) {
                ctrl.setSpeed(clickHoldState.previousSpeed, true, false, false);
                if (clickHoldState.wasPaused) {
                    pauseVideoBypassingBgPlay(ctrl.video);
                }
            }
            clickHoldState = null;
            dismissYouTubeSpeedmaster();
        }
        if (reactivateKeyHoldState) {
            if (reactivateKeyHoldState.timer) clearTimeout(reactivateKeyHoldState.timer);
            if (reactivateKeyHoldState.hudTimer) clearTimeout(reactivateKeyHoldState.hudTimer);
            reactivateKeyHoldState = null;
        }
        if (frameHoldState) {
            if (frameHoldState.interval) clearInterval(frameHoldState.interval);
            frameHoldState = null;
        }
    }
    function onWindowBlur() {
        if (typeof cursorInactivityTimer !== "undefined" && cursorInactivityTimer) {
            clearTimeout(cursorInactivityTimer);
            cursorInactivityTimer = null;
        }
        if (typeof unhideCursor === "function") unhideCursor();
        releaseAllHoldStates();
    }
    function onGlobalPointerOver(e) {
        if (cleanupIfInvalidated()) return;
        if (window === window.top && e && e.target && e.target.tagName === "IFRAME") {
            const act = document.activeElement;
            const isActInput = act && (act.tagName === "INPUT" || act.tagName === "TEXTAREA" || act.isContentEditable);
            if (!isActInput && document.activeElement !== e.target && knownVideoIframes.has(e.target)) {
                try {
                    e.target.focus({
                        preventScroll: true
                    });
                } catch (err) {}
            }
        }
    }
    let topHUDHost = null;
    let topHUDShadow = null;
    let topHUDEl = null;
    let topHUDTimer = null;
    let topHUDAngle = 0;
    function showTopFrameHUDForIframe(iframe, text, isReverse = false, stopSpin = false) {
        if (!iframe || !iframe.isConnected) return;
        if (currentConfig.showHotkeyHUD === false) return;
        if (!topHUDHost || !topHUDHost.isConnected) {
            ensureGlobalOmniHostStyle();
            topHUDHost = document.createElement("div");
            topHUDHost.className = "omni-shadow-host omni-top-hud-host";
            topHUDHost.style.setProperty("position", "absolute", "important");
            topHUDHost.style.setProperty("top", "0", "important");
            topHUDHost.style.setProperty("left", "0", "important");
            topHUDHost.style.setProperty("width", "0", "important");
            topHUDHost.style.setProperty("height", "0", "important");
            topHUDHost.style.setProperty("z-index", "2147483647", "important");
            topHUDHost.style.setProperty("pointer-events", "none", "important");
            topHUDHost.style.setProperty("display", "block", "important");
            topHUDShadow = topHUDHost.attachShadow({
                mode: "open"
            });
            const style = document.createElement("style");
            style.textContent = OMNI_CSS;
            topHUDShadow.appendChild(style);
            topHUDEl = document.createElement("div");
            topHUDEl.className = "omni-hud" + (currentConfig.glowEnabled === false ? " no-glow" : "");
            buildHudContents(topHUDEl);
            topHUDShadow.appendChild(topHUDEl);
            (document.body || document.documentElement).appendChild(topHUDHost);
        }
        const theme = THEME_PRESETS[currentConfig.theme] || THEME_PRESETS.cyberNeon;
        topHUDHost.removeAttribute("data-theme");
        topHUDEl.removeAttribute("data-theme");
        topHUDHost.style.setProperty("--omni-active-color", currentConfig.activeColor || theme.activeColor);
        topHUDHost.style.setProperty("--omni-opacity", currentConfig.opacity !== undefined ? currentConfig.opacity : .9);
        const hudText = topHUDEl.querySelector(".hud-text");
        if (hudText) hudText.textContent = text;
        topHUDEl.classList.add("active");
        const isPaused = text === "Paused";
        if (isPaused) {
            topHUDEl.classList.add("is-paused");
        } else {
            topHUDEl.classList.remove("is-paused");
        }
        const rect = iframe.getBoundingClientRect();
        const contWidth = window.innerWidth;
        let hudScale = 1;
        if (rect.width > 0 && rect.height > 0 && (rect.width < 520 || rect.height < 300)) {
            const ratioW = rect.width / 520;
            const ratioH = rect.height / 300;
            hudScale = Math.max(.62, Math.min(1, Math.min(ratioW, ratioH)));
        }
        topHUDEl.style.setProperty("--omni-hud-scale", hudScale.toFixed(3));
        let left = Math.round(rect.left + rect.width / 2);
        const hudWidth = Math.round(topHUDEl ? topHUDEl.offsetWidth * hudScale || topHUDEl.getBoundingClientRect && topHUDEl.getBoundingClientRect().width || 120 : 120);
        const halfHudW = Math.max(16, Math.round(hudWidth / 2));
        const minLeft = 12 + halfHudW;
        const maxLeft = Math.max(minLeft, contWidth - halfHudW - 12);
        if (contWidth < hudWidth + 24) {
            left = Math.round(contWidth / 2);
        } else {
            left = Math.max(minLeft, Math.min(maxLeft, left));
        }
        const topMargin = Math.max(8, Math.round(20 * hudScale));
        const top = Math.max(12, Math.round(rect.top + topMargin));
        topHUDEl.style.left = `${left}px`;
        topHUDEl.style.top = `${top}px`;
        const iconSvg = topHUDEl.querySelector(".hud-icon-omni svg");
        if (iconSvg && !isPaused) {
            iconSvg.style.transition = "";
            if (!stopSpin) {
                topHUDAngle += isReverse ? -120 : 120;
                iconSvg.style.transform = `rotate(${topHUDAngle}deg)`;
            }
        }
        if (topHUDTimer) clearTimeout(topHUDTimer);
        topHUDTimer = setTimeout(() => {
            if (topHUDEl) topHUDEl.classList.remove("active");
        }, 850);
    }
    function onCrossFrameMessage(ev) {
        if (!ev || !ev.data || typeof ev.data !== "object") return;
        if (ev.origin === "null") return;
        if (ev.data.type === "gvc_child_frame_presence") {
            if (!ev.source || ev.source === window) return;
            if (!tabSecretsLoaded || !tabC2PSecret || typeof ev.data.c2p !== "string" || ev.data.c2p !== tabC2PSecret) return;
            const iframes = findAllIframes(document);
            for (const ifr of iframes) {
                try {
                    if (ifr.contentWindow === ev.source) {
                        if (ev.data.hasVideo) {
                            knownVideoIframes.add(ifr);
                            if (ev.data.token && typeof ev.data.token === "string") {
                                iframeTokens.set(ifr, ev.data.token);
                            }
                        } else {
                            knownVideoIframes.delete(ifr);
                            iframeTokens.delete(ifr);
                        }
                        notifyParentOfVideoPresence();
                        break;
                    }
                } catch (_) {}
            }
            return;
        }
        if (ev.data.type === "gvc_child_hud_osd") {
            if (!ev.source || ev.source === window) return;
            if (!tabSecretsLoaded || !tabC2PSecret || typeof ev.data.c2p !== "string" || ev.data.c2p !== tabC2PSecret) return;
            if (typeof ev.data.text !== "string" || ev.data.text.length > 64) return;
            let matchingIframe = null;
            for (const ifr of findAllIframes(document)) {
                try {
                    if (ifr.contentWindow === ev.source) {
                        matchingIframe = ifr;
                        break;
                    }
                } catch (_) {}
            }
            if (!matchingIframe) return;
            const expectedToken = iframeTokens.get(matchingIframe);
            if (!expectedToken || typeof ev.data.token !== "string" || !ev.data.token || ev.data.token !== expectedToken) return;
            showTopFrameHUDForIframe(matchingIframe, ev.data.text, ev.data.isReverse, ev.data.stopSpin);
            return;
        }
        if (ev.data.type === "gvc_forward_shortcut") {
            if (isGloballyPaused || isDomainExcluded()) return;
            if (ev.source !== window.parent && ev.source !== window.top) return;
            if (!tabSecretsLoaded || !tabP2CSecret || typeof ev.data.p2c !== "string" || ev.data.p2c !== tabP2CSecret) return;
            if (window.location && window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
                if (ev.origin && ev.origin !== window.location.ancestorOrigins[0]) {
                    return;
                }
            }
            if (!frameSessionToken || typeof ev.data.token !== "string" || !ev.data.token || ev.data.token !== frameSessionToken) return;
            const fwdAction = ev.data.action;
            if (!fwdAction || !ALLOWED_CROSS_FRAME_ACTIONS.has(fwdAction)) return;
            let target = getActiveTargetController();
            if (!target || !target.video || !target.video.isConnected) {
                scanVideos();
                target = getActiveTargetController();
            }
            if (!target || !target.video) {
                if (activeControllers.size > 0) target = activeControllers.values().next().value;
            }
            if (target && target.video) {
                try {
                    if (!target.video.hasAttribute("tabindex")) target.video.tabIndex = -1;
                    target.video.focus({
                        preventScroll: true
                    });
                } catch (err) {}
                executeShortcutAction(fwdAction, target, {
                    code: ev.data.code || "",
                    repeat: !!ev.data.repeat,
                    isTrusted: false,
                    isForwarded: true,
                    stopPropagation: () => {},
                    preventDefault: () => {}
                }, ev.data.code || "");
            } else {
                const childIframe = findTargetVideoIframe();
                if (childIframe && childIframe.contentWindow) {
                    const childToken = iframeTokens.get(childIframe) || "";
                    const childOrigin = getIframeTargetOrigin(childIframe);
                    try {
                        childIframe.contentWindow.postMessage({
                            type: "gvc_forward_shortcut",
                            action: fwdAction,
                            code: ev.data.code || "",
                            p2c: tabP2CSecret,
                            token: childToken,
                            repeat: !!ev.data.repeat
                        }, childOrigin);
                    } catch (err) {}
                }
            }
            return;
        }
        if (ev.data.type === "gvc_forward_shortcut_keyup") {
            if (ev.source !== window.parent && ev.source !== window.top) return;
            if (!tabSecretsLoaded || !tabP2CSecret || typeof ev.data.p2c !== "string" || ev.data.p2c !== tabP2CSecret) return;
            if (window.location && window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
                if (ev.origin && ev.origin !== window.location.ancestorOrigins[0]) {
                    return;
                }
            }
            if (!frameSessionToken || typeof ev.data.token !== "string" || !ev.data.token || ev.data.token !== frameSessionToken) return;
            if (activeControllers.size === 0 && knownVideoIframes.size > 0) {
                const childIframe = findTargetVideoIframe();
                if (childIframe && childIframe.contentWindow) {
                    const childToken = iframeTokens.get(childIframe) || "";
                    const childOrigin = getIframeTargetOrigin(childIframe);
                    try {
                        childIframe.contentWindow.postMessage({
                            type: "gvc_forward_shortcut_keyup",
                            code: ev.data.code || "",
                            p2c: tabP2CSecret,
                            token: childToken
                        }, childOrigin);
                    } catch (err) {}
                }
            }
            handleKeyboardKeyUp({
                code: ev.data.code || "",
                isTrusted: false,
                isForwarded: true,
                stopPropagation: () => {},
                preventDefault: () => {}
            });
            return;
        }
    }
    async function start() {
        if (cleanupIfInvalidated()) return;
        window.addEventListener("keydown", handleKeyboardShortcut, true);
        window.addEventListener("keyup", handleKeyboardKeyUp, true);
        window.addEventListener("keypress", handleKeyboardKeyPress, true);
        document.addEventListener("keydown", handleKeyboardShortcut, true);
        document.addEventListener("keyup", handleKeyboardKeyUp, true);
        document.addEventListener("keypress", handleKeyboardKeyPress, true);
        window.addEventListener("blur", onWindowBlur, true);
        window.addEventListener("blur", onWindowBlur);
        window.addEventListener("__gvc_bg_blur__", onWindowBlur, true);
        window.addEventListener("message", onCrossFrameMessage);
        onGlobalVisibilityChange = () => {
            if (document.hidden) releaseAllHoldStates();
        };
        document.addEventListener("visibilitychange", onGlobalVisibilityChange, true);
        document.addEventListener("visibilitychange", onGlobalVisibilityChange);
        window.addEventListener("visibilitychange", onGlobalVisibilityChange, true);
        window.addEventListener("pointermove", onGlobalPointerMove, {
            passive: true
        });
        window.addEventListener("pointerover", onGlobalPointerOver, {
            passive: true
        });
        window.addEventListener("pointerdown", onUserInteraction, {
            capture: true,
            passive: true
        });
        window.addEventListener("mousedown", onYtSpeedmasterMouseDown, {
            capture: true,
            passive: true
        });
        window.addEventListener("pointerup", onGlobalPointerUp, {
            capture: true,
            passive: false
        });
        window.addEventListener("pointercancel", onGlobalPointerUp, {
            capture: true,
            passive: false
        });
        window.addEventListener("mouseup", onGlobalPointerUp, {
            capture: true,
            passive: false
        });
        window.addEventListener("click", onGlobalClickCapture, true);
        window.addEventListener("dblclick", onGlobalDblClickCapture, true);
        window.addEventListener("scroll", onGlobalScroll, {
            capture: true,
            passive: true
        });
        document.addEventListener("mouseleave", onGlobalPointerLeaveDoc, {
            passive: true
        });
        window.addEventListener("pointerout", onGlobalOverlayLeaveGuard, {
            capture: true,
            passive: true
        });
        window.addEventListener("mouseout", onGlobalOverlayLeaveGuard, {
            capture: true,
            passive: true
        });
        window.addEventListener("pointerleave", onGlobalOverlayLeaveGuard, {
            capture: true,
            passive: true
        });
        window.addEventListener("mouseleave", onGlobalOverlayLeaveGuard, {
            capture: true,
            passive: true
        });
        let transitionUpdateRaf = null;
        const onAnimationOrTransitionEnd = e => {
            if (!activeHoveredCtrl || !activeHoveredCtrl.video || !e || !e.target) return;
            const target = e.target;
            const isRelated = target === activeHoveredCtrl.video || activeHoveredCtrl.host && (target === activeHoveredCtrl.host || activeHoveredCtrl.host.contains && activeHoveredCtrl.host.contains(target)) || activeHoveredCtrl.video.contains && activeHoveredCtrl.video.contains(target) || activeHoveredCtrl.video.parentElement && activeHoveredCtrl.video.parentElement.contains(target);
            if (!isRelated) return;
            if (transitionUpdateRaf) return;
            transitionUpdateRaf = requestAnimationFrame(() => {
                transitionUpdateRaf = null;
                if (activeHoveredCtrl && !isContextCleanedUp) {
                    activeHoveredCtrl.updatePosition();
                }
            });
        };
        onGlobalLayoutTransition = onAnimationOrTransitionEnd;
        document.addEventListener("transitionend", onGlobalLayoutTransition, {
            passive: true
        });
        document.addEventListener("animationend", onGlobalLayoutTransition, {
            passive: true
        });
        const fetchTabPauseState = () => new Promise(resolve => {
            try {
                if (!isExtensionValid() || !chrome.runtime || !chrome.runtime.sendMessage) {
                    resolve(false);
                    return;
                }
                chrome.runtime.sendMessage({
                    type: "getTabPauseState"
                }, res => {
                    if (chrome.runtime && chrome.runtime.lastError) {
                        resolve(false);
                        return;
                    }
                    resolve(Boolean(res && res.paused));
                });
            } catch (e) {
                resolve(false);
            }
        });
        const [, , , initialTabPaused] = await Promise.all([ initKeyboardLayout(), loadConfig(), fetchTopFrameUrl(), fetchTabPauseState() ]);
        if (cleanupIfInvalidated()) return;
        isTabPaused = !!initialTabPaused;
        isGloballyPaused = isDomainExcluded() || isTabPaused;
        syncWheelListener();
        if (currentConfig.defaultHidden) {
            isGloballyHidden = true;
        }
        if (isControlsForcedGlobal === null && isDomainControlsForced()) {
            isControlsForcedGlobal = true;
        }
        ensureGlobalOmniHostStyle();
        ensureYouTubeSpeedmasterSuppressStyle();
        scanVideos();
        if (document.body) {
            if (observer) observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        } else {
            document.addEventListener("DOMContentLoaded", () => {
                if (cleanupIfInvalidated()) return;
                if (observer && document.body) {
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true
                    });
                }
                scanVideos();
            });
        }
        onGlobalFullscreen = () => {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fsEl) {
                scanVideos();
                if (typeof scheduleCursorInactivityTimer === "function") {
                    scheduleCursorInactivityTimer();
                }
                if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.isContentEditable || document.activeElement.tagName === "BUTTON" || document.activeElement.getAttribute && document.activeElement.getAttribute("role") === "button")) {
                    if (!fsEl.contains(document.activeElement) || document.activeElement.offsetParent === null || document.activeElement.tagName === "BUTTON" || document.activeElement.getAttribute && document.activeElement.getAttribute("role") === "button") {
                        try {
                            document.activeElement.blur();
                        } catch (e) {}
                    }
                }
                if (fsEl.tagName === "IFRAME") {
                    try {
                        fsEl.focus({
                            preventScroll: true
                        });
                    } catch (e) {}
                }
                for (const [v, ctrl] of activeControllers.entries()) {
                    if (v.isConnected && isVideoInFullscreen(v, fsEl)) {
                        activeHoveredCtrl = ctrl;
                        lastHoveredCtrl = ctrl;
                        try {
                            if (v && !v.hasAttribute("tabindex")) v.tabIndex = -1;
                            v.focus({
                                preventScroll: true
                            });
                        } catch (e) {}
                        const hasNative = typeof ctrl.hasNativePlayerControls === "function" && ctrl.hasNativePlayerControls();
                        if (!ctrl._isPageFullscreen && !ctrl._wasControlsForcedBeforeFs && hasNative) {
                            ctrl.isControlsForced = false;
                            if (ctrl.controlsBar) {
                                ctrl.controlsBar.classList.add("hidden");
                                ctrl.controlsBar.classList.add("hover-hidden");
                                ctrl.updateControlsBarState();
                            }
                            if (typeof ctrl.updateProgressBarButtonState === "function") {
                                ctrl.updateProgressBarButtonState();
                            }
                        }
                        break;
                    }
                }
                [ 50, 150, 300, 600 ].forEach(delay => {
                    setTimeout(() => {
                        const curFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
                        if (curFs) {
                            if (curFs.tagName === "IFRAME") {
                                try {
                                    curFs.focus({
                                        preventScroll: true
                                    });
                                } catch (e) {}
                            } else {
                                for (const [v, ctrl] of activeControllers.entries()) {
                                    if (v.isConnected && isVideoInFullscreen(v, curFs)) {
                                        if (document.activeElement && (document.activeElement.tagName === "BUTTON" || document.activeElement.getAttribute && document.activeElement.getAttribute("role") === "button")) {
                                            try {
                                                document.activeElement.blur();
                                            } catch (e) {}
                                        }
                                        if (document.activeElement !== v) {
                                            try {
                                                if (!v.hasAttribute("tabindex")) v.tabIndex = -1;
                                                v.focus({
                                                    preventScroll: true
                                                });
                                            } catch (e) {}
                                        }
                                        break;
                                    }
                                }
                            }
                        }
                    }, delay);
                });
            }
            if (!fsEl) {
                unhideCursor();
                activeControllers.forEach(ctrl => {
                    if (ctrl) {
                        ctrl._stopCorruptionWatchdog();
                        if (ctrl._isPageFullscreen) {
                            ctrl.exitForcedFullscreen();
                        }
                    }
                });
                if (document.documentElement && document.documentElement.classList.contains("gvc-page-fullscreen-active")) {
                    document.documentElement.classList.remove("gvc-page-fullscreen-active");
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
                        el.style.removeProperty("display");
                    });
                    document.querySelectorAll(".gvc-page-fullscreen-ancestor").forEach(el => {
                        el.classList.remove("gvc-page-fullscreen-ancestor");
                    });
                }
            }
        };
        document.addEventListener("fullscreenchange", onGlobalFullscreen);
        document.addEventListener("webkitfullscreenchange", onGlobalFullscreen);
        let lastObservedUrl = window.location.href;
        onSPANavigation = () => {
            if (cleanupIfInvalidated()) return;
            scanVideos();
            if (getDomainSpeed() !== null) {
                activeControllers.forEach(ctrl => {
                    if (ctrl && typeof ctrl.applyEffectiveSpeed === "function") {
                        ctrl.applyEffectiveSpeed(true);
                    }
                });
            }
            if (getDomainVolume() !== null) {
                activeControllers.forEach(ctrl => {
                    if (ctrl && typeof ctrl.applyEffectiveVolume === "function") {
                        ctrl.applyEffectiveVolume(true);
                    }
                });
            }
            activeControllers.forEach(ctrl => {
                if (ctrl && typeof ctrl.applyAutoScrollLoopPolicy === "function") {
                    ctrl.applyAutoScrollLoopPolicy();
                    setTimeout(() => {
                        if (ctrl && typeof ctrl.applyAutoScrollLoopPolicy === "function") {
                            ctrl.applyAutoScrollLoopPolicy();
                        }
                    }, 250);
                }
            });
            reportVideoPresence();
        };
        window.addEventListener("yt-navigate-finish", onSPANavigation);
        window.addEventListener("popstate", onSPANavigation);
        window.addEventListener("hashchange", onSPANavigation);
        periodicCleanupInterval = setInterval(() => {
            if (cleanupIfInvalidated()) return;
            if (window.location.href !== lastObservedUrl) {
                lastObservedUrl = window.location.href;
                onSPANavigation();
            }
            let removedAny = false;
            for (const [video, ctrl] of activeControllers.entries()) {
                if (!video.isConnected) {
                    if (activeHoveredCtrl === ctrl) activeHoveredCtrl = null;
                    if (lastHoveredCtrl === ctrl) lastHoveredCtrl = null;
                    ctrl.destroy();
                    activeControllers.delete(video);
                    removedAny = true;
                }
            }
            if (removedAny) {
                reportVideoPresence();
            }
            if (typeof cleanupDisconnectedShadowObservers === "function") {
                cleanupDisconnectedShadowObservers();
            }
        }, 2500);
        try {
            const initTipModalObserver = () => {
                if (!isExtensionOwnedPage()) return;
                const tipModalEl = document.getElementById("uvc-tip-modal") || document.getElementById("tipModal");
                if (tipModalEl) {
                    if (tipModalEl.classList.contains("active")) {
                        setSupportActive(true, 12e4);
                    }
                    const tipObserver = new MutationObserver(() => {
                        const isActive = tipModalEl.classList.contains("active");
                        setSupportActive(isActive, 12e4);
                    });
                    tipObserver.observe(tipModalEl, {
                        attributes: true,
                        attributeFilter: [ "class" ]
                    });
                }
            };
            if (isExtensionOwnedPage()) {
                if (document.readyState === "loading") {
                    document.addEventListener("DOMContentLoaded", initTipModalObserver);
                } else {
                    initTipModalObserver();
                }
            }
        } catch (e) {}
    }
    start();
})();
