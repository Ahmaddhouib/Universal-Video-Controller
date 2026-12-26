(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const {isVideoInFullscreen: isVideoInFullscreen, getVisibleVideoRect: getVisibleVideoRect, cleanupAudioGraph: cleanupAudioGraph, updateCinemaBackdrop: updateCinemaBackdrop, getActiveCinemaCtrl: getActiveCinemaCtrl} = GVC;
    GVC.installControllerHud = function installControllerHud(VideoController, ctx) {
        const {cancelFollowVideo: cancelFollowVideo, frameSessionToken: frameSessionToken, isHoldReversed: isHoldReversed, isAnyHoldActive: isAnyHoldActive, isSpeedBoostHoldActive: isSpeedBoostHoldActive, showGlobalActionHUD: showGlobalActionHUD} = ctx;
        class _Methods {
            updateHUDPosition(precomputedRect = null, precomputedFsRect = null) {
                const hudActive = !!(this.hud && this.hud.classList.contains("active"));
                const auxActive = !!(this.auxHud && this.auxHud.classList.contains("active"));
                if (!hudActive && !auxActive) return;
                const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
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
                const fullRect = rect && rect.raw ? rect.raw : rect;
                const contWidth = cbRect.width || window.innerWidth;
                const contHeight = cbRect.height || window.innerHeight;
                const viewW = window.innerWidth;
                const viewH = window.innerHeight;
                const videoOffscreen = !rect || rect.width < 50 || rect.height < 50 || rect.bottom < 10 || rect.top > viewH - 10 || rect.right < 10 || rect.left > viewW - 10;
                const vLeft = rect ? rect.left - cbRect.left : 0;
                const vTop = rect ? rect.top - cbRect.top : 0;
                const vWidth = rect ? rect.width : 0;
                const vHeight = rect ? rect.height : 0;
                const fullLeft = fullRect ? fullRect.left - cbRect.left : vLeft;
                const fullTop = fullRect ? fullRect.top - cbRect.top : vTop;
                const fullWidth = fullRect ? fullRect.width : vWidth;
                const fullHeight = fullRect ? fullRect.height : vHeight;
                const spansViewport = !videoOffscreen && fullTop < 0 && fullTop + fullHeight > contHeight;
                let hudScale = 1;
                if (!isFs && !videoOffscreen && fullWidth > 0 && fullHeight > 0 && (fullWidth < 520 || fullHeight < 300)) {
                    const ratioW = fullWidth / 520;
                    const ratioH = fullHeight / 300;
                    hudScale = Math.max(.62, Math.min(1, Math.min(ratioW, ratioH)));
                }
                const isCenterIcon = this.hud && this.hud.classList.contains("is-center-icon");
                const isSkipForward = this.hud && this.hud.classList.contains("is-skip-forward");
                const isSkipBackward = this.hud && this.hud.classList.contains("is-skip-backward");
                const topMargin = Math.max(8, Math.round(20 * hudScale));
                const rawCenterY = Math.round(fullTop + fullHeight / 2);
                const rawTopY = Math.round(fullTop + topMargin);
                const clipTop = Math.max(0, vTop);
                const clipBottom = Math.min(contHeight, vTop + vHeight);
                const hudPosScrolledPast = !isFs && (videoOffscreen || !spansViewport && (isCenterIcon || isSkipForward || isSkipBackward ? rawCenterY < Math.max(38, clipTop + 24) || rawCenterY > Math.min(contHeight - 38, clipBottom - 24) : rawTopY < Math.max(4, clipTop) || rawTopY > Math.min(contHeight - 24, clipBottom - 20)));
                if (hudActive && this.hud) {
                    if (hudPosScrolledPast) {
                        this.hud.style.display = "none";
                    } else {
                        this.hud.style.display = "";
                        this.hud.style.visibility = "";
                        this.hud.style.setProperty("--omni-hud-scale", hudScale.toFixed(3));
                        let left = Math.round(fullLeft + fullWidth / 2);
                        let top;
                        if (isCenterIcon) {
                            left = isFs ? Math.round(contWidth / 2) : Math.max(24, Math.min(contWidth - 24, left));
                            top = isFs ? Math.round(contHeight / 2) : spansViewport ? Math.round(contHeight / 2) : rawCenterY;
                        } else if (isSkipForward || isSkipBackward) {
                            const xRatio = isSkipForward ? .93 : .07;
                            const skipHudW = Math.round(this.hud ? this.hud.offsetWidth * hudScale || 100 : 100);
                            const halfSkipW = Math.max(36, Math.round(skipHudW / 2));
                            if (isFs) {
                                left = Math.max(halfSkipW + 20, Math.min(contWidth - halfSkipW - 20, Math.round(contWidth * xRatio)));
                                top = Math.round(contHeight / 2);
                            } else {
                                const edgeMin = Math.max(halfSkipW + 12, Math.round(fullLeft + halfSkipW + 14));
                                const edgeMax = Math.min(contWidth - halfSkipW - 12, Math.round(fullLeft + fullWidth - halfSkipW - 14));
                                const rawLeft = Math.round(fullLeft + fullWidth * xRatio);
                                left = edgeMin <= edgeMax ? Math.max(edgeMin, Math.min(edgeMax, rawLeft)) : Math.round(fullLeft + fullWidth / 2);
                                top = spansViewport ? Math.round(contHeight / 2) : rawCenterY;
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
                            top = isFs ? Math.max(24, Math.round(vTop + 24)) : spansViewport ? Math.max(8, rawTopY) : rawTopY;
                        }
                        this.hud.style.left = `${left}px`;
                        this.hud.style.top = `${top}px`;
                    }
                }
                if (auxActive && this.auxHud) {
                    const auxPosScrolledPast = !isFs && (videoOffscreen || !spansViewport && (rawTopY < Math.max(4, clipTop) || rawTopY > Math.min(contHeight - 24, clipBottom - 20)));
                    if (auxPosScrolledPast) {
                        this.auxHud.style.display = "none";
                    } else {
                        this.auxHud.style.display = "";
                        this.auxHud.style.visibility = "";
                        this.auxHud.style.setProperty("--omni-hud-scale", hudScale.toFixed(3));
                        const auxW = Math.round(this.auxHud.offsetWidth * hudScale || this.auxHud.getBoundingClientRect && this.auxHud.getBoundingClientRect().width || 80);
                        const halfAuxW = Math.max(16, Math.round(auxW / 2));
                        const auxMinLeft = 12 + halfAuxW;
                        const auxMaxLeft = Math.max(auxMinLeft, contWidth - halfAuxW - 12);
                        let auxLeft = Math.round(fullLeft + fullWidth / 2);
                        if (isFs || contWidth < auxW + 24) {
                            auxLeft = Math.round(contWidth / 2);
                        } else {
                            auxLeft = Math.max(auxMinLeft, Math.min(auxMaxLeft, auxLeft));
                        }
                        const auxTop = isFs ? Math.max(24, Math.round(vTop + 24)) : spansViewport ? Math.max(8, rawTopY) : rawTopY;
                        this.auxHud.style.left = `${auxLeft}px`;
                        this.auxHud.style.top = `${auxTop}px`;
                    }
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
                if (!this.auxHud || ctx.currentConfig.showHotkeyHUD === false) return;
                const auxText = this.auxHud.querySelector(".hud-text");
                if (auxText) auxText.textContent = text;
                const auxIcon = this.auxHud.querySelector(".hud-icon-omni");
                if (auxIcon) auxIcon.style.display = "none";
                this.auxHud.classList.add("active");
                this.updateHUDPosition();
                if (this._auxHudTimer) {
                    clearTimeout(this._auxHudTimer);
                    this._auxHudTimer = null;
                }
                const keepAuxOnHold = ctx.currentConfig.persistentSpeedBoostHUD !== false && !!(ctx.muteHoldState && ctx.muteHoldState.isHolding && ctx.muteHoldState.controller === this);
                if (!keepAuxOnHold) {
                    this._auxHudTimer = setTimeout(() => {
                        if (this.auxHud) this.auxHud.classList.remove("active");
                        this._auxHudTimer = null;
                    }, 650);
                }
            }
            hideHUD() {
                this._skipHudAccum = 0;
                this._skipHudDir = 0;
                this._skipHudMode = "";
                this._skipHudExpireAt = 0;
                this._pinnedHoldHudText = null;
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
                if (ctx.currentConfig.showHotkeyHUD === false) {
                    this.hideHUD();
                    return;
                }
                if (window !== window.top && !document.fullscreenElement && !this._isPageFullscreen) {
                    if (window.innerWidth < 450 || window.innerHeight < 280) {
                        this.hideHUD();
                        try {
                            if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage && frameSessionToken) {
                                chrome.runtime.sendMessage({
                                    type: "relayChildHudOsd",
                                    text: String(text || "").slice(0, 64),
                                    isReverse: !!isReverse,
                                    stopSpin: !!stopSpin,
                                    token: frameSessionToken
                                }, () => {
                                    if (chrome.runtime && chrome.runtime.lastError) {}
                                });
                            }
                        } catch (_) {}
                        return;
                    }
                }
                const isPaused = text === "Paused";
                const isMutedHud = text === "Muted";
                const isUnmutedHud = text === "Unmuted";
                const isCenterIconOnly = isPaused || text === "Playing" || isMutedHud || isUnmutedHud;
                const isSkipForward = typeof text === "string" && /^\+\s*\d+(\.\d+)?(?:\s*(?:f|frames?))?$/i.test(text);
                const isSkipBackward = typeof text === "string" && /^-\s*\d+(\.\d+)?(?:\s*(?:f|frames?))?$/i.test(text);
                const isSkipHud = isSkipForward || isSkipBackward;
                if (!isSkipHud) {
                    this._skipHudAccum = 0;
                    this._skipHudDir = 0;
                    this._skipHudMode = "";
                    this._skipHudExpireAt = 0;
                }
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
                if (this.hud.style.display === "none" && typeof showGlobalActionHUD === "function" && !document.fullscreenElement && !this._isPageFullscreen) {
                    let fallbackLabel = String(text || "");
                    if (isSkipHud && hudText && hudText.textContent) {
                        const rawSkip = hudText.textContent.trim();
                        const m = rawSkip.match(/^([+-])\s*(\d+(?:\.\d+)?)\s*([a-z]+)?$/i);
                        if (m) {
                            const sign = m[1];
                            const num = m[2];
                            const unit = (m[3] || "").toLowerCase();
                            if (unit === "f" || unit === "frame" || unit === "frames") {
                                fallbackLabel = `${sign}${num} ${Number(num) === 1 ? "frame" : "frames"}`;
                            } else {
                                fallbackLabel = `${sign}${num}${unit || "s"}`;
                            }
                        } else {
                            fallbackLabel = rawSkip;
                        }
                    }
                    if (fallbackLabel) {
                        showGlobalActionHUD(fallbackLabel, this);
                    }
                }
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
                const isSpeedHoldForThis = !!(ctx.spaceHoldState && ctx.spaceHoldState.isHolding2x && ctx.spaceHoldState.controller === this || ctx.superSpeedHoldState && ctx.superSpeedHoldState.isHolding && ctx.superSpeedHoldState.controller === this || ctx.favoriteSpeedHoldState && ctx.favoriteSpeedHoldState.isHolding && ctx.favoriteSpeedHoldState.controller === this || ctx.clickHoldState && ctx.clickHoldState.isHolding && ctx.clickHoldState.controller === this);
                const isSpeedHudText = typeof text === "string" && (/^(?:Hold Speed|Speed Preset [12]|Speed)\s*:/i.test(text) || /^\d+(?:\.\d+)?x$/i.test(text.trim()));
                const keepOnHold = !isCenterIconOnly && isSpeedHudText && ctx.currentConfig.persistentSpeedBoostHUD !== false && isSpeedHoldForThis;
                if (keepOnHold) {
                    this._pinnedHoldHudText = text;
                } else if (!isSpeedHoldForThis) {
                    this._pinnedHoldHudText = null;
                }
                if (!keepOnHold) {
                    const hudDurationMs = isCenterIconOnly ? 480 : 1400;
                    this.hudTimer = setTimeout(() => {
                        this.hudTimer = null;
                        const stillHoldingSpeed = !!(ctx.spaceHoldState && ctx.spaceHoldState.isHolding2x && ctx.spaceHoldState.controller === this || ctx.superSpeedHoldState && ctx.superSpeedHoldState.isHolding && ctx.superSpeedHoldState.controller === this || ctx.favoriteSpeedHoldState && ctx.favoriteSpeedHoldState.isHolding && ctx.favoriteSpeedHoldState.controller === this || ctx.clickHoldState && ctx.clickHoldState.isHolding && ctx.clickHoldState.controller === this);
                        if (stillHoldingSpeed && ctx.currentConfig.persistentSpeedBoostHUD !== false && this._pinnedHoldHudText) {
                            this.showHUD(this._pinnedHoldHudText, false, false);
                            return;
                        }
                        this._pinnedHoldHudText = null;
                        this.hud.classList.remove("active");
                        this._hudFadeTimer = setTimeout(() => {
                            if (!this.hud.classList.contains("active")) {
                                const isStillHolding = typeof isAnyHoldActive === "function" && isAnyHoldActive();
                                if (!isStillHolding && iconSvg) {
                                    iconSvg.classList.remove("is-spinning", "reverse");
                                    if (!isPaused && this._hudAngle && Math.abs(this._hudAngle) > 720) {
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
                if (this.cinemaEnabled || getActiveCinemaCtrl() === this) {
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
                if (ctx.activeHoveredCtrl === this) {
                    ctx.activeHoveredCtrl = null;
                }
                if (ctx.lastHoveredCtrl === this) {
                    ctx.lastHoveredCtrl = null;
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
                if (ctx.spaceHoldState && ctx.spaceHoldState.controller === this) {
                    if (ctx.spaceHoldState.timer) clearTimeout(ctx.spaceHoldState.timer);
                    ctx.spaceHoldState = null;
                }
                if (ctx.clickHoldState && ctx.clickHoldState.controller === this) {
                    if (ctx.clickHoldState.timer) clearTimeout(ctx.clickHoldState.timer);
                    ctx.clickHoldState = null;
                }
                if (ctx.superSpeedHoldState && ctx.superSpeedHoldState.controller === this) {
                    if (ctx.superSpeedHoldState.timer) clearTimeout(ctx.superSpeedHoldState.timer);
                    ctx.superSpeedHoldState = null;
                }
                if (ctx.favoriteSpeedHoldState && ctx.favoriteSpeedHoldState.controller === this) {
                    if (ctx.favoriteSpeedHoldState.timer) clearTimeout(ctx.favoriteSpeedHoldState.timer);
                    ctx.favoriteSpeedHoldState = null;
                }
                if (ctx.muteHoldState && ctx.muteHoldState.controller === this) {
                    if (ctx.muteHoldState.timer) clearTimeout(ctx.muteHoldState.timer);
                    ctx.muteHoldState = null;
                }
                if (ctx.frameHoldState && ctx.frameHoldState.controller === this) {
                    if (ctx.frameHoldState.interval) clearInterval(ctx.frameHoldState.interval);
                    ctx.frameHoldState = null;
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
        for (const key of Object.getOwnPropertyNames(_Methods.prototype)) {
            if (key !== "constructor") {
                Object.defineProperty(VideoController.prototype, key, Object.getOwnPropertyDescriptor(_Methods.prototype, key));
            }
        }
    };
})();
