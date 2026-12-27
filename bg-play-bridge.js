(() => {
    "use strict";
    if (globalThis.__GVC_BG_BRIDGE__) return;
    const targetOrigin = window.location && window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
    let channel = null;
    let connected = false;
    let initSent = false;
    let initSentAt = 0;
    let retryTimer = null;
    let retryAttempts = 0;
    const MAX_RETRIES = 25;
    let handshakeNonce = null;
    let adopted = false;
    let adoptedHandler = null;
    let earlyEnabled = null;
    const queuedMessages = [];
    function normalizeHost(raw) {
        if (!raw || typeof raw !== "string") return "";
        return raw.trim().toLowerCase().replace(/^www\./, "");
    }
    function isHostExcluded(excludedList) {
        if (!Array.isArray(excludedList) || excludedList.length === 0) return false;
        let host = "";
        try {
            host = window.location.protocol === "file:" ? "local_file" : normalizeHost(window.location.hostname);
        } catch (_) {
            return false;
        }
        if (!host) return false;
        for (const rawEntry of excludedList) {
            const entry = normalizeHost(rawEntry);
            if (!entry) continue;
            if (host === entry || host.endsWith("." + entry)) return true;
        }
        return false;
    }
    function applyEarlyStateIfReady() {
        if (adopted || !connected || earlyEnabled === null) return;
        try {
            if (channel && channel.port1) {
                channel.port1.postMessage({
                    enabled: earlyEnabled
                });
            }
        } catch (_) {}
    }
    function readEarlyBgPlayPref() {
        try {
            if (typeof chrome === "undefined" || !chrome.storage) return;
            const resolveFrom = (localData, syncData) => {
                if (adopted) return;
                const syncCfg = syncData && syncData.config && typeof syncData.config === "object" ? syncData.config : {};
                const localCfg = localData && localData.config && typeof localData.config === "object" ? localData.config : {};
                const merged = Object.assign({}, syncCfg, localCfg);
                const enabledPref = merged.backgroundPlay !== false;
                const excluded = isHostExcluded(merged.excludedDomains);
                earlyEnabled = enabledPref && !excluded;
                applyEarlyStateIfReady();
            };
            let localDone = false;
            let syncDone = false;
            let localRes = null;
            let syncRes = null;
            const maybeFinish = () => {
                if (localDone && syncDone) resolveFrom(localRes, syncRes);
            };
            if (chrome.storage.local && typeof chrome.storage.local.get === "function") {
                chrome.storage.local.get("config", res => {
                    localRes = !chrome.runtime || !chrome.runtime.lastError ? res : null;
                    localDone = true;
                    maybeFinish();
                });
            } else {
                localDone = true;
            }
            if (chrome.storage.sync && typeof chrome.storage.sync.get === "function") {
                chrome.storage.sync.get("config", res => {
                    syncRes = !chrome.runtime || !chrome.runtime.lastError ? res : null;
                    syncDone = true;
                    maybeFinish();
                });
            } else {
                syncDone = true;
            }
            maybeFinish();
        } catch (_) {}
    }
    function stopRetryTimer() {
        if (retryTimer) {
            clearInterval(retryTimer);
            retryTimer = null;
        }
    }
    function attemptConnect() {
        if (connected || adopted) return;
        if (initSent && Date.now() - initSentAt < 400) return;
        try {
            if (typeof MessageChannel === "undefined") return;
            if (!handshakeNonce) {
                try {
                    window.dispatchEvent(new Event("__gvc_bg_req__"));
                    if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.gvcBgNonce) {
                        handshakeNonce = document.documentElement.dataset.gvcBgNonce;
                        delete document.documentElement.dataset.gvcBgNonce;
                    }
                } catch (_) {}
            }
            if (!handshakeNonce) return;
            if (channel && channel.port1) {
                try {
                    channel.port1.close();
                } catch (_) {}
            }
            const nextChannel = new MessageChannel;
            channel = nextChannel;
            nextChannel.port1.onmessage = msgEvt => {
                if (!msgEvt || !msgEvt.data) return;
                if (msgEvt.data.type === "GVC_BG_PLAY_ACK") {
                    if (handshakeNonce && msgEvt.data.nonce !== handshakeNonce) return;
                    connected = true;
                    stopRetryTimer();
                    try {
                        window.removeEventListener("message", onReadyMessage, true);
                    } catch (_) {}
                    if (adopted && typeof adoptedHandler === "function") {
                        adoptedHandler(msgEvt);
                    } else {
                        applyEarlyStateIfReady();
                    }
                    return;
                }
                if (!connected) return;
                if (adopted && typeof adoptedHandler === "function") {
                    adoptedHandler(msgEvt);
                } else if (queuedMessages.length < 16) {
                    queuedMessages.push(msgEvt);
                }
            };
            initSent = true;
            initSentAt = Date.now();
            window.postMessage({
                type: "GVC_BG_PLAY_INIT",
                nonce: handshakeNonce
            }, targetOrigin, [ nextChannel.port2 ]);
        } catch (_) {
            initSent = false;
        }
    }
    const onReadyMessage = e => {
        if (targetOrigin !== "*" && e.origin !== targetOrigin) return;
        if (e.source === window && e.data && e.data.type === "GVC_BG_PLAY_READY") {
            if (!connected) {
                retryAttempts = 0;
                initSent = false;
                attemptConnect();
            }
        }
    };
    window.addEventListener("message", onReadyMessage, true);
    attemptConnect();
    if (!connected && !retryTimer) {
        retryTimer = setInterval(() => {
            if (connected || retryAttempts >= MAX_RETRIES) {
                stopRetryTimer();
                if (!connected) {
                    try {
                        window.removeEventListener("message", onReadyMessage, true);
                    } catch (_) {}
                }
                return;
            }
            retryAttempts++;
            attemptConnect();
        }, 100);
    }
    readEarlyBgPlayPref();
    globalThis.__GVC_BG_BRIDGE__ = {
        getChannel: () => channel,
        isConnected: () => connected,
        adopt(onMessage) {
            adopted = true;
            adoptedHandler = onMessage;
            stopRetryTimer();
            try {
                window.removeEventListener("message", onReadyMessage, true);
            } catch (_) {}
            if (channel && channel.port1 && typeof onMessage === "function") {
                while (queuedMessages.length > 0) {
                    const evt = queuedMessages.shift();
                    try {
                        onMessage(evt);
                    } catch (_) {}
                }
            }
            return {
                channel: channel,
                connected: connected,
                handshakeNonce: handshakeNonce
            };
        },
        teardown() {
            adopted = true;
            adoptedHandler = null;
            queuedMessages.length = 0;
            stopRetryTimer();
            try {
                window.removeEventListener("message", onReadyMessage, true);
            } catch (_) {}
            channel = null;
            connected = false;
            initSent = false;
            try {
                delete globalThis.__GVC_BG_BRIDGE__;
            } catch (_) {
                globalThis.__GVC_BG_BRIDGE__ = null;
            }
        }
    };
})();
