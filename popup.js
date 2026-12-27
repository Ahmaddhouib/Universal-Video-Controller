document.addEventListener("DOMContentLoaded", async () => {
    const {THEME_PRESETS: THEME_PRESETS, THEME_LIGHT_PRESETS: THEME_LIGHT_PRESETS, THEME_ALPHAS: THEME_ALPHAS, LAYOUT_PRESETS: LAYOUT_PRESETS} = globalThis.__GVC_SHARED__;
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
    let currentConfig = {};
    let popupSavePromise = Promise.resolve();
    function applyActiveTheme(cfg) {
        const isLight = document.documentElement.getAttribute("data-theme") === "light";
        const themeKey = cfg && cfg.theme || "monochrome";
        const safeHex = (val, fallback) => typeof val === "string" && /^#[0-9a-f]{3,8}$/i.test(val.trim()) ? val.trim() : fallback;
        const defaultActiveCol = isLight ? "#0284c7" : "#38bdf8";
        const defaultStateCol = isLight ? "#7c3aed" : "#a855f7";
        let activeCol = defaultActiveCol;
        let stateCol = defaultStateCol;
        if (themeKey === "custom") {
            activeCol = safeHex(cfg && cfg.activeColor, defaultActiveCol);
            stateCol = safeHex(cfg && cfg.activeStateColor, defaultStateCol);
        } else if (THEME_PRESETS[themeKey]) {
            activeCol = safeHex(isLight && THEME_LIGHT_PRESETS[themeKey] ? THEME_LIGHT_PRESETS[themeKey].activeColor : THEME_PRESETS[themeKey].activeColor, defaultActiveCol);
            stateCol = safeHex(isLight && THEME_LIGHT_PRESETS[themeKey] ? THEME_LIGHT_PRESETS[themeKey].activeStateColor : THEME_PRESETS[themeKey].activeStateColor, defaultStateCol);
        }
        document.documentElement.setAttribute("data-theme-preset", themeKey);
        document.documentElement.dataset.themeInitDone = "true";
        document.documentElement.style.setProperty("--accent-cyan", activeCol);
        {
            let cleanHex = String(activeCol || "").replace("#", "").trim();
            if (cleanHex.length === 3) cleanHex = cleanHex.split("").map(c => c + c).join("");
            let glintCol = isLight ? "#334155" : "#ffffff";
            if (cleanHex.length === 6) {
                const cr = parseInt(cleanHex.slice(0, 2), 16);
                const cg = parseInt(cleanHex.slice(2, 4), 16);
                const cb = parseInt(cleanHex.slice(4, 6), 16);
                if (!Number.isNaN(cr) && !Number.isNaN(cg) && !Number.isNaN(cb)) {
                    const lum = (.299 * cr + .587 * cg + .114 * cb) / 255;
                    const defaultGlintLum = isLight ? .25 : 1;
                    if (Math.abs(lum - defaultGlintLum) < .35) {
                        glintCol = lum >= .5 ? `color-mix(in srgb, #${cleanHex} 35%, #0f172a)` : `color-mix(in srgb, #${cleanHex} 30%, #ffffff)`;
                    }
                }
            }
            document.documentElement.style.setProperty("--title-wave-glint", glintCol);
        }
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
    const siteReloadBtn = document.getElementById("siteReloadBtn");
    const siteInternalNotice = document.getElementById("siteInternalNotice");
    const siteIncognitoNotice = document.getElementById("siteIncognitoNotice");
    const clearAllSiteRulesBtn = document.getElementById("clearAllSiteRulesBtn");
    const siteStatusBadge = document.getElementById("siteStatusBadge");
    const siteStatusBadgeText = document.getElementById("siteStatusBadgeText");
    const siteSpeedInput = document.getElementById("siteSpeedInput");
    const siteSpeedSub = document.getElementById("siteSpeedSub");
    const siteVolumeInput = document.getElementById("siteVolumeInput");
    const siteVolumeSub = document.getElementById("siteVolumeSub");
    const siteLoopSelect = document.getElementById("siteLoopSelect");
    const sitePlaySelect = document.getElementById("sitePlaySelect");
    const siteProgressBarBtn = document.getElementById("siteProgressBarBtn");
    const siteProgressBarText = document.getElementById("siteProgressBarText");
    const openSettingsBtn = document.getElementById("openSettingsBtn");
    const openTipBtn = document.getElementById("openTipBtn");
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    const popupToast = document.getElementById("popupToast");
    let popupToastTimeout = null;
    function showPopupToast(msg, isError = false) {
        if (!popupToast) return;
        popupToast.textContent = msg;
        if (isError) {
            popupToast.classList.add("is-error");
            popupToast.style.background = "rgba(239, 68, 68, 0.95)";
            popupToast.style.color = "#ffffff";
        } else {
            popupToast.classList.remove("is-error");
            popupToast.style.background = "";
            popupToast.style.color = "";
        }
        popupToast.classList.add("show");
        clearTimeout(popupToastTimeout);
        popupToastTimeout = setTimeout(() => {
            popupToast.classList.remove("show");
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
        if (typeof chrome !== "undefined" && chrome.storage) {
            if (chrome.storage.sync) {
                try {
                    const syncData = await chrome.storage.sync.get("config");
                    if (syncData && syncData.config) {
                        cfg = {
                            ...syncData.config
                        };
                    }
                } catch (e) {}
            }
            if (chrome.storage.local) {
                try {
                    const localData = await chrome.storage.local.get("config");
                    if (localData && localData.config) {
                        cfg = {
                            ...cfg,
                            ...localData.config
                        };
                    }
                } catch (e) {}
            }
        }
        return cfg;
    }
    async function _doSavePopupConfig(mutatorOrCfg) {
        const fresh = await getStoredConfig();
        let toSave;
        if (typeof mutatorOrCfg === "function") {
            const res = await mutatorOrCfg(fresh);
            toSave = res && typeof res === "object" ? res : fresh;
        } else if (mutatorOrCfg && typeof mutatorOrCfg === "object") {
            toSave = {
                ...fresh,
                ...mutatorOrCfg
            };
        } else {
            toSave = fresh;
        }
        const clean = compactConfig(toSave);
        let saveSuccess = false;
        let savedToLocalFallback = false;
        let savedDueToRateLimit = false;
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
                            await chrome.storage.local.remove("config").catch(() => {});
                        }
                    } catch (syncErr) {
                        const errMsg = String(syncErr && syncErr.message || syncErr || "");
                        const isRateLimit = /MAX_WRITE_OPERATIONS/i.test(errMsg);
                        const isQuota = !isRateLimit && syncErr && (syncErr.name === "QuotaExceededError" || /quota/i.test(errMsg));
                        if (chrome.storage.local) {
                            await chrome.storage.local.set({
                                config: clean
                            });
                            saveSuccess = true;
                            savedToLocalFallback = true;
                            savedDueToRateLimit = isRateLimit;
                            if (!isRateLimit && chrome.storage.sync) {
                                await chrome.storage.sync.remove("config").catch(() => {});
                            }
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
                    if (chrome.storage.sync) {
                        await chrome.storage.sync.remove("config").catch(() => {});
                    }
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
                showPopupToast(savedDueToRateLimit ? "Too many rapid edits — saved locally." : "Sync quota exceeded. Saved locally.", true);
            }
            return true;
        } else {
            const errorMsg = saveError && (saveError.name === "QuotaExceededError" || saveError.message && /quota/i.test(saveError.message)) ? "Failed: Sync storage quota exceeded!" : "Failed to save settings!";
            showPopupToast(errorMsg, true);
            return false;
        }
    }
    function savePopupConfig(mutatorOrCfg) {
        const run = () => _doSavePopupConfig(mutatorOrCfg);
        popupSavePromise = popupSavePromise.then(run, run);
        return popupSavePromise;
    }
    const tabPromise = typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.query === "function" ? chrome.tabs.query({
        active: true,
        currentWindow: true
    }).then(tabs => tabs && tabs[0] || null).catch(() => null) : Promise.resolve(null);
    const configPromise = getStoredConfig().catch(err => {
        console.error("Storage read error:", err);
        return {};
    });
    const [tab, loadedConfig] = await Promise.all([ tabPromise, configPromise ]);
    currentConfig = {
        ...loadedConfig || {},
        ...currentConfig
    };
    applyActiveTheme(currentConfig);
    let currentHost = "";
    let currentHostname = "";
    function setInputsDisabled(disabled) {
        if (siteSpeedInput) siteSpeedInput.disabled = disabled;
        if (siteVolumeInput) siteVolumeInput.disabled = disabled;
        if (siteLoopSelect) siteLoopSelect.disabled = disabled;
        if (sitePlaySelect) sitePlaySelect.disabled = disabled;
        if (siteProgressBarBtn) siteProgressBarBtn.disabled = disabled;
        if (siteStatusBadge) siteStatusBadge.disabled = disabled;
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
    if (siteIncognitoNotice) {
        siteIncognitoNotice.style.display = tab && tab.incognito && !isBrowserInternalPage ? "block" : "none";
    }
    if (!currentConfig.layoutDetected && navigator.keyboard && typeof navigator.keyboard.getLayoutMap === "function") {
        navigator.keyboard.getLayoutMap().then(async map => {
            const qVal = (map.get("KeyQ") || "").toLowerCase();
            const wVal = (map.get("KeyW") || "").toLowerCase();
            const zVal = (map.get("KeyZ") || "").toLowerCase();
            let detected = "qwerty";
            let hasArabic = false;
            let hasCyrillic = false;
            for (const val of map.values()) {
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
            if (hasArabic) detected = "arabic"; else if (hasCyrillic) detected = "cyrillic"; else if (qVal === "a" || wVal === "z") detected = "azerty"; else if (zVal === "y") detected = "qwertz"; else {
                const lang = (navigator.language || "").toLowerCase();
                if (lang.startsWith("fr")) detected = "azerty"; else if (lang.startsWith("de")) detected = "qwertz"; else if (lang.startsWith("ru") || lang.startsWith("uk") || lang.startsWith("bg") || lang.startsWith("be") || lang.startsWith("sr")) detected = "cyrillic"; else if (lang.startsWith("ar")) detected = "arabic";
            }
            const detectedLayout = detected;
            await savePopupConfig(cfg => {
                if (!cfg.layoutDetected) {
                    cfg.keyboardLayout = detectedLayout;
                    cfg.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS[detectedLayout] || LAYOUT_PRESETS.qwerty);
                    cfg.layoutDetected = true;
                }
                return cfg;
            });
        }).catch(() => {});
    }
    const BLOCKED_PROTOTYPE_KEYS = new Set([ "__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString" ]);
    function isIpAddress(host) {
        if (!host) return false;
        const clean = host.replace(/^\[|\]$/g, "").trim();
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
        if (clean.includes(":")) return true;
        return false;
    }
    function getDomainKey() {
        const target = currentHost || currentHostname;
        return target ? target.toLowerCase().replace(/^www\./, "") : "";
    }
    const MULTI_PART_SLDS = new Set([ "co", "com", "org", "net", "edu", "gov", "ac", "mil", "ne", "or", "go", "gr", "ed", "sch", "nhs", "me", "ltd", "plc", "ind", "gen", "nom", "gob", "gouv", "gv" ]);
    function getRootDomainKey() {
        if (!currentHostname) return "";
        const clean = currentHostname.toLowerCase().replace(/^www\./, "");
        if (isIpAddress(clean)) {
            return clean;
        }
        const parts = clean.split(".");
        if (parts.length >= 3 && parts[parts.length - 1].length === 2 && MULTI_PART_SLDS.has(parts[parts.length - 2])) {
            return parts.slice(-3).join(".");
        }
        if (parts.length >= 2) {
            return parts.slice(-2).join(".");
        }
        return clean;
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
            if (!c || BLOCKED_PROTOTYPE_KEYS.has(c)) continue;
            if (Object.hasOwn(dict, c) && dict[c] !== undefined) return dict[c];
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
    function getPopupMaxSpeed() {
        if (!currentConfig || currentConfig.maxSpeed === undefined || currentConfig.maxSpeed === null) {
            return 4;
        }
        const raw = Number(currentConfig.maxSpeed);
        if (isNaN(raw) || raw <= 0) return 4;
        return Math.max(2, Math.min(16, raw));
    }
    function getSiteSpeedForHostname(cfg) {
        if (!cfg || !cfg.siteSpeeds || !currentHostname && !currentHost) return null;
        const raw = lookupDomainRuleInPopup(cfg.siteSpeeds);
        if (raw !== null && !isNaN(raw) && Number(raw) > 0) {
            return Math.max(.1, Math.min(getPopupMaxSpeed(), Number(raw)));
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
    function isDomainProgressBarForced(cfg) {
        if (!cfg || !Array.isArray(cfg.siteControlsRules) || !currentHostname && !currentHost) return false;
        const candidates = getDomainCandidates();
        const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
        return cfg.siteControlsRules.some(d => {
            const norm = String(d).toLowerCase().replace(/^www\./, "");
            return candidateSet.has(norm) || candidateSet.has(String(d).toLowerCase());
        });
    }
    let isCurrentTabPaused = false;
    let isTabContentDisconnected = false;
    function updateActiveToggleUI(isActive, animate = true, isExcluded = false) {
        if (!siteToggleBtn) return;
        if (!animate) {
            siteToggleBtn.classList.add("no-transition");
        } else {
            siteToggleBtn.classList.remove("no-transition");
        }
        const isDisconnectedInactive = isTabContentDisconnected && !isExcluded;
        siteToggleBtn.disabled = isDisconnectedInactive;
        if (isDisconnectedInactive) {
            siteToggleBtn.title = "Reload this tab to activate";
        } else if (siteToggleBtn.title === "Reload this tab to activate") {
            siteToggleBtn.title = "Toggle extension on this tab";
        }
        if (isActive && !isDisconnectedInactive) {
            siteToggleBtn.classList.add("is-active");
            siteToggleBtn.setAttribute("aria-checked", "true");
            siteToggleBtn.setAttribute("aria-label", "Active — toggle extension on this tab");
            if (statusDot) statusDot.className = "status-dot";
            if (siteToggleText) siteToggleText.textContent = "Active";
        } else {
            siteToggleBtn.classList.remove("is-active");
            siteToggleBtn.setAttribute("aria-checked", "false");
            const stateLabel = isExcluded ? "Excluded" : isDisconnectedInactive ? "Inactive" : "Paused";
            siteToggleBtn.setAttribute("aria-label", isExcluded ? "Excluded — extension disabled on this site" : isDisconnectedInactive ? "Inactive — reload this tab to activate" : "Paused — toggle extension on this tab");
            if (statusDot) statusDot.className = "status-dot paused";
            if (siteToggleText) {
                siteToggleText.textContent = stateLabel;
            }
            if (domainVideoSub) domainVideoSub.style.display = "none";
        }
        if (!animate) {
            requestAnimationFrame(() => {
                if (siteToggleBtn) siteToggleBtn.classList.remove("no-transition");
            });
        }
    }
    function updateExclusionUI(isExcluded) {
        if (isExcluded) {
            if (domainVideoSub && (!domainReloadSub || domainReloadSub.style.display === "none")) {
                domainVideoSub.style.display = "none";
            }
            if (siteStatusBadge) {
                siteStatusBadge.className = "site-status-badge is-excluded";
                siteStatusBadge.title = "Remove this website from excluded sites";
                siteStatusBadge.setAttribute("aria-label", "Unexclude this website");
            }
            if (siteStatusBadgeText) {
                siteStatusBadgeText.textContent = "Unexclude";
            }
        } else {
            if (siteStatusBadge) {
                siteStatusBadge.className = "site-status-badge is-not-excluded";
                siteStatusBadge.title = "Exclude this website across all tabs";
                siteStatusBadge.setAttribute("aria-label", "Exclude this website");
            }
            if (siteStatusBadgeText) {
                siteStatusBadgeText.textContent = "Exclude";
            }
        }
    }
    let lastKnownVideoCount = 0;
    function updateVideoPresenceUI(videoCount) {
        if (videoCount !== undefined) {
            const parsed = Number(videoCount) || 0;
            if (parsed > 0 || lastKnownVideoCount <= 0) {
                lastKnownVideoCount = parsed;
            }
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
    function updateReloadNoticeUI(needsReload, forceEvenWhenActive = false) {
        if (!domainReloadSub) return;
        const isInactive = siteToggleBtn && !siteToggleBtn.classList.contains("is-active");
        if (needsReload && (isInactive || forceEvenWhenActive) && !isBrowserInternalPage && currentHostname) {
            domainReloadSub.textContent = "Reload recommended";
            domainReloadSub.style.display = "block";
            if (siteReloadBtn) siteReloadBtn.style.display = "inline-flex";
            if (domainVideoSub) domainVideoSub.style.display = "none";
        } else {
            domainReloadSub.style.display = "none";
            if (siteReloadBtn) siteReloadBtn.style.display = "none";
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
    let lastCommittedSpeed = null;
    let lastCommittedVolume = null;
    let isCommittingVolume = false;
    let flushPendingSpeedWrite = null;
    let flushPendingVolumeWrite = null;
    function updateSiteCustomUI(updateInputs = true) {
        const isBoost = currentConfig.volumeBoostEnabled === true;
        const defSpd = currentConfig.defaultSpeed !== undefined && currentConfig.defaultSpeed !== null ? Number(currentConfig.defaultSpeed) : 1;
        const defVol = currentConfig.defaultVolume !== undefined && currentConfig.defaultVolume !== null ? currentConfig.defaultVolume : 1;
        const defPct = Math.round(defVol <= 6 ? defVol * 100 : defVol);
        if (siteSpeedInput) {
            siteSpeedInput.placeholder = String(Number(defSpd.toFixed(2)));
        }
        if (siteVolumeInput) {
            siteVolumeInput.max = 600;
            siteVolumeInput.placeholder = String(defPct);
        }
        if (!currentHostname) {
            if (updateInputs) {
                if (siteSpeedInput) siteSpeedInput.value = String(Number(defSpd.toFixed(2)));
                if (siteVolumeInput) siteVolumeInput.value = String(defPct);
                lastCommittedSpeed = Math.round(defSpd * 100) / 100;
                lastCommittedVolume = defPct;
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
            }
            if (updateInputs || !isSpeedBusy) {
                if (siteSpeedInput) siteSpeedInput.value = String(Number(speedVal.toFixed(2)));
                lastCommittedSpeed = Math.round(speedVal * 100) / 100;
            }
            if (siteSpeedSub) siteSpeedSub.textContent = `Custom: ${speedVal.toFixed(2)}x`;
        } else {
            if (updateInputs || !isSpeedBusy) {
                if (siteSpeedInput) siteSpeedInput.value = String(Number(defSpd.toFixed(2)));
                lastCommittedSpeed = Math.round(defSpd * 100) / 100;
            }
            if (siteSpeedSub) siteSpeedSub.textContent = `Default: ${defSpd.toFixed(2)}x`;
        }
        const volumeVal = getSiteVolumeForHostname(currentConfig);
        const muteVal = getSiteMuteRuleForHostname(currentConfig);
        const isSiteMuted = volumeVal !== null && volumeVal === 0 || muteVal === "mute" || muteVal === "muted";
        const isVolumeBusy = document.activeElement === siteVolumeInput || isInteractingWithVolume;
        if (isSiteMuted) {
            if (updateInputs || !isVolumeBusy) {
                if (siteVolumeInput) siteVolumeInput.value = "0";
                lastCommittedVolume = 0;
            }
            if (siteVolumeSub) siteVolumeSub.textContent = "Custom: Muted (0%)";
        } else if (volumeVal !== null) {
            let pct = Math.round(volumeVal * 100);
            if (!isBoost && pct > 100) {
                pct = 100;
            }
            if (updateInputs || !isVolumeBusy) {
                if (siteVolumeInput) siteVolumeInput.value = pct;
                lastCommittedVolume = pct;
            }
            if (siteVolumeSub) siteVolumeSub.textContent = `Custom: ${pct}%${isBoost && pct > 100 ? " (Boost)" : ""}`;
        } else {
            if (updateInputs || !isVolumeBusy) {
                if (siteVolumeInput) siteVolumeInput.value = String(defPct);
                lastCommittedVolume = defPct;
            }
            if (siteVolumeSub) siteVolumeSub.textContent = `Default: ${defPct}%`;
        }
        const loopVal = getSiteLoopRuleForHostname(currentConfig);
        if (siteLoopSelect) siteLoopSelect.value = loopVal === "loop" || loopVal === "unloop" ? loopVal : "none";
        const playVal = getSitePlayRuleForHostname(currentConfig);
        if (sitePlaySelect) sitePlaySelect.value = playVal === "pause" || playVal === "play" ? playVal : "none";
        const isProgressBarOn = isDomainProgressBarForced(currentConfig);
        if (siteProgressBarBtn) {
            siteProgressBarBtn.classList.toggle("is-on", isProgressBarOn);
            siteProgressBarBtn.classList.toggle("is-off", !isProgressBarOn);
            siteProgressBarBtn.setAttribute("aria-pressed", isProgressBarOn ? "true" : "false");
            siteProgressBarBtn.setAttribute("aria-label", isProgressBarOn ? "Enabled — toggle auto-enable floating video progress bar for this website" : "Default — toggle auto-enable floating video progress bar for this website");
            if (siteProgressBarText) siteProgressBarText.textContent = isProgressBarOn ? "Enabled" : "Default";
        }
        const hasAnyCustomRule = speedVal !== null || volumeVal !== null || isSiteMuted || loopVal !== null || playVal !== null || isProgressBarOn;
        if (clearAllSiteRulesBtn) {
            clearAllSiteRulesBtn.style.display = hasAnyCustomRule ? "inline-block" : "none";
        }
    }
    const initialExcluded = isDomainExcluded(currentConfig);
    updateExclusionUI(initialExcluded);
    updateActiveToggleUI(!initialExcluded, false, initialExcluded);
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
                if (lastKnownVideoCount <= 0) {
                    updateVideoPresenceUI(0);
                }
                const hostLower = String(currentHostname || "").toLowerCase();
                const isRestrictedStore = hostLower === "chromewebstore.google.com" || hostLower === "chrome.google.com" || hostLower === "addons.mozilla.org" || hostLower === "microsoftedge.microsoft.com" || hostLower === "addons.opera.com";
                const isTabLoading = tab && tab.status === "loading";
                if (!isBrowserInternalPage && currentHostname && currentHostname !== "local_file" && !isRestrictedStore && !isTabLoading) {
                    isTabContentDisconnected = true;
                    if (!isDomainExcluded(currentConfig)) {
                        updateActiveToggleUI(false, false, false);
                        updateReloadNoticeUI(true, true);
                    }
                }
                return;
            }
            isTabContentDisconnected = false;
            if (res.domain) {
                const resNorm = String(res.domain).toLowerCase().replace(/^www\./, "");
                const curNorm = String(currentHostname).toLowerCase().replace(/^www\./, "");
                if (resNorm !== curNorm && !curNorm.endsWith("." + resNorm) && !resNorm.endsWith("." + curNorm) && resNorm !== "local_file") {
                    return;
                }
            }
            if (res.isTabPaused !== undefined) {
                isCurrentTabPaused = !!res.isTabPaused;
            }
            const isExcluded = res.isExcluded !== undefined ? !!res.isExcluded : isDomainExcluded(currentConfig);
            updateExclusionUI(isExcluded);
            const isActive = res.isActive !== undefined ? !!res.isActive : res.enabled !== undefined ? !!res.enabled : !isExcluded && !isCurrentTabPaused;
            updateActiveToggleUI(isActive, false, isExcluded);
            if (res.needsReload !== undefined) {
                updateReloadNoticeUI(res.needsReload && !isActive);
            } else {
                updateReloadNoticeUI(false);
            }
            const count = res.videoCount !== undefined ? Number(res.videoCount) : res.hasVideo ? 1 : 0;
            if (count > 0 || lastKnownVideoCount <= 0) {
                updateVideoPresenceUI(count);
            }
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
    async function toggleSiteExclusion(options) {
        if (!currentHostname && !currentHost) return;
        const clearTabPause = Boolean(options && options.clearTabPause);
        const key = getDomainKey();
        const candidateSet = new Set(getDomainCandidates().map(c => c.toLowerCase()));
        let currentlyExcluded = false;
        let willBeExcluded = false;
        let priorTabPaused = isCurrentTabPaused;
        let priorReloadNeeded = false;
        let aborted = false;
        let finalList = [];
        const saveOk = await savePopupConfig(cfg => {
            currentlyExcluded = isDomainExcluded(cfg);
            willBeExcluded = !currentlyExcluded;
            if (willBeExcluded && !key) {
                aborted = true;
                return cfg;
            }
            priorTabPaused = isCurrentTabPaused;
            priorReloadNeeded = Boolean(domainReloadSub && domainReloadSub.style.display !== "none");
            if (!willBeExcluded && clearTabPause) {
                isCurrentTabPaused = false;
            }
            const wasActive = !currentlyExcluded && !priorTabPaused;
            const willBeActive = !willBeExcluded && !isCurrentTabPaused;
            updateExclusionUI(willBeExcluded);
            if (isTabContentDisconnected) {
                updateActiveToggleUI(false, false, willBeExcluded);
                updateReloadNoticeUI(!willBeExcluded, !willBeExcluded);
            } else {
                updateActiveToggleUI(willBeActive, true, willBeExcluded);
                updateReloadNoticeUI(!willBeActive && (wasActive || priorReloadNeeded));
            }
            let list = Array.from(cfg.excludedDomains || []);
            if (!willBeExcluded) {
                list = list.filter(d => {
                    const norm = String(d).toLowerCase().replace(/^www\./, "");
                    return !candidateSet.has(norm) && !candidateSet.has(String(d).toLowerCase());
                });
            } else {
                const already = list.some(d => {
                    const norm = String(d).toLowerCase().replace(/^www\./, "");
                    return candidateSet.has(norm) || candidateSet.has(String(d).toLowerCase());
                });
                if (!already && key) {
                    list.push(key);
                }
            }
            cfg.excludedDomains = Array.from(new Set(list));
            finalList = cfg.excludedDomains;
            return cfg;
        });
        if (aborted) return;
        if (!saveOk) {
            isCurrentTabPaused = priorTabPaused;
            updateExclusionUI(currentlyExcluded);
            updateActiveToggleUI(!currentlyExcluded && !isCurrentTabPaused, false, currentlyExcluded);
            updateReloadNoticeUI(priorReloadNeeded);
            return;
        }
        if (tab && tab.id) {
            if (!willBeExcluded && clearTabPause) {
                chrome.runtime.sendMessage({
                    type: "setTabPauseState",
                    tabId: tab.id,
                    domain: currentHostname,
                    paused: false
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                });
            }
            chrome.tabs.sendMessage(tab.id, {
                type: "setDomainStatus",
                enabled: !willBeExcluded,
                excludedDomains: finalList,
                clearTabPause: clearTabPause
            }, {
                frameId: 0
            }, res => {
                if (chrome.runtime.lastError || !res) return;
                if (res.isTabPaused !== undefined) {
                    isCurrentTabPaused = !!res.isTabPaused;
                }
                const exc = res.isExcluded !== undefined ? res.isExcluded : willBeExcluded;
                updateExclusionUI(exc);
                if (res.isActive !== undefined) {
                    updateActiveToggleUI(res.isActive, false, exc);
                }
                if (res.needsReload !== undefined) {
                    updateReloadNoticeUI(res.needsReload && !res.isActive);
                }
                if (res.videoCount !== undefined) {
                    updateVideoPresenceUI(res.videoCount);
                }
            });
        }
        showPopupToast(willBeExcluded ? `Excluded ${currentHostname || key}` : `Unexcluded ${currentHostname || key}`);
    }
    let activeToggleSeq = 0;
    let activeToggleStatusTimer = null;
    async function toggleActiveState() {
        if (!tab || !tab.id) return;
        if (isDomainExcluded(currentConfig)) {
            await toggleSiteExclusion({
                clearTabPause: true
            });
            return;
        }
        if (isTabContentDisconnected) {
            return;
        }
        const seq = ++activeToggleSeq;
        if (activeToggleStatusTimer) {
            clearTimeout(activeToggleStatusTimer);
            activeToggleStatusTimer = null;
        }
        const currentlyActive = siteToggleBtn && siteToggleBtn.classList.contains("is-active");
        const willBeActive = !currentlyActive;
        isCurrentTabPaused = !willBeActive;
        updateActiveToggleUI(willBeActive, true, false);
        updateReloadNoticeUI(!willBeActive);
        chrome.runtime.sendMessage({
            type: "setTabPauseState",
            tabId: tab.id,
            domain: currentHostname,
            paused: !willBeActive
        }, () => {
            if (chrome.runtime && chrome.runtime.lastError) {}
            if (seq !== activeToggleSeq) return;
            activeToggleStatusTimer = setTimeout(() => {
                activeToggleStatusTimer = null;
                if (seq !== activeToggleSeq) return;
                chrome.tabs.sendMessage(tab.id, {
                    type: "getDomainStatus",
                    targetDomain: currentHostname
                }, {
                    frameId: 0
                }, res => {
                    if (seq !== activeToggleSeq) return;
                    if (chrome.runtime.lastError || !res) return;
                    if (res.isTabPaused !== undefined) {
                        isCurrentTabPaused = !!res.isTabPaused;
                    }
                    const exc = !!res.isExcluded;
                    updateExclusionUI(exc);
                    updateActiveToggleUI(!!res.isActive, false, exc);
                    updateReloadNoticeUI(!!res.needsReload && !res.isActive);
                    if (res.videoCount !== undefined) {
                        updateVideoPresenceUI(res.videoCount);
                    }
                });
            }, 60);
        });
    }
    if (siteToggleBtn) siteToggleBtn.addEventListener("click", toggleActiveState);
    if (siteStatusBadge) siteStatusBadge.addEventListener("click", () => toggleSiteExclusion());
    const reloadCurrentTab = () => {
        if (tab && tab.id) {
            chrome.tabs.reload(tab.id);
            window.close();
        }
    };
    if (siteReloadBtn) {
        siteReloadBtn.addEventListener("click", reloadCurrentTab);
    }
    document.querySelectorAll(".nav-item-tip").forEach(el => {
        let waveTimer = null;
        el.addEventListener("pointerenter", () => {
            if (el.classList.contains("is-waving")) return;
            el.classList.add("is-waving");
            clearTimeout(waveTimer);
            waveTimer = setTimeout(() => el.classList.remove("is-waving"), 980);
        });
    });
    async function saveSiteSpeed(speedValue, forceCommit = false, raisedMaxSpeed = null) {
        if (!currentHostname && !currentHost) return;
        if (!forceCommit && storageWriteLimiter.getTier() === "stopped") {
            return;
        }
        storageWriteLimiter.recordWrite();
        const key = getDomainKey();
        const isDefault = speedValue === null;
        const candidates = getDomainCandidates();
        const effectiveMax = raisedMaxSpeed !== null ? Math.max(2, Math.min(16, raisedMaxSpeed)) : getPopupMaxSpeed();
        const saveOk = await savePopupConfig(cfg => {
            if (raisedMaxSpeed !== null) {
                cfg.maxSpeed = effectiveMax;
            }
            if (!cfg.siteSpeeds) cfg.siteSpeeds = {};
            if (isDefault) {
                for (const c of candidates) {
                    delete cfg.siteSpeeds[c];
                    delete cfg.siteSpeeds["www." + c];
                }
            } else {
                cfg.siteSpeeds[key] = Math.max(.1, Math.min(effectiveMax, speedValue));
            }
            return cfg;
        });
        if (!saveOk) return;
        lastCommittedSpeed = isDefault ? null : Math.max(.1, Math.min(effectiveMax, Math.round(speedValue * 100) / 100));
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
        let speedPromptActive = false;
        let isCommittingSpeed = false;
        flushPendingSpeedWrite = (syncOnly = false) => {
            const hadTimers = Boolean(speedDebounceTimer || speedHoldFlushTimer);
            if (speedDebounceTimer) {
                clearTimeout(speedDebounceTimer);
                speedDebounceTimer = null;
            }
            if (speedHoldFlushTimer) {
                clearTimeout(speedHoldFlushTimer);
                speedHoldFlushTimer = null;
            }
            if (!currentHostname || speedPromptActive) return null;
            const raw = parseFloat(siteSpeedInput.value);
            if (isNaN(raw) || raw <= 0) return null;
            const rounded = Math.round(raw * 100) / 100;
            const maxSpd = getPopupMaxSpeed();
            if (rounded > maxSpd) return null;
            const speed = Math.max(.1, rounded);
            if (hadTimers || lastCommittedSpeed !== speed) {
                lastCommittedSpeed = speed;
                if (syncOnly) {
                    dispatchLiveSpeed(speed);
                    return {
                        speed: speed
                    };
                }
                saveSiteSpeed(speed, true);
            }
            return null;
        };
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
        const handleSpeedDigitChange = e => {
            if (!currentHostname) return;
            markSpeedInteracting();
            const raw = parseFloat(siteSpeedInput.value);
            if (isNaN(raw) || raw <= 0) return;
            if (raw > 16) {
                siteSpeedInput.value = "16";
            }
            const clampedRaw = parseFloat(siteSpeedInput.value);
            const speed = Math.max(.1, Math.min(16, Math.round(clampedRaw * 100) / 100));
            const maxSpd = getPopupMaxSpeed();
            const isTyping = !!(e && typeof e.inputType === "string" && (e.inputType.startsWith("insert") || e.inputType.startsWith("delete")));
            if (!isTyping) {
                dispatchLiveSpeed(Math.min(maxSpd, speed));
            }
            if (siteSpeedSub) {
                siteSpeedSub.textContent = speed > maxSpd ? `Custom: ${speed.toFixed(2)}x (Max ${maxSpd.toFixed(2)}x)` : `Custom: ${speed.toFixed(2)}x`;
            }
            if (speed > maxSpd) {
                if (speedDebounceTimer) {
                    clearTimeout(speedDebounceTimer);
                    speedDebounceTimer = null;
                }
                if (speedHoldFlushTimer) {
                    clearTimeout(speedHoldFlushTimer);
                    speedHoldFlushTimer = null;
                }
                return;
            }
            const tier = storageWriteLimiter.getTier();
            if (tier === "guard-free" || tier === "guardrail") {
                if (speedDebounceTimer) {
                    clearTimeout(speedDebounceTimer);
                }
                if (speedHoldFlushTimer) {
                    clearTimeout(speedHoldFlushTimer);
                    speedHoldFlushTimer = null;
                }
                const waitMs = isTyping ? 400 : tier === "guardrail" ? 250 : 180;
                speedDebounceTimer = setTimeout(() => {
                    speedDebounceTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteSpeedInput.value);
                    if (isNaN(currentRaw) || currentRaw <= 0) return;
                    const currentSpeed = Math.max(.1, Math.min(getPopupMaxSpeed(), Math.round(currentRaw * 100) / 100));
                    dispatchLiveSpeed(currentSpeed);
                    lastCommittedSpeed = currentSpeed;
                    saveSiteSpeed(currentSpeed);
                }, waitMs);
                return;
            }
            if (tier === "stopped") {
                if (speedHoldFlushTimer) clearTimeout(speedHoldFlushTimer);
                const delay = Math.max(isTyping ? 400 : 0, storageWriteLimiter.getNextAvailableSlotDelay());
                speedHoldFlushTimer = setTimeout(() => {
                    speedHoldFlushTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteSpeedInput.value);
                    if (isNaN(currentRaw) || currentRaw <= 0) return;
                    const currentSpeed = Math.max(.1, Math.min(getPopupMaxSpeed(), Math.round(currentRaw * 100) / 100));
                    dispatchLiveSpeed(currentSpeed);
                    lastCommittedSpeed = currentSpeed;
                    saveSiteSpeed(currentSpeed);
                }, delay);
            }
        };
        const handleSpeedCommit = async () => {
            if (!currentHostname || speedPromptActive || isCommittingSpeed) return;
            isCommittingSpeed = true;
            const hadPendingTimers = Boolean(speedDebounceTimer || speedHoldFlushTimer);
            if (speedDebounceTimer) {
                clearTimeout(speedDebounceTimer);
                speedDebounceTimer = null;
            }
            if (speedHoldFlushTimer) {
                clearTimeout(speedHoldFlushTimer);
                speedHoldFlushTimer = null;
            }
            try {
                markSpeedInteracting();
                const raw = parseFloat(siteSpeedInput.value);
                if (isNaN(raw) || raw <= 0) {
                    await saveSiteSpeed(null, true);
                    updateSiteCustomUI(true);
                    return;
                }
                let speed = Math.max(.1, Math.min(16, Math.round(raw * 100) / 100));
                siteSpeedInput.value = String(Number(speed.toFixed(2)));
                const maxSpd = getPopupMaxSpeed();
                if (speed > maxSpd) {
                    speedPromptActive = true;
                    const targetMax = Math.min(16, speed);
                    const proceed = await promptBoostConfirm(`Setting speed to ${speed.toFixed(2)}x exceeds your Maximum Speed (${maxSpd.toFixed(2)}x). Raise Maximum Speed to ${targetMax.toFixed(2)}x?`, "Raise Maximum Speed?", `Raise to ${targetMax.toFixed(2)}x`);
                    speedPromptActive = false;
                    if (proceed) {
                        currentConfig.maxSpeed = targetMax;
                        siteSpeedInput.value = String(Number(speed.toFixed(2)));
                        lastCommittedSpeed = speed;
                        dispatchLiveSpeed(speed);
                        await saveSiteSpeed(speed, true, targetMax);
                        showPopupToast(`Maximum Speed raised to ${targetMax.toFixed(2)}x`);
                    } else {
                        const prevSiteSpeed = getSiteSpeedForHostname(currentConfig);
                        const defSpd = currentConfig.defaultSpeed !== undefined && currentConfig.defaultSpeed !== null ? Number(currentConfig.defaultSpeed) : 1;
                        const revertSpeed = prevSiteSpeed !== null ? Math.min(maxSpd, prevSiteSpeed) : Math.min(maxSpd, defSpd);
                        siteSpeedInput.value = String(Number(revertSpeed.toFixed(2)));
                        lastCommittedSpeed = Math.round(revertSpeed * 100) / 100;
                        dispatchLiveSpeed(revertSpeed);
                    }
                    updateSiteCustomUI(true);
                    return;
                }
                if (!hadPendingTimers && lastCommittedSpeed === speed) {
                    return;
                }
                lastCommittedSpeed = speed;
                await saveSiteSpeed(speed, true);
                updateSiteCustomUI(true);
            } finally {
                isCommittingSpeed = false;
            }
        };
        siteSpeedInput.addEventListener("input", handleSpeedDigitChange);
        siteSpeedInput.addEventListener("blur", handleSpeedCommit);
        siteSpeedInput.addEventListener("change", handleSpeedCommit);
        siteSpeedInput.addEventListener("keydown", e => {
            if (e.isComposing || e.key === "Process") return;
            if (e.key === "Enter") {
                siteSpeedInput.blur();
            }
        });
    }
    function promptBoostConfirm(message, title = "Enable Volume Boost?", confirmLabel = "Enable Boost") {
        return new Promise(resolve => {
            const modal = document.getElementById("boostConfirmModal");
            const titleEl = document.getElementById("boostConfirmTitle");
            const msgEl = document.getElementById("boostConfirmModalText");
            const confirmBtn = document.getElementById("boostConfirmBtn");
            const cancelBtn = document.getElementById("boostCancelBtn");
            if (!modal || !confirmBtn || !cancelBtn) {
                resolve(confirm(message || "Volume above 100% requires Volume Boost. Enable it?"));
                return;
            }
            if (titleEl) titleEl.textContent = title;
            if (msgEl && message) msgEl.textContent = message;
            confirmBtn.textContent = confirmLabel;
            const previousActiveElement = document.activeElement;
            const bgSiblings = modal.parentElement ? Array.from(modal.parentElement.children).filter(el => el !== modal) : [];
            bgSiblings.forEach(el => {
                if ("inert" in el) el.inert = true;
            });
            modal.setAttribute("aria-hidden", "false");
            modal.style.display = "flex";
            cancelBtn.focus();
            const cleanup = result => {
                modal.style.display = "none";
                modal.setAttribute("aria-hidden", "true");
                bgSiblings.forEach(el => {
                    if ("inert" in el) el.inert = false;
                });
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
        const candidates = getDomainCandidates();
        const isDefault = volumeFraction === null;
        let savedVal = null;
        const saveOk = await savePopupConfig(cfg => {
            if (!cfg.siteVolumes) cfg.siteVolumes = {};
            if (enableBoost) {
                cfg.volumeBoostEnabled = true;
            }
            const isBoost = cfg.volumeBoostEnabled === true;
            const maxFraction = isBoost ? 6 : 1;
            if (isDefault) {
                for (const c of candidates) {
                    delete cfg.siteVolumes[c];
                    delete cfg.siteVolumes["www." + c];
                    if (cfg.siteMuteRules) {
                        delete cfg.siteMuteRules[c];
                        delete cfg.siteMuteRules["www." + c];
                    }
                }
                savedVal = null;
            } else {
                const clamped = Math.max(0, Math.min(maxFraction, volumeFraction));
                cfg.siteVolumes[key] = clamped;
                if (!cfg.siteMuteRules) cfg.siteMuteRules = {};
                if (clamped === 0) {
                    cfg.siteMuteRules[key] = "mute";
                } else {
                    for (const c of candidates) {
                        delete cfg.siteMuteRules[c];
                        delete cfg.siteMuteRules["www." + c];
                    }
                }
                savedVal = clamped;
            }
            return cfg;
        });
        if (!saveOk) return;
        lastCommittedVolume = savedVal === null ? null : Math.round(savedVal * 100);
        updateSiteCustomUI(false);
        if (tab && tab.id) {
            chrome.tabs.sendMessage(tab.id, {
                type: "setSiteVolume",
                volume: savedVal
            }, () => {
                if (chrome.runtime.lastError) {}
            });
        }
    }
    if (siteVolumeInput) {
        let promptActive = false;
        let volumeDebounceTimer = null;
        let volumeHoldFlushTimer = null;
        flushPendingVolumeWrite = (syncOnly = false) => {
            const hadTimers = Boolean(volumeDebounceTimer || volumeHoldFlushTimer);
            if (volumeDebounceTimer) {
                clearTimeout(volumeDebounceTimer);
                volumeDebounceTimer = null;
            }
            if (volumeHoldFlushTimer) {
                clearTimeout(volumeHoldFlushTimer);
                volumeHoldFlushTimer = null;
            }
            if (!currentHostname || promptActive) return null;
            const raw = parseFloat(siteVolumeInput.value);
            if (isNaN(raw) || raw < 0) return null;
            const isBoost = currentConfig.volumeBoostEnabled === true;
            const pct = Math.round(raw);
            if (pct > 100 && !isBoost) return null;
            const maxPct = isBoost ? 600 : 100;
            const currentPct = Math.max(0, Math.min(maxPct, pct));
            if (hadTimers || lastCommittedVolume !== currentPct) {
                lastCommittedVolume = currentPct;
                if (syncOnly) {
                    dispatchLiveVolume(currentPct / 100);
                    return {
                        volume: currentPct / 100
                    };
                }
                saveSiteVolume(currentPct / 100, false, true);
            }
            return null;
        };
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
        const handleVolumeDigitChange = e => {
            if (!currentHostname) return;
            markVolumeInteracting();
            const raw = parseFloat(siteVolumeInput.value);
            if (isNaN(raw) || raw < 0) return;
            if (raw > 600) {
                siteVolumeInput.value = 600;
            }
            const clampedRaw = parseFloat(siteVolumeInput.value);
            const pct = Math.max(0, Math.min(600, Math.round(clampedRaw)));
            const isBoost = currentConfig.volumeBoostEnabled === true;
            const isTyping = !!(e && typeof e.inputType === "string" && (e.inputType.startsWith("insert") || e.inputType.startsWith("delete")));
            if (!isTyping) {
                const liveFrac = isBoost ? pct / 100 : Math.min(1, pct / 100);
                dispatchLiveVolume(liveFrac);
            }
            if (siteVolumeSub) {
                if (pct > 100 && !isBoost) {
                    siteVolumeSub.textContent = `Custom: ${pct}% (Boost required)`;
                } else {
                    siteVolumeSub.textContent = `Custom: ${pct}%${isBoost && pct > 100 ? " (Boost)" : ""}`;
                }
            }
            if (pct > 100 && !isBoost) {
                if (volumeDebounceTimer) {
                    clearTimeout(volumeDebounceTimer);
                    volumeDebounceTimer = null;
                }
                if (volumeHoldFlushTimer) {
                    clearTimeout(volumeHoldFlushTimer);
                    volumeHoldFlushTimer = null;
                }
                return;
            }
            const tier = storageWriteLimiter.getTier();
            if (tier === "guard-free" || tier === "guardrail") {
                if (volumeDebounceTimer) {
                    clearTimeout(volumeDebounceTimer);
                }
                if (volumeHoldFlushTimer) {
                    clearTimeout(volumeHoldFlushTimer);
                    volumeHoldFlushTimer = null;
                }
                const waitMs = isTyping ? 400 : tier === "guardrail" ? 250 : 180;
                volumeDebounceTimer = setTimeout(() => {
                    volumeDebounceTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteVolumeInput.value);
                    if (isNaN(currentRaw) || currentRaw < 0) return;
                    const currentPct = Math.max(0, Math.min(isBoost ? 600 : 100, Math.round(currentRaw)));
                    dispatchLiveVolume(currentPct / 100);
                    lastCommittedVolume = currentPct;
                    saveSiteVolume(currentPct / 100);
                }, waitMs);
                return;
            }
            if (tier === "stopped") {
                if (volumeHoldFlushTimer) clearTimeout(volumeHoldFlushTimer);
                const delay = Math.max(isTyping ? 400 : 0, storageWriteLimiter.getNextAvailableSlotDelay());
                volumeHoldFlushTimer = setTimeout(() => {
                    volumeHoldFlushTimer = null;
                    if (!currentHostname) return;
                    const currentRaw = parseFloat(siteVolumeInput.value);
                    if (isNaN(currentRaw) || currentRaw < 0) return;
                    const currentPct = Math.max(0, Math.min(isBoost ? 600 : 100, Math.round(currentRaw)));
                    dispatchLiveVolume(currentPct / 100);
                    lastCommittedVolume = currentPct;
                    saveSiteVolume(currentPct / 100);
                }, delay);
            }
        };
        const handleVolumeCommit = async () => {
            if (!currentHostname || promptActive || isCommittingVolume) return;
            isCommittingVolume = true;
            const hadPendingTimers = Boolean(volumeDebounceTimer || volumeHoldFlushTimer);
            if (volumeDebounceTimer) {
                clearTimeout(volumeDebounceTimer);
                volumeDebounceTimer = null;
            }
            if (volumeHoldFlushTimer) {
                clearTimeout(volumeHoldFlushTimer);
                volumeHoldFlushTimer = null;
            }
            try {
                markVolumeInteracting();
                const raw = parseFloat(siteVolumeInput.value);
                const defVol = currentConfig.defaultVolume !== undefined && currentConfig.defaultVolume !== null ? currentConfig.defaultVolume : 1;
                const defPct = Math.round(defVol <= 6 ? defVol * 100 : defVol);
                if (isNaN(raw) || raw < 0) {
                    await saveSiteVolume(null, false, true);
                    updateSiteCustomUI(true);
                    return;
                }
                const pct = Math.max(0, Math.min(600, Math.round(raw)));
                const isBoost = currentConfig.volumeBoostEnabled === true;
                if (pct > 100 && !isBoost) {
                    promptActive = true;
                    const proceed = await promptBoostConfirm("Volume rules above 100% require Volume Boost. Enable it?");
                    promptActive = false;
                    if (proceed) {
                        currentConfig.volumeBoostEnabled = true;
                        siteVolumeInput.value = pct;
                        lastCommittedVolume = pct;
                        dispatchLiveVolume(pct / 100);
                        await saveSiteVolume(pct / 100, true, true);
                        showPopupToast(`Volume Boost enabled (${pct}%)`);
                    } else {
                        const prevSiteVol = getSiteVolumeForHostname(currentConfig);
                        const prevMuteRule = getSiteMuteRuleForHostname(currentConfig);
                        const wasMuted = prevSiteVol !== null && prevSiteVol === 0 || prevMuteRule === "mute" || prevMuteRule === "muted";
                        const revertPct = wasMuted ? 0 : prevSiteVol !== null ? Math.min(100, Math.round(prevSiteVol * 100)) : Math.min(100, defPct);
                        siteVolumeInput.value = String(revertPct);
                        lastCommittedVolume = revertPct;
                        dispatchLiveVolume(revertPct / 100);
                    }
                } else {
                    const maxPct = isBoost ? 600 : 100;
                    const finalPct = Math.max(0, Math.min(maxPct, pct));
                    siteVolumeInput.value = finalPct;
                    if (!hadPendingTimers && lastCommittedVolume === finalPct) {
                        return;
                    }
                    lastCommittedVolume = finalPct;
                    await saveSiteVolume(finalPct / 100, false, true);
                }
                updateSiteCustomUI(true);
            } finally {
                isCommittingVolume = false;
            }
        };
        siteVolumeInput.addEventListener("input", handleVolumeDigitChange);
        siteVolumeInput.addEventListener("blur", handleVolumeCommit);
        siteVolumeInput.addEventListener("change", handleVolumeCommit);
        siteVolumeInput.addEventListener("keydown", e => {
            if (e.isComposing || e.key === "Process") return;
            if (e.key === "Enter") {
                siteVolumeInput.blur();
            }
        });
    }
    if (siteLoopSelect) {
        siteLoopSelect.addEventListener("change", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const val = siteLoopSelect.value;
            const candidates = getDomainCandidates();
            const saveOk = await savePopupConfig(cfg => {
                if (!cfg.siteLoopRules) cfg.siteLoopRules = {};
                if (val === "none") {
                    for (const c of candidates) {
                        delete cfg.siteLoopRules[c];
                        delete cfg.siteLoopRules["www." + c];
                    }
                } else {
                    cfg.siteLoopRules[key] = val;
                }
                return cfg;
            });
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (sitePlaySelect) {
        sitePlaySelect.addEventListener("change", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const val = sitePlaySelect.value;
            const candidates = getDomainCandidates();
            const saveOk = await savePopupConfig(cfg => {
                if (!cfg.sitePlayRules) cfg.sitePlayRules = {};
                if (val === "none") {
                    for (const c of candidates) {
                        delete cfg.sitePlayRules[c];
                        delete cfg.sitePlayRules["www." + c];
                    }
                } else {
                    cfg.sitePlayRules[key] = val;
                }
                return cfg;
            });
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (siteProgressBarBtn) {
        siteProgressBarBtn.addEventListener("click", async () => {
            if (!currentHostname && !currentHost) return;
            const key = getDomainKey();
            const candidates = getDomainCandidates();
            const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
            const saveOk = await savePopupConfig(cfg => {
                const currentlyOn = isDomainProgressBarForced(cfg);
                const list = Array.isArray(cfg.siteControlsRules) ? cfg.siteControlsRules.slice() : [];
                if (currentlyOn) {
                    cfg.siteControlsRules = list.filter(d => {
                        const norm = String(d).toLowerCase().replace(/^www\./, "");
                        return !candidateSet.has(norm) && !candidateSet.has(String(d).toLowerCase());
                    });
                } else {
                    if (!list.some(d => String(d).toLowerCase().replace(/^www\./, "") === key)) {
                        list.push(key);
                    }
                    cfg.siteControlsRules = list;
                }
                return cfg;
            });
            if (!saveOk) return;
            updateSiteCustomUI(false);
        });
    }
    if (clearAllSiteRulesBtn) {
        clearAllSiteRulesBtn.addEventListener("click", async () => {
            if (!currentHostname && !currentHost) return;
            const candidates = getDomainCandidates();
            const candidateSet = new Set(candidates.map(c => c.toLowerCase()));
            const saveOk = await savePopupConfig(cfg => {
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
                if (Array.isArray(cfg.siteControlsRules)) {
                    cfg.siteControlsRules = cfg.siteControlsRules.filter(d => {
                        const norm = String(d).toLowerCase().replace(/^www\./, "");
                        return !candidateSet.has(norm) && !candidateSet.has(String(d).toLowerCase());
                    });
                }
                return cfg;
            });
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
            let closed = false;
            const closeOnce = () => {
                if (!closed) {
                    closed = true;
                    window.close();
                }
            };
            try {
                chrome.runtime.sendMessage({
                    type: "openSettingsPage"
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                    closeOnce();
                });
            } catch (_) {}
            setTimeout(closeOnce, 150);
        });
    }
    if (openTipBtn) {
        openTipBtn.addEventListener("click", () => {
            let closed = false;
            const closeOnce = () => {
                if (!closed) {
                    closed = true;
                    window.close();
                }
            };
            try {
                chrome.runtime.sendMessage({
                    type: "openTipPage"
                }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {}
                    closeOnce();
                });
            } catch (_) {}
            setTimeout(closeOnce, 150);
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
        const csMeta = document.querySelector('meta[name="color-scheme"]');
        if (csMeta) csMeta.setAttribute("content", resolved === "light" ? "light" : "dark");
        try {
            localStorage.setItem("gvc_ui_theme", effective);
        } catch (e) {}
        applyActiveTheme(currentConfig);
    }
    applyUITheme(currentConfig.uiTheme || "auto");
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener("click", async () => {
            const currentResolved = document.documentElement.getAttribute("data-theme") || "dark";
            const nextTheme = currentResolved === "dark" ? "light" : "dark";
            applyUITheme(nextTheme);
            await savePopupConfig(cfg => {
                cfg.uiTheme = nextTheme;
                return cfg;
            });
        });
    }
    if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
            if (!currentConfig.uiTheme || currentConfig.uiTheme === "auto") {
                applyUITheme("auto");
            }
        });
    }
    const flushPendingPopupWrites = () => {
        const pendingSpeed = typeof flushPendingSpeedWrite === "function" ? flushPendingSpeedWrite(true) : null;
        const pendingVolume = typeof flushPendingVolumeWrite === "function" ? flushPendingVolumeWrite(true) : null;
        if ((pendingSpeed || pendingVolume) && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
            const key = getDomainKey();
            if (key) {
                try {
                    chrome.runtime.sendMessage({
                        type: "flushPopupSiteRules",
                        key: key,
                        candidates: getDomainCandidates(),
                        speed: pendingSpeed ? pendingSpeed.speed : undefined,
                        volume: pendingVolume ? pendingVolume.volume : undefined
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (_) {}
            }
        }
    };
    window.addEventListener("pagehide", flushPendingPopupWrites);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            flushPendingPopupWrites();
        }
    });
    let popupStorageChangeSeq = 0;
    chrome.storage.onChanged.addListener(async (changes, area) => {
        if (area === "sync" || area === "local") {
            if (changes.config) {
                const seq = ++popupStorageChangeSeq;
                const freshConfig = await getStoredConfig();
                if (seq !== popupStorageChangeSeq) return;
                if (!freshConfig || Object.keys(freshConfig).length === 0) {
                    if (!changes.config.newValue) return;
                }
                const prevBoost = currentConfig.volumeBoostEnabled === true;
                currentConfig = {
                    ...freshConfig
                };
                const newBoost = currentConfig.volumeBoostEnabled === true;
                if (currentConfig.uiTheme !== undefined) {
                    applyUITheme(currentConfig.uiTheme);
                } else {
                    applyActiveTheme(currentConfig);
                }
                const isNowExcluded = isDomainExcluded(currentConfig);
                updateExclusionUI(isNowExcluded);
                updateActiveToggleUI(!isNowExcluded && !isCurrentTabPaused && !isTabContentDisconnected, false, isNowExcluded);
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
        const popupUpdateBanner = document.getElementById("popupUpdateBanner");
        const popupUpdateVersion = document.getElementById("popupUpdateVersion");
        const applyPopupUpdateBtn = document.getElementById("applyPopupUpdateBtn");
        const dismissPopupUpdateBtn = document.getElementById("dismissPopupUpdateBtn");
        let activePendingVersion = "";
        if (popupUpdateVersion) {
            let popupVerWaveTimer = null;
            popupUpdateVersion.addEventListener("pointerenter", () => {
                if (popupUpdateVersion.classList.contains("is-waving")) return;
                popupUpdateVersion.classList.add("is-waving");
                clearTimeout(popupVerWaveTimer);
                popupVerWaveTimer = setTimeout(() => popupUpdateVersion.classList.remove("is-waving"), 980);
            });
        }
        function showPopupUpdateBanner(ver) {
            if (!popupUpdateBanner || !ver) return;
            activePendingVersion = ver;
            if (popupUpdateVersion) {
                popupUpdateVersion.textContent = ver.startsWith("v") ? ver : `v${ver}`;
            }
            popupUpdateBanner.style.display = "flex";
        }
        if (applyPopupUpdateBtn) {
            applyPopupUpdateBtn.addEventListener("click", () => {
                applyPopupUpdateBtn.classList.remove("is-spinning-once");
                void applyPopupUpdateBtn.offsetWidth;
                applyPopupUpdateBtn.classList.add("is-spinning-once");
                try {
                    if (chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
                        chrome.runtime.sendMessage({
                            type: "applyPendingUpdate"
                        }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) {
                                try {
                                    chrome.runtime.reload();
                                } catch (_) {}
                            }
                        });
                    } else if (chrome.runtime && typeof chrome.runtime.reload === "function") {
                        chrome.runtime.reload();
                    }
                } catch (e) {}
            });
        }
        if (dismissPopupUpdateBtn) {
            dismissPopupUpdateBtn.addEventListener("click", () => {
                if (popupUpdateBanner) popupUpdateBanner.style.display = "none";
                try {
                    if (chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
                        chrome.runtime.sendMessage({
                            type: "dismissPendingUpdate",
                            version: activePendingVersion
                        }, () => {
                            if (chrome.runtime && chrome.runtime.lastError) {}
                        });
                    }
                } catch (e) {}
            });
        }
        try {
            if (chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
                chrome.runtime.sendMessage({
                    type: "getPendingUpdate"
                }, res => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    if (res && res.version && res.version !== res.dismissedVersion) {
                        showPopupUpdateBanner(res.version);
                    }
                });
            }
        } catch (e) {}
        function setupChromeUpdateCheck(btn) {
            const isUpdateSupported = typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.requestUpdateCheck === "function";
            if (!isUpdateSupported) {
                btn.style.display = "none";
            } else {
                let isChecking = false;
                btn.addEventListener("click", e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isChecking) return;
                    isChecking = true;
                    btn.classList.add("is-checking");
                    btn.title = "Checking for updates...";
                    chrome.runtime.requestUpdateCheck((status, details) => {
                        const checkErr = chrome.runtime && chrome.runtime.lastError;
                        setTimeout(() => {
                            isChecking = false;
                            btn.classList.remove("is-checking");
                            if (checkErr) {
                                btn.title = "Check for updates";
                                showPopupToast("Could not check for updates right now.", true);
                                return;
                            }
                            if (status === "update_available") {
                                const rawVer = details && details.version ? String(details.version) : "";
                                const newVer = rawVer ? `v${rawVer}` : "new version";
                                btn.title = `Update ${newVer} found!`;
                                showPopupUpdateBanner(rawVer || "new");
                                showPopupToast(`Update ${newVer} ready!`);
                            } else if (status === "no_update") {
                                btn.title = "You're on the latest version";
                                showPopupToast("You're on the latest version!");
                                setTimeout(() => {
                                    btn.title = "Check for updates";
                                }, 2800);
                            } else if (status === "throttled") {
                                btn.title = "Update check throttled";
                                showPopupToast("Update check throttled. Try again later.");
                                setTimeout(() => {
                                    btn.title = "Check for updates";
                                }, 2800);
                            } else {
                                btn.title = "Check for updates";
                                showPopupToast(`Update status: ${status}`);
                            }
                        }, 650);
                    });
                });
            }
        }
        if (checkUpdateBtn) {
            setupChromeUpdateCheck(checkUpdateBtn);
        }
    } catch (e) {}
    const popupTitleEl = document.querySelector(".title-group h1");
    if (popupTitleEl) {
        let isPopupTitleHovered = false;
        popupTitleEl.addEventListener("mouseenter", () => {
            isPopupTitleHovered = true;
            popupTitleEl.classList.add("is-wave-active");
        });
        popupTitleEl.addEventListener("mouseleave", () => {
            isPopupTitleHovered = false;
        });
        popupTitleEl.addEventListener("animationiteration", () => {
            if (!isPopupTitleHovered) {
                popupTitleEl.classList.remove("is-wave-active");
            }
        });
        requestAnimationFrame(() => {
            popupTitleEl.classList.add("is-wave-active");
        });
    }
});
