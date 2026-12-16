const DEFAULT_CONFIG = {
    maxSpeed: 4,
    speedJump: .25,
    volumeJump: .05,
    favoriteSpeed: 1.5,
    superSpeed: 2.5,
    holdSpaceSpeedEnabled: true,
    holdSpaceSpeed: 2,
    doubleTapPlayPauseAction: "default",
    persistentSpeedBoostHUD: true,
    shortSkipDuration: 5,
    longSkipDuration: 10,
    theme: "monochrome",
    buttonBgColor: "#18181b",
    activeColor: "#e8e8e8",
    buttonsColor: "#9e9e9e",
    activeStateColor: "#ffffff",
    opacity: .9,
    overlaySize: 1,
    glowEnabled: true,
    showHotkeyHUD: true,
    autoMinimize: true,
    autoMinimizeTimeout: 2500,
    autoHideButtons: true,
    autoHideButtonsTimeout: 2500,
    controlsBarPinned: false,
    defaultHidden: false,
    showTooltips: true,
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
    feedAutoScanScroll: true,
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

chrome.runtime.onInstalled.addListener(async details => {
    try {
        let syncCfg = null;
        let localCfg = null;
        try {
            if (chrome.storage && chrome.storage.sync) {
                const existingSync = await chrome.storage.sync.get("config");
                if (existingSync && existingSync.config && typeof existingSync.config === "object") {
                    syncCfg = existingSync.config;
                }
            }
        } catch (e) {}
        try {
            if (chrome.storage && chrome.storage.local) {
                const existingLocal = await chrome.storage.local.get("config");
                if (existingLocal && existingLocal.config && typeof existingLocal.config === "object") {
                    localCfg = existingLocal.config;
                }
            }
        } catch (e) {}
        const hasExistingConfig = Boolean(syncCfg || localCfg);
        let initCfg = hasExistingConfig ? Object.assign({}, syncCfg || {}, localCfg || {}) : {
            ...DEFAULT_CONFIG
        };
        if (!initCfg.layoutDetected) {
            const lang = (navigator.language || "").toLowerCase();
            if (lang.startsWith("fr")) {
                initCfg.keyboardLayout = "azerty";
                initCfg.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS.azerty);
            } else if (lang.startsWith("de")) {
                initCfg.keyboardLayout = "qwertz";
                initCfg.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS.qwertz);
            } else if (lang.startsWith("ru") || lang.startsWith("uk") || lang.startsWith("bg") || lang.startsWith("be") || lang.startsWith("sr")) {
                initCfg.keyboardLayout = "cyrillic";
                initCfg.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS.cyrillic);
            } else if (lang.startsWith("ar")) {
                initCfg.keyboardLayout = "arabic";
                initCfg.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS.arabic);
            }
            if (hasExistingConfig) {
                initCfg.layoutDetected = true;
            }
        }
        const merged = Object.assign({}, DEFAULT_CONFIG, initCfg);
        merged.layoutDetected = hasExistingConfig ? true : Boolean(initCfg.layoutDetected);
        if (!Array.isArray(merged.videoControls) || merged.videoControls.length === 0) {
            merged.videoControls = [ ...DEFAULT_CONFIG.videoControls ];
        } else {
            merged.videoControls = [ ...merged.videoControls ];
        }
        if (merged.controllerPosition !== "topLeft" && merged.controllerPosition !== "topRight") {
            merged.controllerPosition = DEFAULT_CONFIG.controllerPosition;
        }
        if (merged.controlsTrigger !== "hover" && merged.controlsTrigger !== "click") {
            merged.controlsTrigger = DEFAULT_CONFIG.controlsTrigger;
        }
        if (typeof merged.controlsFadeInDelay !== "number" || isNaN(merged.controlsFadeInDelay)) {
            merged.controlsFadeInDelay = DEFAULT_CONFIG.controlsFadeInDelay;
        } else {
            merged.controlsFadeInDelay = Math.max(0, Math.min(2, merged.controlsFadeInDelay));
        }
        if (typeof merged.hideControlsDuration !== "number" || isNaN(merged.hideControlsDuration)) {
            merged.hideControlsDuration = DEFAULT_CONFIG.hideControlsDuration;
        } else {
            merged.hideControlsDuration = Math.max(0, Math.min(60, merged.hideControlsDuration));
        }
        if (typeof merged.hideCursorOnInactivity !== "boolean") {
            merged.hideCursorOnInactivity = DEFAULT_CONFIG.hideCursorOnInactivity;
        }
        if (typeof merged.hideCursorTimeout !== "number" || isNaN(merged.hideCursorTimeout)) {
            merged.hideCursorTimeout = DEFAULT_CONFIG.hideCursorTimeout;
        }
        if (typeof merged.controlsBarPinned !== "boolean") {
            merged.controlsBarPinned = DEFAULT_CONFIG.controlsBarPinned;
        }
        if (typeof merged.persistentSpeedBoostHUD !== "boolean") {
            merged.persistentSpeedBoostHUD = DEFAULT_CONFIG.persistentSpeedBoostHUD;
        }
        if (merged.segmentControl1To9 !== "force" && merged.segmentControl1To9 !== "doNothing") {
            merged.segmentControl1To9 = DEFAULT_CONFIG.segmentControl1To9;
        }
        if (![ "default", "boost", "favorite", "super" ].includes(merged.holdClickAction)) {
            merged.holdClickAction = DEFAULT_CONFIG.holdClickAction;
        }
        if (initCfg && initCfg.doubleTapPlayPauseAction === undefined && initCfg.doubleTapPlayPauseFullscreen === true) {
            merged.doubleTapPlayPauseAction = "fullscreen";
        } else if (![ "default", "fullscreen", "boost" ].includes(merged.doubleTapPlayPauseAction)) {
            merged.doubleTapPlayPauseAction = DEFAULT_CONFIG.doubleTapPlayPauseAction;
        }
        delete merged.doubleTapPlayPauseFullscreen;
        if (typeof merged.defaultProgressBar !== "boolean") {
            merged.defaultProgressBar = merged.defaultProgressBarState === "show";
        }
        if (typeof merged.maxSpeed !== "number" || isNaN(merged.maxSpeed)) {
            merged.maxSpeed = DEFAULT_CONFIG.maxSpeed;
        } else {
            merged.maxSpeed = Math.max(2, Math.min(16, merged.maxSpeed));
        }
        if (typeof merged.autoReactivateDelay !== "number" || isNaN(merged.autoReactivateDelay)) {
            merged.autoReactivateDelay = 0;
        } else {
            merged.autoReactivateDelay = Math.max(0, Math.min(60, merged.autoReactivateDelay));
        }
        if (typeof merged.holdToReactivateDelay !== "number" || isNaN(merged.holdToReactivateDelay)) {
            merged.holdToReactivateDelay = 0;
        } else {
            merged.holdToReactivateDelay = Math.max(0, Math.min(60, merged.holdToReactivateDelay));
        }
        if (typeof merged.showHotkeyHUD !== "boolean") {
            merged.showHotkeyHUD = DEFAULT_CONFIG.showHotkeyHUD;
        }
        if (typeof merged.defaultMuted !== "boolean") {
            merged.defaultMuted = merged.defaultAudioState === "mute";
        }
        if (typeof merged.defaultSpeedEnabled !== "boolean") {
            merged.defaultSpeedEnabled = typeof merged.defaultSpeed === "number" && !isNaN(merged.defaultSpeed) && Math.abs(merged.defaultSpeed - 1) > .01;
        }
        if (typeof merged.defaultVolumeEnabled !== "boolean") {
            const normDefVol = typeof merged.defaultVolume === "number" && !isNaN(merged.defaultVolume) ? merged.defaultVolume > 6 ? merged.defaultVolume / 100 : merged.defaultVolume : 1;
            merged.defaultVolumeEnabled = !!(merged.defaultMuted || merged.defaultAudioState === "mute" || Math.abs(normDefVol - 1) > .01);
        }
        if (Array.isArray(merged.siteControlsRules) && merged.siteControlsRules.length === 1 && merged.siteControlsRules[0] === "instagram.com") {
            merged.siteControlsRules = [];
        } else if (!Array.isArray(merged.siteControlsRules)) {
            merged.siteControlsRules = [];
        }
        delete merged.showPlusMinusButtons;
        delete merged.tooltipsEnabled;
        delete merged.loopUnderWidget;
        delete merged.loopOverlayEnabled;
        merged.keyboardShortcuts = Object.assign({}, DEFAULT_CONFIG.keyboardShortcuts, initCfg.keyboardShortcuts || {});
        if (!merged.keyboardShortcuts.forceFullscreen) {
            merged.keyboardShortcuts.forceFullscreen = "KeyF";
        }
        if (merged.glowEnabled === undefined) {
            merged.glowEnabled = true;
        }
        if (merged.deactivateHotkeyMode === undefined) {
            merged.deactivateHotkeyMode = "deactivateOnly";
        }
        if (merged.keyboardShortcuts.toggleDeactivate === undefined) {
            merged.keyboardShortcuts.toggleDeactivate = "KeyT";
        }
        if (merged.keyboardShortcuts.nextVideo === undefined) {
            merged.keyboardShortcuts.nextVideo = "KeyK";
        }
        if (merged.keyboardShortcuts.prevVideo === undefined) {
            merged.keyboardShortcuts.prevVideo = "KeyJ";
        }
        if (!merged.keyboardShortcuts.toggleVideoControls) {
            merged.keyboardShortcuts.toggleVideoControls = "KeyO";
        }
        if (merged.keyboardShortcuts.toggleCleanView === undefined) {
            merged.keyboardShortcuts.toggleCleanView = merged.keyboardLayout === "qwertz" ? "KeyZ" : "KeyY";
        }
        if (merged.keyboardShortcuts.toggleMirror === undefined) {
            merged.keyboardShortcuts.toggleMirror = "KeyU";
        }
        if (merged.keyboardShortcuts.toggleFill === undefined) {
            merged.keyboardShortcuts.toggleFill = "KeyI";
        }
        if (hasExistingConfig && !merged.shortcutsDefaultsUpdatedV2) {
            if (merged.keyboardLayout !== "custom") {
                const sc = merged.keyboardShortcuts;
                if (sc) {
                    if (sc.togglePlay === "Space" || Array.isArray(sc.togglePlay) && sc.togglePlay.length === 1 && sc.togglePlay[0] === "Space") {
                        sc.togglePlay = [ "Space", "NumpadEnter" ];
                    }
                }
            }
            merged.shortcutsDefaultsUpdatedV2 = true;
        }
        if (hasExistingConfig && !merged.shortcutsDefaultsUpdatedV3) {
            if (merged.keyboardLayout !== "custom") {
                const sc = merged.keyboardShortcuts;
                if (sc) {
                    const removeDefaultKey = (actId, keyToRemove, defaultKeys) => {
                        let v = sc[actId];
                        if (Array.isArray(v) && v.length === 2 && v.includes(keyToRemove) && defaultKeys.some(dk => v.includes(dk))) {
                            sc[actId] = v.filter(k => k !== keyToRemove);
                            if (sc[actId].length === 1) sc[actId] = sc[actId][0];
                        }
                    };
                    removeDefaultKey("volumeUp", "ArrowUp", [ "KeyW", "KeyZ" ]);
                    removeDefaultKey("volumeDown", "ArrowDown", [ "KeyS" ]);
                }
            }
            merged.shortcutsDefaultsUpdatedV3 = true;
        }
        if (hasExistingConfig && !merged.shortcutsDefaultsUpdatedV4) {
            if (merged.keyboardLayout !== "custom") {
                const sc = merged.keyboardShortcuts;
                if (sc && sc.togglePlay) {
                    const tp = sc.togglePlay;
                    if (Array.isArray(tp) && tp.length === 3 && tp.includes("Space") && tp.includes("Enter") && tp.includes("NumpadEnter")) {
                        sc.togglePlay = [ "Space", "NumpadEnter" ];
                    }
                }
            }
            merged.shortcutsDefaultsUpdatedV4 = true;
        }
        merged.shortcutsDefaultsUpdatedV2 = true;
        merged.shortcutsDefaultsUpdatedV3 = true;
        merged.shortcutsDefaultsUpdatedV4 = true;
        const serializedBytes = (new TextEncoder).encode(JSON.stringify({
            config: merged
        })).length;
        const SYNC_ITEM_SAFE_LIMIT = 8100;
        if (serializedBytes <= SYNC_ITEM_SAFE_LIMIT && chrome.storage && chrome.storage.sync) {
            try {
                await chrome.storage.sync.set({
                    config: merged
                });
                if (chrome.storage.local) {
                    chrome.storage.local.remove("config").catch(() => {});
                }
            } catch (syncErr) {
                if (chrome.storage.local) {
                    await chrome.storage.local.set({
                        config: merged
                    });
                    const errMsg = String(syncErr && syncErr.message || syncErr || "");
                    const isRateLimit = /MAX_WRITE_OPERATIONS/i.test(errMsg);
                    if (!isRateLimit && chrome.storage.sync) {
                        chrome.storage.sync.remove("config").catch(() => {});
                    }
                } else {
                    throw syncErr;
                }
            }
        } else if (chrome.storage && chrome.storage.local) {
            await chrome.storage.local.set({
                config: merged
            });
            if (chrome.storage.sync) {
                chrome.storage.sync.remove("config").catch(() => {});
            }
        }
    } catch (err) {
        console.error("Failed to initialize Universal Video Controller settings:", err);
    }
});

