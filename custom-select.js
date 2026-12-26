(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const SVG_NS = "http://www.w3.org/2000/svg";
    const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    const selectedIndexDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "selectedIndex");
    const disabledDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "disabled");
    let openMenuState = null;
    function makeChevronSvg() {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("width", "13");
        svg.setAttribute("height", "13");
        svg.setAttribute("fill", "none");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("class", "gvc-select-chevron-svg");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", "M4 6l4 4 4-4");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "1.8");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");
        svg.appendChild(path);
        return svg;
    }
    function makeCheckSvg() {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("width", "13");
        svg.setAttribute("height", "13");
        svg.setAttribute("fill", "none");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("class", "gvc-select-check-svg");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", "M3.2 8.4l3 3.1L12.8 4.8");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "2");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");
        svg.appendChild(path);
        return svg;
    }
    let selectUidCounter = 0;
    function closeOpenMenu(returnFocus = false) {
        if (!openMenuState) return;
        const st = openMenuState;
        openMenuState = null;
        st.trigger.setAttribute("aria-expanded", "false");
        st.trigger.removeAttribute("aria-controls");
        st.trigger.removeAttribute("aria-activedescendant");
        st.wrap.classList.remove("is-open");
        st.menu.classList.remove("is-open");
        const menuToRemove = st.menu;
        setTimeout(() => {
            try {
                if (menuToRemove && menuToRemove.parentNode && (!openMenuState || openMenuState.menu !== menuToRemove)) {
                    menuToRemove.remove();
                }
            } catch (_) {}
        }, 160);
        if (returnFocus && st.trigger && typeof st.trigger.focus === "function") {
            try {
                st.trigger.focus({
                    preventScroll: true
                });
            } catch (_) {}
        }
    }
    function enhanceSelect(selectEl) {
        if (!selectEl || selectEl.dataset.gvcSelectEnhanced === "1") return;
        if (!selectEl.parentNode) return;
        selectEl.dataset.gvcSelectEnhanced = "1";
        const isPopupSelect = selectEl.classList.contains("custom-select");
        const isLayoutSelect = selectEl.classList.contains("layout-select");
        const wrap = document.createElement("div");
        wrap.className = "gvc-select-wrap" + (isPopupSelect ? " gvc-select-compact" : "") + (isLayoutSelect ? " gvc-select-layout" : "");
        const trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "gvc-select-trigger";
        trigger.setAttribute("role", "combobox");
        trigger.setAttribute("aria-haspopup", "listbox");
        trigger.setAttribute("aria-expanded", "false");
        const ariaLabel = selectEl.getAttribute("aria-label");
        if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);
        if (selectEl.id) {
            trigger.id = `${selectEl.id}-trigger`;
            const associatedLabels = selectEl.labels && selectEl.labels.length ? Array.from(selectEl.labels) : Array.from(document.querySelectorAll("label[for]")).filter(l => l.htmlFor === selectEl.id);
            associatedLabels.forEach(lbl => {
                lbl.htmlFor = trigger.id;
            });
        }
        const labelSpan = document.createElement("span");
        labelSpan.className = "gvc-select-label";
        const chevronSpan = document.createElement("span");
        chevronSpan.className = "gvc-select-chevron";
        chevronSpan.appendChild(makeChevronSvg());
        trigger.append(labelSpan, chevronSpan);
        selectEl.parentNode.insertBefore(wrap, selectEl);
        wrap.appendChild(selectEl);
        wrap.appendChild(trigger);
        selectEl.classList.add("gvc-native-select");
        selectEl.tabIndex = -1;
        selectEl.setAttribute("aria-hidden", "true");
        const syncTrigger = () => {
            const idx = selectEl.selectedIndex;
            const opt = idx >= 0 && selectEl.options[idx] ? selectEl.options[idx] : selectEl.options[0];
            labelSpan.textContent = opt ? opt.textContent.trim() : "";
            const isDisabled = !!selectEl.disabled;
            trigger.disabled = isDisabled;
            wrap.classList.toggle("is-disabled", isDisabled);
        };
        if (valueDesc && valueDesc.get && valueDesc.set) {
            Object.defineProperty(selectEl, "value", {
                configurable: true,
                get() {
                    return valueDesc.get.call(this);
                },
                set(v) {
                    valueDesc.set.call(this, v);
                    syncTrigger();
                }
            });
        }
        if (selectedIndexDesc && selectedIndexDesc.get && selectedIndexDesc.set) {
            Object.defineProperty(selectEl, "selectedIndex", {
                configurable: true,
                get() {
                    return selectedIndexDesc.get.call(this);
                },
                set(v) {
                    selectedIndexDesc.set.call(this, v);
                    syncTrigger();
                }
            });
        }
        if (disabledDesc && disabledDesc.get && disabledDesc.set) {
            Object.defineProperty(selectEl, "disabled", {
                configurable: true,
                get() {
                    return disabledDesc.get.call(this);
                },
                set(v) {
                    disabledDesc.set.call(this, v);
                    syncTrigger();
                }
            });
        }
        selectEl.addEventListener("change", syncTrigger);
        const obs = new MutationObserver(syncTrigger);
        obs.observe(selectEl, {
            attributes: true,
            childList: true,
            subtree: true
        });
        const openMenu = () => {
            if (selectEl.disabled) return;
            if (openMenuState && openMenuState.select === selectEl) {
                closeOpenMenu(false);
                return;
            }
            closeOpenMenu(false);
            const listboxId = `gvc-listbox-${++selectUidCounter}`;
            const menu = document.createElement("div");
            menu.id = listboxId;
            menu.className = "gvc-select-menu" + (isPopupSelect ? " gvc-select-menu-compact" : "");
            menu.setAttribute("role", "listbox");
            if (ariaLabel) menu.setAttribute("aria-label", ariaLabel);
            trigger.setAttribute("aria-controls", listboxId);
            const optionButtons = [];
            let activeIdx = 0;
            for (let i = 0; i < selectEl.options.length; i++) {
                const opt = selectEl.options[i];
                if (!opt || opt.hidden) continue;
                const btn = document.createElement("button");
                btn.type = "button";
                btn.tabIndex = -1;
                btn.id = `${listboxId}-opt-${optionButtons.length}`;
                btn.className = "gvc-select-option";
                btn.setAttribute("role", "option");
                btn.dataset.value = opt.value;
                const isSelected = i === selectEl.selectedIndex;
                btn.setAttribute("aria-selected", isSelected ? "true" : "false");
                if (isSelected) {
                    btn.classList.add("is-selected");
                    activeIdx = optionButtons.length;
                }
                if (opt.disabled) {
                    btn.disabled = true;
                    btn.classList.add("is-disabled");
                }
                const textEl = document.createElement("span");
                textEl.className = "gvc-select-option-label";
                textEl.textContent = opt.textContent.trim();
                const checkWrap = document.createElement("span");
                checkWrap.className = "gvc-select-check";
                if (isSelected) checkWrap.appendChild(makeCheckSvg());
                btn.append(textEl, checkWrap);
                btn.addEventListener("mousedown", e => {
                    e.preventDefault();
                });
                btn.addEventListener("click", e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (opt.disabled) return;
                    const changed = selectEl.value !== opt.value;
                    selectEl.value = opt.value;
                    syncTrigger();
                    closeOpenMenu(true);
                    if (changed) {
                        selectEl.dispatchEvent(new Event("input", {
                            bubbles: true
                        }));
                        selectEl.dispatchEvent(new Event("change", {
                            bubbles: true
                        }));
                    }
                });
                btn.addEventListener("pointerenter", () => {
                    optionButtons.forEach(b => b.classList.remove("is-focused"));
                    btn.classList.add("is-focused");
                    activeIdx = optionButtons.indexOf(btn);
                    if (btn.id) trigger.setAttribute("aria-activedescendant", btn.id);
                });
                menu.appendChild(btn);
                optionButtons.push(btn);
            }
            if (optionButtons.length === 0) return;
            const activeOpt = optionButtons[activeIdx];
            if (activeOpt && activeOpt.id) {
                trigger.setAttribute("aria-activedescendant", activeOpt.id);
            }
            document.body.appendChild(menu);
            const rect = trigger.getBoundingClientRect();
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const minW = Math.max(rect.width, isPopupSelect ? 132 : 168);
            menu.style.minWidth = `${Math.round(minW)}px`;
            const mRect = menu.getBoundingClientRect();
            const menuH = Math.min(mRect.height || 220, 260);
            const menuW = Math.max(mRect.width || minW, minW);
            const spaceBelow = vh - rect.bottom - 8;
            const spaceAbove = rect.top - 8;
            const flipUp = spaceBelow < menuH && spaceAbove > spaceBelow;
            let left = rect.left;
            if (left + menuW > vw - 8) {
                left = Math.max(8, rect.right - menuW);
            }
            left = Math.max(8, Math.min(vw - menuW - 8, left));
            const top = flipUp ? Math.max(8, rect.top - menuH - 6) : Math.min(vh - menuH - 8, rect.bottom + 6);
            menu.style.left = `${Math.round(left)}px`;
            menu.style.top = `${Math.round(top)}px`;
            if (flipUp) menu.classList.add("is-flipped");
            trigger.setAttribute("aria-expanded", "true");
            wrap.classList.add("is-open");
            const st = {
                select: selectEl,
                wrap: wrap,
                trigger: trigger,
                menu: menu,
                optionButtons: optionButtons,
                get activeIdx() {
                    return activeIdx;
                },
                set activeIdx(v) {
                    activeIdx = v;
                }
            };
            openMenuState = st;
            if (optionButtons[activeIdx]) {
                optionButtons[activeIdx].classList.add("is-focused");
            }
            requestAnimationFrame(() => {
                if (openMenuState === st) {
                    menu.classList.add("is-open");
                    if (optionButtons[activeIdx] && typeof optionButtons[activeIdx].scrollIntoView === "function") {
                        optionButtons[activeIdx].scrollIntoView({
                            block: "nearest"
                        });
                    }
                }
            });
        };
        trigger.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
            openMenu();
        });
        trigger.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                e.stopPropagation();
                if (!openMenuState || openMenuState.select !== selectEl) {
                    openMenu();
                }
            }
        });
        syncTrigger();
    }
    document.addEventListener("keydown", e => {
        if (!openMenuState) return;
        const st = openMenuState;
        const btns = st.optionButtons.filter(b => !b.disabled);
        if (!btns.length) return;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeOpenMenu(true);
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
            e.preventDefault();
            e.stopPropagation();
            const curBtn = st.optionButtons[st.activeIdx];
            let pos = btns.indexOf(curBtn);
            if (e.key === "Home") pos = 0; else if (e.key === "End") pos = btns.length - 1; else pos = e.key === "ArrowDown" ? (pos + 1) % btns.length : (pos - 1 + btns.length) % btns.length;
            st.optionButtons.forEach(b => b.classList.remove("is-focused"));
            const nextBtn = btns[pos];
            nextBtn.classList.add("is-focused");
            st.activeIdx = st.optionButtons.indexOf(nextBtn);
            if (nextBtn.id) st.trigger.setAttribute("aria-activedescendant", nextBtn.id);
            nextBtn.scrollIntoView({
                block: "nearest"
            });
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            const targetBtn = st.optionButtons[st.activeIdx];
            if (targetBtn && !targetBtn.disabled) targetBtn.click();
        } else if (e.key === "Tab") {
            closeOpenMenu(false);
        }
    }, true);
    document.addEventListener("pointerdown", e => {
        if (!openMenuState) return;
        const t = e.target;
        if (openMenuState.menu.contains(t) || openMenuState.wrap.contains(t)) return;
        closeOpenMenu(false);
    }, true);
    window.addEventListener("scroll", e => {
        if (!openMenuState) return;
        if (e.target && openMenuState.menu.contains(e.target)) return;
        closeOpenMenu(false);
    }, {
        passive: true,
        capture: true
    });
    window.addEventListener("resize", () => closeOpenMenu(false), {
        passive: true
    });
    function initAll() {
        document.querySelectorAll("select").forEach(enhanceSelect);
    }
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initAll);
    } else {
        initAll();
    }
})();
