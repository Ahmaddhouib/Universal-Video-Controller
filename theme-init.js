(function() {
    try {
        const THEME_ALPHAS = [ .06, .08, .1, .12, .14, .15, .16, .18, .2, .22, .24, .25, .28, .3, .32, .35, .4, .45, .5, .6 ];
        const THEME_PRESETS_LIGHT_EARLY = {
            cyberNeon: "#0284c7",
            deepAmethyst: "#7c3aed",
            emeraldWave: "#059669",
            goldenSunset: "#b45309",
            sunsetBlaze: "#b45309",
            monochrome: "#52525b"
        };
        const THEME_STATE_PRESETS_LIGHT_EARLY = {
            cyberNeon: "#7c3aed",
            deepAmethyst: "#be185d",
            emeraldWave: "#b45309",
            goldenSunset: "#e11d48",
            sunsetBlaze: "#e11d48",
            monochrome: "#0f172a"
        };
        function hexToRgbaEarly(hex, alpha) {
            if (!hex || typeof hex !== "string") return "rgba(56, 189, 248, " + alpha + ")";
            const clean = hex.replace("#", "");
            if (clean.length === 3) {
                const r = parseInt(clean[0] + clean[0], 16);
                const g = parseInt(clean[1] + clean[1], 16);
                const b = parseInt(clean[2] + clean[2], 16);
                return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
            } else if (clean.length === 6) {
                const r = parseInt(clean.substring(0, 2), 16);
                const g = parseInt(clean.substring(2, 4), 16);
                const b = parseInt(clean.substring(4, 6), 16);
                return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
            }
            return "rgba(56, 189, 248, " + alpha + ")";
        }
        function setAccentCssVarsEarly(activeCol, stateCol) {
            if (!activeCol) return;
            document.documentElement.style.setProperty("--accent-cyan", activeCol);
            {
                const isLightEarly = document.documentElement.getAttribute("data-theme") === "light";
                let cleanHex = String(activeCol || "").replace("#", "").trim();
                if (cleanHex.length === 3) cleanHex = cleanHex.split("").map(c => c + c).join("");
                let glintCol = isLightEarly ? "#334155" : "#ffffff";
                if (cleanHex.length === 6) {
                    const cr = parseInt(cleanHex.slice(0, 2), 16);
                    const cg = parseInt(cleanHex.slice(2, 4), 16);
                    const cb = parseInt(cleanHex.slice(4, 6), 16);
                    if (!Number.isNaN(cr) && !Number.isNaN(cg) && !Number.isNaN(cb)) {
                        const lum = (.299 * cr + .587 * cg + .114 * cb) / 255;
                        const defaultGlintLum = isLightEarly ? .25 : 1;
                        if (Math.abs(lum - defaultGlintLum) < .35) {
                            glintCol = lum >= .5 ? "color-mix(in srgb, #" + cleanHex + " 35%, #0f172a)" : "color-mix(in srgb, #" + cleanHex + " 30%, #ffffff)";
                        }
                    }
                }
                document.documentElement.style.setProperty("--title-wave-glint", glintCol);
            }
            document.documentElement.style.setProperty("--border-focus", hexToRgbaEarly(activeCol, .4));
            document.documentElement.style.setProperty("--theme-active-glow", hexToRgbaEarly(activeCol, .35));
            document.documentElement.style.setProperty("--theme-active-color", activeCol);
            if (stateCol) {
                document.documentElement.style.setProperty("--theme-state-color", stateCol);
            }
            THEME_ALPHAS.forEach(a => {
                const key = "--theme-accent-" + Math.round(a * 100).toString().padStart(2, "0");
                document.documentElement.style.setProperty(key, hexToRgbaEarly(activeCol, a));
            });
        }
        const saved = localStorage.getItem("gvc_ui_theme");
        const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
        let initial = "dark";
        if (saved === "light" || saved === "dark") {
            initial = saved;
        } else {
            initial = prefersLight ? "light" : "dark";
        }
        document.documentElement.setAttribute("data-theme", initial);
        const csMeta = document.querySelector('meta[name="color-scheme"]');
        if (csMeta) csMeta.setAttribute("content", initial === "light" ? "light" : "dark");
        const savedActiveColor = localStorage.getItem("gvc_active_color");
        const savedStateColor = localStorage.getItem("gvc_state_color") || "#a855f7";
        const savedThemeName = localStorage.getItem("gvc_theme_name") || "monochrome";
        if (initial === "light" && THEME_PRESETS_LIGHT_EARLY[savedThemeName]) {
            setAccentCssVarsEarly(THEME_PRESETS_LIGHT_EARLY[savedThemeName], THEME_STATE_PRESETS_LIGHT_EARLY[savedThemeName] || "#7c3aed");
        } else if (savedActiveColor) {
            setAccentCssVarsEarly(savedActiveColor, savedStateColor);
        }
        const pathname = typeof window !== "undefined" && window.location && window.location.pathname || "";
        const isSettings = pathname.includes("settings.html");
        const isPopup = !isSettings;
        if (isSettings) {
            if (localStorage.getItem("gvc_dismissed_settings_reload_tip") === "true") {
                document.documentElement.classList.add("hide-settings-reload-tip");
            }
            if (localStorage.getItem("gvc_dismissed_auto_scroll_rules_tip") === "true") {
                document.documentElement.classList.add("hide-auto-scroll-rules-tip");
            }
            if (localStorage.getItem("gvc_dismissed_review_banner") === "true" || localStorage.getItem("gvc_dismissed_settings_review") === "true") {
                document.documentElement.classList.add("hide-settings-review-banner");
            }
        } else if (isPopup) {
            if (localStorage.getItem("gvc_dismissed_review_banner") === "true" || localStorage.getItem("gvc_dismissed_popup_review") === "true") {
                document.documentElement.classList.add("hide-popup-review-banner");
            }
        }
        if (typeof chrome !== "undefined" && chrome.storage) {
            const keys = [ "config", "dismissedPopupReloadTip", "dismissedSettingsReloadTip", "dismissedReviewBanner", "dismissedPopupReview", "dismissedSettingsReview" ];
            const getStorageData = area => new Promise(resolve => {
                if (!chrome.storage[area] || typeof chrome.storage[area].get !== "function") {
                    resolve({});
                    return;
                }
                try {
                    chrome.storage[area].get(keys, res => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            resolve({});
                        } else {
                            resolve(res || {});
                        }
                    });
                } catch (e) {
                    resolve({});
                }
            });
            Promise.all([ getStorageData("sync"), getStorageData("local") ]).then(([syncData, localData]) => {
                if (document.documentElement.dataset.themeInitDone === "true") {
                    return;
                }
                const syncCfg = syncData && syncData.config || {};
                const localCfg = localData && localData.config || {};
                const cfg = {
                    ...syncCfg,
                    ...localCfg
                };
                const data = {
                    ...syncData,
                    ...localData,
                    config: cfg
                };
                const t = cfg.uiTheme || "auto";
                const curPrefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
                const resolved = t === "auto" ? curPrefersLight ? "light" : "dark" : t;
                document.documentElement.setAttribute("data-theme", resolved);
                try {
                    localStorage.setItem("gvc_ui_theme", t);
                } catch (e) {}
                const THEME_PRESETS_EARLY = {
                    cyberNeon: "#38bdf8",
                    deepAmethyst: "#c084fc",
                    emeraldWave: "#34d399",
                    goldenSunset: "#facc15",
                    sunsetBlaze: "#facc15",
                    monochrome: "#e8e8e8"
                };
                const THEME_STATE_PRESETS_EARLY = {
                    cyberNeon: "#a855f7",
                    deepAmethyst: "#ec4899",
                    emeraldWave: "#facc15",
                    goldenSunset: "#f43f5e",
                    sunsetBlaze: "#f43f5e",
                    monochrome: "#ffffff"
                };
                const thKey = cfg.theme || "monochrome";
                document.documentElement.setAttribute("data-theme-preset", thKey);
                let col = resolved === "light" ? THEME_PRESETS_LIGHT_EARLY[thKey] || cfg.activeColor || "#0284c7" : THEME_PRESETS_EARLY[thKey] || cfg.activeColor || "#38bdf8";
                let sCol = resolved === "light" ? THEME_STATE_PRESETS_LIGHT_EARLY[thKey] || cfg.activeStateColor || "#7c3aed" : THEME_STATE_PRESETS_EARLY[thKey] || cfg.activeStateColor || "#a855f7";
                setAccentCssVarsEarly(col, sCol);
                document.documentElement.dataset.themeInitDone = "true";
                try {
                    localStorage.setItem("gvc_active_color", col);
                    localStorage.setItem("gvc_state_color", sCol);
                    localStorage.setItem("gvc_theme_name", thKey);
                } catch (e) {}
                if (cfg.dismissedPopupReloadTip || data && data.dismissedPopupReloadTip) {
                    try {
                        localStorage.setItem("gvc_dismissed_popup_reload_tip", "true");
                    } catch (e) {}
                }
                if (cfg.dismissedSettingsReloadTip || data && data.dismissedSettingsReloadTip) {
                    if (isSettings) {
                        document.documentElement.classList.add("hide-settings-reload-tip");
                    }
                    try {
                        localStorage.setItem("gvc_dismissed_settings_reload_tip", "true");
                    } catch (e) {}
                }
                if (cfg.dismissedReviewBanner || cfg.dismissedSettingsReview || data && (data.dismissedReviewBanner || data.dismissedSettingsReview)) {
                    if (isSettings) {
                        document.documentElement.classList.add("hide-settings-review-banner");
                    }
                    try {
                        localStorage.setItem("gvc_dismissed_review_banner", "true");
                        localStorage.setItem("gvc_dismissed_settings_review", "true");
                    } catch (e) {}
                }
                if (cfg.dismissedReviewBanner || cfg.dismissedPopupReview || data && (data.dismissedReviewBanner || data.dismissedPopupReview)) {
                    if (isPopup) {
                        document.documentElement.classList.add("hide-popup-review-banner");
                    }
                    try {
                        localStorage.setItem("gvc_dismissed_review_banner", "true");
                        localStorage.setItem("gvc_dismissed_popup_review", "true");
                    } catch (e) {}
                }
            });
        }
    } catch (e) {}
})();