const ICONS_ACTIVE = {
    16: "icons/icon16.png",
    32: "icons/icon32.png",
    48: "icons/icon48.png",
    64: "icons/icon64.png",
    128: "icons/icon128.png"
};

const ICONS_GRAY = {
    16: "icons/icon16_gray.png",
    32: "icons/icon32_gray.png",
    48: "icons/icon48_gray.png",
    64: "icons/icon64_gray.png",
    128: "icons/icon128_gray.png"
};

const storageSession = typeof chrome !== "undefined" && chrome.storage && chrome.storage.session ? chrome.storage.session : typeof chrome !== "undefined" && chrome.storage && chrome.storage.local ? chrome.storage.local : null;

const tabVideoCounts = new Map;

const tabIconStates = new Map;

const tabFrameSecrets = new Map;

function getOrCreateTabFrameSecrets(tabId) {
    const numericTabId = Number(tabId);
    if (tabFrameSecrets.has(numericTabId)) return tabFrameSecrets.get(numericTabId);
    const makeRand = () => {
        const buf = new Uint32Array(4);
        crypto.getRandomValues(buf);
        return Array.from(buf, n => n.toString(36)).join("-");
    };
    const secrets = {
        c2p: makeRand(),
        p2c: makeRand()
    };
    tabFrameSecrets.set(numericTabId, secrets);
    persistTabFrameSecrets();
    return secrets;
}

