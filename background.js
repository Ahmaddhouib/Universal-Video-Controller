if (typeof importScripts === "function") {
    importScripts("shared-config.js");
}

const {DEFAULT_CONFIG: DEFAULT_CONFIG, LAYOUT_PRESETS: LAYOUT_PRESETS} = globalThis.__GVC_SHARED__;

let pendingUpdateVersion = "";

let dismissedUpdateVersion = "";

function persistPendingUpdateState() {
    return new Promise(resolve => {
        try {
            if (chrome.storage && chrome.storage.session) {
                chrome.storage.session.set({
                    gvcPendingUpdateVersion: pendingUpdateVersion || "",
                    gvcDismissedUpdateVersion: dismissedUpdateVersion || ""
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                    resolve();
                });
                return;
            }
        } catch (e) {}
        resolve();
    });
}

function readPendingUpdateState() {
    return new Promise(resolve => {
        try {
            if (chrome.storage && chrome.storage.session) {
                chrome.storage.session.get([ "gvcPendingUpdateVersion", "gvcDismissedUpdateVersion" ], res => {
                    if (!chrome.runtime.lastError && res) {
                        if (!pendingUpdateVersion && typeof res.gvcPendingUpdateVersion === "string") {
                            pendingUpdateVersion = res.gvcPendingUpdateVersion;
                        }
                        if (!dismissedUpdateVersion && typeof res.gvcDismissedUpdateVersion === "string") {
                            dismissedUpdateVersion = res.gvcDismissedUpdateVersion;
                        }
                    }
                    resolve();
                });
                return;
            }
        } catch (e) {}
        resolve();
    });
}

if (chrome.runtime && chrome.runtime.onUpdateAvailable) {
    chrome.runtime.onUpdateAvailable.addListener(details => {
        const ver = details && typeof details.version === "string" ? details.version.trim() : "";
        if (!ver) return;
        pendingUpdateVersion = ver;
        if (dismissedUpdateVersion && dismissedUpdateVersion !== ver) {
            dismissedUpdateVersion = "";
        }
        persistPendingUpdateState();
    });
}

