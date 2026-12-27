document.addEventListener("DOMContentLoaded", async () => {
    const {THEME_PRESETS: THEME_PRESETS, THEME_LIGHT_PRESETS: THEME_LIGHT_PRESETS, THEME_ALPHAS: THEME_ALPHAS, LAYOUT_PRESETS: LAYOUT_PRESETS} = globalThis.__GVC_SHARED__;
    function clampNumber(val, min, max, defaultVal, isInteger = false) {
        if (val === null || val === undefined || val === "") return defaultVal;
        const num = isInteger ? parseInt(val, 10) : parseFloat(val);
        if (!Number.isFinite(num) || isNaN(num)) return defaultVal;
        return Math.max(min, Math.min(max, num));
    }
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
    function applyActiveTheme(themeKey) {
        const isLight = document.documentElement.getAttribute("data-theme") === "light";
        const safeHex = (val, fallback) => typeof val === "string" && /^#[0-9a-f]{3,8}$/i.test(val.trim()) ? val.trim() : fallback;
        const defaultActiveCol = isLight ? "#0284c7" : "#38bdf8";
        const defaultStateCol = isLight ? "#7c3aed" : "#a855f7";
        let activeCol = defaultActiveCol;
        let stateCol = defaultStateCol;
        if (themeKey === "custom") {
            const colInput = document.getElementById("activeColor");
            const stInput = document.getElementById("activeStateColor");
            activeCol = safeHex(colInput && colInput.value || typeof currentConfig !== "undefined" && currentConfig && currentConfig.activeColor, defaultActiveCol);
            stateCol = safeHex(stInput && stInput.value || typeof currentConfig !== "undefined" && currentConfig && currentConfig.activeStateColor, defaultStateCol);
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
    const ACTIONS = [ {
        id: "togglePlay",
        title: "Play / Pause",
        desc: "Toggle video playback or hold Space for hold speed"
    }, {
        id: "pauseAllVideos",
        title: "Pause All",
        desc: "Pause every playing video across active tabs (ignored on excluded sites)"
    }, {
        id: "speedUp",
        title: "Speed Up",
        desc: "Increase playback speed by jump step"
    }, {
        id: "speedDown",
        title: "Speed Down",
        desc: "Decrease playback speed by jump step"
    }, {
        id: "resetSpeed",
        title: "Reset Speed",
        desc: "Return playback speed to 1.00x"
    }, {
        id: "volumeUp",
        title: "Volume Up",
        desc: "Increase volume by jump step"
    }, {
        id: "volumeDown",
        title: "Volume Down",
        desc: "Decrease volume by jump step"
    }, {
        id: "toggleMute",
        title: "Toggle Mute",
        desc: "Mute or unmute video"
    }, {
        id: "muteAllVideos",
        title: "Mute All",
        desc: "Mute every unmuted video across active tabs (ignored on excluded sites)"
    }, {
        id: "toggleFavoriteSpeed",
        title: "Toggle Speed Preset 1",
        desc: "Jump to speed preset 1"
    }, {
        id: "toggleSuperSpeed",
        title: "Toggle Speed Preset 2",
        desc: "Jump to speed preset 2"
    }, {
        id: "toggleRepeat",
        title: "Toggle Loop",
        desc: "Repeat current video continuously"
    }, {
        id: "shortSkipForward",
        title: "Short Skip Forward",
        desc: "Jump forward by short skip duration"
    }, {
        id: "shortSkipBackward",
        title: "Short Skip Backward",
        desc: "Rewind by short skip duration"
    }, {
        id: "longSkipForward",
        title: "Long Skip Forward",
        desc: "Jump forward by long skip duration"
    }, {
        id: "longSkipBackward",
        title: "Long Skip Backward",
        desc: "Rewind by long skip duration"
    }, {
        id: "nextVideo",
        title: "Next Video",
        desc: "Jump to next video or playlist track"
    }, {
        id: "prevVideo",
        title: "Previous Video",
        desc: "Jump to previous video or playlist track"
    }, {
        id: "frameBackward",
        title: "Frame Backward",
        desc: "Step back 1 frame"
    }, {
        id: "frameForward",
        title: "Frame Forward",
        desc: "Step forward 1 frame"
    }, {
        id: "popoutVideo",
        title: "Picture-in-Picture",
        desc: "Float video in a native Picture-in-Picture window"
    }, {
        id: "forceFullscreen",
        title: "Force Fullscreen",
        desc: "Fullscreen any video",
        labs: true
    }, {
        id: "toggleVisibility",
        title: "Show / Hide Video Controls",
        desc: "Show or hide floating Video Controls"
    }, {
        id: "toggleVideoControls",
        title: "Show / Hide Video Progress Bar",
        desc: "Show or hide floating progress bar"
    }, {
        id: "toggleCleanView",
        title: "Clean Video Mode",
        desc: "Hide all overlays, native controls, and subtitles (optional) from the video",
        labs: true
    }, {
        id: "toggleMirror",
        title: "Mirror Video",
        desc: "Flip the video horizontally (left to right)"
    }, {
        id: "toggleFill",
        title: "Fill Video",
        desc: "Cycle video fit mode: Normal → Stretch (Fill) → Cover (Crop)"
    }, {
        id: "toggleDeactivate",
        title: "Deactivate Extension",
        desc: "Pause or resume extension on current tab (for this site)"
    } ];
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
    function getKeyboardMapRows(layout) {
        const isISO = layout === "azerty" || layout === "qwertz";
        const row1 = [ {
            code: "Backquote",
            span: 4
        }, {
            code: "Digit1",
            span: 4
        }, {
            code: "Digit2",
            span: 4
        }, {
            code: "Digit3",
            span: 4
        }, {
            code: "Digit4",
            span: 4
        }, {
            code: "Digit5",
            span: 4
        }, {
            code: "Digit6",
            span: 4
        }, {
            code: "Digit7",
            span: 4
        }, {
            code: "Digit8",
            span: 4
        }, {
            code: "Digit9",
            span: 4
        }, {
            code: "Digit0",
            span: 4
        }, {
            code: "Minus",
            span: 4
        }, {
            code: "Equal",
            span: 4
        }, {
            code: "Backspace",
            label: "⌫",
            span: 8,
            mod: true
        } ];
        const row2 = isISO ? [ {
            code: "Tab",
            label: "Tab",
            span: 6,
            mod: true
        }, {
            code: "KeyQ",
            span: 4
        }, {
            code: "KeyW",
            span: 4
        }, {
            code: "KeyE",
            span: 4
        }, {
            code: "KeyR",
            span: 4
        }, {
            code: "KeyT",
            span: 4
        }, {
            code: "KeyY",
            span: 4
        }, {
            code: "KeyU",
            span: 4
        }, {
            code: "KeyI",
            span: 4
        }, {
            code: "KeyO",
            span: 4
        }, {
            code: "KeyP",
            span: 4
        }, {
            code: "BracketLeft",
            span: 4
        }, {
            code: "BracketRight",
            span: 4
        }, {
            code: "Enter",
            label: "↵",
            isoEnter: true,
            mod: true
        } ] : [ {
            code: "Tab",
            label: "Tab",
            span: 6,
            mod: true
        }, {
            code: "KeyQ",
            span: 4
        }, {
            code: "KeyW",
            span: 4
        }, {
            code: "KeyE",
            span: 4
        }, {
            code: "KeyR",
            span: 4
        }, {
            code: "KeyT",
            span: 4
        }, {
            code: "KeyY",
            span: 4
        }, {
            code: "KeyU",
            span: 4
        }, {
            code: "KeyI",
            span: 4
        }, {
            code: "KeyO",
            span: 4
        }, {
            code: "KeyP",
            span: 4
        }, {
            code: "BracketLeft",
            span: 4
        }, {
            code: "BracketRight",
            span: 4
        }, {
            code: "Backslash",
            span: 6
        } ];
        const row3 = isISO ? [ {
            code: "CapsLock",
            label: "Caps",
            span: 8,
            mod: true
        }, {
            code: "KeyA",
            span: 4
        }, {
            code: "KeyS",
            span: 4
        }, {
            code: "KeyD",
            span: 4
        }, {
            code: "KeyF",
            span: 4
        }, {
            code: "KeyG",
            span: 4
        }, {
            code: "KeyH",
            span: 4
        }, {
            code: "KeyJ",
            span: 4
        }, {
            code: "KeyK",
            span: 4
        }, {
            code: "KeyL",
            span: 4
        }, {
            code: "Semicolon",
            span: 4
        }, {
            code: "Quote",
            span: 4
        }, {
            code: "Backslash",
            span: 4,
            colStart: 53,
            row: 3
        } ] : [ {
            code: "CapsLock",
            label: "Caps",
            span: 7,
            mod: true
        }, {
            code: "KeyA",
            span: 4
        }, {
            code: "KeyS",
            span: 4
        }, {
            code: "KeyD",
            span: 4
        }, {
            code: "KeyF",
            span: 4
        }, {
            code: "KeyG",
            span: 4
        }, {
            code: "KeyH",
            span: 4
        }, {
            code: "KeyJ",
            span: 4
        }, {
            code: "KeyK",
            span: 4
        }, {
            code: "KeyL",
            span: 4
        }, {
            code: "Semicolon",
            span: 4
        }, {
            code: "Quote",
            span: 4
        }, {
            code: "Enter",
            label: "↵",
            span: 9,
            mod: true
        } ];
        const row4 = [ {
            code: "ShiftLeft",
            label: "⇧ Shift",
            span: 8,
            mod: true
        }, {
            code: "KeyZ",
            span: 4
        }, {
            code: "KeyX",
            span: 4
        }, {
            code: "KeyC",
            span: 4
        }, {
            code: "KeyV",
            span: 4
        }, {
            code: "KeyB",
            span: 4
        }, {
            code: "KeyN",
            span: 4
        }, {
            code: "KeyM",
            span: 4
        }, {
            code: "Comma",
            span: 4
        }, {
            code: "Period",
            span: 4
        }, {
            code: "Slash",
            span: 4
        }, {
            code: "ShiftRight",
            label: "⇧ Shift",
            span: 12,
            mod: true
        } ];
        const isMacOS = navigator.userAgentData && /mac/i.test(navigator.userAgentData.platform || "") || /Mac|iPhone|iPad|iPod/i.test(navigator.platform || "") || /Macintosh|Mac OS X/i.test(navigator.userAgent || "");
        const row5 = isMacOS ? [ {
            code: "ControlLeft",
            label: "⌃",
            span: 4,
            mod: true
        }, {
            code: "AltLeft",
            label: "⌥",
            span: 4,
            mod: true
        }, {
            code: "MetaLeft",
            label: "⌘",
            span: 6,
            mod: true
        }, {
            code: "Space",
            label: "Space",
            span: 24
        }, {
            code: "MetaRight",
            label: "⌘",
            span: 6,
            mod: true
        }, {
            code: "AltRight",
            label: "⌥",
            span: 4,
            mod: true
        }, {
            code: "ArrowLeft",
            label: "←",
            span: 4
        }, {
            stack: [ {
                code: "ArrowUp",
                label: "↑"
            }, {
                code: "ArrowDown",
                label: "↓"
            } ],
            span: 4
        }, {
            code: "ArrowRight",
            label: "→",
            span: 4
        } ] : [ {
            code: "ControlLeft",
            label: "Ctrl",
            span: 6,
            mod: true
        }, {
            code: "AltLeft",
            label: "Alt",
            span: 6,
            mod: true
        }, {
            code: "Space",
            label: "Space",
            span: 30
        }, {
            code: "AltRight",
            label: "Alt",
            span: 6,
            mod: true
        }, {
            code: "ArrowLeft",
            label: "←",
            span: 4
        }, {
            stack: [ {
                code: "ArrowUp",
                label: "↑"
            }, {
                code: "ArrowDown",
                label: "↓"
            } ],
            span: 4
        }, {
            code: "ArrowRight",
            label: "→",
            span: 4
        } ];
        return [ row1, row2, row3, row4, row5 ];
    }
    const RESERVED_CODES = [ "Escape", "Tab", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "ShiftLeft", "ShiftRight", "CapsLock", "MediaTrackPrevious", "MediaTrackNext", "MediaPlayPause", "MediaStop", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12" ];
    const CONTROLS_META = {
        loop: {
            id: "loop",
            name: "Loop",
            desc: "Loop video or A-B interval",
            icon: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>'
        },
        speed: {
            id: "speed",
            name: "Speed",
            desc: "Playback rate slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.28-10.43zM10.59 15.41a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z"/></svg>'
        },
        volume: {
            id: "volume",
            name: "Volume",
            desc: "Audio level slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>'
        },
        contrast: {
            id: "contrast",
            name: "Contrast",
            desc: "Video contrast slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18V4a8 8 0 0 1 0 16z"/></svg>'
        },
        brightness: {
            id: "brightness",
            name: "Brightness",
            desc: "Video brightness slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96a.996.996 0 00-1.41-1.41l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36a.996.996 0 00-1.41-1.41l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z" fill="currentColor"/></svg>'
        },
        saturate: {
            id: "saturate",
            name: "Saturation",
            desc: "Video color saturation slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0L12 2.69zm0 2.83L7.76 9.76a6 6 0 0 0 4.24 10.24V5.52z"/></svg>'
        },
        sepia: {
            id: "sepia",
            name: "Sepia",
            desc: "Warm night tint slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor"/></svg>'
        },
        grayscale: {
            id: "grayscale",
            name: "Grayscale",
            desc: "Black-and-white filter slider",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0 0 18V3z" fill="currentColor"/><path d="M12 3a9 9 0 0 1 0 18V3z" fill="currentColor" opacity="0.45"/></svg>'
        },
        blur: {
            id: "blur",
            name: "Blur",
            desc: "Video blur slider",
            icon: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.5"/><circle cx="14" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.2"/><circle cx="6" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.9"/><circle cx="14" cy="10" r="1.9"/><circle cx="18" cy="10" r="1.5"/><circle cx="6" cy="14" r="1.5"/><circle cx="10" cy="14" r="1.9"/><circle cx="14" cy="14" r="1.9"/><circle cx="18" cy="14" r="1.5"/><circle cx="6" cy="18" r="1.2"/><circle cx="10" cy="18" r="1.5"/><circle cx="14" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.2"/></svg>'
        },
        hueRotate: {
            id: "hueRotate",
            name: "Hue Rotate",
            desc: "Color hue rotation slider",
            icon: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8.5" r="4.8"/><circle cx="8.7" cy="14.2" r="4.8"/><circle cx="15.3" cy="14.2" r="4.8"/></g></svg>'
        },
        pip: {
            id: "pip",
            name: "Picture-in-Picture",
            desc: "Picture-in-Picture mode for the active video",
            icon: '<svg viewBox="0 0 24 24"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>'
        },
        cinema: {
            id: "cinema",
            name: "Cinema Mode",
            desc: "Dim page around video",
            icon: '<svg viewBox="0 0 24 24"><path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4h-4z"/></svg>'
        },
        settings: {
            id: "settings",
            name: "Settings",
            desc: "Open extension settings",
            icon: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>'
        },
        hide: {
            id: "hide",
            name: "Hide",
            desc: "Hide controller button and Video Controls",
            icon: '<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>'
        },
        progressBar: {
            id: "progressBar",
            name: "Progress Bar",
            desc: "Floating progress bar",
            icon: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="11" width="20" height="2" rx="1"/><circle cx="9" cy="12" r="3.5"/></svg>'
        },
        rotate: {
            id: "rotate",
            name: "Rotate",
            desc: "Rotate video 0°–360°",
            icon: '<svg viewBox="0 0 24 24"><path d="M15.55 5.55L11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42l1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z"/></svg>'
        },
        zoom: {
            id: "zoom",
            name: "Zoom & Pan",
            desc: "Zoom and drag to pan",
            icon: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm2.5-4h-2v2H9v-2H7V9h2V7h1v2h2v1z"/></svg>'
        },
        screenshot: {
            id: "screenshot",
            name: "Screenshot",
            desc: "Capture current video frame as PNG (saves & copies to clipboard)",
            labs: true,
            icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>'
        }
    };
    const ALL_CONTROLS_KEYS = [ "loop", "speed", "volume", "contrast", "brightness", "saturate", "sepia", "grayscale", "blur", "hueRotate", "rotate", "zoom", "screenshot", "pip", "cinema", "progressBar", "hide", "settings" ];
    const themeCards = document.querySelectorAll(".theme-card");
    const customColorsWrap = document.getElementById("customColorsWrap");
    const buttonBgColorInput = document.getElementById("buttonBgColor");
    const activeColorInput = document.getElementById("activeColor");
    const buttonsColorInput = document.getElementById("buttonsColor");
    const activeStateColorInput = document.getElementById("activeStateColor");
    const speedJumpSelect = document.getElementById("speedJump");
    const volumeJumpSelect = document.getElementById("volumeJump");
    const maxSpeedInput = document.getElementById("maxSpeed");
    let committedMaxSpeed = 4;
    const favoriteSpeedInput = document.getElementById("favoriteSpeed");
    const superSpeedInput = document.getElementById("superSpeed");
    const holdSpaceSpeedSwitch = document.getElementById("holdSpaceSpeedEnabled");
    const doubleTapPlayPauseActionSelect = document.getElementById("doubleTapPlayPauseAction");
    const holdSpaceSpeedRow = document.getElementById("holdSpaceSpeedRow");
    const holdSpaceSpeedInput = document.getElementById("holdSpaceSpeed");
    const persistentSpeedBoostHUDSwitch = document.getElementById("persistentSpeedBoostHUD");
    const persistentSpeedBoostHUDRow = document.getElementById("persistentSpeedBoostHUDRow");
    const shortSkipInput = document.getElementById("shortSkipDuration");
    const longSkipInput = document.getElementById("longSkipDuration");
    const autoMinimizeSwitch = document.getElementById("autoMinimize");
    const autoMinimizeRow = document.getElementById("autoMinimizeRow");
    const autoMinimizeTimeoutInput = document.getElementById("autoMinimizeTimeout");
    const autoHideButtonsSwitch = document.getElementById("autoHideButtons");
    const autoHideButtonsRow = document.getElementById("autoHideButtonsRow");
    const autoHideButtonsTimeoutInput = document.getElementById("autoHideButtonsTimeout");
    const hideCursorOnInactivitySwitch = document.getElementById("hideCursorOnInactivity");
    const hideCursorTimeoutRow = document.getElementById("hideCursorTimeoutRow");
    const hideCursorTimeoutInput = document.getElementById("hideCursorTimeout");
    const showHotkeyHUDSwitch = document.getElementById("showHotkeyHUD");
    const defaultHiddenSwitch = document.getElementById("defaultHidden");
    const defaultSpeedEnabledSwitch = document.getElementById("defaultSpeedEnabled");
    const defaultSpeedRow = document.getElementById("defaultSpeedRow");
    const defaultSpeedInput = document.getElementById("defaultSpeed");
    const defaultVolumeEnabledSwitch = document.getElementById("defaultVolumeEnabled");
    const defaultVolumeRow = document.getElementById("defaultVolumeRow");
    const defaultVolumeInput = document.getElementById("defaultVolume");
    const videoControlsListEl = document.getElementById("videoControlsList");
    const controllerPositionSelect = document.getElementById("controllerPosition");
    const resetPositionOnHideSwitch = document.getElementById("resetPositionOnHide");
    const controlsTriggerSelect = document.getElementById("controlsTrigger");
    const controlsFadeInDelayRow = document.getElementById("controlsFadeInDelayRow");
    const controlsFadeInDelayInput = document.getElementById("controlsFadeInDelay");
    const hideControlsDurationRow = document.getElementById("hideControlsDurationRow");
    const hideControlsDurationInput = document.getElementById("hideControlsDuration");
    function syncSwitchAria(el) {
        if (!el) return;
        if (el.matches && el.matches('input[role="switch"], [role="switch"]')) {
            if (el.type === "checkbox") {
                el.setAttribute("aria-checked", String(!!el.checked));
            }
        }
    }
    function syncAllSwitchesAria() {
        document.querySelectorAll('input[role="switch"], [role="switch"]').forEach(sw => {
            if (sw.type === "checkbox") {
                sw.setAttribute("aria-checked", String(sw.checked));
            }
        });
    }
    document.addEventListener("change", e => {
        if (e.target && e.target.matches && e.target.matches('input[role="switch"], [role="switch"]')) {
            if (e.target.type === "checkbox") {
                e.target.setAttribute("aria-checked", String(e.target.checked));
            }
        }
    });
    document.addEventListener("keydown", e => {
        if (!e.isComposing && e.key !== "Process" && (e.key === "Enter" || e.code === "Enter") && e.target && e.target.matches && e.target.matches('input[type="checkbox"][role="switch"]')) {
            e.preventDefault();
            e.target.click();
        }
    });
    function updateHideControlsDurationState() {
        if (defaultHiddenSwitch) {
            syncSwitchAria(defaultHiddenSwitch);
        }
        if (!hideControlsDurationInput) return;
        const isStartHidden = defaultHiddenSwitch ? defaultHiddenSwitch.checked : false;
        hideControlsDurationInput.disabled = isStartHidden;
        if (hideControlsDurationRow) {
            hideControlsDurationRow.classList.toggle("is-disabled", isStartHidden);
        }
    }
    function updateControlsFadeInDelayState() {
        if (!controlsFadeInDelayRow) return;
        const isClick = controlsTriggerSelect ? controlsTriggerSelect.value === "click" : false;
        controlsFadeInDelayRow.style.display = "";
        controlsFadeInDelayRow.classList.toggle("is-disabled", isClick);
        if (controlsFadeInDelayInput) {
            controlsFadeInDelayInput.disabled = isClick;
        }
    }
    function updateAutoMinimizeState() {
        if (autoMinimizeSwitch) syncSwitchAria(autoMinimizeSwitch);
        const isEnabled = autoMinimizeSwitch ? autoMinimizeSwitch.checked : true;
        if (autoMinimizeRow) {
            autoMinimizeRow.style.display = "";
            autoMinimizeRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (autoMinimizeTimeoutInput) {
            autoMinimizeTimeoutInput.disabled = !isEnabled;
        }
    }
    function updateAutoHideButtonsState() {
        if (autoHideButtonsSwitch) syncSwitchAria(autoHideButtonsSwitch);
        const isEnabled = autoHideButtonsSwitch ? autoHideButtonsSwitch.checked : true;
        if (autoHideButtonsRow) {
            autoHideButtonsRow.style.display = "";
            autoHideButtonsRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (autoHideButtonsTimeoutInput) {
            autoHideButtonsTimeoutInput.disabled = !isEnabled;
        }
    }
    function updateHideCursorOnInactivityState() {
        if (hideCursorOnInactivitySwitch) {
            syncSwitchAria(hideCursorOnInactivitySwitch);
        }
        const isEnabled = hideCursorOnInactivitySwitch ? hideCursorOnInactivitySwitch.checked : true;
        if (hideCursorTimeoutRow) {
            hideCursorTimeoutRow.style.display = "";
            hideCursorTimeoutRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (hideCursorTimeoutInput) {
            hideCursorTimeoutInput.disabled = !isEnabled;
        }
    }
    function updatePersistentSpeedBoostHUDState() {
        const isEnabled = showHotkeyHUDSwitch ? showHotkeyHUDSwitch.checked : true;
        if (persistentSpeedBoostHUDRow) {
            persistentSpeedBoostHUDRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (persistentSpeedBoostHUDSwitch) {
            persistentSpeedBoostHUDSwitch.disabled = !isEnabled;
        }
    }
    function updateHoldSpaceSpeedState(skipSave = false) {
        const isEnabled = holdSpaceSpeedSwitch ? holdSpaceSpeedSwitch.checked : true;
        const resetLabels = [];
        if (holdSpaceSpeedRow) {
            holdSpaceSpeedRow.style.display = "";
            holdSpaceSpeedRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (holdSpaceSpeedInput) {
            holdSpaceSpeedInput.disabled = !isEnabled;
        }
        if (holdClickActionSelect) {
            const boostOption = holdClickActionSelect.querySelector('option[value="boost"]');
            if (boostOption) {
                boostOption.disabled = !isEnabled;
                boostOption.hidden = !isEnabled;
                boostOption.style.display = isEnabled ? "" : "none";
            }
            if (!isEnabled && holdClickActionSelect.value === "boost") {
                holdClickActionSelect.value = "default";
                resetLabels.push("Hold Click");
                if (!skipSave) {
                    triggerAutoSave("Hold Click Action set to: Default (Hold Speed disabled)");
                }
            }
        }
        if (doubleTapPlayPauseActionSelect) {
            const dtBoostOption = doubleTapPlayPauseActionSelect.querySelector('option[value="boost"]');
            if (dtBoostOption) {
                dtBoostOption.disabled = !isEnabled;
                dtBoostOption.hidden = !isEnabled;
                dtBoostOption.style.display = isEnabled ? "" : "none";
            }
            if (!isEnabled && doubleTapPlayPauseActionSelect.value === "boost") {
                doubleTapPlayPauseActionSelect.value = "default";
                resetLabels.push("Double-Press");
                if (!skipSave) {
                    triggerAutoSave("Double-Press Action set to: Default (Hold Speed disabled)");
                }
            }
        }
        return resetLabels;
    }
    const volumeBoostSwitch = document.getElementById("volumeBoostEnabled");
    const defaultVideoStateSelect = document.getElementById("defaultVideoState");
    const defaultLoopStateSelect = document.getElementById("defaultLoopState");
    const defaultProgressBarSwitch = document.getElementById("defaultProgressBar");
    const segmentControl1To9Select = document.getElementById("segmentControl1To9");
    const backgroundPlaySwitch = document.getElementById("backgroundPlay");
    const focusModeScopeSelect = document.getElementById("focusModeScope");
    const pauseAllIncludeAudioSwitch = document.getElementById("pauseAllIncludeAudio");
    const feedAutoScanScrollSwitch = document.getElementById("feedAutoScanScroll");
    const pauseAllIncludeExcludedSwitch = document.getElementById("pauseAllIncludeExcluded");
    const muteAllIncludeExcludedSwitch = document.getElementById("muteAllIncludeExcluded");
    const cleanViewKeepSubtitlesSwitch = document.getElementById("cleanViewKeepSubtitles");
    const scrollWheelActionSelect = document.getElementById("scrollWheelAction");
    const shiftScrollWheelActionSelect = document.getElementById("shiftScrollWheelAction");
    const holdClickActionSelect = document.getElementById("holdClickAction");
    const deactivateHotkeyModeSelect = document.getElementById("deactivateHotkeyMode");
    const autoReactivateRow = document.getElementById("autoReactivateRow");
    const autoReactivateDelayInput = document.getElementById("autoReactivateDelay");
    const holdToReactivateRow = document.getElementById("holdToReactivateRow");
    const holdToReactivateDelayInput = document.getElementById("holdToReactivateDelay");
    const uiThemeSelect = document.getElementById("uiTheme");
    const headerThemeToggleBtn = document.getElementById("headerThemeToggleBtn");
    const opacityInput = document.getElementById("opacity");
    const opacityVal = document.getElementById("opacityVal");
    const overlaySizeInput = document.getElementById("overlaySize");
    const glowEnabledSwitch = document.getElementById("glowEnabled");
    const showTooltipsSwitch = document.getElementById("showTooltips");
    const overlaySizeVal = document.getElementById("overlaySizeVal");
    const domainListEl = document.getElementById("domainList");
    const newDomainInput = document.getElementById("newDomainInput");
    const addDomainBtn = document.getElementById("addDomainBtn");
    const controlsDomainListEl = document.getElementById("controlsDomainList");
    const newControlsDomainInput = document.getElementById("newControlsDomainInput");
    const addControlsDomainBtn = document.getElementById("addControlsDomainBtn");
    const siteSpeedListEl = document.getElementById("siteSpeedList");
    const newSiteSpeedDomain = document.getElementById("newSiteSpeedDomain");
    const newSiteSpeedValue = document.getElementById("newSiteSpeedValue");
    const addSiteSpeedBtn = document.getElementById("addSiteSpeedBtn");
    const siteVolumeListEl = document.getElementById("siteVolumeList");
    const newSiteVolumeDomain = document.getElementById("newSiteVolumeDomain");
    const newSiteVolumeValue = document.getElementById("newSiteVolumeValue");
    const addSiteVolumeBtn = document.getElementById("addSiteVolumeBtn");
    const siteLoopListEl = document.getElementById("siteLoopList");
    const newSiteLoopDomain = document.getElementById("newSiteLoopDomain");
    const newSiteLoopMode = document.getElementById("newSiteLoopMode");
    const addSiteLoopBtn = document.getElementById("addSiteLoopBtn");
    const sitePlayListEl = document.getElementById("sitePlayList");
    const newSitePlayDomain = document.getElementById("newSitePlayDomain");
    const newSitePlayMode = document.getElementById("newSitePlayMode");
    const addSitePlayBtn = document.getElementById("addSitePlayBtn");
    const autoScrollShortsSwitch = document.getElementById("autoScrollShorts");
    const newAutoScrollPattern = document.getElementById("newAutoScrollPattern");
    const addAutoScrollBtn = document.getElementById("addAutoScrollBtn");
    const autoScrollCustomListEl = document.getElementById("autoScrollCustomList");
    function syncReactivateInputsState(changedSource = null) {
        if (!deactivateHotkeyModeSelect || !autoReactivateRow || !holdToReactivateRow) return;
        const isToggle = deactivateHotkeyModeSelect.value === "toggle";
        let autoVal = autoReactivateDelayInput ? parseFloat(autoReactivateDelayInput.value) || 0 : 0;
        let holdVal = holdToReactivateDelayInput ? parseFloat(holdToReactivateDelayInput.value) || 0 : 0;
        if (changedSource === "auto" && autoVal > 0) {
            if (holdToReactivateDelayInput) {
                holdToReactivateDelayInput.value = 0;
                holdVal = 0;
            }
        } else if (changedSource === "hold" && holdVal > 0) {
            if (autoReactivateDelayInput) {
                autoReactivateDelayInput.value = 0;
                autoVal = 0;
            }
        }
        if (!isToggle) {
            autoReactivateRow.classList.add("is-disabled");
            if (autoReactivateDelayInput) autoReactivateDelayInput.disabled = true;
            holdToReactivateRow.classList.add("is-disabled");
            if (holdToReactivateDelayInput) holdToReactivateDelayInput.disabled = true;
            return;
        }
        if (autoVal > 0) {
            autoReactivateRow.classList.remove("is-disabled");
            if (autoReactivateDelayInput) autoReactivateDelayInput.disabled = false;
            holdToReactivateRow.classList.add("is-disabled");
            if (holdToReactivateDelayInput) holdToReactivateDelayInput.disabled = true;
        } else if (holdVal > 0) {
            holdToReactivateRow.classList.remove("is-disabled");
            if (holdToReactivateDelayInput) holdToReactivateDelayInput.disabled = false;
            autoReactivateRow.classList.add("is-disabled");
            if (autoReactivateDelayInput) autoReactivateDelayInput.disabled = true;
        } else {
            autoReactivateRow.classList.remove("is-disabled");
            holdToReactivateRow.classList.remove("is-disabled");
            if (autoReactivateDelayInput) autoReactivateDelayInput.disabled = false;
            if (holdToReactivateDelayInput) holdToReactivateDelayInput.disabled = false;
        }
    }
    let currentConfig = {};
    let isSettingsLoaded = false;
    let loadSettingsPromise = null;
    function ensureSettingsLoaded() {
        if (isSettingsLoaded) return Promise.resolve(currentConfig);
        if (!loadSettingsPromise) {
            loadSettingsPromise = loadSettings();
        }
        return loadSettingsPromise;
    }
    const settingsReloadTip = document.getElementById("settingsReloadTip");
    const dismissSettingsReloadTipBtn = document.getElementById("dismissSettingsReloadTipBtn");
    const topRateBanner = document.getElementById("topRateBanner") || document.querySelector(".top-rate-banner");
    const dismissSettingsReviewBtn = document.getElementById("dismissSettingsReviewBtn");
    if (topRateBanner) {
        try {
            if (localStorage.getItem("gvc_dismissed_review_banner") === "true" || localStorage.getItem("gvc_dismissed_settings_review") === "true") {
                topRateBanner.style.display = "none";
                document.documentElement.classList.add("hide-settings-review-banner");
            }
        } catch (e) {}
    }
    if (dismissSettingsReviewBtn && topRateBanner) {
        dismissSettingsReviewBtn.addEventListener("click", async e => {
            e.preventDefault();
            e.stopPropagation();
            topRateBanner.style.opacity = "0";
            topRateBanner.style.transform = "translateY(-4px)";
            setTimeout(() => {
                topRateBanner.style.display = "none";
            }, 200);
            try {
                localStorage.setItem("gvc_dismissed_review_banner", "true");
                localStorage.setItem("gvc_dismissed_settings_review", "true");
            } catch (err) {}
            document.documentElement.classList.add("hide-settings-review-banner");
            try {
                await ensureSettingsLoaded();
            } catch (err) {}
            const flagPayload = {
                dismissedReviewBanner: true,
                dismissedSettingsReview: true
            };
            if (isSettingsLoaded && currentConfig && Object.keys(currentConfig).length > 0) {
                currentConfig.dismissedReviewBanner = true;
                currentConfig.dismissedSettingsReview = true;
            }
            if (typeof chrome !== "undefined" && chrome.storage) {
                if (chrome.storage.sync) {
                    try {
                        await chrome.storage.sync.set(flagPayload);
                    } catch (err) {}
                }
                if (isSettingsLoaded && currentConfig && Object.keys(currentConfig).length > 0) {
                    const byteLen = typeof getConfigByteLength === "function" ? getConfigByteLength({
                        config: currentConfig
                    }) : 0;
                    if (byteLen <= 8100 && chrome.storage.sync) {
                        try {
                            await chrome.storage.sync.set({
                                config: currentConfig
                            });
                            if (chrome.storage.local) {
                                await chrome.storage.local.remove("config").catch(() => {});
                            }
                        } catch (err) {
                            if (chrome.storage.local) {
                                try {
                                    await chrome.storage.local.set({
                                        config: currentConfig
                                    });
                                    const errMsg = String(err && err.message || err || "");
                                    if (!/MAX_WRITE_OPERATIONS/i.test(errMsg)) {
                                        await chrome.storage.sync.remove("config").catch(() => {});
                                    }
                                } catch (e2) {}
                            }
                        }
                    } else if (chrome.storage.local) {
                        try {
                            await chrome.storage.local.set({
                                config: currentConfig
                            });
                            if (chrome.storage.sync) {
                                await chrome.storage.sync.remove("config").catch(() => {});
                            }
                        } catch (err) {}
                    }
                }
            }
        });
    }
    if (settingsReloadTip) {
        try {
            if (localStorage.getItem("gvc_dismissed_settings_reload_tip") === "true") {
                settingsReloadTip.style.display = "none";
            }
        } catch (e) {}
    }
    if (dismissSettingsReloadTipBtn && settingsReloadTip) {
        dismissSettingsReloadTipBtn.addEventListener("click", async () => {
            settingsReloadTip.style.opacity = "0";
            settingsReloadTip.style.transform = "translateY(-4px)";
            setTimeout(() => {
                settingsReloadTip.style.display = "none";
            }, 200);
            try {
                localStorage.setItem("gvc_dismissed_settings_reload_tip", "true");
            } catch (e) {}
            document.documentElement.classList.add("hide-settings-reload-tip");
            try {
                await ensureSettingsLoaded();
            } catch (e) {}
            const flagPayload = {
                dismissedSettingsReloadTip: true
            };
            if (isSettingsLoaded && currentConfig && Object.keys(currentConfig).length > 0) {
                currentConfig.dismissedSettingsReloadTip = true;
            }
            if (typeof chrome !== "undefined" && chrome.storage) {
                if (chrome.storage.sync) {
                    try {
                        await chrome.storage.sync.set(flagPayload);
                    } catch (err) {}
                }
                if (isSettingsLoaded && currentConfig && Object.keys(currentConfig).length > 0) {
                    const byteLen = typeof getConfigByteLength === "function" ? getConfigByteLength({
                        config: currentConfig
                    }) : 0;
                    if (byteLen <= 8100 && chrome.storage.sync) {
                        try {
                            await chrome.storage.sync.set({
                                config: currentConfig
                            });
                            if (chrome.storage.local) {
                                await chrome.storage.local.remove("config").catch(() => {});
                            }
                        } catch (err) {
                            if (chrome.storage.local) {
                                try {
                                    await chrome.storage.local.set({
                                        config: currentConfig
                                    });
                                    const errMsg = String(err && err.message || err || "");
                                    if (!/MAX_WRITE_OPERATIONS/i.test(errMsg)) {
                                        await chrome.storage.sync.remove("config").catch(() => {});
                                    }
                                } catch (e2) {}
                            }
                        }
                    } else if (chrome.storage.local) {
                        try {
                            await chrome.storage.local.set({
                                config: currentConfig
                            });
                            if (chrome.storage.sync) {
                                await chrome.storage.sync.remove("config").catch(() => {});
                            }
                        } catch (err) {}
                    }
                }
            }
        });
    }
    const resetDefaultsBtn = document.getElementById("resetDefaultsBtn");
    const resetDefaultsBottomBtn = document.getElementById("resetDefaultsBottomBtn");
    const toast = document.getElementById("toast");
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
    let autoSaveTimer = null;
    let pendingAutoSaveToast = null;
    let isSavingInProgress = false;
    let pendingSaveRequest = null;
    let rateLimitQueueTimer = null;
    function scheduleAutoSave(delay = 400, toastMsg = null) {
        if (toastMsg) pendingAutoSaveToast = toastMsg;
        clearTimeout(autoSaveTimer);
        const tier = storageWriteLimiter.getTier();
        let effectiveDelay = delay;
        if (tier === "guardrail") {
            effectiveDelay = Math.max(delay, 250);
        } else if (tier === "stopped") {
            effectiveDelay = Math.max(delay, storageWriteLimiter.getNextAvailableSlotDelay());
        }
        autoSaveTimer = setTimeout(() => {
            autoSaveTimer = null;
            const msg = pendingAutoSaveToast;
            pendingAutoSaveToast = null;
            saveSettings(msg);
        }, effectiveDelay);
    }
    function triggerAutoSave(toastMsg = null) {
        if (toastMsg) pendingAutoSaveToast = toastMsg;
        clearTimeout(autoSaveTimer);
        const tier = storageWriteLimiter.getTier();
        if (tier === "stopped") {
            const delay = storageWriteLimiter.getNextAvailableSlotDelay();
            scheduleAutoSave(delay, toastMsg);
            return;
        }
        if (tier === "guardrail") {
            scheduleAutoSave(250, toastMsg);
            return;
        }
        if (isSavingInProgress) {
            pendingSaveRequest = {
                customToastMsg: toastMsg || pendingAutoSaveToast
            };
            return;
        }
        const msg = pendingAutoSaveToast;
        pendingAutoSaveToast = null;
        return saveSettings(msg);
    }
    const keyboardLayoutSelect = document.getElementById("keyboardLayoutSelect");
    const autoDetectBtn = document.getElementById("autoDetectBtn");
    const shortcutsGrid = document.getElementById("shortcutsGrid");
    const resetShortcutsBtn = document.getElementById("resetShortcutsBtn");
    const clearAllShortcutsBtn = document.getElementById("clearAllShortcutsBtn");
    const recordingModal = document.getElementById("recordingModal");
    if (recordingModal) {
        recordingModal.setAttribute("aria-hidden", "true");
        if ("inert" in recordingModal) recordingModal.inert = true;
    }
    function syncSettingsBackgroundInert() {
        const tipEl = document.getElementById("tipModal");
        const recEl = document.getElementById("recordingModal");
        const anyOpen = !!(tipEl && tipEl.classList.contains("active") || recEl && recEl.classList.contains("active"));
        document.querySelectorAll("body > header.app-header, body > main.main-layout, body > footer.app-footer").forEach(el => {
            if ("inert" in el) el.inert = anyOpen;
        });
    }
    const modalTitle = document.getElementById("modalTitle");
    const modalDesc = document.getElementById("modalDesc");
    const keyPreview = document.getElementById("keyPreview");
    const keyPreviewHint = document.getElementById("keyPreviewHint");
    const cancelModalBtn = document.getElementById("cancelModalBtn");
    const clearModalKeyBtn = document.getElementById("clearModalKeyBtn");
    const previewVideo = document.getElementById("previewVideo");
    const previewPlayBtn = document.getElementById("previewPlayBtn");
    const previewTime = document.getElementById("previewTime");
    let lastSavedConfigSnapshot = null;
    let syncedDomainRules = {
        siteSpeeds: Object.create(null),
        siteVolumes: Object.create(null),
        siteMuteRules: Object.create(null),
        siteLoopRules: Object.create(null),
        sitePlayRules: Object.create(null),
        excludedDomains: [],
        siteControlsRules: []
    };
    let currentTheme = "monochrome";
    let excludedDomains = [];
    let siteControlsRules = [];
    let videoControlsOrder = [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
    let videoControlsFullOrder = [];
    const BLOCKED_PROTOTYPE_KEYS = new Set([ "__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString" ]);
    function toSafeDomainDict(dict) {
        const clean = Object.create(null);
        if (dict && typeof dict === "object") {
            for (const [key, val] of Object.entries(dict)) {
                if (!key || BLOCKED_PROTOTYPE_KEYS.has(key)) continue;
                clean[key] = val;
            }
        }
        return clean;
    }
    let siteSpeeds = Object.create(null);
    let siteVolumes = Object.create(null);
    let siteMuteRules = Object.create(null);
    let siteLoopRules = Object.create(null);
    let sitePlayRules = Object.create(null);
    const DEFAULT_AUTO_SCROLL_URLS = [ "youtube.com/shorts/", "instagram.com/reels/", "facebook.com/reel/" ];
    let autoScrollShortsCustom = [ ...DEFAULT_AUTO_SCROLL_URLS ];
    let currentShortcuts = {};
    let currentLayout = "qwerty";
    let recordingActionId = null;
    let recordingSaveTimer = null;
    let recordingPreviousFocus = null;
    let tipModalPreviousFocus = null;
    let hardwareLayoutMap = null;
    setupPreviewVideo();
    if (!loadSettingsPromise) {
        loadSettingsPromise = loadSettings();
    }
    async function loadSettings() {
        return new Promise(resolve => {
            const finish = () => {
                isSettingsLoaded = true;
                resolve(currentConfig);
            };
            if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.sync && !chrome.storage.local) {
                currentConfig = {
                    theme: "monochrome",
                    videoControls: [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ],
                    controllerPosition: "topLeft",
                    controlsTrigger: "hover",
                    controlsFadeInDelay: .2,
                    hideControlsDuration: 0,
                    opacity: .9,
                    overlaySize: 1,
                    glowEnabled: true,
                    showTooltips: true,
                    showHotkeyHUD: true,
                    autoMinimize: true,
                    autoMinimizeTimeout: 2500,
                    autoHideButtons: true,
                    autoHideButtonsTimeout: 2500,
                    hideCursorOnInactivity: true,
                    hideCursorTimeout: 2.5,
                    segmentControl1To9: "force",
                    holdClickAction: "boost",
                    defaultProgressBar: false,
                    keyboardLayout: "qwerty",
                    keyboardShortcuts: Object.assign({}, LAYOUT_PRESETS.qwerty),
                    layoutDetected: true
                };
                applyConfigToUI(currentConfig);
                finish();
                return;
            }
            try {
                const readInitial = cb => {
                    if (chrome.storage.sync) {
                        chrome.storage.sync.get("config", cb);
                    } else {
                        chrome.storage.local.get("config", cb);
                    }
                };
                readInitial(async res => {
                    const syncReadFailed = Boolean(chrome.runtime && chrome.runtime.lastError);
                    if (syncReadFailed) {
                        console.warn("Failed to retrieve sync storage config on load:", chrome.runtime.lastError);
                    }
                    let loaded = res && res.config ? {
                        ...res.config
                    } : {};
                    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
                        try {
                            const localRes = await chrome.storage.local.get("config");
                            if (localRes && localRes.config) {
                                loaded = {
                                    ...loaded,
                                    ...localRes.config
                                };
                            }
                        } catch (e) {
                            console.warn("Failed to retrieve local storage config on load:", e);
                        }
                    }
                    currentConfig = loaded;
                    if (!currentConfig.layoutDetected && !syncReadFailed) {
                        try {
                            const detected = await detectLayout();
                            currentConfig.keyboardLayout = detected;
                            currentConfig.keyboardShortcuts = Object.assign({}, LAYOUT_PRESETS[detected] || LAYOUT_PRESETS.qwerty);
                            currentConfig.layoutDetected = true;
                            const cleanInit = typeof compactConfig === "function" ? compactConfig(currentConfig) : currentConfig;
                            currentConfig = cleanInit;
                            lastSavedConfigSnapshot = JSON.stringify(cleanInit);
                            if (typeof chrome !== "undefined" && chrome.storage) {
                                const byteLen = typeof getConfigByteLength === "function" ? getConfigByteLength({
                                    config: cleanInit
                                }) : (new TextEncoder).encode(JSON.stringify({
                                    config: cleanInit
                                })).length;
                                if (byteLen <= 8100 && chrome.storage.sync) {
                                    try {
                                        await chrome.storage.sync.set({
                                            config: cleanInit
                                        });
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.remove("config").catch(() => {});
                                        }
                                    } catch (syncErr) {
                                        if (chrome.storage.local) {
                                            await chrome.storage.local.set({
                                                config: cleanInit
                                            });
                                        }
                                    }
                                } else if (chrome.storage.local) {
                                    await chrome.storage.local.set({
                                        config: cleanInit
                                    });
                                    if (chrome.storage.sync) {
                                        await chrome.storage.sync.remove("config").catch(() => {});
                                    }
                                }
                            }
                        } catch (e) {
                            console.warn("Failed to persist detected keyboard layout on startup:", e);
                        }
                    }
                    applyConfigToUI(currentConfig);
                    finish();
                });
            } catch (err) {
                finish();
            }
        });
    }
    function applyConfigToUI(cfg, isExternalSync = false) {
        const activeEl = isExternalSync ? document.activeElement : null;
        const shouldUpdate = el => el && (!isExternalSync || el !== activeEl);
        if (cfg.dismissedSettingsReloadTip && settingsReloadTip) {
            settingsReloadTip.style.display = "none";
            try {
                localStorage.setItem("gvc_dismissed_settings_reload_tip", "true");
            } catch (e) {}
            document.documentElement.classList.add("hide-settings-reload-tip");
        }
        if ((cfg.dismissedReviewBanner || cfg.dismissedSettingsReview) && topRateBanner) {
            topRateBanner.style.display = "none";
            try {
                localStorage.setItem("gvc_dismissed_review_banner", "true");
                localStorage.setItem("gvc_dismissed_settings_review", "true");
            } catch (e) {}
            document.documentElement.classList.add("hide-settings-review-banner");
        }
        currentTheme = cfg.theme || "monochrome";
        highlightTheme(currentTheme);
        if (currentTheme === "custom") {
            if (shouldUpdate(buttonBgColorInput)) buttonBgColorInput.value = cfg.buttonBgColor || "#181926";
            if (shouldUpdate(activeColorInput)) activeColorInput.value = cfg.activeColor || "#38bdf8";
            if (shouldUpdate(buttonsColorInput)) buttonsColorInput.value = cfg.buttonsColor || "#bae6fd";
            if (shouldUpdate(activeStateColorInput)) activeStateColorInput.value = cfg.activeStateColor || "#a855f7";
            syncColorHexBadges();
        }
        if (shouldUpdate(speedJumpSelect)) {
            const sj = cfg.speedJump !== undefined && cfg.speedJump !== null ? String(cfg.speedJump) : "0.25";
            speedJumpSelect.value = sj === "1.0" || sj === "1.00" ? "1" : sj;
        }
        if (shouldUpdate(volumeJumpSelect)) volumeJumpSelect.value = cfg.volumeJump || "0.05";
        committedMaxSpeed = cfg.maxSpeed !== undefined ? clampNumber(cfg.maxSpeed, 2, 16, 4) : 4;
        if (shouldUpdate(maxSpeedInput)) maxSpeedInput.value = committedMaxSpeed;
        if (shouldUpdate(favoriteSpeedInput)) favoriteSpeedInput.value = clampNumber(cfg.favoriteSpeed, .1, 16, 1.5);
        if (shouldUpdate(superSpeedInput)) superSpeedInput.value = clampNumber(cfg.superSpeed, .1, 16, 2.5);
        if (shouldUpdate(holdSpaceSpeedSwitch)) {
            holdSpaceSpeedSwitch.checked = cfg.holdSpaceSpeedEnabled !== false;
        }
        if (shouldUpdate(doubleTapPlayPauseActionSelect)) {
            const dtAction = cfg.doubleTapPlayPauseAction === "fullscreen" || cfg.doubleTapPlayPauseAction === "boost" || cfg.doubleTapPlayPauseAction === "default" ? cfg.doubleTapPlayPauseAction : cfg.doubleTapPlayPauseFullscreen === true ? "fullscreen" : "default";
            doubleTapPlayPauseActionSelect.value = dtAction;
        }
        if (shouldUpdate(holdSpaceSpeedInput)) {
            holdSpaceSpeedInput.value = clampNumber(cfg.holdSpaceSpeed, .1, 16, 2);
        }
        updateHoldSpaceSpeedState(true);
        if (shouldUpdate(persistentSpeedBoostHUDSwitch)) {
            persistentSpeedBoostHUDSwitch.checked = cfg.persistentSpeedBoostHUD !== false;
        }
        if (shouldUpdate(shortSkipInput)) shortSkipInput.value = clampNumber(cfg.shortSkipDuration, 1, 60, 5, true);
        if (shouldUpdate(longSkipInput)) longSkipInput.value = clampNumber(cfg.longSkipDuration, 5, 300, 10, true);
        if (shouldUpdate(autoMinimizeSwitch)) autoMinimizeSwitch.checked = cfg.autoMinimize !== false;
        if (shouldUpdate(autoMinimizeTimeoutInput)) autoMinimizeTimeoutInput.value = clampNumber(cfg.autoMinimizeTimeout, 500, 3e4, 2500, true) / 1e3;
        updateAutoMinimizeState();
        if (shouldUpdate(autoHideButtonsSwitch)) autoHideButtonsSwitch.checked = cfg.autoHideButtons !== false;
        if (shouldUpdate(autoHideButtonsTimeoutInput)) autoHideButtonsTimeoutInput.value = clampNumber(cfg.autoHideButtonsTimeout, 500, 3e4, 2500, true) / 1e3;
        updateAutoHideButtonsState();
        if (shouldUpdate(hideCursorOnInactivitySwitch)) hideCursorOnInactivitySwitch.checked = cfg.hideCursorOnInactivity !== false;
        if (shouldUpdate(hideCursorTimeoutInput)) hideCursorTimeoutInput.value = clampNumber(cfg.hideCursorTimeout, .5, 30, 2.5);
        updateHideCursorOnInactivityState();
        if (shouldUpdate(showHotkeyHUDSwitch)) showHotkeyHUDSwitch.checked = cfg.showHotkeyHUD !== false;
        updatePersistentSpeedBoostHUDState();
        if (shouldUpdate(glowEnabledSwitch)) glowEnabledSwitch.checked = cfg.glowEnabled !== false;
        if (shouldUpdate(showTooltipsSwitch)) showTooltipsSwitch.checked = cfg.showTooltips !== false;
        if (shouldUpdate(backgroundPlaySwitch)) backgroundPlaySwitch.checked = cfg.backgroundPlay !== false;
        if (shouldUpdate(focusModeScopeSelect)) {
            const isFocusOn = !!cfg.singleVideoFocusMode && cfg.focusModeScope !== "off";
            focusModeScopeSelect.value = !isFocusOn ? "off" : cfg.focusModeScope === "allTabs" ? "allTabs" : "samePage";
        }
        if (shouldUpdate(pauseAllIncludeAudioSwitch)) {
            pauseAllIncludeAudioSwitch.checked = cfg.pauseAllIncludeAudio === true;
        }
        if (shouldUpdate(feedAutoScanScrollSwitch)) {
            feedAutoScanScrollSwitch.checked = cfg.feedAutoScanScroll !== false;
        }
        if (shouldUpdate(pauseAllIncludeExcludedSwitch)) {
            pauseAllIncludeExcludedSwitch.checked = cfg.pauseAllIncludeExcluded !== undefined ? cfg.pauseAllIncludeExcluded === true : cfg.globalActionsIncludeExcluded === true;
        }
        if (shouldUpdate(muteAllIncludeExcludedSwitch)) {
            muteAllIncludeExcludedSwitch.checked = cfg.muteAllIncludeExcluded !== undefined ? cfg.muteAllIncludeExcluded === true : cfg.globalActionsIncludeExcluded === true;
        }
        updateGlobalActionShortcutDescs();
        if (shouldUpdate(cleanViewKeepSubtitlesSwitch)) cleanViewKeepSubtitlesSwitch.checked = cfg.cleanViewKeepSubtitles !== false;
        if (shouldUpdate(defaultHiddenSwitch)) defaultHiddenSwitch.checked = !!cfg.defaultHidden;
        updateHideControlsDurationState();
        if (shouldUpdate(defaultSpeedEnabledSwitch)) {
            defaultSpeedEnabledSwitch.checked = cfg.defaultSpeedEnabled !== undefined ? !!cfg.defaultSpeedEnabled : cfg.defaultSpeed !== undefined && Math.abs(Number(cfg.defaultSpeed) - 1) > .01;
        }
        if (shouldUpdate(defaultSpeedInput)) {
            defaultSpeedInput.value = String(Number(clampNumber(cfg.defaultSpeed, .1, 16, 1).toFixed(2)));
        }
        updateDefaultSpeedOverrideState();
        if (shouldUpdate(defaultVolumeEnabledSwitch)) {
            const vol = cfg.defaultVolume !== undefined ? cfg.defaultVolume : 1;
            const normVol = vol > 6 ? vol / 100 : vol;
            defaultVolumeEnabledSwitch.checked = cfg.defaultVolumeEnabled !== undefined ? !!cfg.defaultVolumeEnabled : !!(cfg.defaultMuted || cfg.defaultAudioState === "mute" || Math.abs(normVol - 1) > .01);
        }
        if (shouldUpdate(defaultVolumeInput)) {
            defaultVolumeInput.max = "600";
            const vol = cfg.defaultVolume !== undefined ? cfg.defaultVolume : 1;
            const pct = Math.round(vol <= 6 ? vol * 100 : vol);
            const isBoost = cfg.volumeBoostEnabled === true;
            defaultVolumeInput.value = isBoost ? Math.min(600, Math.max(0, pct)) : Math.min(100, Math.max(0, pct));
        }
        updateDefaultVolumeOverrideState();
        if (shouldUpdate(volumeBoostSwitch)) volumeBoostSwitch.checked = cfg.volumeBoostEnabled === true;
        if (newSiteVolumeValue) {
            newSiteVolumeValue.max = "600";
        }
        if (shouldUpdate(controllerPositionSelect)) {
            controllerPositionSelect.value = cfg.controllerPosition === "topRight" ? "topRight" : "topLeft";
        }
        if (shouldUpdate(resetPositionOnHideSwitch)) {
            resetPositionOnHideSwitch.checked = cfg.resetPositionOnHide !== false;
        }
        if (shouldUpdate(controlsTriggerSelect)) {
            controlsTriggerSelect.value = cfg.controlsTrigger === "click" ? "click" : "hover";
        }
        if (shouldUpdate(controlsFadeInDelayInput)) {
            controlsFadeInDelayInput.value = clampNumber(cfg.controlsFadeInDelay, 0, 2, .2);
        }
        updateControlsFadeInDelayState();
        if (shouldUpdate(hideControlsDurationInput)) {
            hideControlsDurationInput.value = clampNumber(cfg.hideControlsDuration, 0, 60, 0);
        }
        if (Array.isArray(cfg.videoControls)) {
            videoControlsOrder = [ ...cfg.videoControls ];
        } else {
            videoControlsOrder = [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
        }
        videoControlsFullOrder = reconcileFullControlsOrder(videoControlsOrder, cfg.videoControlsFullOrder);
        renderVideoControlsList();
        const safeOpacity = clampNumber(cfg.opacity, .3, 1, .9);
        if (shouldUpdate(opacityInput)) opacityInput.value = safeOpacity;
        if (opacityVal) opacityVal.textContent = `${Math.round(safeOpacity * 100)}%`;
        const safeOverlaySize = clampNumber(cfg.overlaySize, .6, 1.5, 1);
        if (shouldUpdate(overlaySizeInput)) overlaySizeInput.value = safeOverlaySize;
        if (overlaySizeVal) overlaySizeVal.textContent = `${Math.round(safeOverlaySize * 100)}%`;
        excludedDomains = Array.from(cfg.excludedDomains || []);
        renderExcludedDomains();
        siteControlsRules = Array.isArray(cfg.siteControlsRules) ? Array.from(cfg.siteControlsRules) : [];
        renderControlsRules();
        siteSpeeds = toSafeDomainDict(cfg.siteSpeeds);
        Object.keys(siteSpeeds).forEach(d => {
            if (Number(siteSpeeds[d]) > 16) siteSpeeds[d] = 16;
        });
        renderSiteSpeeds();
        siteVolumes = toSafeDomainDict(cfg.siteVolumes);
        if (shouldUpdate(defaultVideoStateSelect)) {
            defaultVideoStateSelect.value = cfg.defaultVideoState || "doNothing";
        }
        const isMuted = cfg.defaultMuted === true || cfg.defaultAudioState === "mute" || cfg.defaultVolume !== undefined && Number(cfg.defaultVolume) === 0;
        if (isMuted && shouldUpdate(defaultVolumeInput)) {
            defaultVolumeInput.value = "0";
        }
        siteMuteRules = toSafeDomainDict(cfg.siteMuteRules);
        renderSiteVolumes();
        if (shouldUpdate(defaultLoopStateSelect)) {
            defaultLoopStateSelect.value = cfg.defaultLoopState || "doNothing";
        }
        if (shouldUpdate(defaultProgressBarSwitch)) {
            defaultProgressBarSwitch.checked = !!(cfg.defaultProgressBar || cfg.defaultProgressBarState === "show");
        }
        siteLoopRules = toSafeDomainDict(cfg.siteLoopRules);
        renderSiteLoopRules();
        sitePlayRules = toSafeDomainDict(cfg.sitePlayRules);
        renderSitePlayRules();
        if (shouldUpdate(autoScrollShortsSwitch)) {
            autoScrollShortsSwitch.checked = !!cfg.autoScrollShorts;
        }
        if (Array.isArray(cfg.autoScrollShortsCustom) && cfg.autoScrollShortsCustom.length > 0) {
            autoScrollShortsCustom = [ ...cfg.autoScrollShortsCustom ];
        } else if (cfg.autoScrollShortsPresets) {
            autoScrollShortsCustom = [];
            if (cfg.autoScrollShortsPresets.youtube !== false) autoScrollShortsCustom.push("youtube.com/shorts/");
            if (cfg.autoScrollShortsPresets.instagram !== false) autoScrollShortsCustom.push("instagram.com/reels/");
            if (cfg.autoScrollShortsPresets.facebook !== false) autoScrollShortsCustom.push("facebook.com/reel/");
            if (Array.isArray(cfg.autoScrollShortsCustom)) {
                for (const c of cfg.autoScrollShortsCustom) {
                    if (!autoScrollShortsCustom.includes(c)) autoScrollShortsCustom.push(c);
                }
            }
        } else if (Array.isArray(cfg.autoScrollShortsCustom)) {
            autoScrollShortsCustom = [ ...cfg.autoScrollShortsCustom ];
        } else {
            autoScrollShortsCustom = [ ...DEFAULT_AUTO_SCROLL_URLS ];
        }
        renderAutoScrollCustomList();
        if (shouldUpdate(segmentControl1To9Select)) {
            segmentControl1To9Select.value = cfg.segmentControl1To9 === "doNothing" ? "doNothing" : "force";
        }
        if (shouldUpdate(scrollWheelActionSelect)) {
            scrollWheelActionSelect.value = cfg.scrollWheelAction || "doNothing";
        }
        if (shouldUpdate(shiftScrollWheelActionSelect)) {
            shiftScrollWheelActionSelect.value = cfg.shiftScrollWheelAction || "doNothing";
        }
        if (shouldUpdate(holdClickActionSelect)) {
            holdClickActionSelect.value = cfg.holdClickAction || "boost";
            updateHoldSpaceSpeedState(true);
        }
        if (shouldUpdate(deactivateHotkeyModeSelect)) {
            deactivateHotkeyModeSelect.value = cfg.deactivateHotkeyMode || "deactivateOnly";
        }
        if (shouldUpdate(autoReactivateDelayInput)) {
            autoReactivateDelayInput.value = clampNumber(cfg.autoReactivateDelay, 0, 60, 0);
        }
        if (shouldUpdate(holdToReactivateDelayInput)) {
            holdToReactivateDelayInput.value = clampNumber(cfg.holdToReactivateDelay, 0, 60, 0);
        }
        syncReactivateInputsState();
        applyUITheme(cfg.uiTheme || "auto");
        currentLayout = cfg.keyboardLayout || "qwerty";
        if (currentLayout === "custom" || !LAYOUT_PRESETS[currentLayout]) {
            const sc = cfg.keyboardShortcuts || {};
            const hasKey = (val, key) => val === key || Array.isArray(val) && val.includes(key);
            if (hasKey(sc.toggleMute, "Semicolon") || hasKey(sc.muteAllVideos, "Shift+Semicolon") || (navigator.language || "").toLowerCase().startsWith("fr")) {
                currentLayout = "azerty";
            } else if (hasKey(sc.longSkipBackward, "KeyY") || hasKey(sc.toggleCleanView, "KeyZ") || (navigator.language || "").toLowerCase().startsWith("de")) {
                currentLayout = "qwertz";
            } else {
                currentLayout = "qwerty";
            }
        }
        if (shouldUpdate(keyboardLayoutSelect)) {
            keyboardLayoutSelect.value = currentLayout;
        }
        const defaultPreset = JSON.parse(JSON.stringify(LAYOUT_PRESETS[currentLayout] || LAYOUT_PRESETS.qwerty));
        currentShortcuts = Object.assign({}, defaultPreset, cfg.keyboardShortcuts || {});
        if (currentShortcuts.forceFullscreen === undefined) {
            currentShortcuts.forceFullscreen = "Shift+KeyF";
        }
        if (currentShortcuts.toggleDeactivate === undefined) {
            currentShortcuts.toggleDeactivate = "KeyT";
        }
        if (currentShortcuts.nextVideo === undefined) {
            currentShortcuts.nextVideo = "KeyK";
        }
        if (currentShortcuts.prevVideo === undefined) {
            currentShortcuts.prevVideo = "KeyJ";
        }
        if (currentShortcuts.toggleVideoControls === undefined) {
            currentShortcuts.toggleVideoControls = "KeyO";
        }
        if (currentShortcuts.toggleCleanView === undefined) {
            currentShortcuts.toggleCleanView = currentLayout === "qwertz" ? "KeyZ" : "KeyY";
        }
        if (currentShortcuts.toggleMirror === undefined) {
            currentShortcuts.toggleMirror = "KeyU";
        }
        if (currentShortcuts.toggleFill === undefined) {
            currentShortcuts.toggleFill = "KeyI";
        }
        let shortcutMigrationNeedsSave = false;
        if (!cfg.shortcutsDefaultsUpdatedV2 && !isExternalSync) {
            if (currentLayout !== "custom") {
                const playKeys = getKeysForAction("togglePlay", currentShortcuts);
                if (playKeys.length === 1 && playKeys[0] === "Space") {
                    currentShortcuts.togglePlay = [ "Space", "NumpadEnter" ];
                    shortcutMigrationNeedsSave = true;
                }
            }
            cfg.shortcutsDefaultsUpdatedV2 = true;
        }
        if (!cfg.shortcutsDefaultsUpdatedV3 && !isExternalSync) {
            if (currentLayout !== "custom") {
                const removeDefaultKey = (actId, keyToRemove, defaultKeys) => {
                    let v = currentShortcuts[actId];
                    if (Array.isArray(v) && v.length === 2 && v.includes(keyToRemove) && defaultKeys.some(dk => v.includes(dk))) {
                        currentShortcuts[actId] = v.filter(k => k !== keyToRemove);
                        if (currentShortcuts[actId].length === 1) currentShortcuts[actId] = currentShortcuts[actId][0];
                        shortcutMigrationNeedsSave = true;
                    }
                };
                removeDefaultKey("volumeUp", "ArrowUp", [ "KeyW", "KeyZ" ]);
                removeDefaultKey("volumeDown", "ArrowDown", [ "KeyS" ]);
            }
            cfg.shortcutsDefaultsUpdatedV3 = true;
        }
        if (!cfg.shortcutsDefaultsUpdatedV4 && !isExternalSync) {
            if (currentLayout !== "custom" && currentShortcuts && currentShortcuts.togglePlay) {
                const tp = currentShortcuts.togglePlay;
                if (Array.isArray(tp) && tp.length === 3 && tp.includes("Space") && tp.includes("Enter") && tp.includes("NumpadEnter")) {
                    currentShortcuts.togglePlay = [ "Space", "NumpadEnter" ];
                    shortcutMigrationNeedsSave = true;
                }
            }
            cfg.shortcutsDefaultsUpdatedV4 = true;
        }
        if (shortcutMigrationNeedsSave && typeof chrome !== "undefined" && chrome.storage) {
            cfg.keyboardShortcuts = currentShortcuts;
            const compactedMigration = compactConfig(cfg);
            lastSavedConfigSnapshot = JSON.stringify(compactedMigration);
            const migrationBytes = getConfigByteLength({
                config: compactedMigration
            });
            if (migrationBytes <= 8100 && chrome.storage.sync) {
                chrome.storage.sync.set({
                    config: compactedMigration
                }).then(() => {
                    if (chrome.storage.local) {
                        chrome.storage.local.remove("config").catch(() => {});
                    }
                }).catch(() => {
                    if (chrome.storage.local) {
                        chrome.storage.local.set({
                            config: compactedMigration
                        }).catch(() => {});
                    }
                });
            } else if (chrome.storage.local) {
                chrome.storage.local.set({
                    config: compactedMigration
                }).then(() => {
                    if (chrome.storage.sync) {
                        chrome.storage.sync.remove("config").catch(() => {});
                    }
                }).catch(() => {});
            }
        }
        if (!recordingActionId) {
            renderShortcuts();
        }
        syncedDomainRules = {
            siteSpeeds: toSafeDomainDict(cfg.siteSpeeds),
            siteVolumes: toSafeDomainDict(cfg.siteVolumes),
            siteMuteRules: toSafeDomainDict(cfg.siteMuteRules),
            siteLoopRules: toSafeDomainDict(cfg.siteLoopRules),
            sitePlayRules: toSafeDomainDict(cfg.sitePlayRules),
            excludedDomains: Array.from(cfg.excludedDomains || []),
            siteControlsRules: Array.isArray(cfg.siteControlsRules) ? Array.from(cfg.siteControlsRules) : []
        };
        syncAllSwitchesAria();
        notifyLiveTheme();
    }
    function highlightTheme(themeKey) {
        if (themeKey === "sunsetBlaze") themeKey = "goldenSunset";
        themeCards.forEach(card => {
            const isMatch = card.dataset.theme === themeKey;
            if (isMatch) {
                card.classList.add("active");
                card.setAttribute("aria-pressed", "true");
            } else {
                card.classList.remove("active");
                card.setAttribute("aria-pressed", "false");
            }
        });
        if (themeKey === "custom") {
            if (customColorsWrap) customColorsWrap.style.display = "grid";
        } else {
            if (customColorsWrap) customColorsWrap.style.display = "none";
            if (THEME_PRESETS[themeKey]) {
                const p = THEME_PRESETS[themeKey];
                if (buttonBgColorInput) buttonBgColorInput.value = p.buttonBgColor;
                if (activeColorInput) activeColorInput.value = p.activeColor;
                if (buttonsColorInput) buttonsColorInput.value = p.buttonsColor;
                if (activeStateColorInput) activeStateColorInput.value = p.activeStateColor;
            }
        }
        syncColorHexBadges();
        applyActiveTheme(themeKey);
    }
    function syncColorHexBadges() {
        [ buttonBgColorInput, activeColorInput, buttonsColorInput, activeStateColorInput ].forEach(inp => {
            if (!inp || !inp.id || !inp.value) return;
            const badge = document.querySelector(`.color-hex[data-for="${inp.id}"]`);
            if (badge) {
                badge.textContent = inp.value.toUpperCase();
            }
            const orb = document.querySelector(`.color-orb-swatch[data-for="${inp.id}"]`);
            if (orb) {
                orb.style.background = inp.value;
            }
        });
    }
    (function initCustomColorPicker() {
        const tiles = Array.from(document.querySelectorAll(".color-item[data-color-target]"));
        if (!tiles.length) return;
        const QUICK_SWATCHES = [ "#181926", "#18181b", "#38bdf8", "#a855f7", "#34d399", "#facc15", "#f43f5e", "#ffffff" ];
        const hexToHsv = hex => {
            let clean = String(hex || "#38bdf8").replace(/^#/, "").trim();
            if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
            if (!/^[0-9a-fA-F]{6}$/.test(clean)) clean = "38bdf8";
            const r = parseInt(clean.slice(0, 2), 16) / 255;
            const g = parseInt(clean.slice(2, 4), 16) / 255;
            const b = parseInt(clean.slice(4, 6), 16) / 255;
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const d = max - min;
            let h = 0;
            if (d !== 0) {
                if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60; else if (max === g) h = ((b - r) / d + 2) * 60; else h = ((r - g) / d + 4) * 60;
            }
            const s = max === 0 ? 0 : d / max;
            return {
                h: h,
                s: s,
                v: max
            };
        };
        const hsvToHex = (h, s, v) => {
            const c = v * s;
            const x = c * (1 - Math.abs(h / 60 % 2 - 1));
            const m = v - c;
            let r = 0, g = 0, b = 0;
            if (h < 60) {
                r = c;
                g = x;
            } else if (h < 120) {
                r = x;
                g = c;
            } else if (h < 180) {
                g = c;
                b = x;
            } else if (h < 240) {
                g = x;
                b = c;
            } else if (h < 300) {
                r = x;
                b = c;
            } else {
                r = c;
                b = x;
            }
            const toHex = n => Math.round((n + m) * 255).toString(16).padStart(2, "0");
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        };
        const pop = document.createElement("div");
        pop.className = "gvc-color-popover";
        pop.id = "gvcColorPickerPopover";
        pop.setAttribute("role", "dialog");
        pop.setAttribute("aria-label", "Color picker");
        pop.setAttribute("aria-hidden", "true");
        pop.inert = true;
        const svBox = document.createElement("div");
        svBox.className = "gvc-cp-sv";
        svBox.tabIndex = 0;
        svBox.setAttribute("role", "slider");
        svBox.setAttribute("aria-label", "Color saturation and brightness");
        svBox.setAttribute("aria-valuemin", "0");
        svBox.setAttribute("aria-valuemax", "100");
        svBox.setAttribute("aria-valuenow", "77");
        const svThumb = document.createElement("div");
        svThumb.className = "gvc-cp-sv-thumb";
        svBox.appendChild(svThumb);
        const hueBar = document.createElement("div");
        hueBar.className = "gvc-cp-hue";
        hueBar.tabIndex = 0;
        hueBar.setAttribute("role", "slider");
        hueBar.setAttribute("aria-label", "Hue");
        hueBar.setAttribute("aria-valuemin", "0");
        hueBar.setAttribute("aria-valuemax", "360");
        hueBar.setAttribute("aria-valuenow", "200");
        const hueThumb = document.createElement("div");
        hueThumb.className = "gvc-cp-hue-thumb";
        hueBar.appendChild(hueThumb);
        const row = document.createElement("div");
        row.className = "gvc-cp-row";
        const previewOrb = document.createElement("span");
        previewOrb.className = "gvc-cp-preview-orb";
        const hexInput = document.createElement("input");
        hexInput.type = "text";
        hexInput.className = "gvc-cp-hex-input";
        hexInput.maxLength = 7;
        hexInput.spellcheck = false;
        hexInput.setAttribute("aria-label", "Hex color code");
        row.appendChild(previewOrb);
        row.appendChild(hexInput);
        if (typeof window.EyeDropper === "function") {
            const dropBtn = document.createElement("button");
            dropBtn.type = "button";
            dropBtn.className = "gvc-cp-eyedropper";
            dropBtn.title = "Pick color from screen";
            dropBtn.setAttribute("aria-label", "Pick color from screen");
            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("width", "14");
            svg.setAttribute("height", "14");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "2");
            svg.setAttribute("stroke-linecap", "round");
            svg.setAttribute("stroke-linejoin", "round");
            const p1 = document.createElementNS(svgNS, "path");
            p1.setAttribute("d", "m2 22 1-1h3l9-9");
            const p2 = document.createElementNS(svgNS, "path");
            p2.setAttribute("d", "M3 21v-3l9-9");
            const p3 = document.createElementNS(svgNS, "path");
            p3.setAttribute("d", "m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z");
            svg.appendChild(p1);
            svg.appendChild(p2);
            svg.appendChild(p3);
            dropBtn.appendChild(svg);
            dropBtn.addEventListener("click", async () => {
                try {
                    const res = await (new window.EyeDropper).open();
                    if (res && res.sRGBHex) {
                        state = hexToHsv(res.sRGBHex);
                        renderPicker(true, true);
                    }
                } catch (_) {}
            });
            row.appendChild(dropBtn);
        }
        const swatchRow = document.createElement("div");
        swatchRow.className = "gvc-cp-swatches";
        QUICK_SWATCHES.forEach(col => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "gvc-cp-swatch";
            btn.style.background = col;
            btn.title = col.toUpperCase();
            btn.setAttribute("aria-label", col.toUpperCase());
            btn.addEventListener("click", () => {
                state = hexToHsv(col);
                renderPicker(true, true);
            });
            swatchRow.appendChild(btn);
        });
        pop.appendChild(svBox);
        pop.appendChild(hueBar);
        pop.appendChild(row);
        pop.appendChild(swatchRow);
        document.body.appendChild(pop);
        let activeTile = null;
        let activeInput = null;
        let state = {
            h: 200,
            s: .77,
            v: .97
        };
        const renderPicker = (emitInput = false, emitChange = false) => {
            const hex = hsvToHex(state.h, state.s, state.v);
            svBox.style.backgroundColor = `hsl(${Math.round(state.h)}, 100%, 50%)`;
            svThumb.style.left = `${state.s * 100}%`;
            svThumb.style.top = `${(1 - state.v) * 100}%`;
            svThumb.style.background = hex;
            hueThumb.style.left = `${state.h / 360 * 100}%`;
            hueThumb.style.background = `hsl(${Math.round(state.h)}, 100%, 50%)`;
            const satPct = Math.round(state.s * 100);
            const valPct = Math.round(state.v * 100);
            const hueDeg = Math.round(state.h);
            svBox.setAttribute("aria-valuenow", String(satPct));
            svBox.setAttribute("aria-valuetext", `Saturation ${satPct}%, Brightness ${valPct}%`);
            hueBar.setAttribute("aria-valuenow", String(hueDeg));
            hueBar.setAttribute("aria-valuetext", `${hueDeg} degrees`);
            previewOrb.style.background = hex;
            if (document.activeElement !== hexInput) {
                hexInput.value = hex.toUpperCase();
            }
            if (activeInput) {
                activeInput.value = hex;
                syncColorHexBadges();
                if (emitInput) activeInput.dispatchEvent(new Event("input", {
                    bubbles: true
                }));
                if (emitChange) activeInput.dispatchEvent(new Event("change", {
                    bubbles: true
                }));
            }
        };
        const positionPopover = tile => {
            const r = tile.getBoundingClientRect();
            const popW = 244;
            const popH = 246;
            const gap = 8;
            let left = r.left + r.width / 2 - popW / 2;
            left = Math.max(10, Math.min(window.innerWidth - popW - 10, left));
            let top = r.bottom + gap;
            if (top + popH > window.innerHeight - 10) {
                top = Math.max(10, r.top - popH - gap);
            }
            pop.style.left = `${Math.round(left)}px`;
            pop.style.top = `${Math.round(top)}px`;
        };
        const closePicker = (restoreFocus = false) => {
            if (!activeTile) return;
            const prevTile = activeTile;
            prevTile.classList.remove("is-open");
            prevTile.setAttribute("aria-expanded", "false");
            activeTile = null;
            activeInput = null;
            pop.classList.remove("is-open");
            pop.setAttribute("aria-hidden", "true");
            pop.inert = true;
            if (restoreFocus && typeof prevTile.focus === "function") {
                try {
                    prevTile.focus({
                        preventScroll: true
                    });
                } catch (_) {}
            }
        };
        const openPicker = tile => {
            const targetId = tile.getAttribute("data-color-target");
            const inp = targetId ? document.getElementById(targetId) : null;
            if (!inp) return;
            if (activeTile === tile) {
                closePicker(true);
                return;
            }
            if (activeTile) {
                activeTile.classList.remove("is-open");
                activeTile.setAttribute("aria-expanded", "false");
            }
            activeTile = tile;
            activeInput = inp;
            activeTile.classList.add("is-open");
            activeTile.setAttribute("aria-expanded", "true");
            state = hexToHsv(inp.value || "#38bdf8");
            renderPicker(false, false);
            positionPopover(tile);
            pop.inert = false;
            pop.setAttribute("aria-hidden", "false");
            pop.classList.add("is-open");
            try {
                svBox.focus({
                    preventScroll: true
                });
            } catch (_) {}
        };
        tiles.forEach(tile => {
            tile.setAttribute("aria-haspopup", "dialog");
            tile.setAttribute("aria-expanded", "false");
            tile.setAttribute("aria-controls", pop.id);
            tile.addEventListener("click", e => {
                e.preventDefault();
                e.stopPropagation();
                openPicker(tile);
            });
        });
        const attachDrag = (el, onMove) => {
            el.addEventListener("pointerdown", e => {
                if (e.button !== 0) return;
                e.preventDefault();
                onMove(e, true, false);
                const move = ev => onMove(ev, true, false);
                const up = ev => {
                    onMove(ev, false, true);
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", up);
                    window.removeEventListener("pointercancel", up);
                };
                window.addEventListener("pointermove", move);
                window.addEventListener("pointerup", up);
                window.addEventListener("pointercancel", up);
            });
        };
        attachDrag(svBox, (e, emitIn, emitCh) => {
            const r = svBox.getBoundingClientRect();
            if (!r.width || !r.height) return;
            state.s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
            state.v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
            renderPicker(emitIn, emitCh);
        });
        attachDrag(hueBar, (e, emitIn, emitCh) => {
            const r = hueBar.getBoundingClientRect();
            if (!r.width) return;
            state.h = Math.max(0, Math.min(359.99, (e.clientX - r.left) / r.width * 360));
            renderPicker(emitIn, emitCh);
        });
        svBox.addEventListener("keydown", e => {
            const step = e.shiftKey ? .1 : .02;
            let handled = true;
            if (e.key === "ArrowLeft") state.s = Math.max(0, state.s - step); else if (e.key === "ArrowRight") state.s = Math.min(1, state.s + step); else if (e.key === "ArrowUp") state.v = Math.min(1, state.v + step); else if (e.key === "ArrowDown") state.v = Math.max(0, state.v - step); else if (e.key === "Home") state.s = 0; else if (e.key === "End") state.s = 1; else handled = false;
            if (handled) {
                e.preventDefault();
                renderPicker(true, true);
            }
        });
        hueBar.addEventListener("keydown", e => {
            const step = e.shiftKey ? 15 : 3;
            let handled = true;
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") state.h = Math.max(0, state.h - step); else if (e.key === "ArrowRight" || e.key === "ArrowUp") state.h = Math.min(359.99, state.h + step); else if (e.key === "Home") state.h = 0; else if (e.key === "End") state.h = 359.99; else handled = false;
            if (handled) {
                e.preventDefault();
                renderPicker(true, true);
            }
        });
        hexInput.addEventListener("input", () => {
            const raw = hexInput.value.trim();
            if (/^#?[0-9a-fA-F]{6}$/.test(raw)) {
                state = hexToHsv(raw);
                renderPicker(true, false);
            }
        });
        hexInput.addEventListener("change", () => {
            const raw = hexInput.value.trim();
            if (/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
                state = hexToHsv(raw);
                renderPicker(true, true);
            } else {
                renderPicker(false, false);
            }
        });
        hexInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                hexInput.blur();
            }
        });
        document.addEventListener("pointerdown", e => {
            if (!activeTile) return;
            if (pop.contains(e.target) || activeTile.contains(e.target)) return;
            closePicker();
        });
        document.addEventListener("keydown", e => {
            if (!activeTile) return;
            if (e.key === "Escape") {
                e.preventDefault();
                closePicker(true);
                return;
            }
            if (e.key === "Tab") {
                const focusable = pop.querySelectorAll('[tabindex="0"], button:not([disabled]), input:not([disabled])');
                if (focusable.length > 0) {
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (e.shiftKey) {
                        if (document.activeElement === first || !pop.contains(document.activeElement)) {
                            e.preventDefault();
                            last.focus();
                        }
                    } else {
                        if (document.activeElement === last || !pop.contains(document.activeElement)) {
                            e.preventDefault();
                            first.focus();
                        }
                    }
                }
            }
        });
        window.addEventListener("scroll", () => {
            if (activeTile) closePicker();
        }, {
            passive: true,
            capture: true
        });
        window.addEventListener("resize", () => {
            if (activeTile) positionPopover(activeTile);
        }, {
            passive: true
        });
    })();
    function notifyLiveTheme() {
        const draft = {
            theme: currentTheme,
            buttonBgColor: buttonBgColorInput ? buttonBgColorInput.value : "#181926",
            activeColor: activeColorInput ? activeColorInput.value : "#38bdf8",
            buttonsColor: buttonsColorInput ? buttonsColorInput.value : "#bae6fd",
            activeStateColor: activeStateColorInput ? activeStateColorInput.value : "#a855f7",
            opacity: opacityInput ? clampNumber(opacityInput.value, .3, 1, .9) : .9,
            overlaySize: overlaySizeInput ? clampNumber(overlaySizeInput.value, .6, 1.5, 1) : 1,
            glowEnabled: glowEnabledSwitch ? glowEnabledSwitch.checked : currentConfig.glowEnabled !== false,
            showTooltips: showTooltipsSwitch ? showTooltipsSwitch.checked : currentConfig.showTooltips !== false,
            showHotkeyHUD: showHotkeyHUDSwitch ? showHotkeyHUDSwitch.checked : true,
            videoControls: Array.isArray(videoControlsOrder) ? [ ...videoControlsOrder ] : Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ],
            controllerPosition: controllerPositionSelect ? controllerPositionSelect.value : currentConfig.controllerPosition || "topLeft",
            controlsTrigger: controlsTriggerSelect ? controlsTriggerSelect.value : currentConfig.controlsTrigger || "hover",
            controlsFadeInDelay: controlsFadeInDelayInput ? clampNumber(controlsFadeInDelayInput.value, 0, 2, .2) : currentConfig.controlsFadeInDelay !== undefined ? clampNumber(currentConfig.controlsFadeInDelay, 0, 2, .2) : .2,
            hideControlsDuration: hideControlsDurationInput ? clampNumber(hideControlsDurationInput.value, 0, 60, 0) : currentConfig.hideControlsDuration !== undefined ? clampNumber(currentConfig.hideControlsDuration, 0, 60, 0) : 0,
            defaultProgressBar: defaultProgressBarSwitch ? defaultProgressBarSwitch.checked : false
        };
        window.dispatchEvent(new CustomEvent("omni-live-theme", {
            detail: draft
        }));
    }
    themeCards.forEach(card => {
        card.addEventListener("click", () => {
            currentTheme = card.dataset.theme;
            highlightTheme(currentTheme);
            notifyLiveTheme();
            triggerAutoSave();
        });
    });
    let colorSyncTimer = null;
    let lastColorSyncTime = 0;
    const COLOR_SYNC_THROTTLE_MS = 60;
    function syncCustomColorsLive() {
        currentTheme = "custom";
        highlightTheme("custom");
        notifyLiveTheme();
    }
    function throttledColorSync() {
        currentTheme = "custom";
        const now = Date.now();
        const remaining = COLOR_SYNC_THROTTLE_MS - (now - lastColorSyncTime);
        if (remaining <= 0) {
            if (colorSyncTimer) {
                clearTimeout(colorSyncTimer);
                colorSyncTimer = null;
            }
            lastColorSyncTime = now;
            syncCustomColorsLive();
        } else if (!colorSyncTimer) {
            colorSyncTimer = setTimeout(() => {
                colorSyncTimer = null;
                lastColorSyncTime = Date.now();
                syncCustomColorsLive();
            }, remaining);
        }
    }
    [ buttonBgColorInput, activeColorInput, buttonsColorInput, activeStateColorInput ].forEach(inp => {
        if (inp) {
            inp.addEventListener("input", () => {
                syncColorHexBadges();
                throttledColorSync();
                scheduleAutoSave(300);
            });
            inp.addEventListener("change", () => {
                if (colorSyncTimer) {
                    clearTimeout(colorSyncTimer);
                    colorSyncTimer = null;
                }
                syncColorHexBadges();
                syncCustomColorsLive();
                scheduleAutoSave(300);
            });
        }
    });
    if (opacityInput) {
        opacityInput.addEventListener("input", e => {
            if (opacityVal) opacityVal.textContent = `${Math.round(e.target.value * 100)}%`;
            notifyLiveTheme();
            scheduleAutoSave(200);
        });
        opacityInput.addEventListener("change", () => {
            scheduleAutoSave(200);
        });
    }
    if (overlaySizeInput) {
        overlaySizeInput.addEventListener("input", e => {
            if (overlaySizeVal) overlaySizeVal.textContent = `${Math.round(e.target.value * 100)}%`;
            notifyLiveTheme();
            scheduleAutoSave(200);
        });
        overlaySizeInput.addEventListener("change", () => {
            scheduleAutoSave(200);
        });
    }
    if (controllerPositionSelect) {
        controllerPositionSelect.addEventListener("change", () => {
            notifyLiveTheme();
            triggerAutoSave(`Controller Position set to: ${controllerPositionSelect.options[controllerPositionSelect.selectedIndex].text}`);
        });
    }
    if (resetPositionOnHideSwitch) {
        resetPositionOnHideSwitch.addEventListener("change", () => {
            syncSwitchAria(resetPositionOnHideSwitch);
            triggerAutoSave(resetPositionOnHideSwitch.checked ? "Auto-Reset Controller Position enabled" : "Auto-Reset Controller Position disabled");
        });
    }
    if (controlsTriggerSelect) {
        controlsTriggerSelect.addEventListener("change", () => {
            updateControlsFadeInDelayState();
            notifyLiveTheme();
            triggerAutoSave(`Controls Trigger set to: ${controlsTriggerSelect.options[controlsTriggerSelect.selectedIndex].text}`);
        });
    }
    if (controlsFadeInDelayInput) {
        let focusVal = null;
        controlsFadeInDelayInput.addEventListener("focus", () => {
            focusVal = controlsFadeInDelayInput.value;
        });
        controlsFadeInDelayInput.addEventListener("input", () => scheduleAutoSave(400));
        const handleControlsFadeInCommit = () => {
            const clamped = clampNumber(controlsFadeInDelayInput.value, 0, 2, .2);
            const nextStr = String(clamped);
            controlsFadeInDelayInput.value = nextStr;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(400, `Controls Fade-In Delay set to: ${clamped}s`);
        };
        controlsFadeInDelayInput.addEventListener("change", handleControlsFadeInCommit);
        controlsFadeInDelayInput.addEventListener("blur", handleControlsFadeInCommit);
        controlsFadeInDelayInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") controlsFadeInDelayInput.blur();
        });
    }
    if (hideControlsDurationInput) {
        let focusVal = null;
        hideControlsDurationInput.addEventListener("focus", () => {
            focusVal = hideControlsDurationInput.value;
        });
        hideControlsDurationInput.addEventListener("input", () => scheduleAutoSave(400));
        const handleHideControlsCommit = () => {
            const clamped = clampNumber(hideControlsDurationInput.value, 0, 60, 0);
            const nextStr = String(clamped);
            hideControlsDurationInput.value = nextStr;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(400, `Auto-Restore Controller Delay set to: ${clamped}s`);
        };
        hideControlsDurationInput.addEventListener("change", handleHideControlsCommit);
        hideControlsDurationInput.addEventListener("blur", handleHideControlsCommit);
        hideControlsDurationInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") hideControlsDurationInput.blur();
        });
    }
    if (holdSpaceSpeedSwitch) {
        holdSpaceSpeedSwitch.addEventListener("change", () => {
            const resetLabels = updateHoldSpaceSpeedState(true);
            updatePersistentSpeedBoostHUDState();
            const playKey = formatActionKeysForDesc("togglePlay", currentLayout);
            const keyLabel = playKey && playKey !== "None" ? playKey : "Space";
            const suffix = resetLabels.length > 0 ? ` (${resetLabels.join(" & ")} reset to Default)` : "";
            triggerAutoSave(holdSpaceSpeedSwitch.checked ? `Hold ${keyLabel} for Hold Speed enabled` : `Hold ${keyLabel} for Hold Speed disabled${suffix}`);
        });
    }
    if (doubleTapPlayPauseActionSelect) {
        doubleTapPlayPauseActionSelect.addEventListener("change", () => {
            const labelMap = {
                default: "Default",
                fullscreen: "Fullscreen",
                boost: "Hold Speed"
            };
            const label = labelMap[doubleTapPlayPauseActionSelect.value] || "Default";
            triggerAutoSave(`Double-Press Action set to ${label}`);
        });
    }
    if (persistentSpeedBoostHUDSwitch) {
        persistentSpeedBoostHUDSwitch.addEventListener("change", () => {
            triggerAutoSave(persistentSpeedBoostHUDSwitch.checked ? "Keep HUD while holding keys enabled" : "Keep HUD while holding keys disabled");
        });
    }
    if (autoMinimizeSwitch) {
        autoMinimizeSwitch.addEventListener("change", () => {
            updateAutoMinimizeState();
            triggerAutoSave(autoMinimizeSwitch.checked ? "Auto-Minimize Video Overlays enabled" : "Auto-Minimize Video Overlays disabled");
        });
    }
    if (autoHideButtonsSwitch) {
        autoHideButtonsSwitch.addEventListener("change", () => {
            updateAutoHideButtonsState();
            triggerAutoSave(autoHideButtonsSwitch.checked ? "Auto-Hide Controller enabled" : "Auto-Hide Controller disabled");
        });
    }
    if (hideCursorOnInactivitySwitch) {
        hideCursorOnInactivitySwitch.addEventListener("change", () => {
            syncSwitchAria(hideCursorOnInactivitySwitch);
            updateHideCursorOnInactivityState();
            triggerAutoSave(hideCursorOnInactivitySwitch.checked ? "Force Hide Cursor enabled" : "Force Hide Cursor disabled");
        });
    }
    if (hideCursorTimeoutInput) {
        let focusVal = null;
        hideCursorTimeoutInput.addEventListener("focus", () => {
            focusVal = hideCursorTimeoutInput.value;
        });
        hideCursorTimeoutInput.addEventListener("input", () => scheduleAutoSave(400));
        const handleHideCursorCommit = () => {
            const clamped = clampNumber(hideCursorTimeoutInput.value, .5, 30, 2.5);
            const nextStr = String(clamped);
            hideCursorTimeoutInput.value = nextStr;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(400, `Cursor Inactivity Delay set to: ${clamped}s`);
        };
        hideCursorTimeoutInput.addEventListener("change", handleHideCursorCommit);
        hideCursorTimeoutInput.addEventListener("blur", handleHideCursorCommit);
        hideCursorTimeoutInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") hideCursorTimeoutInput.blur();
        });
    }
    if (volumeBoostSwitch) {
        volumeBoostSwitch.addEventListener("change", () => {
            const isBoost = volumeBoostSwitch.checked;
            if (!isBoost) {
                const hasBoostedSiteRules = siteVolumes && Object.values(siteVolumes).some(v => Number(v) > 1);
                const hasBoostedDefault = defaultVolumeInput && parseFloat(defaultVolumeInput.value) > 100;
                if (hasBoostedSiteRules || hasBoostedDefault) {
                    const proceed = confirm("Disabling Volume Boost resets all volume rules above 100% to 100%. Continue?");
                    if (!proceed) {
                        volumeBoostSwitch.checked = true;
                        syncSwitchAria(volumeBoostSwitch);
                        return;
                    }
                }
                if (defaultVolumeInput) {
                    defaultVolumeInput.max = "600";
                    if (parseFloat(defaultVolumeInput.value) > 100) {
                        defaultVolumeInput.value = "100";
                    }
                }
                if (newSiteVolumeValue) {
                    newSiteVolumeValue.max = "600";
                    if (parseFloat(newSiteVolumeValue.value) > 100) {
                        newSiteVolumeValue.value = "100";
                    }
                }
                if (siteVolumes) {
                    Object.keys(siteVolumes).forEach(domain => {
                        if (siteVolumes[domain] > 1) {
                            siteVolumes[domain] = 1;
                        }
                    });
                    renderSiteVolumes();
                }
                triggerAutoSave("Volume Boost disabled (rules lowered to 100%)");
            } else {
                if (defaultVolumeInput) {
                    defaultVolumeInput.max = "600";
                }
                if (newSiteVolumeValue) {
                    newSiteVolumeValue.max = "600";
                }
                triggerAutoSave("Volume Boost enabled (up to 600%)");
            }
        });
    }
    function renderControlsRules() {
        if (!controlsDomainListEl) return;
        controlsDomainListEl.innerHTML = "";
        if (!siteControlsRules || siteControlsRules.length === 0) {
            controlsDomainListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No custom websites configured.</li>';
            return;
        }
        siteControlsRules.forEach((domain, idx) => {
            const li = document.createElement("li");
            li.className = "domain-item";
            const span = document.createElement("span");
            span.textContent = domain;
            const btn = document.createElement("button");
            btn.className = "domain-delete-btn";
            btn.dataset.idx = idx;
            btn.title = `Remove progress bar rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove progress bar rule for ${domain}`);
            btn.textContent = "×";
            li.appendChild(span);
            li.appendChild(btn);
            controlsDomainListEl.appendChild(li);
        });
    }
    if (controlsDomainListEl) {
        controlsDomainListEl.addEventListener("click", e => {
            if (e.target.classList.contains("domain-delete-btn")) {
                const idx = parseInt(e.target.dataset.idx, 10);
                siteControlsRules.splice(idx, 1);
                renderControlsRules();
                triggerAutoSave("Website progress bar rule removed");
            }
        });
    }
    function sanitizeDomainInput(raw) {
        if (!raw) return "";
        let domain = raw.trim().toLowerCase();
        domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        domain = domain.replace(/^www\./, "");
        domain = domain.replace(/:\d+$/, "");
        if (!domain || BLOCKED_PROTOTYPE_KEYS.has(domain)) {
            return "";
        }
        return domain;
    }
    if (addControlsDomainBtn && newControlsDomainInput) {
        addControlsDomainBtn.addEventListener("click", () => {
            const val = sanitizeDomainInput(newControlsDomainInput.value);
            if (!val) return;
            if (!siteControlsRules.includes(val)) {
                siteControlsRules.push(val);
                renderControlsRules();
                newControlsDomainInput.value = "";
                triggerAutoSave(`Progress bar enabled for ${val}`);
            }
        });
        newControlsDomainInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addControlsDomainBtn.click();
        });
    }
    function renderExcludedDomains() {
        if (!domainListEl) return;
        domainListEl.innerHTML = "";
        if (excludedDomains.length === 0) {
            domainListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No excluded websites.</li>';
            return;
        }
        excludedDomains.forEach((domain, idx) => {
            const li = document.createElement("li");
            li.className = "domain-item";
            const span = document.createElement("span");
            span.textContent = domain;
            const btn = document.createElement("button");
            btn.className = "domain-delete-btn";
            btn.dataset.idx = idx;
            btn.title = `Remove exclusion rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove exclusion rule for ${domain}`);
            btn.textContent = "×";
            li.appendChild(span);
            li.appendChild(btn);
            domainListEl.appendChild(li);
        });
    }
    if (domainListEl) {
        domainListEl.addEventListener("click", e => {
            if (e.target.classList.contains("domain-delete-btn")) {
                const idx = parseInt(e.target.dataset.idx, 10);
                excludedDomains.splice(idx, 1);
                renderExcludedDomains();
                triggerAutoSave();
            }
        });
    }
    if (addDomainBtn && newDomainInput) {
        addDomainBtn.addEventListener("click", () => {
            const val = sanitizeDomainInput(newDomainInput.value);
            if (!val) return;
            if (!excludedDomains.includes(val)) {
                excludedDomains.push(val);
                renderExcludedDomains();
                newDomainInput.value = "";
                triggerAutoSave();
            }
        });
        newDomainInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addDomainBtn.click();
        });
    }
    function reconcileFullControlsOrder(activeList, storedFullList) {
        const active = Array.isArray(activeList) ? activeList.filter(id => !!CONTROLS_META[id]) : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
        const activeSet = new Set(active);
        const disabled = [];
        const seenDisabled = new Set;
        if (Array.isArray(storedFullList) && storedFullList.length > 0) {
            storedFullList.forEach(id => {
                if (CONTROLS_META[id] && !activeSet.has(id) && !seenDisabled.has(id)) {
                    seenDisabled.add(id);
                    disabled.push(id);
                }
            });
        }
        ALL_CONTROLS_KEYS.forEach(id => {
            if (!activeSet.has(id) && !seenDisabled.has(id)) {
                seenDisabled.add(id);
                disabled.push(id);
            }
        });
        return [ ...active, ...disabled ];
    }
    function getOrderedControlsList() {
        const active = Array.isArray(videoControlsOrder) ? videoControlsOrder : Array.isArray(currentConfig.videoControls) ? currentConfig.videoControls : [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
        const activeSet = new Set(active);
        const full = reconcileFullControlsOrder(active, videoControlsFullOrder);
        videoControlsFullOrder = full;
        return full.map(id => ({
            id: id,
            enabled: activeSet.has(id)
        }));
    }
    function renderVideoControlsList() {
        if (!videoControlsListEl) return;
        let focusedInfo = null;
        if (document.activeElement && videoControlsListEl.contains(document.activeElement)) {
            const active = document.activeElement;
            const itemEl = active.closest(".video-control-item");
            const controlId = itemEl?.dataset?.id || active.dataset?.id;
            if (controlId) {
                if (active.classList.contains("order-up")) {
                    focusedInfo = {
                        controlId: controlId,
                        type: "order-up"
                    };
                } else if (active.classList.contains("order-down")) {
                    focusedInfo = {
                        controlId: controlId,
                        type: "order-down"
                    };
                } else if (active.classList.contains("video-control-toggle")) {
                    focusedInfo = {
                        controlId: controlId,
                        type: "toggle"
                    };
                } else {
                    focusedInfo = {
                        controlId: controlId,
                        type: "item"
                    };
                }
            }
        }
        videoControlsListEl.innerHTML = "";
        const list = getOrderedControlsList();
        list.forEach((ctrl, idx) => {
            const meta = CONTROLS_META[ctrl.id];
            if (!meta) return;
            const item = document.createElement("div");
            item.className = "video-control-item";
            item.dataset.id = ctrl.id;
            item.dataset.index = String(idx);
            const canMoveUp = idx > 0 && list[idx - 1].enabled === ctrl.enabled;
            const canMoveDown = idx < list.length - 1 && list[idx + 1].enabled === ctrl.enabled;
            const leftEl = document.createElement("div");
            leftEl.className = "video-control-left";
            const dragHandle = document.createElement("div");
            dragHandle.className = "video-control-drag-handle";
            dragHandle.title = "Drag to reorder";
            const dragSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            dragSvg.setAttribute("viewBox", "0 0 24 24");
            const dragPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            dragPath.setAttribute("d", "M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8-12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z");
            dragPath.setAttribute("fill", "currentColor");
            dragSvg.appendChild(dragPath);
            dragHandle.appendChild(dragSvg);
            const orderBtns = document.createElement("div");
            orderBtns.className = "video-control-order-btns";
            const upBtn = document.createElement("button");
            upBtn.type = "button";
            upBtn.className = "video-control-order-btn order-up";
            upBtn.dataset.id = ctrl.id;
            upBtn.dataset.idx = String(idx);
            upBtn.title = "Move up";
            upBtn.setAttribute("aria-label", `Move ${meta.name} up`);
            upBtn.disabled = !canMoveUp;
            upBtn.textContent = "▲";
            const downBtn = document.createElement("button");
            downBtn.type = "button";
            downBtn.className = "video-control-order-btn order-down";
            downBtn.dataset.id = ctrl.id;
            downBtn.dataset.idx = String(idx);
            downBtn.title = "Move down";
            downBtn.setAttribute("aria-label", `Move ${meta.name} down`);
            downBtn.disabled = !canMoveDown;
            downBtn.textContent = "▼";
            orderBtns.append(upBtn, downBtn);
            const iconWrap = document.createElement("div");
            iconWrap.className = "video-control-icon";
            if (meta.icon) {
                const svgStr = meta.icon.includes("xmlns=") ? meta.icon : meta.icon.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
                const parsed = (new DOMParser).parseFromString(svgStr, "image/svg+xml");
                if (parsed.documentElement && parsed.documentElement.tagName.toLowerCase() === "svg") {
                    iconWrap.appendChild(document.importNode(parsed.documentElement, true));
                }
            }
            const detailsEl = document.createElement("div");
            detailsEl.className = "video-control-details";
            const nameRow = document.createElement("div");
            nameRow.className = "video-control-name-row";
            const nameSpan = document.createElement("span");
            nameSpan.className = "video-control-name";
            nameSpan.textContent = meta.name;
            nameRow.append(nameSpan);
            if (meta.labs) {
                nameRow.append(createLabsBadge());
            }
            const descSpan = document.createElement("span");
            descSpan.className = "video-control-desc";
            descSpan.textContent = meta.desc;
            detailsEl.append(nameRow, descSpan);
            leftEl.append(dragHandle, orderBtns, iconWrap, detailsEl);
            const rightEl = document.createElement("div");
            rightEl.className = "video-control-right";
            const switchLabel = document.createElement("label");
            switchLabel.className = "switch";
            const toggleInput = document.createElement("input");
            toggleInput.type = "checkbox";
            toggleInput.className = "video-control-toggle";
            toggleInput.dataset.id = ctrl.id;
            toggleInput.checked = !!ctrl.enabled;
            toggleInput.setAttribute("aria-label", `Toggle ${meta.name} control`);
            toggleInput.setAttribute("role", "switch");
            toggleInput.setAttribute("aria-checked", ctrl.enabled ? "true" : "false");
            const sliderSpan = document.createElement("span");
            sliderSpan.className = "slider";
            switchLabel.append(toggleInput, sliderSpan);
            rightEl.appendChild(switchLabel);
            item.append(leftEl, rightEl);
            videoControlsListEl.appendChild(item);
        });
        attachVideoControlsEvents();
        if (focusedInfo) {
            const itemEl = videoControlsListEl.querySelector(`.video-control-item[data-id="${focusedInfo.controlId}"]`);
            if (itemEl) {
                let elToFocus = null;
                if (focusedInfo.type === "order-up") {
                    const upBtn = itemEl.querySelector(".order-up");
                    elToFocus = upBtn && !upBtn.disabled ? upBtn : itemEl.querySelector(".order-down");
                } else if (focusedInfo.type === "order-down") {
                    const downBtn = itemEl.querySelector(".order-down");
                    elToFocus = downBtn && !downBtn.disabled ? downBtn : itemEl.querySelector(".order-up");
                } else if (focusedInfo.type === "toggle") {
                    elToFocus = itemEl.querySelector(".video-control-toggle");
                } else {
                    elToFocus = itemEl.querySelector(".order-up:not([disabled])") || itemEl.querySelector(".order-down:not([disabled])") || itemEl.querySelector(".video-control-toggle");
                }
                if (elToFocus && typeof elToFocus.focus === "function") {
                    try {
                        elToFocus.focus({
                            preventScroll: true
                        });
                    } catch (err) {}
                }
            }
        }
    }
    function attachVideoControlsEvents() {
        if (!videoControlsListEl) return;
        videoControlsListEl.querySelectorAll(".video-control-order-btn").forEach(btn => {
            btn.addEventListener("click", e => {
                e.stopPropagation();
                const idx = parseInt(btn.dataset.idx, 10);
                const isUp = btn.classList.contains("order-up");
                const list = getOrderedControlsList();
                const targetIdx = isUp ? idx - 1 : idx + 1;
                if (targetIdx < 0 || targetIdx >= list.length || list[idx].enabled !== list[targetIdx].enabled) {
                    return;
                }
                const temp = list[idx];
                list[idx] = list[targetIdx];
                list[targetIdx] = temp;
                videoControlsFullOrder = list.map(c => c.id);
                videoControlsOrder = list.filter(c => c.enabled).map(c => c.id);
                currentConfig.videoControls = [ ...videoControlsOrder ];
                currentConfig.videoControlsFullOrder = [ ...videoControlsFullOrder ];
                renderVideoControlsList();
                notifyLiveTheme();
                scheduleAutoSave(300, "Video Controls reordered");
            });
        });
        videoControlsListEl.querySelectorAll(".video-control-toggle").forEach(toggle => {
            toggle.addEventListener("change", () => {
                syncSwitchAria(toggle);
                const id = toggle.dataset.id;
                const list = getOrderedControlsList();
                const item = list.find(c => c.id === id);
                if (item) item.enabled = toggle.checked;
                videoControlsFullOrder = list.map(c => c.id);
                videoControlsOrder = list.filter(c => c.enabled).map(c => c.id);
                currentConfig.videoControls = [ ...videoControlsOrder ];
                currentConfig.videoControlsFullOrder = [ ...videoControlsFullOrder ];
                renderVideoControlsList();
                notifyLiveTheme();
                const meta = CONTROLS_META[id];
                scheduleAutoSave(300, toggle.checked ? `${meta ? meta.name : id} added to Video Controls` : `${meta ? meta.name : id} removed from Video Controls`);
            });
        });
        const flipSwap = (dragged, sibling, insertBeforeSibling) => {
            const siblingBeforeTop = sibling.getBoundingClientRect().top;
            dragged.style.transform = "";
            const dragBeforeTop = dragged.getBoundingClientRect().top;
            if (insertBeforeSibling) {
                videoControlsListEl.insertBefore(dragged, sibling);
            } else {
                videoControlsListEl.insertBefore(sibling, dragged);
            }
            const dragAfterTop = dragged.getBoundingClientRect().top;
            const siblingAfterTop = sibling.getBoundingClientRect().top;
            const siblingDelta = siblingBeforeTop - siblingAfterTop;
            if (Math.abs(siblingDelta) > .5) {
                sibling.style.transition = "none";
                sibling.style.transform = `translateY(${siblingDelta}px)`;
                void sibling.offsetHeight;
                sibling.style.transition = "transform 0.18s cubic-bezier(0.2, 0.9, 0.2, 1)";
                sibling.style.transform = "";
                setTimeout(() => {
                    sibling.style.transition = "";
                }, 200);
            }
            return dragAfterTop - dragBeforeTop;
        };
        const items = videoControlsListEl.querySelectorAll(".video-control-item");
        items.forEach(item => {
            item.addEventListener("pointerdown", e => {
                if (e.button !== 0) return;
                if (e.target.closest(".switch") || e.target.closest("input") || e.target.closest(".video-control-order-btn")) {
                    return;
                }
                e.preventDefault();
                const pointerId = e.pointerId;
                let hasCapture = false;
                try {
                    if (videoControlsListEl && typeof videoControlsListEl.setPointerCapture === "function") {
                        videoControlsListEl.setPointerCapture(pointerId);
                        hasCapture = true;
                    }
                } catch (err) {}
                const startX = e.clientX;
                const startY = e.clientY;
                let anchorY = e.clientY;
                let isDragging = false;
                let didReorder = false;
                const isItemEnabled = el => {
                    const t = el && el.querySelector(".video-control-toggle");
                    return !!(t && t.checked);
                };
                const draggedEnabled = isItemEnabled(item);
                let dragEnded = false;
                const onVisChange = () => {
                    if (document.hidden) onUp();
                };
                const onMove = ev => {
                    if (typeof ev.pointerId === "number" && ev.pointerId !== pointerId) return;
                    if (!item.isConnected) {
                        onUp();
                        return;
                    }
                    if (ev.pointerType === "mouse" && ev.buttons === 0) {
                        onUp();
                        return;
                    }
                    if (!isDragging) {
                        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) {
                            return;
                        }
                        isDragging = true;
                        item.classList.add("is-dragging");
                        document.documentElement.classList.add("is-dragging-video-ctrl");
                    }
                    const prev = item.previousElementSibling;
                    if (prev && prev.classList.contains("video-control-item") && isItemEnabled(prev) === draggedEnabled) {
                        const pRect = prev.getBoundingClientRect();
                        if (ev.clientY < pRect.top + pRect.height / 2) {
                            anchorY += flipSwap(item, prev, true);
                            didReorder = true;
                        }
                    }
                    const next = item.nextElementSibling;
                    if (next && next.classList.contains("video-control-item") && isItemEnabled(next) === draggedEnabled) {
                        const nRect = next.getBoundingClientRect();
                        if (ev.clientY > nRect.top + nRect.height / 2) {
                            anchorY += flipSwap(item, next, false);
                            didReorder = true;
                        }
                    }
                    const offsetY = ev.clientY - anchorY;
                    item.style.transform = `translateY(${offsetY.toFixed(1)}px) scale(1.02)`;
                };
                const onUp = upEv => {
                    if (upEv && typeof upEv.pointerId === "number" && upEv.pointerId !== pointerId) return;
                    if (dragEnded) return;
                    dragEnded = true;
                    document.documentElement.classList.remove("is-dragging-video-ctrl");
                    if (hasCapture && videoControlsListEl) {
                        try {
                            if (!videoControlsListEl.hasPointerCapture || videoControlsListEl.hasPointerCapture(pointerId)) {
                                videoControlsListEl.releasePointerCapture(pointerId);
                            }
                        } catch (err) {}
                        hasCapture = false;
                    }
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                    window.removeEventListener("pointercancel", onUp);
                    window.removeEventListener("mouseup", onUp);
                    window.removeEventListener("blur", onUp);
                    document.removeEventListener("visibilitychange", onVisChange);
                    if (!isDragging) return;
                    item.style.transition = "transform 0.16s cubic-bezier(0.2, 0.9, 0.2, 1)";
                    item.style.transform = "";
                    if (didReorder && item.isConnected) {
                        const allItems = Array.from(videoControlsListEl.querySelectorAll(".video-control-item"));
                        videoControlsFullOrder = allItems.map(el => el.dataset.id).filter(Boolean);
                        const newEnabledOrder = allItems.filter(el => {
                            const t = el.querySelector(".video-control-toggle");
                            return t && t.checked;
                        }).map(el => el.dataset.id).filter(Boolean);
                        videoControlsOrder = newEnabledOrder;
                        currentConfig.videoControls = [ ...videoControlsOrder ];
                        currentConfig.videoControlsFullOrder = [ ...videoControlsFullOrder ];
                        notifyLiveTheme();
                        scheduleAutoSave(300, "Video Controls reordered");
                    }
                    setTimeout(() => {
                        item.classList.remove("is-dragging");
                        item.style.transition = "";
                        if (didReorder && item.isConnected) {
                            renderVideoControlsList();
                        }
                    }, 165);
                };
                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
                window.addEventListener("pointercancel", onUp);
                window.addEventListener("mouseup", onUp);
                window.addEventListener("blur", onUp);
                document.addEventListener("visibilitychange", onVisChange);
            });
        });
    }
    function renderSiteSpeeds() {
        if (!siteSpeedListEl) return;
        siteSpeedListEl.innerHTML = "";
        const entries = Object.entries(siteSpeeds);
        if (entries.length === 0) {
            siteSpeedListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No custom websites configured.</li>';
            return;
        }
        entries.forEach(([domain, speed]) => {
            const li = document.createElement("li");
            li.className = "site-speed-item";
            const span = document.createElement("span");
            span.textContent = domain;
            const rightDiv = document.createElement("div");
            rightDiv.className = "site-speed-right";
            const badge = document.createElement("span");
            badge.className = "site-speed-badge";
            badge.textContent = `${Number(speed).toFixed(2)}x`;
            const btn = document.createElement("button");
            btn.className = "site-speed-delete-btn";
            btn.dataset.domain = domain;
            btn.title = `Remove speed rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove speed rule for ${domain}`);
            btn.textContent = "×";
            rightDiv.appendChild(badge);
            rightDiv.appendChild(btn);
            li.appendChild(span);
            li.appendChild(rightDiv);
            siteSpeedListEl.appendChild(li);
        });
    }
    if (siteSpeedListEl) {
        siteSpeedListEl.addEventListener("click", e => {
            if (e.target.classList.contains("site-speed-delete-btn")) {
                const domain = e.target.dataset.domain;
                delete siteSpeeds[domain];
                renderSiteSpeeds();
                triggerAutoSave();
            }
        });
    }
    if (addSiteSpeedBtn) {
        addSiteSpeedBtn.addEventListener("click", () => {
            if (!newSiteSpeedDomain || !newSiteSpeedValue) return;
            const domain = sanitizeDomainInput(newSiteSpeedDomain.value);
            if (!domain) return;
            const rawSpeed = parseFloat(newSiteSpeedValue.value);
            const speed = Math.max(.1, Math.min(16, isNaN(rawSpeed) ? 1 : Math.round(rawSpeed * 100) / 100));
            if (!ensureMaxSpeedForValue(speed, `site speed rule for ${domain}`)) {
                newSiteSpeedValue.value = String(Number(getEffectiveMaxSpeed().toFixed(2)));
                return;
            }
            siteSpeeds[domain] = speed;
            renderSiteSpeeds();
            newSiteSpeedDomain.value = "";
            newSiteSpeedValue.value = "1";
            triggerAutoSave();
        });
    }
    if (newSiteSpeedValue) {
        newSiteSpeedValue.addEventListener("input", () => {
            const raw = parseFloat(newSiteSpeedValue.value);
            if (!isNaN(raw) && raw > 16) {
                newSiteSpeedValue.value = "16";
            }
        });
    }
    if (newSiteSpeedDomain && addSiteSpeedBtn) {
        newSiteSpeedDomain.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSiteSpeedBtn.click();
        });
    }
    if (newSiteSpeedValue && addSiteSpeedBtn) {
        newSiteSpeedValue.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSiteSpeedBtn.click();
        });
    }
    function renderSiteVolumes() {
        if (!siteVolumeListEl) return;
        siteVolumeListEl.innerHTML = "";
        const displayEntries = [];
        const seenDomains = new Set;
        Object.entries(siteVolumes).forEach(([domain, volume]) => {
            seenDomains.add(domain);
            displayEntries.push([ domain, volume ]);
        });
        if (siteMuteRules) {
            Object.entries(siteMuteRules).forEach(([domain, mode]) => {
                if ((mode === "mute" || mode === "muted") && !seenDomains.has(domain)) {
                    seenDomains.add(domain);
                    displayEntries.push([ domain, 0 ]);
                }
            });
        }
        if (displayEntries.length === 0) {
            siteVolumeListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No custom websites configured.</li>';
            return;
        }
        displayEntries.forEach(([domain, volume]) => {
            const li = document.createElement("li");
            li.className = "site-volume-item";
            const pct = Math.round(Number(volume) * 100);
            const isBoost = pct > 100;
            const hasMuteRule = Boolean(siteMuteRules && (siteMuteRules[domain] === "mute" || siteMuteRules[domain] === "muted"));
            const isMuted = pct === 0 || hasMuteRule;
            let badgeClass = "normal";
            let badgeLabel = `${pct}%`;
            if (isMuted) {
                badgeClass = "muted";
                badgeLabel = hasMuteRule && pct > 0 ? `Muted (${pct}%)` : "Muted (0%)";
            } else if (isBoost) {
                badgeClass = "boost";
                badgeLabel = `${pct}% (Boost)`;
            }
            const span = document.createElement("span");
            span.textContent = domain;
            const rightDiv = document.createElement("div");
            rightDiv.className = "site-volume-right";
            const badge = document.createElement("span");
            badge.className = `site-volume-badge ${badgeClass}`;
            badge.textContent = badgeLabel;
            const btn = document.createElement("button");
            btn.className = "site-volume-delete-btn";
            btn.dataset.domain = domain;
            btn.title = `Remove volume rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove volume rule for ${domain}`);
            btn.textContent = "×";
            rightDiv.appendChild(badge);
            rightDiv.appendChild(btn);
            li.appendChild(span);
            li.appendChild(rightDiv);
            siteVolumeListEl.appendChild(li);
        });
    }
    if (siteVolumeListEl) {
        siteVolumeListEl.addEventListener("click", e => {
            if (e.target.classList.contains("site-volume-delete-btn")) {
                const domain = e.target.dataset.domain;
                delete siteVolumes[domain];
                if (siteMuteRules) delete siteMuteRules[domain];
                renderSiteVolumes();
                triggerAutoSave();
            }
        });
    }
    if (addSiteVolumeBtn) {
        addSiteVolumeBtn.addEventListener("click", () => {
            if (!newSiteVolumeDomain) return;
            const domain = sanitizeDomainInput(newSiteVolumeDomain.value);
            if (!domain) return;
            const isMuted = Boolean(newSiteVolumeValue && parseFloat(newSiteVolumeValue.value) === 0);
            if (isMuted) {
                siteVolumes[domain] = 0;
                siteMuteRules[domain] = "mute";
            } else {
                let rawVal = parseFloat(newSiteVolumeValue.value);
                if (isNaN(rawVal) || rawVal < 0) rawVal = 100;
                rawVal = Math.min(600, rawVal);
                const isBoost = volumeBoostSwitch && volumeBoostSwitch.checked;
                if (rawVal > 100 && !isBoost) {
                    const proceed = confirm("Volume rules above 100% require Volume Boost. Enable it?");
                    if (proceed) {
                        if (volumeBoostSwitch) {
                            volumeBoostSwitch.checked = true;
                            syncSwitchAria(volumeBoostSwitch);
                        }
                        if (defaultVolumeInput) defaultVolumeInput.max = "600";
                    } else {
                        return;
                    }
                }
                siteVolumes[domain] = Math.round(rawVal) / 100;
                delete siteMuteRules[domain];
            }
            renderSiteVolumes();
            newSiteVolumeDomain.value = "";
            newSiteVolumeValue.value = "100";
            triggerAutoSave();
        });
    }
    if (newSiteVolumeDomain) {
        newSiteVolumeDomain.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSiteVolumeBtn.click();
        });
    }
    if (newSiteVolumeValue) {
        newSiteVolumeValue.addEventListener("input", () => {
            const raw = parseFloat(newSiteVolumeValue.value);
            if (!isNaN(raw) && raw > 600) {
                newSiteVolumeValue.value = 600;
            }
        });
        newSiteVolumeValue.addEventListener("blur", () => {
            const raw = parseFloat(newSiteVolumeValue.value);
            if (isNaN(raw) || raw < 0) {
                newSiteVolumeValue.value = "100";
            } else if (raw > 600) {
                newSiteVolumeValue.value = 600;
            }
        });
        newSiteVolumeValue.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSiteVolumeBtn.click();
        });
    }
    function renderSiteLoopRules() {
        if (!siteLoopListEl) return;
        siteLoopListEl.innerHTML = "";
        const entries = Object.entries(siteLoopRules);
        if (entries.length === 0) {
            siteLoopListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No custom websites configured.</li>';
            return;
        }
        entries.forEach(([domain, mode]) => {
            const li = document.createElement("li");
            li.className = "site-loop-item";
            const isLoop = mode === "loop";
            const badgeLabel = isLoop ? "Loop" : "Don't Loop";
            const badgeClass = isLoop ? "loop" : "unloop";
            const span = document.createElement("span");
            span.textContent = domain;
            const rightDiv = document.createElement("div");
            rightDiv.className = "site-loop-right";
            const badge = document.createElement("span");
            badge.className = `site-loop-badge ${badgeClass}`;
            badge.textContent = badgeLabel;
            const btn = document.createElement("button");
            btn.className = "site-loop-delete-btn";
            btn.dataset.domain = domain;
            btn.title = `Remove loop rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove loop rule for ${domain}`);
            btn.textContent = "×";
            rightDiv.appendChild(badge);
            rightDiv.appendChild(btn);
            li.appendChild(span);
            li.appendChild(rightDiv);
            siteLoopListEl.appendChild(li);
        });
    }
    if (siteLoopListEl) {
        siteLoopListEl.addEventListener("click", e => {
            if (e.target.classList.contains("site-loop-delete-btn")) {
                const domain = e.target.dataset.domain;
                delete siteLoopRules[domain];
                renderSiteLoopRules();
                triggerAutoSave();
            }
        });
    }
    if (addSiteLoopBtn) {
        addSiteLoopBtn.addEventListener("click", () => {
            if (!newSiteLoopDomain) return;
            const domain = sanitizeDomainInput(newSiteLoopDomain.value);
            if (!domain) return;
            const mode = newSiteLoopMode && newSiteLoopMode.value || "loop";
            siteLoopRules[domain] = mode;
            renderSiteLoopRules();
            newSiteLoopDomain.value = "";
            triggerAutoSave();
        });
    }
    if (newSiteLoopDomain) {
        newSiteLoopDomain.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSiteLoopBtn.click();
        });
    }
    function renderSitePlayRules() {
        if (!sitePlayListEl) return;
        sitePlayListEl.innerHTML = "";
        const entries = Object.entries(sitePlayRules);
        if (entries.length === 0) {
            sitePlayListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No custom websites configured.</li>';
            return;
        }
        entries.forEach(([domain, mode]) => {
            const isPlay = mode === "play";
            const label = isPlay ? "Play" : "Pause";
            const badgeClass = isPlay ? "play" : "pause";
            const li = document.createElement("li");
            li.className = "site-play-item";
            const span = document.createElement("span");
            span.title = domain;
            span.textContent = domain;
            const rightDiv = document.createElement("div");
            rightDiv.className = "site-play-right";
            const badge = document.createElement("span");
            badge.className = `site-play-badge ${badgeClass}`;
            badge.textContent = label;
            const btn = document.createElement("button");
            btn.className = "site-play-delete-btn";
            btn.dataset.domain = domain;
            btn.title = `Remove play/pause rule for ${domain}`;
            btn.setAttribute("aria-label", `Remove play/pause rule for ${domain}`);
            btn.textContent = "×";
            rightDiv.appendChild(badge);
            rightDiv.appendChild(btn);
            li.appendChild(span);
            li.appendChild(rightDiv);
            sitePlayListEl.appendChild(li);
        });
    }
    if (sitePlayListEl) {
        sitePlayListEl.addEventListener("click", e => {
            if (e.target.classList.contains("site-play-delete-btn")) {
                const domain = e.target.dataset.domain;
                delete sitePlayRules[domain];
                renderSitePlayRules();
                triggerAutoSave();
            }
        });
    }
    if (addSitePlayBtn) {
        addSitePlayBtn.addEventListener("click", () => {
            if (!newSitePlayDomain) return;
            const domain = sanitizeDomainInput(newSitePlayDomain.value);
            if (!domain) return;
            const mode = newSitePlayMode && newSitePlayMode.value || "pause";
            sitePlayRules[domain] = mode;
            renderSitePlayRules();
            newSitePlayDomain.value = "";
            triggerAutoSave();
        });
    }
    if (newSitePlayDomain) {
        newSitePlayDomain.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addSitePlayBtn.click();
        });
    }
    function renderAutoScrollCustomList() {
        if (!autoScrollCustomListEl) return;
        autoScrollCustomListEl.innerHTML = "";
        if (autoScrollShortsCustom.length === 0) {
            autoScrollCustomListEl.innerHTML = '<li style="font-size:12px;color:var(--text-dim);font-style:italic;">No auto-scroll websites configured.</li>';
            return;
        }
        autoScrollShortsCustom.forEach((pat, index) => {
            const li = document.createElement("li");
            li.className = "auto-scroll-custom-item";
            const span = document.createElement("span");
            const code = document.createElement("code");
            code.textContent = pat;
            span.appendChild(code);
            const btn = document.createElement("button");
            btn.className = "auto-scroll-delete-btn";
            btn.dataset.index = index;
            btn.title = `Remove auto-scroll rule for ${pat}`;
            btn.setAttribute("aria-label", `Remove auto-scroll rule for ${pat}`);
            btn.textContent = "×";
            li.appendChild(span);
            li.appendChild(btn);
            autoScrollCustomListEl.appendChild(li);
        });
    }
    if (autoScrollShortsSwitch) {
        autoScrollShortsSwitch.addEventListener("change", () => {
            triggerAutoSave(autoScrollShortsSwitch.checked ? "Auto-Scroll Short Form Content enabled" : "Auto-Scroll Short Form Content disabled");
        });
    }
    if (addAutoScrollBtn && newAutoScrollPattern) {
        addAutoScrollBtn.addEventListener("click", () => {
            let val = newAutoScrollPattern.value.trim().toLowerCase();
            if (!val) return;
            val = val.replace(/^https?:\/\//, "").replace(/^www\./, "");
            if (val && !autoScrollShortsCustom.includes(val)) {
                autoScrollShortsCustom.push(val);
                renderAutoScrollCustomList();
                newAutoScrollPattern.value = "";
                triggerAutoSave();
            }
        });
        newAutoScrollPattern.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") addAutoScrollBtn.click();
        });
    }
    if (autoScrollCustomListEl) {
        autoScrollCustomListEl.addEventListener("click", e => {
            if (e.target.classList.contains("auto-scroll-delete-btn")) {
                const idx = parseInt(e.target.dataset.index, 10);
                if (!isNaN(idx) && idx >= 0 && idx < autoScrollShortsCustom.length) {
                    autoScrollShortsCustom.splice(idx, 1);
                    renderAutoScrollCustomList();
                    triggerAutoSave();
                }
            }
        });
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
                    if (!k || BLOCKED_PROTOTYPE_KEYS.has(k)) continue;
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
        const numericFieldBounds = {
            maxSpeed: {
                min: 2,
                max: 16,
                def: 4,
                int: false
            },
            shortSkipDuration: {
                min: 1,
                max: 60,
                def: 5,
                int: true
            },
            longSkipDuration: {
                min: 5,
                max: 300,
                def: 10,
                int: true
            },
            holdSpaceSpeed: {
                min: .1,
                max: 16,
                def: 2,
                int: false
            },
            favoriteSpeed: {
                min: .1,
                max: 16,
                def: 1.5,
                int: false
            },
            superSpeed: {
                min: .1,
                max: 16,
                def: 2.5,
                int: false
            },
            defaultSpeed: {
                min: .1,
                max: 16,
                def: 1,
                int: false
            },
            defaultVolume: {
                min: 0,
                max: 6,
                def: 1,
                int: false
            },
            hideControlsDuration: {
                min: 0,
                max: 60,
                def: 0,
                int: false
            },
            hideCursorTimeout: {
                min: .5,
                max: 30,
                def: 2.5,
                int: false
            },
            autoHideButtonsTimeout: {
                min: 500,
                max: 3e4,
                def: 2500,
                int: true
            },
            autoMinimizeTimeout: {
                min: 500,
                max: 3e4,
                def: 2500,
                int: true
            },
            controlsFadeInDelay: {
                min: 0,
                max: 2,
                def: .2,
                int: false
            },
            autoReactivateDelay: {
                min: 0,
                max: 60,
                def: 0,
                int: false
            },
            holdToReactivateDelay: {
                min: 0,
                max: 60,
                def: 0,
                int: false
            },
            speedJump: {
                min: .05,
                max: 2,
                def: .25,
                int: false
            },
            volumeJump: {
                min: .01,
                max: 1,
                def: .05,
                int: false
            },
            opacity: {
                min: .3,
                max: 1,
                def: .9,
                int: false
            },
            overlaySize: {
                min: .6,
                max: 1.5,
                def: 1,
                int: false
            }
        };
        for (const [field, bounds] of Object.entries(numericFieldBounds)) {
            if (clean[field] !== undefined) {
                clean[field] = clampNumber(clean[field], bounds.min, bounds.max, bounds.def, bounds.int);
            }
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
    function mergeSiteDict(baseDict, storageDict, localDict) {
        const result = Object.create(null);
        const base = baseDict || {};
        const storage = storageDict || {};
        const local = localDict || {};
        const allKeys = new Set([ ...Object.keys(storage), ...Object.keys(local) ]);
        for (const key of allKeys) {
            if (!key || BLOCKED_PROTOTYPE_KEYS.has(key)) continue;
            const inStorage = Object.hasOwn(storage, key);
            const inLocal = Object.hasOwn(local, key);
            const inBase = Object.hasOwn(base, key);
            if (inLocal && inStorage) {
                if (local[key] !== base[key]) {
                    result[key] = local[key];
                } else {
                    result[key] = storage[key];
                }
            } else if (inLocal && !inStorage) {
                if (!inBase) {
                    result[key] = local[key];
                }
            } else if (!inLocal && inStorage) {
                if (!inBase) {
                    result[key] = storage[key];
                }
            }
        }
        return result;
    }
    function mergeSiteArray(baseArr, storageArr, localArr) {
        const baseSet = new Set(baseArr || []);
        const storageSet = new Set(storageArr || []);
        const localSet = new Set(localArr || []);
        const resultSet = new Set;
        for (const item of storageSet) {
            if (baseSet.has(item) && !localSet.has(item)) {
                continue;
            }
            resultSet.add(item);
        }
        for (const item of localSet) {
            if (baseSet.has(item) && !storageSet.has(item)) {
                continue;
            }
            resultSet.add(item);
        }
        return Array.from(resultSet);
    }
    function buildConfigFromUI(baseConfig = currentConfig) {
        const latestConfig = baseConfig || {};
        const mergedExcludedDomains = mergeSiteArray(syncedDomainRules ? syncedDomainRules.excludedDomains : [], latestConfig.excludedDomains, excludedDomains);
        const mergedSiteControlsRules = mergeSiteArray(syncedDomainRules ? syncedDomainRules.siteControlsRules : [], latestConfig.siteControlsRules, siteControlsRules);
        const mergedSiteSpeeds = mergeSiteDict(syncedDomainRules ? syncedDomainRules.siteSpeeds : null, latestConfig.siteSpeeds, siteSpeeds);
        const mergedSiteVolumes = mergeSiteDict(syncedDomainRules ? syncedDomainRules.siteVolumes : null, latestConfig.siteVolumes, siteVolumes);
        const mergedSiteMuteRules = mergeSiteDict(syncedDomainRules ? syncedDomainRules.siteMuteRules : null, latestConfig.siteMuteRules, siteMuteRules);
        const mergedSiteLoopRules = mergeSiteDict(syncedDomainRules ? syncedDomainRules.siteLoopRules : null, latestConfig.siteLoopRules, siteLoopRules);
        const mergedSitePlayRules = mergeSiteDict(syncedDomainRules ? syncedDomainRules.sitePlayRules : null, latestConfig.sitePlayRules, sitePlayRules);
        return {
            ...latestConfig,
            theme: currentTheme,
            buttonBgColor: buttonBgColorInput ? buttonBgColorInput.value : latestConfig.buttonBgColor || "#181926",
            activeColor: activeColorInput ? activeColorInput.value : latestConfig.activeColor || "#38bdf8",
            buttonsColor: buttonsColorInput ? buttonsColorInput.value : latestConfig.buttonsColor || "#bae6fd",
            activeStateColor: activeStateColorInput ? activeStateColorInput.value : latestConfig.activeStateColor || "#a855f7",
            speedJump: speedJumpSelect ? clampNumber(speedJumpSelect.value, .05, 2, .25) : clampNumber(latestConfig.speedJump, .05, 2, .25),
            volumeJump: volumeJumpSelect ? clampNumber(volumeJumpSelect.value, .01, 1, .05) : clampNumber(latestConfig.volumeJump, .01, 1, .05),
            maxSpeed: maxSpeedInput ? clampNumber(maxSpeedInput.value, 2, 16, 4) : clampNumber(latestConfig.maxSpeed, 2, 16, 4),
            favoriteSpeed: favoriteSpeedInput ? clampNumber(favoriteSpeedInput.value, .1, 16, 1.5) : clampNumber(latestConfig.favoriteSpeed, .1, 16, 1.5),
            superSpeed: superSpeedInput ? clampNumber(superSpeedInput.value, .1, 16, 2.5) : clampNumber(latestConfig.superSpeed, .1, 16, 2.5),
            holdSpaceSpeedEnabled: holdSpaceSpeedSwitch ? holdSpaceSpeedSwitch.checked : true,
            doubleTapPlayPauseAction: doubleTapPlayPauseActionSelect ? doubleTapPlayPauseActionSelect.value : "default",
            holdSpaceSpeed: holdSpaceSpeedInput ? clampNumber(holdSpaceSpeedInput.value, .1, 16, 2) : clampNumber(latestConfig.holdSpaceSpeed, .1, 16, 2),
            persistentSpeedBoostHUD: persistentSpeedBoostHUDSwitch ? persistentSpeedBoostHUDSwitch.checked : true,
            shortSkipDuration: shortSkipInput ? clampNumber(shortSkipInput.value, 1, 60, 5, true) : clampNumber(latestConfig.shortSkipDuration, 1, 60, 5, true),
            longSkipDuration: longSkipInput ? clampNumber(longSkipInput.value, 5, 300, 10, true) : clampNumber(latestConfig.longSkipDuration, 5, 300, 10, true),
            autoMinimize: autoMinimizeSwitch ? autoMinimizeSwitch.checked : latestConfig.autoMinimize !== false,
            autoMinimizeTimeout: autoMinimizeTimeoutInput ? Math.round(clampNumber(autoMinimizeTimeoutInput.value, .5, 30, 2.5) * 1e3) : clampNumber(latestConfig.autoMinimizeTimeout, 500, 3e4, 2500, true),
            autoHideButtons: autoHideButtonsSwitch ? autoHideButtonsSwitch.checked : latestConfig.autoHideButtons !== false,
            autoHideButtonsTimeout: autoHideButtonsTimeoutInput ? Math.round(clampNumber(autoHideButtonsTimeoutInput.value, .5, 30, 2.5) * 1e3) : clampNumber(latestConfig.autoHideButtonsTimeout, 500, 3e4, 2500, true),
            hideCursorOnInactivity: hideCursorOnInactivitySwitch ? hideCursorOnInactivitySwitch.checked : true,
            hideCursorTimeout: hideCursorTimeoutInput ? clampNumber(hideCursorTimeoutInput.value, .5, 30, 2.5) : clampNumber(latestConfig.hideCursorTimeout, .5, 30, 2.5),
            showHotkeyHUD: showHotkeyHUDSwitch ? showHotkeyHUDSwitch.checked : latestConfig.showHotkeyHUD !== false,
            defaultHidden: defaultHiddenSwitch ? defaultHiddenSwitch.checked : !!latestConfig.defaultHidden,
            defaultSpeedEnabled: defaultSpeedEnabledSwitch ? defaultSpeedEnabledSwitch.checked : !!latestConfig.defaultSpeedEnabled,
            defaultSpeed: defaultSpeedInput ? clampNumber(defaultSpeedInput.value, .1, 16, 1) : clampNumber(latestConfig.defaultSpeed, .1, 16, 1),
            defaultVolumeEnabled: defaultVolumeEnabledSwitch ? defaultVolumeEnabledSwitch.checked : !!latestConfig.defaultVolumeEnabled,
            defaultVolume: defaultVolumeInput ? clampNumber(defaultVolumeInput.value, 0, volumeBoostSwitch && volumeBoostSwitch.checked ? 600 : 100, 100) / 100 : clampNumber(latestConfig.defaultVolume !== undefined ? latestConfig.defaultVolume * 100 : 100, 0, 600, 100) / 100,
            videoControls: [ ...videoControlsOrder ],
            videoControlsFullOrder: [ ...videoControlsFullOrder ],
            controllerPosition: controllerPositionSelect ? controllerPositionSelect.value : latestConfig.controllerPosition || "topLeft",
            resetPositionOnHide: resetPositionOnHideSwitch ? resetPositionOnHideSwitch.checked : true,
            controlsTrigger: controlsTriggerSelect ? controlsTriggerSelect.value : latestConfig.controlsTrigger || "hover",
            controlsFadeInDelay: controlsFadeInDelayInput ? clampNumber(controlsFadeInDelayInput.value, 0, 2, .2) : clampNumber(latestConfig.controlsFadeInDelay, 0, 2, .2),
            hideControlsDuration: hideControlsDurationInput ? clampNumber(hideControlsDurationInput.value, 0, 60, 0) : clampNumber(latestConfig.hideControlsDuration, 0, 60, 0),
            defaultProgressBar: defaultProgressBarSwitch ? defaultProgressBarSwitch.checked : false,
            volumeBoostEnabled: volumeBoostSwitch ? volumeBoostSwitch.checked : false,
            backgroundPlay: backgroundPlaySwitch ? backgroundPlaySwitch.checked : true,
            singleVideoFocusMode: focusModeScopeSelect ? focusModeScopeSelect.value !== "off" : false,
            focusModeScope: focusModeScopeSelect ? focusModeScopeSelect.value === "allTabs" ? "allTabs" : focusModeScopeSelect.value === "samePage" ? "samePage" : "off" : "off",
            pauseAllIncludeAudio: pauseAllIncludeAudioSwitch ? pauseAllIncludeAudioSwitch.checked : false,
            feedAutoScanScroll: feedAutoScanScrollSwitch ? feedAutoScanScrollSwitch.checked : true,
            pauseAllIncludeExcluded: pauseAllIncludeExcludedSwitch ? pauseAllIncludeExcludedSwitch.checked : false,
            muteAllIncludeExcluded: muteAllIncludeExcludedSwitch ? muteAllIncludeExcludedSwitch.checked : false,
            cleanViewKeepSubtitles: cleanViewKeepSubtitlesSwitch ? cleanViewKeepSubtitlesSwitch.checked : true,
            opacity: opacityInput ? clampNumber(opacityInput.value, .3, 1, .9) : clampNumber(latestConfig.opacity, .3, 1, .9),
            overlaySize: overlaySizeInput ? clampNumber(overlaySizeInput.value, .6, 1.5, 1) : clampNumber(latestConfig.overlaySize, .6, 1.5, 1),
            glowEnabled: glowEnabledSwitch ? glowEnabledSwitch.checked : latestConfig.glowEnabled !== false,
            showTooltips: showTooltipsSwitch ? showTooltipsSwitch.checked : latestConfig.showTooltips !== false,
            excludedDomains: mergedExcludedDomains,
            siteControlsRules: mergedSiteControlsRules,
            siteSpeeds: mergedSiteSpeeds,
            siteVolumes: mergedSiteVolumes,
            defaultVideoState: defaultVideoStateSelect ? defaultVideoStateSelect.value : "doNothing",
            defaultMuted: Boolean(defaultVolumeEnabledSwitch && defaultVolumeEnabledSwitch.checked && defaultVolumeInput && parseFloat(defaultVolumeInput.value) === 0),
            defaultAudioState: defaultVolumeEnabledSwitch && defaultVolumeEnabledSwitch.checked && defaultVolumeInput && parseFloat(defaultVolumeInput.value) === 0 ? "mute" : "doNothing",
            siteMuteRules: mergedSiteMuteRules,
            defaultLoopState: defaultLoopStateSelect ? defaultLoopStateSelect.value : "doNothing",
            siteLoopRules: mergedSiteLoopRules,
            sitePlayRules: mergedSitePlayRules,
            autoScrollShorts: autoScrollShortsSwitch ? autoScrollShortsSwitch.checked : false,
            autoScrollShortsCustom: autoScrollShortsCustom,
            segmentControl1To9: segmentControl1To9Select ? segmentControl1To9Select.value : "force",
            scrollWheelAction: scrollWheelActionSelect ? scrollWheelActionSelect.value : "doNothing",
            shiftScrollWheelAction: shiftScrollWheelActionSelect ? shiftScrollWheelActionSelect.value : "doNothing",
            holdClickAction: holdClickActionSelect ? holdClickActionSelect.value : "boost",
            deactivateHotkeyMode: deactivateHotkeyModeSelect ? deactivateHotkeyModeSelect.value : latestConfig.deactivateHotkeyMode || "deactivateOnly",
            autoReactivateDelay: autoReactivateDelayInput ? clampNumber(autoReactivateDelayInput.value, 0, 60, 0) : clampNumber(latestConfig.autoReactivateDelay, 0, 60, 0),
            holdToReactivateDelay: holdToReactivateDelayInput ? clampNumber(holdToReactivateDelayInput.value, 0, 60, 0) : clampNumber(latestConfig.holdToReactivateDelay, 0, 60, 0),
            dismissedSettingsReloadTip: latestConfig.dismissedSettingsReloadTip !== undefined ? latestConfig.dismissedSettingsReloadTip : localStorage.getItem("gvc_dismissed_settings_reload_tip") === "true",
            dismissedPopupReloadTip: latestConfig.dismissedPopupReloadTip !== undefined ? latestConfig.dismissedPopupReloadTip : localStorage.getItem("gvc_dismissed_popup_reload_tip") === "true",
            dismissedReviewBanner: latestConfig.dismissedReviewBanner !== undefined ? latestConfig.dismissedReviewBanner : localStorage.getItem("gvc_dismissed_review_banner") === "true",
            dismissedSettingsReview: latestConfig.dismissedSettingsReview !== undefined ? latestConfig.dismissedSettingsReview : localStorage.getItem("gvc_dismissed_settings_review") === "true",
            uiTheme: uiThemeSelect ? uiThemeSelect.value : latestConfig.uiTheme || "auto",
            keyboardLayout: currentLayout,
            keyboardShortcuts: currentShortcuts,
            layoutDetected: true,
            shortcutsDefaultsUpdatedV2: true,
            shortcutsDefaultsUpdatedV3: true,
            shortcutsDefaultsUpdatedV4: true,
            shortcutsDefaultsUpdatedV5: true
        };
    }
    async function saveSettings(customToastMsg = null) {
        if (isSavingInProgress) {
            pendingSaveRequest = {
                customToastMsg: customToastMsg || pendingSaveRequest && pendingSaveRequest.customToastMsg
            };
            return;
        }
        const tier = storageWriteLimiter.getTier();
        if (tier === "stopped") {
            const delay = storageWriteLimiter.getNextAvailableSlotDelay();
            if (rateLimitQueueTimer) clearTimeout(rateLimitQueueTimer);
            rateLimitQueueTimer = setTimeout(() => {
                rateLimitQueueTimer = null;
                saveSettings(customToastMsg);
            }, delay);
            return;
        }
        isSavingInProgress = true;
        let latestConfig = currentConfig || {};
        if (typeof chrome !== "undefined" && chrome.storage) {
            if (chrome.storage.sync) {
                try {
                    const stored = await chrome.storage.sync.get("config");
                    if (stored && stored.config) {
                        latestConfig = {
                            ...latestConfig,
                            ...stored.config
                        };
                    }
                } catch (e) {}
            }
            if (chrome.storage.local) {
                try {
                    const storedLocal = await chrome.storage.local.get("config");
                    if (storedLocal && storedLocal.config) {
                        latestConfig = {
                            ...latestConfig,
                            ...storedLocal.config
                        };
                    }
                } catch (e) {}
            }
        }
        const updated = buildConfigFromUI(latestConfig);
        const cleanUpdated = compactConfig(updated);
        lastSavedConfigSnapshot = JSON.stringify(cleanUpdated);
        try {
            localStorage.setItem("gvc_ui_theme", updated.uiTheme || "auto");
        } catch (e) {}
        let saveSuccess = false;
        let savedToLocalFallback = false;
        let saveError = null;
        let fallbackReason = null;
        try {
            if (typeof chrome !== "undefined" && chrome.storage) {
                const byteLen = getConfigByteLength({
                    config: cleanUpdated
                });
                const SYNC_ITEM_SAFE_LIMIT = 8100;
                if (byteLen <= SYNC_ITEM_SAFE_LIMIT && chrome.storage.sync) {
                    try {
                        await chrome.storage.sync.set({
                            config: cleanUpdated
                        });
                        saveSuccess = true;
                        storageWriteLimiter.recordWrite();
                        if (chrome.storage.local) {
                            await chrome.storage.local.remove("config").catch(() => {});
                        }
                    } catch (syncErr) {
                        const syncErrMsg = syncErr && (syncErr.message || (typeof syncErr === "string" ? syncErr : "")) || "";
                        const syncErrName = syncErr && syncErr.name || "";
                        const isRateLimit = /MAX_WRITE_OPERATIONS/i.test(syncErrMsg);
                        const isQuota = isRateLimit || syncErrName === "QuotaExceededError" || /quota/i.test(syncErrMsg);
                        if (isRateLimit) {
                            while (storageWriteLimiter.writeTimestamps.length < 100) {
                                storageWriteLimiter.recordWrite();
                            }
                        }
                        if (chrome.storage.local) {
                            await chrome.storage.local.set({
                                config: cleanUpdated
                            });
                            saveSuccess = true;
                            savedToLocalFallback = true;
                            fallbackReason = isRateLimit ? "rateLimit" : isQuota ? "quota" : "syncUnavailable";
                            if (!isRateLimit && chrome.storage.sync) {
                                chrome.storage.sync.remove("config").catch(() => {});
                            }
                            if (isRateLimit) {
                                scheduleAutoSave(storageWriteLimiter.getNextAvailableSlotDelay(), customToastMsg);
                            }
                        } else {
                            throw syncErr;
                        }
                    }
                } else if (chrome.storage.local) {
                    await chrome.storage.local.set({
                        config: cleanUpdated
                    });
                    saveSuccess = true;
                    savedToLocalFallback = true;
                    fallbackReason = "quota";
                    if (chrome.storage.sync) {
                        chrome.storage.sync.remove("config").catch(() => {});
                    }
                } else {
                    throw new Error("Storage quota exceeded: item exceeds 8,192 bytes and local storage is unavailable.");
                }
            }
        } catch (e) {
            saveError = e;
            console.error("Failed to save settings:", e);
        } finally {
            isSavingInProgress = false;
            if (pendingSaveRequest) {
                const nextToast = pendingSaveRequest.customToastMsg;
                pendingSaveRequest = null;
                const currentTier = storageWriteLimiter.getTier();
                scheduleAutoSave(currentTier === "guard-free" ? 50 : 250, nextToast);
            }
        }
        if (saveSuccess) {
            currentConfig = cleanUpdated;
            if (Array.isArray(cleanUpdated.videoControls)) {
                videoControlsOrder = [ ...cleanUpdated.videoControls ];
            }
            syncedDomainRules = {
                siteSpeeds: toSafeDomainDict(cleanUpdated.siteSpeeds),
                siteVolumes: toSafeDomainDict(cleanUpdated.siteVolumes),
                siteMuteRules: toSafeDomainDict(cleanUpdated.siteMuteRules),
                siteLoopRules: toSafeDomainDict(cleanUpdated.siteLoopRules),
                sitePlayRules: toSafeDomainDict(cleanUpdated.sitePlayRules),
                excludedDomains: [ ...cleanUpdated.excludedDomains || [] ],
                siteControlsRules: [ ...cleanUpdated.siteControlsRules || [] ]
            };
            excludedDomains = [ ...cleanUpdated.excludedDomains || [] ];
            siteControlsRules = [ ...cleanUpdated.siteControlsRules || [] ];
            siteSpeeds = toSafeDomainDict(cleanUpdated.siteSpeeds);
            siteVolumes = toSafeDomainDict(cleanUpdated.siteVolumes);
            siteMuteRules = toSafeDomainDict(cleanUpdated.siteMuteRules);
            siteLoopRules = toSafeDomainDict(cleanUpdated.siteLoopRules);
            sitePlayRules = toSafeDomainDict(cleanUpdated.sitePlayRules);
            if (savedToLocalFallback) {
                if (fallbackReason === "rateLimit") {
                    showToast("Sync write limit reached. Settings saved locally and will sync shortly.");
                } else {
                    showToast("Sync storage quota exceeded (8KB limit). Settings saved locally.", "warning");
                }
            } else if (customToastMsg) {
                showToast(customToastMsg);
            }
        } else {
            const saveErrMsg = saveError && (saveError.message || (typeof saveError === "string" ? saveError : "")) || "";
            const saveErrName = saveError && saveError.name || "";
            const isRateLimit = /MAX_WRITE_OPERATIONS/i.test(saveErrMsg);
            const isQuota = saveErrName === "QuotaExceededError" || /quota/i.test(saveErrMsg);
            const errorMsg = isRateLimit ? "Sync write rate limit reached. Retrying automatically..." : isQuota ? "Failed to save: Chrome sync storage quota exceeded!" : "Failed to save settings to storage!";
            showToast(errorMsg, true);
        }
    }
    const flushPendingSettingsSave = () => {
        const hasPendingEdits = Boolean(autoSaveTimer || pendingSaveRequest || rateLimitQueueTimer);
        if (!hasPendingEdits) return;
        if (autoSaveTimer) {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = null;
        }
        if (rateLimitQueueTimer) {
            clearTimeout(rateLimitQueueTimer);
            rateLimitQueueTimer = null;
        }
        pendingSaveRequest = null;
        try {
            if (typeof chrome !== "undefined" && chrome.storage) {
                const quickConfig = compactConfig(buildConfigFromUI(currentConfig));
                currentConfig = quickConfig;
                lastSavedConfigSnapshot = JSON.stringify(quickConfig);
                const byteLen = typeof getConfigByteLength === "function" ? getConfigByteLength({
                    config: quickConfig
                }) : (new TextEncoder).encode(JSON.stringify({
                    config: quickConfig
                })).length;
                const isRateLimited = typeof storageWriteLimiter !== "undefined" && storageWriteLimiter && storageWriteLimiter.getTier() === "stopped";
                if (!isRateLimited && byteLen <= 8100 && chrome.storage.sync) {
                    if (typeof storageWriteLimiter !== "undefined" && storageWriteLimiter) {
                        storageWriteLimiter.recordWrite();
                    }
                    chrome.storage.sync.set({
                        config: quickConfig
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            const errMsg = chrome.runtime.lastError.message || "";
                            if (chrome.storage.local) {
                                chrome.storage.local.set({
                                    config: quickConfig
                                }, () => {
                                    if (!chrome.runtime.lastError && !/MAX_WRITE_OPERATIONS/i.test(errMsg) && chrome.storage.sync) {
                                        chrome.storage.sync.remove("config");
                                    }
                                });
                            }
                        } else if (chrome.storage.local) {
                            chrome.storage.local.remove("config");
                        }
                    });
                } else if (chrome.storage.local) {
                    chrome.storage.local.set({
                        config: quickConfig
                    }, () => {
                        if (!chrome.runtime.lastError && byteLen > 8100 && chrome.storage.sync) {
                            chrome.storage.sync.remove("config");
                        }
                    });
                }
            }
        } catch (e) {
            console.error("Failed to save pending changes during pagehide:", e);
        }
    };
    window.addEventListener("pagehide", flushPendingSettingsSave);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            flushPendingSettingsSave();
        }
    });
    function updateDefaultSpeedOverrideState() {
        const isEnabled = defaultSpeedEnabledSwitch ? defaultSpeedEnabledSwitch.checked : false;
        if (defaultSpeedRow) {
            defaultSpeedRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (defaultSpeedInput) {
            defaultSpeedInput.disabled = !isEnabled;
        }
    }
    function updateDefaultVolumeOverrideState() {
        const isEnabled = defaultVolumeEnabledSwitch ? defaultVolumeEnabledSwitch.checked : false;
        if (defaultVolumeRow) {
            defaultVolumeRow.classList.toggle("is-disabled", !isEnabled);
        }
        if (defaultVolumeInput) {
            defaultVolumeInput.disabled = !isEnabled;
        }
    }
    if (defaultSpeedEnabledSwitch) {
        defaultSpeedEnabledSwitch.addEventListener("change", () => {
            updateDefaultSpeedOverrideState();
            triggerAutoSave(defaultSpeedEnabledSwitch.checked ? "Override Default Speed enabled" : "Override Default Speed disabled");
        });
    }
    if (defaultVolumeEnabledSwitch) {
        defaultVolumeEnabledSwitch.addEventListener("change", () => {
            updateDefaultVolumeOverrideState();
            triggerAutoSave(defaultVolumeEnabledSwitch.checked ? "Override Default Volume enabled" : "Override Default Volume disabled");
        });
    }
    function getEffectiveMaxSpeed() {
        const raw = maxSpeedInput ? parseFloat(maxSpeedInput.value) : committedMaxSpeed;
        if (isNaN(raw) || raw <= 0) return 5;
        return Math.max(2, Math.min(16, raw));
    }
    let isPromptingMaxSpeed = false;
    function ensureMaxSpeedForValue(val, label) {
        const curMax = committedMaxSpeed;
        if (val <= curMax) return true;
        const targetMax = Math.max(2, Math.min(16, Math.round(val * 100) / 100));
        isPromptingMaxSpeed = true;
        const proceed = confirm(`Setting ${label} to ${val.toFixed(2)}x exceeds your Maximum Speed (${curMax.toFixed(2)}x). Raise Maximum Speed to ${targetMax.toFixed(2)}x?`);
        isPromptingMaxSpeed = false;
        if (proceed) {
            if (maxSpeedInput) maxSpeedInput.value = String(targetMax);
            committedMaxSpeed = targetMax;
            return true;
        }
        return false;
    }
    if (defaultSpeedInput) {
        let focusVal = null;
        defaultSpeedInput.addEventListener("focus", () => {
            focusVal = defaultSpeedInput.value;
        });
        defaultSpeedInput.addEventListener("input", () => {
            const raw = parseFloat(defaultSpeedInput.value);
            if (!isNaN(raw) && raw > getEffectiveMaxSpeed()) return;
            scheduleAutoSave(400);
        });
        const handleDefaultSpeedCommit = () => {
            if (isPromptingMaxSpeed) return;
            let val = parseFloat(defaultSpeedInput.value);
            if (isNaN(val) || val < .1) val = 1; else if (val > 16) val = 16;
            val = Math.round(val * 100) / 100;
            if (val > getEffectiveMaxSpeed()) {
                if (!ensureMaxSpeedForValue(val, "Default Speed")) {
                    const revertStr = focusVal !== null ? focusVal : String(Number((currentConfig.defaultSpeed || 1).toFixed(2)));
                    defaultSpeedInput.value = revertStr;
                    return;
                }
            }
            const nextStr = String(Number(val.toFixed(2)));
            defaultSpeedInput.value = nextStr;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(200, `Default Video Speed set to ${val.toFixed(2)}x`);
        };
        defaultSpeedInput.addEventListener("blur", handleDefaultSpeedCommit);
        defaultSpeedInput.addEventListener("change", handleDefaultSpeedCommit);
        defaultSpeedInput.addEventListener("keydown", e => {
            if (e.isComposing || e.key === "Process") return;
            if (e.key === "Enter") {
                defaultSpeedInput.blur();
            }
        });
    }
    if (defaultVolumeInput) {
        let focusVal = null;
        defaultVolumeInput.addEventListener("focus", () => {
            focusVal = defaultVolumeInput.value;
        });
        defaultVolumeInput.addEventListener("input", () => {
            const raw = parseFloat(defaultVolumeInput.value);
            const isBoost = volumeBoostSwitch && volumeBoostSwitch.checked;
            if (!isNaN(raw) && raw > 600) {
                defaultVolumeInput.value = 600;
            }
            if (!isNaN(raw) && raw > 100 && !isBoost) {
                return;
            }
            scheduleAutoSave(400);
        });
        let defaultVolumePrompting = false;
        const handleDefaultVolumeCommit = () => {
            if (defaultVolumePrompting) return;
            let raw = parseFloat(defaultVolumeInput.value);
            if (isNaN(raw) || raw < 0) {
                defaultVolumeInput.value = "100";
                raw = 100;
            } else if (raw > 600) {
                defaultVolumeInput.value = "600";
                raw = 600;
            }
            const isBoost = volumeBoostSwitch && volumeBoostSwitch.checked;
            if (raw > 100 && !isBoost) {
                defaultVolumePrompting = true;
                const proceed = confirm("Default volume above 100% requires Volume Boost. Enable it?");
                defaultVolumePrompting = false;
                if (proceed) {
                    if (volumeBoostSwitch) {
                        volumeBoostSwitch.checked = true;
                        syncSwitchAria(volumeBoostSwitch);
                    }
                    defaultVolumeInput.max = "600";
                    focusVal = defaultVolumeInput.value;
                    triggerAutoSave("Volume Boost enabled (up to 600%)");
                    return;
                } else {
                    const revertStr = focusVal !== null ? focusVal : String(Math.round((currentConfig.defaultVolume ?? 1) * 100));
                    defaultVolumeInput.value = revertStr;
                    defaultVolumeInput.max = "600";
                    return;
                }
            }
            const nextStr = defaultVolumeInput.value;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(400, `Default Volume set to ${nextStr}%`);
        };
        defaultVolumeInput.addEventListener("blur", handleDefaultVolumeCommit);
        defaultVolumeInput.addEventListener("change", handleDefaultVolumeCommit);
        defaultVolumeInput.addEventListener("keydown", e => {
            if (e.isComposing || e.key === "Process") return;
            if (e.key === "Enter") {
                defaultVolumeInput.blur();
            }
        });
    }
    if (defaultVideoStateSelect) {
        defaultVideoStateSelect.addEventListener("change", () => {
            const label = defaultVideoStateSelect.options[defaultVideoStateSelect.selectedIndex].text;
            triggerAutoSave(`Default Video State set to: ${label}`);
        });
    }
    if (defaultLoopStateSelect) {
        defaultLoopStateSelect.addEventListener("change", () => {
            const label = defaultLoopStateSelect.options[defaultLoopStateSelect.selectedIndex].text;
            triggerAutoSave(`Default Loop State set to: ${label}`);
        });
    }
    if (defaultProgressBarSwitch) {
        defaultProgressBarSwitch.addEventListener("change", () => {
            notifyLiveTheme();
            triggerAutoSave(`Always Show Progress Bar ${defaultProgressBarSwitch.checked ? "Enabled" : "Disabled"}`);
        });
    }
    if (scrollWheelActionSelect) {
        scrollWheelActionSelect.addEventListener("change", () => {
            const label = scrollWheelActionSelect.options[scrollWheelActionSelect.selectedIndex].text;
            triggerAutoSave(`Scroll Wheel Action set to: ${label}`);
        });
    }
    if (shiftScrollWheelActionSelect) {
        shiftScrollWheelActionSelect.addEventListener("change", () => {
            const label = shiftScrollWheelActionSelect.options[shiftScrollWheelActionSelect.selectedIndex].text;
            triggerAutoSave(`Shift + Scroll Wheel Action set to: ${label}`);
        });
    }
    if (holdClickActionSelect) {
        holdClickActionSelect.addEventListener("change", () => {
            const label = holdClickActionSelect.options[holdClickActionSelect.selectedIndex].text;
            triggerAutoSave(`Hold Click Action set to: ${label}`);
        });
    }
    function isReservedSegmentNumber(code) {
        if (typeof code !== "string") return false;
        if (/^(Digit|Numpad)[0-9]$/.test(code)) return true;
        if (currentLayout === "azerty" && /^Shift\+Digit[0-9]$/.test(code)) return true;
        return false;
    }
    if (segmentControl1To9Select) {
        segmentControl1To9Select.addEventListener("change", () => {
            if (segmentControl1To9Select.value === "force") {
                const hasNumberHotkeys = ACTIONS.some(act => getKeysForAction(act.id, currentShortcuts).some(k => isReservedSegmentNumber(k)));
                if (hasNumberHotkeys) {
                    const proceed = confirm("Setting 0-9 Segment Control to Force will remove all assigned number and numpad hotkeys. Would you like to proceed?");
                    if (!proceed) {
                        segmentControl1To9Select.value = "doNothing";
                        return;
                    }
                    for (const act of ACTIONS) {
                        const keys = getKeysForAction(act.id, currentShortcuts);
                        const filtered = keys.filter(k => !isReservedSegmentNumber(k));
                        if (filtered.length !== keys.length) {
                            currentShortcuts[act.id] = filtered;
                        }
                    }
                    renderShortcuts();
                }
            }
            const label = segmentControl1To9Select.options[segmentControl1To9Select.selectedIndex].text;
            triggerAutoSave(`Number Keys 0-9 set to: ${label}`);
        });
    }
    if (deactivateHotkeyModeSelect) {
        deactivateHotkeyModeSelect.addEventListener("change", () => {
            if (autoReactivateDelayInput) autoReactivateDelayInput.value = 0;
            if (holdToReactivateDelayInput) holdToReactivateDelayInput.value = 0;
            const label = deactivateHotkeyModeSelect.options[deactivateHotkeyModeSelect.selectedIndex].text;
            syncReactivateInputsState();
            triggerAutoSave(`Deactivation Hotkey set to: ${label}`);
        });
    }
    if (autoReactivateDelayInput) {
        let focusVal = null;
        autoReactivateDelayInput.addEventListener("focus", () => {
            focusVal = autoReactivateDelayInput.value;
        });
        const onAutoReactivateChange = (shouldCommit = false) => {
            const clamped = clampNumber(autoReactivateDelayInput.value, 0, 60, 0);
            const nextStr = String(clamped);
            if (shouldCommit) {
                autoReactivateDelayInput.value = nextStr;
                if (focusVal !== null && nextStr === focusVal) return;
                focusVal = nextStr;
            }
            syncReactivateInputsState("auto");
            scheduleAutoSave(400, clamped > 0 ? `Auto-reactivate timer set to ${clamped}s` : "Auto-reactivate timer turned off");
        };
        autoReactivateDelayInput.addEventListener("input", () => onAutoReactivateChange(false));
        autoReactivateDelayInput.addEventListener("change", () => onAutoReactivateChange(true));
        autoReactivateDelayInput.addEventListener("blur", () => onAutoReactivateChange(true));
        autoReactivateDelayInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") autoReactivateDelayInput.blur();
        });
    }
    if (holdToReactivateDelayInput) {
        let focusVal = null;
        holdToReactivateDelayInput.addEventListener("focus", () => {
            focusVal = holdToReactivateDelayInput.value;
        });
        const onHoldReactivateChange = (shouldCommit = false) => {
            const clamped = clampNumber(holdToReactivateDelayInput.value, 0, 60, 0);
            const nextStr = String(clamped);
            if (shouldCommit) {
                holdToReactivateDelayInput.value = nextStr;
                if (focusVal !== null && nextStr === focusVal) return;
                focusVal = nextStr;
            }
            syncReactivateInputsState("hold");
            scheduleAutoSave(400, clamped > 0 ? `Hold to reactivate timer set to ${clamped}s` : "Hold to reactivate timer turned off");
        };
        holdToReactivateDelayInput.addEventListener("input", () => onHoldReactivateChange(false));
        holdToReactivateDelayInput.addEventListener("change", () => onHoldReactivateChange(true));
        holdToReactivateDelayInput.addEventListener("blur", () => onHoldReactivateChange(true));
        holdToReactivateDelayInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") holdToReactivateDelayInput.blur();
        });
    }
    if (speedJumpSelect) {
        speedJumpSelect.addEventListener("change", () => {
            triggerAutoSave();
        });
    }
    if (volumeJumpSelect) {
        volumeJumpSelect.addEventListener("change", () => {
            triggerAutoSave();
        });
    }
    if (maxSpeedInput) {
        let maxSpeedPrompting = false;
        const handleMaxSpeedCommit = () => {
            if (maxSpeedPrompting) return;
            const prevMax = committedMaxSpeed;
            const newMax = clampNumber(maxSpeedInput.value, 2, 16, prevMax);
            maxSpeedInput.value = newMax;
            if (Math.abs(newMax - prevMax) < .001) return;
            const hasHigherSiteRules = siteSpeeds && Object.values(siteSpeeds).some(v => Number(v) > newMax);
            const hasHigherDefault = defaultSpeedInput && parseFloat(defaultSpeedInput.value) > newMax;
            const hasHigherFav = favoriteSpeedInput && parseFloat(favoriteSpeedInput.value) > newMax;
            const hasHigherSuper = superSpeedInput && parseFloat(superSpeedInput.value) > newMax;
            const hasHigherBoost = holdSpaceSpeedInput && parseFloat(holdSpaceSpeedInput.value) > newMax;
            if (hasHigherSiteRules || hasHigherDefault || hasHigherFav || hasHigherSuper || hasHigherBoost) {
                maxSpeedPrompting = true;
                const proceed = confirm(`Setting Maximum Speed to ${newMax.toFixed(2)}x is below your current speed rules or multipliers. Lower them to ${newMax.toFixed(2)}x?`);
                maxSpeedPrompting = false;
                if (!proceed) {
                    maxSpeedInput.value = prevMax;
                    return;
                }
                if (hasHigherDefault) defaultSpeedInput.value = String(Number(newMax.toFixed(2)));
                if (hasHigherFav) favoriteSpeedInput.value = newMax;
                if (hasHigherSuper) superSpeedInput.value = newMax;
                if (hasHigherBoost) holdSpaceSpeedInput.value = newMax;
                if (hasHigherSiteRules) {
                    Object.keys(siteSpeeds).forEach(domain => {
                        if (Number(siteSpeeds[domain]) > newMax) {
                            siteSpeeds[domain] = newMax;
                        }
                    });
                    renderSiteSpeeds();
                }
            }
            committedMaxSpeed = newMax;
            triggerAutoSave(`Maximum Speed set to ${newMax.toFixed(2)}x`);
        };
        maxSpeedInput.addEventListener("change", handleMaxSpeedCommit);
        maxSpeedInput.addEventListener("blur", handleMaxSpeedCommit);
        maxSpeedInput.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") maxSpeedInput.blur();
        });
    }
    const speedAndSkipInputs = [ {
        el: shortSkipInput,
        min: 1,
        max: 60,
        def: 5,
        int: true
    }, {
        el: longSkipInput,
        min: 5,
        max: 300,
        def: 10,
        int: true
    }, {
        el: holdSpaceSpeedInput,
        min: .1,
        max: 16,
        def: 2,
        int: false,
        speedLabel: "Hold Speed"
    }, {
        el: favoriteSpeedInput,
        min: .1,
        max: 16,
        def: 1.5,
        int: false,
        speedLabel: "Speed Preset 1"
    }, {
        el: superSpeedInput,
        min: .1,
        max: 16,
        def: 2.5,
        int: false,
        speedLabel: "Speed Preset 2"
    }, {
        el: autoMinimizeTimeoutInput,
        min: .5,
        max: 30,
        def: 2.5,
        int: false
    }, {
        el: autoHideButtonsTimeoutInput,
        min: .5,
        max: 30,
        def: 2.5,
        int: false
    } ];
    speedAndSkipInputs.forEach(({el: el, min: min, max: max, def: def, int: int, speedLabel: speedLabel}) => {
        if (!el) return;
        let focusVal = null;
        el.addEventListener("focus", () => {
            focusVal = el.value;
        });
        el.addEventListener("input", () => {
            if (speedLabel) {
                const raw = parseFloat(el.value);
                if (!isNaN(raw) && raw > getEffectiveMaxSpeed()) return;
            }
            scheduleAutoSave(400);
        });
        const handleCommit = () => {
            if (isPromptingMaxSpeed) return;
            let clamped = clampNumber(el.value, min, max, def, int);
            if (speedLabel && clamped > getEffectiveMaxSpeed()) {
                if (!ensureMaxSpeedForValue(clamped, speedLabel)) {
                    el.value = focusVal !== null ? focusVal : String(def);
                    return;
                }
            }
            const nextStr = String(clamped);
            el.value = nextStr;
            if (focusVal !== null && nextStr === focusVal) return;
            focusVal = nextStr;
            scheduleAutoSave(200);
        };
        el.addEventListener("change", handleCommit);
        el.addEventListener("blur", handleCommit);
        el.addEventListener("keydown", e => {
            if (!e.isComposing && e.key !== "Process" && e.key === "Enter") el.blur();
        });
    });
    if (showHotkeyHUDSwitch) {
        showHotkeyHUDSwitch.addEventListener("change", () => {
            updatePersistentSpeedBoostHUDState();
            notifyLiveTheme();
            triggerAutoSave(showHotkeyHUDSwitch.checked ? "Hotkey HUD notifications enabled" : "Hotkey HUD notifications disabled");
        });
    }
    if (glowEnabledSwitch) {
        glowEnabledSwitch.addEventListener("change", () => {
            notifyLiveTheme();
            triggerAutoSave(glowEnabledSwitch.checked ? "Controller, Controls & Hotkey HUD Glow enabled" : "Controller, Controls & Hotkey HUD Glow disabled");
        });
    }
    if (showTooltipsSwitch) {
        showTooltipsSwitch.addEventListener("change", () => {
            notifyLiveTheme();
            triggerAutoSave(showTooltipsSwitch.checked ? "Hover tooltips enabled" : "Hover tooltips disabled");
        });
    }
    if (backgroundPlaySwitch) {
        backgroundPlaySwitch.addEventListener("change", () => {
            triggerAutoSave(backgroundPlaySwitch.checked ? "Background Playback enabled" : "Background Playback disabled");
        });
    }
    function updateGlobalActionShortcutDescs() {
        const pauseAudio = pauseAllIncludeAudioSwitch ? pauseAllIncludeAudioSwitch.checked : currentConfig.pauseAllIncludeAudio === true;
        const pauseInc = pauseAllIncludeExcludedSwitch ? pauseAllIncludeExcludedSwitch.checked : currentConfig.pauseAllIncludeExcluded === true;
        const muteInc = muteAllIncludeExcludedSwitch ? muteAllIncludeExcludedSwitch.checked : currentConfig.muteAllIncludeExcluded === true;
        const pauseDef = ACTIONS.find(d => d.id === "pauseAllVideos");
        const muteDef = ACTIONS.find(d => d.id === "muteAllVideos");
        if (pauseDef) {
            pauseDef.desc = `Pause every playing ${pauseAudio ? "video & audio" : "video"} across active tabs ${pauseInc ? "(includes excluded sites)" : "(ignored on excluded sites)"}`;
        }
        if (muteDef) {
            muteDef.desc = `Mute every unmuted video across active tabs ${muteInc ? "(includes excluded sites)" : "(ignored on excluded sites)"}`;
        }
        if (shortcutsGrid) {
            const pauseRow = shortcutsGrid.querySelector('.shortcut-row[data-action-id="pauseAllVideos"] .action-desc');
            if (pauseRow && pauseDef) pauseRow.textContent = pauseDef.desc;
            const muteRow = shortcutsGrid.querySelector('.shortcut-row[data-action-id="muteAllVideos"] .action-desc');
            if (muteRow && muteDef) muteRow.textContent = muteDef.desc;
        }
    }
    if (pauseAllIncludeAudioSwitch) {
        pauseAllIncludeAudioSwitch.addEventListener("change", () => {
            updateGlobalActionShortcutDescs();
            triggerAutoSave(pauseAllIncludeAudioSwitch.checked ? "Pause All now includes audio" : "Pause All now pauses videos only");
        });
    }
    if (feedAutoScanScrollSwitch) {
        feedAutoScanScrollSwitch.addEventListener("change", () => {
            triggerAutoSave(feedAutoScanScrollSwitch.checked ? "Feed lazy-load scanning enabled" : "Feed lazy-load scanning disabled");
        });
    }
    if (pauseAllIncludeExcludedSwitch) {
        pauseAllIncludeExcludedSwitch.addEventListener("change", () => {
            updateGlobalActionShortcutDescs();
            triggerAutoSave(pauseAllIncludeExcludedSwitch.checked ? "Pause All now includes excluded sites" : "Pause All now ignores excluded sites");
        });
    }
    if (muteAllIncludeExcludedSwitch) {
        muteAllIncludeExcludedSwitch.addEventListener("change", () => {
            updateGlobalActionShortcutDescs();
            triggerAutoSave(muteAllIncludeExcludedSwitch.checked ? "Mute All now includes excluded sites" : "Mute All now ignores excluded sites");
        });
    }
    if (focusModeScopeSelect) {
        focusModeScopeSelect.addEventListener("change", () => {
            const v = focusModeScopeSelect.value;
            triggerAutoSave(v === "allTabs" ? "Active Video Focus: All Browser Tabs" : v === "samePage" ? "Active Video Focus: Same Page Only" : "Active Video Focus: Default");
        });
    }
    if (cleanViewKeepSubtitlesSwitch) {
        cleanViewKeepSubtitlesSwitch.addEventListener("change", () => {
            triggerAutoSave(cleanViewKeepSubtitlesSwitch.checked ? "Clean Video will keep subtitles" : "Clean Video will hide subtitles");
        });
    }
    if (defaultHiddenSwitch) {
        defaultHiddenSwitch.addEventListener("change", () => {
            syncSwitchAria(defaultHiddenSwitch);
            updateHideControlsDurationState();
            triggerAutoSave(defaultHiddenSwitch.checked ? "Start Hidden enabled" : "Start Hidden disabled");
        });
    }
    const handleResetDefaults = () => {
        if (confirm("Reset all settings to default values? This will reset keyboard shortcuts and remove any rules set in website customizations.")) {
            chrome.runtime.sendMessage({
                type: "getDefaultConfig"
            }, async res => {
                if (chrome.runtime.lastError) {
                    console.error("Failed to get default config:", chrome.runtime.lastError);
                    showToast("Failed to reset settings to default values", true);
                    return;
                }
                if (res && res.config) {
                    try {
                        const detected = await detectLayout();
                        const wasSettingsTipDismissed = currentConfig.dismissedSettingsReloadTip || localStorage.getItem("gvc_dismissed_settings_reload_tip") === "true";
                        const wasPopupTipDismissed = currentConfig.dismissedPopupReloadTip || localStorage.getItem("gvc_dismissed_popup_reload_tip") === "true";
                        const wasReviewBannerDismissed = currentConfig.dismissedReviewBanner || localStorage.getItem("gvc_dismissed_review_banner") === "true";
                        const wasSettingsReviewDismissed = currentConfig.dismissedSettingsReview || localStorage.getItem("gvc_dismissed_settings_review") === "true";
                        const cfg = {
                            ...res.config,
                            dismissedSettingsReloadTip: wasSettingsTipDismissed,
                            dismissedPopupReloadTip: wasPopupTipDismissed,
                            dismissedReviewBanner: wasReviewBannerDismissed,
                            dismissedSettingsReview: wasSettingsReviewDismissed,
                            keyboardLayout: detected,
                            keyboardShortcuts: JSON.parse(JSON.stringify(LAYOUT_PRESETS[detected] || LAYOUT_PRESETS.qwerty)),
                            layoutDetected: true,
                            shortcutsDefaultsUpdatedV2: true,
                            shortcutsDefaultsUpdatedV3: true,
                            shortcutsDefaultsUpdatedV4: true
                        };
                        const cleanCfg = compactConfig(cfg);
                        if (autoSaveTimer) {
                            clearTimeout(autoSaveTimer);
                            autoSaveTimer = null;
                        }
                        if (rateLimitQueueTimer) {
                            clearTimeout(rateLimitQueueTimer);
                            rateLimitQueueTimer = null;
                        }
                        pendingSaveRequest = null;
                        lastSavedConfigSnapshot = JSON.stringify(cleanCfg);
                        if (typeof chrome !== "undefined" && chrome.storage) {
                            let syncedOk = false;
                            let syncResetError = null;
                            if (chrome.storage.sync) {
                                try {
                                    await new Promise((resolveSet, rejectSet) => {
                                        chrome.storage.sync.set({
                                            config: cleanCfg
                                        }, () => {
                                            if (chrome.runtime.lastError) {
                                                rejectSet(chrome.runtime.lastError);
                                            } else {
                                                resolveSet();
                                            }
                                        });
                                    });
                                    syncedOk = true;
                                } catch (syncResetErr) {
                                    syncResetError = syncResetErr;
                                    console.warn("Sync reset failed, falling back to local storage:", syncResetErr);
                                }
                            }
                            if (chrome.storage.local) {
                                if (syncedOk) {
                                    await new Promise(resolveRemove => {
                                        chrome.storage.local.remove("config", () => {
                                            if (chrome.runtime.lastError) {
                                                console.warn("Failed to remove local config on reset:", chrome.runtime.lastError);
                                            }
                                            resolveRemove();
                                        });
                                    });
                                } else {
                                    await new Promise((resolveLocal, rejectLocal) => {
                                        chrome.storage.local.set({
                                            config: cleanCfg
                                        }, () => {
                                            if (chrome.runtime.lastError) rejectLocal(chrome.runtime.lastError); else resolveLocal();
                                        });
                                    });
                                    const errMsg = String(syncResetError && syncResetError.message || syncResetError || "");
                                    if (chrome.storage.sync && !/MAX_WRITE_OPERATIONS/i.test(errMsg)) {
                                        await new Promise(resolveRemoveSync => {
                                            chrome.storage.sync.remove("config", () => resolveRemoveSync());
                                        });
                                    }
                                }
                            }
                        }
                        currentConfig = cleanCfg;
                        syncedDomainRules = {
                            siteSpeeds: Object.create(null),
                            siteVolumes: Object.create(null),
                            siteMuteRules: Object.create(null),
                            siteLoopRules: Object.create(null),
                            sitePlayRules: Object.create(null),
                            excludedDomains: [],
                            siteControlsRules: []
                        };
                        siteSpeeds = Object.create(null);
                        siteVolumes = Object.create(null);
                        siteMuteRules = Object.create(null);
                        siteLoopRules = Object.create(null);
                        sitePlayRules = Object.create(null);
                        excludedDomains = [];
                        siteControlsRules = [];
                        autoScrollShortsCustom = [ ...DEFAULT_AUTO_SCROLL_URLS ];
                        if (Array.isArray(cleanCfg.videoControls)) {
                            videoControlsOrder = [ ...cleanCfg.videoControls ];
                        }
                        videoControlsFullOrder = [];
                        applyConfigToUI(currentConfig);
                        showToast("Reset to default settings!");
                    } catch (err) {
                        console.error("Failed to reset settings:", err);
                        showToast("Failed to reset settings to default values", true);
                    }
                }
            });
        }
    };
    if (resetDefaultsBtn) resetDefaultsBtn.addEventListener("click", handleResetDefaults);
    if (resetDefaultsBottomBtn) resetDefaultsBottomBtn.addEventListener("click", handleResetDefaults);
    let toastTimer = null;
    function showToast(msg, type = false) {
        if (!toast) return;
        if (toastTimer) {
            clearTimeout(toastTimer);
            toastTimer = null;
        }
        toast.textContent = msg;
        toast.classList.remove("error", "warning");
        const isError = type === true || type === "error";
        const isWarning = type === "warning";
        if (isError) {
            toast.classList.add("error");
            toast.style.background = "rgba(239, 68, 68, 0.95)";
        } else if (isWarning) {
            toast.classList.add("warning");
            toast.style.background = "rgba(245, 158, 11, 0.95)";
        } else {
            toast.style.background = "";
        }
        toast.classList.add("show");
        toastTimer = setTimeout(() => {
            if (toast) {
                toast.classList.remove("show");
            }
            toastTimer = null;
        }, isError || isWarning ? 4e3 : 2500);
    }
    async function detectLayout() {
        try {
            if (navigator.keyboard && typeof navigator.keyboard.getLayoutMap === "function") {
                const map = await navigator.keyboard.getLayoutMap();
                hardwareLayoutMap = map;
                const qVal = (map.get("KeyQ") || "").toLowerCase();
                const wVal = (map.get("KeyW") || "").toLowerCase();
                const zVal = (map.get("KeyZ") || "").toLowerCase();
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
                if (hasArabic) {
                    return "arabic";
                }
                if (hasCyrillic) {
                    return "cyrillic";
                }
                if (qVal === "a" || wVal === "z") {
                    return "azerty";
                }
                if (zVal === "y") {
                    return "qwertz";
                }
                return "qwerty";
            }
        } catch (e) {
            console.warn("Keyboard API getLayoutMap unavailable:", e);
        }
        const lang = (navigator.language || "").toLowerCase();
        if (lang.startsWith("fr")) return "azerty";
        if (lang.startsWith("de")) return "qwertz";
        if (lang.startsWith("ru") || lang.startsWith("uk") || lang.startsWith("bg") || lang.startsWith("be") || lang.startsWith("sr")) return "cyrillic";
        if (lang.startsWith("ar")) return "arabic";
        return "qwerty";
    }
    function formatKeyCode(code, layout = currentLayout) {
        if (!code) return "NONE";
        if (typeof code === "string" && code.startsWith("Shift+")) {
            return `Shift + ${formatKeyCode(code.slice(6), layout)}`;
        }
        const l = (layout || "qwerty").toLowerCase();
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
            try {
                if (hardwareLayoutMap && typeof hardwareLayoutMap.get === "function") {
                    const mapped = hardwareLayoutMap.get(code);
                    if (mapped && /[\u0400-\u04FF]/.test(mapped)) return mapped.toUpperCase();
                }
            } catch (e) {}
            if (CYRILLIC_KEY_LABELS[code]) return CYRILLIC_KEY_LABELS[code];
        } else if (l === "arabic") {
            try {
                if (hardwareLayoutMap && typeof hardwareLayoutMap.get === "function") {
                    const mapped = hardwareLayoutMap.get(code);
                    if (mapped && /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(mapped)) return mapped;
                }
            } catch (e) {}
            if (ARABIC_KEY_LABELS[code]) return ARABIC_KEY_LABELS[code];
        } else if (l !== "qwerty") {
            try {
                if (hardwareLayoutMap && typeof hardwareLayoutMap.get === "function") {
                    const mapped = hardwareLayoutMap.get(code);
                    if (mapped) return mapped.toUpperCase();
                }
            } catch (e) {}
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
    function getKeysForAction(actionId, shortcuts) {
        const sc = shortcuts || currentShortcuts || {};
        let val = sc[actionId];
        if (val === undefined) {
            const fallbackPreset = LAYOUT_PRESETS[currentLayout] || LAYOUT_PRESETS.qwerty;
            if (fallbackPreset) {
                val = fallbackPreset[actionId];
            }
        }
        if (Array.isArray(val)) {
            return val.filter(k => typeof k === "string" && k.length > 0);
        }
        if (typeof val === "string" && val.trim().length > 0) {
            return [ val.trim() ];
        }
        return [];
    }
    function formatActionKeysForDesc(actionId, layout) {
        const keys = getKeysForAction(actionId, currentShortcuts);
        if (!keys || keys.length === 0) return "None";
        return keys.map(k => formatKeyCode(k, layout || currentLayout)).join(" / ");
    }
    function updateDynamicTips() {
        const displayPlayPauseKey = formatActionKeysForDesc("togglePlay", currentLayout);
        const descSpaceSpeedEl = document.getElementById("spaceSpeedKeyDesc");
        if (descSpaceSpeedEl) descSpaceSpeedEl.textContent = displayPlayPauseKey;
        const descSpaceSpeedValEl = document.getElementById("spaceSpeedKeyDescVal");
        if (descSpaceSpeedValEl) descSpaceSpeedValEl.textContent = displayPlayPauseKey;
        const descDoubleTapPlayEl = document.getElementById("doubleTapPlayKeyDesc");
        if (descDoubleTapPlayEl) descDoubleTapPlayEl.textContent = displayPlayPauseKey;
        const displaySuperKey = formatActionKeysForDesc("toggleSuperSpeed", currentLayout);
        const descSuperEl = document.getElementById("superSpeedKeyDesc");
        if (descSuperEl) descSuperEl.textContent = displaySuperKey;
        const displayFavKey = formatActionKeysForDesc("toggleFavoriteSpeed", currentLayout);
        const descFavEl = document.getElementById("favoriteSpeedKeyDesc");
        if (descFavEl) descFavEl.textContent = displayFavKey;
        const displayHideKey = formatActionKeysForDesc("toggleVisibility", currentLayout);
        const descHideEl = document.getElementById("startHiddenKeyDesc");
        if (descHideEl) descHideEl.textContent = displayHideKey;
        const descAutoRestoreHideEl = document.getElementById("autoRestoreHideKeyDesc");
        if (descAutoRestoreHideEl) descAutoRestoreHideEl.textContent = displayHideKey;
        const displayDeactivateKey = formatActionKeysForDesc("toggleDeactivate", currentLayout);
        const descDeactivateEl = document.getElementById("deactivateKeyDesc");
        if (descDeactivateEl) descDeactivateEl.textContent = displayDeactivateKey;
        const descAutoReactivateEl = document.getElementById("autoReactivateKeyDesc");
        if (descAutoReactivateEl) descAutoReactivateEl.textContent = displayDeactivateKey;
        const descAutoReactivateEl2 = document.getElementById("autoReactivateKeyDesc2");
        if (descAutoReactivateEl2) descAutoReactivateEl2.textContent = displayDeactivateKey;
        const descHoldReactivateEl = document.getElementById("holdReactivateKeyDesc");
        if (descHoldReactivateEl) descHoldReactivateEl.textContent = displayDeactivateKey;
        const descHoldReactivateEl2 = document.getElementById("holdReactivateKeyDesc2");
        if (descHoldReactivateEl2) descHoldReactivateEl2.textContent = displayDeactivateKey;
        const shortFwdEl = document.getElementById("shortSkipFwdKeyDesc");
        if (shortFwdEl) shortFwdEl.textContent = formatActionKeysForDesc("shortSkipForward", currentLayout);
        const shortBwdEl = document.getElementById("shortSkipBwdKeyDesc");
        if (shortBwdEl) shortBwdEl.textContent = formatActionKeysForDesc("shortSkipBackward", currentLayout);
        const longFwdEl = document.getElementById("longSkipFwdKeyDesc");
        if (longFwdEl) longFwdEl.textContent = formatActionKeysForDesc("longSkipForward", currentLayout);
        const longBwdEl = document.getElementById("longSkipBwdKeyDesc");
        if (longBwdEl) longBwdEl.textContent = formatActionKeysForDesc("longSkipBackward", currentLayout);
    }
    function renderKeyboardMap() {
        const board = document.getElementById("keyboardMapBoard");
        const badge = document.getElementById("keyboardMapLayoutBadge");
        const readout = document.getElementById("keyboardMapReadout");
        if (!board) return;
        const layout = (currentLayout || "qwerty").toLowerCase();
        const layoutBadgeNames = {
            qwerty: "QWERTY",
            azerty: "AZERTY",
            qwertz: "QWERTZ",
            cyrillic: "ЙЦУКЕН",
            arabic: "العربية"
        };
        if (badge) {
            badge.textContent = layoutBadgeNames[layout] || layout.toUpperCase();
        }
        const baseBindings = new Map;
        const shiftBindings = new Map;
        let hasAnyShiftShortcut = false;
        ACTIONS.forEach(act => {
            const keys = getKeysForAction(act.id, currentShortcuts);
            keys.forEach(rawKey => {
                if (!rawKey || typeof rawKey !== "string") return;
                const isShift = rawKey.startsWith("Shift+");
                const baseCode = isShift ? rawKey.slice(6) : rawKey;
                const targetMap = isShift ? shiftBindings : baseBindings;
                if (isShift) hasAnyShiftShortcut = true;
                if (!targetMap.has(baseCode)) targetMap.set(baseCode, []);
                targetMap.get(baseCode).push(act.title);
            });
        });
        const defaultReadout = "Hover a highlighted key to see its shortcut";
        if (readout) readout.textContent = defaultReadout;
        const shiftLegend = document.getElementById("kmShiftLegend");
        if (shiftLegend) {
            shiftLegend.style.display = hasAnyShiftShortcut ? "" : "none";
        }
        board.innerHTML = "";
        const frag = document.createDocumentFragment();
        const buildKeyEl = (keyDef, applySpan = true) => {
            const keyEl = document.createElement("div");
            keyEl.className = "km-key" + (keyDef.mod ? " km-mod" : "") + (keyDef.isoEnter ? " km-iso-enter" : "");
            if (applySpan && !keyDef.isoEnter) {
                if (keyDef.colStart) {
                    keyEl.style.gridColumn = `${keyDef.colStart} / span ${keyDef.span || 4}`;
                } else {
                    keyEl.style.setProperty("--km-span", String(keyDef.span || 4));
                }
                if (keyDef.row) {
                    keyEl.style.gridRow = String(keyDef.row);
                } else if (keyDef.rowSpan) {
                    keyEl.style.setProperty("--km-row-span", String(keyDef.rowSpan));
                }
            }
            const legend = keyDef.label || formatKeyCode(keyDef.code, layout);
            if (keyDef.isoEnter) {
                const isoSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                isoSvg.setAttribute("class", "km-iso-enter-svg");
                isoSvg.setAttribute("viewBox", "0 0 60 63");
                isoSvg.setAttribute("preserveAspectRatio", "none");
                isoSvg.setAttribute("aria-hidden", "true");
                const isoPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
                isoPath.setAttribute("class", "km-iso-enter-path");
                isoPath.setAttribute("d", "M 5,1 H 55 Q 59,1 59,5 V 58 Q 59,62 55,62 H 26 Q 22,62 22,58 V 34 Q 22,30 18,30 H 5 Q 1,30 1,26 V 5 Q 1,1 5,1 Z");
                isoSvg.appendChild(isoPath);
                const isoLabel = document.createElement("span");
                isoLabel.className = "km-iso-enter-label";
                isoLabel.textContent = legend;
                keyEl.replaceChildren(isoSvg, isoLabel);
            } else {
                keyEl.textContent = legend;
            }
            const isShiftKey = keyDef.code === "ShiftLeft" || keyDef.code === "ShiftRight";
            const baseActs = baseBindings.get(keyDef.code) || [];
            const shiftActs = shiftBindings.get(keyDef.code) || [];
            if (baseActs.length > 0) {
                keyEl.classList.add("km-active");
                if (shiftActs.length > 0) {
                    keyEl.classList.add("km-has-shift");
                }
            } else if (shiftActs.length > 0) {
                keyEl.classList.add("km-shift-dot-only", "km-has-shift");
            } else if (isShiftKey && hasAnyShiftShortcut) {
                keyEl.classList.add("km-shift-only");
            }
            const hasInfo = baseActs.length > 0 || shiftActs.length > 0 || isShiftKey && hasAnyShiftShortcut;
            if (hasInfo) {
                const parts = [];
                if (baseActs.length > 0) parts.push(baseActs.join(" / "));
                if (shiftActs.length > 0) parts.push(`Shift: ${shiftActs.join(" / ")}`);
                if (isShiftKey && hasAnyShiftShortcut && parts.length === 0) {
                    parts.push("Modifier for Shift + Key shortcuts");
                }
                const summary = parts.join("  •  ");
                keyEl.title = `${legend} — ${summary}`;
                keyEl.addEventListener("mouseenter", () => {
                    if (readout) {
                        readout.innerHTML = "";
                        const strong = document.createElement("strong");
                        strong.textContent = legend;
                        readout.appendChild(strong);
                        readout.appendChild(document.createTextNode(`  →  ${summary}`));
                    }
                });
                keyEl.addEventListener("mouseleave", () => {
                    if (readout) readout.textContent = defaultReadout;
                });
            }
            return keyEl;
        };
        getKeyboardMapRows(layout).forEach(rowDef => {
            rowDef.forEach(keyDef => {
                if (Array.isArray(keyDef.stack)) {
                    const stackEl = document.createElement("div");
                    stackEl.className = "km-arrow-stack";
                    stackEl.style.setProperty("--km-span", String(keyDef.span || 4));
                    keyDef.stack.forEach(subKey => stackEl.appendChild(buildKeyEl(subKey, false)));
                    frag.appendChild(stackEl);
                    return;
                }
                frag.appendChild(buildKeyEl(keyDef, true));
            });
        });
        board.appendChild(frag);
    }
    function createLabsBadge() {
        const labsBadge = document.createElement("span");
        labsBadge.className = "gvc-labs-badge";
        labsBadge.title = "Experimental: behavior may vary across websites";
        const svgNS = "http://www.w3.org/2000/svg";
        const flaskSvg = document.createElementNS(svgNS, "svg");
        flaskSvg.setAttribute("viewBox", "0 0 24 24");
        flaskSvg.setAttribute("fill", "none");
        flaskSvg.setAttribute("stroke", "currentColor");
        flaskSvg.setAttribute("stroke-width", "2.1");
        flaskSvg.setAttribute("stroke-linecap", "round");
        flaskSvg.setAttribute("stroke-linejoin", "round");
        flaskSvg.setAttribute("aria-hidden", "true");
        const p1 = document.createElementNS(svgNS, "path");
        p1.setAttribute("d", "M9 3h6");
        const p2 = document.createElementNS(svgNS, "path");
        p2.setAttribute("d", "M10 3v5.5L4.8 18.2A2 2 0 0 0 6.6 21h10.8a2 2 0 0 0 1.8-2.8L14 8.5V3");
        const l1 = document.createElementNS(svgNS, "line");
        l1.setAttribute("x1", "7.2");
        l1.setAttribute("y1", "15");
        l1.setAttribute("x2", "16.8");
        l1.setAttribute("y2", "15");
        flaskSvg.appendChild(p1);
        flaskSvg.appendChild(p2);
        flaskSvg.appendChild(l1);
        labsBadge.appendChild(flaskSvg);
        labsBadge.appendChild(document.createTextNode("Labs"));
        return labsBadge;
    }
    function renderShortcuts() {
        renderKeyboardMap();
        if (!shortcutsGrid) return;
        const fragment = document.createDocumentFragment();
        ACTIONS.forEach(act => {
            const keys = getKeysForAction(act.id, currentShortcuts);
            const isNone = keys.length === 0;
            let playKeyLabel = "Space";
            if (keys.length > 0) {
                playKeyLabel = keys.map(k => formatKeyCode(k, currentLayout)).join(" / ");
            }
            const actDesc = act.id === "togglePlay" ? `Toggle video playback or hold ${playKeyLabel} for hold speed` : act.desc;
            const row = document.createElement("div");
            row.className = "shortcut-row";
            row.dataset.actionId = act.id;
            const actionInfo = document.createElement("div");
            actionInfo.className = "action-info";
            const actionTitleWrap = document.createElement("div");
            actionTitleWrap.className = "action-title-wrap";
            const actionTitle = document.createElement("span");
            actionTitle.className = "action-title";
            actionTitle.textContent = act.title;
            actionTitleWrap.appendChild(actionTitle);
            if (act.labs) {
                actionTitleWrap.appendChild(createLabsBadge());
            }
            const actionDesc = document.createElement("span");
            actionDesc.className = "action-desc";
            actionDesc.textContent = actDesc;
            actionInfo.appendChild(actionTitleWrap);
            actionInfo.appendChild(actionDesc);
            const keyBadgeWrap = document.createElement("div");
            keyBadgeWrap.className = "key-badge-wrap";
            const keyBadgesList = document.createElement("div");
            keyBadgesList.className = "key-badges-list";
            if (isNone) {
                const emptyItem = document.createElement("div");
                emptyItem.className = "key-badge-item is-empty";
                const emptyBadge = document.createElement("span");
                emptyBadge.className = "key-badge empty";
                emptyBadge.textContent = "None";
                emptyItem.appendChild(emptyBadge);
                keyBadgesList.appendChild(emptyItem);
            } else {
                keys.forEach(k => {
                    const item = document.createElement("div");
                    item.className = "key-badge-item";
                    item.dataset.code = k;
                    item.dataset.id = act.id;
                    const badge = document.createElement("span");
                    badge.className = "key-badge";
                    badge.textContent = formatKeyCode(k, currentLayout);
                    const removeBtn = document.createElement("button");
                    removeBtn.type = "button";
                    removeBtn.className = "remove-key-btn";
                    removeBtn.dataset.id = act.id;
                    removeBtn.dataset.code = k;
                    removeBtn.title = `Remove ${formatKeyCode(k, currentLayout)}`;
                    removeBtn.setAttribute("aria-label", `Remove ${formatKeyCode(k, currentLayout)} shortcut for ${act.title}`);
                    const svgNS = "http://www.w3.org/2000/svg";
                    const svgEl = document.createElementNS(svgNS, "svg");
                    svgEl.setAttribute("aria-hidden", "true");
                    svgEl.setAttribute("viewBox", "0 0 12 12");
                    svgEl.setAttribute("width", "8");
                    svgEl.setAttribute("height", "8");
                    svgEl.setAttribute("stroke", "currentColor");
                    svgEl.setAttribute("stroke-width", "2.2");
                    svgEl.setAttribute("stroke-linecap", "round");
                    const l1 = document.createElementNS(svgNS, "line");
                    l1.setAttribute("x1", "2.5");
                    l1.setAttribute("y1", "2.5");
                    l1.setAttribute("x2", "9.5");
                    l1.setAttribute("y2", "9.5");
                    const l2 = document.createElementNS(svgNS, "line");
                    l2.setAttribute("x1", "9.5");
                    l2.setAttribute("y1", "2.5");
                    l2.setAttribute("x2", "2.5");
                    l2.setAttribute("y2", "9.5");
                    svgEl.appendChild(l1);
                    svgEl.appendChild(l2);
                    removeBtn.appendChild(svgEl);
                    item.appendChild(badge);
                    item.appendChild(removeBtn);
                    keyBadgesList.appendChild(item);
                });
            }
            const addBtn = document.createElement("button");
            addBtn.type = "button";
            addBtn.className = "add-key-btn change-key-btn";
            addBtn.dataset.id = act.id;
            addBtn.textContent = "Add Key";
            addBtn.setAttribute("aria-label", `Add Key for ${act.title}`);
            keyBadgeWrap.appendChild(keyBadgesList);
            keyBadgeWrap.appendChild(addBtn);
            row.appendChild(actionInfo);
            row.appendChild(keyBadgeWrap);
            fragment.appendChild(row);
        });
        if (typeof shortcutsGrid.replaceChildren === "function") {
            shortcutsGrid.replaceChildren(fragment);
        } else {
            shortcutsGrid.innerHTML = "";
            shortcutsGrid.appendChild(fragment);
        }
        updateDynamicTips();
    }
    function hasCustomShortcuts() {
        const preset = LAYOUT_PRESETS[currentLayout] || LAYOUT_PRESETS.qwerty;
        if (!currentShortcuts || typeof currentShortcuts !== "object") return false;
        for (const action of ACTIONS) {
            const cur = currentShortcuts[action.id];
            const pre = preset[action.id];
            const curArr = Array.isArray(cur) ? cur.slice().sort() : cur ? [ cur ] : [];
            const preArr = Array.isArray(pre) ? pre.slice().sort() : pre ? [ pre ] : [];
            if (curArr.length !== preArr.length) return true;
            for (let i = 0; i < curArr.length; i++) {
                if (curArr[i] !== preArr[i]) return true;
            }
        }
        return false;
    }
    if (keyboardLayoutSelect) {
        keyboardLayoutSelect.addEventListener("change", e => {
            const val = e.target.value;
            if (val === currentLayout) return;
            if (hasCustomShortcuts()) {
                const proceed = confirm(`Switching to the ${val.toUpperCase()} layout preset will overwrite your custom keyboard shortcuts.\n\nDo you want to proceed and reset shortcuts to ${val.toUpperCase()} defaults?`);
                if (!proceed) {
                    keyboardLayoutSelect.value = currentLayout;
                    return;
                }
            }
            try {
                sessionStorage.setItem("gvc_shortcuts_backup", JSON.stringify({
                    layout: currentLayout,
                    shortcuts: currentShortcuts
                }));
            } catch (err) {}
            currentLayout = val;
            if (LAYOUT_PRESETS[val]) {
                currentShortcuts = JSON.parse(JSON.stringify(LAYOUT_PRESETS[val]));
            }
            renderShortcuts();
            updateDynamicTips();
            triggerAutoSave(`Switched to ${val.toUpperCase()} layout!`);
        });
    }
    if (autoDetectBtn) {
        autoDetectBtn.addEventListener("click", async () => {
            autoDetectBtn.textContent = "Detecting...";
            const detected = await detectLayout();
            autoDetectBtn.textContent = "Auto-Detect Layout";
            if (!detected) return;
            if (detected === currentLayout && keyboardLayoutSelect && keyboardLayoutSelect.value === detected) {
                showToast(`Already using detected ${detected.toUpperCase()} layout`);
                return;
            }
            if (hasCustomShortcuts()) {
                const proceed = confirm(`Detected ${detected.toUpperCase()} keyboard layout.\n\nApplying this preset will overwrite your custom keyboard shortcuts.\n\nDo you want to proceed and reset shortcuts to ${detected.toUpperCase()} defaults?`);
                if (!proceed) {
                    return;
                }
            }
            try {
                sessionStorage.setItem("gvc_shortcuts_backup", JSON.stringify({
                    layout: currentLayout,
                    shortcuts: currentShortcuts
                }));
            } catch (err) {}
            currentLayout = detected;
            if (keyboardLayoutSelect) {
                keyboardLayoutSelect.value = detected;
            }
            if (LAYOUT_PRESETS[detected]) {
                currentShortcuts = JSON.parse(JSON.stringify(LAYOUT_PRESETS[detected]));
            }
            renderShortcuts();
            updateDynamicTips();
            triggerAutoSave(`Detected and applied ${detected.toUpperCase()} layout!`);
        });
    }
    if (shortcutsGrid) {
        shortcutsGrid.addEventListener("click", e => {
            const removeBtn = e.target.closest(".remove-key-btn");
            if (removeBtn) {
                e.stopPropagation();
                e.preventDefault();
                const actionId = removeBtn.dataset.id;
                const codeToRemove = removeBtn.dataset.code;
                if (!actionId || !codeToRemove) return;
                const currentKeys = getKeysForAction(actionId, currentShortcuts);
                const updatedKeys = currentKeys.filter(k => k !== codeToRemove);
                currentShortcuts[actionId] = updatedKeys;
                renderShortcuts();
                const act = ACTIONS.find(a => a.id === actionId);
                const displayLabel = formatKeyCode(codeToRemove, currentLayout);
                triggerAutoSave(act ? `Removed ${displayLabel} from ${act.title}` : "Shortcut key removed");
                return;
            }
            const btn = e.target.closest(".add-key-btn") || e.target.closest(".change-key-btn");
            if (!btn) return;
            recordingPreviousFocus = btn;
            recordingActionId = btn.dataset.id;
            const act = ACTIONS.find(a => a.id === recordingActionId);
            if (!act) return;
            if (modalTitle) modalTitle.textContent = `Add Key for: ${act.title}`;
            if (modalDesc) modalDesc.textContent = "Press any key on your keyboard to assign, Backspace or Delete to Clear, or Esc to cancel. Please do not use preset shortcuts";
            if (keyPreview) {
                keyPreview.textContent = "Listening...";
                keyPreview.classList.remove("conflict");
            }
            if (keyPreviewHint) keyPreviewHint.textContent = "";
            if (recordingModal) {
                recordingModal.classList.add("active");
                recordingModal.setAttribute("aria-hidden", "false");
                if ("inert" in recordingModal) recordingModal.inert = false;
                syncSettingsBackgroundInert();
                if (typeof recordingModal.focus === "function") {
                    recordingModal.focus();
                }
            }
            window.removeEventListener("keydown", onKeyDownCapture, true);
            window.addEventListener("keydown", onKeyDownCapture, true);
            window.removeEventListener("keyup", onKeyUpCapture, true);
            window.addEventListener("keyup", onKeyUpCapture, true);
        });
    }
    function chooseNoneKey() {
        if (!recordingActionId) return;
        const targetActionId = recordingActionId;
        recordingActionId = null;
        const act = ACTIONS.find(a => a.id === targetActionId);
        currentShortcuts[targetActionId] = [];
        if (keyPreview) keyPreview.textContent = "CLEARED";
        if (keyPreviewHint) keyPreviewHint.textContent = "All keys cleared";
        if (recordingSaveTimer) clearTimeout(recordingSaveTimer);
        recordingSaveTimer = setTimeout(() => {
            recordingSaveTimer = null;
            renderShortcuts();
            if (shortcutsGrid && targetActionId) {
                const refreshedBtn = shortcutsGrid.querySelector(`.add-key-btn[data-id="${targetActionId}"]`) || shortcutsGrid.querySelector(`[data-id="${targetActionId}"]`);
                if (refreshedBtn) {
                    recordingPreviousFocus = refreshedBtn;
                }
            }
            closeModal();
            triggerAutoSave(act ? `${act.title} cleared` : "Shortcut cleared");
        }, 200);
    }
    function onKeyUpCapture(e) {
        if (!recordingActionId) return;
        if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.shiftKey) {
            if (keyPreview && keyPreview.textContent === "Shift + ...") {
                keyPreview.textContent = "Listening...";
            }
            if (keyPreviewHint && keyPreviewHint.textContent === "Press another key while holding Shift") {
                keyPreviewHint.textContent = "";
            }
        }
    }
    function onKeyDownCapture(e) {
        if (!e.isTrusted) return;
        if (e.code === "Escape" || e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            closeModal();
            return;
        }
        if (e.key === "Tab" || e.code === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            if (recordingModal) {
                const focusable = recordingModal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
                if (focusable && focusable.length) {
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (e.shiftKey) {
                        if (document.activeElement === first || !recordingModal.contains(document.activeElement)) {
                            last.focus();
                        } else {
                            const idx = Array.prototype.indexOf.call(focusable, document.activeElement);
                            if (idx > 0) focusable[idx - 1].focus(); else last.focus();
                        }
                    } else {
                        if (document.activeElement === last || !recordingModal.contains(document.activeElement)) {
                            first.focus();
                        } else {
                            const idx = Array.prototype.indexOf.call(focusable, document.activeElement);
                            if (idx !== -1 && idx < focusable.length - 1) focusable[idx + 1].focus(); else first.focus();
                        }
                    }
                }
            }
            return;
        }
        if (recordingModal && recordingModal.contains(document.activeElement) && document.activeElement.tagName === "BUTTON") {
            if (e.code === "Enter" || e.code === "Space" || e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                document.activeElement.click();
                return;
            }
        }
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if ((e.code === "Backspace" || e.code === "Delete") && !e.shiftKey) {
            chooseNoneKey();
            return;
        }
        if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
            if (recordingActionId === "togglePlay" || recordingActionId === "toggleDeactivate") {
                if (keyPreview) {
                    keyPreview.classList.remove("conflict");
                    void keyPreview.offsetWidth;
                    keyPreview.classList.add("conflict");
                    keyPreview.textContent = "Key not allowed";
                }
                if (keyPreviewHint) {
                    keyPreviewHint.textContent = "Shift combinations are not allowed for this action";
                }
                return;
            }
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                keyPreview.textContent = "Shift + ...";
            }
            if (keyPreviewHint) {
                keyPreviewHint.textContent = "Press another key while holding Shift";
            }
            return;
        }
        if (RESERVED_CODES.includes(e.code)) {
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                void keyPreview.offsetWidth;
                keyPreview.classList.add("conflict");
                keyPreview.textContent = "Key not allowed";
            }
            if (keyPreviewHint) {
                if (/^F([1-9]|1[0-2])$/.test(e.code)) {
                    keyPreviewHint.textContent = "Function keys (F1-F12) are reserved by the browser";
                } else {
                    keyPreviewHint.textContent = "Reserved browser/system key";
                }
            }
            return;
        }
        const newCode = e.shiftKey ? `Shift+${e.code}` : e.code;
        const isSegmentForced = !segmentControl1To9Select || segmentControl1To9Select.value === "force";
        const isNumberKeyPress = /^(Digit|Numpad)[0-9]$/.test(e.code) && (!e.shiftKey || e.key >= "0" && e.key <= "9");
        if (isSegmentForced && (isReservedSegmentNumber(newCode) || isNumberKeyPress)) {
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                void keyPreview.offsetWidth;
                keyPreview.classList.add("conflict");
                keyPreview.textContent = "Key not allowed";
            }
            if (keyPreviewHint) {
                keyPreviewHint.textContent = "Number keys (0-9) are reserved by 0-9 Segment Control (set it to Default to bind numbers)";
            }
            return;
        }
        const targetActionId = recordingActionId;
        if (!targetActionId) return;
        if (e.shiftKey && (targetActionId === "togglePlay" || targetActionId === "toggleDeactivate")) {
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                void keyPreview.offsetWidth;
                keyPreview.classList.add("conflict");
                keyPreview.textContent = "Key not allowed";
            }
            if (keyPreviewHint) {
                keyPreviewHint.textContent = "Shift combinations are not allowed for this action";
            }
            return;
        }
        if (e.code === "KeyQ" && (e.key === "a" || e.key === "A")) {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "KeyW" && (e.key === "z" || e.key === "Z")) {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "KeyA" && (e.key === "q" || e.key === "Q")) {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "KeyZ" && (e.key === "w" || e.key === "W")) {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "Semicolon" && (e.key === "m" || e.key === "M")) {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "KeyM" && e.key === ",") {
            currentLayout = "azerty";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "azerty";
        } else if (e.code === "KeyY" && (e.key === "z" || e.key === "Z")) {
            currentLayout = "qwertz";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "qwertz";
        } else if (e.code === "KeyZ" && (e.key === "y" || e.key === "Y")) {
            currentLayout = "qwertz";
            if (keyboardLayoutSelect) keyboardLayoutSelect.value = "qwertz";
        }
        const displayLabel = formatKeyCode(newCode, currentLayout);
        if (keyPreviewHint) {
            if (displayLabel !== newCode) {
                keyPreviewHint.textContent = `Physical Key: ${newCode} (${currentLayout.toUpperCase()}: ${displayLabel})`;
            } else {
                keyPreviewHint.textContent = `Key Code: ${newCode}`;
            }
        }
        const currentKeys = getKeysForAction(targetActionId, currentShortcuts);
        if (currentKeys.includes(newCode)) {
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                void keyPreview.offsetWidth;
                keyPreview.classList.add("conflict");
                keyPreview.textContent = `${displayLabel} (ALREADY ADDED)`;
            }
            if (keyPreviewHint) {
                keyPreviewHint.textContent = "This key is already assigned to this action";
            }
            showToast("Key already assigned to this action!");
            return;
        }
        const conflictAction = ACTIONS.find(a => {
            if (a.id === targetActionId) return false;
            const otherKeys = getKeysForAction(a.id, currentShortcuts);
            return otherKeys.includes(newCode);
        });
        if (conflictAction) {
            if (keyPreview) {
                keyPreview.classList.remove("conflict");
                void keyPreview.offsetWidth;
                keyPreview.classList.add("conflict");
                keyPreview.textContent = `${displayLabel} (IN USE)`;
            }
            if (keyPreviewHint) {
                keyPreviewHint.textContent = `Already assigned to: ${conflictAction.title}`;
            }
            showToast(`Key already assigned to ${conflictAction.title}!`);
            return;
        }
        recordingActionId = null;
        if (keyPreview) {
            keyPreview.classList.remove("conflict");
            keyPreview.textContent = displayLabel;
        }
        if (keyPreviewHint) {
            if (displayLabel !== newCode) {
                keyPreviewHint.textContent = `Physical Key: ${newCode} (${currentLayout.toUpperCase()}: ${displayLabel})`;
            } else {
                keyPreviewHint.textContent = `Key Code: ${newCode}`;
            }
        }
        currentShortcuts[targetActionId] = [ ...currentKeys, newCode ];
        if (recordingSaveTimer) clearTimeout(recordingSaveTimer);
        recordingSaveTimer = setTimeout(() => {
            recordingSaveTimer = null;
            renderShortcuts();
            if (shortcutsGrid && targetActionId) {
                const refreshedBtn = shortcutsGrid.querySelector(`.add-key-btn[data-id="${targetActionId}"]`) || shortcutsGrid.querySelector(`[data-id="${targetActionId}"]`);
                if (refreshedBtn) {
                    recordingPreviousFocus = refreshedBtn;
                }
            }
            closeModal();
            triggerAutoSave();
        }, 200);
    }
    function closeModal() {
        if (recordingSaveTimer) {
            clearTimeout(recordingSaveTimer);
            recordingSaveTimer = null;
        }
        if (recordingModal) {
            recordingModal.classList.remove("active");
            recordingModal.setAttribute("aria-hidden", "true");
            if ("inert" in recordingModal) recordingModal.inert = true;
            syncSettingsBackgroundInert();
        }
        if (keyPreview) keyPreview.classList.remove("conflict");
        window.removeEventListener("keydown", onKeyDownCapture, true);
        window.removeEventListener("keyup", onKeyUpCapture, true);
        const targetAction = recordingActionId;
        recordingActionId = null;
        if (recordingPreviousFocus && typeof recordingPreviousFocus.focus === "function") {
            if (recordingPreviousFocus.isConnected) {
                recordingPreviousFocus.focus();
            } else if (targetAction && shortcutsGrid) {
                const el = shortcutsGrid.querySelector(`.add-key-btn[data-id="${targetAction}"]`) || shortcutsGrid.querySelector(`[data-id="${targetAction}"]`);
                if (el && typeof el.focus === "function") {
                    el.focus();
                }
            }
            recordingPreviousFocus = null;
        }
    }
    if (cancelModalBtn) cancelModalBtn.addEventListener("click", closeModal);
    if (clearModalKeyBtn) {
        clearModalKeyBtn.addEventListener("click", e => {
            e.stopPropagation();
            chooseNoneKey();
        });
    }
    if (resetShortcutsBtn) {
        resetShortcutsBtn.addEventListener("click", () => {
            if (confirm("Reset shortcuts to active layout preset?")) {
                const preset = LAYOUT_PRESETS[currentLayout] || LAYOUT_PRESETS.qwerty;
                currentShortcuts = JSON.parse(JSON.stringify(preset));
                renderShortcuts();
                triggerAutoSave(`Reset to ${currentLayout.toUpperCase()} shortcuts`);
            }
        });
    }
    if (clearAllShortcutsBtn) {
        clearAllShortcutsBtn.addEventListener("click", () => {
            if (confirm("Clear all keyboard shortcuts?")) {
                ACTIONS.forEach(a => {
                    currentShortcuts[a.id] = [];
                });
                renderShortcuts();
                triggerAutoSave("All shortcuts cleared");
            }
        });
    }
    function setupPreviewVideo() {
        if (!previewVideo) return;
        const resolved = document.documentElement.getAttribute("data-theme") || "dark";
        const target = resolved === "light" ? "demo-light.webm" : "demo.webm";
        const currentSrc = previewVideo.getAttribute("src") || previewVideo.currentSrc || "";
        if (!currentSrc || !currentSrc.endsWith(target)) {
            previewVideo.src = target;
        }
        const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        if (!prefersReducedMotion) {
            previewVideo.play().catch(() => {});
        } else {
            previewVideo.autoplay = false;
            previewVideo.removeAttribute("autoplay");
            previewVideo.pause();
            if (previewPlayBtn) previewPlayBtn.textContent = "Play";
        }
        function updateTime() {
            if (!previewVideo) return;
            const cur = previewVideo.currentTime || 0;
            const sec = Math.floor(cur % 60);
            const min = Math.floor(cur / 60);
            if (previewTime) {
                previewTime.textContent = `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
            }
        }
        previewVideo.addEventListener("timeupdate", updateTime);
        previewVideo.addEventListener("play", () => {
            if (previewPlayBtn) previewPlayBtn.textContent = "Pause";
        });
        previewVideo.addEventListener("pause", () => {
            if (previewPlayBtn) previewPlayBtn.textContent = "Play";
        });
        if (previewPlayBtn) {
            previewPlayBtn.addEventListener("click", () => {
                if (!previewVideo) return;
                if (previewVideo.paused) {
                    previewVideo.play().catch(() => {});
                } else {
                    previewVideo.pause();
                }
            });
        }
    }
    const copyCryptoButtons = document.querySelectorAll(".copy-crypto-btn");
    copyCryptoButtons.forEach(btn => {
        const originalNodes = Array.from(btn.childNodes).map(n => n.cloneNode(true));
        let timeoutId = null;
        btn.addEventListener("click", async e => {
            e.stopPropagation();
            const address = btn.dataset.address;
            const coin = btn.dataset.coin || "Address";
            if (!address) return;
            try {
                await navigator.clipboard.writeText(address);
                if (timeoutId) {
                    clearTimeout(timeoutId);
                }
                const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                checkSvg.setAttribute("viewBox", "0 0 24 24");
                checkSvg.setAttribute("class", "copy-svg");
                const checkPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
                checkPath.setAttribute("d", "M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z");
                checkPath.setAttribute("fill", "currentColor");
                checkSvg.appendChild(checkPath);
                btn.replaceChildren(checkSvg, document.createTextNode(" Copied! Thank you so much!"));
                btn.classList.add("copied");
                showToast(`Copied ${coin} address to clipboard!`);
                timeoutId = setTimeout(() => {
                    btn.replaceChildren(...originalNodes.map(n => n.cloneNode(true)));
                    btn.classList.remove("copied");
                    timeoutId = null;
                }, 2e3);
            } catch (err) {
                showToast("Failed to copy to clipboard", true);
            }
        });
    });
    const cryptoAddresses = document.querySelectorAll(".crypto-address");
    cryptoAddresses.forEach(addrEl => {
        addrEl.addEventListener("click", () => {
            const row = addrEl.closest(".crypto-row");
            if (row) {
                const copyBtn = row.querySelector(".copy-crypto-btn");
                if (copyBtn) copyBtn.click();
            }
        });
    });
    const cryptoCollapseToggle = document.getElementById("cryptoCollapseToggle");
    const cryptoCollapsibleWrapper = document.getElementById("cryptoCollapsibleWrapper");
    const cryptoListContainer = document.getElementById("cryptoListContainer");
    if (cryptoCollapseToggle && cryptoCollapsibleWrapper && cryptoListContainer) {
        cryptoListContainer.inert = !cryptoCollapsibleWrapper.classList.contains("expanded");
        cryptoCollapseToggle.addEventListener("click", () => {
            const isExpanded = cryptoCollapsibleWrapper.classList.toggle("expanded");
            cryptoCollapseToggle.setAttribute("aria-expanded", isExpanded ? "true" : "false");
            cryptoListContainer.setAttribute("aria-hidden", isExpanded ? "false" : "true");
            cryptoListContainer.inert = !isExpanded;
            if (isExpanded) {
                cryptoListContainer.style.maxHeight = Math.max(cryptoListContainer.scrollHeight + 50, 600) + "px";
                cryptoListContainer.style.opacity = "1";
            } else {
                cryptoListContainer.style.maxHeight = "0px";
                cryptoListContainer.style.opacity = "0";
            }
        });
    }
    const defaultPlaybackCollapseToggle = document.getElementById("defaultPlaybackCollapseToggle");
    const defaultPlaybackSection = document.getElementById("defaultPlaybackSection");
    const defaultPlaybackCollapseBody = document.getElementById("defaultPlaybackCollapseBody");
    if (defaultPlaybackCollapseToggle && defaultPlaybackSection && defaultPlaybackCollapseBody) {
        defaultPlaybackCollapseToggle.addEventListener("click", () => {
            const isExpanded = defaultPlaybackSection.classList.toggle("expanded");
            defaultPlaybackCollapseToggle.setAttribute("aria-expanded", isExpanded ? "true" : "false");
            defaultPlaybackCollapseBody.setAttribute("aria-hidden", isExpanded ? "false" : "true");
        });
    }
    const customizationsCollapseToggle = document.getElementById("customizationsCollapseToggle");
    const websiteCustomizationsSection = document.getElementById("websiteCustomizationsSection");
    const customizationsCollapseBody = document.getElementById("customizationsCollapseBody");
    if (customizationsCollapseToggle && websiteCustomizationsSection && customizationsCollapseBody) {
        customizationsCollapseToggle.addEventListener("click", () => {
            const isExpanded = websiteCustomizationsSection.classList.toggle("expanded");
            customizationsCollapseToggle.setAttribute("aria-expanded", isExpanded ? "true" : "false");
            customizationsCollapseBody.setAttribute("aria-hidden", isExpanded ? "false" : "true");
        });
    }
    const patreonsCollapseToggle = document.getElementById("patreonsCollapseToggle");
    const patreonsSection = document.getElementById("patreonsSection");
    const patreonsCollapseBody = document.getElementById("patreonsCollapseBody");
    if (patreonsCollapseToggle && patreonsSection && patreonsCollapseBody) {
        patreonsCollapseToggle.addEventListener("click", () => {
            const isExpanded = patreonsSection.classList.toggle("expanded");
            patreonsCollapseToggle.setAttribute("aria-expanded", isExpanded ? "true" : "false");
            patreonsCollapseBody.setAttribute("aria-hidden", isExpanded ? "false" : "true");
        });
    }
    const isFirefoxEnv = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL && chrome.runtime.getURL("").startsWith("moz-extension://") || navigator.userAgent && navigator.userAgent.toLowerCase().includes("firefox");
    const STORE_REVIEW_URL = isFirefoxEnv ? "https://addons.mozilla.org/en-US/firefox/addon/universal-video-controller-ff/" : "https://chromewebstore.google.com/detail/universal-video-controlle/dmepibiilnbbpgchbjdfegbibklhmgdi";
    const STORE_NAME = isFirefoxEnv ? "Firefox Add-ons" : "Chrome Web Store";
    const storeReviewLinks = document.querySelectorAll('a[href*="chromewebstore.google.com"]:not([data-keep-store-href]), a[href*="addons.mozilla.org"]:not([data-keep-store-href])');
    storeReviewLinks.forEach(link => {
        link.href = STORE_REVIEW_URL;
        if (link.title && link.title.includes("Chrome Web Store")) {
            link.title = `Rate us 5 stars on ${STORE_NAME}`;
        }
    });
    if (topRateBanner) {
        if (topRateBanner.title && topRateBanner.title.includes("Chrome Web Store")) {
            topRateBanner.title = `Rate us 5 stars on ${STORE_NAME}`;
        }
        topRateBanner.addEventListener("click", e => {
            if (e.target.closest("a") || e.target.closest("button")) {
                return;
            }
            window.open(STORE_REVIEW_URL, "_blank", "noopener,noreferrer");
        });
    }
    const tipModal = document.getElementById("tipModal");
    if (tipModal) {
        tipModal.setAttribute("aria-hidden", "true");
        if ("inert" in tipModal) tipModal.inert = true;
    }
    const closeTipModalBtn = document.getElementById("closeTipModalBtn");
    const allTipOpenButtons = document.querySelectorAll("#openTipModalBtn, #openTipModalBottomBtn, .header-coffee-link");
    function handleTipModalKeyDown(e) {
        if (e.key === "Escape") {
            e.preventDefault();
            closeTipModal();
            return;
        }
        if (e.key === "Tab") {
            const focusable = tipModal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
            if (!focusable || !focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || !tipModal.contains(document.activeElement)) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (document.activeElement === last || !tipModal.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        }
    }
    function openTipModal() {
        if (!tipModal || tipModal.classList.contains("active")) return;
        tipModalPreviousFocus = document.activeElement;
        tipModal.classList.add("active");
        tipModal.setAttribute("aria-hidden", "false");
        if ("inert" in tipModal) tipModal.inert = false;
        syncSettingsBackgroundInert();
        const beforeClientW = document.documentElement ? document.documentElement.clientWidth : 0;
        if (document.documentElement) document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        const widthDelta = document.documentElement ? document.documentElement.clientWidth - beforeClientW : 0;
        document.body.style.paddingRight = widthDelta > 0 ? `${widthDelta}px` : "";
        if (document.documentElement) {
            document.documentElement.classList.add("gvc-support-active");
        }
        window.removeEventListener("keydown", handleTipModalKeyDown);
        window.addEventListener("keydown", handleTipModalKeyDown);
        if (closeTipModalBtn) {
            setTimeout(() => closeTipModalBtn.focus(), 50);
        }
        const previewVideo = document.getElementById("previewVideo");
        if (previewVideo && !previewVideo.paused) {
            try {
                previewVideo.pause();
            } catch (e) {}
        }
        if (typeof window.__gvcSetSupportActive === "function") {
            window.__gvcSetSupportActive(true, 12e4);
        }
        try {
            window.dispatchEvent(new CustomEvent("gvc-support-modal-state", {
                detail: {
                    open: true,
                    duration: 12e4
                }
            }));
        } catch (e) {}
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            try {
                chrome.runtime.sendMessage({
                    type: "supportModalState",
                    open: true,
                    duration: 12e4
                });
            } catch (e) {}
        }
        if (window.location.hash !== "#tip" && window.location.hash !== "#coffeeSection") {
            try {
                history.replaceState(null, document.title, window.location.pathname + window.location.search + "#tip");
            } catch (e) {}
        }
    }
    function closeTipModal() {
        if (!tipModal) return;
        window.removeEventListener("keydown", handleTipModalKeyDown);
        tipModal.classList.remove("active");
        tipModal.setAttribute("aria-hidden", "true");
        if ("inert" in tipModal) tipModal.inert = true;
        syncSettingsBackgroundInert();
        if (document.documentElement) document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.body.style.paddingRight = "";
        if (document.documentElement) {
            document.documentElement.classList.remove("gvc-support-active");
        }
        if (typeof window.__gvcSetSupportActive === "function") {
            window.__gvcSetSupportActive(false);
        }
        try {
            window.dispatchEvent(new CustomEvent("gvc-support-modal-state", {
                detail: {
                    open: false
                }
            }));
        } catch (e) {}
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            try {
                chrome.runtime.sendMessage({
                    type: "supportModalState",
                    open: false
                });
            } catch (e) {}
        }
        if (window.location.hash === "#tip" || window.location.hash === "#coffeeSection") {
            try {
                history.replaceState(null, document.title, window.location.pathname + window.location.search);
            } catch (e) {}
        }
        if (tipModalPreviousFocus && typeof tipModalPreviousFocus.focus === "function") {
            tipModalPreviousFocus.focus();
            tipModalPreviousFocus = null;
        }
    }
    allTipOpenButtons.forEach(btn => {
        btn.addEventListener("click", e => {
            e.preventDefault();
            openTipModal();
        });
    });
    if (closeTipModalBtn) {
        closeTipModalBtn.addEventListener("click", () => {
            closeTipModal();
        });
    }
    if (tipModal) {
        tipModal.addEventListener("click", e => {
            if (e.target === tipModal) {
                closeTipModal();
            }
        });
    }
    if (window.location.hash === "#tip" || window.location.hash === "#coffeeSection") {
        openTipModal();
    }
    window.addEventListener("hashchange", () => {
        if (window.location.hash === "#tip" || window.location.hash === "#coffeeSection") {
            openTipModal();
        }
    });
    window.addEventListener("focus", () => {
        if (window.location.hash === "#tip" || window.location.hash === "#coffeeSection") {
            openTipModal();
        }
    });
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (!message) return;
            if (message.type === "openTipModal") {
                if (!sender || !chrome.runtime || sender.id !== chrome.runtime.id || sender.tab) {
                    return;
                }
                openTipModal();
                if (typeof sendResponse === "function") {
                    sendResponse({
                        status: "ok"
                    });
                }
            }
        });
    }
    function resolveTheme(mode) {
        if (mode === "light") return "light";
        if (mode === "dark") return "dark";
        return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    function updatePreviewVideoTheme(resolvedTheme) {
        if (!previewVideo) return;
        const targetName = resolvedTheme === "light" ? "demo-light.webm" : "demo.webm";
        const currentSrc = previewVideo.currentSrc || previewVideo.src || "";
        if (!currentSrc.endsWith(targetName)) {
            const wasPlaying = !previewVideo.paused && !previewVideo.ended;
            const curTime = previewVideo.currentTime || 0;
            previewVideo.src = targetName;
            if (curTime > 0) {
                previewVideo.addEventListener("loadedmetadata", () => {
                    try {
                        previewVideo.currentTime = curTime;
                    } catch (e) {}
                }, {
                    once: true
                });
            }
            if (wasPlaying) {
                previewVideo.play().catch(() => {});
            }
        }
    }
    function applyUITheme(mode) {
        const effectiveMode = mode || "auto";
        const resolved = resolveTheme(effectiveMode);
        document.documentElement.setAttribute("data-theme", resolved);
        const csMeta = document.querySelector('meta[name="color-scheme"]');
        if (csMeta) csMeta.setAttribute("content", resolved === "light" ? "light" : "dark");
        try {
            localStorage.setItem("gvc_ui_theme", effectiveMode);
        } catch (e) {}
        if (uiThemeSelect && uiThemeSelect.value !== effectiveMode) {
            uiThemeSelect.value = effectiveMode;
        }
        applyActiveTheme(currentTheme);
        updatePreviewVideoTheme(resolved);
    }
    if (uiThemeSelect) {
        uiThemeSelect.addEventListener("change", () => {
            const chosen = uiThemeSelect.value;
            applyUITheme(chosen);
            currentConfig.uiTheme = chosen;
            triggerAutoSave();
        });
    }
    if (headerThemeToggleBtn) {
        headerThemeToggleBtn.addEventListener("click", () => {
            const currentResolved = document.documentElement.getAttribute("data-theme") || "dark";
            const nextTheme = currentResolved === "dark" ? "light" : "dark";
            applyUITheme(nextTheme);
            currentConfig.uiTheme = nextTheme;
            if (uiThemeSelect) uiThemeSelect.value = nextTheme;
            scheduleAutoSave(200, `Switched to ${nextTheme === "light" ? "Light" : "Dark"} theme`);
        });
    }
    if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
            if (!currentConfig.uiTheme || currentConfig.uiTheme === "auto") {
                applyUITheme("auto");
            }
        });
    }
    try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
            let settingsStorageChangeSeq = 0;
            chrome.storage.onChanged.addListener(async (changes, area) => {
                if ((area === "sync" || area === "local") && changes.config) {
                    const seq = ++settingsStorageChangeSeq;
                    let merged = {};
                    if (chrome.storage.sync) {
                        try {
                            const syncData = await chrome.storage.sync.get("config");
                            if (syncData && syncData.config) {
                                merged = {
                                    ...syncData.config
                                };
                            }
                        } catch (e) {}
                    }
                    if (chrome.storage.local) {
                        try {
                            const localData = await chrome.storage.local.get("config");
                            if (localData && localData.config) {
                                merged = {
                                    ...merged,
                                    ...localData.config
                                };
                            }
                        } catch (e) {}
                    }
                    if (seq !== settingsStorageChangeSeq) return;
                    if (!merged || Object.keys(merged).length === 0) {
                        if (!changes.config.newValue) return;
                        merged = changes.config.newValue;
                    }
                    const incomingStr = JSON.stringify(merged);
                    if (lastSavedConfigSnapshot && incomingStr === lastSavedConfigSnapshot) {
                        return;
                    }
                    currentConfig = {
                        ...merged
                    };
                    if (autoSaveTimer || pendingSaveRequest || rateLimitQueueTimer) {
                        return;
                    }
                    if (currentConfig.uiTheme !== undefined) {
                        applyUITheme(currentConfig.uiTheme);
                    }
                    applyConfigToUI(currentConfig, true);
                }
            });
        }
    } catch (e) {}
    const headerIssuesWrap = document.getElementById("headerIssuesWrap");
    const headerIssuesBtn = document.getElementById("headerIssuesBtn");
    const headerIssuesDropdown = document.getElementById("headerIssuesDropdown");
    const closeIssuesBtn = document.getElementById("closeIssuesBtn");
    const copyIssuesEmailBtn = document.getElementById("copyIssuesEmailBtn");
    const copyIssuesBtnText = document.getElementById("copyIssuesBtnText");
    const issuesEmailLink = document.getElementById("issuesEmailLink");
    let issuesDropdownPreviousFocus = null;
    function handleIssuesDropdownKeyDown(e) {
        if (e.key === "Escape") {
            e.preventDefault();
            closeIssuesDropdown();
            return;
        }
        if (e.key === "Tab") {
            if (!headerIssuesDropdown) return;
            const focusable = headerIssuesDropdown.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
            if (!focusable || !focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || !headerIssuesDropdown.contains(document.activeElement)) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (document.activeElement === last || !headerIssuesDropdown.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        }
    }
    function openIssuesDropdown() {
        if (!headerIssuesWrap) return;
        if (typeof closeAboutIssuesDropdown === "function") closeAboutIssuesDropdown();
        issuesDropdownPreviousFocus = document.activeElement;
        headerIssuesWrap.classList.add("is-open");
        if (headerIssuesBtn) headerIssuesBtn.setAttribute("aria-expanded", "true");
        window.addEventListener("keydown", handleIssuesDropdownKeyDown);
        if (closeIssuesBtn) {
            setTimeout(() => closeIssuesBtn.focus(), 50);
        }
    }
    function closeIssuesDropdown() {
        if (!headerIssuesWrap) return;
        window.removeEventListener("keydown", handleIssuesDropdownKeyDown);
        headerIssuesWrap.classList.remove("is-open");
        if (headerIssuesBtn) headerIssuesBtn.setAttribute("aria-expanded", "false");
        if (issuesDropdownPreviousFocus && typeof issuesDropdownPreviousFocus.focus === "function") {
            issuesDropdownPreviousFocus.focus();
            issuesDropdownPreviousFocus = null;
        }
    }
    function toggleIssuesDropdown() {
        if (!headerIssuesWrap) return;
        if (headerIssuesWrap.classList.contains("is-open")) {
            closeIssuesDropdown();
        } else {
            openIssuesDropdown();
        }
    }
    if (headerIssuesBtn) {
        headerIssuesBtn.addEventListener("click", e => {
            e.stopPropagation();
            toggleIssuesDropdown();
        });
    }
    const aboutIssuesWrap = document.getElementById("aboutIssuesWrap");
    const aboutIssuesBtn = document.getElementById("aboutIssuesBtn");
    const aboutIssuesDropdown = document.getElementById("aboutIssuesDropdown");
    const closeAboutIssuesBtn = document.getElementById("closeAboutIssuesBtn");
    const copyAboutIssuesEmailBtn = document.getElementById("copyAboutIssuesEmailBtn");
    const copyAboutIssuesBtnText = document.getElementById("copyAboutIssuesBtnText");
    const aboutIssuesEmailLink = document.getElementById("aboutIssuesEmailLink");
    let aboutIssuesDropdownPreviousFocus = null;
    let copyAboutEmailTimer = null;
    function handleAboutIssuesDropdownKeyDown(e) {
        if (!aboutIssuesWrap || !aboutIssuesWrap.classList.contains("is-open")) return;
        if (e.key === "Escape") {
            e.preventDefault();
            closeAboutIssuesDropdown();
            return;
        }
        if (e.key === "Tab") {
            if (!aboutIssuesDropdown) return;
            const focusable = aboutIssuesDropdown.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
            if (!focusable || !focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || !aboutIssuesDropdown.contains(document.activeElement)) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (document.activeElement === last || !aboutIssuesDropdown.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        }
    }
    function closeAboutIssuesDropdown(restoreFocus = true) {
        if (!aboutIssuesWrap) return;
        const wasOpen = aboutIssuesWrap.classList.contains("is-open");
        aboutIssuesWrap.classList.remove("is-open");
        if (aboutIssuesBtn) aboutIssuesBtn.setAttribute("aria-expanded", "false");
        window.removeEventListener("keydown", handleAboutIssuesDropdownKeyDown);
        if (wasOpen && restoreFocus && aboutIssuesDropdownPreviousFocus && typeof aboutIssuesDropdownPreviousFocus.focus === "function") {
            aboutIssuesDropdownPreviousFocus.focus();
        }
        aboutIssuesDropdownPreviousFocus = null;
    }
    if (aboutIssuesBtn && aboutIssuesWrap) {
        aboutIssuesBtn.addEventListener("click", e => {
            e.stopPropagation();
            const willOpen = !aboutIssuesWrap.classList.contains("is-open");
            if (willOpen) {
                closeIssuesDropdown();
                aboutIssuesDropdownPreviousFocus = document.activeElement;
                aboutIssuesWrap.classList.add("is-open");
                aboutIssuesBtn.setAttribute("aria-expanded", "true");
                window.addEventListener("keydown", handleAboutIssuesDropdownKeyDown);
                if (closeAboutIssuesBtn) setTimeout(() => closeAboutIssuesBtn.focus(), 50);
            } else {
                closeAboutIssuesDropdown();
            }
        });
    }
    if (aboutIssuesDropdown) {
        aboutIssuesDropdown.addEventListener("click", e => e.stopPropagation());
    }
    if (closeAboutIssuesBtn) {
        closeAboutIssuesBtn.addEventListener("click", e => {
            e.stopPropagation();
            closeAboutIssuesDropdown();
        });
    }
    document.addEventListener("click", e => {
        if (aboutIssuesWrap && aboutIssuesWrap.classList.contains("is-open")) {
            if (!aboutIssuesWrap.contains(e.target)) {
                closeAboutIssuesDropdown(false);
            }
        }
    });
    const copyAboutEmail = async () => {
        const email = "UniversalVideoController@gmail.com";
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(email);
            } else {
                const temp = document.createElement("textarea");
                temp.value = email;
                temp.style.position = "fixed";
                temp.style.opacity = "0";
                document.body.appendChild(temp);
                temp.select();
                document.execCommand("copy");
                document.body.removeChild(temp);
            }
            if (copyAboutIssuesBtnText) copyAboutIssuesBtnText.textContent = "Copied!";
            if (copyAboutIssuesEmailBtn) copyAboutIssuesEmailBtn.classList.add("copied");
            showToast("Email copied to clipboard!");
            if (copyAboutEmailTimer) clearTimeout(copyAboutEmailTimer);
            copyAboutEmailTimer = setTimeout(() => {
                if (copyAboutIssuesBtnText) copyAboutIssuesBtnText.textContent = "Copy";
                if (copyAboutIssuesEmailBtn) copyAboutIssuesEmailBtn.classList.remove("copied");
                copyAboutEmailTimer = null;
            }, 2e3);
        } catch (err) {
            showToast(email);
        }
    };
    if (copyAboutIssuesEmailBtn) {
        copyAboutIssuesEmailBtn.addEventListener("click", e => {
            e.stopPropagation();
            copyAboutEmail();
        });
    }
    if (aboutIssuesEmailLink) {
        aboutIssuesEmailLink.addEventListener("click", () => copyAboutEmail());
    }
    (() => {
        let rogueActive = false;
        let spamClicks = [];
        let summonStreak = 0;
        let sessionSummonCount = 0;
        let recentAngryHistory = [];
        let bossMaxHp = 3;
        let playerBaseMaxHp = 9;
        let lastSummonAt = 0;
        const SPAM_THRESHOLD = 7;
        const SPAM_WINDOW_MS = 2400;
        const STREAK_RESET_MS = 6e4;
        const TROPHY_KEY = "gvc_issues_easter_trophy";
        const BOSS_DEFEATS_KEY = "gvc_issues_boss_defeats";
        function applyEasterTrophy() {
            [ headerIssuesBtn, aboutIssuesBtn ].forEach(btn => {
                if (!btn) return;
                btn.title = "Having issues? Click to report a bug";
                if (btn.querySelector(".rogue-trophy-emoji")) return;
                const badge = document.createElement("span");
                badge.className = "rogue-trophy-emoji";
                badge.textContent = "😂";
                badge.title = "You know what you did.";
                badge.style.marginLeft = "2px";
                badge.style.fontSize = "12px";
                badge.style.lineHeight = "1";
                btn.appendChild(badge);
            });
        }
        const rollIssuesTooltip = btn => {
            if (!btn) return;
            if (btn.querySelector(".rogue-trophy-emoji")) {
                btn.title = "Having issues? Click to report a bug";
                return;
            }
            btn.title = Math.random() < .25 ? "Try spamming this button 😉" : "Having issues? Click to report a bug";
        };
        try {
            if (localStorage.getItem(TROPHY_KEY) === "1") {
                applyEasterTrophy();
            }
        } catch (e) {}
        [ headerIssuesBtn, aboutIssuesBtn ].forEach(btn => {
            if (!btn) return;
            rollIssuesTooltip(btn);
            btn.addEventListener("pointerenter", () => rollIssuesTooltip(btn));
        });
        function pickVisibleDonateBtn(originY) {
            const candidates = [ document.getElementById("openTipModalBtn"), document.getElementById("openTipModalBottomBtn") ].filter(Boolean);
            let best = null;
            let bestScore = Infinity;
            const vh = window.innerHeight || 800;
            for (const el of candidates) {
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const inView = r.bottom > 0 && r.top < vh;
                const dist = Math.abs(r.top + r.height / 2 - originY);
                const score = (inView ? 0 : 1e4) + dist;
                if (score < bestScore) {
                    bestScore = score;
                    best = el;
                }
            }
            return best;
        }
        const POST_EVENT_IMMUNITY_MS = 500;
        const POST_EVENT_BLOCKED_EVENTS = [ "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "contextmenu" ];
        let postEventImmunityTimer = null;
        const blockPostEventClick = ev => {
            if (!ev.isTrusted) return;
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation();
        };
        const clearPostEventClickImmunity = () => {
            if (!postEventImmunityTimer) return;
            clearTimeout(postEventImmunityTimer);
            postEventImmunityTimer = null;
            for (const evtName of POST_EVENT_BLOCKED_EVENTS) {
                window.removeEventListener(evtName, blockPostEventClick, true);
            }
        };
        const activatePostEventClickImmunity = (durationMs = POST_EVENT_IMMUNITY_MS) => {
            if (!postEventImmunityTimer) {
                for (const evtName of POST_EVENT_BLOCKED_EVENTS) {
                    window.addEventListener(evtName, blockPostEventClick, true);
                }
            } else {
                clearTimeout(postEventImmunityTimer);
            }
            postEventImmunityTimer = setTimeout(() => {
                postEventImmunityTimer = null;
                for (const evtName of POST_EVENT_BLOCKED_EVENTS) {
                    window.removeEventListener(evtName, blockPostEventClick, true);
                }
            }, durationMs);
        };
        function launchRogueIssuesCursor(btnEl) {
            if (rogueActive || !btnEl) return;
            if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            const origSvg = btnEl.querySelector("svg");
            if (!origSvg) return;
            const setArenaHidden = hide => {
                const wasHidden = document.documentElement.classList.contains("rogue-arena-mode");
                if (hide) {
                    clearPostEventClickImmunity();
                } else if (wasHidden) {
                    activatePostEventClickImmunity(POST_EVENT_IMMUNITY_MS);
                }
                document.documentElement.classList.toggle("rogue-arena-mode", hide);
                const pv = document.getElementById("previewVideo");
                if (pv) pv.style.visibility = hide ? "hidden" : "";
                window.dispatchEvent(new CustomEvent("__gvc_arena_hide__", {
                    detail: {
                        hide: hide
                    }
                }));
            };
            rogueActive = true;
            closeIssuesDropdown();
            closeAboutIssuesDropdown();
            setArenaHidden(true);
            const startRect = origSvg.getBoundingClientRect();
            const clone = origSvg.cloneNode(true);
            clone.setAttribute("class", "rogue-issues-cursor");
            document.body.appendChild(clone);
            origSvg.style.opacity = "0";
            let x = startRect.left;
            let y = startRect.top;
            let vx = (Math.random() > .5 ? 1 : -1) * (3.5 + Math.random() * 2);
            let vy = -4.5 - Math.random() * 2;
            let mouseX = startRect.left + startRect.width / 2;
            let mouseY = startRect.top + startRect.height / 2;
            let pointerInsideWindow = true;
            let lastMouseMoveAt = performance.now();
            const t0 = performance.now();
            let popped = false;
            let isDed = false;
            let isPlayerDefeated = false;
            let playerDefeatedAt = 0;
            let donateSpamCount = 0;
            let lastDonateSpamAt = 0;
            let dedStartAt = 0;
            let nudgeCount = 0;
            let lastNudgeAt = 0;
            let prevMouseX = mouseX;
            let prevMouseY = mouseY;
            let mouseSpeed = 0;
            let dedBubble = null;
            let arenaHudPill = null;
            let arenaCloseBtn = null;
            const currentBossMaxHp = bossMaxHp;
            let angryHp = currentBossMaxHp;
            const playerMaxHp = playerBaseMaxHp;
            let playerHp = playerMaxHp;
            const updateArenaHud = () => {
                if (!arenaHudPill || !isAttackMode) return;
                arenaHudPill.textContent = `You ${Math.max(0, playerHp)}/${playerMaxHp}  ·  Boss ${Math.max(0, angryHp)}/${currentBossMaxHp}`;
            };
            const quitArena = () => {
                popped = true;
                removeInputGuards();
                updateRogueGridPointer(0, 0, false);
                clone.remove();
                restoreButtonUI();
                rogueActive = false;
            };
            const blockPageClick = ev => {
                if (!ev.isTrusted) return;
                if (arenaCloseBtn && arenaCloseBtn.contains(ev.target)) return;
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
            };
            const onEscapeQuit = ev => {
                if (ev.key !== "Escape") return;
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                quitArena();
            };
            const removeInputGuards = () => {
                window.removeEventListener("pointermove", onPointerMove);
                document.removeEventListener("mouseleave", onPointerOut);
                window.removeEventListener("blur", onPointerOut);
                window.removeEventListener("pointerdown", onCatchClick, true);
                window.removeEventListener("mousedown", blockPageClick, true);
                window.removeEventListener("click", blockPageClick, true);
                window.removeEventListener("keydown", onEscapeQuit, true);
            };
            const restoreButtonUI = () => {
                setArenaHidden(false);
                origSvg.style.opacity = "";
                if (donateBtn) donateBtn.classList.remove("rogue-donate-tap");
                if (dedBubble) {
                    dedBubble.remove();
                    dedBubble = null;
                }
                if (arenaHudPill) {
                    arenaHudPill.remove();
                    arenaHudPill = null;
                }
                if (arenaCloseBtn) {
                    arenaCloseBtn.remove();
                    arenaCloseBtn = null;
                }
            };
            const startDedSequence = () => {
                if (isDed || popped) return;
                isDed = true;
                dedStartAt = performance.now();
                removeInputGuards();
                updateRogueGridPointer(0, 0, false);
                clone.classList.remove("is-angry", "is-hit");
                clone.classList.add("is-ded");
                if (arenaHudPill) arenaHudPill.textContent = `0/${currentBossMaxHp}`;
                spawnPopBurst(x + 11, y + 11, 10, false);
                dedBubble = document.createElement("div");
                dedBubble.className = "rogue-ded-bubble";
                dedBubble.textContent = "I'm ded";
                document.body.appendChild(dedBubble);
                vx = (Math.random() - .5) * 3;
                vy = -4.5;
                summonStreak = 0;
                bossMaxHp = Math.min(999, bossMaxHp * 2);
                playerBaseMaxHp += 3;
                try {
                    const defeats = (parseInt(localStorage.getItem(BOSS_DEFEATS_KEY) || "0", 10) || 0) + 1;
                    localStorage.setItem(BOSS_DEFEATS_KEY, String(defeats));
                    if (defeats >= 3) {
                        localStorage.setItem(TROPHY_KEY, "1");
                        applyEasterTrophy();
                    }
                } catch (e) {}
            };
            const popAndFinish = () => {
                if (popped || isDed) return;
                popped = true;
                removeInputGuards();
                setArenaHidden(false);
                if (arenaHudPill) {
                    arenaHudPill.remove();
                    arenaHudPill = null;
                }
                if (arenaCloseBtn) {
                    arenaCloseBtn.remove();
                    arenaCloseBtn = null;
                }
                updateRogueGridPointer(0, 0, false);
                spawnPopBurst(x + 11, y + 11, 12, false);
                clone.remove();
                setTimeout(() => {
                    restoreButtonUI();
                    rogueActive = false;
                }, 520);
            };
            const onCatchClick = ev => {
                if (popped || isDed || isPlayerDefeated || !ev.isTrusted) return;
                if (arenaCloseBtn && arenaCloseBtn.contains(ev.target)) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    ev.stopImmediatePropagation();
                    quitArena();
                    return;
                }
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                if (ev.button !== 0 || performance.now() - t0 < 500) return;
                const cx = x + 11;
                const cy = y + 11;
                if (Math.hypot(ev.clientX - cx, ev.clientY - cy) <= 30) {
                    if (isAttackMode) {
                        angryHp -= 1;
                        updateArenaHud(0);
                        if (angryHp <= 0) {
                            startDedSequence();
                        } else {
                            spawnPopBurst(cx, cy, 8, true);
                            clone.classList.add("is-hit");
                            setTimeout(() => clone.classList.remove("is-hit"), 120);
                            const kdx = cx - ev.clientX || Math.random() - .5;
                            const kdy = cy - ev.clientY || -1;
                            const kdist = Math.hypot(kdx, kdy) || 1;
                            vx = kdx / kdist * 14;
                            vy = kdy / kdist * 14;
                        }
                    } else {
                        popAndFinish();
                    }
                } else {
                    triggerGridRipple(ev.clientX, ev.clientY, 155, .9);
                }
            };
            const onPointerMove = ev => {
                const innerW = document.documentElement.clientWidth || window.innerWidth || 1e3;
                const innerH = document.documentElement.clientHeight || window.innerHeight || 700;
                mouseSpeed = Math.hypot(ev.clientX - prevMouseX, ev.clientY - prevMouseY);
                prevMouseX = ev.clientX;
                prevMouseY = ev.clientY;
                mouseX = ev.clientX;
                mouseY = ev.clientY;
                pointerInsideWindow = ev.clientX >= 0 && ev.clientX < innerW - 2 && ev.clientY >= 0 && ev.clientY < innerH - 2;
                lastMouseMoveAt = performance.now();
            };
            const onPointerOut = () => {
                pointerInsideWindow = false;
            };
            window.addEventListener("pointermove", onPointerMove, {
                passive: true
            });
            document.addEventListener("mouseleave", onPointerOut, {
                passive: true
            });
            window.addEventListener("blur", onPointerOut, {
                passive: true
            });
            window.addEventListener("pointerdown", onCatchClick, true);
            window.addEventListener("mousedown", blockPageClick, true);
            window.addEventListener("click", blockPageClick, true);
            window.addEventListener("keydown", onEscapeQuit, true);
            let donateBtn = null;
            let donatePicked = false;
            const nowWall = Date.now();
            if (nowWall - lastSummonAt > STREAK_RESET_MS) {
                summonStreak = 0;
            }
            sessionSummonCount += 1;
            const hadRecentAngry = recentAngryHistory.slice(-3).some(Boolean);
            const isPityAngry = sessionSummonCount % 4 === 0 && !hadRecentAngry;
            const attackChance = isPityAngry ? 1 : Math.min(1, .05 + summonStreak * .05);
            const isAttackMode = Math.random() < attackChance;
            recentAngryHistory.push(isAttackMode);
            if (recentAngryHistory.length > 3) recentAngryHistory.shift();
            const shouldTapDonate = !isAttackMode;
            arenaCloseBtn = document.createElement("button");
            arenaCloseBtn.type = "button";
            arenaCloseBtn.className = "rogue-arena-close";
            arenaCloseBtn.title = "Exit (Esc)";
            arenaCloseBtn.setAttribute("aria-label", "Exit");
            const closeSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            closeSvg.setAttribute("viewBox", "0 0 24 24");
            closeSvg.setAttribute("width", "16");
            closeSvg.setAttribute("height", "16");
            closeSvg.setAttribute("aria-hidden", "true");
            const closePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            closePath.setAttribute("d", "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z");
            closePath.setAttribute("fill", "currentColor");
            closeSvg.appendChild(closePath);
            arenaCloseBtn.appendChild(closeSvg);
            arenaCloseBtn.addEventListener("click", ev => {
                ev.preventDefault();
                ev.stopPropagation();
                quitArena();
            });
            document.body.appendChild(arenaCloseBtn);
            if (isAttackMode) {
                arenaHudPill = document.createElement("div");
                arenaHudPill.className = "rogue-arena-hud is-angry";
                document.body.appendChild(arenaHudPill);
                clone.classList.add("is-angry");
                updateArenaHud();
            }
            let fleeMs = Math.min(3e4, 1e4 + summonStreak * 1e3);
            summonStreak += 1;
            lastSummonAt = nowWall;
            const TAP_MS = 1100;
            const RETURN_MS = 900;
            let tapped1 = false;
            let tapped2 = false;
            let retStartX = x;
            let retStartY = y;
            let retInited = false;
            let cornerStress = 0;
            let scaredHeading = Math.atan2(vy, vx) * 180 / Math.PI + 45;
            let lastSweatAt = 0;
            let lastBounceRippleAt = 0;
            let lastBiteAt = 0;
            let lastWallSlamAt = 0;
            let wanderTargetX = (window.innerWidth || 1e3) * .5;
            let wanderTargetY = (window.innerHeight || 700) * .5;
            let wanderNextPickAt = 0;
            let wanderPace = 7;
            const triggerGridRipple = (rx, ry, maxRadius = 150, strength = .85) => {
                window.dispatchEvent(new CustomEvent("gvc-dot-grid-ripple", {
                    detail: {
                        x: rx,
                        y: ry,
                        maxRadius: maxRadius,
                        strength: strength
                    }
                }));
            };
            const updateRogueGridPointer = (rx, ry, active, angry = false) => {
                window.dispatchEvent(new CustomEvent("gvc-dot-grid-rogue", {
                    detail: {
                        x: rx,
                        y: ry,
                        active: active,
                        angry: angry
                    }
                }));
            };
            const spawnPopBurst = (px, py, count = 12, angry = false) => {
                triggerGridRipple(px, py, 240, 1.25);
                setTimeout(() => triggerGridRipple(px, py, 190, .9), 90);
                for (let i = 0; i < count; i++) {
                    const spark = document.createElement("div");
                    spark.className = angry ? "rogue-pop-spark is-angry" : "rogue-pop-spark";
                    const angle = Math.PI * 2 * i / count + (Math.random() - .5) * .35;
                    const speed = 42 + Math.random() * 54;
                    const dx = Math.cos(angle) * speed;
                    const dy = Math.sin(angle) * speed;
                    const size = 4 + Math.random() * 4;
                    spark.style.width = `${size.toFixed(1)}px`;
                    spark.style.height = `${size.toFixed(1)}px`;
                    spark.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(1)`;
                    spark.style.opacity = "1";
                    spark.style.transition = "transform 0.52s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.52s ease-out";
                    document.body.appendChild(spark);
                    requestAnimationFrame(() => {
                        spark.style.transform = `translate3d(${(px + dx).toFixed(1)}px, ${(py + dy).toFixed(1)}px, 0) scale(0.15)`;
                        spark.style.opacity = "0";
                    });
                    setTimeout(() => spark.remove(), 560);
                }
            };
            const spawnSweatDrop = (px, py) => {
                const drop = document.createElement("div");
                drop.className = "rogue-sweat-drop";
                const side = Math.random() > .5 ? 1 : -1;
                const angle = -Math.PI * .5 + side * (.25 + Math.random() * .85);
                const dist = 16 + Math.random() * 18;
                const dx = Math.cos(angle) * dist;
                const dy = Math.sin(angle) * dist;
                const size = 3 + Math.random() * 1.8;
                drop.style.width = `${size.toFixed(1)}px`;
                drop.style.height = `${size.toFixed(1)}px`;
                drop.style.setProperty("--sx0", `${(px + side * 4).toFixed(1)}px`);
                drop.style.setProperty("--sy0", `${(py - 4).toFixed(1)}px`);
                drop.style.setProperty("--sx1", `${(px + side * 4 + dx * .65).toFixed(1)}px`);
                drop.style.setProperty("--sy1", `${(py - 4 + dy * .85).toFixed(1)}px`);
                drop.style.setProperty("--sx2", `${(px + side * 4 + dx * 1.15).toFixed(1)}px`);
                drop.style.setProperty("--sy2", `${(py - 4 + dy * .25 + 22).toFixed(1)}px`);
                document.body.appendChild(drop);
                setTimeout(() => drop.remove(), 480);
            };
            const pulseDonate = () => {
                if (!donateBtn) return;
                donateBtn.classList.remove("rogue-donate-tap");
                void donateBtn.offsetWidth;
                donateBtn.classList.add("rogue-donate-tap");
                const dr = donateBtn.getBoundingClientRect();
                triggerGridRipple(dr.left + dr.width * .5, dr.top + dr.height * .5, 165, 1);
            };
            function step(now) {
                if (popped) return;
                const elapsed = now - t0;
                const vw = document.documentElement.clientWidth || window.innerWidth || 1e3;
                const vh = document.documentElement.clientHeight || window.innerHeight || 700;
                let scale = 1;
                let rot = 0;
                if (isDed) {
                    const dedElapsed = now - dedStartAt;
                    const floorY = vh - 30;
                    if (y < floorY || vy < 0) {
                        vy += .55;
                        x = Math.max(18, Math.min(vw - 38, x + vx));
                        y += vy;
                        if (y >= floorY) {
                            y = floorY;
                            vy = Math.abs(vy) > 3.2 ? -vy * .36 : 0;
                            vx *= .6;
                        }
                    }
                    const fadeOut = dedElapsed > 4e3 ? Math.max(0, 1 - (dedElapsed - 4e3) / 500) : 1;
                    clone.style.setProperty("--wind", "0");
                    clone.style.opacity = String((.72 * fadeOut).toFixed(2));
                    clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(0deg) scale(1.05)`;
                    if (dedBubble) {
                        const bx = Math.max(12, Math.min(vw - 74, x - 16));
                        const by = Math.max(12, y - 30);
                        dedBubble.style.opacity = String(fadeOut.toFixed(2));
                        dedBubble.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
                    }
                    if (dedElapsed >= 4500) {
                        clone.remove();
                        restoreButtonUI();
                        rogueActive = false;
                        return;
                    }
                    requestAnimationFrame(step);
                    return;
                }
                if (isPlayerDefeated) {
                    const defElapsed = now - playerDefeatedAt;
                    const SPAM_TOTAL_MS = 1800;
                    if (defElapsed < SPAM_TOTAL_MS && donateBtn) {
                        const dr = donateBtn.getBoundingClientRect();
                        const tx = dr.left + dr.width * .52;
                        const ty = dr.top + dr.height * .5;
                        x += (tx - x) * .25;
                        y += (ty - y) * .25;
                        const nearDonate = Math.hypot(tx - x, ty - y) < 28;
                        if (nearDonate && donateSpamCount < 6 && now - lastDonateSpamAt > 210) {
                            lastDonateSpamAt = now;
                            donateSpamCount += 1;
                            pulseDonate();
                            if (donateSpamCount === 6 && Math.random() < .25) {
                                donateBtn.click();
                            }
                        }
                        const squish = now - lastDonateSpamAt < 90 ? .78 : 1.18;
                        const tapWind = now - lastDonateSpamAt < 110 ? 1 : .78;
                        clone.style.setProperty("--wind", tapWind.toFixed(2));
                        updateRogueGridPointer(x + 11, y + 11, true, true);
                        clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(-10deg) scale(${squish.toFixed(2)})`;
                        requestAnimationFrame(step);
                        return;
                    }
                    if (!retInited) {
                        retInited = true;
                        retStartX = x;
                        retStartY = y;
                        clone.classList.remove("is-angry");
                    }
                    const rt = Math.min(1, (defElapsed - (donateBtn ? SPAM_TOTAL_MS : 0)) / RETURN_MS);
                    const ease = 1 - Math.pow(1 - rt, 3);
                    const homeRect = origSvg.getBoundingClientRect();
                    const homeDx = homeRect.left - retStartX;
                    const homeDy = homeRect.top - retStartY;
                    const homeDeg = Math.hypot(homeDx, homeDy) > 10 ? Math.atan2(homeDy, homeDx) * 180 / Math.PI + 45 : 0;
                    const dockRot = homeDeg * (1 - Math.pow(rt, 3));
                    x = retStartX + homeDx * ease;
                    y = retStartY + homeDy * ease;
                    clone.style.setProperty("--wind", Math.max(.15, (1 - ease) * .95).toFixed(2));
                    updateRogueGridPointer(x + 11, y + 11, true, false);
                    clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${dockRot.toFixed(1)}deg) scale(${(1.12 - .12 * ease).toFixed(2)})`;
                    if (rt >= 1) {
                        updateRogueGridPointer(0, 0, false);
                        clone.remove();
                        restoreButtonUI();
                        rogueActive = false;
                        return;
                    }
                    requestAnimationFrame(step);
                    return;
                }
                if (!isAttackMode && elapsed >= fleeMs) {
                    clone.classList.remove("is-angry");
                    setArenaHidden(false);
                    if (arenaHudPill) {
                        arenaHudPill.remove();
                        arenaHudPill = null;
                    }
                    if (arenaCloseBtn) {
                        arenaCloseBtn.remove();
                        arenaCloseBtn = null;
                    }
                    if (shouldTapDonate && !donatePicked) {
                        donatePicked = true;
                        donateBtn = pickVisibleDonateBtn(y);
                    }
                }
                if (isAttackMode) {
                    const parkedAtEdge = (mouseX <= 26 || mouseX >= vw - 26 || mouseY <= 26 || mouseY >= vh - 26) && now - lastMouseMoveAt > 250;
                    const targetX = !pointerInsideWindow || parkedAtEdge ? vw * .5 : mouseX;
                    const targetY = !pointerInsideWindow || parkedAtEdge ? vh * .5 : mouseY;
                    const isStalkingCenter = !pointerInsideWindow || parkedAtEdge;
                    const dx = targetX - (x + 11);
                    const dy = targetY - (y + 11);
                    const dist = Math.hypot(dx, dy) || 1;
                    const nx = dx / dist;
                    const ny = dy / dist;
                    const cycleT = elapsed % 3500;
                    const isDirectLunge = !isStalkingCenter && cycleT >= 3e3;
                    if (isStalkingCenter) {
                        const safePad = 95;
                        const reached = Math.hypot(wanderTargetX - x, wanderTargetY - y) < 38;
                        if (now >= wanderNextPickAt || reached) {
                            const modeRoll = Math.random();
                            if (modeRoll < .22) {
                                wanderTargetX = x + (Math.random() - .5) * 28;
                                wanderTargetY = y + (Math.random() - .5) * 28;
                                wanderPace = 2.5;
                                wanderNextPickAt = now + 380 + Math.random() * 480;
                            } else if (modeRoll < .62) {
                                wanderTargetX = safePad + Math.random() * Math.max(80, vw - safePad * 2);
                                wanderTargetY = safePad + Math.random() * Math.max(80, vh - safePad * 2);
                                wanderPace = 13 + Math.random() * 5;
                                wanderNextPickAt = now + 550 + Math.random() * 650;
                            } else {
                                wanderTargetX = safePad + Math.random() * Math.max(80, vw - safePad * 2);
                                wanderTargetY = safePad + Math.random() * Math.max(80, vh - safePad * 2);
                                wanderPace = 4.2 + Math.random() * 3.5;
                                wanderNextPickAt = now + 900 + Math.random() * 900;
                            }
                        }
                        const wdx = wanderTargetX - x;
                        const wdy = wanderTargetY - y;
                        const wdist = Math.hypot(wdx, wdy) || 1;
                        const wnx = wdx / wdist;
                        const wny = wdy / wdist;
                        const curve = Math.sin(now * .0045) * .45;
                        const accel = wanderPace > 10 ? 1.15 : .45;
                        vx += (wnx - wny * curve) * accel;
                        vy += (wny + wnx * curve) * accel;
                        if (x < safePad) vx += (safePad - x) * .06;
                        if (x > vw - safePad) vx -= (x - (vw - safePad)) * .06;
                        if (y < safePad) vy += (safePad - y) * .06;
                        if (y > vh - safePad) vy -= (y - (vh - safePad)) * .06;
                        vx *= .92;
                        vy *= .92;
                        const spd = Math.hypot(vx, vy);
                        if (spd > wanderPace) {
                            vx = vx / spd * wanderPace;
                            vy = vy / spd * wanderPace;
                        }
                    } else if (isDirectLunge) {
                        const accel = dist > 60 ? 1.85 : 2.5;
                        vx += nx * accel + (Math.random() - .5) * .45;
                        vy += ny * accel + (Math.random() - .5) * .45;
                        vx *= .92;
                        vy *= .92;
                        const maxSpd = 17;
                        const spd = Math.hypot(vx, vy);
                        if (spd > maxSpd) {
                            vx = vx / spd * maxSpd;
                            vy = vy / spd * maxSpd;
                        }
                    } else {
                        const sweepDir = Math.floor(elapsed / 1200) % 2 === 0 ? 1 : -1;
                        const tx = -ny * sweepDir;
                        const ty = nx * sweepDir;
                        const divePull = dist > 90 ? 1.85 : .75;
                        const curvePush = dist > 90 ? .55 : .25;
                        vx += nx * divePull + tx * curvePush;
                        vy += ny * divePull + ty * curvePush;
                        vx *= .965;
                        vy *= .965;
                        const maxSpd = 21;
                        const spd = Math.hypot(vx, vy);
                        if (spd > maxSpd) {
                            vx = vx / spd * maxSpd;
                            vy = vy / spd * maxSpd;
                        }
                    }
                    x += vx;
                    y += vy;
                    const pad = 12;
                    let slammedWall = false;
                    const impactSpd = Math.hypot(vx, vy);
                    if (x < pad) {
                        x = pad;
                        vx = Math.abs(vx) * .8 + 1.5;
                        slammedWall = true;
                    }
                    if (x > vw - 34) {
                        x = vw - 34;
                        vx = -Math.abs(vx) * .8 - 1.5;
                        slammedWall = true;
                    }
                    if (y < pad) {
                        y = pad;
                        vy = Math.abs(vy) * .8 + 1.5;
                        slammedWall = true;
                    }
                    if (y > vh - 34) {
                        y = vh - 34;
                        vy = -Math.abs(vy) * .8 - 1.5;
                        slammedWall = true;
                    }
                    if (!isStalkingCenter && slammedWall && impactSpd >= 10 && elapsed >= 500 && now - lastWallSlamAt > 450 && now - lastMouseMoveAt < 700) {
                        lastWallSlamAt = now;
                        angryHp -= 1;
                        updateArenaHud(fleeMs - elapsed);
                        if (angryHp <= 0) {
                            startDedSequence();
                            requestAnimationFrame(step);
                            return;
                        }
                        spawnPopBurst(x + 11, y + 11, 8, true);
                        clone.classList.add("is-hit");
                        setTimeout(() => clone.classList.remove("is-hit"), 120);
                    }
                    if (!isStalkingCenter && dist < 24 && elapsed >= 500 && now - lastBiteAt > 380) {
                        lastBiteAt = now;
                        spawnPopBurst(mouseX, mouseY, 6, true);
                        vx = -nx * 13;
                        vy = -ny * 13;
                        playerHp -= 1;
                        updateArenaHud(fleeMs - elapsed);
                        if (playerHp <= 0) {
                            isPlayerDefeated = true;
                            playerDefeatedAt = now;
                            playerBaseMaxHp += 3;
                            removeInputGuards();
                            setArenaHidden(false);
                            if (arenaHudPill) {
                                arenaHudPill.remove();
                                arenaHudPill = null;
                            }
                            donateBtn = pickVisibleDonateBtn(y);
                            requestAnimationFrame(step);
                            return;
                        }
                    }
                    const aimDeg = Math.atan2(vy, vx) * 180 / Math.PI + 45;
                    const rageShake = Math.sin(now * .09) * (isDirectLunge ? 8 : 4);
                    const windAmt = Math.min(1, Math.max(0, (Math.hypot(vx, vy) - 2.5) / 9.5));
                    scale = (isDirectLunge ? 1.36 : 1.24) + Math.sin(now * .04) * .05;
                    clone.style.setProperty("--wind", windAmt.toFixed(2));
                    updateRogueGridPointer(x + 11, y + 11, true, true);
                    clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(aimDeg + rageShake).toFixed(1)}deg) scale(${scale.toFixed(2)})`;
                    requestAnimationFrame(step);
                    return;
                }
                if (elapsed < fleeMs) {
                    const dx = x - mouseX;
                    const dy = y - mouseY;
                    const dist = Math.hypot(dx, dy) || 1;
                    const panic = Math.max(0, Math.min(1, (250 - dist) / 210));
                    if (dist < 230) {
                        const push = (230 - dist) / 230 * 3.8;
                        const juke = (Math.random() - .5) * panic * 2.6;
                        const nx = dx / dist;
                        const ny = dy / dist;
                        vx += nx * push - ny * juke;
                        vy += ny * push + nx * juke;
                    } else {
                        vx += (Math.random() - .5) * 1.1;
                        vy += (Math.random() - .5) * 1.1;
                    }
                    vx *= .91;
                    vy *= .91;
                    const maxSpd = 11 + panic * 9;
                    const spd = Math.hypot(vx, vy);
                    if (spd > maxSpd) {
                        vx = vx / spd * maxSpd;
                        vy = vy / spd * maxSpd;
                    }
                    x += vx;
                    y += vy;
                    const cx = x + 11;
                    const cy = y + 11;
                    const hitDist = Math.hypot(cx - mouseX, cy - mouseY);
                    if (pointerInsideWindow && elapsed >= 500 && hitDist <= 18 && now - lastMouseMoveAt < 80 && mouseSpeed >= 6 && now - lastNudgeAt >= 450) {
                        lastNudgeAt = now;
                        nudgeCount += 1;
                        if (nudgeCount >= 3) {
                            popAndFinish();
                            return;
                        }
                        const ndx = cx - mouseX || Math.random() - .5;
                        const ndy = cy - mouseY || -1;
                        const ndist = Math.hypot(ndx, ndy) || 1;
                        vx = ndx / ndist * 14;
                        vy = ndy / ndist * 14;
                        clone.classList.add("is-hit");
                        setTimeout(() => clone.classList.remove("is-hit"), 120);
                        spawnPopBurst(cx, cy, 5, false);
                    }
                    const pad = 18;
                    let hitX = false;
                    let hitY = false;
                    if (x < pad) {
                        x = pad;
                        vx = Math.abs(vx) * .9 + 2.4;
                        hitX = true;
                    }
                    if (x > vw - 36) {
                        x = vw - 36;
                        vx = -Math.abs(vx) * .9 - 2.4;
                        hitX = true;
                    }
                    if (y < pad) {
                        y = pad;
                        vy = Math.abs(vy) * .9 + 2.4;
                        hitY = true;
                    }
                    if (y > vh - 36) {
                        y = vh - 36;
                        vy = -Math.abs(vy) * .9 - 2.4;
                        hitY = true;
                    }
                    if ((hitX || hitY) && now - lastBounceRippleAt > 140) {
                        lastBounceRippleAt = now;
                        triggerGridRipple(x + 11, y + 11, 110, .55);
                    }
                    const nearXWall = x <= pad + 14 || x >= vw - 50;
                    const nearYWall = y <= pad + 14 || y >= vh - 50;
                    const inCorner = nearXWall && nearYWall && dist < 140;
                    if (elapsed >= 500) {
                        if (inCorner && (hitX || hitY)) {
                            cornerStress += .028;
                        } else if (inCorner) {
                            cornerStress += .012;
                        } else {
                            cornerStress = Math.max(0, cornerStress - .012);
                        }
                    }
                    if (cornerStress >= 1) {
                        popAndFinish();
                        return;
                    }
                    const flightSpd = Math.hypot(vx, vy);
                    if (flightSpd > .6) {
                        const targetDeg = Math.atan2(vy, vx) * 180 / Math.PI + 45;
                        const delta = (targetDeg - scaredHeading + 540) % 360 - 180;
                        scaredHeading += delta * .18;
                    }
                    const nervousWobble = Math.sin(now * .028) * (2.5 + panic * 4.5 + cornerStress * 5.5);
                    rot = scaredHeading + nervousWobble;
                    scale = 1.12 - panic * .08 + cornerStress * .3;
                    const stressLevel = Math.max(panic, cornerStress);
                    const sweatInterval = Math.max(55, 125 - stressLevel * 70);
                    if (now - lastSweatAt > sweatInterval) {
                        lastSweatAt = now;
                        const burstCount = stressLevel > .45 ? 3 : 2;
                        for (let s = 0; s < burstCount; s++) {
                            spawnSweatDrop(x + 11, y + 11);
                        }
                    }
                    clone.style.setProperty("--wind", Math.min(.95, Math.max(0, (flightSpd - 1.8) / 8)).toFixed(2));
                    updateRogueGridPointer(x + 11, y + 11, true);
                    clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(2)})`;
                    requestAnimationFrame(step);
                    return;
                } else if (elapsed < fleeMs + TAP_MS && donateBtn) {
                    const dr = donateBtn.getBoundingClientRect();
                    const tx = dr.left + dr.width * .52;
                    const ty = dr.top + dr.height * .5;
                    const tapElapsed = elapsed - fleeMs;
                    x += (tx - x) * .22;
                    y += (ty - y) * .22;
                    if (tapElapsed > 420 && tapElapsed < 560) {
                        scale = .82;
                        if (!tapped1) {
                            tapped1 = true;
                            pulseDonate();
                        }
                    } else if (tapElapsed > 740 && tapElapsed < 880) {
                        scale = .82;
                        if (!tapped2) {
                            tapped2 = true;
                            pulseDonate();
                            if (Math.random() < .25 && donateBtn) {
                                donateBtn.click();
                            }
                        }
                    } else {
                        scale = 1.12;
                    }
                    rot = -8;
                    clone.style.setProperty("--wind", scale < 1 ? "1" : "0.78");
                } else {
                    if (!retInited) {
                        retInited = true;
                        retStartX = x;
                        retStartY = y;
                    }
                    const rt = Math.min(1, (elapsed - (fleeMs + (donateBtn ? TAP_MS : 0))) / RETURN_MS);
                    const ease = 1 - Math.pow(1 - rt, 3);
                    const homeRect = origSvg.getBoundingClientRect();
                    const homeDx = homeRect.left - retStartX;
                    const homeDy = homeRect.top - retStartY;
                    const homeDeg = Math.hypot(homeDx, homeDy) > 10 ? Math.atan2(homeDy, homeDx) * 180 / Math.PI + 45 : 0;
                    x = retStartX + homeDx * ease;
                    y = retStartY + homeDy * ease;
                    scale = 1.12 - .12 * ease;
                    rot = homeDeg * (1 - Math.pow(rt, 3));
                    clone.style.setProperty("--wind", Math.max(.15, (1 - ease) * .95).toFixed(2));
                    if (rt >= 1) {
                        removeInputGuards();
                        updateRogueGridPointer(0, 0, false);
                        clone.remove();
                        restoreButtonUI();
                        rogueActive = false;
                        return;
                    }
                }
                updateRogueGridPointer(x + 11, y + 11, true);
                clone.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(2)})`;
                requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
        }
        function onIssuesBtnSpamCheck(btnEl) {
            if (rogueActive) return;
            const now = Date.now();
            spamClicks = spamClicks.filter(t => now - t < SPAM_WINDOW_MS);
            spamClicks.push(now);
            if (spamClicks.length >= SPAM_THRESHOLD) {
                spamClicks = [];
                launchRogueIssuesCursor(btnEl);
            }
        }
        if (headerIssuesBtn) {
            headerIssuesBtn.addEventListener("click", () => onIssuesBtnSpamCheck(headerIssuesBtn));
        }
        if (aboutIssuesBtn) {
            aboutIssuesBtn.addEventListener("click", () => onIssuesBtnSpamCheck(aboutIssuesBtn));
        }
    })();
    if (headerIssuesDropdown) {
        headerIssuesDropdown.addEventListener("click", e => {
            e.stopPropagation();
        });
    }
    if (closeIssuesBtn) {
        closeIssuesBtn.addEventListener("click", e => {
            e.stopPropagation();
            closeIssuesDropdown();
        });
    }
    async function copyIssuesEmail() {
        const email = "UniversalVideoController@gmail.com";
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(email);
            } else {
                const temp = document.createElement("textarea");
                temp.value = email;
                temp.style.position = "fixed";
                temp.style.opacity = "0";
                document.body.appendChild(temp);
                temp.select();
                document.execCommand("copy");
                document.body.removeChild(temp);
            }
            if (copyIssuesBtnText) copyIssuesBtnText.textContent = "Copied!";
            if (copyIssuesEmailBtn) copyIssuesEmailBtn.classList.add("copied");
            showToast("Email copied to clipboard!");
            setTimeout(() => {
                if (copyIssuesBtnText) copyIssuesBtnText.textContent = "Copy";
                if (copyIssuesEmailBtn) copyIssuesEmailBtn.classList.remove("copied");
            }, 2e3);
        } catch (err) {
            showToast("UniversalVideoController@gmail.com");
        }
    }
    if (copyIssuesEmailBtn) {
        copyIssuesEmailBtn.addEventListener("click", e => {
            e.stopPropagation();
            copyIssuesEmail();
        });
    }
    if (issuesEmailLink) {
        issuesEmailLink.addEventListener("click", e => {
            copyIssuesEmail();
        });
    }
    document.addEventListener("click", e => {
        if (headerIssuesWrap && headerIssuesWrap.classList.contains("is-open")) {
            if (!headerIssuesWrap.contains(e.target)) {
                closeIssuesDropdown();
            }
        }
    });
    const exportSettingsBtn = document.getElementById("exportSettingsBtn");
    const importSettingsBtn = document.getElementById("importSettingsBtn");
    const importSettingsInput = document.getElementById("importSettingsInput");
    if (exportSettingsBtn) {
        exportSettingsBtn.addEventListener("click", async () => {
            try {
                let merged = Object.assign({}, currentConfig || {});
                if (typeof chrome !== "undefined" && chrome.storage) {
                    if (chrome.storage.sync) {
                        try {
                            const syncRes = await chrome.storage.sync.get("config");
                            if (syncRes && syncRes.config) merged = {
                                ...merged,
                                ...syncRes.config
                            };
                        } catch (e) {}
                    }
                    if (chrome.storage.local) {
                        try {
                            const localRes = await chrome.storage.local.get("config");
                            if (localRes && localRes.config) merged = {
                                ...merged,
                                ...localRes.config
                            };
                        } catch (e) {}
                    }
                }
                const liveCfg = typeof buildConfigFromUI === "function" ? buildConfigFromUI(merged) : merged;
                const manifestVersion = typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getManifest === "function" ? chrome.runtime.getManifest().version : "";
                const payload = {
                    _uvcBackup: true,
                    version: manifestVersion,
                    exportedAt: (new Date).toISOString(),
                    config: liveCfg
                };
                const blob = new Blob([ JSON.stringify(payload, null, 2) ], {
                    type: "application/json"
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                const dateStamp = (new Date).toISOString().slice(0, 10);
                a.href = url;
                a.download = `uvc-settings-backup-${dateStamp}.json`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1e3);
                showToast("Settings exported as JSON!");
            } catch (err) {
                console.error("Failed to export settings:", err);
                showToast("Failed to export settings");
            }
        });
    }
    if (importSettingsBtn && importSettingsInput) {
        importSettingsBtn.addEventListener("click", () => {
            importSettingsInput.value = "";
            importSettingsInput.click();
        });
        importSettingsInput.addEventListener("change", async () => {
            const file = importSettingsInput.files && importSettingsInput.files[0];
            if (!file) return;
            if (file.size > 1024 * 1024) {
                showToast("Backup file is too large (max 1 MB).");
                return;
            }
            try {
                const text = await file.text();
                const parsed = JSON.parse(text);
                const importedCfg = parsed && typeof parsed === "object" && parsed.config && typeof parsed.config === "object" && !Array.isArray(parsed.config) ? parsed.config : parsed;
                const knownKeys = [ "keyboardShortcuts", "keyboardLayout", "videoControls", "theme", "uiTheme", "defaultSpeed", "maxSpeed", "excludedDomains", "siteSpeeds", "siteVolumes", "singleVideoFocusMode", "scrollWheelAction", "overlaySize", "controllerPosition" ];
                const isValid = importedCfg && typeof importedCfg === "object" && !Array.isArray(importedCfg) && knownKeys.some(k => Object.prototype.hasOwnProperty.call(importedCfg, k));
                const isPlainObject = v => Boolean(v && typeof v === "object" && !Array.isArray(v));
                const hasValidTypes = (() => {
                    const arrayFields = [ "videoControls", "videoControlsFullOrder", "excludedDomains", "autoScrollShortsCustom", "siteControlsRules" ];
                    for (const key of arrayFields) {
                        if (Object.prototype.hasOwnProperty.call(importedCfg, key) && !Array.isArray(importedCfg[key])) {
                            return false;
                        }
                    }
                    const objectFields = [ "keyboardShortcuts", "siteSpeeds", "siteVolumes", "siteMuteRules", "siteLoopRules", "sitePlayRules" ];
                    for (const key of objectFields) {
                        if (Object.prototype.hasOwnProperty.call(importedCfg, key) && !isPlainObject(importedCfg[key])) {
                            return false;
                        }
                    }
                    const numFields = [ "defaultSpeed", "maxSpeed" ];
                    for (const key of numFields) {
                        if (Object.prototype.hasOwnProperty.call(importedCfg, key)) {
                            const n = importedCfg[key];
                            if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return false;
                        }
                    }
                    return true;
                })();
                if (!isValid || !hasValidTypes) {
                    showToast(!isValid ? "Invalid backup file — no Universal Video Controller settings found." : "Invalid backup file — corrupted setting types detected.");
                    return;
                }
                const proceed = confirm(`Import settings from "${file.name}"?\n\nThis will replace your current settings, shortcuts, site rules, and themes.`);
                if (!proceed) return;
                const stripDangerousKeys = val => {
                    if (Array.isArray(val)) return val.map(stripDangerousKeys);
                    if (val && typeof val === "object") {
                        const out = {};
                        for (const [k, v] of Object.entries(val)) {
                            if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
                            out[k] = stripDangerousKeys(v);
                        }
                        return out;
                    }
                    return val;
                };
                const sanitizedImported = stripDangerousKeys(importedCfg);
                [ "videoControls", "videoControlsFullOrder", "excludedDomains", "autoScrollShortsCustom", "siteControlsRules" ].forEach(key => {
                    if (Array.isArray(sanitizedImported[key])) {
                        sanitizedImported[key] = sanitizedImported[key].filter(item => typeof item === "string");
                    }
                });
                if (isPlainObject(sanitizedImported.keyboardShortcuts)) {
                    const validKeyCodeRe = /^(?:Shift\+)?[A-Za-z0-9]{1,32}$/;
                    const cleanShortcuts = {};
                    for (const [actId, binding] of Object.entries(sanitizedImported.keyboardShortcuts)) {
                        if (typeof binding === "string") {
                            if (binding === "" || validKeyCodeRe.test(binding)) {
                                cleanShortcuts[actId] = binding;
                            }
                        } else if (Array.isArray(binding)) {
                            cleanShortcuts[actId] = binding.filter(k => typeof k === "string" && validKeyCodeRe.test(k)).slice(0, 8);
                        }
                    }
                    sanitizedImported.keyboardShortcuts = cleanShortcuts;
                }
                const numBounds = {
                    overlaySize: [ .6, 1.5, 1 ],
                    opacity: [ .3, 1, .9 ],
                    defaultVolume: [ 0, 6, 1 ],
                    defaultSpeed: [ .1, 16, 1 ],
                    maxSpeed: [ 2, 16, 4 ],
                    shortSkipDuration: [ 1, 300, 5 ],
                    longSkipDuration: [ 1, 600, 10 ],
                    speedJump: [ .05, 4, .25 ],
                    volumeJump: [ .01, 1, .05 ]
                };
                for (const [k, [minV, maxV, defV]] of Object.entries(numBounds)) {
                    if (Object.prototype.hasOwnProperty.call(sanitizedImported, k)) {
                        sanitizedImported[k] = clampNumber(sanitizedImported[k], minV, maxV, defV);
                    }
                }
                [ "activeColor", "activeStateColor", "buttonBgColor", "buttonsColor" ].forEach(colorKey => {
                    if (Object.prototype.hasOwnProperty.call(sanitizedImported, colorKey)) {
                        const c = sanitizedImported[colorKey];
                        if (typeof c !== "string" || !/^#[0-9a-f]{3,8}$/i.test(c.trim())) {
                            delete sanitizedImported[colorKey];
                        } else {
                            sanitizedImported[colorKey] = c.trim();
                        }
                    }
                });
                if (sanitizedImported.layoutDetected === undefined) {
                    sanitizedImported.layoutDetected = true;
                }
                const cleanImported = typeof compactConfig === "function" ? compactConfig(sanitizedImported) : sanitizedImported;
                if (autoSaveTimer) {
                    clearTimeout(autoSaveTimer);
                    autoSaveTimer = null;
                }
                if (rateLimitQueueTimer) {
                    clearTimeout(rateLimitQueueTimer);
                    rateLimitQueueTimer = null;
                }
                pendingSaveRequest = null;
                lastSavedConfigSnapshot = JSON.stringify(cleanImported);
                if (typeof chrome !== "undefined" && chrome.storage) {
                    const byteLen = typeof getConfigByteLength === "function" ? getConfigByteLength({
                        config: cleanImported
                    }) : 0;
                    if (byteLen <= 8100 && chrome.storage.sync) {
                        try {
                            await chrome.storage.sync.set({
                                config: cleanImported
                            });
                            if (chrome.storage.local) {
                                await chrome.storage.local.remove("config").catch(() => {});
                            }
                        } catch (syncErr) {
                            if (chrome.storage.local) {
                                await chrome.storage.local.set({
                                    config: cleanImported
                                });
                                const errMsg = String(syncErr && syncErr.message || syncErr || "");
                                if (/QUOTA_BYTES/i.test(errMsg)) {
                                    await chrome.storage.sync.remove("config").catch(() => {});
                                }
                            }
                        }
                    } else if (chrome.storage.local) {
                        await chrome.storage.local.set({
                            config: cleanImported
                        });
                        if (chrome.storage.sync) {
                            await chrome.storage.sync.remove("config").catch(() => {});
                        }
                    }
                }
                if (typeof loadSettings === "function") {
                    await loadSettings();
                }
                showToast("Settings imported");
            } catch (err) {
                console.error("Failed to import settings:", err);
                showToast("Failed to import — please select a valid JSON backup file.");
            } finally {
                importSettingsInput.value = "";
            }
        });
    }
    const incognitoAccessRow = document.getElementById("incognitoAccessRow");
    const incognitoAccessBadge = document.getElementById("incognitoAccessBadge");
    const fileAccessBadge = document.getElementById("fileAccessBadge");
    const fileAccessRow = document.getElementById("fileAccessRow");
    const browserAccessSubtitle = document.getElementById("browserAccessSubtitle");
    const firefoxAccessNote = document.getElementById("firefoxAccessNote");
    const isFirefoxBrowser = /Firefox\//i.test(navigator.userAgent || "");
    function openChromeExtensionSettings(textFragment = "") {
        try {
            const extId = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id ? chrome.runtime.id : "";
            const base = extId ? `chrome://extensions/?id=${extId}` : "chrome://extensions/";
            const url = extId && textFragment ? `${base}#:~:text=${encodeURIComponent(textFragment)}` : base;
            if (typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.create === "function") {
                chrome.tabs.create({
                    url: url
                });
            } else {
                window.open(url, "_blank");
            }
        } catch (e) {
            showToast("Open chrome://extensions to enable Incognito & Local Files");
        }
    }
    function refreshBrowserAccessStatus() {
        if (isFirefoxBrowser) {
            if (fileAccessRow) fileAccessRow.hidden = true;
            if (browserAccessSubtitle) {
                browserAccessSubtitle.textContent = "Enable in Private Windows";
            }
        }
        const setBadge = (el, allowed) => {
            if (!el) return;
            el.textContent = allowed ? "Enabled" : "Not Enabled";
            el.classList.toggle("is-enabled", !!allowed);
        };
        if (typeof chrome !== "undefined" && chrome.extension) {
            try {
                if (typeof chrome.extension.isAllowedIncognitoAccess === "function") {
                    chrome.extension.isAllowedIncognitoAccess(allowed => {
                        setBadge(incognitoAccessBadge, !!allowed);
                    });
                }
            } catch (e) {}
            if (!isFirefoxBrowser) {
                try {
                    if (typeof chrome.extension.isAllowedFileSchemeAccess === "function") {
                        chrome.extension.isAllowedFileSchemeAccess(allowed => {
                            setBadge(fileAccessBadge, !!allowed);
                        });
                    }
                } catch (e) {}
            }
        }
    }
    refreshBrowserAccessStatus();
    window.addEventListener("focus", refreshBrowserAccessStatus);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshBrowserAccessStatus();
    });
    if (isFirefoxBrowser && firefoxAccessNote) {
        firefoxAccessNote.hidden = false;
    }
    document.querySelectorAll(".about-version-pill, .header-coffee-link, .coffee-badge").forEach(el => {
        let waveTimer = null;
        el.addEventListener("pointerenter", () => {
            if (el.classList.contains("is-waving")) return;
            el.classList.add("is-waving");
            clearTimeout(waveTimer);
            waveTimer = setTimeout(() => el.classList.remove("is-waving"), 980);
        });
    });
    const aboutVersionPill = document.getElementById("aboutVersionTag");
    if (aboutVersionPill) {
        let verClicks = [];
        let activeHint = null;
        aboutVersionPill.addEventListener("click", () => {
            const now = Date.now();
            verClicks = verClicks.filter(t => now - t < 2400);
            verClicks.push(now);
            if (verClicks.length >= 5) {
                verClicks = [];
                const targetBtn = document.getElementById("aboutIssuesBtn") || document.getElementById("headerIssuesBtn");
                if (!targetBtn) return;
                const r = targetBtn.getBoundingClientRect();
                if (activeHint) activeHint.remove();
                const hint = document.createElement("div");
                hint.className = "version-spam-hint";
                hint.textContent = "Spam here 😉";
                const hx = r.left + r.width / 2;
                const hy = Math.max(12, r.top - 40);
                hint.style.setProperty("--hx", `${hx.toFixed(1)}px`);
                hint.style.setProperty("--hy", `${hy.toFixed(1)}px`);
                document.body.appendChild(hint);
                activeHint = hint;
                setTimeout(() => {
                    hint.remove();
                    if (activeHint === hint) activeHint = null;
                }, 2450);
            }
        });
    }
    if (!isFirefoxBrowser) {
        const bindAccessRowLink = (rowEl, textFragment, titleText) => {
            if (!rowEl) return;
            rowEl.classList.add("is-clickable");
            rowEl.setAttribute("role", "button");
            rowEl.setAttribute("tabindex", "0");
            rowEl.title = titleText;
            const open = () => openChromeExtensionSettings(textFragment);
            rowEl.addEventListener("click", open);
            rowEl.addEventListener("keydown", e => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    open();
                }
            });
        };
        bindAccessRowLink(incognitoAccessRow, "Allow in Incognito", "Open Allow in Incognito setting");
        bindAccessRowLink(fileAccessRow, "Allow access to file URLs", "Open Allow access to file URLs setting");
    }
    const aboutVersionTag = document.getElementById("aboutVersionTag");
    if (aboutVersionTag && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getManifest === "function") {
        try {
            const ver = chrome.runtime.getManifest().version;
            if (ver) aboutVersionTag.textContent = `v${ver}`;
        } catch (e) {}
    }
    const aboutChromeStoreLink = document.getElementById("aboutChromeStoreLink");
    const aboutFirefoxStoreLink = document.getElementById("aboutFirefoxStoreLink");
    if (aboutChromeStoreLink && aboutFirefoxStoreLink) {
        aboutChromeStoreLink.hidden = !isFirefoxEnv;
        aboutFirefoxStoreLink.hidden = isFirefoxEnv;
    }
    const stickyPreviewCard = document.getElementById("stickyPreviewCard");
    const previewDragHandle = document.getElementById("previewDragHandle");
    const previewPinBtn = document.getElementById("previewPinBtn");
    const previewPinText = document.getElementById("previewPinText");
    if (stickyPreviewCard && previewPinBtn) {
        let isPreviewPinned = true;
        let isPreviewFloating = false;
        let floatPlaceholder = null;
        let naturalFullHeight = 0;
        let hasFloatingPassedDockPoint = false;
        try {
            const savedPin = localStorage.getItem("gvc_preview_pinned");
            if (savedPin === "false") isPreviewPinned = false;
        } catch (e) {}
        const isPastDockThreshold = () => {
            const anchor = isPreviewFloating && floatPlaceholder && floatPlaceholder.isConnected ? floatPlaceholder : stickyPreviewCard;
            let prevSibling = anchor.previousElementSibling;
            while (prevSibling && (prevSibling.hidden || prevSibling.style.display === "none" || prevSibling.offsetHeight === 0)) {
                prevSibling = prevSibling.previousElementSibling;
            }
            return prevSibling ? prevSibling.getBoundingClientRect().bottom + 24 <= 88 : anchor.getBoundingClientRect().top <= 88;
        };
        const dockPreviewCard = () => {
            if (!isPreviewFloating) return;
            isPreviewFloating = false;
            hasFloatingPassedDockPoint = false;
            stickyPreviewCard.classList.remove("is-floating", "is-dragging", "is-resizing");
            stickyPreviewCard.style.left = "";
            stickyPreviewCard.style.top = "";
            stickyPreviewCard.style.width = "";
            stickyPreviewCard.style.marginBottom = "";
            if (floatPlaceholder && floatPlaceholder.parentNode) {
                floatPlaceholder.parentNode.removeChild(floatPlaceholder);
            }
            floatPlaceholder = null;
            window.dispatchEvent(new Event("scroll"));
        };
        const detachToFloating = () => {
            if (isPreviewFloating) return;
            const rect = stickyPreviewCard.getBoundingClientRect();
            floatPlaceholder = document.createElement("div");
            floatPlaceholder.className = "preview-float-placeholder";
            floatPlaceholder.style.height = `${naturalFullHeight || rect.height}px`;
            stickyPreviewCard.style.marginBottom = "";
            stickyPreviewCard.parentNode.insertBefore(floatPlaceholder, stickyPreviewCard);
            isPreviewFloating = true;
            hasFloatingPassedDockPoint = isPastDockThreshold();
            isPreviewPinned = true;
            try {
                localStorage.setItem("gvc_preview_pinned", "true");
            } catch (err) {}
            stickyPreviewCard.style.width = `${rect.width}px`;
            stickyPreviewCard.style.left = `${rect.left}px`;
            stickyPreviewCard.style.top = `${rect.top}px`;
            stickyPreviewCard.classList.add("is-floating", "is-pinned");
            stickyPreviewCard.classList.remove("is-stuck");
            previewPinBtn.classList.add("is-pinned");
            previewPinBtn.setAttribute("aria-pressed", "true");
            if (previewPinText) previewPinText.textContent = "Pinned";
        };
        const clampFloatingPosition = (left, top) => {
            const w = stickyPreviewCard.offsetWidth || 400;
            const h = stickyPreviewCard.offsetHeight || 260;
            const maxX = Math.max(8, window.innerWidth - w - 8);
            const maxY = Math.max(8, window.innerHeight - h - 8);
            return {
                x: Math.max(8, Math.min(maxX, left)),
                y: Math.max(8, Math.min(maxY, top))
            };
        };
        const syncPreviewPinUI = () => {
            if (!isPreviewPinned) dockPreviewCard();
            stickyPreviewCard.classList.toggle("is-pinned", isPreviewPinned);
            if (!isPreviewPinned) {
                stickyPreviewCard.classList.remove("is-stuck");
                stickyPreviewCard.style.marginBottom = "";
            }
            previewPinBtn.classList.toggle("is-pinned", isPreviewPinned);
            previewPinBtn.setAttribute("aria-pressed", String(isPreviewPinned));
            previewPinBtn.title = isPreviewPinned ? "Unpin preview from following scroll" : "Pin preview to follow scroll";
            if (previewPinText) {
                previewPinText.textContent = isPreviewPinned ? "Pinned" : "Pin";
            }
            window.dispatchEvent(new Event("scroll"));
        };
        let stuckRaf = 0;
        const updateStuckShadow = () => {
            stuckRaf = 0;
            if (isPreviewFloating) {
                stickyPreviewCard.classList.remove("is-stuck");
                stickyPreviewCard.style.marginBottom = "";
                const pastThreshold = isPastDockThreshold();
                if (pastThreshold) {
                    hasFloatingPassedDockPoint = true;
                } else if (hasFloatingPassedDockPoint && !stickyPreviewCard.classList.contains("is-dragging") && !stickyPreviewCard.classList.contains("is-resizing")) {
                    dockPreviewCard();
                }
                return;
            }
            if (!isPreviewPinned) {
                stickyPreviewCard.classList.remove("is-stuck");
                stickyPreviewCard.style.marginBottom = "";
                return;
            }
            const shouldBeStuck = isPastDockThreshold();
            const wasStuck = stickyPreviewCard.classList.contains("is-stuck");
            if (!wasStuck) {
                const h = stickyPreviewCard.offsetHeight;
                if (h > 100) naturalFullHeight = h;
            }
            if (shouldBeStuck !== wasStuck) {
                stickyPreviewCard.classList.toggle("is-stuck", shouldBeStuck);
                if (shouldBeStuck && naturalFullHeight > 0) {
                    const compactH = stickyPreviewCard.offsetHeight;
                    const diff = Math.max(0, naturalFullHeight - compactH);
                    stickyPreviewCard.style.marginBottom = diff > 0 ? `${diff}px` : "";
                } else {
                    stickyPreviewCard.style.marginBottom = "";
                }
                requestAnimationFrame(() => window.dispatchEvent(new Event("scroll")));
            }
        };
        window.addEventListener("scroll", () => {
            if (!stuckRaf) stuckRaf = requestAnimationFrame(updateStuckShadow);
        }, {
            passive: true
        });
        window.addEventListener("resize", () => {
            if (!isPreviewFloating) return;
            const maxW = Math.max(280, Math.min(920, window.innerWidth - 24));
            const curW = parseFloat(stickyPreviewCard.style.width) || stickyPreviewCard.offsetWidth || 400;
            if (curW > maxW) {
                stickyPreviewCard.style.width = `${Math.round(maxW)}px`;
            }
            const curX = parseFloat(stickyPreviewCard.style.left) || 8;
            const curY = parseFloat(stickyPreviewCard.style.top) || 86;
            const clamped = clampFloatingPosition(curX, curY);
            stickyPreviewCard.style.left = `${clamped.x}px`;
            stickyPreviewCard.style.top = `${clamped.y}px`;
            window.dispatchEvent(new Event("scroll"));
        });
        if (previewDragHandle) {
            let dragActive = false;
            let didDrag = false;
            let startX = 0;
            let startY = 0;
            let origLeft = 0;
            let origTop = 0;
            let dragSyncRaf = 0;
            const onDragMove = e => {
                if (!dragActive) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (!didDrag && Math.hypot(dx, dy) < 4) return;
                if (!didDrag) {
                    didDrag = true;
                    if (!isPreviewFloating) {
                        const rect = stickyPreviewCard.getBoundingClientRect();
                        const wasCompact = stickyPreviewCard.classList.contains("is-stuck");
                        const targetW = wasCompact ? rect.width : Math.max(280, Math.round(rect.width * .6));
                        origLeft = wasCompact ? rect.left : Math.max(8, Math.min(window.innerWidth - targetW - 8, startX - targetW / 2));
                        origTop = rect.top;
                        floatPlaceholder = document.createElement("div");
                        floatPlaceholder.className = "preview-float-placeholder";
                        floatPlaceholder.style.height = `${naturalFullHeight || rect.height}px`;
                        stickyPreviewCard.style.marginBottom = "";
                        stickyPreviewCard.parentNode.insertBefore(floatPlaceholder, stickyPreviewCard);
                        isPreviewFloating = true;
                        hasFloatingPassedDockPoint = isPastDockThreshold();
                        isPreviewPinned = true;
                        try {
                            localStorage.setItem("gvc_preview_pinned", "true");
                        } catch (err) {}
                        stickyPreviewCard.style.width = `${targetW}px`;
                        stickyPreviewCard.classList.add("is-floating", "is-pinned");
                        stickyPreviewCard.classList.remove("is-stuck");
                        previewPinBtn.classList.add("is-pinned");
                        previewPinBtn.setAttribute("aria-pressed", "true");
                        if (previewPinText) previewPinText.textContent = "Pinned";
                    }
                    stickyPreviewCard.classList.add("is-dragging");
                }
                const clamped = clampFloatingPosition(origLeft + dx, origTop + dy);
                stickyPreviewCard.style.left = `${clamped.x}px`;
                stickyPreviewCard.style.top = `${clamped.y}px`;
                if (!dragSyncRaf) {
                    dragSyncRaf = requestAnimationFrame(() => {
                        dragSyncRaf = 0;
                        window.dispatchEvent(new Event("scroll"));
                    });
                }
            };
            const onDragEnd = () => {
                if (!dragActive) return;
                dragActive = false;
                if (dragSyncRaf) {
                    cancelAnimationFrame(dragSyncRaf);
                    dragSyncRaf = 0;
                }
                stickyPreviewCard.classList.remove("is-dragging");
                window.removeEventListener("pointermove", onDragMove);
                window.removeEventListener("pointerup", onDragEnd);
                window.removeEventListener("pointercancel", onDragEnd);
                if (didDrag) {
                    window.dispatchEvent(new Event("scroll"));
                }
            };
            previewDragHandle.addEventListener("pointerdown", e => {
                if (e.button !== 0 || window.innerWidth <= 1024) return;
                if (e.target.closest("button")) return;
                dragActive = true;
                didDrag = false;
                startX = e.clientX;
                startY = e.clientY;
                const rect = stickyPreviewCard.getBoundingClientRect();
                origLeft = rect.left;
                origTop = rect.top;
                window.addEventListener("pointermove", onDragMove);
                window.addEventListener("pointerup", onDragEnd);
                window.addEventListener("pointercancel", onDragEnd);
            });
            previewDragHandle.addEventListener("dblclick", e => {
                if (e.target.closest("button")) return;
                if (isPreviewFloating) {
                    dockPreviewCard();
                    updateStuckShadow();
                }
            });
        }
        const resizeHandles = stickyPreviewCard.querySelectorAll(".preview-resize-handle");
        resizeHandles.forEach(handle => {
            handle.addEventListener("pointerdown", e => {
                if (e.button !== 0 || !isPreviewPinned) return;
                e.preventDefault();
                e.stopPropagation();
                detachToFloating();
                const dir = handle.dataset.dir || "se";
                const isLeft = dir === "nw" || dir === "sw";
                const isTop = dir === "nw" || dir === "ne";
                const startX = e.clientX;
                const startY = e.clientY;
                const startRect = stickyPreviewCard.getBoundingClientRect();
                const origW = startRect.width;
                const origRight = startRect.right;
                const origBottom = startRect.bottom;
                const origLeft = startRect.left;
                const origTop = startRect.top;
                let resizeRaf = 0;
                stickyPreviewCard.classList.add("is-dragging", "is-resizing");
                let pendingEv = null;
                const applyResizeFrame = () => {
                    resizeRaf = 0;
                    if (!pendingEv) return;
                    const ev = pendingEv;
                    pendingEv = null;
                    const dx = ev.clientX - startX;
                    const dy = ev.clientY - startY;
                    const deltaX = isLeft ? -dx : dx;
                    const deltaY = isTop ? -dy : dy;
                    const delta = Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY * (16 / 9);
                    const minW = 280;
                    const maxW = Math.min(920, window.innerWidth - 24);
                    const nextW = Math.max(minW, Math.min(maxW, origW + delta));
                    stickyPreviewCard.style.width = `${Math.round(nextW)}px`;
                    const afterH = stickyPreviewCard.offsetHeight || startRect.height;
                    let nextLeft = isLeft ? origRight - nextW : origLeft;
                    let nextTop = isTop ? origBottom - afterH : origTop;
                    const clamped = clampFloatingPosition(nextLeft, nextTop);
                    stickyPreviewCard.style.left = `${Math.round(clamped.x)}px`;
                    stickyPreviewCard.style.top = `${Math.round(clamped.y)}px`;
                    window.dispatchEvent(new Event("scroll"));
                };
                const onResizeMove = ev => {
                    pendingEv = ev;
                    if (!resizeRaf) {
                        resizeRaf = requestAnimationFrame(applyResizeFrame);
                    }
                };
                const onResizeEnd = () => {
                    if (resizeRaf) {
                        cancelAnimationFrame(resizeRaf);
                        resizeRaf = 0;
                    }
                    stickyPreviewCard.classList.remove("is-dragging", "is-resizing");
                    window.removeEventListener("pointermove", onResizeMove);
                    window.removeEventListener("pointerup", onResizeEnd);
                    window.removeEventListener("pointercancel", onResizeEnd);
                    window.dispatchEvent(new Event("scroll"));
                };
                window.addEventListener("pointermove", onResizeMove);
                window.addEventListener("pointerup", onResizeEnd);
                window.addEventListener("pointercancel", onResizeEnd);
            });
        });
        previewPinBtn.addEventListener("click", () => {
            isPreviewPinned = !isPreviewPinned;
            try {
                localStorage.setItem("gvc_preview_pinned", String(isPreviewPinned));
            } catch (e) {}
            syncPreviewPinUI();
            updateStuckShadow();
        });
        syncPreviewPinUI();
        updateStuckShadow();
    }
    const previewDragTip = document.getElementById("previewDragTip");
    const dismissPreviewDragTipBtn = document.getElementById("dismissPreviewDragTipBtn");
    if (previewDragTip) {
        try {
            if (localStorage.getItem("gvc_dismissed_preview_drag_tip") === "true") {
                previewDragTip.style.display = "none";
            }
        } catch (e) {}
        if (dismissPreviewDragTipBtn) {
            dismissPreviewDragTipBtn.addEventListener("click", () => {
                previewDragTip.style.display = "none";
                try {
                    localStorage.setItem("gvc_dismissed_preview_drag_tip", "true");
                } catch (e) {}
                window.dispatchEvent(new Event("scroll"));
            });
        }
    }
    const autoScrollRulesTip = document.getElementById("autoScrollRulesTip");
    const dismissAutoScrollRulesTipBtn = document.getElementById("dismissAutoScrollRulesTipBtn");
    if (autoScrollRulesTip) {
        try {
            if (localStorage.getItem("gvc_dismissed_auto_scroll_rules_tip") === "true") {
                autoScrollRulesTip.style.display = "none";
            }
        } catch (e) {}
        if (dismissAutoScrollRulesTipBtn) {
            dismissAutoScrollRulesTipBtn.addEventListener("click", () => {
                autoScrollRulesTip.style.display = "none";
                try {
                    localStorage.setItem("gvc_dismissed_auto_scroll_rules_tip", "true");
                } catch (e) {}
                window.dispatchEvent(new Event("scroll"));
            });
        }
    }
    const brandTitleEl = document.querySelector(".brand-text h1");
    if (brandTitleEl) {
        let isBrandTitleHovered = false;
        brandTitleEl.addEventListener("mouseenter", () => {
            isBrandTitleHovered = true;
            brandTitleEl.classList.add("is-wave-active");
        });
        brandTitleEl.addEventListener("mouseleave", () => {
            isBrandTitleHovered = false;
        });
        brandTitleEl.addEventListener("animationiteration", () => {
            if (!isBrandTitleHovered) {
                brandTitleEl.classList.remove("is-wave-active");
            }
        });
        requestAnimationFrame(() => {
            brandTitleEl.classList.add("is-wave-active");
        });
    }
    const settingsUpdateBanner = document.getElementById("settingsUpdateBanner");
    const settingsUpdateVersion = document.getElementById("settingsUpdateVersion");
    const applySettingsUpdateBtn = document.getElementById("applySettingsUpdateBtn");
    const dismissSettingsUpdateBtn = document.getElementById("dismissSettingsUpdateBtn");
    let settingsPendingVersion = "";
    if (settingsUpdateVersion) {
        let settingsVerWaveTimer = null;
        settingsUpdateVersion.addEventListener("pointerenter", () => {
            if (settingsUpdateVersion.classList.contains("is-waving")) return;
            settingsUpdateVersion.classList.add("is-waving");
            clearTimeout(settingsVerWaveTimer);
            settingsVerWaveTimer = setTimeout(() => settingsUpdateVersion.classList.remove("is-waving"), 980);
        });
    }
    if (settingsUpdateBanner && typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
        try {
            chrome.runtime.sendMessage({
                type: "getPendingUpdate"
            }, res => {
                if (chrome.runtime && chrome.runtime.lastError) return;
                if (res && res.version && res.version !== res.dismissedVersion) {
                    settingsPendingVersion = res.version;
                    if (settingsUpdateVersion) {
                        settingsUpdateVersion.textContent = res.version.startsWith("v") ? res.version : `v${res.version}`;
                    }
                    settingsUpdateBanner.style.display = "flex";
                }
            });
        } catch (e) {}
        if (applySettingsUpdateBtn) {
            applySettingsUpdateBtn.addEventListener("click", () => {
                applySettingsUpdateBtn.classList.remove("is-spinning-once");
                void applySettingsUpdateBtn.offsetWidth;
                applySettingsUpdateBtn.classList.add("is-spinning-once");
                try {
                    chrome.runtime.sendMessage({
                        type: "applyPendingUpdate"
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            try {
                                chrome.runtime.reload();
                            } catch (_) {}
                        }
                    });
                } catch (e) {}
            });
        }
        if (dismissSettingsUpdateBtn) {
            dismissSettingsUpdateBtn.addEventListener("click", () => {
                settingsUpdateBanner.style.display = "none";
                try {
                    chrome.runtime.sendMessage({
                        type: "dismissPendingUpdate",
                        version: settingsPendingVersion
                    }, () => {
                        if (chrome.runtime && chrome.runtime.lastError) {}
                    });
                } catch (e) {}
            });
        }
    }
    syncAllSwitchesAria();
});
