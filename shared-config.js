(() => {
    "use strict";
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
            buttonsColor: "#9e9e9e",
            activeStateColor: "#ffffff"
        }
    };
    THEME_PRESETS.sunsetBlaze = THEME_PRESETS.goldenSunset;
    const THEME_LIGHT_PRESETS = {
        cyberNeon: {
            activeColor: "#0284c7",
            activeStateColor: "#7c3aed"
        },
        deepAmethyst: {
            activeColor: "#7c3aed",
            activeStateColor: "#be185d"
        },
        emeraldWave: {
            activeColor: "#059669",
            activeStateColor: "#b45309"
        },
        goldenSunset: {
            activeColor: "#b45309",
            activeStateColor: "#e11d48"
        },
        monochrome: {
            activeColor: "#52525b",
            activeStateColor: "#0f172a"
        }
    };
    THEME_LIGHT_PRESETS.sunsetBlaze = THEME_LIGHT_PRESETS.goldenSunset;
    const THEME_ALPHAS = [ .06, .08, .1, .12, .14, .15, .16, .18, .2, .22, .24, .25, .28, .3, .32, .35, .4, .45, .5, .6 ];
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
            forceFullscreen: "Shift+KeyF",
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
            forceFullscreen: "Shift+KeyF",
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
            forceFullscreen: "Shift+KeyF",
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
        uiTheme: "auto",
        keyboardLayout: "qwerty",
        keyboardShortcuts: Object.assign({}, LAYOUT_PRESETS.qwerty)
    };
    globalThis.__GVC_SHARED__ = {
        DEFAULT_CONFIG: DEFAULT_CONFIG,
        LAYOUT_PRESETS: LAYOUT_PRESETS,
        THEME_PRESETS: THEME_PRESETS,
        THEME_LIGHT_PRESETS: THEME_LIGHT_PRESETS,
        THEME_ALPHAS: THEME_ALPHAS
    };
})();
