document.addEventListener("DOMContentLoaded", async () => {
    const THEME_PRESETS = {
        cyberNeon: {
            buttonBgColor: "#181926",
            activeColor: "#38bdf8",
            buttonsColor: "#cbd5e1",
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
        sunsetBlaze: {
            buttonBgColor: "#201412",
            activeColor: "#facc15",
            buttonsColor: "#fed7aa",
            activeStateColor: "#f43f5e"
        },
        monochrome: {
            buttonBgColor: "#18181b",
            activeColor: "#a7a7a9",
            buttonsColor: "#71717a",
            activeStateColor: "#ffffff"
        }
    };
    const THEME_ALPHAS = [ .06, .08, .1, .12, .14, .15, .16, .18, .2, .22, .24, .25, .28, .3, .32, .35, .4, .45, .5, .6 ];
    function hexToRgba(hex, alpha) {
        if (!hex || typeof hex !== "string") return `rgba(56, 189, 248, ${alpha})`;
        const clean = hex.replace("#", "");
        if (clean.length === 3) {
            const r = parseInt(clean[0] + clean[0], 16);
            const g = parseInt(clean[1] + clean[1], 16);
            const b = parseInt(clean[2] + clean[2], 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        } else if (clean.length === 6) {
            const r = parseInt(clean.substring(0, 2), 16);
            const g = parseInt(clean.substring(2, 4), 16);
            const b = parseInt(clean.substring(4, 6), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return `rgba(56, 189, 248, ${alpha})`;
    }
    function applyActiveTheme(cfg) {
        const isLight = document.documentElement.getAttribute("data-theme") === "light";
        const themeKey = cfg && cfg.theme || "cyberNeon";
        let activeCol = "#38bdf8";
        let stateCol = "#a855f7";
        if (themeKey === "custom") {
            activeCol = cfg && cfg.activeColor || "#38bdf8";
            stateCol = cfg && cfg.activeStateColor || "#a855f7";
        } else if (THEME_PRESETS[themeKey]) {
            activeCol = THEME_PRESETS[themeKey].activeColor;
            stateCol = THEME_PRESETS[themeKey].activeStateColor;
        }
        if (isLight && themeKey === "monochrome") {
            activeCol = "#52525b";
        }
        document.documentElement.style.setProperty("--accent-cyan", activeCol);
        document.documentElement.style.setProperty("--border-focus", hexToRgba(activeCol, .4));
        document.documentElement.style.setProperty("--theme-active-glow", hexToRgba(activeCol, .35));
        document.documentElement.style.setProperty("--theme-active-color", activeCol);
        document.documentElement.style.setProperty("--theme-state-color", stateCol);
        THEME_ALPHAS.forEach(a => {
            const key = `--theme-accent-${Math.round(a * 100).toString().padStart(2, "0")}`;
            document.documentElement.style.setProperty(key, hexToRgba(activeCol, a));
        });
        try {
            localStorage.setItem("gvc_active_color", activeCol);
            localStorage.setItem("gvc_theme_name", themeKey);
            if (stateCol) localStorage.setItem("gvc_state_color", stateCol);
        } catch (e) {}
    }
    const currentDomainEl = document.getElementById("currentDomain");
    const siteToggleBtn = document.getElementById("siteToggleBtn");
    const siteToggleText = document.getElementById("siteToggleText");
    const statusDot = document.getElementById("statusDot");
    const domainVideoSub = document.getElementById("domainVideoSub");
    const domainReloadSub = document.getElementById("domainReloadSub");
    const siteCustomCard = document.getElementById("siteCustomCard");
    const siteInternalNotice = document.getElementById("siteInternalNotice");
    const clearAllSiteRulesBtn = document.getElementById("clearAllSiteRulesBtn");
    const siteStatusBadge = document.getElementById("siteStatusBadge");
    const siteStatusBadgeText = document.getElementById("siteStatusBadgeText");
    const siteSpeedInput = document.getElementById("siteSpeedInput");
    const siteSpeedSub = document.getElementById("siteSpeedSub");
    const siteVolumeInput = document.getElementById("siteVolumeInput");
    const siteVolumeSub = document.getElementById("siteVolumeSub");
    const siteMuteSelect = document.getElementById("siteMuteSelect");
    const siteLoopSelect = document.getElementById("siteLoopSelect");
    const sitePlaySelect = document.getElementById("sitePlaySelect");
    const openSettingsBtn = document.getElementById("openSettingsBtn");
    const openTipBtn = document.getElementById("openTipBtn");
    const rateUsLink = document.getElementById("rateUsLink");
    const popupRatePrompt = document.getElementById("popupRatePrompt") || document.querySelector(".rate-prompt");
    const dismissPopupReviewBtn = document.getElementById("dismissPopupReviewBtn");
    if (popupRatePrompt) {
        try {
            if (localStorage.getItem("gvc_dismissed_review_banner") === "true" || localStorage.getItem("gvc_dismissed_popup_review") === "true") {
                popupRatePrompt.style.display = "none";
                document.documentElement.classList.add("hide-popup-review-banner");
            }
        } catch (e) {}
    }
    if (dismissPopupReviewBtn && popupRatePrompt) {
        dismissPopupReviewBtn.addEventListener("click", async e => {
            e.preventDefault();
            e.stopPropagation();
            popupRatePrompt.style.opacity = "0";
            popupRatePrompt.style.transform = "translateY(-4px)";
            setTimeout(() => {
                popupRatePrompt.style.display = "none";
            }, 200);
            try {
                localStorage.setItem("gvc_dismissed_review_banner", "true");
                localStorage.setItem("gvc_dismissed_popup_review", "true");
                localStorage.setItem("gvc_dismissed_settings_review", "true");
            } catch (err) {}
            document.documentElement.classList.add("hide-popup-review-banner");
            document.documentElement.classList.add("hide-settings-review-banner");
            currentConfig.dismissedReviewBanner = true;
            currentConfig.dismissedPopupReview = true;
            currentConfig.dismissedSettingsReview = true;
            if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
                try {
                    const data = await chrome.storage.sync.get("config");
                    const cfg = data && data.config || {};
                    cfg.dismissedReviewBanner = true;
                    cfg.dismissedPopupReview = true;
                    cfg.dismissedSettingsReview = true;
                    await chrome.storage.sync.set({
                        config: cfg,
                        dismissedReviewBanner: true,
                        dismissedPopupReview: true,
                        dismissedSettingsReview: true
                    });
                } catch (err) {}
            }
        });
    }
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    const popupToast = document.getElementById("popupToast");
    let popupToastTimeout = null;
    function showPopupToast(msg, isError = false) {
        if (!popupToast) return;
        popupToast.textContent = msg;
        if (isError) {
            popupToast.style.background = "rgba(239, 68, 68, 0.95)";
        } else {
            popupToast.style.background = "";
        }
        popupToast.classList.add("show");
        clearTimeout(popupToastTimeout);
        popupToastTimeout = setTimeout(() => {
            popupToast.classList.remove("show");
            popupToast.style.background = "";
        }, 2800);
    }
    function compactConfig(cfg) {
        if (!cfg || typeof cfg !== "object") return cfg;
        const clean = {
            ...cfg
        };
        const ruleDicts = [ "siteSpeeds", "siteVolumes", "siteMuteRules", "siteLoopRules", "sitePlayRules" ];
        for (const dictName of ruleDicts) {
            if (clean[dictName] && typeof clean[dictName] === "object") {
                const pruned = Object.create(null);
                for (const [k, v] of Object.entries(clean[dictName])) {
                    if (!k || k === "__proto__" || k === "constructor" || k === "prototype") continue;
                    if (v === null || v === undefined || v === "" || v === "doNothing" || v === "none") continue;
                    if (typeof v === "number" && isNaN(v)) continue;
                    pruned[k] = v;
                }
                clean[dictName] = pruned;
            }
        }
        if (Array.isArray(clean.excludedDomains)) {
            clean.excludedDomains = Array.from(new Set(clean.excludedDomains.filter(Boolean)));
        }
        if (Array.isArray(clean.siteControlsRules)) {
            clean.siteControlsRules = Array.from(new Set(clean.siteControlsRules.filter(Boolean)));
        }
        if (Array.isArray(clean.autoScrollShortsCustom)) {
            clean.autoScrollShortsCustom = Array.from(new Set(clean.autoScrollShortsCustom.filter(Boolean)));
        }
        return clean;
    }
    function getConfigByteLength(obj) {
        try {
            return (new TextEncoder).encode(JSON.stringify(obj)).length;
        } catch (e) {
            return 0;
        }
    }
    async function getStoredConfig() {
        let cfg = {};
        try {
            if (typeof chrome !== "undefined" && chrome.storage) {
                if (chrome.storage.sync) {
                    const syncData = await chrome.storage.sync.get("config");
                    if (syncData && syncData.config) {
                        cfg = {
                            ...syncData.config
                        };
                    }
                }
                if (chrome.storage.local) {
                    const localData = await chrome.storage.local.get("config");
                    if (localData && localData.config) {
                        cfg = {
                            ...cfg,
                            ...localData.config
                        };
                    }
                }
            }
        } catch (e) {}
        return cfg;
    }
    async function savePopupConfig(cfg) {
        const clean = compactConfig(cfg);
        let saveSuccess = false;
        let savedToLocalFallback = false;
        let saveError = null;
        try {
            if (typeof chrome !== "undefined" && chrome.storage) {
                const byteLen = getConfigByteLength({
                    config: clean
                });
                const SYNC_ITEM_SAFE_LIMIT = 8100;
                if (byteLen <= SYNC_ITEM_SAFE_LIMIT && chrome.storage.sync) {
                    try {
                        await chrome.storage.sync.set({
                            config: clean
                        });
                        saveSuccess = true;
                        if (chrome.storage.local) {
                            chrome.storage.local.remove("config").catch(() => {});
                        }
                    } catch (syncErr) {
                        const isQuota = syncErr && (syncErr.name === "QuotaExceededError" || syncErr.message && /quota/i.test(syncErr.message));
                        if (isQuota && chrome.storage.local) {
                            await chrome.storage.local.set({
                                config: clean
                            });
                            saveSuccess = true;
                            savedToLocalFallback = true;
                        } else {
                            throw syncErr;
                        }
                    }
                } else if (chrome.storage.local) {
                    await chrome.storage.local.set({
                        config: clean
                    });
                    saveSuccess = true;
                    savedToLocalFallback = true;
                } else {
                    throw new Error("Storage quota exceeded");
                }
            }
        } catch (e) {
            saveError = e;
            console.error("Failed to save popup config:", e);
        }
        if (saveSuccess) {
            currentConfig = clean;
            if (savedToLocalFallback) {
                showPopupToast("Sync quota exceeded. Saved locally.", true);
            }
            return true;
        } else {
            const errorMsg = saveError && (saveError.name === "QuotaExceededError" || saveError.message && /quota/i.test(saveError.message)) ? "Failed: Sync storage quota exceeded!" : "Failed to save settings!";
            showPopupToast(errorMsg, true);
            return false;
        }
    }
    const versionTag = document.querySelector(".version-tag");
    if (versionTag && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getManifest === "function") {
        try {
            const manifest = chrome.runtime.getManifest();
            if (manifest && manifest.version) {
                versionTag.textContent = `v${manifest.version}`;
            }
        } catch (e) {}
    }
    let tab = null;
    if (typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.query === "function") {
        try {
            const tabs = await chrome.tabs.query({
                active: true,
                currentWindow: true
            });
            tab = tabs && tabs[0];
        } catch (e) {}
    }
    let currentHost = "";
    let currentHostname = "";
    function setInputsDisabled(disabled) {
        if (siteSpeedInput) siteSpeedInput.disabled = disabled;
        if (siteVolumeInput) siteVolumeInput.disabled = disabled;
        if (siteMuteSelect) siteMuteSelect.disabled = disabled;
        if (siteLoopSelect) siteLoopSelect.disabled = disabled;
        if (sitePlaySelect) sitePlaySelect.disabled = disabled;
    }
    let isBrowserInternalPage = false;
    if (tab && tab.url && (tab.url.startsWith("http:") || tab.url.startsWith("https:") || tab.url.startsWith("file:"))) {
        try {
            const currentUrl = new URL(tab.url);
            currentHost = (currentUrl.host || (currentUrl.protocol === "file:" ? "local_file" : "")).toLowerCase();
            currentHostname = (currentUrl.hostname || (currentUrl.protocol === "file:" ? "local_file" : "")).toLowerCase();
            const displayDomain = currentHostname === "local_file" ? "Local Test Page" : currentHost || currentHostname;
            currentDomainEl.textContent = displayDomain;
            if (siteInternalNotice) siteInternalNotice.style.display = "none";
            if (siteToggleBtn) siteToggleBtn.style.display = "flex";
            setInputsDisabled(false);
        } catch (e) {
            isBrowserInternalPage = true;
            currentDomainEl.textContent = "Special Page";
            if (siteInternalNotice) siteInternalNotice.style.display = "block";
            if (siteToggleBtn) siteToggleBtn.style.display = "none";
            setInputsDisabled(true);
        }
    } else {
        isBrowserInternalPage = true;
        currentDomainEl.textContent = "Browser Internal Page";
        if (siteToggleBtn) siteToggleBtn.style.display = "none";
        if (siteInternalNotice) siteInternalNotice.style.display = "block";
        setInputsDisabled(true);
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
            toggleDeactivate: "KeyT"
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
            toggleDeactivate: "KeyT"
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
            toggleDeactivate: "KeyT"
        }
    };
    let currentConfig = {};
    try {
        currentConfig = await getStoredConfig();
        applyActiveTheme(currentConfig);
        if ((currentConfig.dismissedReviewBanner || currentConfig.dismissedPopupReview) && popupRatePrompt) {
            popupRatePrompt.style.display = "none";
            document.documentElement.classList.add("hide-popup-review-banner");
            try {
                localStorage.setItem("gvc_dismissed_review_banner", "true");
                localStorage.setItem("gvc_dismissed_popup_review", "true");
            } catch (err) {}
        }
        if (currentConfig.keyboardShortcuts) {
            if (!currentConfig.keyboardShortcuts.forceFullscreen) {
                currentConfig.keyboardShortcuts.forceFullscreen = "KeyF";
            }
            if (!currentConfig.keyboardShortcuts.nextVideo) {
                currentConfig.keyboardShortcuts.nextVideo = "KeyK";
            }
            if (!currentConfig.keyboardShortcuts.prevVideo) {
                currentConfig.keyboardShortcuts.prevVideo = "KeyJ";
            }
        }
    } catch (err) {
        console.error("Storage read error:", err);
    }
    if (!currentConfig.layoutDetected) {
        try {
            if (navigator.keyboard && typeof navigator.keyboard.getLayoutMap === "function") {
                const map = await navigator.keyboard.getLayoutMap();
                const qVal = (map.get("KeyQ") || "").toLowerCase();
                const wVal = (map.get("KeyW") || "").toLowerCase();
                const zVal = (map.get("KeyZ") || "").toLowerCase();
                let detected = "qwerty";
                if (qVal === "a" || wVal === "z") detected = "azerty"; else if (zVal === "y") detected = "qwertz"; else {
                    const lang = (navigator.language || "").toLowerCase();
                    if (lang.startsWith("fr")) detected = "azerty"; else if (lang.startsWith("de")) detected = "qwertz";
                }
                currentConfig.keyboardLayout = detected;
                currentConfig.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS[detected] || LAYOUT_PRESETS.qwerty);
                currentConfig.layoutDetected = true;
                chrome.storage.sync.set({
                    config: currentConfig
                });
            }
        } catch (e) {}
    }
    function getDomainKey() {
        const target = currentHost || currentHostname;
        return target ? target.toLowerCase().replace(/^www\./, "") : "";
    }
    function getRootDomainKey() {
        if (!currentHostname) return "";
        const parts = currentHostname.toLowerCase().replace(/^www\./, "").split(".");
        if (parts.length >= 2) {
            return parts.slice(-2).join(".");
        }
        return currentHostname.toLowerCase();
    }
    function getDomainCandidates() {
        const host = (currentHost || "").toLowerCase();
        const hostname = (currentHostname || "").toLowerCase();
        const hostStripped = host.replace(/^www\./, "");
        const hostnameStripped = hostname.replace(/^www\./, "");
        const rootKey = getRootDomainKey();
        const candidates = [];
        if (hostStripped) candidates.push(hostStripped);
        if (host && host !== hostStripped) candidates.push(host);
        if (hostnameStripped && !candidates.includes(hostnameStripped)) candidates.push(hostnameStripped);
        if (hostname && !candidates.includes(hostname)) candidates.push(hostname);
        if (rootKey && !candidates.includes(rootKey)) candidates.push(rootKey);
        return candidates;
    }
    function lookupDomainRuleInPopup(dict) {
        if (!dict || typeof dict !== "object") return null;
        const candidates = getDomainCandidates();
        for (const c of candidates) {
            if (dict[c] !== undefined) return dict[c];
        }
        return null;
    }
    function isDomainExcluded(cfg) {
        if (!cfg || !cfg.excludedDomains || !currentHostname && !currentHost) return false;
        const candidates = getDomainCandidates();
        const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
        return (cfg.excludedDomains || []).some(d => {
            const norm = String(d).toLowerCase().replace(/^www\./, "");
            return candidateSet.has(norm) || candidateSet.has(String(d).toLowerCase());
        });
    }
    function getSiteSpeedForHostname(cfg) {
        if (!cfg || !cfg.siteSpeeds || !currentHostname && !currentHost) return null;
        const raw = lookupDomainRuleInPopup(cfg.siteSpeeds);
        if (raw !== null && !isNaN(raw) && Number(raw) > 0) {
            return Math.min(100, Number(raw));
        }
        return null;
    }
    function getSiteVolumeForHostname(cfg) {
        if (!cfg || !cfg.siteVolumes || !currentHostname && !currentHost) return null;
        const isBoost = cfg.volumeBoostEnabled === true;
        const maxVal = isBoost ? 6 : 1;
        const raw = lookupDomainRuleInPopup(cfg.siteVolumes);
        if (raw !== null && !isNaN(raw) && Number(raw) >= 0) {
            const clamped = Math.min(maxVal, Number(raw));
            return clamped;
        }
        return null;
    }
    function getSiteMuteRuleForHostname(cfg) {
        if (!cfg || !cfg.siteMuteRules || !currentHostname && !currentHost) return null;
        return lookupDomainRuleInPopup(cfg.siteMuteRules);
    }
    function getSiteLoopRuleForHostname(cfg) {
        if (!cfg || !cfg.siteLoopRules || !currentHostname && !currentHost) return null;
        return lookupDomainRuleInPopup(cfg.siteLoopRules);
    }
    function getSitePlayRuleForHostname(cfg) {
        if (!cfg || !cfg.sitePlayRules || !currentHostname && !currentHost) return null;
        return lookupDomainRuleInPopup(cfg.sitePlayRules);
    }
    function updateActiveToggleUI(isActive, animate = true) {
        if (!siteToggleBtn) return;
        if (!animate) {
            siteToggleBtn.classList.add("no-transition");
        } else {
            siteToggleBtn.classList.remove("no-transition");
        }
        if (isActive) {
            siteToggleBtn.classList.add("is-active");
            siteToggleBtn.setAttribute("aria-checked", "true");
            if (statusDot) statusDot.className = "status-dot";
            if (siteToggleText) siteToggleText.textContent = "Active";
        } else {
            siteToggleBtn.classList.remove("is-active");
            siteToggleBtn.setAttribute("aria-checked", "false");
            if (statusDot) statusDot.className = "status-dot paused";
            if (siteToggleText) siteToggleText.textContent = "Inactive";
            if (domainVideoSub) domainVideoSub.style.display = "none";
        }
        if (!animate) {
            void siteToggleBtn.offsetHeight;
        }
    }
    function updateExclusionUI(isExcluded) {
        if (isExcluded) {
            if (domainVideoSub && (!domainReloadSub || domainReloadSub.style.display === "none")) {
                domainVideoSub.style.display = "none";
            }
            if (siteStatusBadge) {
                siteStatusBadge.className = "site-status-badge is-excluded";
            }
            if (siteStatusBadgeText) {
                siteStatusBadgeText.textContent = "Excluded";
            }
        } else {
            if (siteStatusBadge) {
                siteStatusBadge.className = "site-status-badge is-not-excluded";
            }
            if (siteStatusBadgeText) {
                siteStatusBadgeText.textContent = "Not Excluded";
            }
        }
    }
    let lastKnownVideoCount = 0;
    function updateVideoPresenceUI(videoCount) {
        if (videoCount !== undefined) {
            lastKnownVideoCount = Number(videoCount) || 0;
        }
        if (!domainVideoSub) return;
        if (isBrowserInternalPage || !currentHostname) {
            domainVideoSub.style.display = "none";
            return;
        }
        const isInactive = siteToggleBtn && !siteToggleBtn.classList.contains("is-active") || isDomainExcluded(currentConfig);
        if (isInactive) {
            domainVideoSub.style.display = "none";
            return;
        }
        if (domainReloadSub && domainReloadSub.style.display !== "none") {
            domainVideoSub.style.display = "none";
            return;
        }
        if (lastKnownVideoCount <= 0) {
            domainVideoSub.textContent = "No video detected";
            domainVideoSub.style.display = "block";
        } else {
            domainVideoSub.style.display = "none";
        }
    }
    function updateReloadNoticeUI(needsReload) {
        if (!domainReloadSub) return;
        const isInactive = siteToggleBtn && !siteToggleBtn.classList.contains("is-active");
        if (needsReload && isInactive && !isBrowserInternalPage && currentHostname) {
            domainReloadSub.textContent = "Reload recommended";
            domainReloadSub.style.display = "block";
            if (domainVideoSub) domainVideoSub.style.display = "none";
        } else {
            domainReloadSub.style.display = "none";
            if (!isInactive) {
                updateVideoPresenceUI(lastKnownVideoCount);
            } else if (domainVideoSub) {
                domainVideoSub.style.display = "none";
            }
        }
    }
    const storageWriteLimiter = {
        writeTimestamps: [],
        prune() {
            const now = Date.now();
            this.writeTimestamps = this.writeTimestamps.filter(t => now - t < 6e4);
            return this.writeTimestamps.length;
        },
        getTier() {
            const count = this.prune();
            if (count < 50) return "guard-free";
            if (count < 100) return "guardrail";
            return "stopped";
        },
        recordWrite() {
            this.writeTimestamps.push(Date.now());
        },
        getNextAvailableSlotDelay() {
            this.prune();
            if (this.writeTimestamps.length < 100) return 0;
            const oldest = this.writeTimestamps[0];
            return Math.max(50, 6e4 - (Date.now() - oldest) + 50);
        }
    };
    let isInteractingWithSpeed = false;
    let speedInteractionCooldown = null;
    function markSpeedInteracting() {
        isInteractingWithSpeed = true;
        if (speedInteractionCooldown) clearTimeout(speedInteractionCooldown);
        speedInteractionCooldown = setTimeout(() => {
            isInteractingWithSpeed = false;
            speedInteractionCooldown = null;
        }, 400);
    }
    let isInteractingWithVolume = false;
    let volumeInteractionCooldown = null;
    function markVolumeInteracting() {
        isInteractingWithVolume = true;
        if (volumeInteractionCooldown) clearTimeout(volumeInteractionCooldown);
        volumeInteractionCooldown = setTimeout(() => {
            isInteractingWithVolume = false;
            volumeInteractionCooldown = null;
        }, 400);
    }
    function updateSiteCustomUI(updateInputs = true) {
        const isBoost = currentConfig.volumeBoostEnabled === true;
        const maxVolume = isBoost ? 600 : 100;
        const defSpd = currentConfig.defaultSpeed !== undefined && currentConfig.defaultSpeed !== null ? Number(currentConfig.defaultSpeed) : 1;
        const defVol = currentConfig.defaultVolume !== undefined && currentConfig.defaultVolume !== null ? currentConfig.defaultVolume : 1;
        const defPct = Math.round(defVol <= 6 ? defVol * 100 : defVol);
        if (siteSpeedInput) {
            siteSpeedInput.placeholder = defSpd.toFixed(2);
        }
        if (siteVolumeInput) {
            siteVolumeInput.max = maxVolume;
            siteVolumeInput.placeholder = String(defPct);
        }
        if (!currentHostname) {
            if (updateInputs) {
                if (siteSpeedInput) siteSpeedInput.value = defSpd.toFixed(2);
                if (siteVolumeInput) siteVolumeInput.value = String(defPct);
            }
            if (siteSpeedSub) siteSpeedSub.textContent = `Default: ${defSpd.toFixed(2)}x`;
            if (siteVolumeSub) siteVolumeSub.textContent = `Default: ${defPct}%`;
            if (clearAllSiteRulesBtn) clearAllSiteRulesBtn.style.display = "none";
            return;
        }
        let speedVal = getSiteSpeedForHostname(currentConfig);
        const isSpeedBusy = document.activeElement === siteSpeedInput || isInteractingWithSpeed;
        if (speedVal !== null) {
            if (speedVal > 16) {
                speedVal = 16;
                saveSiteSpeed(16);
            }
            if (updateInputs || !isSpeedBusy) {
                if (siteSpeedInput) siteSpeedInput.value = speedVal.toFixed(2);
            }
            if (siteSpeedSub) siteSpeedSub.textContent = `Custom: ${speedVal.toFixed(2)}x`;
        } else {
            if (updateInputs || !isSpeedBusy) {
                if (siteSpeedInput) siteSpeedInput.value = defSpd.toFixed(2);
            }
            if (siteSpeedSub) siteSpeedSub.textContent = `Default: ${defSpd.toFixed(2)}x`;
        }
        const volumeVal = getSiteVolumeForHostname(currentConfig);
        const isVolumeBusy = document.activeElement === siteVolumeInput || isInteractingWithVolume;
        if (volumeVal !== null) {
            let pct = Math.round(volumeVal * 100);
            if (!isBoost && pct > 100) {
                pct = 100;
            }
            if (updateInputs || !isVolumeBusy) {
                if (siteVolumeInput) siteVolumeInput.value = pct;
            }
            if (siteVolumeSub) siteVolumeSub.textContent = `Custom: ${pct}%${isBoost && pct > 100 ? " (Boost)" : ""}`;
            if (!isBoost && currentConfig.siteVolumes && currentConfig.siteVolumes[getDomainKey()] > 1) {
                saveSiteVolume(1);
            }
        } else {
            if (updateInputs || !isVolumeBusy) {
                if (siteVolumeInput) siteVolumeInput.value = String(defPct);
            }
            if (siteVolumeSub) siteVolumeSub.textContent = `Default: ${defPct}%`;
        }
        const muteVal = getSiteMuteRuleForHostname(currentConfig);
        if (siteMuteSelect) siteMuteSelect.value = muteVal === "unmute" || muteVal === "mute" ? muteVal : "none";
        const loopVal = getSiteLoopRuleForHostname(currentConfig);
        if (siteLoopSelect) siteLoopSelect.value = loopVal === "loop" || loopVal === "unloop" ? loopVal : "none";
        const playVal = getSitePlayRuleForHostname(currentConfig);
        if (sitePlaySelect) sitePlaySelect.value = playVal === "pause" || playVal === "play" ? playVal : "none";
        const hasAnyCustomRule = speedVal !== null || volumeVal !== null || muteVal !== null || loopVal !== null || playVal !== null;
        if (clearAllSiteRulesBtn) {
            clearAllSiteRulesBtn.style.display = hasAnyCustomRule ? "inline-block" : "none";
        }
    }
    const initialExcluded = isDomainExcluded(currentConfig);
    updateExclusionUI(initialExcluded);
    updateActiveToggleUI(!initialExcluded, false);
    updateSiteCustomUI(true);
    requestAnimationFrame(() => {
        if (siteToggleBtn) siteToggleBtn.classList.remove("no-transition");
    });
    if (tab && tab.id && currentHostname) {
        try {
            chrome.runtime.sendMessage({
                type: "getTabVideoPresence",
                tabId: tab.id
            }, bgRes => {
                if (!chrome.runtime.lastError && bgRes && bgRes.totalVideos !== undefined) {
                    updateVideoPresenceUI(bgRes.totalVideos);
                }
            });
        } catch (e) {}
        const handleStatusResponse = res => {
            if (chrome.runtime.lastError || !res) {
                updateVideoPresenceUI(0);
                return;
            }
            if (res.domain) {
                const resNorm = String(res.domain).toLowerCase().replace(/^www\./, "");
                const curNorm = String(currentHostname).toLowerCase().replace(/^www\./, "");
                if (resNorm !== curNorm && !curNorm.endsWith("." + resNorm) && !resNorm.endsWith("." + curNorm) && resNorm !== "local_file") {
                    return;
                }
            }
            const isExcluded = res.isExcluded !== undefined ? !!res.isExcluded : isDomainExcluded(currentConfig);
            updateExclusionUI(isExcluded);
            const isActive = res.isActive !== undefined ? !!res.isActive : res.enabled !== undefined ? !!res.enabled : !isExcluded;
            updateActiveToggleUI(isActive, false);
            if (res.needsReload !== undefined) {
                updateReloadNoticeUI(res.needsReload && !isActive);
            } else {
                updateReloadNoticeUI(false);
            }
            const count = res.videoCount !== undefined ? Number(res.videoCount) : res.hasVideo ? 1 : 0;
            updateVideoPresenceUI(count);
        };
        try {
            chrome.tabs.sendMessage(tab.id, {
                type: "getDomainStatus",
                targetDomain: currentHostname
            }, {
                frameId: 0
            }, res => {
                if (chrome.runtime.lastError) {
                    chrome.tabs.sendMessage(tab.id, {
                        type: "getDomainStatus",
                        targetDomain: currentHostname
                    }, handleStatusResponse);
                    return;
                }
                handleStatusResponse(res);
            });
        } catch (e) {
            chrome.tabs.sendMessage(tab.id, {
                type: "getDomainStatus",
                targetDomain: currentHostname
            }, handleStatusResponse);
        }
    } else {
        updateVideoPresenceUI(0);
    }
    async function toggleActiveState() {
        const currentlyActive = siteToggleBtn && siteToggleBtn.classList.contains("is-active");
        const willBeActive = !currentlyActive;
        updateActiveToggleUI(willBeActive, true);
        updateReloadNoticeUI(!willBeActive);
        let list = Array.from(currentConfig.excludedDomains || []);
        const candidateSet = new Set(getDomainCandidates().map(c => c.toLowerCase()));
        const key = getDomainKey();
        if (willBeActive) {
            list = list.filter(d => {
                const norm = String(d).toLowerCase().replace(/^www\./, "");
                return !candidateSet.has(norm) && !candidateSet.has(String(d).toLowerCase());
            });
            updateExclusionUI(false);
        } else {
            const isCurrentlyExcluded = list.some(d => {
                const norm = String(d).toLowerCase().replace(/^www\./, "");
                return candidateSet.has(norm) || candidateSet.has(String(d).toLowerCase());
            });
            if (!isCurrentlyExcluded && key) {
                list.push(key);
            }
            updateExclusionUI(true);
        }
        currentConfig.excludedDomains = list;
        const saveOk = await savePopupConfig(currentConfig);
        if (!saveOk) {
            updateExclusionUI(!willBeActive);
            return;
        }
        if (tab && tab.id) {
            chrome.tabs.sendMessage(tab.id, {
                type: "setDomainStatus",
                enabled: willBeActive,
                excludedDomains: list
            }, res => {
                if (chrome.runtime.lastError || !res) return;
                if (res.isActive !== undefined) {
                    updateActiveToggleUI(res.isActive, false);
                    if (res.isExcluded !== undefined) {
                        updateExclusionUI(res.isExcluded);
                    }
                }
                if (res.needsReload !== undefined) {
                    updateReloadNoticeUI(res.needsReload && !willBeActive);
                }
                if (res.videoCount !== undefined) {
                    updateVideoPresenceUI(res.videoCount);
                }
            });
        }
    }
    if (siteToggleBtn) siteToggleBtn.addEventListener("click", toggleActiveState);
    if (domainReloadSub) {
        domainReloadSub.addEventListener("click", () => {
            if (tab && tab.id) {
                chrome.tabs.reload(tab.id);
                window.close();
            }
        });
    }
    async function saveSiteSpeed(speedValue, forceCommit = false) {
        if (!currentHostname && !currentHost) return;
        if (!forceCommit && storageWriteLimiter.getTier() === "stopped") {
            return;
        }
        storageWriteLimiter.recordWrite();
        const key = getDomainKey();
        const cfg = await getStoredConfig();
        if (!cfg.siteSpeeds) cfg.siteSpeeds = {};
        const isDefault = speedValue === null;
        if (isDefault) {
            const candidates = getDomainCandidates();
            for (const c of candidates) {
                delete cfg.siteSpeeds[c];
                delete cfg.siteSpeeds["www." + c];
            }
        } else {
            cfg.siteSpeeds[key] = Math.max(.1, Math.min(16, speedValue));
        }
        const saveOk = await savePopupConfig(cfg);
        if (!saveOk) return;
        updateSiteCustomUI(false);
        if (tab && tab.id) {
            chrome.tabs.sendMessage(tab.id, {
                type: "setSiteSpeed",
                speed: isDefault ? null : speedValue
            }, () => {
                if (chrome.runtime.lastError) {}
            });
        }
    }
    if (siteSpeedInput) {
        let speedDebounceTimer = null;
        let speedHoldFlushTimer = null;
        const dispatchLiveSpeed = speed => {
            if (tab && tab.id && currentHostname) {
                chrome.tabs.sendMessage(tab.id, {
                    type: "setSiteSpeed",
                    speed: speed
                }, () => {
                    if (chrome.runtime.lastError) {}
                });
            }
        };
        const handleSpeedDigitChange = () => {
            if (!currentHostname) return;
            markSpeedInteracting();
            const raw = parseFloat(siteSpeedInput.value);
            if (isNaN(raw) || raw <= 0) return;
            if (raw > 16) {
                siteSpeedInput.value = "16.00";
            }
            const clampedRaw = parseFloat(siteSpeedInput.value);
            const speed = Math.max(.1, Math.min(16, Math.round(clampedRaw * 100) / 100));
            dispatchLiveSpeed(speed);
            if (siteSpeedSub) {
                siteSpeedSub.textContent = `Custom: ${speed.toFixed(2)}x`;
            }
            const tier = storageWriteLimiter.getTier();
            if (tier === "guard-free") {
                if (speedDebounceTimer) {
                    clearTimeout(speedDebounceTimer);
                    speedDebounceTimer = null;
                }
                if (speedHoldFlushTimer) {
                    clearTimeout(speedHoldFlushTimer);
                    speedHoldFlushTimer = null;
                }
                saveSiteSpeed(speed);
                return;
            }
            if (tier === "guardrail") {
                if (speedDebounceTimer) {
                    clearTimeout(speedDebounceTimer);
                }
                speedDebounceTimer = setTimeout(() => {
                    speedDebounceTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteSpeedInput.value);
                    if (isNaN(currentRaw) || currentRaw <= 0) return;
                    const currentSpeed = Math.max(.1, Math.min(16, Math.round(currentRaw * 100) / 100));
                    saveSiteSpeed(currentSpeed);
                }, 250);
                return;
            }
            if (tier === "stopped") {
                if (speedHoldFlushTimer) clearTimeout(speedHoldFlushTimer);
                const delay = storageWriteLimiter.getNextAvailableSlotDelay();
                speedHoldFlushTimer = setTimeout(() => {
                    speedHoldFlushTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteSpeedInput.value);
                    if (isNaN(currentRaw) || currentRaw <= 0) return;
                    const currentSpeed = Math.max(.1, Math.min(16, Math.round(currentRaw * 100) / 100));
                    saveSiteSpeed(currentSpeed);
                }, delay);
            }
        };
        const handleSpeedCommit = () => {
            if (speedDebounceTimer) {
                clearTimeout(speedDebounceTimer);
                speedDebounceTimer = null;
            }
            if (speedHoldFlushTimer) {
                clearTimeout(speedHoldFlushTimer);
                speedHoldFlushTimer = null;
            }
            if (!currentHostname) return;
            markSpeedInteracting();
            const raw = parseFloat(siteSpeedInput.value);
            if (isNaN(raw) || raw <= 0) {
                siteSpeedInput.value = "1.00";
                saveSiteSpeed(1, true);
            } else {
                const speed = Math.max(.1, Math.min(16, Math.round(raw * 100) / 100));
                siteSpeedInput.value = speed.toFixed(2);
                saveSiteSpeed(speed, true);
            }
            updateSiteCustomUI(true);
        };
        siteSpeedInput.addEventListener("input", handleSpeedDigitChange);
        siteSpeedInput.addEventListener("blur", handleSpeedCommit);
        siteSpeedInput.addEventListener("change", handleSpeedCommit);
        siteSpeedInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                siteSpeedInput.blur();
            }
        });
    }
    function promptBoostConfirm(message) {
        return new Promise(resolve => {
            const modal = document.getElementById("boostConfirmModal");
            const msgEl = document.getElementById("boostConfirmModalText");
            const confirmBtn = document.getElementById("boostConfirmBtn");
            const cancelBtn = document.getElementById("boostCancelBtn");
            if (!modal || !confirmBtn || !cancelBtn) {
                resolve(confirm(message || "Setting a volume above 100% requires Volume Boost. Would you like to enable Volume Boost now?"));
                return;
            }
            if (msgEl && message) msgEl.textContent = message;
            const previousActiveElement = document.activeElement;
            modal.style.display = "flex";
            cancelBtn.focus();
            const cleanup = result => {
                modal.style.display = "none";
                confirmBtn.removeEventListener("click", onConfirm);
                cancelBtn.removeEventListener("click", onCancel);
                modal.removeEventListener("click", onBackdropClick);
                window.removeEventListener("keydown", onKeyDown);
                if (previousActiveElement && typeof previousActiveElement.focus === "function") {
                    previousActiveElement.focus();
                }
                resolve(result);
            };
            const onConfirm = () => cleanup(true);
            const onCancel = () => cleanup(false);
            const onBackdropClick = e => {
                if (e.target === modal) {
                    cleanup(false);
                }
            };
            const onKeyDown = e => {
                if (e.key === "Escape") {
                    e.preventDefault();
                    cleanup(false);
                    return;
                }
                if (e.key === "Tab") {
                    const focusable = [ cancelBtn, confirmBtn ];
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (e.shiftKey) {
                        if (document.activeElement === first || !modal.contains(document.activeElement)) {
                            e.preventDefault();
                            last.focus();
                        }
                    } else {
                        if (document.activeElement === last || !modal.contains(document.activeElement)) {
                            e.preventDefault();
                            first.focus();
                        }
                    }
                }
            };
            confirmBtn.addEventListener("click", onConfirm);
            cancelBtn.addEventListener("click", onCancel);
            modal.addEventListener("click", onBackdropClick);
            window.addEventListener("keydown", onKeyDown);
        });
    }
    async function saveSiteVolume(volumeFraction, enableBoost = false, forceCommit = false) {
        if (!currentHostname && !currentHost) return;
        if (!forceCommit && storageWriteLimiter.getTier() === "stopped") {
            return;
        }
        storageWriteLimiter.recordWrite();
        const key = getDomainKey();
        const cfg = await getStoredConfig();
        if (!cfg.siteVolumes) cfg.siteVolumes = {};
        if (enableBoost) {
            cfg.volumeBoostEnabled = true;
        }
        const isBoost = cfg.volumeBoostEnabled === true;
        const maxFraction = isBoost ? 6 : 1;
        const isDefault = volumeFraction === null;
        if (isDefault) {
            const candidates = getDomainCandidates();
            for (const c of candidates) {
                delete cfg.siteVolumes[c];
                delete cfg.siteVolumes["www." + c];
            }
        } else {
            const clamped = Math.max(0, Math.min(maxFraction, volumeFraction));
            cfg.siteVolumes[key] = clamped;
        }
        const saveOk = await savePopupConfig(cfg);
        if (!saveOk) return;
        updateSiteCustomUI(false);
        if (tab && tab.id) {
            const sendVal = isDefault ? null : cfg.siteVolumes ? cfg.siteVolumes[key] : null;
            chrome.tabs.sendMessage(tab.id, {
                type: "setSiteVolume",
                volume: sendVal
            }, () => {
                if (chrome.runtime.lastError) {}
            });
        }
    }
    if (siteVolumeInput) {
        let promptActive = false;
        let volumeDebounceTimer = null;
        let volumeHoldFlushTimer = null;
        const dispatchLiveVolume = fraction => {
            if (tab && tab.id && currentHostname) {
                chrome.tabs.sendMessage(tab.id, {
                    type: "setSiteVolume",
                    volume: fraction
                }, () => {
                    if (chrome.runtime.lastError) {}
                });
            }
        };
        const handleVolumeDigitChange = () => {
            if (!currentHostname) return;
            markVolumeInteracting();
            const raw = parseFloat(siteVolumeInput.value);
            if (isNaN(raw) || raw < 0) return;
            const isBoost = currentConfig.volumeBoostEnabled === true;
            const maxPct = isBoost ? 600 : 100;
            if (raw > maxPct) {
                siteVolumeInput.value = maxPct;
            }
            const clampedRaw = parseFloat(siteVolumeInput.value);
            const pct = Math.max(0, Math.min(maxPct, Math.round(clampedRaw)));
            const frac = pct / 100;
            dispatchLiveVolume(frac);
            if (siteVolumeSub) {
                siteVolumeSub.textContent = `Custom: ${pct}%${isBoost && pct > 100 ? " (Boost)" : ""}`;
            }
            const tier = storageWriteLimiter.getTier();
            if (tier === "guard-free") {
                if (volumeDebounceTimer) {
                    clearTimeout(volumeDebounceTimer);
                    volumeDebounceTimer = null;
                }
                if (volumeHoldFlushTimer) {
                    clearTimeout(volumeHoldFlushTimer);
                    volumeHoldFlushTimer = null;
                }
                saveSiteVolume(frac);
                return;
            }
            if (tier === "guardrail") {
                if (volumeDebounceTimer) {
                    clearTimeout(volumeDebounceTimer);
                }
                volumeDebounceTimer = setTimeout(() => {
                    volumeDebounceTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteVolumeInput.value);
                    if (isNaN(currentRaw) || currentRaw < 0) return;
                    const currentPct = Math.max(0, Math.min(maxPct, Math.round(currentRaw)));
                    saveSiteVolume(currentPct / 100);
                }, 250);
                return;
            }
            if (tier === "stopped") {
                if (volumeHoldFlushTimer) clearTimeout(volumeHoldFlushTimer);
                const delay = storageWriteLimiter.getNextAvailableSlotDelay();
                volumeHoldFlushTimer = setTimeout(() => {
                    volumeHoldFlushTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteVolumeInput.value);
                    if (isNaN(currentRaw) || currentRaw < 0) return;
                    const currentPct = Math.max(0, Math.min(maxPct, Math.round(currentRaw)));
                    saveSiteVolume(currentPct / 100);
                }, delay);
            }
        };
        const handleVolumeCommit = async () => {
            if (volumeDebounceTimer) {
                clearTimeout(volumeDebounceTimer);
                volumeDebounceTimer = null;
            }
            if (volumeHoldFlushTimer) {
                clearTimeout(volumeHoldFlushTimer);
                volumeHoldFlushTimer = null;
            }
            if (!currentHostname || promptActive) return;
            markVolumeInteracting();
            const raw = parseFloat(siteVolumeInput.value);
            const defVol = currentConfig.defaultVolume !== undefined && currentConfig.defaultVolume !== null ? currentConfig.defaultVolume : 1;
            const defPct = Math.round(defVol <= 6 ? defVol * 100 : defVol);
            if (isNaN(raw) || raw < 0) {
                siteVolumeInput.value = String(defPct);
                await saveSiteVolume(defVol <= 6 ? defVol : defVol / 100, false, true);
                updateSiteCustomUI(true);
                return;
            }
            const pct = Math.max(0, Math.min(600, Math.round(raw)));
            const isBoost = currentConfig.volumeBoostEnabled === true;
            if (pct > 100 && !isBoost) {
                promptActive = true;
                const proceed = await promptBoostConfirm("Setting a volume rule above 100% requires Volume Boost. Would you like to enable Volume Boost now?");
                promptActive = false;
                if (proceed) {
                    currentConfig.volumeBoostEnabled = true;
                    siteVolumeInput.value = pct;
                    await saveSiteVolume(pct / 100, true, true);
                    showPopupToast(`Volume Boost enabled (${pct}%)`);
                } else {
                    siteVolumeInput.value = 100;
                    await saveSiteVolume(1, false, true);
                }
            } else {
                const maxPct = isBoost ? 600 : 100;
                const finalPct = Math.max(0, Math.min(maxPct, pct));
                siteVolumeInput.value = finalPct;
                await saveSiteVolume(finalPct / 100, false, true);
            }
            updateSiteCustomUI(true);
        };
        siteVolumeInput.addEventListener("input", handleVolumeDigitChange);
        siteVolumeInput.addEventListener("blur", handleVolumeCommit);
        siteVolumeInput.addEventListener("change", handleVolumeCommit);
        siteVolumeInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                siteVolumeInput.blur();
            }
        });
    }
    if (siteMuteSelect) {
        siteMuteSelect.addEventListener("change", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const val = siteMuteSelect.value;
            const cfg = await getStoredConfig();
            if (!cfg.siteMuteRules) cfg.siteMuteRules = {};
            if (val === "none") {
                const candidates = getDomainCandidates();
                for (const c of candidates) {
                    delete cfg.siteMuteRules[c];
                    delete cfg.siteMuteRules["www." + c];
                }
            } else {
                cfg.siteMuteRules[key] = val;
            }
            const saveOk = await savePopupConfig(cfg);
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (siteLoopSelect) {
        siteLoopSelect.addEventListener("change", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const val = siteLoopSelect.value;
            const cfg = await getStoredConfig();
            if (!cfg.siteLoopRules) cfg.siteLoopRules = {};
            if (val === "none") {
                const candidates = getDomainCandidates();
                for (const c of candidates) {
                    delete cfg.siteLoopRules[c];
                    delete cfg.siteLoopRules["www." + c];
                }
            } else {
                cfg.siteLoopRules[key] = val;
            }
            const saveOk = await savePopupConfig(cfg);
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (sitePlaySelect) {
        sitePlaySelect.addEventListener("change", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const val = sitePlaySelect.value;
            const cfg = await getStoredConfig();
            if (!cfg.sitePlayRules) cfg.sitePlayRules = {};
            if (val === "none") {
                const candidates = getDomainCandidates();
                for (const c of candidates) {
                    delete cfg.sitePlayRules[c];
                    delete cfg.sitePlayRules["www." + c];
                }
            } else {
                cfg.sitePlayRules[key] = val;
            }
            const saveOk = await savePopupConfig(cfg);
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (clearAllSiteRulesBtn) {
        clearAllSiteRulesBtn.addEventListener("click", async () => {
            if (!currentHostname && !currentHost) return;
            const candidates = getDomainCandidates();
            const cfg = await getStoredConfig();
            candidates.forEach(c => {
                if (cfg.siteSpeeds) {
                    delete cfg.siteSpeeds[c];
                    delete cfg.siteSpeeds["www." + c];
                }
                if (cfg.siteVolumes) {
                    delete cfg.siteVolumes[c];
                    delete cfg.siteVolumes["www." + c];
                }
                if (cfg.siteMuteRules) {
                    delete cfg.siteMuteRules[c];
                    delete cfg.siteMuteRules["www." + c];
                }
                if (cfg.siteLoopRules) {
                    delete cfg.siteLoopRules[c];
                    delete cfg.siteLoopRules["www." + c];
                }
                if (cfg.sitePlayRules) {
                    delete cfg.sitePlayRules[c];
                    delete cfg.sitePlayRules["www." + c];
                }
            });
            const saveOk = await savePopupConfig(cfg);
            if (!saveOk) return;
            updateSiteCustomUI(true);
            if (tab && tab.id) {
                chrome.tabs.sendMessage(tab.id, {
                    type: "setSiteSpeed",
                    speed: null
                }, () => {
                    if (chrome.runtime.lastError) {}
                });
                chrome.tabs.sendMessage(tab.id, {
                    type: "setSiteVolume",
                    volume: null
                }, () => {
                    if (chrome.runtime.lastError) {}
                });
            }
        });
    }
    if (openSettingsBtn) {
        openSettingsBtn.addEventListener("click", () => {
            chrome.runtime.sendMessage({
                type: "openSettingsPage"
            });
            window.close();
        });
    }
    if (openTipBtn) {
        openTipBtn.addEventListener("click", () => {
            chrome.runtime.sendMessage({
                type: "openTipPage"
            });
            window.close();
        });
    }
    if (rateUsLink) {
        const isFirefoxEnv = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL && chrome.runtime.getURL("").startsWith("moz-extension://") || navigator.userAgent && navigator.userAgent.toLowerCase().includes("firefox");
        const STORE_REVIEW_URL = isFirefoxEnv ? "https://addons.mozilla.org/en-US/firefox/addon/universal-video-controller-ff/" : "https://chromewebstore.google.com/detail/universal-video-controlle/dmepibiilnbbpgchbjdfegbibklhmgdi";
        rateUsLink.href = STORE_REVIEW_URL;
        if (isFirefoxEnv) {
            rateUsLink.title = "Rate us 5 stars on Firefox Add-ons!";
        }
        rateUsLink.addEventListener("click", e => {
            e.preventDefault();
            chrome.tabs.create({
                url: STORE_REVIEW_URL
            });
        });
    }
    function resolveTheme(mode) {
        if (mode === "light") return "light";
        if (mode === "dark") return "dark";
        return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    function applyUITheme(mode) {
        const effective = mode || currentConfig.uiTheme || "auto";
        const resolved = resolveTheme(effective);
        document.documentElement.setAttribute("data-theme", resolved);
        try {
            localStorage.setItem("gvc_ui_theme", resolved);
        } catch (e) {}
        applyActiveTheme(currentConfig);
    }
    applyUITheme(currentConfig.uiTheme || "auto");
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener("click", async () => {
            const currentResolved = document.documentElement.getAttribute("data-theme") || "dark";
            const nextTheme = currentResolved === "dark" ? "light" : "dark";
            applyUITheme(nextTheme);
            if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
                try {
                    const data = await chrome.storage.sync.get("config");
                    const cfg = data && data.config || {};
                    cfg.uiTheme = nextTheme;
                    await chrome.storage.sync.set({
                        config: cfg
                    });
                } catch (e) {}
            }
        });
    }
    if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
            if (!currentConfig.uiTheme || currentConfig.uiTheme === "auto") {
                applyUITheme("auto");
            }
        });
    }
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "sync" || area === "local") {
            if (changes.config && changes.config.newValue) {
                const prevBoost = currentConfig.volumeBoostEnabled === true;
                currentConfig = changes.config.newValue;
                const newBoost = currentConfig.volumeBoostEnabled === true;
                if (changes.config.newValue.uiTheme !== undefined) {
                    applyUITheme(changes.config.newValue.uiTheme);
                } else {
                    applyActiveTheme(currentConfig);
                }
                updateExclusionUI(isDomainExcluded(currentConfig));
                updateSiteCustomUI(prevBoost !== newBoost);
            }
        }
    });
    try {
        const manifest = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest ? chrome.runtime.getManifest() : null;
        const versionTag = document.getElementById("versionTag");
        if (manifest && manifest.version && versionTag) {
            versionTag.textContent = `v${manifest.version}`;
        }
        const checkUpdateBtn = document.getElementById("checkUpdateBtn");
        if (checkUpdateBtn) {
            const isUpdateSupported = typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.requestUpdateCheck === "function";
            if (!isUpdateSupported) {
                checkUpdateBtn.style.display = "none";
            } else {
                let isChecking = false;
                checkUpdateBtn.addEventListener("click", e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isChecking) return;
                    isChecking = true;
                    checkUpdateBtn.classList.add("is-checking");
                    checkUpdateBtn.title = "Checking for updates...";
                    chrome.runtime.requestUpdateCheck((status, details) => {
                        setTimeout(() => {
                            isChecking = false;
                            checkUpdateBtn.classList.remove("is-checking");
                            if (status === "update_available") {
                                const newVer = details && details.version ? `v${details.version}` : "new version";
                                checkUpdateBtn.title = `Update ${newVer} found!`;
                                showPopupToast(`Update ${newVer} found! Downloading...`);
                                setTimeout(() => {
                                    if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.reload === "function") {
                                        chrome.runtime.reload();
                                    }
                                }, 1500);
                            } else if (status === "no_update") {
                                checkUpdateBtn.title = "You're on the latest version";
                                showPopupToast("You're on the latest version!");
                                setTimeout(() => {
                                    checkUpdateBtn.title = "Check for updates";
                                }, 2800);
                            } else if (status === "throttled") {
                                checkUpdateBtn.title = "Update check throttled";
                                showPopupToast("Update check throttled. Try again later.");
                                setTimeout(() => {
                                    checkUpdateBtn.title = "Check for updates";
                                }, 2800);
                            } else {
                                checkUpdateBtn.title = "Check for updates";
                                showPopupToast(`Update status: ${status}`);
                            }
                        }, 650);
                    });
                });
            }
        }
    } catch (e) {}
});