function persistTabFrameSecrets() {
    if (!storageSession) return;
    const doPersist = () => {
        try {
            const obj = {};
            for (const [tid, sec] of tabFrameSecrets.entries()) {
                if (sec && typeof sec.c2p === "string" && typeof sec.p2c === "string") {
                    obj[String(tid)] = {
                        c2p: sec.c2p,
                        p2c: sec.p2c
                    };
                }
            }
            storageSession.set({
                tabFrameSecrets: obj
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {}
            });
        } catch (e) {}
    };
    if (stateRestoredPromise) {
        stateRestoredPromise.then(doPersist);
    } else {
        doPersist();
    }
}

const pausedTabDomains = new Map;

let stateRestoredPromise = null;

let isRestoring = true;

const pendingDeletedTabs = new Set;

function normalizeDomainHost(rawUrlOrHost) {
    if (!rawUrlOrHost || typeof rawUrlOrHost !== "string") return "";
    let host = rawUrlOrHost.trim();
    if (!host) return "";
    try {
        if (host.includes("://")) {
            const parsed = new URL(host);
            if (parsed.protocol === "file:") {
                return "local_file";
            }
            host = parsed.hostname;
        }
    } catch (e) {}
    return host.toLowerCase().replace(/^www\./, "");
}

function persistPausedTabDomains() {
    if (!storageSession) return;
    const doPersist = () => {
        try {
            const obj = {};
            for (const [tabId, domainSet] of pausedTabDomains.entries()) {
                const arr = Array.from(domainSet || []).filter(Boolean);
                if (arr.length > 0) {
                    obj[String(tabId)] = arr;
                }
            }
            storageSession.set({
                pausedTabDomains: obj
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {}
            });
        } catch (e) {}
    };
    if (stateRestoredPromise) {
        stateRestoredPromise.then(doPersist);
    } else {
        doPersist();
    }
}

