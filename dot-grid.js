(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    if (document.getElementById("gvcDotGridCanvas")) return;
    const isPopup = !!document.querySelector(".popup-container") || window.innerWidth <= 420;
    const reducedMotionQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let reducedMotion = !!(reducedMotionQuery && reducedMotionQuery.matches);
    const CFG = isPopup ? {
        spacing: 13,
        baseRadius: 1.15,
        maxRadius: 1.85,
        hoverRadius: 56,
        repelStrength: 2.4,
        spring: .14,
        damping: .78,
        darkBaseAlpha: .24,
        lightBaseAlpha: .3,
        darkPeakAlpha: .88,
        lightPeakAlpha: .82
    } : {
        spacing: 22,
        baseRadius: 1.35,
        maxRadius: 2.3,
        hoverRadius: 105,
        repelStrength: 4.5,
        spring: .12,
        damping: .8,
        darkBaseAlpha: .22,
        lightBaseAlpha: .28,
        darkPeakAlpha: .88,
        lightPeakAlpha: .82
    };
    const canvas = document.createElement("canvas");
    canvas.id = "gvcDotGridCanvas";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;display:block;";
    document.body.prepend(canvas);
    const ctx = canvas.getContext("2d", {
        alpha: true
    });
    if (!ctx) return;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let dots = [];
    let primaryRGB = [ 56, 189, 248 ];
    let secondaryRGB = [ 168, 85, 247 ];
    let isLight = false;
    const pointer = {
        x: -9999,
        y: -9999,
        active: false
    };
    const roguePointer = {
        x: -9999,
        y: -9999,
        active: false,
        angry: false
    };
    const shockwaves = [];
    let rafId = 0;
    function parseColorToRGB(str, fallback) {
        if (!str || typeof str !== "string") return fallback;
        const s = str.trim();
        if (s.startsWith("#")) {
            let hex = s.slice(1);
            if (hex.length === 3) {
                hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
            }
            if (hex.length >= 6) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return [ r, g, b ];
            }
        }
        const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
        if (m) {
            return [ Math.round(Number(m[1])), Math.round(Number(m[2])), Math.round(Number(m[3])) ];
        }
        return fallback;
    }
    function readThemeColors() {
        const rootStyle = getComputedStyle(document.documentElement);
        isLight = document.documentElement.getAttribute("data-theme") === "light";
        const pStr = rootStyle.getPropertyValue("--theme-active-color") || rootStyle.getPropertyValue("--accent-cyan");
        const sStr = rootStyle.getPropertyValue("--theme-state-color") || rootStyle.getPropertyValue("--accent-indigo");
        primaryRGB = parseColorToRGB(pStr, isLight ? [ 2, 132, 199 ] : [ 56, 189, 248 ]);
        secondaryRGB = parseColorToRGB(sStr, isLight ? [ 79, 70, 229 ] : [ 168, 85, 247 ]);
    }
    function getViewportSize() {
        const rect = canvas.getBoundingClientRect();
        const w = Math.round(rect.width) || window.innerWidth || 0;
        const h = Math.round(rect.height) || window.innerHeight || 0;
        return {
            w: w,
            h: h,
            nextDpr: Math.min(window.devicePixelRatio || 1, 2)
        };
    }
    function buildGrid() {
        const {w: w, h: h, nextDpr: nextDpr} = getViewportSize();
        if (w < 1 || h < 1) return;
        dpr = nextDpr;
        width = w;
        height = h;
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const sp = CFG.spacing;
        cols = Math.ceil(width / sp) + 2;
        rows = Math.ceil(height / sp) + 2;
        const offsetX = (width - (cols - 1) * sp) * .5;
        const offsetY = (height - (rows - 1) * sp) * .5;
        dots = new Array(cols * rows);
        let idx = 0;
        for (let r = 0; r < rows; r++) {
            const y = offsetY + r * sp;
            for (let c = 0; c < cols; c++) {
                dots[idx++] = {
                    bx: offsetX + c * sp,
                    by: y,
                    ox: 0,
                    oy: 0,
                    vx: 0,
                    vy: 0,
                    glow: 0
                };
            }
        }
    }
    function scheduleFrame() {
        if (!rafId) {
            rafId = requestAnimationFrame(tick);
        }
    }
    function tick() {
        rafId = 0;
        const {w: w, h: h, nextDpr: nextDpr} = getViewportSize();
        if (w < 1 || h < 1) return;
        if (w !== width || h !== height || nextDpr !== dpr || dots.length === 0) {
            buildGrid();
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        const maxDisp = CFG.spacing * .45;
        const hr = CFG.hoverRadius;
        const hrSq = hr * hr;
        const baseA = isLight ? CFG.lightBaseAlpha : CFG.darkBaseAlpha;
        const peakA = isLight ? CFG.lightPeakAlpha : CFG.darkPeakAlpha;
        const [pr, pg, pb] = roguePointer.angry ? [ 239, 68, 68 ] : primaryRGB;
        const [sr, sg, sb] = roguePointer.angry ? [ 248, 113, 113 ] : secondaryRGB;
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.radius += isPopup ? 5.5 : 8.5;
            sw.strength *= .92;
            if (sw.strength < .03 || sw.radius > sw.maxRadius) {
                shockwaves.splice(i, 1);
            }
        }
        let needsMoreFrames = shockwaves.length > 0;
        ctx.fillStyle = `rgba(${pr},${pg},${pb},${baseA})`;
        ctx.beginPath();
        const activeDots = [];
        for (let i = 0; i < dots.length; i++) {
            const d = dots[i];
            const baseY = d.by;
            let targetGlow = 0;
            let fx = 0;
            let fy = 0;
            if (!reducedMotion && pointer.active) {
                const dx = d.bx - pointer.x;
                const dy = baseY - pointer.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < hrSq) {
                    const dist = Math.sqrt(distSq) || .001;
                    const t = 1 - dist / hr;
                    const ease = t * t * (3 - 2 * t);
                    targetGlow = ease;
                    const push = ease * CFG.repelStrength;
                    fx += dx / dist * push;
                    fy += dy / dist * push;
                }
            }
            if (!reducedMotion && roguePointer.active) {
                const dx = d.bx - roguePointer.x;
                const dy = baseY - roguePointer.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < hrSq) {
                    const dist = Math.sqrt(distSq) || .001;
                    const t = 1 - dist / hr;
                    const ease = t * t * (3 - 2 * t);
                    targetGlow = Math.max(targetGlow, ease);
                    const push = ease * CFG.repelStrength;
                    fx += dx / dist * push;
                    fy += dy / dist * push;
                }
            }
            if (!reducedMotion && shockwaves.length > 0) {
                for (let s = 0; s < shockwaves.length; s++) {
                    const sw = shockwaves[s];
                    const dx = d.bx - sw.x;
                    const dy = baseY - sw.y;
                    const dist = Math.sqrt(dx * dx + dy * dy) || .001;
                    const band = Math.abs(dist - sw.radius);
                    const bandWidth = isPopup ? 24 : 38;
                    if (band < bandWidth) {
                        const wave = (1 - band / bandWidth) * sw.strength;
                        targetGlow = Math.min(1, targetGlow + wave * .85);
                        const push = wave * (isPopup ? 3 : 6);
                        fx += dx / dist * push;
                        fy += dy / dist * push;
                    }
                }
            }
            if (!reducedMotion) {
                d.vx = (d.vx + (fx - d.ox) * CFG.spring) * CFG.damping;
                d.vy = (d.vy + (fy - d.oy) * CFG.spring) * CFG.damping;
                d.ox = Math.max(-maxDisp, Math.min(maxDisp, d.ox + d.vx));
                d.oy = Math.max(-maxDisp, Math.min(maxDisp, d.oy + d.vy));
                d.glow += (targetGlow - d.glow) * (targetGlow > d.glow ? .24 : .11);
                if (Math.abs(d.ox) > .03 || Math.abs(d.oy) > .03 || Math.abs(d.vx) > .02 || Math.abs(d.vy) > .02 || d.glow > .01) {
                    needsMoreFrames = true;
                } else {
                    d.ox = 0;
                    d.oy = 0;
                    d.vx = 0;
                    d.vy = 0;
                    d.glow = 0;
                }
            }
            const x = d.bx + d.ox;
            const y = baseY + d.oy;
            if (!isPopup) {
                const edgeMargin = CFG.maxRadius + 2;
                if (x < edgeMargin || x > width - edgeMargin || y < edgeMargin || y > height - edgeMargin) {
                    continue;
                }
            }
            if (d.glow > .015) {
                activeDots.push(x, y, d.glow);
            } else {
                ctx.moveTo(x + CFG.baseRadius, y);
                ctx.arc(x, y, CFG.baseRadius, 0, Math.PI * 2);
            }
        }
        ctx.fill();
        for (let i = 0; i < activeDots.length; i += 3) {
            const x = activeDots[i];
            const y = activeDots[i + 1];
            const g = activeDots[i + 2];
            const r = Math.round(pr + (sr - pr) * g);
            const gr = Math.round(pg + (sg - pg) * g);
            const b = Math.round(pb + (sb - pb) * g);
            const a = baseA + (peakA - baseA) * g;
            const radius = CFG.baseRadius + (CFG.maxRadius - CFG.baseRadius) * g;
            ctx.fillStyle = `rgba(${r},${gr},${b},${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        if (needsMoreFrames) {
            scheduleFrame();
        }
    }
    window.addEventListener("pointermove", e => {
        if (reducedMotion) return;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        scheduleFrame();
    }, {
        passive: true
    });
    window.addEventListener("pointerleave", () => {
        if (reducedMotion) return;
        pointer.active = false;
        scheduleFrame();
    }, {
        passive: true
    });
    document.addEventListener("mouseleave", () => {
        if (reducedMotion) return;
        pointer.active = false;
        scheduleFrame();
    }, {
        passive: true
    });
    window.addEventListener("pointerdown", e => {
        if (reducedMotion || e.button !== 0) return;
        if (shockwaves.length >= 6) shockwaves.shift();
        shockwaves.push({
            x: e.clientX,
            y: e.clientY,
            radius: 4,
            maxRadius: isPopup ? 90 : 165,
            strength: 1
        });
        scheduleFrame();
    }, {
        passive: true
    });
    window.addEventListener("gvc-dot-grid-ripple", e => {
        if (reducedMotion || !e || !e.detail) return;
        const {x: x, y: y, maxRadius: maxRadius, strength: strength} = e.detail;
        if (typeof x !== "number" || typeof y !== "number") return;
        if (shockwaves.length >= 8) shockwaves.shift();
        shockwaves.push({
            x: x,
            y: y,
            radius: 4,
            maxRadius: maxRadius || (isPopup ? 90 : 165),
            strength: strength || 1
        });
        scheduleFrame();
    });
    window.addEventListener("gvc-dot-grid-rogue", e => {
        if (reducedMotion || !e || !e.detail) return;
        if (e.detail.active) {
            roguePointer.x = e.detail.x;
            roguePointer.y = e.detail.y;
            roguePointer.active = true;
            roguePointer.angry = !!e.detail.angry;
        } else {
            roguePointer.active = false;
            roguePointer.angry = false;
        }
        scheduleFrame();
    });
    function handleResize() {
        const {w: w, h: h, nextDpr: nextDpr} = getViewportSize();
        if (w < 1 || h < 1) return;
        if (w !== width || h !== height || nextDpr !== dpr) {
            buildGrid();
            scheduleFrame();
        }
    }
    if (typeof ResizeObserver === "function") {
        const ro = new ResizeObserver(handleResize);
        ro.observe(canvas);
    }
    window.addEventListener("resize", handleResize, {
        passive: true
    });
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            handleResize();
            scheduleFrame();
        }
    }, {
        passive: true
    });
    const themeObserver = new MutationObserver(() => {
        readThemeColors();
        scheduleFrame();
    });
    themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: [ "style", "data-theme", "class" ]
    });
    if (reducedMotionQuery) {
        const onReducedMotionChange = e => {
            reducedMotion = !!e.matches;
            if (reducedMotion) {
                pointer.active = false;
                roguePointer.active = false;
                roguePointer.angry = false;
                shockwaves.length = 0;
                for (let i = 0; i < dots.length; i++) {
                    const d = dots[i];
                    d.ox = 0;
                    d.oy = 0;
                    d.vx = 0;
                    d.vy = 0;
                    d.glow = 0;
                }
            }
            scheduleFrame();
        };
        if (typeof reducedMotionQuery.addEventListener === "function") {
            reducedMotionQuery.addEventListener("change", onReducedMotionChange);
        } else if (typeof reducedMotionQuery.addListener === "function") {
            reducedMotionQuery.addListener(onReducedMotionChange);
        }
    }
    readThemeColors();
    buildGrid();
    scheduleFrame();
})();