chrome.runtime.onInstalled.addListener(async details => {
    pendingUpdateVersion = "";
    dismissedUpdateVersion = "";
    persistPendingUpdateState();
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
        if (typeof initCfg.defaultProgressBar !== "boolean") {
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
        if (typeof initCfg.defaultMuted !== "boolean") {
            merged.defaultMuted = merged.defaultAudioState === "mute";
        }
        if (typeof initCfg.defaultSpeedEnabled !== "boolean") {
            merged.defaultSpeedEnabled = typeof merged.defaultSpeed === "number" && !isNaN(merged.defaultSpeed) && Math.abs(merged.defaultSpeed - 1) > .01;
        }
        if (typeof initCfg.defaultVolumeEnabled !== "boolean") {
            const normDefVol = typeof merged.defaultVolume === "number" && !isNaN(merged.defaultVolume) ? merged.defaultVolume > 6 ? merged.defaultVolume / 100 : merged.defaultVolume : 1;
            merged.defaultVolumeEnabled = !!(merged.defaultMuted || merged.defaultAudioState === "mute" || Math.abs(normDefVol - 1) > .01);
        }
        if (!Array.isArray(merged.siteControlsRules)) {
            merged.siteControlsRules = [];
        } else if (hasExistingConfig && !merged.siteControlsInstagramMigrated && merged.siteControlsRules.length === 1 && merged.siteControlsRules[0] === "instagram.com") {
            merged.siteControlsRules = [];
        }
        merged.siteControlsInstagramMigrated = true;
        delete merged.showPlusMinusButtons;
        delete merged.tooltipsEnabled;
        delete merged.loopUnderWidget;
        delete merged.loopOverlayEnabled;
        const rawShortcuts = initCfg && initCfg.keyboardShortcuts || {};
        const baseLayoutShortcuts = merged.keyboardLayout && LAYOUT_PRESETS[merged.keyboardLayout] ? LAYOUT_PRESETS[merged.keyboardLayout] : DEFAULT_CONFIG.keyboardShortcuts;
        merged.keyboardShortcuts = Object.assign({}, baseLayoutShortcuts, rawShortcuts);
        if (rawShortcuts.forceFullscreen === undefined && !merged.keyboardShortcuts.forceFullscreen) {
            merged.keyboardShortcuts.forceFullscreen = baseLayoutShortcuts.forceFullscreen || "Shift+KeyF";
        }
        if (rawShortcuts.toggleVideoControls === undefined && !merged.keyboardShortcuts.toggleVideoControls) {
            merged.keyboardShortcuts.toggleVideoControls = baseLayoutShortcuts.toggleVideoControls || "KeyO";
        }
        if (rawShortcuts.toggleCleanView === undefined && merged.keyboardLayout === "qwertz") {
            merged.keyboardShortcuts.toggleCleanView = "KeyZ";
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
        if (hasExistingConfig && !merged.shortcutsDefaultsUpdatedV5) {
            if (merged.keyboardLayout !== "custom") {
                const sc = merged.keyboardShortcuts;
                if (sc && (sc.forceFullscreen === "KeyF" || Array.isArray(sc.forceFullscreen) && sc.forceFullscreen.length === 1 && sc.forceFullscreen[0] === "KeyF")) {
                    sc.forceFullscreen = "Shift+KeyF";
                }
            }
            merged.shortcutsDefaultsUpdatedV5 = true;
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

const pendingFrameBinds = new Map;

const childToParentFrame = new Map;

function clearTabFrameBinds(tabId) {
    const prefix = `${Number(tabId)}:`;
    for (const key of Array.from(pendingFrameBinds.keys())) {
        if (key.startsWith(prefix)) pendingFrameBinds.delete(key);
    }
    let changed = false;
    for (const key of Array.from(childToParentFrame.keys())) {
        if (key.startsWith(prefix)) {
            childToParentFrame.delete(key);
            changed = true;
        }
    }
    if (changed) {
        persistChildToParentFrame();
    }
}

function persistChildToParentFrame() {
    if (!storageSession) return;
    const doPersist = () => {
        try {
            const obj = {};
            for (const [k, v] of childToParentFrame.entries()) {
                if (typeof v === "number") obj[k] = v;
            }
            storageSession.set({
                childToParentFrame: obj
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

function isFrameAncestor(tabId, possibleAncestorFrameId, frameId) {
    const numericTabId = Number(tabId);
    let cur = frameId;
    for (let i = 0; i < 12; i++) {
        const parent = childToParentFrame.get(`${numericTabId}:${cur}`);
        if (parent === undefined) return false;
        if (parent === possibleAncestorFrameId) return true;
        if (parent === 0) return false;
        cur = parent;
    }
    return false;
}

function getTopChildFrameId(tabId, startFrameId) {
    const numericTabId = Number(tabId);
    let cur = startFrameId;
    const visited = new Set;
    for (let i = 0; i < 32; i++) {
        if (visited.has(cur)) break;
        visited.add(cur);
        const parent = childToParentFrame.get(`${numericTabId}:${cur}`);
        if (parent === undefined || parent === 0) return cur;
        cur = parent;
    }
    return cur;
}

const pausedTabDomains = new Map;

let stateRestoredPromise = null;

let isRestoring = true;

const pendingDeletedTabs = new Set;

const pendingReloadedTabs = new Set;

const pendingUnpausedTabDomains = new Set;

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
            storageSession.get([ "tabVideoCounts", "pausedTabDomains", "childToParentFrame" ], result => {
                if (!chrome.runtime.lastError && result && result.tabVideoCounts) {
                    const raw = result.tabVideoCounts;
                    for (const [tabIdStr, frames] of Object.entries(raw)) {
                        const numericTabId = Number(tabIdStr);
                        if (!numericTabId || isNaN(numericTabId)) continue;
                        if (pendingDeletedTabs.has(numericTabId) || pendingReloadedTabs.has(numericTabId)) continue;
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
                        const list = (Array.isArray(domains) ? domains : typeof domains === "string" && domains ? [ domains ] : []).filter(d => !pendingUnpausedTabDomains.has(`${numericTabId}:${d}`));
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
                if (!chrome.runtime.lastError && result && result.childToParentFrame && typeof result.childToParentFrame === "object") {
                    for (const [k, parentFid] of Object.entries(result.childToParentFrame)) {
                        const sep = k.indexOf(":");
                        if (sep <= 0) continue;
                        const numericTabId = Number(k.slice(0, sep));
                        if (!numericTabId || isNaN(numericTabId) || pendingDeletedTabs.has(numericTabId) || pendingReloadedTabs.has(numericTabId)) continue;
                        if (!childToParentFrame.has(k) && typeof parentFid === "number" && Number.isInteger(parentFid) && parentFid >= 0) {
                            childToParentFrame.set(k, parentFid);
                        }
                    }
                }
                isRestoring = false;
                pendingDeletedTabs.clear();
                pendingReloadedTabs.clear();
                pendingUnpausedTabDomains.clear();
                resolve();
            });
        } catch (e) {
            isRestoring = false;
            pendingDeletedTabs.clear();
            pendingReloadedTabs.clear();
            pendingUnpausedTabDomains.clear();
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
                let bindsChanged = false;
                for (const k of Array.from(childToParentFrame.keys())) {
                    const sep = k.indexOf(":");
                    const tid = sep > 0 ? Number(k.slice(0, sep)) : NaN;
                    if (!activeIds.has(tid)) {
                        childToParentFrame.delete(k);
                        bindsChanged = true;
                    }
                }
                if (bindsChanged) {
                    persistChildToParentFrame();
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
                    pendingReloadedTabs.add(numericTabId);
                }
                tabVideoCounts.delete(numericTabId);
                clearTabFrameBinds(numericTabId);
                tabIconStates.delete(numericTabId);
                setTabVideoIcon(numericTabId, false, true);
                persistTabVideoCounts();
            } else if (changeInfo.status === "complete") {
                restoreTabVideoCounts().then(() => {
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
                                    if (res.isTopFrame !== false) {
                                        updateTabVideoPresence(numericTabId, 0, res.videoCount);
                                    }
                                    const total = Number(res.totalCount !== undefined ? res.totalCount : res.videoCount) || 0;
                                    if (total > 0) {
                                        setTabVideoIcon(numericTabId, true, true);
                                    }
                                }
                            });
                        } catch (e) {}
                    }
                });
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
                                if (res.isTopFrame !== false) {
                                    updateTabVideoPresence(tabId, 0, res.videoCount);
                                }
                                const total = Number(res.totalCount !== undefined ? res.totalCount : res.videoCount) || 0;
                                if (total > 0) {
                                    setTabVideoIcon(tabId, true, true);
                                }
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
            clearTabFrameBinds(numericTabId);
            tabIconStates.delete(numericTabId);
            pausedTabDomains.delete(numericTabId);
            persistTabVideoCounts();
            persistPausedTabDomains();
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
                                if (res.isTopFrame !== false) {
                                    updateTabVideoPresence(activeTabId, 0, res.videoCount);
                                }
                                const total = Number(res.totalCount !== undefined ? res.totalCount : res.videoCount) || 0;
                                if (total > 0) {
                                    setTabVideoIcon(activeTabId, true, true);
                                }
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
        {
            let safeUrl = "";
            if (sender && sender.tab && sender.tab.url) {
                try {
                    const parsed = new URL(sender.tab.url);
                    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
                        safeUrl = parsed.origin + parsed.pathname;
                    } else if (parsed.protocol === "file:") {
                        safeUrl = "file://" + parsed.pathname;
                    }
                } catch (_) {}
            }
            sendResponse({
                url: safeUrl
            });
            break;
        }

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
                    if (isRestoring) pendingUnpausedTabDomains.delete(`${targetTabId}:${domain}`);
                    if (!domainSet) {
                        domainSet = new Set;
                        pausedTabDomains.set(targetTabId, domainSet);
                    }
                    domainSet.add(domain);
                    setTabVideoIcon(targetTabId, false);
                } else {
                    if (isRestoring) pendingUnpausedTabDomains.add(`${targetTabId}:${domain}`);
                    if (domainSet) {
                        domainSet.delete(domain);
                        if (domainSet.size === 0) {
                            pausedTabDomains.delete(targetTabId);
                        }
                    }
                    restoreTabVideoCounts().then(() => {
                        const frameMap = tabVideoCounts.get(targetTabId);
                        let totalVideos = 0;
                        if (frameMap) {
                            for (const c of frameMap.values()) totalVideos += c;
                        }
                        setTabVideoIcon(targetTabId, totalVideos > 0, true);
                    });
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
            const excludeFrameToken = typeof message.excludeFrameToken === "string" ? message.excludeFrameToken : "";
            const sameTabOnly = message.scope === "samePage";
            if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.sendMessage) {
                if (excludeFrameToken) {
                    try {
                        chrome.tabs.sendMessage(senderTabId, {
                            type: "pauseAllVideosInFrame",
                            excludeFrameToken: excludeFrameToken
                        }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) {}
                        });
                    } catch (e) {}
                }
                if (!sameTabOnly && chrome.tabs.query) {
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
            }
            sendResponse({
                status: "ok"
            });
            break;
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
            const isPrivileged = isPrivilegedExtensionSender(sender);
            const isOwnTab = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id === numericTabId);
            if (!isPrivileged && !isOwnTab) {
                try {
                    sendResponse({
                        totalVideos: 0,
                        error: "Unauthorized sender"
                    });
                } catch (_) {}
                return false;
            }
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
                                const liveTotal = Number(res.totalCount !== undefined ? res.totalCount : liveCount) || 0;
                                if (liveCount > 0 && res.isTopFrame !== false) {
                                    updateTabVideoPresence(numericTabId, 0, liveCount);
                                }
                                if (liveTotal > 0) {
                                    setTabVideoIcon(numericTabId, true, true);
                                }
                                let summed = 0;
                                const fm = tabVideoCounts.get(numericTabId);
                                if (fm) {
                                    for (const c of fm.values()) summed += c;
                                }
                                try {
                                    sendResponse({
                                        totalVideos: Math.max(liveTotal, summed)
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

      case "registerChildFrameBind":
        {
            const isOwnChild = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number" && typeof sender.frameId === "number" && sender.frameId > 0);
            const nonce = typeof message.nonce === "string" ? message.nonce : "";
            if (!isOwnChild || nonce.length < 8 || nonce.length > 128) {
                try {
                    sendResponse({
                        ok: false
                    });
                } catch (_) {}
                return false;
            }
            const now = Date.now();
            if (pendingFrameBinds.size > 200) {
                for (const [k, v] of pendingFrameBinds.entries()) {
                    if (!v || now - v.createdAt > 3e4) pendingFrameBinds.delete(k);
                }
            }
            pendingFrameBinds.set(`${sender.tab.id}:${nonce}`, {
                childFrameId: sender.frameId,
                hasVideo: !!message.hasVideo,
                isHover: !!message.isHover,
                createdAt: now
            });
            try {
                sendResponse({
                    ok: true
                });
            } catch (_) {}
            return false;
        }

      case "resolveChildFrameBind":
        {
            const isOwnFrame = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number" && typeof sender.frameId === "number");
            const nonce = typeof message.nonce === "string" ? message.nonce : "";
            if (!isOwnFrame || nonce.length < 8 || nonce.length > 128) {
                try {
                    sendResponse({
                        ok: false
                    });
                } catch (_) {}
                return false;
            }
            const key = `${sender.tab.id}:${nonce}`;
            const entry = pendingFrameBinds.get(key);
            if (!entry || entry.childFrameId === sender.frameId || isFrameAncestor(sender.tab.id, entry.childFrameId, sender.frameId) || Date.now() - entry.createdAt > 3e4) {
                if (entry) pendingFrameBinds.delete(key);
                try {
                    sendResponse({
                        ok: false
                    });
                } catch (_) {}
                return false;
            }
            pendingFrameBinds.delete(key);
            childToParentFrame.set(`${sender.tab.id}:${entry.childFrameId}`, sender.frameId);
            persistChildToParentFrame();
            try {
                sendResponse({
                    ok: true,
                    frameId: entry.childFrameId,
                    hasVideo: !!entry.hasVideo,
                    isHover: !!entry.isHover
                });
            } catch (_) {}
            return false;
        }

      case "relayChildPresence":
        {
            const isOwnChild = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number" && typeof sender.frameId === "number" && sender.frameId > 0);
            if (!isOwnChild) {
                try {
                    sendResponse({
                        ok: false,
                        bound: false
                    });
                } catch (_) {}
                return false;
            }
            const doRelayPresence = () => {
                const parentFrameId = childToParentFrame.get(`${sender.tab.id}:${sender.frameId}`);
                if (parentFrameId === undefined) {
                    try {
                        sendResponse({
                            ok: false,
                            bound: false
                        });
                    } catch (_) {}
                    return;
                }
                try {
                    chrome.tabs.sendMessage(sender.tab.id, {
                        type: "gvc_child_presence_ipc",
                        childFrameId: sender.frameId,
                        hasVideo: !!message.hasVideo
                    }, {
                        frameId: parentFrameId
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (_) {}
                try {
                    sendResponse({
                        ok: true,
                        bound: true
                    });
                } catch (_) {}
            };
            if (isRestoring) {
                restoreTabVideoCounts().then(doRelayPresence);
                return true;
            }
            doRelayPresence();
            return false;
        }

      case "relayChildHover":
        {
            const isOwnChild = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number" && typeof sender.frameId === "number" && sender.frameId > 0);
            if (!isOwnChild) {
                try {
                    sendResponse({
                        ok: false,
                        bound: false
                    });
                } catch (_) {}
                return false;
            }
            const doRelayHover = () => {
                const parentFrameId = childToParentFrame.get(`${sender.tab.id}:${sender.frameId}`);
                if (parentFrameId === undefined) {
                    try {
                        sendResponse({
                            ok: false,
                            bound: false
                        });
                    } catch (_) {}
                    return;
                }
                try {
                    chrome.tabs.sendMessage(sender.tab.id, {
                        type: "gvc_child_hover_ipc",
                        childFrameId: sender.frameId
                    }, {
                        frameId: parentFrameId
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (_) {}
                try {
                    sendResponse({
                        ok: true,
                        bound: true
                    });
                } catch (_) {}
            };
            if (isRestoring) {
                restoreTabVideoCounts().then(doRelayHover);
                return true;
            }
            doRelayHover();
            return false;
        }

      case "relayForwardShortcut":
        {
            const isOwnFrame = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && typeof sender.tab.id === "number" && typeof sender.frameId === "number");
            const targetFrameId = Number(message.targetFrameId);
            if (!isOwnFrame || !Number.isInteger(targetFrameId) || targetFrameId <= 0 || targetFrameId === sender.frameId) {
                return false;
            }
            const doForwardShortcut = () => {
                const expectedParent = childToParentFrame.get(`${sender.tab.id}:${targetFrameId}`);
                if (expectedParent !== sender.frameId) return;
                const isKeyUp = !!message.isKeyUp;
                const payload = isKeyUp ? {
                    type: "gvc_forward_shortcut_keyup_ipc",
                    code: typeof message.code === "string" ? message.code : "",
                    releaseAll: !!message.releaseAll
                } : {
                    type: "gvc_forward_shortcut_ipc",
                    action: typeof message.action === "string" ? message.action : "",
                    code: typeof message.code === "string" ? message.code : "",
                    repeat: !!message.repeat
                };
                try {
                    chrome.tabs.sendMessage(sender.tab.id, payload, {
                        frameId: targetFrameId
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (_) {}
            };
            if (isRestoring) {
                restoreTabVideoCounts().then(doForwardShortcut).catch(() => {}).finally(() => {
                    try {
                        if (typeof sendResponse === "function") sendResponse({
                            status: "ok"
                        });
                    } catch (_) {}
                });
                return true;
            }
            doForwardShortcut();
            return false;
        }

      case "relayChildHudOsd":
        {
            const isOwnChildFrame = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id && typeof sender.frameId === "number" && sender.frameId > 0);
            if (isOwnChildFrame && typeof message.text === "string" && message.text.length <= 64 && typeof message.token === "string" && message.token) {
                const doRelayHud = () => {
                    const topChildFrameId = getTopChildFrameId(sender.tab.id, sender.frameId);
                    try {
                        chrome.tabs.sendMessage(sender.tab.id, {
                            type: "gvc_child_hud_osd",
                            text: message.text,
                            isReverse: !!message.isReverse,
                            stopSpin: !!message.stopSpin,
                            token: message.token,
                            childFrameId: sender.frameId,
                            topChildFrameId: topChildFrameId
                        }, {
                            frameId: 0
                        }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) {}
                        });
                    } catch (e) {}
                };
                if (isRestoring) {
                    restoreTabVideoCounts().then(doRelayHud).catch(() => {}).finally(() => {
                        try {
                            if (typeof sendResponse === "function") sendResponse({
                                status: "ok"
                            });
                        } catch (_) {}
                    });
                    return true;
                }
                doRelayHud();
            }
            return false;
        }

      case "topFrameFullscreenState":
        {
            const isOwnTopFrame = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id && sender.frameId === 0);
            if (isOwnTopFrame) {
                try {
                    chrome.tabs.sendMessage(sender.tab.id, {
                        type: "gvc_top_frame_fullscreen",
                        active: !!message.active
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (e) {}
            }
            return false;
        }

      case "requestTopExitFullscreen":
        {
            const isOwnChildFrame = Boolean(sender && chrome.runtime && sender.id === chrome.runtime.id && sender.tab && sender.tab.id && typeof sender.frameId === "number" && sender.frameId > 0);
            if (isOwnChildFrame) {
                try {
                    chrome.tabs.sendMessage(sender.tab.id, {
                        type: "gvc_exit_top_fullscreen"
                    }, {
                        frameId: 0
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (e) {}
            }
            return false;
        }

      case "getPendingUpdate":
        {
            if (!isPrivilegedExtensionSender(sender)) {
                try {
                    sendResponse({
                        version: "",
                        dismissedVersion: ""
                    });
                } catch (_) {}
                return false;
            }
            readPendingUpdateState().then(() => {
                const curVer = chrome.runtime && typeof chrome.runtime.getManifest === "function" ? chrome.runtime.getManifest().version || "" : "";
                if (pendingUpdateVersion && curVer && pendingUpdateVersion === curVer) {
                    pendingUpdateVersion = "";
                    dismissedUpdateVersion = "";
                    persistPendingUpdateState();
                }
                try {
                    sendResponse({
                        version: pendingUpdateVersion || "",
                        dismissedVersion: dismissedUpdateVersion || ""
                    });
                } catch (_) {}
            });
            return true;
        }

      case "dismissPendingUpdate":
        {
            if (!isPrivilegedExtensionSender(sender)) return false;
            readPendingUpdateState().then(() => {
                const ver = typeof message.version === "string" && message.version.trim() ? message.version.trim() : pendingUpdateVersion;
                if (ver) {
                    dismissedUpdateVersion = ver;
                    persistPendingUpdateState();
                }
                try {
                    sendResponse({
                        ok: true
                    });
                } catch (_) {}
            });
            return true;
        }

      case "applyPendingUpdate":
        {
            if (!isPrivilegedExtensionSender(sender)) return false;
            pendingUpdateVersion = "";
            dismissedUpdateVersion = "";
            persistPendingUpdateState().then(() => {
                try {
                    sendResponse({
                        ok: true
                    });
                } catch (_) {}
                try {
                    if (chrome.runtime && typeof chrome.runtime.reload === "function") {
                        chrome.runtime.reload();
                    }
                } catch (e) {}
            });
            return true;
        }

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
            openOrFocusPage("settings");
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

      case "flushPopupSiteRules":
        {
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
            const domainKey = typeof message.key === "string" ? message.key.trim() : "";
            const hasSpeed = typeof message.speed === "number" && isFinite(message.speed) && message.speed > 0;
            const hasVolume = typeof message.volume === "number" && isFinite(message.volume) && message.volume >= 0;
            if (!domainKey || !hasSpeed && !hasVolume) {
                try {
                    if (typeof sendResponse === "function") sendResponse({
                        status: "noop"
                    });
                } catch (_) {}
                return false;
            }
            const candidates = Array.isArray(message.candidates) ? message.candidates.filter(c => typeof c === "string" && c.trim()) : [ domainKey ];
            (async () => {
                try {
                    if (typeof chrome === "undefined" || !chrome.storage) return;
                    const [syncRes, localRes] = await Promise.all([ chrome.storage.sync ? chrome.storage.sync.get([ "config" ]).catch(() => ({})) : Promise.resolve({}), chrome.storage.local ? chrome.storage.local.get([ "config" ]).catch(() => ({})) : Promise.resolve({}) ]);
                    const baseRaw = localRes && localRes.config ? localRes.config : syncRes && syncRes.config ? syncRes.config : {};
                    const cfg = Object.assign({}, DEFAULT_CONFIG, baseRaw);
                    if (hasSpeed) {
                        const maxSpd = Math.max(2, Math.min(16, Number(cfg.maxSpeed) || 4));
                        cfg.siteSpeeds = Object.assign({}, cfg.siteSpeeds || {});
                        cfg.siteSpeeds[domainKey] = Math.max(.1, Math.min(maxSpd, Math.round(message.speed * 100) / 100));
                    }
                    if (hasVolume) {
                        const maxFrac = cfg.volumeBoostEnabled === true ? 6 : 1;
                        const clamped = Math.max(0, Math.min(maxFrac, message.volume));
                        cfg.siteVolumes = Object.assign({}, cfg.siteVolumes || {});
                        cfg.siteVolumes[domainKey] = clamped;
                        cfg.siteMuteRules = Object.assign({}, cfg.siteMuteRules || {});
                        if (clamped === 0) {
                            cfg.siteMuteRules[domainKey] = "mute";
                        } else {
                            for (const c of candidates) {
                                delete cfg.siteMuteRules[c];
                                delete cfg.siteMuteRules["www." + c];
                            }
                        }
                    }
                    const byteLen = (new TextEncoder).encode(JSON.stringify({
                        config: cfg
                    })).length;
                    if (byteLen <= 8100 && chrome.storage.sync) {
                        try {
                            await chrome.storage.sync.set({
                                config: cfg
                            });
                            if (chrome.storage.local) {
                                await chrome.storage.local.remove("config").catch(() => {});
                            }
                        } catch (_) {
                            if (chrome.storage.local) {
                                await chrome.storage.local.set({
                                    config: cfg
                                });
                                if (chrome.storage.sync) {
                                    await chrome.storage.sync.remove("config").catch(() => {});
                                }
                            }
                        }
                    } else if (chrome.storage.local) {
                        await chrome.storage.local.set({
                            config: cfg
                        });
                        if (chrome.storage.sync) {
                            await chrome.storage.sync.remove("config").catch(() => {});
                        }
                    }
                } catch (e) {} finally {
                    try {
                        if (typeof sendResponse === "function") sendResponse({
                            status: "ok"
                        });
                    } catch (_) {}
                }
            })();
            return true;
        }

      default:
        break;
    }
    return false;
});