function restoreTabVideoCounts() {
    if (stateRestoredPromise) return stateRestoredPromise;
    if (!storageSession) {
        isRestoring = false;
        stateRestoredPromise = Promise.resolve();
        return stateRestoredPromise;
    }
    stateRestoredPromise = new Promise(resolve => {
        try {
            storageSession.get([ "tabVideoCounts", "pausedTabDomains", "tabFrameSecrets" ], result => {
                if (!chrome.runtime.lastError && result && result.tabVideoCounts) {
                    const raw = result.tabVideoCounts;
                    for (const [tabIdStr, frames] of Object.entries(raw)) {
                        const numericTabId = Number(tabIdStr);
                        if (!numericTabId || isNaN(numericTabId)) continue;
                        if (pendingDeletedTabs.has(numericTabId)) continue;
                        let frameMap = tabVideoCounts.get(numericTabId);
                        if (!frameMap) {
                            frameMap = new Map;
                            tabVideoCounts.set(numericTabId, frameMap);
                        }
                        if (frames && typeof frames === "object") {
                            for (const [frameIdStr, count] of Object.entries(frames)) {
                                const numericFrameId = Number(frameIdStr);
                                if (!frameMap.has(numericFrameId)) {
                                    frameMap.set(numericFrameId, Number(count) || 0);
                                }
                            }
                        }
                    }
                }
                if (!chrome.runtime.lastError && result && result.pausedTabDomains && typeof result.pausedTabDomains === "object") {
                    for (const [tabIdStr, domains] of Object.entries(result.pausedTabDomains)) {
                        const numericTabId = Number(tabIdStr);
                        if (!numericTabId || isNaN(numericTabId) || pendingDeletedTabs.has(numericTabId)) continue;
                        const list = Array.isArray(domains) ? domains : typeof domains === "string" && domains ? [ domains ] : [];
                        if (list.length > 0) {
                            let existing = pausedTabDomains.get(numericTabId);
                            if (!existing) {
                                existing = new Set;
                                pausedTabDomains.set(numericTabId, existing);
                            }
                            list.forEach(d => existing.add(d));
                        }
                    }
                }
                if (!chrome.runtime.lastError && result && result.tabFrameSecrets && typeof result.tabFrameSecrets === "object") {
                    for (const [tabIdStr, sec] of Object.entries(result.tabFrameSecrets)) {
                        const numericTabId = Number(tabIdStr);
                        if (!numericTabId || isNaN(numericTabId) || pendingDeletedTabs.has(numericTabId)) continue;
                        if (!tabFrameSecrets.has(numericTabId) && sec && typeof sec.c2p === "string" && typeof sec.p2c === "string") {
                            tabFrameSecrets.set(numericTabId, {
                                c2p: sec.c2p,
                                p2c: sec.p2c
                            });
                        }
                    }
                }
                isRestoring = false;
                pendingDeletedTabs.clear();
                resolve();
            });
        } catch (e) {
            isRestoring = false;
            pendingDeletedTabs.clear();
            resolve();
        }
    });
    return stateRestoredPromise;
}

function persistTabVideoCounts() {
    if (!storageSession) return;
    const doPersist = () => {
        try {
            const serializable = {};
            for (const [tabId, frameMap] of tabVideoCounts.entries()) {
                const frames = {};
                for (const [frameId, count] of frameMap.entries()) {
                    frames[frameId] = count;
                }
                serializable[tabId] = frames;
            }
            storageSession.set({
                tabVideoCounts: serializable
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {}
            });
        } catch (e) {}
    };
    if (stateRestoredPromise) {
        stateRestoredPromise.then(doPersist);
    } else {
        doPersist();
    }
}

restoreTabVideoCounts().then(() => {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({}, tabs => {
            if (!chrome.runtime.lastError && Array.isArray(tabs)) {
                const activeIds = new Set(tabs.map(t => t.id));
                let changed = false;
                for (const tabId of tabVideoCounts.keys()) {
                    if (!activeIds.has(tabId)) {
                        tabVideoCounts.delete(tabId);
                        tabIconStates.delete(tabId);
                        changed = true;
                    }
                }
                if (changed) {
                    persistTabVideoCounts();
                }
                let pausedChanged = false;
                for (const tabId of Array.from(pausedTabDomains.keys())) {
                    if (!activeIds.has(tabId)) {
                        pausedTabDomains.delete(tabId);
                        pausedChanged = true;
                    }
                }
                if (pausedChanged) {
                    persistPausedTabDomains();
                }
            }
        });
    }
});

