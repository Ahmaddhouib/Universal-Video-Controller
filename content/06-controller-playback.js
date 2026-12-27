(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const {DEFAULT_CONFIG: DEFAULT_CONFIG, ICONS: ICONS, setSvgIcon: setSvgIcon, formatSpeedHUD: formatSpeedHUD, getUntransformedVideoRect: getUntransformedVideoRect, getVisibleVideoRect: getVisibleVideoRect, isNodeInsideOurOverlay: isNodeInsideOurOverlay, isShortFormPlatform: isShortFormPlatform, audioGraphMap: audioGraphMap, getOrCreateAudioGraph: getOrCreateAudioGraph, resumeAudioGraph: resumeAudioGraph, updateCinemaBackdrop: updateCinemaBackdrop, getActiveCinemaCtrl: getActiveCinemaCtrl} = GVC;
    GVC.installControllerPlayback = function installControllerPlayback(VideoController, ctx) {
        const {notifyBackgroundPlayGesture: notifyBackgroundPlayGesture, dismissYouTubeSpeedmaster: dismissYouTubeSpeedmaster, isNativePlayerControlOrInteractive: isNativePlayerControlOrInteractive, setupPendingUnmuteOnUserInteraction: setupPendingUnmuteOnUserInteraction, getSavedAudibleVolume: getSavedAudibleVolume, getDomainSpeed: getDomainSpeed, getDomainVolume: getDomainVolume, getEffectiveMutePreference: getEffectiveMutePreference, getDomainPlayRule: getDomainPlayRule, getDomainLoopRule: getDomainLoopRule, getEffectiveLoopPreference: getEffectiveLoopPreference, isVideoLoopingActive: isVideoLoopingActive, isAutoScrollShortsActiveForCurrentPage: isAutoScrollShortsActiveForCurrentPage, formatShortcutHint: formatShortcutHint} = ctx;
        class _Methods {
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
                    const maxVol = ctx.currentConfig.volumeBoostEnabled ? 6 : 1;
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
                    if (newVol > 1 && ctx.currentConfig.volumeBoostEnabled) {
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
                        if (!ctx.currentConfig.volumeBoostEnabled && displayPct === 100 && targetVol > 1) {
                            hudMsg = `100% (Boost Off)`;
                        }
                        const isAtLimit = displayPct === 0 || !ctx.currentConfig.volumeBoostEnabled && displayPct === 100 || newVol >= maxVol - .005;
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
                            const effective = this.effectiveVolume && this.effectiveVolume > 1 && ctx.currentConfig.volumeBoostEnabled ? this.effectiveVolume : 1;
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
                ctx.lastUserVolumeInteractionTime = Date.now();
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
                    let primaryIsSingleVideo = false;
                    if (primaryContainer) {
                        try {
                            const primaryVidCount = typeof primaryContainer.querySelectorAll === "function" ? primaryContainer.querySelectorAll("video").length : 1;
                            if (primaryVidCount <= 1) {
                                addRoot(primaryContainer);
                                primaryIsSingleVideo = true;
                            }
                        } catch (_) {}
                    }
                    const ytPreviewRoot = this.video.closest && this.video.closest("ytd-video-preview") || null;
                    addRoot(ytPreviewRoot);
                    let walkEl = (primaryIsSingleVideo ? primaryContainer : null) || this.video.parentElement;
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
                                this.effectiveVolume = ctx.currentConfig.volumeBoostEnabled ? audible : nativeTarget;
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
                const muteHudToken = (this._muteHudCheckToken || 0) + 1;
                this._muteHudCheckToken = muteHudToken;
                if (this._muteFallbackTimer) {
                    clearTimeout(this._muteFallbackTimer);
                    this._muteFallbackTimer = null;
                }
                this._muteFallbackTimer = setTimeout(() => {
                    this._muteFallbackTimer = null;
                    if (this._isDestroyed || this._muteHudCheckToken !== muteHudToken) return;
                    if (this.video && this.video.isConnected) {
                        const currentlyMuted = !!(this.video.muted || this.video.volume === 0);
                        if (currentlyMuted !== targetMuted) {
                            this._isInternalMuteChange = true;
                            try {
                                const nativeMutedSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted")?.set;
                                if (nativeMutedSetter) {
                                    nativeMutedSetter.call(this.video, targetMuted);
                                } else {
                                    this.video.muted = targetMuted;
                                }
                                if (!targetMuted && (this.video.volume === 0 || this.effectiveVolume === 0)) {
                                    const audible = this._lastAudibleVolume || getSavedAudibleVolume() || 1;
                                    const nativeTarget = Math.min(1, audible);
                                    try {
                                        this.video.volume = nativeTarget;
                                    } catch (e) {}
                                    this.effectiveVolume = ctx.currentConfig.volumeBoostEnabled ? audible : nativeTarget;
                                }
                            } catch (e) {} finally {
                                this._scheduleInternalMuteReset(150);
                            }
                            this.updateState();
                        }
                    }
                }, 80);
                const initialActualMuted = !!(this.video.muted || this.video.volume === 0);
                const muteRejectedNow = initialActualMuted !== targetMuted;
                this.showHUD(initialActualMuted ? "Muted" : "Unmuted", !initialActualMuted, muteRejectedNow);
                this.updateState();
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
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
                newSpeed = Math.max(.1, Math.min(maxSpd, newSpeed));
                this.setSpeed(newSpeed, true, delta < 0);
            }
            applyInitialVideoState() {
                if (!this.video || this._userExplicitlyToggledPlay) return;
                const domainPlayRule = getDomainPlayRule();
                const effectivePlayState = domainPlayRule || ctx.currentConfig.defaultVideoState;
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
                } else if (ctx.currentConfig.defaultSpeedEnabled === true && ctx.currentConfig.defaultSpeed !== undefined && ctx.currentConfig.defaultSpeed !== null && !isNaN(ctx.currentConfig.defaultSpeed) && Number(ctx.currentConfig.defaultSpeed) > 0) {
                    targetSpeed = Number(ctx.currentConfig.defaultSpeed);
                } else if (force) {
                    targetSpeed = 1;
                }
                if (targetSpeed !== null && targetSpeed > 0) {
                    const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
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
                            if (this._applyingSpeedTimer) clearTimeout(this._applyingSpeedTimer);
                            this._applyingSpeedTimer = setTimeout(() => {
                                this._applyingSpeedTimer = null;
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
                } else if (ctx.currentConfig.defaultVolumeEnabled === true && ctx.currentConfig.defaultVolume !== undefined && ctx.currentConfig.defaultVolume !== null && !isNaN(ctx.currentConfig.defaultVolume)) {
                    const rawDef = Number(ctx.currentConfig.defaultVolume);
                    const defVol = rawDef > 6 ? rawDef / 100 : rawDef;
                    targetVol = Math.max(0, Math.min(ctx.currentConfig.volumeBoostEnabled ? 6 : 1, defVol));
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
                this._speedEditSeq = (this._speedEditSeq || 0) + 1;
                const prevSpeed = this.video ? this.video.playbackRate || 1 : 1;
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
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
                    if (this._applyingSpeedTimer) clearTimeout(this._applyingSpeedTimer);
                    this._applyingSpeedTimer = setTimeout(() => {
                        this._applyingSpeedTimer = null;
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
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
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
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
                const rawTarget = ctx.currentConfig.superSpeed !== undefined && !isNaN(Number(ctx.currentConfig.superSpeed)) && Number(ctx.currentConfig.superSpeed) > 0 ? Number(ctx.currentConfig.superSpeed) : 2.5;
                const target = Math.max(.1, Math.min(maxSpd, rawTarget));
                const cur = this.video.playbackRate || 1;
                if (Math.abs(cur - target) < .05) {
                    const savedPrev = this._preSuperSpeed;
                    const restoreSpd = typeof savedPrev === "number" && isFinite(savedPrev) && savedPrev > 0 && Math.abs(savedPrev - target) >= .05 ? Math.max(.1, Math.min(maxSpd, savedPrev)) : 1;
                    this._preSuperSpeed = null;
                    this.setSpeed(restoreSpd, true, false, false);
                    this.showActualSpeedHUD("Speed", restoreSpd);
                } else {
                    this._preSuperSpeed = cur;
                    this.setSpeed(target, true, false, false);
                    this.showActualSpeedHUD("Speed Preset 2", target);
                }
            }
            toggleFavoriteSpeed() {
                const maxSpd = Math.max(2, Math.min(16, Number(ctx.currentConfig.maxSpeed) || 4));
                const rawTarget = ctx.currentConfig.favoriteSpeed !== undefined && !isNaN(Number(ctx.currentConfig.favoriteSpeed)) && Number(ctx.currentConfig.favoriteSpeed) > 0 ? Number(ctx.currentConfig.favoriteSpeed) : 1.5;
                const target = Math.max(.1, Math.min(maxSpd, rawTarget));
                const cur = this.video.playbackRate || 1;
                if (Math.abs(cur - target) < .05) {
                    const savedPrev = this._preFavoriteSpeed;
                    const restoreSpd = typeof savedPrev === "number" && isFinite(savedPrev) && savedPrev > 0 && Math.abs(savedPrev - target) >= .05 ? Math.max(.1, Math.min(maxSpd, savedPrev)) : 1;
                    this._preFavoriteSpeed = null;
                    this.setSpeed(restoreSpd, true, false, false);
                    this.showActualSpeedHUD("Speed", restoreSpd);
                } else {
                    this._preFavoriteSpeed = cur;
                    this.setSpeed(target, true, false, false);
                    this.showActualSpeedHUD("Speed Preset 1", target);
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
                    if (ctx.isGloballyPaused || typeof ctx.isDomainExcluded === "function" && ctx.isDomainExcluded()) return;
                    if (this.loopEnabled && !this.isLooping && !isAutoScrollShortsActiveForCurrentPage(this)) {
                        if (!this.video.loop || !this.video.hasAttribute("loop")) {
                            this.video.loop = true;
                            this.video.setAttribute("loop", "");
                        }
                        return;
                    }
                    if (!this.isPlatformDefaultLoop()) {
                        const siteRule = typeof getDomainLoopRule === "function" ? getDomainLoopRule() : null;
                        const isExplicitUnloopRule = siteRule === "unloop" || !siteRule && ctx.currentConfig && ctx.currentConfig.defaultLoopState === "unloop";
                        const explicitUnloop = isExplicitUnloopRule || this.userExplicitlyToggledLoop || isAutoScrollShortsActiveForCurrentPage(this);
                        if (explicitUnloop && !this.isLoopActive() && (this.video.loop || this.video.hasAttribute("loop"))) {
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
            getEffectiveLoopDuration() {
                if (!this.video) return 0;
                if (typeof this.video.duration === "number" && !isNaN(this.video.duration) && isFinite(this.video.duration) && this.video.duration > 0) {
                    return this.video.duration;
                }
                if (this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        const end = this.video.seekable.end(this.video.seekable.length - 1);
                        if (typeof end === "number" && !isNaN(end) && isFinite(end) && end > 0) {
                            return end;
                        }
                    } catch (_) {}
                }
                return 0;
            }
            syncLoopHoursVisibility() {
                const dur = this.getEffectiveLoopDuration();
                const hasDays = dur >= 86400;
                const hasHours = dur >= 3600;
                const hasMinutes = !(dur > 0 && dur < 60);
                if (this.loopBar) {
                    this.loopBar.classList.toggle("has-days", hasDays);
                    this.loopBar.classList.toggle("has-hours", hasHours);
                    this.loopBar.classList.toggle("no-minutes", !hasMinutes);
                }
                if (this.startHInput) this.startHInput.max = hasDays ? "23" : "99";
                if (this.endHInput) this.endHInput.max = hasDays ? "23" : "99";
                if (this.startMInput) this.startMInput.max = hasHours ? "59" : "999";
                if (this.endMInput) this.endMInput.max = hasHours ? "59" : "999";
                return {
                    hasDays: hasDays,
                    hasHours: hasHours,
                    hasMinutes: hasMinutes
                };
            }
            setLoopTimeInputs(which, totalSec) {
                const {hasDays: hasDays, hasHours: hasHours, hasMinutes: hasMinutes} = this.syncLoopHoursVisibility();
                const clamped = Math.max(0, Math.floor(totalSec || 0));
                const dInput = which === "start" ? this.startDInput : this.endDInput;
                const hInput = which === "start" ? this.startHInput : this.endHInput;
                const mInput = which === "start" ? this.startMInput : this.endMInput;
                const sInput = which === "start" ? this.startSInput : this.endSInput;
                if (hasDays) {
                    const d = Math.floor(clamped / 86400);
                    const h = Math.floor(clamped % 86400 / 3600);
                    const m = Math.floor(clamped % 3600 / 60);
                    const s = clamped % 60;
                    if (dInput) dInput.value = String(d);
                    if (hInput) hInput.value = String(h).padStart(2, "0");
                    if (mInput) mInput.value = String(m).padStart(2, "0");
                    if (sInput) sInput.value = String(s).padStart(2, "0");
                } else if (hasHours) {
                    const h = Math.floor(clamped / 3600);
                    const m = Math.floor(clamped % 3600 / 60);
                    const s = clamped % 60;
                    if (dInput) dInput.value = "0";
                    if (hInput) hInput.value = String(h);
                    if (mInput) mInput.value = String(m).padStart(2, "0");
                    if (sInput) sInput.value = String(s).padStart(2, "0");
                } else if (hasMinutes) {
                    const m = Math.floor(clamped / 60);
                    const s = clamped % 60;
                    if (dInput) dInput.value = "0";
                    if (hInput) hInput.value = "0";
                    if (mInput) mInput.value = String(m);
                    if (sInput) sInput.value = String(s).padStart(2, "0");
                } else {
                    const s = Math.min(59, clamped);
                    if (dInput) dInput.value = "0";
                    if (hInput) hInput.value = "0";
                    if (mInput) mInput.value = "0";
                    if (sInput) sInput.value = String(s);
                }
            }
            formatLoopTime(totalSec) {
                const clamped = Math.max(0, Math.floor(totalSec || 0));
                const hasDays = this.loopBar && this.loopBar.classList.contains("has-days");
                const hasHours = this.loopBar && this.loopBar.classList.contains("has-hours");
                const noMinutes = this.loopBar && this.loopBar.classList.contains("no-minutes");
                if (hasDays || clamped >= 86400) {
                    const d = Math.floor(clamped / 86400);
                    const h = Math.floor(clamped % 86400 / 3600);
                    const m = Math.floor(clamped % 3600 / 60);
                    const s = clamped % 60;
                    return `${d}d ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
                }
                if (hasHours || clamped >= 3600) {
                    const h = Math.floor(clamped / 3600);
                    const m = Math.floor(clamped % 3600 / 60);
                    const s = clamped % 60;
                    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
                }
                if (noMinutes && clamped < 60) {
                    return `${clamped}s`;
                }
                const m = Math.floor(clamped / 60);
                const s = clamped % 60;
                return `${m}:${String(s).padStart(2, "0")}`;
            }
            getLoopStartTime() {
                const hasDays = this.loopBar && this.loopBar.classList.contains("has-days");
                const hasHours = this.loopBar && this.loopBar.classList.contains("has-hours");
                const hasMinutes = !(this.loopBar && this.loopBar.classList.contains("no-minutes"));
                const d = hasDays && this.startDInput ? Math.max(0, parseInt(this.startDInput.value, 10) || 0) : 0;
                const hRaw = hasHours && this.startHInput ? Math.max(0, parseInt(this.startHInput.value, 10) || 0) : 0;
                const h = hasDays ? Math.min(23, hRaw) : hRaw;
                const mRaw = hasMinutes ? Math.max(0, parseInt(this.startMInput && this.startMInput.value, 10) || 0) : 0;
                const m = hasHours ? Math.min(59, mRaw) : mRaw;
                const s = Math.max(0, Math.min(59, parseInt(this.startSInput && this.startSInput.value, 10) || 0));
                return d * 86400 + h * 3600 + m * 60 + s;
            }
            getLoopEndTime() {
                const hasDays = this.loopBar && this.loopBar.classList.contains("has-days");
                const hasHours = this.loopBar && this.loopBar.classList.contains("has-hours");
                const hasMinutes = !(this.loopBar && this.loopBar.classList.contains("no-minutes"));
                const d = hasDays && this.endDInput ? Math.max(0, parseInt(this.endDInput.value, 10) || 0) : 0;
                const hRaw = hasHours && this.endHInput ? Math.max(0, parseInt(this.endHInput.value, 10) || 0) : 0;
                const h = hasDays ? Math.min(23, hRaw) : hRaw;
                const mRaw = hasMinutes ? Math.max(0, parseInt(this.endMInput && this.endMInput.value, 10) || 0) : 0;
                const m = hasHours ? Math.min(59, mRaw) : mRaw;
                const s = Math.max(0, Math.min(59, parseInt(this.endSInput && this.endSInput.value, 10) || 0));
                return d * 86400 + h * 3600 + m * 60 + s;
            }
            resetLoopInputs() {
                const hasFiniteDur = Boolean(this.video && typeof this.video.duration === "number" && !isNaN(this.video.duration) && isFinite(this.video.duration) && this.video.duration > 0);
                let startSec = 0;
                if (!hasFiniteDur && this.video && this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        const s0 = this.video.seekable.start(0);
                        if (typeof s0 === "number" && isFinite(s0) && s0 > 0) startSec = Math.floor(s0);
                    } catch (_) {}
                }
                const effDur = this.getEffectiveLoopDuration();
                this.setLoopTimeInputs("start", startSec);
                this.setLoopTimeInputs("end", effDur > 0 ? Math.floor(effDur) : 0);
            }
            initLoopTimersIfUnset() {
                const effDur = this.getEffectiveLoopDuration();
                if (effDur <= 0) {
                    return;
                }
                this.syncLoopHoursVisibility();
                const currentEnd = this.getLoopEndTime();
                if (currentEnd === 0) {
                    this.setLoopTimeInputs("end", Math.floor(effDur));
                }
            }
            normalizeLoopInputs(padValues = true) {
                const {hasDays: hasDays, hasHours: hasHours, hasMinutes: hasMinutes} = this.syncLoopHoursVisibility();
                const active = this.shadow ? this.shadow.activeElement : document.activeElement;
                const clampField = (inp, maxVal, shouldPad) => {
                    if (!inp) return;
                    const n = Math.max(0, Math.min(maxVal, parseInt(inp.value, 10) || 0));
                    if (padValues && active !== inp && shouldPad) {
                        inp.value = String(n).padStart(2, "0");
                    } else if (active !== inp) {
                        inp.value = String(n);
                    }
                };
                clampField(this.startDInput, 999, false);
                clampField(this.startHInput, hasDays ? 23 : 99, hasDays);
                clampField(this.startMInput, hasHours ? 59 : 999, hasHours);
                clampField(this.startSInput, 59, hasMinutes);
                clampField(this.endDInput, 999, false);
                clampField(this.endHInput, hasDays ? 23 : 99, hasDays);
                clampField(this.endMInput, hasHours ? 59 : 999, hasHours);
                clampField(this.endSInput, 59, hasMinutes);
                if (padValues && this.video && this.video.duration && isFinite(this.video.duration) && this.video.duration > 0) {
                    const maxSec = Math.floor(this.video.duration);
                    let s = this.getLoopStartTime();
                    let e = this.getLoopEndTime();
                    if (e > maxSec) {
                        e = maxSec;
                        this.setLoopTimeInputs("end", e);
                    }
                    const maxStart = maxSec >= 1 ? Math.max(0, Math.min(maxSec - 1, e > 0 ? e - 1 : maxSec - 1)) : 0;
                    if (s > maxStart) {
                        s = maxStart;
                        this.setLoopTimeInputs("start", s);
                    }
                }
            }
            resetPerVideoLoopState() {
                this.isLooping = false;
                this.loopEnabled = false;
                if (this.loopToggle) this.loopToggle.checked = false;
                if (this.loopBtn) this.loopBtn.classList.remove("is-looping");
                if (this.subButtons && this.subButtons["loop"]) {
                    this.subButtons["loop"].classList.remove("is-looping");
                }
                if (this.video) {
                    this.video.loop = false;
                    if (this.video.hasAttribute("loop")) this.video.removeAttribute("loop");
                }
                this.resetLoopInputs();
            }
            onLoopInputsChanged() {
                this.normalizeLoopInputs(false);
                const rawS = this.getLoopStartTime();
                const rawE = this.getLoopEndTime();
                const dur = this.video && this.video.duration && isFinite(this.video.duration) && this.video.duration > 0 ? Math.floor(this.video.duration) : 0;
                if (dur > 0 && rawS >= dur) return;
                let s = rawS;
                let e = dur > 0 ? Math.min(rawE, dur) : rawE;
                if (dur === 0 && this.video && this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        const minSeek = this.video.seekable.start(0);
                        if (typeof minSeek === "number" && isFinite(minSeek) && s < minSeek) {
                            s = minSeek;
                        }
                        const maxSeek = this.video.seekable.end(this.video.seekable.length - 1);
                        if (typeof maxSeek === "number" && isFinite(maxSeek) && e > maxSeek) {
                            e = maxSeek;
                        }
                    } catch (_) {}
                }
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
                        this.showHUD(`Loop: ${this.formatLoopTime(s)} - ${this.formatLoopTime(e)}`);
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
                return active === this.startDInput || active === this.startHInput || active === this.startMInput || active === this.startSInput || active === this.endDInput || active === this.endHInput || active === this.endMInput || active === this.endSInput;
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
                if (!ctx.currentConfig.autoMinimize || !this.isAnyOverlayOpen()) return;
                const timeout = ctx.currentConfig.autoMinimizeTimeout !== undefined ? ctx.currentConfig.autoMinimizeTimeout : 2500;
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                    const fav = ctx.currentConfig.favoriteSpeed || 1.5;
                    this.presetFavBtn.classList.toggle("is-active", Math.abs(rate - fav) < .02);
                }
                if (this.presetSuperBtn) {
                    const superSpd = ctx.currentConfig.superSpeed || 2.5;
                    this.presetSuperBtn.classList.toggle("is-active", Math.abs(rate - superSpd) < .02);
                }
                if (this.presetBoostBtn) {
                    const boostEnabled = ctx.currentConfig.holdSpaceSpeedEnabled !== false;
                    this.presetBoostBtn.style.display = boostEnabled ? "" : "none";
                    const boostSpd = ctx.currentConfig.holdSpaceSpeed !== undefined && !isNaN(Number(ctx.currentConfig.holdSpaceSpeed)) && Number(ctx.currentConfig.holdSpaceSpeed) > 0 ? Number(ctx.currentConfig.holdSpaceSpeed) : 2;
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const deg = this.rotateEnabled ? (this._rotateDeg || 0) % 360 : 0;
                let effW = w * this._zoomLevel;
                let effH = h * this._zoomLevel;
                if (deg !== 0) {
                    const rad = deg * Math.PI / 180;
                    const cos = Math.abs(Math.cos(rad));
                    const sin = Math.abs(Math.sin(rad));
                    const rotW = w * cos + h * sin;
                    const rotH = w * sin + h * cos;
                    const fitScale = Math.min(w / rotW, h / rotH);
                    effW = rotW * fitScale * this._zoomLevel;
                    effH = rotH * fitScale * this._zoomLevel;
                }
                const maxX = Math.max(0, (effW - w) / 2);
                const maxY = Math.max(0, (effH - h) / 2);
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
                    if (e.cancelable) e.preventDefault();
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
                        if (ctx.clickHoldState && !ctx.clickHoldState.isHolding) {
                            if (ctx.clickHoldState.timer) clearTimeout(ctx.clickHoldState.timer);
                            ctx.clickHoldState = null;
                        }
                    }
                    if (this._panDidDrag) {
                        if (e.cancelable) e.preventDefault();
                        this._panX = this._panOrigX + dx;
                        this._panY = this._panOrigY + dy;
                        this._clampPan();
                        this.applyVideoTransform();
                    }
                };
                this._onPanDragStart = e => {
                    if (this._isPanning && e.cancelable) {
                        e.preventDefault();
                    }
                };
                this._onPanUp = () => {
                    if (!this._isPanning) return;
                    this._isPanning = false;
                    if (this.video && this.video.classList) this.video.classList.remove("gvc-video-panning");
                    if (this._panDidDrag) {
                        ctx.shouldSuppressNextClick = true;
                        if (ctx.suppressClickTimeout) clearTimeout(ctx.suppressClickTimeout);
                        ctx.suppressClickTimeout = setTimeout(() => {
                            ctx.shouldSuppressNextClick = false;
                        }, 120);
                    }
                    this._panDidDrag = false;
                };
                this._onPanBlur = ev => {
                    if (ev && ev.target !== window) return;
                    if (this._onPanUp) this._onPanUp();
                };
                window.addEventListener("pointerdown", this._onPanDown, {
                    capture: true,
                    passive: false
                });
                window.addEventListener("pointermove", this._onPanMove, {
                    capture: true,
                    passive: false
                });
                window.addEventListener("dragstart", this._onPanDragStart, true);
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
                if (this._onPanDragStart) window.removeEventListener("dragstart", this._onPanDragStart, true);
                if (this._onPanUp) {
                    window.removeEventListener("pointerup", this._onPanUp, true);
                    window.removeEventListener("pointercancel", this._onPanUp, true);
                }
                if (this._onPanBlur) window.removeEventListener("blur", this._onPanBlur);
            }
            toggleRotateBar() {
                const activeControls = Array.isArray(ctx.currentConfig.videoControls) ? ctx.currentConfig.videoControls : DEFAULT_CONFIG.videoControls || [ "brightness", "zoom", "screenshot", "loop", "cinema", "rotate" ];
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
                const sliderDeg = this.isSliderDragging && deg === 360 ? 360 : displayDeg;
                if (this.rotateToggle) this.rotateToggle.checked = active;
                if (this.rotateSlider) this.rotateSlider.value = String(sliderDeg);
                if (this.rotateReadout) this.rotateReadout.textContent = `${sliderDeg}°`;
                if (this.rotateBar) this.rotateBar.classList.toggle("is-active-state", active);
                if (this.rotateBtn) this.rotateBtn.classList.toggle("is-active", active);
            }
            rotateVideo(deltaDeg = 90) {
                if (!this.video || !this.video.isConnected) return;
                const base = this.rotateEnabled ? this._rotateDeg || 0 : 0;
                this._rotateDeg = (base + deltaDeg) % 360;
                if (this._rotateDeg < 0) this._rotateDeg += 360;
                this.rotateEnabled = this._rotateDeg !== 0;
                if (typeof this._clampPan === "function") this._clampPan();
                this.applyVideoTransform();
                this.updateRotateUI();
                this.showHUD(`Rotate: ${this._rotateDeg}°`);
            }
            resetRotate() {
                if (!this.video || !this.video.isConnected) return;
                this._rotateDeg = 0;
                this.rotateEnabled = false;
                if (typeof this._clampPan === "function") this._clampPan();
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
                if (this.cinemaEnabled || getActiveCinemaCtrl() === this) {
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
                const maxPct = ctx.currentConfig.volumeBoostEnabled ? 600 : 100;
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
                    this.volumeToggle.setAttribute("aria-label", isMuted ? "Unmute" : "Mute");
                    if (this.volumeToggle.parentElement) {
                        const muteHint = typeof formatShortcutHint === "function" ? formatShortcutHint("toggleMute", "KeyM") : "";
                        this.volumeToggle.parentElement.title = (isMuted ? "Unmute" : "Mute") + muteHint;
                    }
                }
                if (this.volumeBtn) {
                    setSvgIcon(this.volumeBtn, isMuted ? ICONS.unmute : ICONS.volume);
                    this.volumeBtn.title = isMuted ? "Volume (Muted)" : "Volume";
                    this.volumeBtn.setAttribute("aria-label", isMuted ? "Volume (Muted)" : "Volume");
                    this.volumeBtn.classList.toggle("is-muted", isMuted);
                }
            }
            onLoopToggleChange() {
                this.normalizeLoopInputs();
                let s = this.getLoopStartTime();
                let e = this.getLoopEndTime();
                if (this.loopToggle.checked) {
                    const isLive = !this.video.duration || !isFinite(this.video.duration);
                    if (isLive) {
                        const seekable = this.video.seekable;
                        const hasSeekable = seekable && seekable.length > 0;
                        const seekStart = hasSeekable ? Math.ceil(seekable.start(0)) : 0;
                        const seekEnd = hasSeekable ? Math.floor(seekable.end(seekable.length - 1)) : 0;
                        if (!hasSeekable || seekEnd - seekStart < 2) {
                            this.loopToggle.checked = false;
                            this.isLooping = false;
                            this.showHUD("Live stream cannot loop");
                            return;
                        }
                        if (e <= s || s < seekStart || e <= seekStart || s >= seekEnd) {
                            const cur = isFinite(this.video.currentTime) ? Math.floor(this.video.currentTime) : seekEnd;
                            e = Math.max(seekStart + 2, Math.min(seekEnd, cur > seekStart + 2 ? cur : seekEnd));
                            s = Math.max(seekStart, e - 10);
                            if (e <= s) e = Math.min(seekEnd, s + 2);
                            this.setLoopTimeInputs("start", s);
                            this.setLoopTimeInputs("end", e);
                        } else {
                            e = Math.min(seekEnd, e);
                            s = Math.max(seekStart, Math.min(e - 1, s));
                            this.setLoopTimeInputs("start", s);
                            this.setLoopTimeInputs("end", e);
                        }
                    } else if (e <= s) {
                        const dur = this.video.duration && isFinite(this.video.duration) ? this.video.duration : 0;
                        const floorDur = Math.floor(dur);
                        if (floorDur > s) {
                            this.setLoopTimeInputs("end", floorDur);
                            e = this.getLoopEndTime();
                        } else if (floorDur >= 1) {
                            s = Math.max(0, floorDur - 1);
                            e = floorDur;
                            this.setLoopTimeInputs("start", s);
                            this.setLoopTimeInputs("end", e);
                        } else {
                            e = s + 5;
                            this.setLoopTimeInputs("end", e);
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
                    this.showHUD(`Loop: ${this.formatLoopTime(s)} - ${this.formatLoopTime(e)}`);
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
                if (now - ctx.lastGlobalAutoScrollNavTimestamp < 1800) {
                    return;
                }
                if (this._lastAutoScrollTrigger && now - this._lastAutoScrollTrigger < 1800) {
                    return;
                }
                ctx.lastGlobalAutoScrollNavTimestamp = now;
                this._lastAutoScrollTrigger = now;
                try {
                    if (this.video && !this.video.paused) {
                        ctx.pauseVideoBypassingBgPlay(this.video);
                    }
                } catch (e) {}
                setTimeout(() => {
                    if (!isAutoScrollShortsActiveForCurrentPage(this)) return;
                    if (isVideoLoopingActive(this)) return;
                    ctx.triggerUniversalNextVideo(this.video, this);
                }, 50);
            }
            seek(seconds) {
                if (!this.video) return;
                if (typeof seconds !== "number" || !Number.isFinite(seconds)) return;
                const duration = this.video.duration;
                let minTime = 0;
                let maxDuration = NaN;
                if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
                    maxDuration = duration;
                } else if (this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        const sStart = this.video.seekable.start(0);
                        const sEnd = this.video.seekable.end(this.video.seekable.length - 1);
                        if (Number.isFinite(sStart) && sStart > 0) minTime = sStart;
                        if (Number.isFinite(sEnd) && sEnd > minTime) maxDuration = sEnd;
                    } catch (e) {}
                }
                if (!Number.isFinite(maxDuration) || maxDuration <= minTime) return;
                const curTime = typeof this.video.currentTime === "number" && Number.isFinite(this.video.currentTime) ? this.video.currentTime : minTime;
                const targetTime = Math.max(minTime, Math.min(maxDuration, curTime + seconds));
                if (!Number.isFinite(targetTime) || isNaN(targetTime)) return;
                this._lastSeekTime = Date.now();
                try {
                    this.video.currentTime = targetTime;
                } catch (e) {
                    return;
                }
                const dir = seconds > 0 ? 1 : -1;
                const isDelegatedIframe = window !== window.top && !document.fullscreenElement && !this._isPageFullscreen && (window.innerWidth < 450 || window.innerHeight < 280);
                const skipHudStillVisible = isDelegatedIframe ? !!(this._skipHudExpireAt && Date.now() < this._skipHudExpireAt) : !!(this.hud && this.hud.classList.contains("active") && this.hud.classList.contains("is-skip-hud"));
                if (skipHudStillVisible && this._skipHudMode === "sec" && this._skipHudDir === dir && typeof this._skipHudAccum === "number") {
                    this._skipHudAccum = Math.round((this._skipHudAccum + Math.abs(seconds)) * 100) / 100;
                } else {
                    this._skipHudAccum = Math.round(Math.abs(seconds) * 100) / 100;
                    this._skipHudDir = dir;
                    this._skipHudMode = "sec";
                }
                this._skipHudExpireAt = Date.now() + 900;
                const sign = dir > 0 ? `+ ${this._skipHudAccum}` : `- ${this._skipHudAccum}`;
                const isReverse = dir < 0;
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
                let minTime = 0;
                let maxDuration = NaN;
                if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
                    maxDuration = duration;
                } else if (this.video.seekable && this.video.seekable.length > 0) {
                    try {
                        const sStart = this.video.seekable.start(0);
                        const sEnd = this.video.seekable.end(this.video.seekable.length - 1);
                        if (Number.isFinite(sStart) && sStart > 0) minTime = sStart;
                        if (Number.isFinite(sEnd) && sEnd > minTime) maxDuration = sEnd;
                    } catch (e) {}
                }
                if (!Number.isFinite(maxDuration) || maxDuration <= minTime) return;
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
                const curTime = typeof this.video.currentTime === "number" && Number.isFinite(this.video.currentTime) ? this.video.currentTime : minTime;
                const targetTime = Math.max(minTime, Math.min(maxDuration, curTime + frameDelta));
                if (!Number.isFinite(targetTime) || isNaN(targetTime)) return;
                try {
                    this.video.currentTime = targetTime;
                } catch (e) {
                    return;
                }
                const dir = frames > 0 ? 1 : -1;
                const isDelegatedIframe = window !== window.top && !document.fullscreenElement && !this._isPageFullscreen && (window.innerWidth < 450 || window.innerHeight < 280);
                const skipHudStillVisible = isDelegatedIframe ? !!(this._skipHudExpireAt && Date.now() < this._skipHudExpireAt) : !!(this.hud && this.hud.classList.contains("active") && this.hud.classList.contains("is-skip-hud"));
                if (skipHudStillVisible && this._skipHudMode === "frame" && this._skipHudDir === dir && typeof this._skipHudAccum === "number") {
                    this._skipHudAccum = Math.round(this._skipHudAccum + Math.abs(frames));
                } else {
                    this._skipHudAccum = Math.round(Math.abs(frames));
                    this._skipHudDir = dir;
                    this._skipHudMode = "frame";
                }
                this._skipHudExpireAt = Date.now() + 900;
                const unit = this._skipHudAccum === 1 ? "frame" : "frames";
                const label = dir > 0 ? `+ ${this._skipHudAccum} ${unit}` : `- ${this._skipHudAccum} ${unit}`;
                this.showHUD(label, dir < 0);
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
                    this._lastUserPauseAt = 0;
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
                    this._lastUserPauseAt = Date.now();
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
                            if (this._isPageFullscreen && typeof this.exitForcedFullscreen === "function") {
                                this.exitForcedFullscreen().catch(() => {});
                            }
                        }
                    } else {
                        if (this.video && typeof this.video.requestPictureInPicture === "function") {
                            await this.video.requestPictureInPicture();
                            updatePipVisual(true);
                            if (this._isPageFullscreen && typeof this.exitForcedFullscreen === "function") {
                                this.exitForcedFullscreen().catch(() => {});
                            }
                        } else if (this.video && this.video.webkitSetPresentationMode) {
                            const isPip = this.video.webkitPresentationMode === "picture-in-picture";
                            this.video.webkitSetPresentationMode(isPip ? "inline" : "picture-in-picture");
                            updatePipVisual(!isPip);
                            if (!isPip && this._isPageFullscreen && typeof this.exitForcedFullscreen === "function") {
                                this.exitForcedFullscreen().catch(() => {});
                            }
                        } else if (typeof this.showHUD === "function") {
                            this.showHUD("PiP not supported", false, "pip");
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
        }
        for (const key of Object.getOwnPropertyNames(_Methods.prototype)) {
            if (key !== "constructor") {
                Object.defineProperty(VideoController.prototype, key, Object.getOwnPropertyDescriptor(_Methods.prototype, key));
            }
        }
    };
})();
