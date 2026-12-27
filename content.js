(() => {
    if (window.__omniVideoControlLoaded) return;
    window.__omniVideoControlLoaded = true;
    const {THEME_PRESETS: THEME_PRESETS, DEFAULT_CONFIG: DEFAULT_CONFIG, ALLOWED_CROSS_FRAME_ACTIONS: ALLOWED_CROSS_FRAME_ACTIONS, LAYOUT_PRESETS: LAYOUT_PRESETS, CYRILLIC_KEY_LABELS: CYRILLIC_KEY_LABELS, ARABIC_KEY_LABELS: ARABIC_KEY_LABELS, BLOCKED_PROTOTYPE_KEYS: BLOCKED_PROTOTYPE_KEYS, EXTRA_FILTER_SPECS: EXTRA_FILTER_SPECS, EXTRA_FILTER_MAP: EXTRA_FILTER_MAP, ICONS: ICONS, setSvgIcon: setSvgIcon, buildHudContents: buildHudContents, OMNI_CSS: OMNI_CSS, ensureGlobalOmniHostStyle: ensureGlobalOmniHostStyle, ensurePageFullscreenStyles: ensurePageFullscreenStyles, ensureCursorHideStyle: ensureCursorHideStyle, activeControllers: activeControllers, findAllIframes: findAllIframes, formatSpeedHUD: formatSpeedHUD, getRootDomain: getRootDomain, isVideoInFullscreen: isVideoInFullscreen, getVisibleVideoRect: getVisibleVideoRect, isAmbientOrDecorativeVideo: isAmbientOrDecorativeVideo, isElementAssociatedWithVideo: isElementAssociatedWithVideo, isNodeInsideOurOverlay: isNodeInsideOurOverlay, isInteractiveInputElement: isInteractiveInputElement, getViewportIntersectionArea: getViewportIntersectionArea, stopShortcutEvent: stopShortcutEvent, isShortFormPlatform: isShortFormPlatform, isSpaceKey: isSpaceKey, cleanupAudioGraph: cleanupAudioGraph, closeSharedAudioContext: closeSharedAudioContext, onPageUserGesture: onPageUserGesture, destroyCinemaBackdrop: destroyCinemaBackdrop, updateCinemaBackdrop: updateCinemaBackdrop, getActiveCinemaCtrl: getActiveCinemaCtrl} = globalThis.__GVC__;
    let currentConfig = Object.assign({}, DEFAULT_CONFIG);
    let cachedSyncConfig = null;
    let cachedLocalConfig = null;
    let bgPlayChannel = null;
    let bgPlayConnected = false;
    let bgPlayRetryTimer = null;
    let bgPlayRetryAttempts = 0;
    const MAX_BG_PLAY_RETRIES = 25;
    let lastSyncedBgPlayEnabled = false;
    let bgPlayHandshakeNonce = null;
    let bgPlayInitSent = false;
    let bgPlayInitSentAt = 0;
    const bgPlayTargetOrigin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    function handleBgPlayPortMessage(msgEvt) {
        if (!msgEvt || !msgEvt.data) return;
        if (msgEvt.data.type === "GVC_BG_PLAY_ACK") {
            if (bgPlayHandshakeNonce && msgEvt.data.nonce !== bgPlayHandshakeNonce) return;
            try {
                const bridge = globalThis.__GVC_BG_BRIDGE__;
                const bCh = bridge && typeof bridge.getChannel === "function" ? bridge.getChannel() : null;
                if (bCh && bCh.port1 && (!bgPlayChannel || msgEvt.target === bCh.port1)) {
                    bgPlayChannel = bCh;
                }
            } catch (_) {}
            bgPlayConnected = true;
            if (bgPlayRetryTimer) {
                clearInterval(bgPlayRetryTimer);
                bgPlayRetryTimer = null;
            }
            try {
                window.removeEventListener("message", onBgPlayReadyMessage, true);
            } catch (_) {}
            syncBackgroundPlayState(lastSyncedBgPlayEnabled);
        } else if (!bgPlayConnected) {
            return;
        } else if (msgEvt.data.type === "gvc-cleanup-hold-states") {
            if (typeof onWindowBlur === "function") {
                onWindowBlur();
            } else if (typeof releaseAllHoldStates === "function") {
                releaseAllHoldStates();
            }
        } else if (msgEvt.data.type === "gvc-media-session-pause") {
            lastUserInteractionTime = Date.now();
            if (typeof activeControllers !== "undefined" && activeControllers) {
                for (const ctrl of activeControllers.values()) {
                    if (ctrl && ctrl._isPageFullscreen) {
                        ctrl._userExplicitlyToggledPlay = true;
                    }
                }
            }
        }
    }
    function initBgPlayConnection() {
        if (bgPlayConnected) return;
        if (bgPlayInitSent && Date.now() - bgPlayInitSentAt < 400) return;
        try {
            if (typeof MessageChannel === "undefined") return;
            if (!bgPlayHandshakeNonce) {
                try {
                    window.dispatchEvent(new Event("__gvc_bg_req__"));
                    if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.gvcBgNonce) {
                        bgPlayHandshakeNonce = document.documentElement.dataset.gvcBgNonce;
                        delete document.documentElement.dataset.gvcBgNonce;
                    }
                } catch (_) {}
            }
            if (!bgPlayHandshakeNonce) return;
            if (bgPlayChannel && bgPlayChannel.port1) {
                try {
                    bgPlayChannel.port1.close();
                } catch (_) {}
            }
            const channel = new MessageChannel;
            bgPlayChannel = channel;
            channel.port1.onmessage = handleBgPlayPortMessage;
            const initMsg = {
                type: "GVC_BG_PLAY_INIT",
                nonce: bgPlayHandshakeNonce
            };
            bgPlayInitSent = true;
            bgPlayInitSentAt = Date.now();
            window.postMessage(initMsg, bgPlayTargetOrigin, [ channel.port2 ]);
        } catch (e) {
            bgPlayInitSent = false;
        }
    }
    function startBgPlayHandshake() {
        try {
            const bridge = globalThis.__GVC_BG_BRIDGE__;
            if (bridge && typeof bridge.adopt === "function") {
                const adopted = bridge.adopt(handleBgPlayPortMessage);
                if (adopted && adopted.handshakeNonce && !bgPlayHandshakeNonce) {
                    bgPlayHandshakeNonce = adopted.handshakeNonce;
                }
                if (adopted && adopted.channel) {
                    bgPlayChannel = adopted.channel;
                    if (adopted.connected) {
                        bgPlayConnected = true;
                        try {
                            window.removeEventListener("message", onBgPlayReadyMessage, true);
                        } catch (_) {}
                        return;
                    }
                    bgPlayInitSent = true;
                    bgPlayInitSentAt = Date.now();
                }
            }
        } catch (_) {}
        initBgPlayConnection();
        if (!bgPlayConnected && !bgPlayRetryTimer) {
            bgPlayRetryTimer = setInterval(() => {
                try {
                    const bridge = globalThis.__GVC_BG_BRIDGE__;
                    if (bridge && typeof bridge.isConnected === "function" && bridge.isConnected()) {
                        bgPlayChannel = bridge.getChannel();
                        bgPlayConnected = true;
                    }
                } catch (_) {}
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
                bgPlayInitSent = false;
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
    let isTabPaused = false;
    let isGloballyPaused = false;
    let deactivatedWithoutReload = false;
    let autoReactivateTimer = null;
    let autoReactivateEndTime = 0;
    let selfWriteInProgress = false;
    let isGloballyHidden = false;
    let _arenaDidHide = false;
    if (typeof window !== "undefined" && (window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:")) {
        window.addEventListener("__gvc_arena_hide__", ev => {
            const wantHide = !!(ev && ev.detail && ev.detail.hide);
            if (wantHide) {
                if (!isGloballyHidden) {
                    _arenaDidHide = true;
                    isGloballyHidden = true;
                    if (activeHoveredCtrl) {
                        activeHoveredCtrl.setHovered(false);
                        activeHoveredCtrl = null;
                    }
                    activeControllers.forEach(ctrl => {
                        if (ctrl) {
                            ctrl.setHovered(false);
                            ctrl.updateVisibility();
                        }
                    });
                }
            } else if (_arenaDidHide) {
                _arenaDidHide = false;
                isGloballyHidden = false;
                activeControllers.forEach(ctrl => {
                    if (ctrl) ctrl.updateVisibility();
                });
            }
        });
    }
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
    let transitionUpdateRaf = null;
    let scrollSettledTimer = null;
    let lastClientX = -1;
    let lastClientY = -1;
    const frameSessionToken = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
    const knownVideoIframes = new Set;
    const iframeFrameIds = new WeakMap;
    const frameIdToIframe = new Map;
    let lastHoveredVideoIframe = null;
    let lastChildHoverPingAt = 0;
    let lastParentBindAt = 0;
    function pruneDisconnectedVideoIframes() {
        for (const ifr of knownVideoIframes) {
            if (!ifr || !ifr.isConnected) knownVideoIframes.delete(ifr);
        }
        for (const [fid, ifr] of frameIdToIframe.entries()) {
            if (!ifr || !ifr.isConnected) frameIdToIframe.delete(fid);
        }
        if (lastHoveredVideoIframe && (!lastHoveredVideoIframe.isConnected || !knownVideoIframes.has(lastHoveredVideoIframe))) {
            lastHoveredVideoIframe = null;
        }
    }
    const forwardedShortcutTargets = new Map;
    function forwardShortcutToChildIframe(targetIframe, payload) {
        if (!targetIframe || !isExtensionValid()) return false;
        const targetFrameId = iframeFrameIds.get(targetIframe);
        if (typeof targetFrameId !== "number" || targetFrameId <= 0) return false;
        if (payload && !payload.isKeyUp && typeof payload.code === "string" && payload.code) {
            forwardedShortcutTargets.set(payload.code, targetIframe);
        }
        try {
            chrome.runtime.sendMessage({
                type: "relayForwardShortcut",
                targetFrameId: targetFrameId,
                ...payload
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {}
            });
            return true;
        } catch (_) {
            return false;
        }
    }
    function findTargetVideoIframe() {
        pruneDisconnectedVideoIframes();
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl && fsEl.tagName === "IFRAME") return fsEl;
        if (lastClientX >= 0 && lastClientY >= 0) {
            const el = document.elementFromPoint(lastClientX, lastClientY);
            if (el && el.tagName === "IFRAME" && (knownVideoIframes.has(el) || el === fsEl)) return el;
            for (const iframe of knownVideoIframes) {
                if (!iframe || !iframe.isConnected) continue;
                try {
                    const r = iframe.getBoundingClientRect();
                    if (r && r.width >= 40 && r.height >= 40 && lastClientX >= r.left - 14 && lastClientX <= r.right + 14 && lastClientY >= r.top - 14 && lastClientY <= r.bottom + 14) {
                        return iframe;
                    }
                } catch (_) {}
            }
        }
        if (lastHoveredVideoIframe && lastHoveredVideoIframe.isConnected && knownVideoIframes.has(lastHoveredVideoIframe)) {
            return lastHoveredVideoIframe;
        }
        if (knownVideoIframes.size === 1) {
            const candidate = knownVideoIframes.values().next().value;
            if (candidate && candidate.isConnected) return candidate;
        }
        return null;
    }
    let topFrameNativeFullscreen = false;
    function makeOneTimeBindNonce() {
        try {
            if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
                return crypto.randomUUID();
            }
            if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
                const buf = new Uint32Array(4);
                crypto.getRandomValues(buf);
                return Array.from(buf, n => n.toString(36)).join("-");
            }
        } catch (_) {}
        return Math.random().toString(36).slice(2) + "-" + Date.now().toString(36);
    }
    let isParentFrameBound = false;
    let lastParentReadyBindAt = 0;
    function requestParentFrameBind(hasVideo, opts) {
        if (window === window.top || !isExtensionValid()) return;
        const force = !!(opts && opts.force);
        const isHover = !!(opts && opts.isHover);
        const now = Date.now();
        if (!force && !isHover && now - lastParentBindAt < 120) return;
        lastParentBindAt = now;
        const nonce = makeOneTimeBindNonce();
        try {
            chrome.runtime.sendMessage({
                type: "registerChildFrameBind",
                nonce: nonce,
                hasVideo: !!hasVideo,
                isHover: isHover
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (!res || !res.ok) return;
                const rawAncestor = window.location.ancestorOrigins && window.location.ancestorOrigins[0] || "";
                const parentOrigin = rawAncestor && rawAncestor !== "null" ? rawAncestor : "*";
                try {
                    window.parent.postMessage({
                        type: "gvc_child_bind",
                        nonce: nonce
                    }, parentOrigin);
                } catch (_) {
                    try {
                        window.parent.postMessage({
                            type: "gvc_child_bind",
                            nonce: nonce
                        }, "*");
                    } catch (_2) {}
                }
            });
        } catch (_) {}
    }
    if (window !== window.top) {
        requestParentFrameBind(false);
    }
    function notifyParentOfVideoPresence() {
        if (window === window.top || !isExtensionValid()) return;
        try {
            pruneDisconnectedVideoIframes();
            const hasVideos = !isGloballyPaused && !isDomainExcluded() && (activeControllers.size > 0 || knownVideoIframes.size > 0);
            chrome.runtime.sendMessage({
                type: "relayChildPresence",
                hasVideo: hasVideos
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (res && res.bound) {
                    isParentFrameBound = true;
                } else {
                    isParentFrameBound = false;
                    requestParentFrameBind(hasVideos, {
                        force: true
                    });
                }
            });
        } catch (_) {}
    }
    function notifyParentOfHover() {
        if (window === window.top || !isExtensionValid()) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        const now = Date.now();
        if (now - lastChildHoverPingAt < 120) return;
        lastChildHoverPingAt = now;
        try {
            chrome.runtime.sendMessage({
                type: "relayChildHover"
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (res && res.bound) {
                    isParentFrameBound = true;
                } else {
                    isParentFrameBound = false;
                    requestParentFrameBind(activeControllers.size > 0 || knownVideoIframes.size > 0, {
                        force: true,
                        isHover: true
                    });
                }
            });
        } catch (_) {}
    }
    function isExtensionOwnedPage() {
        try {
            if (typeof window !== "undefined" && window.__TEST_BENCH__) return true;
            if (typeof location !== "undefined") {
                if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getURL === "function") {
                    const extUrl = chrome.runtime.getURL("");
                    if (extUrl) {
                        return location.href.startsWith(extUrl);
                    }
                }
                const proto = location.protocol;
                if (proto === "chrome-extension:" || proto === "moz-extension:") {
                    return true;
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
                    const savedPrev = ctrl._preDoubleTapBoostSpeed;
                    const restoreSpd = typeof savedPrev === "number" && isFinite(savedPrev) && savedPrev > 0 && Math.abs(savedPrev - boostSpd) >= .05 ? Math.max(.1, Math.min(maxSpd, savedPrev)) : 1;
                    ctrl._preDoubleTapBoostSpeed = null;
                    ctrl.setSpeed(restoreSpd, true, false, false);
                    ctrl.showActualSpeedHUD("Speed", restoreSpd);
                } else {
                    ctrl._preDoubleTapBoostSpeed = cur;
                    ctrl.setSpeed(boostSpd, true, false, false);
                    ctrl.showActualSpeedHUD("Hold Speed", boostSpd);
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
    function getBaseSpeedBeforeHold(ctrl, fallbackRate) {
        if (spaceHoldState && spaceHoldState.controller === ctrl && typeof spaceHoldState.previousSpeed === "number") return spaceHoldState.previousSpeed;
        if (superSpeedHoldState && superSpeedHoldState.controller === ctrl && typeof superSpeedHoldState.previousSpeed === "number") return superSpeedHoldState.previousSpeed;
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.controller === ctrl && typeof favoriteSpeedHoldState.previousSpeed === "number") return favoriteSpeedHoldState.previousSpeed;
        if (clickHoldState && clickHoldState.controller === ctrl && typeof clickHoldState.previousSpeed === "number") return clickHoldState.previousSpeed;
        return fallbackRate;
    }
    function getBaseWasPausedBeforeHold(ctrl, fallbackPaused) {
        if (spaceHoldState && spaceHoldState.controller === ctrl && spaceHoldState.wasPaused) return true;
        if (superSpeedHoldState && superSpeedHoldState.controller === ctrl && superSpeedHoldState.wasPaused) return true;
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.controller === ctrl && favoriteSpeedHoldState.wasPaused) return true;
        if (clickHoldState && clickHoldState.controller === ctrl && clickHoldState.wasPaused) return true;
        return !!fallbackPaused;
    }
    function reapplyRemainingSpeedHold(ctrl) {
        if (!ctrl || !ctrl.video || !ctrl.video.isConnected) return;
        const candidates = [];
        if (spaceHoldState && spaceHoldState.isHolding2x && spaceHoldState.controller === ctrl) {
            candidates.push({
                startTime: spaceHoldState.startTime || 0,
                targetSpeed: spaceHoldState.targetSpeed,
                hudLabel: "Hold Speed"
            });
        }
        if (superSpeedHoldState && superSpeedHoldState.isHolding && superSpeedHoldState.controller === ctrl) {
            candidates.push({
                startTime: superSpeedHoldState.startTime || 0,
                targetSpeed: superSpeedHoldState.targetSpeed,
                hudLabel: "Speed Preset 2"
            });
        }
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding && favoriteSpeedHoldState.controller === ctrl) {
            candidates.push({
                startTime: favoriteSpeedHoldState.startTime || 0,
                targetSpeed: favoriteSpeedHoldState.targetSpeed,
                hudLabel: "Speed Preset 1"
            });
        }
        if (clickHoldState && clickHoldState.isHolding && clickHoldState.controller === ctrl) {
            candidates.push({
                startTime: clickHoldState.startTime || 0,
                targetSpeed: clickHoldState.targetSpeed,
                hudText: clickHoldState.hudText
            });
        }
        if (!candidates.length) return;
        candidates.sort((a, b) => b.startTime - a.startTime);
        const active = candidates[0];
        if (typeof active.targetSpeed === "number" && active.targetSpeed > 0) {
            ctrl.setSpeed(active.targetSpeed, false, false, false);
            if (active.hudLabel && typeof ctrl.showActualSpeedHUD === "function") {
                ctrl.showActualSpeedHUD(active.hudLabel, active.targetSpeed);
            } else if (active.hudText) {
                ctrl.showHUD(active.hudText);
            }
        }
    }
    function isHoldReversed() {
        return isGlobalKeyReverse;
    }
    function isAnyHoldActive() {
        return !!(isGlobalPointerDown || isGlobalKeyDown || spaceHoldState && spaceHoldState.isHolding2x || superSpeedHoldState && superSpeedHoldState.isHolding || favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding || muteHoldState && muteHoldState.isHolding || clickHoldState && clickHoldState.isHolding || reactivateKeyHoldState && !reactivateKeyHoldState.triggered || frameHoldState && frameHoldState.interval);
    }
    function isActualSpeedHoldActive(ctrl) {
        if (spaceHoldState && spaceHoldState.isHolding2x) {
            if (!ctrl || spaceHoldState.controller === ctrl) return true;
        }
        if (superSpeedHoldState && superSpeedHoldState.isHolding) {
            if (!ctrl || superSpeedHoldState.controller === ctrl) return true;
        }
        if (favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding) {
            if (!ctrl || favoriteSpeedHoldState.controller === ctrl) return true;
        }
        if (clickHoldState && clickHoldState.isHolding) {
            if (!ctrl || clickHoldState.controller === ctrl) return true;
        }
        return false;
    }
    function isSpeedBoostHoldActive(ctrl) {
        if (isActualSpeedHoldActive(ctrl)) return true;
        if (muteHoldState && muteHoldState.isHolding) {
            if (!ctrl || muteHoldState.controller === ctrl) return true;
        }
        return false;
    }
    function onHoldStateReleased() {
        if (typeof activeControllers === "undefined" || !activeControllers) return;
        for (const ctrl of activeControllers.values()) {
            ctrl._isHUDAtLimit = false;
            if (ctrl.hud && ctrl.hud.classList.contains("active") && !ctrl.hud.classList.contains("is-paused")) {
                const svg = ctrl.hud.querySelector(".hud-icon-omni svg");
                if (svg && svg.classList.contains("is-spinning") && !isAnyHoldActive()) {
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
            if (ctrl.auxHud && ctrl.auxHud.classList.contains("active") && !ctrl._auxHudTimer && !(muteHoldState && muteHoldState.isHolding && muteHoldState.controller === ctrl)) {
                ctrl._auxHudTimer = setTimeout(() => {
                    if (ctrl.auxHud) ctrl.auxHud.classList.remove("active");
                    ctrl._auxHudTimer = null;
                }, 650);
            }
        }
        if (fsFallbackHudEl && fsFallbackHudEl.classList.contains("active")) {
            const fbSvg = fsFallbackHudEl.querySelector(".hud-icon-omni svg");
            if (fbSvg && fbSvg.classList.contains("is-spinning")) {
                fbSvg.classList.remove("is-spinning", "reverse");
            }
            if (!fsFallbackHudTimer) {
                fsFallbackHudTimer = setTimeout(() => {
                    if (fsFallbackHudEl) fsFallbackHudEl.classList.remove("active");
                    fsFallbackHudTimer = null;
                    fsFallbackHudPopoverTimer = setTimeout(() => {
                        fsFallbackHudPopoverTimer = null;
                        if (fsFallbackHudEl && !fsFallbackHudEl.classList.contains("active") && fsFallbackHudHost && fsFallbackHudHost.hasAttribute("popover")) {
                            try {
                                if (typeof fsFallbackHudHost.matches === "function" && fsFallbackHudHost.matches(":popover-open") && typeof fsFallbackHudHost.hidePopover === "function") {
                                    fsFallbackHudHost.hidePopover();
                                }
                            } catch (_) {}
                        }
                    }, 280);
                }, 1400);
            }
        }
        const gToast = document.getElementById("gvc-global-action-toast");
        if (gToast && !gToast._gvcHideTimer && !isAnyHoldActive()) {
            gToast._gvcHideTimer = setTimeout(() => {
                gToast.style.opacity = "0";
                gToast._gvcRemoveTimer = setTimeout(() => {
                    try {
                        gToast.remove();
                    } catch (_) {}
                }, 220);
            }, 400);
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
        const isYouTube = hostname === "youtube.com" || hostname.endsWith(".youtube.com") || hostname === "youtube-nocookie.com" || hostname.endsWith(".youtube-nocookie.com");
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
        } catch (_) {}
    }
    function dismissYouTubeSpeedmaster() {
        if (isGloballyPaused || isDomainExcluded()) return;
        const hostname = (window.location.hostname || "").toLowerCase();
        const isYouTube = hostname === "youtube.com" || hostname.endsWith(".youtube.com") || hostname === "youtube-nocookie.com" || hostname.endsWith(".youtube-nocookie.com");
        if (!isYouTube) return;
        try {
            ensureYouTubeSpeedmasterSuppressStyle();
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
    function startClickHold(e) {
        if (!e || e.button !== undefined && e.button !== 0) return;
        if (isGloballyPaused || isDomainExcluded()) return;
        if (!isHoldClickActionActive()) return;
        const action = currentConfig.holdClickAction;
        ensureYouTubeSpeedmasterSuppressStyle();
        if (typeof isInteractiveInputElement === "function" && isInteractiveInputElement(e)) return;
        if (e.target && e.target.classList && e.target.classList.contains("omni-shadow-host")) {
            return;
        }
        if (e.target && typeof e.target.closest === "function") {
            if (e.target.closest(".omni-shadow-host, .omni-controls-bar, .omni-controls-container, .omni-speed-picker, .omni-ctx-menu, .omni-loop-container, .omni-sub-controls, " + 'input, select, textarea, [role="slider"], [role="menuitem"], [role="tab"], ' + ".ytp-chrome-bottom, .ytp-chrome-top, .ytp-progress-bar, .ytp-volume-panel, .vjs-control-bar")) {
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
        const wasPaused = getBaseWasPausedBeforeHold(targetCtrl, targetCtrl.video.paused);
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
            previousSpeed: getBaseSpeedBeforeHold(targetCtrl, currentRate),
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
                if (!isActualSpeedHoldActive(ctrl)) {
                    ctrl.setSpeed(prevSpeed, true, false, false);
                    const seqAfterRestore = ctrl._speedEditSeq || 0;
                    if (wasPaused) {
                        ctrl.video.pause();
                        ctrl.showHUD("Paused", false, true);
                    } else {
                        ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                    }
                    dismissYouTubeSpeedmaster();
                    setTimeout(() => {
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if ((ctrl._speedEditSeq || 0) === seqAfterRestore && !isActualSpeedHoldActive(ctrl)) {
                                if (Math.abs(ctrl.video.playbackRate - prevSpeed) > .01) {
                                    ctrl.setSpeed(prevSpeed, true, false, false);
                                }
                            }
                            dismissYouTubeSpeedmaster();
                        }
                    }, 50);
                } else {
                    reapplyRemainingSpeedHold(ctrl);
                }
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                if (!isForcedFs && !targetCtrl._isPageFullscreen && typeof targetCtrl.hasNativePlayerControls === "function" && targetCtrl.hasNativePlayerControls()) {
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            if (!isForcedFs && !targetCtrl._isPageFullscreen && typeof targetCtrl.hasNativePlayerControls === "function" && targetCtrl.hasNativePlayerControls()) {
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
    let lastObservedUrl = window.location.href;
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
                if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com")) {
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
    let physicalLayoutMap = null;
    let physicalLayoutDetected = null;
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
    function formatShortcutHint(actionId, fallbackCode) {
        const sc = currentConfig.keyboardShortcuts || {};
        let binding = sc[actionId];
        if (binding === undefined) binding = fallbackCode;
        if (Array.isArray(binding)) {
            binding = binding.find(k => typeof k === "string" && k.trim());
        }
        if (!binding || typeof binding !== "string") return "";
        const label = formatKeyDisplay(binding);
        return label ? ` (${label})` : "";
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
            if (typeof releaseAllHoldStates === "function") {
                try {
                    releaseAllHoldStates();
                } catch (_) {}
            }
            if (typeof cancelActiveFeedScroll === "function") {
                try {
                    cancelActiveFeedScroll();
                } catch (_) {}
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
                const portToClose = bgPlayChannel.port1;
                try {
                    portToClose.postMessage({
                        type: "gvc-teardown",
                        enabled: false
                    });
                } catch (_) {}
                setTimeout(() => {
                    try {
                        portToClose.close();
                    } catch (_) {}
                }, 50);
            }
            bgPlayChannel = null;
            bgPlayConnected = false;
            bgPlayInitSent = false;
            bgPlayInitSentAt = 0;
            try {
                if (globalThis.__GVC_BG_BRIDGE__ && typeof globalThis.__GVC_BG_BRIDGE__.teardown === "function") {
                    globalThis.__GVC_BG_BRIDGE__.teardown();
                }
            } catch (_) {}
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
                document.removeEventListener("keydown", handleKeyboardShortcut, true);
                document.removeEventListener("keyup", handleKeyboardKeyUp, true);
                window.removeEventListener("blur", onWindowBlur, true);
                if (typeof onCrossFrameMessage === "function") {
                    window.removeEventListener("message", onCrossFrameMessage, true);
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
                    try {
                        if (window.navigation && typeof window.navigation.removeEventListener === "function") {
                            window.navigation.removeEventListener("navigatesuccess", onSPANavigation);
                        }
                    } catch (_) {}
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
                if (typeof destroyCinemaBackdrop === "function") {
                    destroyCinemaBackdrop();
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
                closeSharedAudioContext(true);
            } catch (e) {}
            return true;
        }
        return false;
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
        const isYouTubeWatch = (host === "youtube.com" || host.endsWith(".youtube.com")) && !path.startsWith("/shorts/") && (!controller || !controller.video || !controller.video.closest || !controller.video.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer"));
        const isInstagramStory = (host === "instagram.com" || host.endsWith(".instagram.com")) && (path.includes("/stories") || path.startsWith("/stories") || controller && controller.video && controller.video.closest && !!controller.video.closest('section._ab37, [aria-label*="Story" i], [aria-label*="Stories" i], [data-story-id], [role="dialog"]'));
        const isFacebookStory = (host === "facebook.com" || host.endsWith(".facebook.com")) && (path.includes("/stories") || path.startsWith("/stories") || controller && controller.video && controller.video.closest && !!controller.video.closest('[aria-label*="Story" i], [aria-label*="Stories" i], [data-pagelet*="Story" i]'));
        const siteRule = getDomainLoopRule();
        if (siteRule === "loop") return true;
        if (siteRule === "unloop") return false;
        if (currentConfig.defaultLoopState === "loop") return true;
        if (currentConfig.defaultLoopState === "unloop") return false;
        if (isYouTubeWatch || isInstagramStory || isFacebookStory) {
            return false;
        }
        return controller && typeof controller.isPlatformDefaultLoop === "function" ? controller.isPlatformDefaultLoop() : false;
    }
    function isVideoLoopingActive(ctrl) {
        if (!ctrl) return false;
        if (ctrl.isLooping) return true;
        if (ctrl.userExplicitlyToggledLoop) return Boolean(ctrl.loopEnabled);
        if (!isAutoScrollShortsActiveForCurrentPage(ctrl)) {
            const domainRule = getDomainLoopRule();
            if (domainRule === "loop") return true;
            if (domainRule === "unloop") return false;
            if (currentConfig.defaultLoopState === "loop") return true;
        }
        return false;
    }
    let lastGlobalAutoScrollNavTimestamp = 0;
    let lastGlobalScrollNavTime = 0;
    function isAutoScrollShortsActiveForCurrentPage(ctrl) {
        if (isGloballyPaused || isDomainExcluded()) return false;
        if (!currentConfig.autoScrollShorts) return false;
        const host = (window.location.hostname || "").toLowerCase();
        const path = (window.location.pathname || "").toLowerCase();
        const cleanUrl = (window.location.href || "").split(/[?#]/)[0].toLowerCase();
        const list = Array.isArray(currentConfig.autoScrollShortsCustom) ? currentConfig.autoScrollShortsCustom : [ "youtube.com/shorts/", "instagram.com/reels/", "facebook.com/reel/" ];
        for (const pattern of list) {
            if (!pattern) continue;
            const p = pattern.trim().toLowerCase();
            if (!p) continue;
            if (p.includes("youtube.com/shorts") && (host === "youtube.com" || host.endsWith(".youtube.com"))) {
                if (path.includes("/shorts/") || path.startsWith("/shorts/")) return true;
                if (ctrl && ctrl.video && ctrl.video.closest && ctrl.video.closest("ytd-shorts, #shorts-player, [is-shorts], ytd-reel-video-renderer, ytd-reel-item-renderer")) {
                    return true;
                }
            }
            if (p.includes("instagram.com/reel") && (host === "instagram.com" || host.endsWith(".instagram.com"))) {
                if (path.includes("/reels/") || path.includes("/reel/") || path.startsWith("/reels") || path.startsWith("/reel")) {
                    return true;
                }
            }
            if (p.includes("facebook.com/reel") && (host === "facebook.com" || host.endsWith(".facebook.com"))) {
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
            (async () => {
                try {
                    if (cleanupIfInvalidated()) {
                        resolve(currentConfig);
                        return;
                    }
                    cachedSyncConfig = null;
                    cachedLocalConfig = null;
                    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
                        try {
                            const syncRes = await new Promise(r => {
                                chrome.storage.sync.get("config", res => {
                                    if (chrome.runtime && chrome.runtime.lastError) {
                                        r({});
                                        return;
                                    }
                                    r(res || {});
                                });
                            });
                            if (syncRes && syncRes.config && typeof syncRes.config === "object") {
                                cachedSyncConfig = {
                                    ...syncRes.config
                                };
                            }
                        } catch (e) {}
                    }
                    let saved = cachedSyncConfig ? {
                        ...cachedSyncConfig
                    } : {};
                    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
                        try {
                            const localRes = await new Promise(r => {
                                chrome.storage.local.get("config", res => {
                                    if (chrome.runtime && chrome.runtime.lastError) {
                                        r({});
                                        return;
                                    }
                                    r(res || {});
                                });
                            });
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
                    if (cleanupIfInvalidated()) {
                        resolve(currentConfig);
                        return;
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
                                const byteLen = (new TextEncoder).encode(JSON.stringify({
                                    config: initialCfg
                                })).length;
                                if (byteLen <= 8100 && chrome.storage.sync) {
                                    try {
                                        await chrome.storage.sync.set({
                                            config: initialCfg
                                        });
                                        cachedSyncConfig = Object.assign({}, initialCfg);
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.remove("config").catch(() => {});
                                            cachedLocalConfig = null;
                                        }
                                    } catch (_) {
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.set({
                                                config: initialCfg
                                            });
                                            cachedLocalConfig = Object.assign({}, initialCfg);
                                        }
                                    }
                                } else if (chrome.storage.local) {
                                    await chrome.storage.local.set({
                                        config: initialCfg
                                    });
                                    cachedLocalConfig = Object.assign({}, initialCfg);
                                }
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
                        currentConfig.keyboardShortcuts.forceFullscreen = "Shift+KeyF";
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
                        try {
                            if (!cleanupIfInvalidated()) {
                                const migratedCfg = {
                                    ...DEFAULT_CONFIG,
                                    ...saved
                                };
                                const byteLen = (new TextEncoder).encode(JSON.stringify({
                                    config: migratedCfg
                                })).length;
                                if (byteLen <= 8100 && chrome.storage.sync) {
                                    try {
                                        await chrome.storage.sync.set({
                                            config: migratedCfg
                                        });
                                        cachedSyncConfig = Object.assign({}, migratedCfg);
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.remove("config").catch(() => {});
                                            cachedLocalConfig = null;
                                        }
                                    } catch (_) {
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.set({
                                                config: migratedCfg
                                            });
                                            cachedLocalConfig = Object.assign({}, migratedCfg);
                                        }
                                    }
                                } else if (chrome.storage.local) {
                                    await chrome.storage.local.set({
                                        config: migratedCfg
                                    });
                                    cachedLocalConfig = Object.assign({}, migratedCfg);
                                }
                            }
                        } catch (e) {}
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
                } catch (e) {
                    cleanupIfInvalidated();
                    resolve(currentConfig);
                }
            })();
        });
    }
    try {
        if (isExtensionValid()) {
            chrome.storage.onChanged.addListener((changes, area) => {
                if (cleanupIfInvalidated()) return;
                if ((area === "sync" || area === "local") && changes.config) {
                    const incoming = changes.config.newValue && typeof changes.config.newValue === "object" ? {
                        ...changes.config.newValue
                    } : null;
                    if (area === "sync") {
                        cachedSyncConfig = incoming;
                        if (incoming && cachedLocalConfig) {
                            cachedLocalConfig = null;
                        }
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
                        currentConfig.keyboardShortcuts.forceFullscreen = "Shift+KeyF";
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
                    if (wasDeactivated && !isGloballyPaused && typeof scanVideos === "function") {
                        scanVideos();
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
        const wasPaused = isGloballyPaused;
        isTabPaused = !!paused;
        const shouldPause = isTabPaused || isDomainExcluded();
        isGloballyPaused = shouldPause;
        if (shouldPause) {
            if (!wasPaused) deactivatedWithoutReload = true;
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
        const needsCrossFramePause = currentConfig.focusModeScope === "allTabs" || window !== window.top || knownVideoIframes.size > 0;
        if (needsCrossFramePause) {
            try {
                if (isExtensionValid() && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        type: "pauseOtherTabsVideos",
                        scope: currentConfig.focusModeScope,
                        excludeFrameToken: frameSessionToken
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                }
            } catch (e) {}
        }
    }
    let fsFallbackHudHost = null;
    let fsFallbackHudShadow = null;
    let fsFallbackHudEl = null;
    let fsFallbackHudTimer = null;
    let fsFallbackHudPopoverTimer = null;
    let fsFallbackHudAngle = 0;
    function hideFullscreenFallbackHUD() {
        if (fsFallbackHudTimer) {
            clearTimeout(fsFallbackHudTimer);
            fsFallbackHudTimer = null;
        }
        if (fsFallbackHudPopoverTimer) {
            clearTimeout(fsFallbackHudPopoverTimer);
            fsFallbackHudPopoverTimer = null;
        }
        if (fsFallbackHudEl) {
            fsFallbackHudEl.classList.remove("active");
        }
        if (fsFallbackHudHost && fsFallbackHudHost.hasAttribute("popover")) {
            try {
                if (typeof fsFallbackHudHost.matches === "function" && fsFallbackHudHost.matches(":popover-open") && typeof fsFallbackHudHost.hidePopover === "function") {
                    fsFallbackHudHost.hidePopover();
                }
            } catch (_) {}
            try {
                fsFallbackHudHost.removeAttribute("popover");
            } catch (_) {}
        }
    }
    function showFullscreenFallbackHUD(hudLabel, fsEl, options = null) {
        if (currentConfig.showHotkeyHUD === false) return;
        try {
            ensureGlobalOmniHostStyle();
            if (!fsFallbackHudHost) {
                fsFallbackHudHost = document.createElement("div");
                fsFallbackHudHost.className = "omni-shadow-host omni-fs-fallback-hud-host" + (isCursorCurrentlyHidden ? " omni-cursor-hidden" : "");
                fsFallbackHudHost.style.setProperty("position", "fixed", "important");
                fsFallbackHudHost.style.setProperty("top", "0", "important");
                fsFallbackHudHost.style.setProperty("left", "0", "important");
                fsFallbackHudHost.style.setProperty("width", "0", "important");
                fsFallbackHudHost.style.setProperty("height", "0", "important");
                fsFallbackHudHost.style.setProperty("z-index", "2147483647", "important");
                fsFallbackHudHost.style.setProperty("pointer-events", "none", "important");
                fsFallbackHudHost.style.setProperty("display", "block", "important");
                fsFallbackHudShadow = fsFallbackHudHost.attachShadow({
                    mode: "closed"
                });
                const style = document.createElement("style");
                style.textContent = OMNI_CSS;
                fsFallbackHudShadow.appendChild(style);
                fsFallbackHudEl = document.createElement("div");
                fsFallbackHudEl.className = "omni-hud" + (currentConfig.glowEnabled === false ? " no-glow" : "");
                buildHudContents(fsFallbackHudEl);
                fsFallbackHudShadow.appendChild(fsFallbackHudEl);
            }
            const nonContainerTags = new Set([ "VIDEO", "IFRAME", "OBJECT", "EMBED", "CANVAS", "IMG", "SVG" ]);
            let targetParent = document.body || document.documentElement;
            let needsTopLayer = false;
            if (fsEl) {
                if (fsEl.shadowRoot && fsEl.shadowRoot.mode === "open") {
                    targetParent = fsEl.shadowRoot;
                    ensureGlobalOmniHostStyle(targetParent);
                } else if (fsEl === document.documentElement && document.body) {
                    targetParent = document.body;
                } else if (fsEl.tagName && nonContainerTags.has(fsEl.tagName.toUpperCase())) {
                    targetParent = document.body || document.documentElement;
                    needsTopLayer = true;
                } else {
                    targetParent = fsEl;
                }
            }
            if (targetParent && fsFallbackHudHost.parentNode !== targetParent) {
                targetParent.appendChild(fsFallbackHudHost);
            }
            if (needsTopLayer && typeof fsFallbackHudHost.showPopover === "function") {
                try {
                    if (!fsFallbackHudHost.hasAttribute("popover")) {
                        fsFallbackHudHost.setAttribute("popover", "manual");
                    }
                    const isOpen = typeof fsFallbackHudHost.matches === "function" && fsFallbackHudHost.matches(":popover-open");
                    if (!isOpen) fsFallbackHudHost.showPopover();
                } catch (_) {}
            } else if (fsFallbackHudHost.hasAttribute("popover")) {
                try {
                    if (typeof fsFallbackHudHost.matches === "function" && fsFallbackHudHost.matches(":popover-open") && typeof fsFallbackHudHost.hidePopover === "function") {
                        fsFallbackHudHost.hidePopover();
                    }
                } catch (_) {}
                try {
                    fsFallbackHudHost.removeAttribute("popover");
                } catch (_) {}
            }
            const themePreset = currentConfig.theme && currentConfig.theme !== "custom" && THEME_PRESETS[currentConfig.theme] ? THEME_PRESETS[currentConfig.theme] : null;
            const rawActiveCol = themePreset ? themePreset.activeColor : currentConfig.activeColor;
            const activeCol = typeof rawActiveCol === "string" && /^#[0-9a-f]{3,8}$/i.test(rawActiveCol.trim()) ? rawActiveCol.trim() : THEME_PRESETS.monochrome.activeColor;
            fsFallbackHudHost.style.setProperty("--omni-active-color", activeCol);
            fsFallbackHudHost.style.setProperty("--omni-opacity", currentConfig.opacity !== undefined ? currentConfig.opacity : .9);
            fsFallbackHudEl.classList.toggle("no-glow", currentConfig.glowEnabled === false);
            fsFallbackHudEl.classList.remove("is-center-icon", "is-paused", "is-muted", "is-unmuted", "is-skip-hud", "is-skip-forward", "is-skip-backward");
            fsFallbackHudEl.style.setProperty("--omni-hud-scale", "1");
            fsFallbackHudEl.style.display = "";
            fsFallbackHudEl.style.visibility = "";
            fsFallbackHudEl.style.left = "50%";
            fsFallbackHudEl.style.top = "24px";
            const hudText = fsFallbackHudEl.querySelector(".hud-text");
            if (hudText) hudText.textContent = hudLabel;
            const fbIconSvg = fsFallbackHudEl.querySelector(".hud-icon-omni svg");
            if (fbIconSvg) {
                fbIconSvg.classList.remove("reverse", "is-landing");
                if (options && options.spin && options.persistWhileHolding) {
                    fbIconSvg.classList.add("is-spinning");
                } else {
                    fbIconSvg.classList.remove("is-spinning");
                    if (options && options.spin) {
                        fsFallbackHudAngle += options.reverse ? -120 : 120;
                        fbIconSvg.style.transform = `rotate(${fsFallbackHudAngle}deg)`;
                    }
                }
            }
            fsFallbackHudEl.classList.add("active");
            if (fsFallbackHudTimer) {
                clearTimeout(fsFallbackHudTimer);
                fsFallbackHudTimer = null;
            }
            if (fsFallbackHudPopoverTimer) {
                clearTimeout(fsFallbackHudPopoverTimer);
                fsFallbackHudPopoverTimer = null;
            }
            if (!(options && options.persistWhileHolding)) {
                fsFallbackHudTimer = setTimeout(() => {
                    if (fsFallbackHudEl) fsFallbackHudEl.classList.remove("active");
                    fsFallbackHudTimer = null;
                    fsFallbackHudPopoverTimer = setTimeout(() => {
                        fsFallbackHudPopoverTimer = null;
                        if (fsFallbackHudEl && !fsFallbackHudEl.classList.contains("active") && fsFallbackHudHost && fsFallbackHudHost.hasAttribute("popover")) {
                            try {
                                if (typeof fsFallbackHudHost.matches === "function" && fsFallbackHudHost.matches(":popover-open") && typeof fsFallbackHudHost.hidePopover === "function") {
                                    fsFallbackHudHost.hidePopover();
                                }
                            } catch (_) {}
                        }
                    }, 280);
                }, 1400);
            }
        } catch (_) {}
    }
    function showGlobalActionHUD(hudLabel, preferredCtrl = null, options = null) {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
        const isNestedTopFs = window !== window.top && !!topFrameNativeFullscreen;
        const isCtrlInFs = c => Boolean(c && c.video && c.video.isConnected && typeof c.showHUD === "function" && (!c._isAmbientClone || c._isPageFullscreen) && (c._isPageFullscreen || c.video.classList && c.video.classList.contains("gvc-page-fullscreen-video") || isNestedTopFs || typeof isVideoInFullscreen === "function" && isVideoInFullscreen(c.video, fsEl)));
        let fsCtrl = null;
        if (isCtrlInFs(preferredCtrl)) {
            fsCtrl = preferredCtrl;
        } else {
            const activeTarget = typeof getActiveTargetController === "function" ? getActiveTargetController() : null;
            if (isCtrlInFs(activeTarget)) {
                fsCtrl = activeTarget;
            } else if (isCtrlInFs(activeHoveredCtrl)) {
                fsCtrl = activeHoveredCtrl;
            } else {
                for (const ctrl of activeControllers.values()) {
                    if (isCtrlInFs(ctrl)) {
                        fsCtrl = ctrl;
                        break;
                    }
                }
            }
        }
        const inFullscreen = Boolean(fsEl || isNestedTopFs || fsCtrl || typeof isAnyFullscreenActive === "function" && isAnyFullscreenActive());
        if (inFullscreen) {
            const staleToast = document.getElementById("gvc-global-action-toast");
            if (staleToast) {
                try {
                    staleToast.remove();
                } catch (_) {}
            }
            if (fsCtrl) {
                hideFullscreenFallbackHUD();
                if (typeof fsCtrl.attachHost === "function") {
                    fsCtrl.attachHost();
                }
                const shouldSpin = Boolean(options && options.spin);
                const isReverseSpin = Boolean(options && options.reverse);
                fsCtrl.showHUD(hudLabel, isReverseSpin, !shouldSpin);
                if (options && options.persistWhileHolding && fsCtrl.hudTimer) {
                    clearTimeout(fsCtrl.hudTimer);
                    fsCtrl.hudTimer = null;
                }
            } else {
                showFullscreenFallbackHUD(hudLabel, fsEl, options);
            }
        } else if (currentConfig.showHotkeyHUD !== false && document.body) {
            hideFullscreenFallbackHUD();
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
                if (toast._gvcHideTimer) {
                    clearTimeout(toast._gvcHideTimer);
                    toast._gvcHideTimer = null;
                }
                if (toast._gvcRemoveTimer) {
                    clearTimeout(toast._gvcRemoveTimer);
                    toast._gvcRemoveTimer = null;
                }
                if (!(options && options.persistWhileHolding)) {
                    toast._gvcHideTimer = setTimeout(() => {
                        toast.style.opacity = "0";
                        toast._gvcRemoveTimer = setTimeout(() => {
                            try {
                                toast.remove();
                            } catch (_) {}
                        }, 220);
                    }, 1300);
                }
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
        showGlobalActionHUD(nowActive ? "Extension Activated" : "Extension Deactivated", initiatingCtrl, {
            spin: true,
            reverse: !nowActive
        });
        return nowActive;
    }
    try {
        if (isExtensionValid()) {
            chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
                if (cleanupIfInvalidated()) return;
                if (!msg) return;
                if (msg.type === "gvc_top_frame_fullscreen") {
                    if (window !== window.top) {
                        topFrameNativeFullscreen = !!msg.active;
                    }
                    return false;
                }
                if (msg.type === "gvc_exit_top_fullscreen") {
                    if (window === window.top) {
                        const activeTopFs = document.fullscreenElement || document.webkitFullscreenElement;
                        if (activeTopFs) {
                            try {
                                if (document.exitFullscreen) document.exitFullscreen().catch(() => {}); else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
                            } catch (e) {}
                        }
                    }
                    return false;
                }
                if (msg.type === "muteAllVideosInFrame") {
                    const allowExcluded = currentConfig.muteAllIncludeExcluded !== undefined ? currentConfig.muteAllIncludeExcluded === true : currentConfig.globalActionsIncludeExcluded === true;
                    if (!isTabPaused && !isDomainExcluded() || allowExcluded) {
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
                                if (bgPlayChannel && bgPlayChannel.port1) {
                                    bgPlayChannel.port1.postMessage({
                                        type: "mute-all-audio"
                                    });
                                }
                            } catch (e) {}
                        } catch (e) {}
                    }
                    if (typeof sendResponse === "function") sendResponse({
                        status: "ok"
                    });
                    return;
                } else if (msg.type === "pauseAllVideosInFrame") {
                    if (msg.excludeFrameToken && msg.excludeFrameToken === frameSessionToken) return false;
                    const allowExcluded = currentConfig.pauseAllIncludeExcluded !== undefined ? currentConfig.pauseAllIncludeExcluded === true : currentConfig.globalActionsIncludeExcluded === true;
                    if (!isTabPaused && !isDomainExcluded() || allowExcluded) {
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
                        const pausedTargets = new Map;
                        activeControllers.forEach(ctrl => {
                            if (ctrl && ctrl.video && ctrl.video.isConnected && !ctrl.video.paused) {
                                try {
                                    ctrl._userRequestedPause = true;
                                    ctrl._lastUserPauseAt = Date.now();
                                    bypassAndPause(ctrl.video);
                                    ctrl.updateState();
                                    pausedTargets.set(ctrl.video, ctrl);
                                } catch (e) {}
                            }
                        });
                        try {
                            const allVids = findAllVideos(document);
                            for (const v of allVids) {
                                if (v && v.isConnected && !v.paused) {
                                    bypassAndPause(v);
                                    if (!pausedTargets.has(v)) pausedTargets.set(v, activeControllers.get(v) || null);
                                }
                            }
                            if (currentConfig.pauseAllIncludeAudio === true) {
                                const allAudios = findAllAudios(document);
                                for (const a of allAudios) {
                                    if (a && a.isConnected && !a.paused) {
                                        bypassAndPause(a);
                                        if (!pausedTargets.has(a)) pausedTargets.set(a, null);
                                    }
                                }
                                try {
                                    if (bgPlayChannel && bgPlayChannel.port1) {
                                        bgPlayChannel.port1.postMessage({
                                            type: "pause-all-audio"
                                        });
                                    }
                                } catch (e) {}
                            }
                        } catch (e) {}
                        if (pausedTargets.size > 0) {
                            if (typeof window.__gvcCancelPauseAllWatch === "function") {
                                window.__gvcCancelPauseAllWatch();
                            }
                            let watchCancelled = false;
                            let t1 = null;
                            let t2 = null;
                            const cleanupWatch = () => {
                                watchCancelled = true;
                                if (t1) {
                                    clearTimeout(t1);
                                    t1 = null;
                                }
                                if (t2) {
                                    clearTimeout(t2);
                                    t2 = null;
                                }
                                window.removeEventListener("pointerdown", cleanupWatch, true);
                                window.removeEventListener("keydown", cleanupWatch, true);
                                if (window.__gvcCancelPauseAllWatch === cleanupWatch) {
                                    delete window.__gvcCancelPauseAllWatch;
                                }
                            };
                            window.__gvcCancelPauseAllWatch = cleanupWatch;
                            window.addEventListener("pointerdown", cleanupWatch, true);
                            window.addEventListener("keydown", cleanupWatch, true);
                            t1 = setTimeout(() => {
                                t1 = null;
                                if (watchCancelled) return;
                                const stubborn = [];
                                pausedTargets.forEach((ctrl, media) => {
                                    if (!media || !media.isConnected || media.paused) return;
                                    if (ctrl && ctrl._userRequestedPause === false) return;
                                    if (ctrl) ctrl._userRequestedPause = true;
                                    bypassAndPause(media);
                                    if (ctrl) {
                                        try {
                                            ctrl.updateState();
                                        } catch (e) {}
                                    }
                                    stubborn.push([ media, ctrl ]);
                                });
                                if (stubborn.length === 0) {
                                    cleanupWatch();
                                    return;
                                }
                                t2 = setTimeout(() => {
                                    t2 = null;
                                    if (watchCancelled) return;
                                    for (const [media, ctrl] of stubborn) {
                                        if (!media || !media.isConnected || media.paused) continue;
                                        if (ctrl && ctrl._userRequestedPause === false) continue;
                                        try {
                                            media.muted = true;
                                            if (ctrl) ctrl.updateState();
                                        } catch (e) {}
                                    }
                                    cleanupWatch();
                                }, 350);
                            }, 350);
                        }
                    }
                    if (typeof sendResponse === "function") sendResponse({
                        status: "ok"
                    });
                    return;
                } else if (msg.type === "queryVideoPresence") {
                    const isInactive = isGloballyPaused || isDomainExcluded();
                    const count = isInactive ? 0 : activeControllers.size;
                    const isTop = window === window.top;
                    let childVideoCount = 0;
                    if (isTop && !isInactive && knownVideoIframes.size > 0) {
                        for (const ifr of knownVideoIframes) {
                            if (ifr && ifr.isConnected) childVideoCount++; else knownVideoIframes.delete(ifr);
                        }
                    }
                    if (!isTop && count > 0) {
                        reportVideoPresence(true);
                    }
                    const totalCount = count + childVideoCount;
                    if (isTop || count > 0) {
                        sendResponse({
                            hasVideo: totalCount > 0,
                            videoCount: count,
                            childVideoCount: childVideoCount,
                            totalCount: totalCount,
                            isTopFrame: isTop
                        });
                        return true;
                    }
                    return false;
                } else if (msg.type === "gvc_child_presence_ipc") {
                    const ifr = typeof msg.childFrameId === "number" ? frameIdToIframe.get(msg.childFrameId) : null;
                    if (ifr && ifr.isConnected) {
                        if (msg.hasVideo) {
                            knownVideoIframes.add(ifr);
                        } else {
                            knownVideoIframes.delete(ifr);
                            if (lastHoveredVideoIframe === ifr) lastHoveredVideoIframe = null;
                        }
                        if (window !== window.top) notifyParentOfVideoPresence();
                    }
                    return false;
                } else if (msg.type === "gvc_child_hover_ipc") {
                    const ifr = typeof msg.childFrameId === "number" ? frameIdToIframe.get(msg.childFrameId) : null;
                    if (ifr && ifr.isConnected) {
                        knownVideoIframes.add(ifr);
                        lastHoveredVideoIframe = ifr;
                        if (window !== window.top) notifyParentOfHover();
                    }
                    return false;
                } else if (msg.type === "gvc_forward_shortcut_ipc") {
                    if (cleanupIfInvalidated()) return false;
                    if (isGloballyPaused || isDomainExcluded()) return false;
                    const fwdAction = msg.action;
                    if (!fwdAction || !ALLOWED_CROSS_FRAME_ACTIONS.has(fwdAction)) return false;
                    const hoveredChildIframe = !activeHoveredCtrl && lastHoveredVideoIframe && lastHoveredVideoIframe.isConnected && knownVideoIframes.has(lastHoveredVideoIframe) ? lastHoveredVideoIframe : null;
                    if (hoveredChildIframe) {
                        forwardShortcutToChildIframe(hoveredChildIframe, {
                            action: fwdAction,
                            code: msg.code || "",
                            repeat: !!msg.repeat,
                            isKeyUp: false
                        });
                        return false;
                    }
                    let target = getActiveTargetController();
                    if (!target || !target.video || !target.video.isConnected) {
                        scanVideos();
                        target = getActiveTargetController();
                    }
                    if (!target || !target.video) {
                        const childIframe = findTargetVideoIframe();
                        if (childIframe) {
                            forwardShortcutToChildIframe(childIframe, {
                                action: fwdAction,
                                code: msg.code || "",
                                repeat: !!msg.repeat,
                                isKeyUp: false
                            });
                            return false;
                        }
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
                            code: msg.code || "",
                            repeat: !!msg.repeat,
                            isTrusted: false,
                            isForwarded: true,
                            stopPropagation: () => {},
                            preventDefault: () => {}
                        }, msg.code || "");
                    }
                    return false;
                } else if (msg.type === "gvc_forward_shortcut_keyup_ipc") {
                    if (cleanupIfInvalidated()) return false;
                    if (msg.releaseAll) {
                        releaseAllHoldStates();
                        return false;
                    }
                    const upCode = typeof msg.code === "string" ? msg.code : "";
                    const fwdChild = upCode && forwardedShortcutTargets.get(upCode) || (knownVideoIframes.size > 0 ? findTargetVideoIframe() : null);
                    if (upCode) forwardedShortcutTargets.delete(upCode);
                    if (fwdChild && fwdChild.isConnected) {
                        forwardShortcutToChildIframe(fwdChild, {
                            code: upCode,
                            isKeyUp: true
                        });
                    }
                    handleKeyboardKeyUp({
                        code: upCode,
                        isTrusted: false,
                        isForwarded: true,
                        stopPropagation: () => {},
                        preventDefault: () => {}
                    });
                    return false;
                } else if (msg.type === "gvc_child_hud_osd") {
                    if (window === window.top && typeof msg.text === "string" && msg.text.length <= 64) {
                        const targetFid = typeof msg.topChildFrameId === "number" ? msg.topChildFrameId : msg.childFrameId;
                        const ifr = typeof targetFid === "number" ? frameIdToIframe.get(targetFid) : null;
                        if (ifr && ifr.isConnected) {
                            showTopFrameHUDForIframe(ifr, msg.text, !!msg.isReverse, !!msg.stopSpin);
                        }
                    }
                    return false;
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
                    const wasPaused = isGloballyPaused;
                    const isExc = isDomainExcluded();
                    const shouldPause = isExc || isTabPaused;
                    if (!shouldPause) {
                        isGloballyPaused = false;
                        deactivatedWithoutReload = false;
                        scanVideos();
                        ensureYouTubeSpeedmasterSuppressStyle();
                    } else {
                        isGloballyPaused = true;
                        if (!wasPaused) deactivatedWithoutReload = true;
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
                return false;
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
    class VideoController {
        constructor(video) {
            this.video = video;
            this.isDragging = false;
            this._isSliderDragging = false;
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
            this._triAngle = 0;
            this._triHoverApplied = false;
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
            this._userExplicitlyToggledPlay = false;
            this._hasAppliedInitialPlayState = false;
            this._lastVideoSrc = this.video.currentSrc || this.video.src || "";
            this.loopEnabled = false;
            this.init();
        }
        init() {
            ensureGlobalOmniHostStyle();
            this.host = document.createElement("div");
            this.host.className = "omni-shadow-host" + (isCursorCurrentlyHidden ? " omni-cursor-hidden" : "");
            this.applyHostStyles();
            this.shadow = this.host.attachShadow({
                mode: "closed"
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
            this.minBubble.setAttribute("role", "button");
            this.minBubble.setAttribute("tabindex", "0");
            this.minBubble.setAttribute("aria-label", "Video Controller");
            setSvgIcon(this.minBubble, ICONS.omni);
            this.minBubble.title = "Universal Video Controller";
            this.loopBar = document.createElement("div");
            this.loopBar.className = "omni-loop-bar collapsed";
            this.loopBar.innerHTML = `\n        <label class="omni-loop-switch" title="Toggle Loop">\n          <input type="checkbox" class="omni-loop-toggle" aria-label="Toggle Loop" />\n          <span class="omni-loop-slider"></span>\n        </label>\n        <span class="omni-loop-label">Start</span>\n        <span class="omni-loop-group">\n          <span class="omni-loop-d-wrap"><input type="number" class="omni-loop-input omni-loop-start-d" min="0" max="999" value="0" aria-label="Start days" /><span class="omni-loop-unit">d</span></span>\n          <span class="omni-loop-h-wrap"><input type="number" class="omni-loop-input omni-loop-start-h" min="0" max="99" value="0" aria-label="Start hours" /><span class="omni-loop-unit">h</span></span>\n          <span class="omni-loop-m-wrap"><input type="number" class="omni-loop-input omni-loop-start-m" min="0" max="999" value="0" aria-label="Start minutes" /><span class="omni-loop-unit">m</span></span>\n          <input type="number" class="omni-loop-input omni-loop-start-s" min="0" max="59" value="00" aria-label="Start seconds" /><span class="omni-loop-unit">s</span>\n        </span>\n        <span class="omni-loop-label" style="margin-left: 6px;">End</span>\n        <span class="omni-loop-group">\n          <span class="omni-loop-d-wrap"><input type="number" class="omni-loop-input omni-loop-end-d" min="0" max="999" value="0" aria-label="End days" /><span class="omni-loop-unit">d</span></span>\n          <span class="omni-loop-h-wrap"><input type="number" class="omni-loop-input omni-loop-end-h" min="0" max="99" value="0" aria-label="End hours" /><span class="omni-loop-unit">h</span></span>\n          <span class="omni-loop-m-wrap"><input type="number" class="omni-loop-input omni-loop-end-m" min="0" max="999" value="0" aria-label="End minutes" /><span class="omni-loop-unit">m</span></span>\n          <input type="number" class="omni-loop-input omni-loop-end-s" min="0" max="59" value="00" aria-label="End seconds" /><span class="omni-loop-unit">s</span>\n        </span>\n      `;
            this.startDInput = this.loopBar.querySelector(".omni-loop-start-d");
            this.startHInput = this.loopBar.querySelector(".omni-loop-start-h");
            this.startMInput = this.loopBar.querySelector(".omni-loop-start-m");
            this.startSInput = this.loopBar.querySelector(".omni-loop-start-s");
            this.endDInput = this.loopBar.querySelector(".omni-loop-end-d");
            this.endHInput = this.loopBar.querySelector(".omni-loop-end-h");
            this.endMInput = this.loopBar.querySelector(".omni-loop-end-m");
            this.endSInput = this.loopBar.querySelector(".omni-loop-end-s");
            this.loopToggle = this.loopBar.querySelector(".omni-loop-toggle");
            if (this.loopToggle) {
                this.loopToggle.checked = this.isLoopActive();
            }
            this.resetLoopInputs();
            this.speedBar = document.createElement("div");
            this.speedBar.className = "omni-speed-bar collapsed";
            this.speedBar.innerHTML = `\n        <div class="omni-speed-presets">\n          <button type="button" class="omni-preset-btn omni-preset-normal" title="Normal Speed (1.0x)">1.0x</button>\n          <button type="button" class="omni-preset-btn omni-preset-fav" title="Speed Preset 1">P1</button>\n          <button type="button" class="omni-preset-btn omni-preset-super" title="Speed Preset 2">P2</button>\n          <button type="button" class="omni-preset-btn omni-preset-boost" title="Hold Speed">Hold</button>\n        </div>\n        <input type="range" class="omni-speed-slider" min="0.1" max="16.0" step="0.05" value="1.0" title="Playback Speed" aria-label="Playback Speed" />\n        <span class="omni-speed-readout">1.00x</span>\n      `;
            this.speedSlider = this.speedBar.querySelector(".omni-speed-slider");
            if (this.speedSlider) {
                const maxSpd = Math.max(2, Math.min(16, Number(currentConfig.maxSpeed) || 4));
                this.speedSlider.max = String(maxSpd);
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
            this.volumeBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Mute">\n          <input type="checkbox" class="omni-volume-toggle" aria-label="Toggle Mute" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider" min="0" max="100" step="1" value="100" title="Volume" aria-label="Volume" />\n        <span class="omni-volume-readout">100%</span>\n      `;
            this.volumeSlider = this.volumeBar.querySelector(".omni-volume-slider");
            if (this.volumeSlider) this.volumeSlider.max = String(maxVolPct);
            this.volumeReadout = this.volumeBar.querySelector(".omni-volume-readout");
            this.volumeToggle = this.volumeBar.querySelector(".omni-volume-toggle");
            if (this.volumeToggle && this.volumeToggle.parentElement) {
                this.volumeToggle.parentElement.title = `Toggle Mute${formatShortcutHint("toggleMute", "KeyM")}`;
            }
            this.contrastBar = document.createElement("div");
            this.contrastBar.className = "omni-volume-bar omni-contrast-bar collapsed";
            this.contrastBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Contrast">\n          <input type="checkbox" class="omni-contrast-toggle" aria-label="Toggle Contrast" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-contrast-slider" min="50" max="200" step="5" value="125" title="Contrast" aria-label="Contrast" />\n        <button type="button" class="omni-volume-readout omni-contrast-readout" title="Reset to 100%" aria-label="Reset contrast to 100%">125%</button>\n      `;
            this.contrastSlider = this.contrastBar.querySelector(".omni-contrast-slider");
            this.contrastReadout = this.contrastBar.querySelector(".omni-contrast-readout");
            this.contrastToggle = this.contrastBar.querySelector(".omni-contrast-toggle");
            this.brightnessBar = document.createElement("div");
            this.brightnessBar.className = "omni-volume-bar omni-brightness-bar collapsed";
            this.brightnessBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Brightness">\n          <input type="checkbox" class="omni-brightness-toggle" aria-label="Toggle Brightness" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-brightness-slider" min="50" max="200" step="5" value="125" title="Brightness" aria-label="Brightness" />\n        <button type="button" class="omni-volume-readout omni-brightness-readout" title="Reset to 100%" aria-label="Reset brightness to 100%">125%</button>\n      `;
            this.brightnessSlider = this.brightnessBar.querySelector(".omni-brightness-slider");
            this.brightnessReadout = this.brightnessBar.querySelector(".omni-brightness-readout");
            this.brightnessToggle = this.brightnessBar.querySelector(".omni-brightness-toggle");
            this.cinemaBar = document.createElement("div");
            this.cinemaBar.className = "omni-volume-bar omni-cinema-bar collapsed";
            this.cinemaBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Cinema Mode">\n          <input type="checkbox" class="omni-cinema-toggle" aria-label="Toggle Cinema Mode" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-cinema-slider" min="20" max="95" step="5" value="85" title="Backdrop Dimming" aria-label="Backdrop Dimming" />\n        <button type="button" class="omni-volume-readout omni-cinema-readout" title="Reset to 85%" aria-label="Reset dimming to 85%">85%</button>\n      `;
            this.cinemaSlider = this.cinemaBar.querySelector(".omni-cinema-slider");
            this.cinemaReadout = this.cinemaBar.querySelector(".omni-cinema-readout");
            this.cinemaToggle = this.cinemaBar.querySelector(".omni-cinema-toggle");
            this.rotateBar = document.createElement("div");
            this.rotateBar.className = "omni-volume-bar omni-rotate-bar collapsed";
            this.rotateBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Rotate">\n          <input type="checkbox" class="omni-rotate-toggle" aria-label="Toggle Rotate" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <div class="omni-speed-presets">\n          <button type="button" class="omni-preset-btn omni-rotate-90" title="Rotate +90°">90°</button>\n          <button type="button" class="omni-preset-btn omni-rotate-180" title="Rotate +180°">180°</button>\n        </div>\n        <input type="range" class="omni-volume-slider omni-rotate-slider" min="0" max="360" step="1" value="0" title="Rotation Angle (0°–360°)" aria-label="Rotation Angle" />\n        <button type="button" class="omni-volume-readout omni-rotate-readout" title="Reset to 0°" aria-label="Reset rotation to 0°">0°</button>\n      `;
            this.rotateToggle = this.rotateBar.querySelector(".omni-rotate-toggle");
            this.rotate90Btn = this.rotateBar.querySelector(".omni-rotate-90");
            this.rotate180Btn = this.rotateBar.querySelector(".omni-rotate-180");
            this.rotateSlider = this.rotateBar.querySelector(".omni-rotate-slider");
            this.rotateReadout = this.rotateBar.querySelector(".omni-rotate-readout");
            this.zoomBar = document.createElement("div");
            this.zoomBar.className = "omni-volume-bar omni-zoom-bar collapsed";
            this.zoomBar.innerHTML = `\n        <label class="omni-volume-switch" title="Toggle Zoom">\n          <input type="checkbox" class="omni-zoom-toggle" aria-label="Toggle Zoom" />\n          <span class="omni-volume-slider-knob"></span>\n        </label>\n        <input type="range" class="omni-volume-slider omni-zoom-slider" min="100" max="400" step="10" value="100" title="Zoom (drag video to pan)" aria-label="Zoom" />\n        <button type="button" class="omni-volume-readout omni-zoom-readout" title="Reset zoom & pan" aria-label="Reset zoom and pan">1.0×</button>\n      `;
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
                fToggle.setAttribute("aria-label", `Toggle ${spec.label}`);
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
                fSlider.setAttribute("aria-label", spec.label);
                const fReadout = document.createElement("button");
                fReadout.type = "button";
                fReadout.className = "omni-volume-readout omni-filter-readout";
                fReadout.title = `Reset to ${spec.resetVal}${spec.unit}`;
                fReadout.setAttribute("aria-label", `Reset ${spec.label} to ${spec.resetVal}${spec.unit}`);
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
            this.cbarPlayBtn.title = `Play / Pause${formatShortcutHint("togglePlay", "Space")}`;
            this.cbarPlayBtn.setAttribute("aria-label", "Play or Pause");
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
            this.cbarTimelineWrap.setAttribute("role", "slider");
            this.cbarTimelineWrap.setAttribute("tabindex", "0");
            this.cbarTimelineWrap.setAttribute("aria-valuemin", "0");
            this.cbarTimelineWrap.setAttribute("aria-valuemax", "100");
            this.cbarTimelineWrap.setAttribute("aria-valuenow", "0");
            this.cbarTimelineWrap.setAttribute("aria-valuetext", "0:00");
            this.cbarTimelineWrap.setAttribute("aria-label", "Seek video");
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
            this.cbarHideBtn.setAttribute("aria-label", "Hide Progress Bar");
            setSvgIcon(this.cbarHideBtn, ICONS.hide);
            const isExtSettingsPreview = window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:";
            if (!isExtSettingsPreview) {
                this.cbarLockBtn = document.createElement("button");
                this.cbarLockBtn.type = "button";
                this.cbarLockBtn.className = "omni-cbar-btn omni-cbar-lock-btn" + (this.isControlsBarPinned ? " is-active" : "");
                this.cbarLockBtn.title = this.isControlsBarPinned ? "Unlock Progress Bar (Auto-Hide)" : "Lock Progress Bar (Keep Visible)";
                this.cbarLockBtn.setAttribute("aria-label", this.isControlsBarPinned ? "Unlock Progress Bar" : "Lock Progress Bar");
                setSvgIcon(this.cbarLockBtn, this.isControlsBarPinned ? ICONS.lock : ICONS.unlock);
            } else {
                this.cbarLockBtn = null;
            }
            this.cbarFsBtn = document.createElement("button");
            this.cbarFsBtn.type = "button";
            this.cbarFsBtn.className = "omni-cbar-btn omni-cbar-fs-btn";
            this.cbarFsBtn.title = "Fullscreen";
            this.cbarFsBtn.setAttribute("aria-label", "Fullscreen");
            setSvgIcon(this.cbarFsBtn, ICONS.fullscreen);
            this.controlsBar.appendChild(this.cbarPlayBtn);
            this.controlsBar.appendChild(this.cbarTime);
            this.controlsBar.appendChild(this.cbarTimelineWrap);
            this.controlsBar.appendChild(this.cbarHideBtn);
            if (this.cbarLockBtn) this.controlsBar.appendChild(this.cbarLockBtn);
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
            const range = this.getTimelineRange();
            const hasDur = range.valid && range.span > 0;
            let curFormatted;
            let durFormatted;
            if (range.isLive) {
                const behind = range.valid ? Math.max(0, range.end - cur) : 0;
                if (!range.valid || behind <= 15) {
                    curFormatted = "LIVE";
                    durFormatted = "";
                } else {
                    curFormatted = `-${this.formatVideoTime(behind)}`;
                    durFormatted = " / LIVE";
                }
            } else {
                curFormatted = this.formatVideoTime(cur);
                durFormatted = hasDur ? ` / ${this.formatVideoTime(range.end)}` : "";
            }
            if (this.cbarTime) {
                if (this._lastRenderedCurTime !== curFormatted || this._lastRenderedDur !== durFormatted) {
                    this._lastRenderedCurTime = curFormatted;
                    this._lastRenderedDur = durFormatted;
                    if (!this.cbarCurTime || !this.cbarDurTime) {
                        this.cbarCurTime = this.cbarTime.querySelector(".omni-cbar-cur-time");
                        this.cbarDurTime = this.cbarTime.querySelector(".omni-cbar-dur-time");
                    }
                    if (this.cbarCurTime) {
                        this.cbarCurTime.textContent = curFormatted;
                    }
                    if (this.cbarDurTime) {
                        this.cbarDurTime.textContent = durFormatted;
                    }
                }
            }
            if (!this._isScrubbing) {
                let ariaPct = 0;
                if (hasDur) {
                    const pct = Math.max(0, Math.min(100, (cur - range.start) / range.span * 100));
                    ariaPct = Math.round(pct);
                    if (this.cbarProgress) this.cbarProgress.style.width = `${pct}%`;
                    if (this.cbarThumb) this.cbarThumb.style.left = `${pct}%`;
                } else if (range.isLive) {
                    ariaPct = 100;
                    if (this.cbarProgress) this.cbarProgress.style.width = "100%";
                    if (this.cbarThumb) this.cbarThumb.style.left = "100%";
                }
                if (this.cbarTimelineWrap) {
                    if (this._lastAriaValueNow !== ariaPct) {
                        this._lastAriaValueNow = ariaPct;
                        this.cbarTimelineWrap.setAttribute("aria-valuenow", String(ariaPct));
                    }
                    const ariaText = durFormatted ? `${curFormatted}${durFormatted}` : curFormatted;
                    if (this._lastAriaValueText !== ariaText) {
                        this._lastAriaValueText = ariaText;
                        this.cbarTimelineWrap.setAttribute("aria-valuetext", ariaText);
                    }
                }
            }
            if (hasDur && this.video.buffered && this.video.buffered.length > 0 && this.cbarBuffered) {
                try {
                    const bufEnd = this.video.buffered.end(this.video.buffered.length - 1);
                    const bufPct = Math.max(0, Math.min(100, (bufEnd - range.start) / range.span * 100));
                    this.cbarBuffered.style.width = `${bufPct}%`;
                } catch (e) {}
            }
        }
        getTimelineRange() {
            if (!this.video) return {
                start: 0,
                end: 0,
                span: 0,
                isLive: false,
                valid: false
            };
            const dur = this.video.duration;
            const hasFiniteDur = !!(dur && isFinite(dur) && dur > 0);
            let sStart = 0;
            let sEnd = 0;
            let hasSeekable = false;
            try {
                const sk = this.video.seekable;
                if (sk && sk.length > 0) {
                    const st = sk.start(0);
                    const en = sk.end(sk.length - 1);
                    if (isFinite(st) && isFinite(en) && en > st) {
                        sStart = st;
                        sEnd = en;
                        hasSeekable = true;
                    }
                }
            } catch (e) {}
            if (hasSeekable) {
                let isLiveRange = !hasFiniteDur || sStart > 5;
                if (!isLiveRange && dur - sEnd > 5) {
                    let isLiveBadge = false;
                    try {
                        const p = this.video.closest && this.video.closest(".html5-video-player, #movie_player");
                        if (p && p.classList.contains("ytp-live")) isLiveBadge = true;
                    } catch (e) {}
                    let isBufferedPrefixOnly = false;
                    try {
                        const bf = this.video.buffered;
                        if (bf && bf.length > 0) {
                            const bStart = bf.start(0);
                            const bEnd = bf.end(bf.length - 1);
                            if (bStart < 2 && Math.abs(bEnd - sEnd) <= 2) {
                                isBufferedPrefixOnly = true;
                            }
                        }
                    } catch (e) {}
                    if (isLiveBadge || !isBufferedPrefixOnly && (dur - sEnd > 30 || sEnd - sStart > 60)) {
                        isLiveRange = true;
                    }
                }
                if (isLiveRange) {
                    return {
                        start: sStart,
                        end: sEnd,
                        span: sEnd - sStart,
                        isLive: true,
                        valid: true
                    };
                }
            }
            if (hasFiniteDur) {
                return {
                    start: 0,
                    end: dur,
                    span: dur,
                    isLive: false,
                    valid: true
                };
            }
            if (dur === Infinity) {
                return {
                    start: 0,
                    end: 0,
                    span: 0,
                    isLive: true,
                    valid: false
                };
            }
            return {
                start: 0,
                end: 0,
                span: 0,
                isLive: false,
                valid: false
            };
        }
        getIsFullscreen(force = false) {
            const now = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
            if (!force && this._cachedIsFs !== undefined && now - (this._cachedIsFsTime || 0) < 1500) {
                return this._cachedIsFs;
            }
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                this.cbarPlayBtn.title = (this.video.paused ? "Play" : "Pause") + formatShortcutHint("togglePlay", "Space");
                this.cbarPlayBtn.setAttribute("aria-label", this.video.paused ? "Play" : "Pause");
                this.cbarPlayBtn.classList.toggle("is-paused", !!this.video.paused);
            }
            this.updateControlsBarProgress();
            const isFs = this.getIsFullscreen(forceFullscreen);
            if (this.cbarFsBtn) {
                setSvgIcon(this.cbarFsBtn, isFs ? ICONS.fullscreenExit : ICONS.fullscreen);
                this.cbarFsBtn.title = isFs ? "Exit Fullscreen" : "Fullscreen";
                this.cbarFsBtn.setAttribute("aria-label", isFs ? "Exit Fullscreen" : "Fullscreen");
            }
            if (this.controlsBar) {
                this.controlsBar.classList.toggle("is-fullscreen", isFs);
            }
            this.updateProgressBarButtonState();
            if (this.cbarLockBtn) {
                setSvgIcon(this.cbarLockBtn, this.isControlsBarPinned ? ICONS.lock : ICONS.unlock);
                this.cbarLockBtn.title = this.isControlsBarPinned ? "Unlock Progress Bar (Auto-Hide)" : "Lock Progress Bar (Keep Visible)";
                this.cbarLockBtn.setAttribute("aria-label", this.isControlsBarPinned ? "Unlock Progress Bar" : "Lock Progress Bar");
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
                const range = this.getTimelineRange();
                if (!range.valid || range.span <= 0) return;
                const rect = this.cbarTimelineTrack.getBoundingClientRect();
                if (!rect.width) return;
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const targetTime = range.start + ratio * range.span;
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
                let curLabel;
                let durLabel;
                if (range.isLive) {
                    const behind = Math.max(0, range.end - targetTime);
                    if (behind <= 15) {
                        curLabel = "LIVE";
                        durLabel = "";
                    } else {
                        curLabel = `-${this.formatVideoTime(behind)}`;
                        durLabel = " / LIVE";
                    }
                } else {
                    curLabel = this.formatVideoTime(targetTime);
                    durLabel = ` / ${this.formatVideoTime(range.end)}`;
                }
                if (this.cbarTime) {
                    if (!this.cbarCurTime || !this.cbarDurTime) {
                        this.cbarCurTime = this.cbarTime.querySelector(".omni-cbar-cur-time");
                        this.cbarDurTime = this.cbarTime.querySelector(".omni-cbar-dur-time");
                    }
                    if (this.cbarCurTime) {
                        this.cbarCurTime.textContent = curLabel;
                    }
                    if (this.cbarDurTime) {
                        this.cbarDurTime.textContent = durLabel;
                    }
                }
                if (this.cbarTooltip) {
                    this.cbarTooltip.textContent = curLabel;
                    this.cbarTooltip.style.left = `${ratio * 100}%`;
                }
                if (this.cbarTimelineWrap) {
                    const ariaPct = Math.round(ratio * 100);
                    if (this._lastAriaValueNow !== ariaPct) {
                        this._lastAriaValueNow = ariaPct;
                        this.cbarTimelineWrap.setAttribute("aria-valuenow", String(ariaPct));
                    }
                    const ariaText = durLabel ? `${curLabel}${durLabel}` : curLabel;
                    if (this._lastAriaValueText !== ariaText) {
                        this._lastAriaValueText = ariaText;
                        this.cbarTimelineWrap.setAttribute("aria-valuetext", ariaText);
                    }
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
            this.cbarTimelineWrap.addEventListener("keydown", e => {
                const range = this.getTimelineRange();
                if (!range.valid || range.span <= 0) return;
                const step = currentConfig.shortSkipDuration || 5;
                let nextTime = null;
                if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    nextTime = Math.min(range.end, (this.video.currentTime || 0) + step);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    nextTime = Math.max(range.start, (this.video.currentTime || 0) - step);
                } else if (e.key === "Home") {
                    nextTime = range.start;
                } else if (e.key === "End") {
                    nextTime = range.end;
                }
                if (nextTime !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                        this.video.currentTime = nextTime;
                        const pct = Math.max(0, Math.min(100, Math.round((nextTime - range.start) / range.span * 100)));
                        this._lastAriaValueNow = pct;
                        this.cbarTimelineWrap.setAttribute("aria-valuenow", String(pct));
                        this.updateControlsBarProgress();
                    } catch (_) {}
                }
            });
            this.cbarTimelineWrap.addEventListener("pointermove", e => {
                if (this._isScrubbing) return;
                const range = this.getTimelineRange();
                if (!range.valid || range.span <= 0) return;
                const rect = this.cbarTimelineTrack.getBoundingClientRect();
                if (!rect.width) return;
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const hoverTime = range.start + ratio * range.span;
                if (this.cbarTooltip) {
                    if (range.isLive) {
                        const behind = Math.max(0, range.end - hoverTime);
                        this.cbarTooltip.textContent = behind <= 15 ? "LIVE" : `-${this.formatVideoTime(behind)}`;
                    } else {
                        this.cbarTooltip.textContent = this.formatVideoTime(hoverTime);
                    }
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
                this.cbarLockBtn.setAttribute("aria-label", this.isControlsBarPinned ? "Unlock Progress Bar" : "Lock Progress Bar");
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
                    title = `Loop${formatShortcutHint("toggleRepeat", "KeyL")}`;
                    svg = ICONS.repeat;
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
                    title = `Picture-in-Picture${formatShortcutHint("popoutVideo", "KeyP")}`;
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
                    title = `Hide${formatShortcutHint("toggleVisibility", "KeyH")}`;
                    svg = ICONS.hide;
                    break;

                  case "progressBar":
                    title = "Progress Bar";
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
                if (title) btn.setAttribute("aria-label", title);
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
            if (currentConfig.showTooltips === false) {
                this.syncTooltipsVisibility();
            }
        }
        spinTriangle(deltaDeg) {
            if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            this._triAngle = (this._triAngle || 0) + deltaDeg;
            const svg = this.minBubble && this.minBubble.querySelector("svg");
            if (svg) {
                svg.style.transform = `rotate(${this._triAngle}deg)`;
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
            if (this.isDragging) return;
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
        }
        onSubControlsHoverEnter() {
            if (this._hoverDismissed || this.isDragging) return;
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
                    if (this.isDragging) return;
                    if (this.isPointerOverController || this.isMinBubbleHovered || this.isSubControlsHovered) {
                        this.setSubControlsVisible(true);
                    }
                }, delay);
            }
        }
        onSubControlsHoverLeave() {
            if (this._isReorderingSubControls || this.isDragging || this._isSliderDragging || this._isScrubbing) return;
            if (this.subControlsFadeInTimer) {
                clearTimeout(this.subControlsFadeInTimer);
                this.subControlsFadeInTimer = null;
            }
            if (!this.isSubControlsVisible) return;
            if (this.subControlsFadeOutTimer) return;
            this.subControlsFadeOutTimer = setTimeout(() => {
                this.subControlsFadeOutTimer = null;
                if (this.isDragging || this._isSliderDragging || this._isScrubbing) return;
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
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            this._boundRateChange = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
                this.onRateChange();
            };
            this._boundVolumeChange = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
                this.onVolumeChange();
            };
            this._boundLoadStart = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
                const currentSrc = this.video.currentSrc || this.video.src || "";
                if (this._lastVideoSrc && currentSrc && this._lastVideoSrc !== currentSrc) {
                    this.userExplicitlyToggledLoop = false;
                    this._userToggledMuteOnThisVideo = false;
                    this._shouldStayUnmuted = false;
                    this._wasAudibleBeforePause = false;
                    this._lastAudibleVolume = this.video.volume > 0 ? this.video.volume : lastAudibleVolume || 1;
                    this.resetPerVideoLoopState();
                    this.resetPerVideoVisualState();
                }
                if (currentSrc) {
                    this._lastVideoSrc = currentSrc;
                }
                this._userExplicitlyToggledPlay = false;
                this._hasAppliedInitialPlayState = false;
                this._userExplicitlyAdjustedNativeVolume = false;
                this.applyInitialVideoState();
                this.applyEffectiveSpeed();
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                    }
                }, 80);
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                    }
                }, 250);
                this.applyEffectiveVolume();
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
                        this.applyEffectiveVolume();
                    }
                }, 80);
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
                        this.applyEffectiveVolume();
                    }
                }, 250);
            };
            this._boundPlay = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
                if (this._isScrubbing) {
                    try {
                        this.video.pause();
                    } catch (e) {}
                    return;
                }
                this._userRequestedPause = false;
                this._lastUserPauseAt = 0;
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
                    this.resetPerVideoLoopState();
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
                if (isGloballyPaused || isDomainExcluded()) return;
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
                if (isGloballyPaused || isDomainExcluded()) return;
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
                } else {
                    e.stopImmediatePropagation();
                    const loopStart = this.isLooping ? Math.max(0, this.getLoopStartTime()) : 0;
                    this.video.currentTime = loopStart;
                    const p = this.video.play();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                }
            };
            this._boundUpdateState = () => {
                this.updateState();
                this.updatePosition();
            };
            this._boundLoadedMetadata = () => {
                if (isGloballyPaused || isDomainExcluded()) return;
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
                    this.resetPerVideoLoopState();
                    this.resetPerVideoVisualState();
                }
                if (currentSrc) {
                    this._lastVideoSrc = currentSrc;
                }
                if (!this._userExplicitlyToggledPlay) {
                    this.applyInitialVideoState();
                }
                this.applySiteMutePreference();
                this.applyEffectiveSpeed();
                this.applyEffectiveVolume();
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
                        this.applyEffectiveSpeed();
                        this.applyEffectiveVolume();
                    }
                }, 150);
                setTimeout(() => {
                    if (!isGloballyPaused && !isDomainExcluded() && this.video && this.video.isConnected) {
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
                if (isGloballyPaused || isDomainExcluded()) return;
                if (this._isScrubbing) return;
                if (this.isLooping) {
                    let s = this.getLoopStartTime();
                    const rawE = this.getLoopEndTime();
                    const dur = this.video.duration && isFinite(this.video.duration) ? this.video.duration : 0;
                    if (dur === 0 && this.video.seekable && this.video.seekable.length > 0) {
                        const minSeek = this.video.seekable.start(0);
                        if (s < minSeek) s = minSeek;
                        if (rawE <= s + .5) return;
                    }
                    const isAtVidEnd = dur > 0 && rawE >= Math.floor(dur);
                    const e = isAtVidEnd ? dur : rawE;
                    if (e > s && this.video.currentTime >= (isAtVidEnd ? Math.max(s + .05, dur - .05) : e)) {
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
            this.video.addEventListener("playing", this._boundPlaying);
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
                this.spinTriangle(this.isSubControlsVisible ? -120 : 120);
                this.toggleSubControls();
            });
            this.minBubble.addEventListener("keydown", e => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    this.spinTriangle(this.isSubControlsVisible ? -120 : 120);
                    this.toggleSubControls();
                }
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
                if (!this._triHoverApplied) {
                    this._triHoverApplied = true;
                    this.spinTriangle(120);
                }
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
                if (this.isDragging) return;
                this.isMinBubbleHovered = false;
                if (this._triHoverApplied) {
                    this._triHoverApplied = false;
                    this.spinTriangle(-120);
                }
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
            this.container.addEventListener("pointerdown", e => {
                const tgt = e.target;
                if (!tgt || tgt.tagName !== "INPUT" || tgt.type !== "range") return;
                this._isSliderDragging = true;
                this.clearButtonsAutoHide();
                if (this.subControlsFadeOutTimer) {
                    clearTimeout(this.subControlsFadeOutTimer);
                    this.subControlsFadeOutTimer = null;
                }
                const finishSliderDrag = () => {
                    this._isSliderDragging = false;
                    window.removeEventListener("pointerup", finishSliderDrag, true);
                    window.removeEventListener("pointercancel", finishSliderDrag, true);
                    window.removeEventListener("blur", finishSliderDrag, true);
                    if (lastClientX >= 0 && lastClientY >= 0) {
                        updateHoveredVideo(lastClientX, lastClientY, false);
                    }
                };
                window.addEventListener("pointerup", finishSliderDrag, true);
                window.addEventListener("pointercancel", finishSliderDrag, true);
                window.addEventListener("blur", finishSliderDrag, true);
            }, true);
            const onSubControlsEnter = () => {
                this.isSubControlsHovered = true;
                this.clearButtonsAutoHide();
                if (this.isSubControlsVisible && currentConfig.controlsTrigger === "hover" && !this._hoverDismissed) {
                    this.onSubControlsHoverEnter();
                }
            };
            const onSubControlsLeave = () => {
                if (this.isDragging) return;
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
                if (this._isReorderingSubControls || this.isDragging) return;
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
            const loopInputs = [ this.startDInput, this.startHInput, this.startMInput, this.startSInput, this.endDInput, this.endHInput, this.endMInput, this.endSInput ];
            loopInputs.forEach(inp => {
                if (!inp) return;
                const stopAll = e => e.stopPropagation();
                inp.addEventListener("keydown", stopAll);
                inp.addEventListener("keyup", stopAll);
                inp.addEventListener("click", stopAll);
                inp.addEventListener("pointerdown", stopAll);
                inp.addEventListener("input", () => {
                    if (this.isLooping || this.isLoopActive() || this.loopToggle && this.loopToggle.checked) {
                        this.onLoopInputsChanged();
                    }
                });
                inp.addEventListener("change", () => {
                    this.normalizeLoopInputs(true);
                    if (this.isLooping || this.isLoopActive() || this.loopToggle && this.loopToggle.checked) {
                        this.onLoopInputsChanged();
                    }
                });
                inp.addEventListener("focus", () => {
                    this.clearOverlaysAutoMinimizeTimer();
                });
                inp.addEventListener("blur", () => {
                    this.normalizeLoopInputs(true);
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
                const resetContrast = e => {
                    e.stopPropagation();
                    this.contrastEnabled = false;
                    this.contrastValue = 1;
                    this.applyContrastFilter();
                    this.showHUD("Contrast: 100%");
                };
                this.contrastReadout.addEventListener("click", resetContrast);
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
                const resetBrightness = e => {
                    e.stopPropagation();
                    this.brightnessEnabled = false;
                    this.brightnessValue = 1;
                    this.applyBrightnessFilter();
                    this.showHUD("Brightness: 100%");
                };
                this.brightnessReadout.addEventListener("click", resetBrightness);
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
                        if (typeof this._clampPan === "function") this._clampPan();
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
                        if (this._rotateDeg === 360) {
                            this._rotateDeg = 0;
                            this.updateRotateUI();
                        }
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
                const resetCinema = e => {
                    e.stopPropagation();
                    this.cinemaOpacity = .85;
                    this.applyCinemaMode();
                    if (this.cinemaEnabled) {
                        this.showHUD("Cinema Mode: 85%");
                    }
                };
                this.cinemaReadout.addEventListener("click", resetCinema);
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
                    const resetExtra = e => {
                        e.stopPropagation();
                        st.enabled = false;
                        st.value = spec.resetVal;
                        this.applyExtraFilter(spec.id);
                        this.showHUD(`${spec.label}: ${spec.resetVal}${spec.unit}`);
                    };
                    st.readout.addEventListener("click", resetExtra);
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
                        const baseStiff = Math.max(100, 185 - i * 13);
                        const isDroppingDown = seg.y < restTargetY;
                        const stiffnessX = this.isDragging ? baseStiff : Math.max(55, 105 - i * 7);
                        const stiffnessY = this.isDragging ? isDroppingDown ? Math.max(45, 90 - i * 6) : baseStiff : Math.max(42, 85 - i * 6);
                        const damping = this.isDragging ? isDroppingDown ? 12.5 : 14 : 13;
                        const ax = (restTargetX - seg.x) * stiffnessX - seg.vx * damping;
                        const ay = (restTargetY - seg.y) * stiffnessY - seg.vy * damping;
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
            const stopDrag = upEvt => {
                if (dragMoveRaf) {
                    cancelAnimationFrame(dragMoveRaf);
                    dragMoveRaf = 0;
                    if (this.isDragging && dragBounds) flushDragPosition();
                }
                dragBounds = null;
                this.isDragging = false;
                setGlobalDragCursor(false);
                this.updatePosition();
                const isBlurEnd = !!(upEvt && upEvt.type === "blur");
                const ptX = upEvt && typeof upEvt.clientX === "number" ? upEvt.clientX : lastClientX;
                const ptY = upEvt && typeof upEvt.clientY === "number" ? upEvt.clientY : lastClientY;
                const hasPt = !isBlurEnd && typeof ptX === "number" && ptX >= 0 && typeof ptY === "number" && ptY >= 0;
                const stillOverCtrl = hasPt && typeof this.isPointOverController === "function" ? this.isPointOverController(ptX, ptY) : false;
                let stillOverVideo = false;
                if (hasPt && this.video && this.video.isConnected) {
                    try {
                        const vr = this.video.getBoundingClientRect();
                        if (vr && vr.width > 0 && vr.height > 0) {
                            stillOverVideo = ptX >= vr.left && ptX <= vr.right && ptY >= vr.top && ptY <= vr.bottom;
                        }
                    } catch (e) {}
                }
                this.isPointerOverController = stillOverCtrl;
                this.isHovering = stillOverCtrl;
                if (!stillOverCtrl) {
                    this.isMinBubbleHovered = false;
                    this._triHoverApplied = false;
                    this.isSubControlsHovered = false;
                    if (!stillOverVideo) {
                        if (activeHoveredCtrl === this) activeHoveredCtrl = null;
                        this.setHovered(false);
                    } else if (currentConfig.controlsTrigger === "hover") {
                        this.onSubControlsHoverLeave();
                    } else if (this.isHovered && this.isSubControlsVisible) {
                        this.scheduleButtonsAutoHide();
                    }
                }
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
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                if (typeof this.closeAllOverlays === "function") this.closeAllOverlays();
                if (typeof this.clearSubControlsHoverTimers === "function") this.clearSubControlsHoverTimers();
                if (typeof this.clearButtonsAutoHide === "function") this.clearButtonsAutoHide();
                this.container.classList.add("dragging");
                startX = e.clientX;
                startY = e.clientY;
                dragScale = parseFloat(currentConfig.overlaySize) || 1;
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                    const vLeft = rect.left - fsRect.left;
                    const vTop = rect.top - fsRect.top;
                    const vRight = rect.right - fsRect.left;
                    const vBottom = rect.bottom - fsRect.top;
                    const contW = fsRect.width || window.innerWidth;
                    const contH = fsRect.height || window.innerHeight;
                    const ctrlSize = Math.round(32 * userScale);
                    const spansViewport = vTop < 0 && vBottom > contH;
                    const keepForInteraction = this.isDragging || typeof this.isAnyOverlayInputFocused === "function" && this.isAnyOverlayInputFocused();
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
                    const customScrolledPast = !isFs && !keepForInteraction && !spansViewport && (mainTop < 4 || mainTop > contH - 16 || mainLeft + ctrlSize < 8 || mainLeft > contW - 8);
                    if (customScrolledPast) {
                        this.container.style.display = "none";
                    } else {
                        this.container.style.display = "";
                        if (spansViewport && !isFs && !this.isDragging) {
                            mainTop = Math.max(8, Math.min(mainTop, contH - 40));
                        }
                        this.container.style.left = `${mainLeft}px`;
                        this.container.style.top = `${mainTop}px`;
                    }
                    const overlayScale = parseFloat(currentConfig.overlaySize) || 1;
                    const activeControls = Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
                    const isBarActive = activeControls.includes("progressBar") || this.isControlsForced !== false && isControlsForcedGlobal !== false || this.controlsBar && !this.controlsBar.classList.contains("hidden");
                    const barActualHeight = (isFs ? 48 : 30) * overlayScale;
                    const barTop = vBottom - (isFs ? 18 : 10) - barActualHeight;
                    const bottomLimit = isBarActive ? barTop - 8 : vBottom - 8;
                    const maxAvailHeight = Math.max(32, bottomLimit - mainTop);
                    if (!this.isDragging) {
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
                }
            } else {
                if (!rect || rect.width < 50 || rect.height < 50 || !this.video.isConnected) {
                    this.container.style.display = "none";
                } else {
                    const vLeft = rect.left - fsRect.left;
                    const vTop = rect.top - fsRect.top;
                    const vRight = rect.right - fsRect.left;
                    const vBottom = rect.bottom - fsRect.top;
                    const vHeight = rect.height;
                    const contWidth = fsRect.width || window.innerWidth;
                    const contHeight = fsRect.height || window.innerHeight;
                    const topMargin = vHeight < 360 ? Math.max(8, Math.min(16, vHeight * .04)) : 16;
                    const rawY = vTop + topMargin;
                    const rawX = currentConfig.controllerPosition === "topRight" ? vRight - 32 - topMargin : vLeft + topMargin;
                    const spansViewport = vTop < 0 && vBottom > contHeight;
                    const keepForInteraction = this.isDragging || typeof this.isAnyOverlayInputFocused === "function" && this.isAnyOverlayInputFocused();
                    const pillScrolledPast = !isFs && !keepForInteraction && !spansViewport && (rawY < 4 || rawY > contHeight - 16 || rawX + 32 < 8 || rawX > contWidth - 8);
                    if (pillScrolledPast) {
                        this.container.style.display = "none";
                    } else {
                        this.container.style.display = "";
                    }
                    const targetY = isFs || spansViewport ? Math.max(8, Math.min(rawY, contHeight - 40)) : rawY;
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
                        const isInstagram = window.location.hostname === "instagram.com" || window.location.hostname.endsWith(".instagram.com") || isDomainControlsForced();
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
                        const vTopRel = vRect.top - fsRect.top;
                        const rawBarTop = vBottom - barHeight - 10;
                        const spansViewportBar = vTopRel < 0 && vBottom > contH;
                        const barScrolledPast = !this._isScrubbing && !spansViewportBar && (rawBarTop < 4 || rawBarTop + barHeight > contH - 4);
                        if (barScrolledPast) {
                            this.controlsBar.style.display = "none";
                        } else {
                            this.controlsBar.style.display = "";
                            const barTop = spansViewportBar ? Math.max(4, Math.min(rawBarTop, contH - barHeight - 8)) : rawBarTop;
                            const clampedLeft = Math.max(4, Math.min(contW - maxW - 4, left));
                            this.controlsBar.style.left = `${clampedLeft}px`;
                            this.controlsBar.style.top = `${barTop}px`;
                            this.controlsBar.style.width = `${maxW}px`;
                            this.updateControlsBarResponsive(maxW);
                        }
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
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            const hideTooltipOnEl = el => {
                if (!el || !el.hasAttribute || !el.hasAttribute("title")) return;
                const t = el.getAttribute("title");
                if (t) {
                    el.setAttribute("data-gvc-title", t);
                    const tag = el.tagName;
                    if (tag === "LABEL") {
                        const input = el.querySelector("input, select, textarea");
                        if (input && !input.hasAttribute("aria-label") && !input.hasAttribute("aria-labelledby")) {
                            input.setAttribute("aria-label", t);
                        }
                    } else if ((tag === "BUTTON" || tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.hasAttribute("role")) && !el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby") && !(el.textContent || "").trim()) {
                        el.setAttribute("aria-label", t);
                    }
                }
                el.removeAttribute("title");
            };
            if (!this._tooltipGuardAttached) {
                this._tooltipGuardAttached = true;
                this.shadow.addEventListener("pointerover", e => {
                    if (currentConfig.showTooltips !== false) return;
                    let el = e.target;
                    while (el && el !== this.shadow) {
                        hideTooltipOnEl(el);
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
                        hideTooltipOnEl(el);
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
            if (currentConfig.showHotkeyHUD === false) {
                if (typeof this.hideHUD === "function") {
                    this.hideHUD();
                } else {
                    if (this.hud) this.hud.classList.remove("active");
                    if (this.hudTimer) {
                        clearTimeout(this.hudTimer);
                        this.hudTimer = null;
                    }
                }
                hideFullscreenFallbackHUD();
                if (topHUDTimer) {
                    clearTimeout(topHUDTimer);
                    topHUDTimer = null;
                }
                if (topHUDEl) {
                    topHUDEl.classList.remove("active");
                }
                const globalToast = document.getElementById("gvc-global-action-toast");
                if (globalToast) {
                    if (globalToast._gvcHideTimer) {
                        clearTimeout(globalToast._gvcHideTimer);
                        globalToast._gvcHideTimer = null;
                    }
                    if (globalToast._gvcRemoveTimer) {
                        clearTimeout(globalToast._gvcRemoveTimer);
                        globalToast._gvcRemoveTimer = null;
                    }
                    try {
                        globalToast.remove();
                    } catch (_) {}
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
                this.speedSlider.max = String(maxSpd);
                if (this.video && !isGloballyPaused && !isDomainExcluded() && this.video.playbackRate > maxSpd + .01) {
                    this.setSpeed(maxSpd, false, false, false);
                }
            }
            const style = this.host.style;
            style.setProperty("--omni-opacity", opacity);
            style.setProperty("--omni-scale", scale);
            const themePreset = currentConfig.theme && currentConfig.theme !== "custom" && THEME_PRESETS[currentConfig.theme] ? THEME_PRESETS[currentConfig.theme] : null;
            const safeHex = (v, fb) => typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb;
            let btnBg = safeHex(themePreset ? themePreset.buttonBgColor : currentConfig.buttonBgColor, "#181926");
            let activeCol = safeHex(themePreset ? themePreset.activeColor : currentConfig.activeColor, "#38bdf8");
            let buttonsCol = safeHex(themePreset ? themePreset.buttonsColor : currentConfig.buttonsColor, "#bae6fd");
            let stateCol = safeHex(themePreset ? themePreset.activeStateColor : currentConfig.activeStateColor, "#a855f7");
            style.setProperty("--omni-btn-bg", btnBg);
            style.setProperty("--omni-active-color", activeCol);
            style.setProperty("--omni-controls-color", buttonsCol);
            style.setProperty("--omni-state-color", stateCol);
            const btnHoverBg = btnBg ? `color-mix(in srgb, ${btnBg} 80%, #ffffff 20%)` : "#24273a";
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
            if (this.cbarPlayBtn && this.video) {
                this.cbarPlayBtn.title = (this.video.paused ? "Play" : "Pause") + formatShortcutHint("togglePlay", "Space");
            }
            if (typeof this.updateVolumeUI === "function") {
                this.updateVolumeUI();
            }
            this.syncTooltipsVisibility();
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
            if (!hovered && (this._isReorderingSubControls || this.isDragging || this._isSliderDragging || this._isScrubbing)) return;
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
            if (this.controlsBar && this.controlsBar.isConnected && !this.controlsBar.classList.contains("hidden") && !this.controlsBar.classList.contains("hover-hidden")) {
                const cbRect = this.controlsBar.getBoundingClientRect();
                if (x >= cbRect.left - 4 && x <= cbRect.right + 4 && y >= cbRect.top - 4 && y <= cbRect.bottom + 4) {
                    return true;
                }
            }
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

              case "pip":
                this.togglePiP();
                break;

              case "hide":
                this.hide();
                break;
            }
        }
        getEffectiveVolume() {
            if (this.effectiveVolume !== undefined) {
                return this.effectiveVolume;
            }
            return this.video ? this.video.volume : 1;
        }
    }
    const _vcCtx = {
        get currentConfig() {
            return currentConfig;
        },
        set currentConfig(val) {
            currentConfig = val;
        },
        get shouldSuppressNextClick() {
            return shouldSuppressNextClick;
        },
        set shouldSuppressNextClick(val) {
            shouldSuppressNextClick = val;
        },
        get suppressClickTimeout() {
            return suppressClickTimeout;
        },
        set suppressClickTimeout(val) {
            suppressClickTimeout = val;
        },
        get lastUserVolumeInteractionTime() {
            return lastUserVolumeInteractionTime;
        },
        set lastUserVolumeInteractionTime(val) {
            lastUserVolumeInteractionTime = val;
        },
        get lastGlobalAutoScrollNavTimestamp() {
            return lastGlobalAutoScrollNavTimestamp;
        },
        set lastGlobalAutoScrollNavTimestamp(val) {
            lastGlobalAutoScrollNavTimestamp = val;
        },
        get isGloballyPaused() {
            return isGloballyPaused;
        },
        set isGloballyPaused(val) {
            isGloballyPaused = val;
        },
        get isGloballyHidden() {
            return isGloballyHidden;
        },
        set isGloballyHidden(val) {
            isGloballyHidden = val;
        },
        get isControlsForcedGlobal() {
            return isControlsForcedGlobal;
        },
        set isControlsForcedGlobal(val) {
            isControlsForcedGlobal = val;
        },
        get isSupportActive() {
            return isSupportActive;
        },
        set isSupportActive(val) {
            isSupportActive = val;
        },
        get activeHoveredCtrl() {
            return activeHoveredCtrl;
        },
        set activeHoveredCtrl(val) {
            activeHoveredCtrl = val;
        },
        get lastHoveredCtrl() {
            return lastHoveredCtrl;
        },
        set lastHoveredCtrl(val) {
            lastHoveredCtrl = val;
        },
        get superSpeedHoldState() {
            return superSpeedHoldState;
        },
        set superSpeedHoldState(val) {
            superSpeedHoldState = val;
        },
        get favoriteSpeedHoldState() {
            return favoriteSpeedHoldState;
        },
        set favoriteSpeedHoldState(val) {
            favoriteSpeedHoldState = val;
        },
        get muteHoldState() {
            return muteHoldState;
        },
        set muteHoldState(val) {
            muteHoldState = val;
        },
        get spaceHoldState() {
            return spaceHoldState;
        },
        set spaceHoldState(val) {
            spaceHoldState = val;
        },
        get clickHoldState() {
            return clickHoldState;
        },
        set clickHoldState(val) {
            clickHoldState = val;
        },
        get frameHoldState() {
            return frameHoldState;
        },
        set frameHoldState(val) {
            frameHoldState = val;
        },
        get lastUserInteractionTime() {
            return lastUserInteractionTime;
        },
        set lastUserInteractionTime(val) {
            lastUserInteractionTime = val;
        },
        get isContextCleanedUp() {
            return isContextCleanedUp;
        },
        set isContextCleanedUp(val) {
            isContextCleanedUp = val;
        },
        notifyBackgroundPlayGesture: notifyBackgroundPlayGesture,
        dismissYouTubeSpeedmaster: dismissYouTubeSpeedmaster,
        isNativePlayerControlOrInteractive: isNativePlayerControlOrInteractive,
        setupPendingUnmuteOnUserInteraction: setupPendingUnmuteOnUserInteraction,
        getSavedAudibleVolume: getSavedAudibleVolume,
        getDomainSpeed: getDomainSpeed,
        getDomainVolume: getDomainVolume,
        getEffectiveMutePreference: getEffectiveMutePreference,
        getDomainPlayRule: getDomainPlayRule,
        getDomainLoopRule: getDomainLoopRule,
        getEffectiveLoopPreference: getEffectiveLoopPreference,
        isVideoLoopingActive: isVideoLoopingActive,
        isAutoScrollShortsActiveForCurrentPage: isAutoScrollShortsActiveForCurrentPage,
        formatShortcutHint: formatShortcutHint,
        get triggerUniversalNextVideo() {
            return triggerUniversalNextVideo;
        },
        get triggerUniversalPrevVideo() {
            return triggerUniversalPrevVideo;
        },
        get pauseVideoBypassingBgPlay() {
            return pauseVideoBypassingBgPlay;
        },
        isHoldClickActionActive: isHoldClickActionActive,
        isDomainExcluded: isDomainExcluded,
        get unhideCursor() {
            return unhideCursor;
        },
        get scheduleCursorInactivityTimer() {
            return scheduleCursorInactivityTimer;
        },
        cancelFollowVideo: cancelFollowVideo,
        frameSessionToken: frameSessionToken,
        isHoldReversed: isHoldReversed,
        isAnyHoldActive: isAnyHoldActive,
        showGlobalActionHUD: showGlobalActionHUD,
        getTopFrameNativeFullscreen: () => topFrameNativeFullscreen
    };
    globalThis.__GVC__.installControllerPlayback(VideoController, _vcCtx);
    globalThis.__GVC__.installControllerFullscreen(VideoController, _vcCtx);
    globalThis.__GVC__.installControllerHud(VideoController, _vcCtx);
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
    function attachToVideo(video) {
        if (cleanupIfInvalidated()) return;
        if (activeControllers.has(video)) return;
        try {
            const ctrl = new VideoController(video);
            if (isAmbientOrDecorativeVideo(video)) {
                ctrl._isAmbientClone = true;
            }
            activeControllers.set(video, ctrl);
            startPeriodicCleanupIfNeeded();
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
            const batchSet = new Set(pendingMutationAddedNodes);
            pendingMutationAddedNodes.clear();
            if (!isGloballyPaused && !isDomainExcluded()) {
                for (const node of batchSet) {
                    if (!node || !node.isConnected) continue;
                    let hasAncestorInBatch = false;
                    let p = node.parentElement;
                    while (p) {
                        if (batchSet.has(p)) {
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
        if (window.location.href !== lastObservedUrl) {
            lastObservedUrl = window.location.href;
            if (typeof onSPANavigation === "function") {
                onSPANavigation();
            }
        }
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
                        } else if ((activeControllers.size > 0 || shadowObservers.size > 0) && (node.children && node.children.length > 0 || node.shadowRoot || node.tagName && node.tagName.includes("-"))) {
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
                        } else if (node.children && node.children.length > 0 || node.shadowRoot || node.tagName && node.tagName.includes("-")) {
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
            startPeriodicCleanupIfNeeded();
        } catch (e) {}
    }
    function startPeriodicCleanupIfNeeded() {
        if (periodicCleanupInterval || isContextCleanedUp) return;
        if (activeControllers.size === 0 && shadowObservers.size === 0) return;
        periodicCleanupInterval = setInterval(() => {
            if (cleanupIfInvalidated()) return;
            if (typeof lastObservedUrl !== "undefined" && window.location.href !== lastObservedUrl) {
                lastObservedUrl = window.location.href;
                if (typeof onSPANavigation === "function") onSPANavigation();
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
            if (activeControllers.size === 0 && shadowObservers.size === 0) {
                clearInterval(periodicCleanupInterval);
                periodicCleanupInterval = null;
            }
        }, 2500);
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
                const SKIP_SUBTREE = new Set([ "SVG", "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK", "OPTION" ]);
                const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
                    acceptNode(node) {
                        if (SKIP_SUBTREE.has(node.tagName)) return NodeFilter.FILTER_REJECT;
                        if (node.classList && node.classList.contains("omni-shadow-host")) return NodeFilter.FILTER_REJECT;
                        return NodeFilter.FILTER_ACCEPT;
                    }
                });
                const nowFn = typeof performance !== "undefined" && typeof performance.now === "function" ? () => performance.now() : () => Date.now();
                const BUDGET_MS = 6;
                let visited = 0;
                let el = walker.nextNode();
                const syncStart = nowFn();
                while (el && visited < 12e3) {
                    visited++;
                    if (el.shadowRoot) {
                        observeShadowRoot(el.shadowRoot);
                        const shadowVids = findAllVideos(el.shadowRoot);
                        for (let i = 0; i < shadowVids.length; i++) {
                            results.push(shadowVids[i]);
                        }
                    }
                    el = walker.nextNode();
                    if (el && (visited & 127) === 0 && nowFn() - syncStart >= BUDGET_MS) {
                        break;
                    }
                }
                if (el && visited < 12e3) {
                    const scheduleChunk = typeof requestIdleCallback === "function" ? fn => requestIdleCallback(fn, {
                        timeout: 120
                    }) : fn => setTimeout(fn, 16);
                    const processRemaining = () => {
                        if (typeof isContextCleanedUp !== "undefined" && isContextCleanedUp) return;
                        if (isGloballyPaused || isDomainExcluded()) return;
                        const chunkStart = nowFn();
                        let attachedAny = false;
                        try {
                            while (el && visited < 12e3) {
                                visited++;
                                if (el.isConnected && el.shadowRoot) {
                                    observeShadowRoot(el.shadowRoot);
                                    const shadowVids = findAllVideos(el.shadowRoot);
                                    for (let i = 0; i < shadowVids.length; i++) {
                                        if (!activeControllers.has(shadowVids[i])) {
                                            attachToVideo(shadowVids[i]);
                                            attachedAny = true;
                                        }
                                    }
                                }
                                el = walker.nextNode();
                                if (el && (visited & 127) === 0 && nowFn() - chunkStart >= BUDGET_MS) {
                                    break;
                                }
                            }
                        } catch (_) {
                            el = null;
                        }
                        if (attachedAny && typeof reportVideoPresence === "function") {
                            reportVideoPresence();
                        }
                        if (el && visited < 12e3) {
                            scheduleChunk(processRemaining);
                        }
                    };
                    scheduleChunk(processRemaining);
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
                const SKIP_SUBTREE = new Set([ "SVG", "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK", "OPTION" ]);
                const walker = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
                    acceptNode(node) {
                        if (SKIP_SUBTREE.has(node.tagName)) return NodeFilter.FILTER_REJECT;
                        if (node.classList && node.classList.contains("omni-shadow-host")) return NodeFilter.FILTER_REJECT;
                        return NodeFilter.FILTER_ACCEPT;
                    }
                });
                let visited = 0;
                let el = walker.nextNode();
                while (el && visited < 12e3) {
                    visited++;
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
    function findControllerUnderPointer(clientX, clientY) {
        if (clientX < 0 || clientY < 0) return null;
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
        if (activeHoveredCtrl && (activeHoveredCtrl._isSliderDragging || activeHoveredCtrl._isScrubbing)) {
            return;
        }
        const candidate = findControllerUnderPointer(clientX, clientY);
        if (candidate !== activeHoveredCtrl) {
            if (activeHoveredCtrl && activeHoveredCtrl !== candidate) {
                activeHoveredCtrl.setHovered(false);
            }
            if (candidate && getActiveCinemaCtrl() && getActiveCinemaCtrl() !== candidate) {
                const prevCinema = getActiveCinemaCtrl();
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
                    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
        if (!activeControllers || activeControllers.size === 0) return;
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
        let anyBarVisibleOnScreen = false;
        if (!newState) {
            activeControllers.forEach(ctrl => {
                if (ctrl.controlsBar && !ctrl.controlsBar.classList.contains("hidden") && !ctrl.controlsBar.classList.contains("hover-hidden") && ctrl.controlsBar.style.display !== "none") {
                    anyBarVisibleOnScreen = true;
                }
            });
        }
        activeControllers.forEach(ctrl => {
            ctrl.isControlsForced = newState;
            if (ctrl.controlsBar) {
                if (newState) {
                    ctrl.controlsBar.classList.remove("hidden");
                    ctrl.controlsBar.classList.remove("hover-hidden");
                    if (typeof ctrl.invalidateFullscreenCache === "function") {
                        ctrl.invalidateFullscreenCache();
                    }
                    ctrl.updatePosition();
                    ctrl.updateControlsBarState(true);
                    if (ctrl.controlsBar.style.display !== "none") {
                        anyBarVisibleOnScreen = true;
                    }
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
        if (!anyBarVisibleOnScreen) {
            showGlobalActionHUD(newState ? "Progress Bar: ON" : "Progress Bar: OFF", activeCtrl, {
                spin: true,
                reverse: !newState
            });
        }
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
    function isAnyFullscreenForCursor() {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
            const mountParent = document.fullscreenElement || document.webkitFullscreenElement || document.body || document.documentElement;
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
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                if (ctrl.host) ctrl.host.classList.remove("omni-cursor-hidden");
                if (ctrl.container) ctrl.container.classList.remove("omni-cursor-hidden");
                if (ctrl.controlsBar) ctrl.controlsBar.classList.remove("omni-cursor-hidden");
                if (ctrl.video && ctrl.video.style && ctrl.video.style.cursor === "none") {
                    try {
                        ctrl.video.style.removeProperty("cursor");
                    } catch (e) {}
                }
            });
            if (typeof fsFallbackHudHost !== "undefined" && fsFallbackHudHost && fsFallbackHudHost.classList) {
                fsFallbackHudHost.classList.remove("omni-cursor-hidden");
            }
            if (typeof topHUDHost !== "undefined" && topHUDHost && topHUDHost.classList) {
                topHUDHost.classList.remove("omni-cursor-hidden");
            }
        }
    }
    let lastDragCursorFsEl = null;
    function setGlobalDragCursor(active) {
        try {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
        if (typeof fsFallbackHudHost !== "undefined" && fsFallbackHudHost && fsFallbackHudHost.classList) {
            fsFallbackHudHost.classList.add("omni-cursor-hidden");
        }
        if (typeof topHUDHost !== "undefined" && topHUDHost && topHUDHost.classList) {
            topHUDHost.classList.add("omni-cursor-hidden");
        }
        activeControllers.forEach(ctrl => {
            if (!ctrl) return;
            if (ctrl.host) ctrl.host.classList.add("omni-cursor-hidden");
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
        if (lastHoveredVideoIframe && lastHoveredVideoIframe.isConnected) {
            try {
                const ir = lastHoveredVideoIframe.getBoundingClientRect();
                if (!ir || x < ir.left - 14 || x > ir.right + 14 || y < ir.top - 14 || y > ir.bottom + 14) {
                    lastHoveredVideoIframe = null;
                }
            } catch (_) {
                lastHoveredVideoIframe = null;
            }
        }
        if (window !== window.top && (activeControllers.size > 0 || knownVideoIframes.size > 0)) {
            notifyParentOfHover();
        }
        if (window === window.top) {
            const fs = document.fullscreenElement || document.webkitFullscreenElement;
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
        const pendingHides = [];
        activeControllers.forEach(ctrl => {
            if (!ctrl.video || !ctrl.video.isConnected) return;
            const hasActiveOverlay = !!(ctrl.hud && ctrl.hud.classList.contains("active") || ctrl.auxHud && ctrl.auxHud.classList.contains("active") || ctrl.controlsBar && !ctrl.controlsBar.classList.contains("hidden") && ctrl.controlsBar.style.display !== "none");
            if (ctrl === activeHoveredCtrl || ctrl._isPageFullscreen || hasActiveOverlay) {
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
                } else {
                    pendingHides.push(ctrl);
                }
            } catch (e) {}
        });
        for (let i = 0; i < pendingHides.length; i++) {
            const ctrl = pendingHides[i];
            if (!ctrl.isDragging && ctrl.container && ctrl.container.style.display !== "none") {
                ctrl.container.style.display = "none";
            }
            if (!ctrl._isScrubbing && ctrl.controlsBar && ctrl.controlsBar.style.display !== "none") {
                ctrl.controlsBar.style.display = "none";
            }
        }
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
        const pendingHides = [];
        activeControllers.forEach(ctrl => {
            if (!ctrl.video || !ctrl.video.isConnected) return;
            const hasActiveOverlay = !!(ctrl.hud && ctrl.hud.classList.contains("active") || ctrl.auxHud && ctrl.auxHud.classList.contains("active") || ctrl.controlsBar && !ctrl.controlsBar.classList.contains("hidden") && ctrl.controlsBar.style.display !== "none");
            if (ctrl === activeHoveredCtrl || ctrl._isPageFullscreen || hasActiveOverlay) {
                const preRect = getVisibleVideoRect(ctrl.video);
                pendingUpdates.push({
                    ctrl: ctrl,
                    preRect: preRect
                });
                return;
            }
            if (ctrl.container && ctrl.container.classList.contains("hidden")) {
                return;
            }
            try {
                const rect = ctrl.video.getBoundingClientRect();
                if (rect.bottom < -150 || rect.top > viewH + 150 || rect.right < -150 || rect.left > viewW + 150) {
                    pendingHides.push(ctrl);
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
        for (let i = 0; i < pendingHides.length; i++) {
            const ctrl = pendingHides[i];
            if (!ctrl.isDragging && ctrl.container && ctrl.container.style.display !== "none") {
                ctrl.container.style.display = "none";
            }
            if (!ctrl._isScrubbing && ctrl.controlsBar && ctrl.controlsBar.style.display !== "none") {
                ctrl.controlsBar.style.display = "none";
            }
        }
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
            let enteredIframe = null;
            if (e.target && e.target.tagName === "IFRAME" && knownVideoIframes.has(e.target)) {
                enteredIframe = e.target;
            } else if (knownVideoIframes.size > 0 && typeof e.clientX === "number" && typeof e.clientY === "number") {
                for (const ifr of knownVideoIframes) {
                    if (!ifr || !ifr.isConnected) continue;
                    try {
                        const r = ifr.getBoundingClientRect();
                        if (r && r.width >= 40 && r.height >= 40 && e.clientX >= r.left - 14 && e.clientX <= r.right + 14 && e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14) {
                            enteredIframe = ifr;
                            break;
                        }
                    } catch (_) {}
                }
            }
            if (enteredIframe) {
                lastHoveredVideoIframe = enteredIframe;
                if (typeof e.clientX === "number" && typeof e.clientY === "number") {
                    lastClientX = e.clientX;
                    lastClientY = e.clientY;
                }
                return;
            }
            if (activeHoveredCtrl && !activeHoveredCtrl.isDragging && (activeHoveredCtrl.isMinimized || !activeHoveredCtrl.isHovering)) {
                activeHoveredCtrl.isBridgeHovered = false;
                activeHoveredCtrl.setHovered(false);
                activeHoveredCtrl = null;
            }
            lastHoveredVideoIframe = null;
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
        if (e.target && e.target.id !== "gvc-cursor-hide-shield" && isNodeInsideOurOverlay(e.target)) {
            return;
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
                const jump = currentConfig.volumeJump || .05;
                targetCtrl.adjustVolume(direction > 0 ? jump : -jump);
            } else if (action === "speed") {
                const jump = currentConfig.speedJump || .25;
                targetCtrl.adjustSpeed(direction > 0 ? jump : -jump);
            }
        }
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
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                const recentlyUserPaused = !!(lastHoveredCtrl._userRequestedPause && lastHoveredCtrl._lastUserPauseAt && Date.now() - lastHoveredCtrl._lastUserPauseAt < 15e3);
                if (bestPlayingVisible && (!lastPlaying || lastArea <= 0) && bestPlayingVisible.ctrl !== lastHoveredCtrl) {
                    lastHoveredCtrl = bestPlayingVisible.ctrl;
                    return bestPlayingVisible.ctrl;
                }
                if (lastArea > 0 || lastPlaying || recentlyUserPaused) {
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
    const {triggerUniversalShortFormNav: triggerUniversalShortFormNav, triggerUniversalNextVideo: triggerUniversalNextVideo, triggerUniversalPrevVideo: triggerUniversalPrevVideo, cancelActiveFeedScroll: cancelActiveFeedScroll} = globalThis.__GVC__.createFeedNav({
        get currentConfig() {
            return currentConfig;
        },
        get lastGlobalScrollNavTime() {
            return lastGlobalScrollNavTime;
        },
        set lastGlobalScrollNavTime(v) {
            lastGlobalScrollNavTime = v;
        },
        getActiveHoveredCtrl: () => activeHoveredCtrl,
        setActiveHoveredCtrl: v => {
            activeHoveredCtrl = v;
        },
        setLastHoveredCtrl: v => {
            lastHoveredCtrl = v;
        },
        showGlobalActionHUD: showGlobalActionHUD,
        isAutoScrollShortsActiveForCurrentPage: isAutoScrollShortsActiveForCurrentPage,
        findAllVideos: findAllVideos
    });
    function isAnyFullscreenActive() {
        if (document.fullscreenElement || document.webkitFullscreenElement) return true;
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
        const fsKey = sc.forceFullscreen !== undefined ? sc.forceFullscreen : "Shift+KeyF";
        const allowShiftOnFs = fsKey === "KeyF" || Array.isArray(fsKey) && fsKey.includes("KeyF");
        if (matchKeyToAction(fsKey, code, e, false, allowShiftOnFs)) return "forceFullscreen";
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
    const handledKeydownEvents = new WeakSet;
    function handleKeyboardShortcut(e) {
        if (cleanupIfInvalidated()) return;
        if (!e.isTrusted) return;
        if (handledKeydownEvents.has(e)) return;
        handledKeydownEvents.add(e);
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
        const fsBinding = shortcuts.forceFullscreen;
        const isDefaultFKey = fsBinding === "KeyF";
        if (!action && isDefaultFKey && !e.shiftKey && (code === "KeyF" || e && (e.key === "f" || e.key === "F")) && isAnyFullscreenActive()) {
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
            if (isGloballyPaused && !isDomainExcluded() && currentConfig.deactivateHotkeyMode !== "deactivateOnly" && holdToReactivate > 0) {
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
                        showGlobalActionHUD(`Hold to Reactivate (${holdToReactivate}s)...`, targetController, {
                            spin: true,
                            persistWhileHolding: true
                        });
                    }
                }, 200);
                const timer = setTimeout(() => {
                    if (reactivateKeyHoldState) {
                        reactivateKeyHoldState.triggered = true;
                        if (isDomainExcluded()) return;
                        applyTabPauseState(false);
                        syncTabPauseState(false);
                        showGlobalActionHUD("Extension Reactivated", targetController, {
                            spin: true
                        });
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
                showGlobalActionHUD(`Extension Deactivated (${delay}s)`, targetController, {
                    spin: true,
                    reverse: true
                });
                autoReactivateEndTime = Date.now() + delay * 1e3;
                autoReactivateTimer = setTimeout(() => {
                    autoReactivateTimer = null;
                    autoReactivateEndTime = 0;
                    applyTabPauseState(false);
                    syncTabPauseState(false);
                    showGlobalActionHUD("Extension Reactivated", null, {
                        spin: true
                    });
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
            showGlobalActionHUD(isMuteAll ? "Muted All Videos" : currentConfig.pauseAllIncludeAudio === true ? "Paused All Media" : "Paused All Videos", null, {
                spin: true,
                reverse: true
            });
            return;
        }
        if (e.repeat) {
            const isReverseRepeatAction = action === "speedDown" || action === "volumeDown" || action === "shortSkipBackward" || action === "longSkipBackward" || action === "frameBackward";
            const isForwardRepeatAction = action === "speedUp" || action === "volumeUp" || action === "shortSkipForward" || action === "longSkipForward" || action === "frameForward" || action === "toggleSuperSpeed" || action === "toggleFavoriteSpeed" || action === "toggleMute" || action === "togglePlay" && spaceHoldState && spaceHoldState.isHolding2x;
            if (isReverseRepeatAction || isForwardRepeatAction) {
                isGlobalKeyDown = true;
                isGlobalKeyReverse = isReverseRepeatAction;
                if (typeof activeControllers !== "undefined" && activeControllers) {
                    for (const ctrl of activeControllers.values()) {
                        if (ctrl.hud && ctrl.hud.classList.contains("active") && !ctrl.hud.classList.contains("is-paused") && !ctrl.hud.classList.contains("is-center-icon")) {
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
        }
        if (isSegmentHandled && !action) {
            action = "segmentJump" + digitMatch;
        }
        let targetController = getActiveTargetController();
        if (!targetController || !targetController.video || !targetController.video.isConnected) {
            scanVideos();
            targetController = getActiveTargetController();
        }
        if (targetController && knownVideoIframes.size > 0) {
            const directTopCtrl = lastClientX >= 0 && lastClientY >= 0 ? findControllerUnderPointer(lastClientX, lastClientY) : null;
            if (!directTopCtrl) {
                const hoveredIframe = findTargetVideoIframe();
                if (hoveredIframe && lastHoveredVideoIframe === hoveredIframe) {
                    targetController = null;
                } else if (hoveredIframe && lastClientX >= 0 && lastClientY >= 0) {
                    try {
                        const ir = hoveredIframe.getBoundingClientRect();
                        if (ir && ir.width >= 40 && ir.height >= 40 && lastClientX >= ir.left - 14 && lastClientX <= ir.right + 14 && lastClientY >= ir.top - 14 && lastClientY <= ir.bottom + 14) {
                            targetController = null;
                        }
                    } catch (_) {}
                }
            }
        }
        if (!targetController || !targetController.video) {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                    const activeFs = document.fullscreenElement || document.webkitFullscreenElement;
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
                        const req = targetIframe.requestFullscreen || targetIframe.webkitRequestFullscreen;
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
            if (action && !isInteractiveInputElement(e)) {
                const targetIframe = findTargetVideoIframe();
                if (targetIframe && targetIframe.contentWindow) {
                    stopShortcutEvent(e);
                    activeInterceptedKeys.add(code);
                    if (action === "toggleVideoControls" && e.repeat) return;
                    forwardShortcutToChildIframe(targetIframe, {
                        action: action,
                        code: code,
                        repeat: !!e.repeat,
                        isKeyUp: false
                    });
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
        if (targetController._userRequestedPause && targetController._lastUserPauseAt) {
            targetController._lastUserPauseAt = Date.now();
        }
        if (typeof action === "string" && /^segmentJump[0-9]$/.test(action)) {
            if (!e.repeat) {
                targetController.seekToSegment(Number(action.slice(-1)));
            }
            return;
        }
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
                const wasPaused = getBaseWasPausedBeforeHold(targetController, targetController.video.paused);
                const timer = setTimeout(() => {
                    if (spaceHoldState && !spaceHoldState.isHolding2x) {
                        spaceHoldState.isHolding2x = true;
                        const ctrl = spaceHoldState.controller || targetController;
                        if (ctrl && ctrl.video && ctrl.video.isConnected) {
                            if (ctrl.video.paused) {
                                ctrl.video.play().catch(() => {});
                            }
                            ctrl.setSpeed(targetHoldSpeed, false, false, false);
                            ctrl.showActualSpeedHUD("Hold Speed", targetHoldSpeed);
                        }
                    }
                }, HOLD_BOOST_THRESHOLD_MS);
                spaceHoldState = {
                    code: code,
                    startTime: Date.now(),
                    previousSpeed: getBaseSpeedBeforeHold(targetController, currentRate),
                    wasPaused: wasPaused,
                    targetSpeed: targetHoldSpeed,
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
                        ctrl.showActualSpeedHUD("Hold Speed", targetHoldSpeed);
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
            if (!e.repeat) {
                isGlobalKeyReverse = false;
                targetController.setSpeed(1);
            }
            break;

          case "volumeUp":
            isGlobalKeyReverse = false;
            targetController.adjustVolume(currentConfig.volumeJump || .05);
            break;

          case "volumeDown":
            isGlobalKeyReverse = true;
            targetController.adjustVolume(-(currentConfig.volumeJump || .05));
            break;

          case "toggleMute":
            {
                const pinMuteHoldHud = ctrl => {
                    if (currentConfig.persistentSpeedBoostHUD !== false && ctrl && ctrl.video && ctrl.video.isConnected && typeof ctrl.showAuxHUD === "function") {
                        const actualMuted = !!(ctrl.video.muted || ctrl.video.volume === 0);
                        const effVol = typeof ctrl.getEffectiveVolume === "function" ? ctrl.getEffectiveVolume() : ctrl.video.volume || 0;
                        ctrl.showAuxHUD(actualMuted ? "0%" : `${Math.round(effVol * 100)}%`);
                    }
                };
                if (!e.repeat) {
                    if (muteHoldState && muteHoldState.timer) {
                        clearTimeout(muteHoldState.timer);
                    }
                    const expectedHoldMuted = !(targetController.video && (targetController.video.muted || targetController.video.volume === 0));
                    targetController.toggleMute();
                    const timer = setTimeout(() => {
                        if (muteHoldState && !muteHoldState.isHolding) {
                            muteHoldState.isHolding = true;
                            pinMuteHoldHud(muteHoldState.controller || targetController);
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
                    pinMuteHoldHud(muteHoldState.controller || targetController);
                } else if (muteHoldState && muteHoldState.isHolding) {
                    const ctrl = muteHoldState.controller || targetController;
                    if (ctrl && ctrl.video && ctrl.video.isConnected) {
                        const actualMuted = !!(ctrl.video.muted || ctrl.video.volume === 0);
                        if (actualMuted !== muteHoldState.expectedMuted) {
                            pinMuteHoldHud(ctrl);
                        }
                    }
                }
                break;
            }

          case "toggleFavoriteSpeed":
            {
                const targetFav = currentConfig.favoriteSpeed !== undefined && !isNaN(Number(currentConfig.favoriteSpeed)) && Number(currentConfig.favoriteSpeed) > 0 ? Number(currentConfig.favoriteSpeed) : 1.5;
                if (!e.repeat) {
                    if (favoriteSpeedHoldState && favoriteSpeedHoldState.timer) {
                        clearTimeout(favoriteSpeedHoldState.timer);
                    }
                    const currentRate = targetController.video.playbackRate || 1;
                    const wasPaused = getBaseWasPausedBeforeHold(targetController, targetController.video.paused);
                    const timer = setTimeout(() => {
                        if (favoriteSpeedHoldState && !favoriteSpeedHoldState.isHolding) {
                            favoriteSpeedHoldState.isHolding = true;
                            const ctrl = favoriteSpeedHoldState.controller || targetController;
                            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                                if (ctrl.video.paused) {
                                    ctrl.video.play().catch(() => {});
                                }
                                ctrl.setSpeed(targetFav, false, false, false);
                                ctrl.showActualSpeedHUD("Speed Preset 1", targetFav);
                            }
                        }
                    }, HOLD_BOOST_THRESHOLD_MS);
                    favoriteSpeedHoldState = {
                        code: code,
                        startTime: Date.now(),
                        previousSpeed: getBaseSpeedBeforeHold(targetController, currentRate),
                        wasPaused: wasPaused,
                        targetSpeed: targetFav,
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
                            ctrl.showActualSpeedHUD("Speed Preset 1", targetFav);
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
                    const wasPaused = getBaseWasPausedBeforeHold(targetController, targetController.video.paused);
                    const timer = setTimeout(() => {
                        if (superSpeedHoldState && !superSpeedHoldState.isHolding) {
                            superSpeedHoldState.isHolding = true;
                            const ctrl = superSpeedHoldState.controller || targetController;
                            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                                if (ctrl.video.paused) {
                                    ctrl.video.play().catch(() => {});
                                }
                                ctrl.setSpeed(targetSuper, false, false, false);
                                ctrl.showActualSpeedHUD("Speed Preset 2", targetSuper);
                            }
                        }
                    }, HOLD_BOOST_THRESHOLD_MS);
                    superSpeedHoldState = {
                        code: code,
                        startTime: Date.now(),
                        previousSpeed: getBaseSpeedBeforeHold(targetController, currentRate),
                        wasPaused: wasPaused,
                        targetSpeed: targetSuper,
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
                            ctrl.showActualSpeedHUD("Speed Preset 2", targetSuper);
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
            if (e.repeat) return;
            targetController.togglePiP();
            break;

          case "forceFullscreen":
            if (e.repeat) return;
            targetController.toggleFullscreen();
            break;

          case "toggleVideoControls":
            if (e.repeat) return;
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
    const handledKeyupEvents = new WeakSet;
    function handleKeyboardKeyUp(e) {
        if (cleanupIfInvalidated()) return;
        if (e && typeof e === "object") {
            if (handledKeyupEvents.has(e)) return;
            handledKeyupEvents.add(e);
        }
        if (!e.isTrusted && !e.isForwarded) return;
        if (isSettingsRecordingModalActive()) return;
        const isInInput = isInteractiveInputElement(e);
        const hasPendingHold = Boolean(spaceHoldState || superSpeedHoldState || favoriteSpeedHoldState || muteHoldState || frameHoldState || reactivateKeyHoldState || forwardedShortcutTargets.size > 0);
        if (isInInput && !hasPendingHold) return;
        if (e.ctrlKey || e.metaKey || e.altKey) {
            const hasActiveHoldOrIntercept = activeInterceptedKeys && activeInterceptedKeys.size > 0 || hasPendingHold || isGlobalKeyDown || typeof isAnyHoldActive === "function" && isAnyHoldActive();
            if (!hasActiveHoldOrIntercept) return;
        }
        const code = e.code || (isSpaceKey(null, e) ? "Space" : "");
        const shortcuts = currentConfig.keyboardShortcuts || {};
        if (!e.isForwarded && code && forwardedShortcutTargets.has(code)) {
            const targetIframe = forwardedShortcutTargets.get(code);
            forwardedShortcutTargets.delete(code);
            if (targetIframe && targetIframe.isConnected) {
                forwardShortcutToChildIframe(targetIframe, {
                    code: code,
                    isKeyUp: true
                });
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
            if (spaceHoldState || superSpeedHoldState || favoriteSpeedHoldState || muteHoldState || frameHoldState || clickHoldState) {
                const savedReactivate = reactivateKeyHoldState;
                reactivateKeyHoldState = null;
                releaseAllHoldStates();
                reactivateKeyHoldState = savedReactivate;
            } else {
                activeInterceptedKeys.clear();
                isGlobalKeyDown = false;
                onHoldStateReleased();
                isGlobalKeyReverse = false;
            }
            return;
        }
        const playKey = shortcuts.togglePlay !== undefined ? shortcuts.togglePlay : "Space";
        const isPlaySpaceAssigned = matchKeyToAction(playKey, "Space", null, false, false);
        const isSpaceRelease = isPlaySpaceAssigned && isSpaceKey(code, e) || Boolean(spaceHoldState && (code === spaceHoldState.code || isSpaceKey(spaceHoldState.code, null) && isSpaceKey(code, e)));
        const isIntercepted = activeInterceptedKeys.has(code) || isSpaceRelease && activeInterceptedKeys.has("Space");
        activeInterceptedKeys.delete(code);
        if (isSpaceRelease) activeInterceptedKeys.delete("Space");
        if (!isInInput && (isIntercepted || isPlaySpaceAssigned && isSpaceRelease)) {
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
            const wasPaused = spaceHoldState.wasPaused;
            const startTime = spaceHoldState.startTime;
            const wasHolding = spaceHoldState.isHolding2x || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            spaceHoldState.isHolding2x = false;
            spaceHoldState = null;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    lastPlayPauseTap = null;
                    if (!isActualSpeedHoldActive(ctrl)) {
                        ctrl.setSpeed(prevSpeed, true, false, false);
                        const seqAfterRestore = ctrl._speedEditSeq || 0;
                        dismissYouTubeSpeedmaster();
                        if (wasPaused) {
                            pauseVideoBypassingBgPlay(ctrl.video);
                            ctrl.showHUD("Paused", false, true);
                        } else {
                            ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                        }
                        setTimeout(() => {
                            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                                if ((ctrl._speedEditSeq || 0) === seqAfterRestore && !isActualSpeedHoldActive(ctrl)) {
                                    if (Math.abs(ctrl.video.playbackRate - prevSpeed) > .01) {
                                        ctrl.setSpeed(prevSpeed, true, false, false);
                                    }
                                }
                                dismissYouTubeSpeedmaster();
                            }
                        }, 50);
                    } else {
                        reapplyRemainingSpeedHold(ctrl);
                    }
                } else {
                    handlePlayPauseTap(ctrl, startTime);
                }
            }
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
            const wasPaused = superSpeedHoldState.wasPaused;
            const wasHolding = superSpeedHoldState.isHolding || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            superSpeedHoldState.isHolding = false;
            superSpeedHoldState = null;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    if (!isActualSpeedHoldActive(ctrl)) {
                        ctrl.setSpeed(prevSpeed, true, false, false);
                        dismissYouTubeSpeedmaster();
                        if (wasPaused) {
                            pauseVideoBypassingBgPlay(ctrl.video);
                            ctrl.showHUD("Paused", false, true);
                        } else {
                            ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                        }
                    } else {
                        reapplyRemainingSpeedHold(ctrl);
                    }
                } else {
                    ctrl.toggleSuperSpeed();
                }
            }
        }
        if (favoriteSpeedHoldState && (code === favoriteSpeedHoldState.code || matchKeyToAction(shortcuts.toggleFavoriteSpeed, code, e, false, false))) {
            if (favoriteSpeedHoldState.timer) {
                clearTimeout(favoriteSpeedHoldState.timer);
                favoriteSpeedHoldState.timer = null;
            }
            const holdTime = Date.now() - favoriteSpeedHoldState.startTime;
            const ctrl = favoriteSpeedHoldState.controller;
            const prevSpeed = favoriteSpeedHoldState.previousSpeed;
            const wasPaused = favoriteSpeedHoldState.wasPaused;
            const wasHolding = favoriteSpeedHoldState.isHolding || holdTime >= HOLD_BOOST_THRESHOLD_MS;
            favoriteSpeedHoldState.isHolding = false;
            favoriteSpeedHoldState = null;
            if (ctrl && ctrl.video && ctrl.video.isConnected) {
                if (wasHolding) {
                    if (!isActualSpeedHoldActive(ctrl)) {
                        ctrl.setSpeed(prevSpeed, true, false, false);
                        dismissYouTubeSpeedmaster();
                        if (wasPaused) {
                            pauseVideoBypassingBgPlay(ctrl.video);
                            ctrl.showHUD("Paused", false, true);
                        } else {
                            ctrl.showHUD(formatSpeedHUD(prevSpeed), false, true);
                        }
                    } else {
                        reapplyRemainingSpeedHold(ctrl);
                    }
                } else {
                    ctrl.toggleFavoriteSpeed();
                }
            }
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
        const hasSpecificHold = Boolean(isGlobalPointerDown || spaceHoldState && spaceHoldState.isHolding2x || superSpeedHoldState && superSpeedHoldState.isHolding || favoriteSpeedHoldState && favoriteSpeedHoldState.isHolding || muteHoldState && muteHoldState.isHolding || clickHoldState && clickHoldState.isHolding || reactivateKeyHoldState && reactivateKeyHoldState.hudShown || frameHoldState);
        if (activeInterceptedKeys.size === 0 && !hasSpecificHold) {
            isGlobalKeyDown = false;
            isGlobalKeyReverse = false;
        }
        onHoldStateReleased();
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
        if (forwardedShortcutTargets.size > 0 || knownVideoIframes.size > 0) {
            const iframesToRelease = new Set(forwardedShortcutTargets.values());
            forwardedShortcutTargets.clear();
            for (const ifr of knownVideoIframes) {
                if (ifr && ifr.isConnected) iframesToRelease.add(ifr);
            }
            for (const ifr of iframesToRelease) {
                if (ifr && ifr.isConnected) {
                    forwardShortcutToChildIframe(ifr, {
                        code: "",
                        isKeyUp: true,
                        releaseAll: true
                    });
                }
            }
        }
        onHoldStateReleased();
    }
    function onWindowBlur(e) {
        if (e && e.type === "blur" && e.target && e.target !== window && e.target !== document) return;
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
            if (knownVideoIframes.has(e.target)) {
                lastHoveredVideoIframe = e.target;
                if (!isActInput && document.activeElement !== e.target) {
                    try {
                        e.target.focus({
                            preventScroll: true
                        });
                    } catch (err) {}
                }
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
            topHUDHost.className = "omni-shadow-host omni-top-hud-host" + (isCursorCurrentlyHidden ? " omni-cursor-hidden" : "");
            topHUDHost.style.setProperty("position", "absolute", "important");
            topHUDHost.style.setProperty("top", "0", "important");
            topHUDHost.style.setProperty("left", "0", "important");
            topHUDHost.style.setProperty("width", "0", "important");
            topHUDHost.style.setProperty("height", "0", "important");
            topHUDHost.style.setProperty("z-index", "2147483647", "important");
            topHUDHost.style.setProperty("pointer-events", "none", "important");
            topHUDHost.style.setProperty("display", "block", "important");
            topHUDShadow = topHUDHost.attachShadow({
                mode: "closed"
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
        const activeFsEl = document.fullscreenElement || document.webkitFullscreenElement || null;
        if (activeFsEl) {
            const nonContainerTags = new Set([ "VIDEO", "IFRAME", "OBJECT", "EMBED", "CANVAS", "IMG", "SVG" ]);
            let mountParent = document.body || document.documentElement;
            let useTopLayer = false;
            if (activeFsEl.shadowRoot && activeFsEl.shadowRoot.mode === "open") {
                mountParent = activeFsEl.shadowRoot;
                ensureGlobalOmniHostStyle(mountParent);
            } else if (activeFsEl === document.documentElement && document.body) {
                mountParent = document.body;
            } else if (activeFsEl.tagName && nonContainerTags.has(activeFsEl.tagName.toUpperCase())) {
                mountParent = document.body || document.documentElement;
                useTopLayer = true;
            } else {
                mountParent = activeFsEl;
            }
            if (mountParent && topHUDHost.parentNode !== mountParent) {
                mountParent.appendChild(topHUDHost);
            }
            if (useTopLayer && typeof topHUDHost.showPopover === "function") {
                try {
                    if (!topHUDHost.hasAttribute("popover")) topHUDHost.setAttribute("popover", "manual");
                    if (!(typeof topHUDHost.matches === "function" && topHUDHost.matches(":popover-open"))) {
                        topHUDHost.showPopover();
                    }
                } catch (_) {}
            } else if (topHUDHost.hasAttribute("popover")) {
                try {
                    if (typeof topHUDHost.matches === "function" && topHUDHost.matches(":popover-open") && typeof topHUDHost.hidePopover === "function") {
                        topHUDHost.hidePopover();
                    }
                } catch (_) {}
                try {
                    topHUDHost.removeAttribute("popover");
                } catch (_) {}
            }
        } else {
            const defParent = document.body || document.documentElement;
            if (defParent && topHUDHost.parentNode !== defParent) {
                defParent.appendChild(topHUDHost);
            }
            if (topHUDHost.hasAttribute("popover")) {
                try {
                    if (typeof topHUDHost.matches === "function" && topHUDHost.matches(":popover-open") && typeof topHUDHost.hidePopover === "function") {
                        topHUDHost.hidePopover();
                    }
                } catch (_) {}
                try {
                    topHUDHost.removeAttribute("popover");
                } catch (_) {}
            }
        }
        const themePreset = currentConfig.theme && currentConfig.theme !== "custom" && THEME_PRESETS[currentConfig.theme] ? THEME_PRESETS[currentConfig.theme] : null;
        const safeHex = (val, fallback) => typeof val === "string" && /^#[0-9a-f]{3,8}$/i.test(val.trim()) ? val.trim() : fallback;
        const activeCol = safeHex(themePreset ? themePreset.activeColor : currentConfig.activeColor, THEME_PRESETS.monochrome.activeColor);
        const btnBg = safeHex(themePreset ? themePreset.buttonBgColor : currentConfig.buttonBgColor, THEME_PRESETS.monochrome.buttonBgColor);
        const controlsCol = safeHex(themePreset ? themePreset.buttonsColor : currentConfig.buttonsColor, THEME_PRESETS.monochrome.buttonsColor);
        const stateCol = safeHex(themePreset ? themePreset.activeStateColor : currentConfig.activeStateColor, THEME_PRESETS.monochrome.activeStateColor);
        topHUDHost.removeAttribute("data-theme");
        topHUDEl.removeAttribute("data-theme");
        topHUDHost.style.setProperty("--omni-active-color", activeCol);
        topHUDHost.style.setProperty("--omni-btn-bg", btnBg);
        topHUDHost.style.setProperty("--omni-controls-color", controlsCol);
        topHUDHost.style.setProperty("--omni-state-color", stateCol);
        topHUDHost.style.setProperty("--omni-opacity", currentConfig.opacity !== undefined ? currentConfig.opacity : .9);
        topHUDEl.classList.toggle("no-glow", currentConfig.glowEnabled === false);
        const isPaused = text === "Paused";
        const isPlaying = text === "Playing";
        const isMuted = text === "Muted";
        const isUnmuted = text === "Unmuted";
        const isCenterIconOnly = isPaused || isPlaying || isMuted || isUnmuted;
        const isSkipForward = /^\+\s*\d/.test(text);
        const isSkipBackward = /^-\s*\d/.test(text);
        const isSkipHud = isSkipForward || isSkipBackward;
        const hudText = topHUDEl.querySelector(".hud-text");
        if (hudText) {
            if (isCenterIconOnly) {
                hudText.textContent = "";
            } else if (isSkipHud) {
                const signSpan = document.createElement("span");
                signSpan.className = "hud-skip-sign";
                signSpan.textContent = isSkipForward ? "+" : "-";
                const stripped = text.replace(/^[+-]\s*/, "");
                const partsMatch = stripped.match(/^(\d+(?:\.\d+)?)(?:\s*([a-z]+))?$/i);
                const numSpan = document.createElement("span");
                numSpan.className = "hud-skip-num";
                numSpan.textContent = partsMatch ? partsMatch[1] : stripped;
                if (partsMatch && partsMatch[2]) {
                    const unitSpan = document.createElement("span");
                    unitSpan.className = "hud-skip-unit";
                    unitSpan.textContent = partsMatch[2];
                    hudText.replaceChildren(signSpan, numSpan, unitSpan);
                } else {
                    hudText.replaceChildren(signSpan, numSpan);
                }
            } else {
                hudText.textContent = text;
            }
        }
        topHUDEl.classList.toggle("is-paused", isPaused);
        topHUDEl.classList.toggle("is-playing", isPlaying);
        topHUDEl.classList.toggle("is-muted", isMuted);
        topHUDEl.classList.toggle("is-unmuted", isUnmuted);
        topHUDEl.classList.toggle("is-center-icon", isCenterIconOnly);
        topHUDEl.classList.toggle("is-skip-hud", isSkipHud);
        topHUDEl.classList.toggle("is-skip-forward", isSkipForward);
        topHUDEl.classList.toggle("is-skip-backward", isSkipBackward);
        topHUDEl.classList.add("active");
        if (isSkipHud) {
            const chevronEl = topHUDEl.querySelector(".hud-icon-chevron");
            if (chevronEl) {
                chevronEl.classList.remove("is-drifting");
                void chevronEl.offsetWidth;
                chevronEl.classList.add("is-drifting");
            }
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
        let left, top;
        if (isCenterIconOnly) {
            left = Math.round(rect.left + rect.width / 2);
            top = Math.round(rect.top + rect.height / 2);
        } else if (isSkipHud) {
            const rawLeft = Math.round(rect.left + rect.width * (isSkipForward ? .93 : .07));
            const halfSkipW = Math.max(24, Math.round((topHUDEl.offsetWidth || 80) * hudScale / 2));
            left = Math.max(12 + halfSkipW, Math.min(contWidth - 12 - halfSkipW, rawLeft));
            top = Math.round(rect.top + rect.height / 2);
        } else {
            left = Math.round(rect.left + rect.width / 2);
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
            top = Math.max(12, Math.round(rect.top + topMargin));
        }
        topHUDEl.style.left = `${left}px`;
        topHUDEl.style.top = `${top}px`;
        const iconSvg = topHUDEl.querySelector(".hud-icon-omni svg");
        if (iconSvg && !isCenterIconOnly && !isSkipHud) {
            iconSvg.style.transition = "";
            if (!stopSpin) {
                topHUDAngle += isReverse ? -120 : 120;
                iconSvg.style.transform = `rotate(${topHUDAngle}deg)`;
            }
        }
        if (topHUDTimer) clearTimeout(topHUDTimer);
        const durationMs = isCenterIconOnly ? 480 : isSkipHud ? 560 : 850;
        topHUDTimer = setTimeout(() => {
            if (topHUDEl) topHUDEl.classList.remove("active");
        }, durationMs);
    }
    function onCrossFrameMessage(ev) {
        if (cleanupIfInvalidated()) return;
        if (!ev || !ev.data) return;
        if (ev.data.type === "gvc_parent_ready") {
            if (window !== window.top && ev.source === window.parent && !isParentFrameBound) {
                const now = Date.now();
                if (now - lastParentReadyBindAt >= 300) {
                    lastParentReadyBindAt = now;
                    requestParentFrameBind(!isGloballyPaused && !isDomainExcluded() && (activeControllers.size > 0 || knownVideoIframes.size > 0), {
                        force: true
                    });
                }
            }
            return;
        }
        if (ev.data.type !== "gvc_child_bind" || typeof ev.data.nonce !== "string") return;
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        const iframes = findAllIframes(document);
        let matchedIframe = null;
        for (let i = 0; i < iframes.length; i++) {
            try {
                if (iframes[i].contentWindow === ev.source) {
                    matchedIframe = iframes[i];
                    break;
                }
            } catch (err) {}
        }
        if (!matchedIframe || !isExtensionValid()) return;
        const nonce = ev.data.nonce;
        try {
            chrome.runtime.sendMessage({
                type: "resolveChildFrameBind",
                nonce: nonce
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (!res || !res.ok || typeof res.frameId !== "number" || res.frameId <= 0) return;
                if (!matchedIframe.isConnected) return;
                iframeFrameIds.set(matchedIframe, res.frameId);
                frameIdToIframe.set(res.frameId, matchedIframe);
                if (res.hasVideo) {
                    knownVideoIframes.add(matchedIframe);
                    if (window !== window.top) notifyParentOfVideoPresence();
                }
                if (res.isHover) {
                    knownVideoIframes.add(matchedIframe);
                    lastHoveredVideoIframe = matchedIframe;
                    if (window !== window.top) notifyParentOfHover();
                }
            });
        } catch (_) {}
    }
    async function start() {
        if (cleanupIfInvalidated()) return;
        window.addEventListener("keydown", handleKeyboardShortcut, true);
        window.addEventListener("keyup", handleKeyboardKeyUp, true);
        document.addEventListener("keydown", handleKeyboardShortcut, true);
        document.addEventListener("keyup", handleKeyboardKeyUp, true);
        window.addEventListener("blur", onWindowBlur, true);
        window.addEventListener("message", onCrossFrameMessage, true);
        try {
            const existingIframes = findAllIframes(document);
            for (let i = 0; i < existingIframes.length; i++) {
                try {
                    if (existingIframes[i].contentWindow) {
                        existingIframes[i].contentWindow.postMessage({
                            type: "gvc_parent_ready"
                        }, "*");
                    }
                } catch (_) {}
            }
        } catch (_) {}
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
        transitionUpdateRaf = null;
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
        syncBackgroundPlayState(currentConfig.backgroundPlay !== false);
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
        const observeRoot = document.documentElement || document.body;
        if (observeRoot) {
            if (observer) observer.observe(observeRoot, {
                childList: true,
                subtree: true
            });
        } else {
            document.addEventListener("DOMContentLoaded", () => {
                if (cleanupIfInvalidated()) return;
                const readyRoot = document.documentElement || document.body;
                if (observer && readyRoot) {
                    observer.observe(readyRoot, {
                        childList: true,
                        subtree: true
                    });
                }
                scanVideos();
            });
        }
        onGlobalFullscreen = () => {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (window === window.top && isExtensionValid() && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
                try {
                    chrome.runtime.sendMessage({
                        type: "topFrameFullscreenState",
                        active: !!fsEl
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (e) {}
            }
            if (fsEl) {
                if (activeControllers.size === 0) {
                    scanVideos();
                } else {
                    setTimeout(() => {
                        if (!cleanupIfInvalidated()) scanVideos();
                    }, 180);
                }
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
                        const needsNativeCheck = !ctrl._isPageFullscreen && !ctrl._wasControlsForcedBeforeFs && ctrl.isControlsForced;
                        const hasNative = needsNativeCheck && typeof ctrl.hasNativePlayerControls === "function" && ctrl.hasNativePlayerControls();
                        if (hasNative) {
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
                        const curFs = document.fullscreenElement || document.webkitFullscreenElement;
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
                }
            }
        };
        document.addEventListener("fullscreenchange", onGlobalFullscreen);
        document.addEventListener("webkitfullscreenchange", onGlobalFullscreen);
        lastObservedUrl = window.location.href;
        onSPANavigation = () => {
            if (cleanupIfInvalidated()) return;
            lastObservedUrl = window.location.href;
            const prevGloballyPaused = isGloballyPaused;
            isGloballyPaused = isDomainExcluded() || isTabPaused;
            if (typeof syncBackgroundPlayState === "function") {
                syncBackgroundPlayState(currentConfig.backgroundPlay !== false);
            }
            syncWheelListener();
            activeControllers.forEach(ctrl => {
                if (ctrl && ctrl._isPageFullscreen && typeof ctrl.exitForcedFullscreen === "function") {
                    ctrl.exitForcedFullscreen();
                }
            });
            const domainControlsForced = isDomainControlsForced();
            const prevControlsForcedGlobal = isControlsForcedGlobal;
            isControlsForcedGlobal = domainControlsForced ? true : null;
            if (prevControlsForcedGlobal !== isControlsForcedGlobal) {
                activeControllers.forEach(ctrl => {
                    if (!ctrl) return;
                    ctrl.isControlsForced = domainControlsForced;
                    if (ctrl.controlsBar) {
                        if (domainControlsForced) {
                            ctrl.controlsBar.classList.remove("hidden");
                            if (typeof ctrl.updateControlsBarState === "function") ctrl.updateControlsBarState();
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
            if (isGloballyPaused) {
                if (prevGloballyPaused !== isGloballyPaused) {
                    activeControllers.forEach(ctrl => {
                        if (ctrl && typeof ctrl.updateVisibility === "function") {
                            ctrl.updateVisibility();
                        }
                    });
                }
                reportVideoPresence();
                return;
            }
            scanVideos();
            if (prevGloballyPaused !== isGloballyPaused) {
                activeControllers.forEach(ctrl => {
                    if (ctrl && typeof ctrl.updateVisibility === "function") {
                        ctrl.updateVisibility();
                    }
                });
            }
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
        try {
            if (window.navigation && typeof window.navigation.addEventListener === "function") {
                window.navigation.addEventListener("navigatesuccess", onSPANavigation);
            }
        } catch (_) {}
        startPeriodicCleanupIfNeeded();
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