function setTabVideoIcon(tabId, hasVideo, force = false) {
    const numericTabId = Number(tabId);
    if (!numericTabId || isNaN(numericTabId)) return;
    const isVideo = Boolean(hasVideo);
    if (!force && tabIconStates.get(numericTabId) === isVideo) {
        return;
    }
    const actionApi = typeof chrome !== "undefined" && chrome.action ? chrome.action : typeof browser !== "undefined" && browser.action ? browser.action : null;
    if (!actionApi || typeof actionApi.setIcon !== "function") return;
    try {
        actionApi.setIcon({
            tabId: numericTabId,
            path: isVideo ? ICONS_ACTIVE : ICONS_GRAY
        }, () => {
            if (chrome.runtime && chrome.runtime.lastError) {
                tabIconStates.delete(numericTabId);
            }
        });
        tabIconStates.set(numericTabId, isVideo);
    } catch (e) {}
}

function updateTabVideoPresence(tabId, frameId, videoCount) {
    const numericTabId = Number(tabId);
    if (!numericTabId || isNaN(numericTabId)) return;
    if (isRestoring) {
        pendingDeletedTabs.delete(numericTabId);
    }
    let frameMap = tabVideoCounts.get(numericTabId);
    if (!frameMap) {
        frameMap = new Map;
        tabVideoCounts.set(numericTabId, frameMap);
    }
    frameMap.set(frameId !== undefined ? frameId : 0, videoCount || 0);
    let totalVideos = 0;
    for (const count of frameMap.values()) {
        totalVideos += count;
    }
    setTabVideoIcon(numericTabId, totalVideos > 0);
    persistTabVideoCounts();
}

if (typeof chrome !== "undefined" && chrome.tabs) {
    if (chrome.tabs.onUpdated) {
        chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
            const numericTabId = Number(tabId);
            if (!numericTabId || isNaN(numericTabId)) return;
            if (changeInfo.status === "loading") {
                if (isRestoring) {
                    pendingDeletedTabs.add(numericTabId);
                }
                tabVideoCounts.delete(numericTabId);
                tabFrameSecrets.delete(numericTabId);
                tabIconStates.delete(numericTabId);
                setTabVideoIcon(numericTabId, false, true);
                persistTabVideoCounts();
                persistTabFrameSecrets();
            } else if (changeInfo.status === "complete") {
                const frameMap = tabVideoCounts.get(numericTabId);
                let totalVideos = 0;
                if (frameMap) {
                    for (const count of frameMap.values()) totalVideos += count;
                }
                if (totalVideos > 0) {
                    setTabVideoIcon(numericTabId, true, true);
                } else {
                    try {
                        chrome.tabs.sendMessage(numericTabId, {
                            type: "queryVideoPresence"
                        }, res => {
                            if (chrome.runtime && chrome.runtime.lastError) return;
                            if (res && res.videoCount !== undefined) {
                                updateTabVideoPresence(numericTabId, 0, res.videoCount);
                            }
                        });
                    } catch (e) {}
                }
            }
        });
    }
    if (chrome.tabs.onActivated) {
        chrome.tabs.onActivated.addListener(({tabId: tabId}) => {
            const syncActiveTab = () => {
                const frameMap = tabVideoCounts.get(tabId);
                let totalVideos = 0;
                if (frameMap) {
                    for (const count of frameMap.values()) totalVideos += count;
                }
                if (totalVideos > 0) {
                    setTabVideoIcon(tabId, true, true);
                } else {
                    setTabVideoIcon(tabId, false, true);
                    try {
                        chrome.tabs.sendMessage(tabId, {
                            type: "queryVideoPresence"
                        }, res => {
                            if (chrome.runtime && chrome.runtime.lastError) return;
                            if (res && res.videoCount !== undefined) {
                                updateTabVideoPresence(tabId, 0, res.videoCount);
                            }
                        });
                    } catch (e) {}
                }
            };
            if (stateRestoredPromise) {
                stateRestoredPromise.then(syncActiveTab);
            } else {
                syncActiveTab();
            }
        });
    }
    if (chrome.tabs.onRemoved) {
        chrome.tabs.onRemoved.addListener(tabId => {
            const numericTabId = Number(tabId);
            if (isRestoring) {
                pendingDeletedTabs.add(numericTabId);
            }
            tabVideoCounts.delete(numericTabId);
            tabFrameSecrets.delete(numericTabId);
            tabIconStates.delete(numericTabId);
            pausedTabDomains.delete(numericTabId);
            persistTabVideoCounts();
            persistPausedTabDomains();
            persistTabFrameSecrets();
        });
    }
}

