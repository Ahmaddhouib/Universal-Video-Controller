(() => {
    "use strict";
    const GVC = globalThis.__GVC__ = globalThis.__GVC__ || {};
    const {activeControllers: activeControllers, isShortFormPlatform: isShortFormPlatform, tryClickPlatformNavButton: tryClickPlatformNavButton, findScrollableAncestor: findScrollableAncestor, isAmbientOrDecorativeVideo: isAmbientOrDecorativeVideo} = GVC;
    GVC.createFeedNav = function createFeedNav(ctx) {
        const {showGlobalActionHUD: showGlobalActionHUD, isAutoScrollShortsActiveForCurrentPage: isAutoScrollShortsActiveForCurrentPage, findAllVideos: findAllVideos} = ctx;
        function getFullscreenEl() {
            return document.fullscreenElement || document.webkitFullscreenElement || null;
        }
        function getActiveForcedFsCtrl(ctrl) {
            if (ctrl && ctrl._isPageFullscreen) return ctrl;
            for (const c of activeControllers.values()) {
                if (c && c._isPageFullscreen) return c;
            }
            return null;
        }
        function resolveFeedScrollContainer(anchorVideo, feedVideos) {
            const direct = anchorVideo ? findScrollableAncestor(anchorVideo) : null;
            if (direct) return direct;
            if (Array.isArray(feedVideos)) {
                for (let i = 0; i < feedVideos.length; i++) {
                    const sc = findScrollableAncestor(feedVideos[i].v);
                    if (sc) return sc;
                }
            }
            return null;
        }
        function exitFullscreenThen(fn, ctrl = null) {
            const forcedCtrl = getActiveForcedFsCtrl(ctrl);
            if (!getFullscreenEl() && !forcedCtrl) {
                fn();
                return;
            }
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                requestAnimationFrame(() => fn());
            };
            if (forcedCtrl && typeof forcedCtrl.exitForcedFullscreen === "function") {
                try {
                    const fp = forcedCtrl.exitForcedFullscreen();
                    if (fp && typeof fp.then === "function") {
                        fp.then(finish, finish);
                    } else {
                        finish();
                    }
                } catch (_) {
                    finish();
                }
                setTimeout(finish, 250);
                return;
            }
            try {
                const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
                const p = exitFn ? exitFn.call(document) : null;
                if (p && typeof p.then === "function") {
                    p.then(finish, finish);
                } else {
                    setTimeout(finish, 60);
                }
            } catch (_) {
                finish();
            }
            setTimeout(finish, 250);
        }
        function triggerUniversalShortFormNav(direction = "down", videoElement = null, ctrl = null) {
            const now = Date.now();
            if (now - ctx.lastGlobalScrollNavTime < 500) {
                return;
            }
            ctx.lastGlobalScrollNavTime = now;
            const isDown = direction === "down";
            const video = videoElement || (ctrl ? ctrl.video : null);
            const runShortFormDispatch = () => {
                const key = isDown ? "ArrowDown" : "ArrowUp";
                const code = isDown ? "ArrowDown" : "ArrowUp";
                const keyCode = isDown ? 40 : 38;
                const eventInit = {
                    key: key,
                    code: code,
                    keyCode: keyCode,
                    which: keyCode,
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    view: window
                };
                let active = document.activeElement;
                if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)) {
                    active.blur();
                    active = null;
                }
                const target = video && video.isConnected ? video : active && active !== document.body ? active : document.body || document.documentElement || window;
                try {
                    if (target && typeof target.dispatchEvent === "function") {
                        target.dispatchEvent(new KeyboardEvent("keydown", eventInit));
                    }
                } catch (e) {}
                setTimeout(() => {
                    try {
                        if (target && typeof target.dispatchEvent === "function") {
                            target.dispatchEvent(new KeyboardEvent("keyup", eventInit));
                        }
                    } catch (e) {}
                }, 100);
                showGlobalActionHUD(isDown ? "Next Video" : "Previous Video", ctrl, {
                    spin: true,
                    reverse: !isDown
                });
            };
            exitFullscreenThen(runShortFormDispatch);
        }
        function isNavigableFeedVideo(v) {
            if (!v || !v.isConnected) return false;
            if (isAmbientOrDecorativeVideo(v)) return false;
            const ctrl = activeControllers.get(v);
            if (ctrl && ctrl._isAmbientClone) return false;
            try {
                if (!v.currentSrc && !v.src && v.readyState === 0) return false;
                const r = v.getBoundingClientRect();
                if (!r || r.width < 40 || r.height < 40) return false;
                const cs = window.getComputedStyle(v);
                if (!cs || cs.display === "none") return false;
                if (v.loop && v.muted && !v.controls && (r.width < 120 || r.height < 120)) return false;
                const ytPreview = typeof v.closest === "function" ? v.closest("ytd-video-preview") : null;
                if (ytPreview) {
                    if (ytPreview.hasAttribute("hidden")) return false;
                    const pcs = window.getComputedStyle(ytPreview);
                    if (!pcs || pcs.display === "none" || pcs.visibility === "hidden" || pcs.pointerEvents === "none") return false;
                }
            } catch (_) {
                return false;
            }
            return true;
        }
        function triggerUniversalNextVideo(currentVideo, ctrl) {
            const host = (window.location.hostname || "").toLowerCase();
            const path = (window.location.pathname || "").toLowerCase();
            const isYouTube = host === "youtube.com" || host.endsWith(".youtube.com");
            if (isShortFormPlatform(currentVideo) || isAutoScrollShortsActiveForCurrentPage(ctrl)) {
                triggerUniversalShortFormNav("down", currentVideo, ctrl);
                return;
            }
            if (isYouTube && (path.startsWith("/watch") || document.querySelector("#movie_player"))) {
                const ytNextBtn = document.querySelector(".ytp-next-button") || document.querySelector("a.ytp-next-button");
                if (ytNextBtn && !ytNextBtn.disabled && !(ytNextBtn.hasAttribute && ytNextBtn.hasAttribute("disabled")) && ytNextBtn.getAttribute("aria-disabled") !== "true") {
                    ytNextBtn.click();
                    showGlobalActionHUD("Next Video", ctrl, {
                        spin: true
                    });
                    return;
                }
                const ytPlayer = document.querySelector("#movie_player");
                if (ytPlayer) {
                    ytPlayer.dispatchEvent(new KeyboardEvent("keydown", {
                        key: "N",
                        code: "KeyN",
                        keyCode: 78,
                        which: 78,
                        shiftKey: true,
                        bubbles: true
                    }));
                    showGlobalActionHUD("Next Video", ctrl, {
                        spin: true
                    });
                    return;
                }
            }
            const isExtPageNext = window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:";
            if (!isExtPageNext && currentVideo && tryClickPlatformNavButton("next", currentVideo, host)) {
                showGlobalActionHUD("Next Video", ctrl, {
                    spin: true
                });
                return;
            }
            const runVerticalFeedNext = () => {
                const feedVideos = findAllVideos(document).filter(isNavigableFeedVideo).map(v => {
                    const r = v.getBoundingClientRect();
                    return {
                        v: v,
                        cy: r.top + r.height / 2,
                        top: r.top,
                        bottom: r.bottom
                    };
                }).sort((a, b) => a.cy - b.cy);
                const inFlightTarget = activeFeedScroll && typeof activeFeedScroll.getCurrentTarget === "function" ? activeFeedScroll.getCurrentTarget() : null;
                const scrollContainer = resolveFeedScrollContainer(currentVideo || inFlightTarget, feedVideos);
                const viewH = scrollContainer ? scrollContainer.clientHeight : window.innerHeight;
                const viewMid = scrollContainer ? (() => {
                    const sr = scrollContainer.getBoundingClientRect();
                    return sr.top + sr.height / 2;
                })() : viewH / 2;
                let curEntry = inFlightTarget ? feedVideos.find(e => e.v === inFlightTarget) : null;
                if (!curEntry) {
                    curEntry = currentVideo ? feedVideos.find(e => e.v === currentVideo) : null;
                    if (!curEntry || curEntry.bottom < 0 || curEntry.top > window.innerHeight) {
                        const visibleVideos = feedVideos.filter(e => e.bottom > 0 && e.top < window.innerHeight);
                        curEntry = visibleVideos.reduce((best, item) => !best || Math.abs(item.cy - viewMid) < Math.abs(best.cy - viewMid) ? item : best, null);
                    }
                }
                const refY = curEntry ? curEntry.cy : viewMid;
                const nextEntry = feedVideos.find(e => e.v !== (curEntry && curEntry.v) && e.cy > refY + 40);
                const curScrollY = scrollContainer ? scrollContainer.scrollTop : window.scrollY || window.pageYOffset || 0;
                if (nextEntry) {
                    if (curEntry && curEntry.v) {
                        pushFeedHistory(curEntry.v, curScrollY);
                        if (!curEntry.v.paused) curEntry.v.pause();
                    }
                    startFeedVideoScroll({
                        direction: "down",
                        originVideo: curEntry && curEntry.v || null,
                        targetVideo: nextEntry.v,
                        ctrl: ctrl,
                        scrollContainer: scrollContainer
                    });
                    return;
                }
                const curScrollHeight = getScrollHeight(scrollContainer);
                const maxScrollY = scrollContainer ? Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight) : Math.max(0, (document.documentElement ? document.documentElement.scrollHeight : 0) - window.innerHeight);
                const isKnownDeadEnd = !!(deadEndBottom && Date.now() - deadEndBottom.at < 15e3 && deadEndBottom.url === window.location.href && Math.abs(deadEndBottom.scrollHeight - curScrollHeight) <= 40 && curScrollY >= deadEndBottom.scannedFromY - 80);
                if (!isKnownDeadEnd && (!ctx.currentConfig || ctx.currentConfig.feedAutoScanScroll !== false) && maxScrollY - curScrollY > 30) {
                    deadEndBottom = null;
                    if (curEntry && curEntry.v) {
                        pushFeedHistory(curEntry.v, curScrollY);
                        if (!curEntry.v.paused) curEntry.v.pause();
                    }
                    startFeedVideoScroll({
                        direction: "down",
                        originVideo: curEntry && curEntry.v || null,
                        targetVideo: null,
                        ctrl: ctrl,
                        scrollContainer: scrollContainer
                    });
                    return;
                }
                showGlobalActionHUD("No Next Video", ctrl);
            };
            if (getFullscreenEl() || getActiveForcedFsCtrl(ctrl)) {
                const hasOtherVideo = findAllVideos(document).some(v => v !== currentVideo && isNavigableFeedVideo(v));
                const sc = findScrollableAncestor(currentVideo);
                const canScroll = sc ? sc.scrollHeight - sc.clientHeight > 120 : (document.documentElement ? document.documentElement.scrollHeight : 0) - window.innerHeight > 120;
                if (hasOtherVideo || canScroll) {
                    exitFullscreenThen(runVerticalFeedNext, ctrl);
                    return;
                }
                showGlobalActionHUD("No Next Video", ctrl);
                return;
            }
            runVerticalFeedNext();
        }
        const feedNavHistory = [];
        const derefHistoryVideo = entry => {
            if (!entry) return null;
            if (entry.videoRef && typeof entry.videoRef.deref === "function") return entry.videoRef.deref() || null;
            return entry.video || null;
        };
        const pushFeedHistory = (video, scrollY) => {
            if (!video) return;
            const last = feedNavHistory.length > 0 ? feedNavHistory[feedNavHistory.length - 1] : null;
            if (last && derefHistoryVideo(last) === video) return;
            feedNavHistory.push({
                videoRef: typeof WeakRef === "function" ? new WeakRef(video) : null,
                video: typeof WeakRef === "function" ? null : video,
                scrollY: scrollY
            });
            if (feedNavHistory.length > 30) feedNavHistory.shift();
        };
        let activeFeedScroll = null;
        let deadEndBottom = null;
        let deadEndTop = null;
        window.addEventListener("online", () => {
            deadEndBottom = null;
            deadEndTop = null;
        });
        function getScrollHeight(scrollEl) {
            return scrollEl ? scrollEl.scrollHeight : document.documentElement ? document.documentElement.scrollHeight : 0;
        }
        function cancelActiveFeedScroll() {
            if (!activeFeedScroll) return;
            const st = activeFeedScroll;
            activeFeedScroll = null;
            if (st.rafId) cancelAnimationFrame(st.rafId);
            if (st.onCancel) {
                window.removeEventListener("wheel", st.onCancel, true);
                window.removeEventListener("touchstart", st.onCancel, true);
                window.removeEventListener("touchmove", st.onCancel, true);
            }
            if (st.onKeyDown) {
                window.removeEventListener("keydown", st.onKeyDown, true);
            }
        }
        function startFeedVideoScroll({direction: direction, originVideo: originVideo, targetVideo: targetVideo, ctrl: ctrl, fallbackScrollY: fallbackScrollY = null, scrollContainer: scrollContainer = null}) {
            cancelActiveFeedScroll();
            const isDown = direction === "down";
            const startTime = performance.now();
            const maxDurationMs = targetVideo ? 3600 : 12e3;
            let currentTarget = targetVideo || null;
            const scrollEl = scrollContainer || findScrollableAncestor(originVideo || targetVideo);
            const getScrollTop = () => scrollEl ? scrollEl.scrollTop : window.scrollY || window.pageYOffset || 0;
            const scrollByY = dy => {
                if (scrollEl) {
                    try {
                        if (typeof scrollEl.scrollBy === "function") {
                            scrollEl.scrollBy({
                                top: dy,
                                behavior: "instant"
                            });
                        } else {
                            scrollEl.scrollTop += dy;
                        }
                    } catch (_) {
                        scrollEl.scrollTop += dy;
                    }
                } else {
                    try {
                        window.scrollBy({
                            top: dy,
                            behavior: "instant"
                        });
                    } catch (_) {
                        window.scrollBy(0, dy);
                    }
                }
            };
            const getViewMid = () => {
                if (scrollEl && scrollEl.isConnected) {
                    const sr = scrollEl.getBoundingClientRect();
                    return sr.top + sr.height / 2;
                }
                return window.innerHeight / 2;
            };
            let lastScanTime = 0;
            let lastScrollY = getScrollTop();
            const startScrollY = lastScrollY;
            const startOriginAbsY = (() => {
                if (originVideo && originVideo.isConnected) {
                    const or = originVideo.getBoundingClientRect();
                    return lastScrollY + or.top + or.height / 2;
                }
                return lastScrollY + getViewMid();
            })();
            let stuckSince = 0;
            let hudShown = false;
            const showFoundHUD = vid => {
                if (isDown) deadEndBottom = null; else deadEndTop = null;
                if (hudShown) return;
                hudShown = true;
                const targetCtrl = vid && activeControllers.get(vid) || ctrl;
                const label = isDown ? "Next Video" : "Previous Video";
                if (targetCtrl) {
                    ctx.setLastHoveredCtrl(targetCtrl);
                    if (ctx.getActiveHoveredCtrl()) ctx.setActiveHoveredCtrl(targetCtrl);
                }
                showGlobalActionHUD(label, targetCtrl, {
                    spin: true,
                    reverse: !isDown
                });
            };
            const showNotFoundHUD = () => {
                if (hudShown) return;
                hudShown = true;
                const label = isDown ? "No Next Video" : "No Previous Video";
                showGlobalActionHUD(label, ctrl);
            };
            const landOnVideo = vid => {
                cancelActiveFeedScroll();
                if (vid && vid.isConnected) {
                    try {
                        vid.play().catch(() => {});
                    } catch (_) {}
                    const targetCtrl = activeControllers.get(vid) || ctrl;
                    if (targetCtrl) {
                        ctx.setLastHoveredCtrl(targetCtrl);
                        if (ctx.getActiveHoveredCtrl()) ctx.setActiveHoveredCtrl(targetCtrl);
                    }
                    showFoundHUD(vid);
                }
            };
            if (currentTarget) {
                showFoundHUD(currentTarget);
            }
            const onCancel = () => cancelActiveFeedScroll();
            const onKeyDown = e => {
                if (!e) return;
                const k = e.key;
                if (k === "Escape" || k === "ArrowUp" || k === "ArrowDown" || k === "PageUp" || k === "PageDown" || k === "Home" || k === "End") {
                    cancelActiveFeedScroll();
                }
            };
            const state = {
                rafId: 0,
                onCancel: onCancel,
                onKeyDown: onKeyDown,
                getCurrentTarget: () => currentTarget
            };
            activeFeedScroll = state;
            window.addEventListener("wheel", onCancel, {
                passive: true,
                capture: true
            });
            window.addEventListener("touchstart", onCancel, {
                passive: true,
                capture: true
            });
            window.addEventListener("touchmove", onCancel, {
                passive: true,
                capture: true
            });
            window.addEventListener("keydown", onKeyDown, {
                passive: true,
                capture: true
            });
            const scanForBetterVideo = now => {
                if (now - lastScanTime < 90) return;
                lastScanTime = now;
                const viewMid = getViewMid();
                const curScrollTop = getScrollTop();
                const vids = findAllVideos(document).filter(v => v !== originVideo && isNavigableFeedVideo(v)).map(v => {
                    const r = v.getBoundingClientRect();
                    const cy = r.top + r.height / 2;
                    return {
                        v: v,
                        cy: cy,
                        absY: curScrollTop + cy
                    };
                }).filter(e => isDown ? e.absY > startOriginAbsY + 40 : e.absY < startOriginAbsY - 40).sort((a, b) => a.cy - b.cy);
                if (!vids.length) return;
                if (currentTarget && currentTarget.isConnected) {
                    const tr = currentTarget.getBoundingClientRect();
                    const targetCy = tr.top + tr.height / 2;
                    if (isDown) {
                        const closer = vids.find(e => e.v !== currentTarget && e.cy > viewMid + 10 && e.cy < targetCy - 40);
                        if (closer) currentTarget = closer.v;
                    } else {
                        const closerCandidates = vids.filter(e => e.v !== currentTarget && e.cy < viewMid - 10 && e.cy > targetCy + 40);
                        if (closerCandidates.length > 0) currentTarget = closerCandidates[closerCandidates.length - 1].v;
                    }
                } else {
                    if (isDown) {
                        const found = vids.find(e => e.cy > viewMid - 10);
                        if (found) {
                            currentTarget = found.v;
                            showFoundHUD(currentTarget);
                        }
                    } else {
                        const foundCandidates = vids.filter(e => e.cy < viewMid + 10);
                        if (foundCandidates.length > 0) {
                            currentTarget = foundCandidates[foundCandidates.length - 1].v;
                            showFoundHUD(currentTarget);
                        }
                    }
                }
            };
            const step = now => {
                if (activeFeedScroll !== state) return;
                if (now - startTime > maxDurationMs) {
                    if (currentTarget && currentTarget.isConnected) {
                        landOnVideo(currentTarget);
                    } else {
                        cancelActiveFeedScroll();
                        if (fallbackScrollY === null) showNotFoundHUD();
                    }
                    return;
                }
                scanForBetterVideo(now);
                const curY = getScrollTop();
                const viewH = scrollEl ? scrollEl.clientHeight : window.innerHeight;
                const viewMid = getViewMid();
                if (currentTarget && currentTarget.isConnected) {
                    const r = currentTarget.getBoundingClientRect();
                    const isCollapsed = r.width < 20 || r.height < 20;
                    const targetDelta = r.top + r.height / 2 - viewMid;
                    const isBehindDirection = isDown ? r.bottom < 0 || targetDelta < -120 : r.top > window.innerHeight || targetDelta > 120;
                    if (isCollapsed || isBehindDirection) {
                        currentTarget = null;
                    }
                }
                if (currentTarget && currentTarget.isConnected) {
                    const r = currentTarget.getBoundingClientRect();
                    const delta = r.top + r.height / 2 - viewMid;
                    if (Math.abs(delta) <= 5) {
                        landOnVideo(currentTarget);
                        return;
                    }
                    const move = Math.sign(delta) * Math.max(8, Math.min(85, Math.abs(delta) * .22));
                    scrollByY(move);
                } else if (fallbackScrollY !== null) {
                    const delta = fallbackScrollY - curY;
                    if (Math.abs(delta) <= 5) {
                        cancelActiveFeedScroll();
                        return;
                    }
                    const move = Math.sign(delta) * Math.max(8, Math.min(85, Math.abs(delta) * .22));
                    scrollByY(move);
                } else {
                    const glideStep = Math.max(18, Math.min(34, Math.round(viewH * .032)));
                    scrollByY(isDown ? glideStep : -glideStep);
                }
                const afterY = getScrollTop();
                if (Math.abs(afterY - lastScrollY) < 1) {
                    if (!stuckSince) stuckSince = now;
                    const maxStuckMs = currentTarget ? 140 : 800;
                    if (now - stuckSince >= maxStuckMs) {
                        if (currentTarget && currentTarget.isConnected) {
                            landOnVideo(currentTarget);
                        } else {
                            if (fallbackScrollY === null) {
                                const entry = {
                                    url: window.location.href,
                                    scrollHeight: getScrollHeight(scrollEl),
                                    scannedFromY: startScrollY,
                                    at: Date.now()
                                };
                                if (isDown) deadEndBottom = entry; else deadEndTop = entry;
                            }
                            cancelActiveFeedScroll();
                            if (fallbackScrollY === null) showNotFoundHUD();
                        }
                        return;
                    }
                } else {
                    stuckSince = 0;
                    lastScrollY = afterY;
                }
                state.rafId = requestAnimationFrame(step);
            };
            state.rafId = requestAnimationFrame(step);
        }
        function triggerUniversalPrevVideo(currentVideo, ctrl) {
            const host = (window.location.hostname || "").toLowerCase();
            const path = (window.location.pathname || "").toLowerCase();
            const isYouTube = host === "youtube.com" || host.endsWith(".youtube.com");
            if (isShortFormPlatform(currentVideo) || isAutoScrollShortsActiveForCurrentPage(ctrl)) {
                triggerUniversalShortFormNav("up", currentVideo, ctrl);
                return;
            }
            if (isYouTube && (path.startsWith("/watch") || document.querySelector("#movie_player"))) {
                const ytPrevBtn = document.querySelector(".ytp-prev-button") || document.querySelector("a.ytp-prev-button");
                if (ytPrevBtn && !ytPrevBtn.disabled && !(ytPrevBtn.hasAttribute && ytPrevBtn.hasAttribute("disabled")) && ytPrevBtn.getAttribute("aria-disabled") !== "true") {
                    ytPrevBtn.click();
                    showGlobalActionHUD("Previous Video", ctrl, {
                        spin: true,
                        reverse: true
                    });
                    return;
                }
                const ytPlayer = document.querySelector("#movie_player");
                if (ytPlayer) {
                    ytPlayer.dispatchEvent(new KeyboardEvent("keydown", {
                        key: "P",
                        code: "KeyP",
                        keyCode: 80,
                        which: 80,
                        shiftKey: true,
                        bubbles: true
                    }));
                    showGlobalActionHUD("Previous Video", ctrl, {
                        spin: true,
                        reverse: true
                    });
                    return;
                }
            }
            const isExtPagePrev = window.location.protocol === "chrome-extension:" || window.location.protocol === "moz-extension:";
            if (!isExtPagePrev && currentVideo && tryClickPlatformNavButton("prev", currentVideo, host)) {
                showGlobalActionHUD("Previous Video", ctrl, {
                    spin: true,
                    reverse: true
                });
                return;
            }
            const runVerticalFeedPrev = () => {
                const feedVideos = findAllVideos(document).filter(isNavigableFeedVideo).map(v => {
                    const r = v.getBoundingClientRect();
                    return {
                        v: v,
                        cy: r.top + r.height / 2,
                        top: r.top,
                        bottom: r.bottom
                    };
                }).sort((a, b) => a.cy - b.cy);
                const inFlightTarget = activeFeedScroll && typeof activeFeedScroll.getCurrentTarget === "function" ? activeFeedScroll.getCurrentTarget() : null;
                const scrollContainer = resolveFeedScrollContainer(currentVideo || inFlightTarget, feedVideos);
                const viewH = scrollContainer ? scrollContainer.clientHeight : window.innerHeight;
                const viewMid = scrollContainer ? (() => {
                    const sr = scrollContainer.getBoundingClientRect();
                    return sr.top + sr.height / 2;
                })() : viewH / 2;
                let curEntry = inFlightTarget ? feedVideos.find(e => e.v === inFlightTarget) : null;
                if (!curEntry) {
                    curEntry = currentVideo ? feedVideos.find(e => e.v === currentVideo) : null;
                    if (!curEntry || curEntry.bottom < 0 || curEntry.top > window.innerHeight) {
                        const visibleVideos = feedVideos.filter(e => e.bottom > 0 && e.top < window.innerHeight);
                        curEntry = visibleVideos.reduce((best, item) => !best || Math.abs(item.cy - viewMid) < Math.abs(best.cy - viewMid) ? item : best, null);
                    }
                }
                const refY = curEntry ? curEntry.cy : viewMid;
                const prevCandidates = feedVideos.filter(e => e.v !== (curEntry && curEntry.v) && e.cy < refY - 40);
                const prevEntry = prevCandidates.length > 0 ? prevCandidates[prevCandidates.length - 1] : null;
                if (prevEntry) {
                    if (feedNavHistory.length > 0 && derefHistoryVideo(feedNavHistory[feedNavHistory.length - 1]) === prevEntry.v) {
                        feedNavHistory.pop();
                    }
                    if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
                    startFeedVideoScroll({
                        direction: "up",
                        originVideo: curEntry && curEntry.v || null,
                        targetVideo: prevEntry.v,
                        ctrl: ctrl,
                        scrollContainer: scrollContainer
                    });
                    return;
                }
                const curScrollY = scrollContainer ? scrollContainer.scrollTop : window.scrollY || window.pageYOffset || 0;
                while (feedNavHistory.length > 0) {
                    const prevHist = feedNavHistory.pop();
                    const histVid = derefHistoryVideo(prevHist);
                    const hasMountedHist = !!(histVid && histVid.isConnected && histVid.offsetHeight > 40);
                    if (hasMountedHist) {
                        const hr = histVid.getBoundingClientRect();
                        const hCy = hr.top + hr.height / 2;
                        if (hCy >= refY - 40) continue;
                    } else if (prevHist.scrollY >= curScrollY - 40) {
                        continue;
                    }
                    if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
                    if (!hasMountedHist) {
                        showGlobalActionHUD("Previous Video", ctrl, {
                            spin: true,
                            reverse: true
                        });
                    }
                    startFeedVideoScroll({
                        direction: "up",
                        originVideo: curEntry && curEntry.v || null,
                        targetVideo: hasMountedHist ? histVid : null,
                        ctrl: ctrl,
                        fallbackScrollY: hasMountedHist ? null : Math.max(0, prevHist.scrollY),
                        scrollContainer: scrollContainer
                    });
                    return;
                }
                const curScrollHeight = getScrollHeight(scrollContainer);
                const isKnownDeadEndTop = !!(deadEndTop && Date.now() - deadEndTop.at < 15e3 && deadEndTop.url === window.location.href && Math.abs(deadEndTop.scrollHeight - curScrollHeight) <= 40 && curScrollY <= deadEndTop.scannedFromY + 80);
                if (!isKnownDeadEndTop && (!ctx.currentConfig || ctx.currentConfig.feedAutoScanScroll !== false) && curScrollY > 30) {
                    deadEndTop = null;
                    if (curEntry && curEntry.v && !curEntry.v.paused) curEntry.v.pause();
                    startFeedVideoScroll({
                        direction: "up",
                        originVideo: curEntry && curEntry.v || null,
                        targetVideo: null,
                        ctrl: ctrl,
                        scrollContainer: scrollContainer
                    });
                    return;
                }
                showGlobalActionHUD("No Previous Video", ctrl);
            };
            if (getFullscreenEl() || getActiveForcedFsCtrl(ctrl)) {
                const hasOtherVideo = findAllVideos(document).some(v => v !== currentVideo && isNavigableFeedVideo(v));
                const sc = findScrollableAncestor(currentVideo);
                const curScrollY = sc ? sc.scrollTop : window.scrollY || window.pageYOffset || 0;
                const canScroll = curScrollY > 30 || (sc ? sc.scrollHeight - sc.clientHeight > 120 : (document.documentElement ? document.documentElement.scrollHeight : 0) - window.innerHeight > 120);
                if (hasOtherVideo || feedNavHistory.length > 0 || canScroll) {
                    exitFullscreenThen(runVerticalFeedPrev, ctrl);
                    return;
                }
                showGlobalActionHUD("No Previous Video", ctrl);
                return;
            }
            runVerticalFeedPrev();
        }
        return {
            triggerUniversalShortFormNav: triggerUniversalShortFormNav,
            triggerUniversalNextVideo: triggerUniversalNextVideo,
            triggerUniversalPrevVideo: triggerUniversalPrevVideo,
            cancelActiveFeedScroll: cancelActiveFeedScroll
        };
    };
})();