try {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, tabs => {
            if (tabs && tabs[0] && tabs[0].id) {
                const activeTabId = tabs[0].id;
                restoreTabVideoCounts().then(() => {
                    const frameMap = tabVideoCounts.get(activeTabId);
                    if (frameMap) {
                        let totalVideos = 0;
                        for (const count of frameMap.values()) totalVideos += count;
                        setTabVideoIcon(activeTabId, totalVideos > 0);
                    } else {
                        chrome.tabs.sendMessage(activeTabId, {
                            type: "queryVideoPresence"
                        }, res => {
                            if (chrome.runtime && chrome.runtime.lastError) return;
                            if (res && res.videoCount !== undefined) {
                                updateTabVideoPresence(activeTabId, 0, res.videoCount);
                            }
                        });
                    }
                });
            }
        });
    }
} catch (e) {}

function openOrFocusPage(pageName, hash = "", messageToTab = null) {
    const baseUrl = chrome.runtime.getURL(`${pageName}.html`);
    const fullUrl = hash ? `${baseUrl}${hash}` : baseUrl;
    chrome.tabs.query({
        url: `${baseUrl}*`
    }, tabs => {
        if (chrome.runtime && chrome.runtime.lastError) {
            chrome.tabs.create({
                url: fullUrl
            });
            return;
        }
        const existing = tabs && (tabs.find(t => t.url && t.url.startsWith(baseUrl)) || tabs[0]);
        if (existing) {
            const updateInfo = {
                active: true
            };
            if (hash) {
                updateInfo.url = fullUrl;
            }
            chrome.tabs.update(existing.id, updateInfo, () => {
                if (existing.windowId) {
                    chrome.windows.update(existing.windowId, {
                        focused: true
                    });
                }
                if (messageToTab) {
                    chrome.tabs.sendMessage(existing.id, messageToTab, () => {
                        if (chrome.runtime.lastError) {}
                    });
                }
            });
        } else {
            chrome.tabs.create({
                url: fullUrl
            });
        }
    });
}

function isInjectableTab(tab) {
    if (!tab || typeof tab.id !== "number" || tab.id < 0) return false;
    if (tab.discarded) return false;
    const rawUrl = tab.url || tab.pendingUrl;
    if (!rawUrl || typeof rawUrl !== "string") return false;
    const url = rawUrl.trim().toLowerCase();
    if (url.startsWith("chrome://") || url.startsWith("chrome-extension://") || url.startsWith("moz-extension://") || url.startsWith("resource://") || url.startsWith("edge://") || url.startsWith("about:") || url.startsWith("devtools://") || url.startsWith("view-source:") || url.startsWith("data:") || url.includes("chromewebstore.google.com") || url.includes("chrome.google.com/webstore") || url.includes("addons.mozilla.org")) {
        return false;
    }
    if (url.endsWith(".pdf") || url.includes(".pdf?")) {
        return false;
    }
    return true;
}

function broadcastToContentTabs(messagePayload) {
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) return;
    const dispatch = tabs => {
        if (!Array.isArray(tabs)) return;
        tabs.forEach(t => {
            if (!isInjectableTab(t)) return;
            try {
                chrome.tabs.sendMessage(t.id, messagePayload, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                });
            } catch (e) {}
        });
    };
    try {
        chrome.tabs.query({
            url: [ "http://*/*", "https://*/*", "file:///*" ]
        }, tabs => {
            if (chrome.runtime && chrome.runtime.lastError) {
                chrome.tabs.query({}, allTabs => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    dispatch(allTabs);
                });
                return;
            }
            dispatch(tabs);
        });
    } catch (e) {
        try {
            chrome.tabs.query({}, allTabs => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                dispatch(allTabs);
            });
        } catch (err) {}
    }
}

let lastContentSettingsOpenAt = 0;

function isPrivilegedExtensionSender(sender) {
    if (!sender || !chrome.runtime || sender.id !== chrome.runtime.id) {
        return false;
    }
    const rawPrefix = typeof chrome.runtime.getURL === "function" ? chrome.runtime.getURL("") : `chrome-extension://${chrome.runtime.id}/`;
    const extensionPrefix = rawPrefix.endsWith("/") ? rawPrefix : `${rawPrefix}/`;
    const extensionOrigin = extensionPrefix.slice(0, -1);
    if (sender.origin && sender.origin !== extensionOrigin) {
        return false;
    }
    if (typeof sender.url === "string") {
        return sender.url.startsWith(extensionPrefix) || sender.url === extensionOrigin;
    }
    if (sender.origin && sender.origin === extensionOrigin) {
        return true;
    }
    return !sender.tab;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!sender || !chrome.runtime || sender.id !== chrome.runtime.id) {
        try {
            if (typeof sendResponse === "function") {
                sendResponse({
                    status: "error",
                    error: "Unauthorized sender"
                });
            }
        } catch (e) {}
        return false;
    }
    if (!message || !message.type) return false;
    switch (message.type) {
      case "videoPresence":
        if (sender && sender.tab && sender.tab.id) {
            const count = message.videoCount !== undefined ? Number(message.videoCount) : message.hasVideo ? 1 : 0;
            updateTabVideoPresence(sender.tab.id, sender.frameId, count);
        }
        sendResponse({
            status: "ok"
        });
        break;

      case "getTopFrameUrl":
        sendResponse({
            url: sender && sender.tab && sender.tab.url ? sender.tab.url : ""
        });
        break;

      case "syncTabDomainStatus":
        if (sender && sender.tab && sender.tab.id && typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.sendMessage) {
            try {
                chrome.tabs.sendMessage(sender.tab.id, {
                    type: "setDomainStatus",
                    enabled: !!message.enabled,
                    excludedDomains: Array.isArray(message.excludedDomains) ? message.excludedDomains : undefined,
                    sourceToken: message.sourceToken || undefined
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                });
            } catch (e) {}
        }
        sendResponse({
            status: "ok"
        });
        break;

      case "setTabPauseState":
        {
            const isPrivileged = isPrivilegedExtensionSender(sender);
            const isOwnContentScript = !isPrivileged && Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id);
            if (!isPrivileged && !isOwnContentScript) {
                try {
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            status: "error",
                            error: "Unauthorized sender"
                        });
                    }
                } catch (e) {}
                return false;
            }
            const targetTabId = isPrivileged ? Number(message.tabId || (sender && sender.tab ? sender.tab.id : 0)) : Number(sender.tab.id);
            const domain = isPrivileged ? normalizeDomainHost(message.domain || (sender && sender.tab ? sender.tab.url : "")) : normalizeDomainHost(sender.tab.url || "");
            const paused = !!message.paused;
            if (targetTabId && domain) {
                let domainSet = pausedTabDomains.get(targetTabId);
                if (paused) {
                    if (!domainSet) {
                        domainSet = new Set;
                        pausedTabDomains.set(targetTabId, domainSet);
                    }
                    domainSet.add(domain);
                    setTabVideoIcon(targetTabId, false);
                } else {
                    if (domainSet) {
                        domainSet.delete(domain);
                        if (domainSet.size === 0) {
                            pausedTabDomains.delete(targetTabId);
                        }
                    }
                    const frameMap = tabVideoCounts.get(targetTabId);
                    let totalVideos = 0;
                    if (frameMap) {
                        for (const c of frameMap.values()) totalVideos += c;
                    }
                    setTabVideoIcon(targetTabId, totalVideos > 0);
                }
                persistPausedTabDomains();
                if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.sendMessage) {
                    try {
                        chrome.tabs.sendMessage(targetTabId, {
                            type: "setTabPauseState",
                            paused: paused,
                            domain: domain,
                            sourceToken: message.sourceToken || undefined
                        }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) {}
                        });
                    } catch (e) {}
                }
            }
            sendResponse({
                status: "ok",
                paused: paused,
                domain: domain
            });
            break;
        }

      case "getTabPauseState":
        {
            const isPrivileged = isPrivilegedExtensionSender(sender);
            const isOwnContentScript = !isPrivileged && Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id);
            if (!isPrivileged && !isOwnContentScript) {
                try {
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            paused: false,
                            domain: "",
                            error: "Unauthorized sender"
                        });
                    }
                } catch (e) {}
                return false;
            }
            const targetTabId = isPrivileged ? Number(message.tabId || (sender && sender.tab ? sender.tab.id : 0)) : Number(sender.tab.id);
            const currentDomain = isPrivileged ? normalizeDomainHost(message.domain || (sender && sender.tab ? sender.tab.url : "")) : normalizeDomainHost(sender.tab.url || "");
            restoreTabVideoCounts().then(() => {
                if (!targetTabId || !currentDomain) {
                    sendResponse({
                        paused: false,
                        domain: ""
                    });
                    return;
                }
                const domainSet = pausedTabDomains.get(targetTabId);
                const isPaused = !!(domainSet && domainSet.has(currentDomain));
                sendResponse({
                    paused: isPaused,
                    domain: isPaused ? currentDomain : ""
                });
            });
            return true;
        }

      case "pauseOtherTabsVideos":
        {
            const senderTabId = sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id ? Number(sender.tab.id) : 0;
            if (!senderTabId) {
                try {
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            status: "error",
                            error: "Unauthorized sender"
                        });
                    }
                } catch (e) {}
                return false;
            }
            if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query && chrome.tabs.sendMessage) {
                try {
                    chrome.tabs.query({}, tabs => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (!Array.isArray(tabs)) return;
                        for (const t of tabs) {
                            if (t && t.id && t.id !== senderTabId && isInjectableTab(t)) {
                                try {
                                    chrome.tabs.sendMessage(t.id, {
                                        type: "pauseAllVideosInFrame"
                                    }, () => {
                                        if (chrome.runtime && chrome.runtime.lastError) {}
                                    });
                                } catch (e) {}
                            }
                        }
                    });
                } catch (e) {}
            }
            sendResponse({
                status: "ok"
            });
            break;
        }

      case "getTabFrameSecrets":
        {
            const isOwnContentScript = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number");
            if (!isOwnContentScript) {
                try {
                    sendResponse({
                        ok: false
                    });
                } catch (_) {}
                return false;
            }
            const targetTabId = sender.tab.id;
            restoreTabVideoCounts().then(() => {
                try {
                    const secrets = getOrCreateTabFrameSecrets(targetTabId);
                    sendResponse({
                        ok: true,
                        c2p: secrets.c2p,
                        p2c: secrets.p2c
                    });
                } catch (_) {
                    try {
                        sendResponse({
                            ok: false
                        });
                    } catch (_2) {}
                }
            });
            return true;
        }

      case "pauseAllTabsVideos":
      case "muteAllTabsVideos":
        {
            const isPrivileged = isPrivilegedExtensionSender(sender);
            const isOwnContentScript = !isPrivileged && Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id);
            if (!isPrivileged && !isOwnContentScript) {
                try {
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            status: "error",
                            error: "Unauthorized sender"
                        });
                    }
                } catch (e) {}
                return false;
            }
            const frameMsgType = message.type === "muteAllTabsVideos" ? "muteAllVideosInFrame" : "pauseAllVideosInFrame";
            if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query && chrome.tabs.sendMessage) {
                try {
                    chrome.tabs.query({}, tabs => {
                        if (chrome.runtime && chrome.runtime.lastError) return;
                        if (!Array.isArray(tabs)) return;
                        for (const t of tabs) {
                            if (t && t.id && isInjectableTab(t)) {
                                try {
                                    chrome.tabs.sendMessage(t.id, {
                                        type: frameMsgType
                                    }, () => {
                                        if (chrome.runtime && chrome.runtime.lastError) {}
                                    });
                                } catch (e) {}
                            }
                        }
                    });
                } catch (e) {}
            }
            try {
                if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({
                        type: frameMsgType
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                }
            } catch (e) {}
            sendResponse({
                status: "ok"
            });
            break;
        }

      case "getTabVideoPresence":
        {
            const numericTabId = Number(message.tabId);
            (async () => {
                if (stateRestoredPromise) {
                    try {
                        await stateRestoredPromise;
                    } catch (e) {}
                }
                let totalVideos = 0;
                if (numericTabId && tabVideoCounts.has(numericTabId)) {
                    const frameMap = tabVideoCounts.get(numericTabId);
                    if (frameMap) {
                        for (const count of frameMap.values()) totalVideos += count;
                    }
                }
                if (totalVideos > 0) {
                    try {
                        sendResponse({
                            totalVideos: totalVideos
                        });
                    } catch (e) {}
                    return;
                }
                if (numericTabId && typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.sendMessage) {
                    try {
                        chrome.tabs.sendMessage(numericTabId, {
                            type: "queryVideoPresence"
                        }, res => {
                            if (!chrome.runtime.lastError && res && res.videoCount !== undefined) {
                                const liveCount = Number(res.videoCount) || 0;
                                if (liveCount > 0) {
                                    updateTabVideoPresence(numericTabId, 0, liveCount);
                                }
                                try {
                                    sendResponse({
                                        totalVideos: liveCount
                                    });
                                } catch (e) {}
                            } else {
                                try {
                                    sendResponse({
                                        totalVideos: 0
                                    });
                                } catch (e) {}
                            }
                        });
                        return;
                    } catch (e) {}
                }
                try {
                    sendResponse({
                        totalVideos: 0
                    });
                } catch (e) {}
            })();
            return true;
        }

      case "openOptionsPage":
      case "openSettingsPage":
        {
            const isPrivileged = isPrivilegedExtensionSender(sender);
            const isOwnContentScript = !isPrivileged && Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id);
            if (!isPrivileged && !isOwnContentScript) {
                try {
                    if (typeof sendResponse === "function") {
                        sendResponse({
                            status: "error",
                            error: "Unauthorized sender"
                        });
                    }
                } catch (e) {}
                return false;
            }
            if (!isPrivileged) {
                const now = Date.now();
                if (now - lastContentSettingsOpenAt < 1500) {
                    try {
                        if (typeof sendResponse === "function") {
                            sendResponse({
                                status: "rate_limited"
                            });
                        }
                    } catch (e) {}
                    break;
                }
                lastContentSettingsOpenAt = now;
            }
            if (message.type === "openOptionsPage" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.openOptionsPage) {
                chrome.runtime.openOptionsPage(() => {
                    if (chrome.runtime.lastError) {
                        openOrFocusPage("settings");
                    }
                });
            } else {
                openOrFocusPage("settings");
            }
            try {
                if (typeof sendResponse === "function") {
                    sendResponse({
                        status: "ok"
                    });
                }
            } catch (e) {}
            break;
        }

      case "openTipPage":
        if (!isPrivilegedExtensionSender(sender)) {
            try {
                if (typeof sendResponse === "function") {
                    sendResponse({
                        status: "error",
                        error: "Unauthorized sender"
                    });
                }
            } catch (e) {}
            return false;
        }
        openOrFocusPage("settings", "#tip", {
            type: "openTipModal"
        });
        sendResponse({
            status: "ok"
        });
        break;

      case "getDefaultConfig":
        if (!isPrivilegedExtensionSender(sender)) {
            try {
                if (typeof sendResponse === "function") {
                    sendResponse({
                        status: "error",
                        error: "Unauthorized sender"
                    });
                }
            } catch (e) {}
            return false;
        }
        sendResponse({
            config: DEFAULT_CONFIG
        });
        break;

      case "supportModalState":
        if (!isPrivilegedExtensionSender(sender)) {
            try {
                if (typeof sendResponse === "function") {
                    sendResponse({
                        status: "error",
                        error: "Unauthorized sender"
                    });
                }
            } catch (e) {}
            return false;
        }
        broadcastToContentTabs({
            type: "supportModalState",
            open: message.open,
            duration: message.duration
        });
        sendResponse({
            status: "ok"
        });
        break;

      default:
        break;
    }
    return false;
});
