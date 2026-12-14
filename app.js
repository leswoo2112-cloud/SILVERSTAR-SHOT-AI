/* =========================================================
   SILVERSTAR SHOT AI
   VERSION 1.0
   MOBILE BASKETBALL SHOOTING ANALYSIS

   Developer : 이은성
========================================================= */

"use strict";

/* =========================================================
   01. BASIC UTILITIES
========================================================= */

const $ = (id) => document.getElementById(id);

const $$ = (selector, root = document) =>
    [...root.querySelectorAll(selector)];

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

const distance = (a, b) =>
    Math.hypot(a.x - b.x, a.y - b.y);

const lerp = (a, b, t) =>
    a + (b - a) * t;

const now = () => performance.now();

const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const sleep = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

const mean = (values) =>
    values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;

const safeNumber = (value, fallback = 0) =>
    Number.isFinite(Number(value))
        ? Number(value)
        : fallback;

const setText = (id, text) => {

    const element = $(id);

    if (element) {
        element.textContent = String(text);
    }

};

const visible = (id, show = true) => {

    const element = $(id);

    if (element) {
        element.hidden = !show;
    }

};

const checked = (id) =>
    Boolean($(id)?.checked);

const valueOf = (id) =>
    $(id)?.value ?? "";

const numberOf = (id, fallback = 0) =>
    safeNumber(valueOf(id), fallback);

function formatTime(ms) {

    const total = Math.max(0, Math.floor(ms / 1000));

    const hours = Math.floor(total / 3600);

    const minutes = Math.floor((total % 3600) / 60);

    const seconds = total % 60;

    const pad = (n) => String(n).padStart(2, "0");

    return hours > 0
        ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
        : `${pad(minutes)}:${pad(seconds)}`;

}

function formatDate(timestamp) {

    return new Date(timestamp).toLocaleString("ko-KR", {

        year: "numeric",

        month: "2-digit",

        day: "2-digit",

        hour: "2-digit",

        minute: "2-digit"

    });

}

function percentage(made, attempts) {

    return attempts
        ? Math.round((made / attempts) * 100)
        : null;

}

function downloadBlob(blob, filename) {

    if (!blob || !blob.size) {

        toast("저장할 데이터가 없습니다.", "warning");

        return;

    }

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");

    anchor.href = url;

    anchor.download = filename;

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);

}

function downloadCanvas(canvas, filename) {

    canvas.toBlob(blob => {

        if (blob) {

            downloadBlob(blob, filename);

        } else {

            toast("이미지 생성에 실패했습니다.", "error");

        }

    }, "image/png");

}

function icons() {

    try {

        window.lucide?.createIcons();

    } catch (error) {

        console.warn("아이콘 로딩 실패", error);

    }

}

/* =========================================================
   02. CONSTANTS
========================================================= */

const STORAGE = {

    settings: "silverstar_shot_ai_settings_v1",

    history: "silverstar_shot_ai_history_v1",

    recovery: "silverstar_shot_ai_recovery_v1",

    hoop: "silverstar_shot_ai_hoop_v1"

};

const MEDIAPIPE = {

    version: "0.10.14",

    module:
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm",

    wasm:
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",

    model(type) {

        const selected = ["lite", "full", "heavy"].includes(type)
            ? type
            : "full";

        return (
            "https://storage.googleapis.com/mediapipe-models/" +
            `pose_landmarker/pose_landmarker_${selected}/` +
            `float16/1/pose_landmarker_${selected}.task`
        );

    }

};

const COLORS = {

    cyan: "#00e5ff",

    blue: "#168cff",

    red: "#ff4059",

    green: "#32f585",

    yellow: "#ffdf38",

    orange: "#ff9800",

    white: "#ffffff"

};

const CONNECTIONS = [

    [11, 12],

    [11, 13],
    [13, 15],

    [15, 17],
    [15, 19],
    [15, 21],
    [17, 19],

    [12, 14],
    [14, 16],

    [16, 18],
    [16, 20],
    [16, 22],
    [18, 20],

    [11, 23],
    [12, 24],

    [23, 24],

    [23, 25],
    [25, 27],

    [27, 29],
    [29, 31],
    [27, 31],

    [24, 26],
    [26, 28],

    [28, 30],
    [30, 32],
    [28, 32]

];

const JOINTS = {

    Shoulder: {

        label: "어깨",

        left: [13, 11, 23],

        right: [14, 12, 24]

    },

    Elbow: {

        label: "팔꿈치",

        left: [11, 13, 15],

        right: [12, 14, 16]

    },

    Wrist: {

        label: "손목",

        left: [13, 15, 19],

        right: [14, 16, 20]

    },

    Hip: {

        label: "고관절",

        left: [11, 23, 25],

        right: [12, 24, 26]

    },

    Knee: {

        label: "무릎",

        left: [23, 25, 27],

        right: [24, 26, 28]

    },

    Ankle: {

        label: "발목",

        left: [25, 27, 31],

        right: [26, 28, 32]

    }

};

const MODE_NAMES = {

    free: "FREE",

    attempts: "SHOTS",

    makes: "MAKES",

    streak: "STREAK",

    time: "TIME"

};

const STREAK_NAMES = {

    3: "HOT",

    5: "ON FIRE",

    7: "UNSTOPPABLE",

    10: "LEGEND",

    15: "SUPERSTAR",

    20: "SILVERSTAR"

};

/* =========================================================
   03. APPLICATION STATE
========================================================= */

const video = $("cameraVideo");

const stage = $("cameraStage");

const overlayIds = [

    "trajectoryHistoryCanvas",

    "trajectoryCanvas",

    "hoopCanvas",

    "poseCanvas",

    "angleCanvas",

    "ballCanvas",

    "interactionCanvas"

];

const contexts = {};

const state = {

    stream: null,

    cameraReady: false,

    facing: "environment",

    frameRequest: 0,

    lastVideoTime: -1,

    width: 0,

    height: 0,

    dpr: 1,

    videoRect: null,

    poseModel: null,

    poseLoading: false,

    poseGeneration: 0,

    poseEnabled: true,

    lastPoseTime: 0,

    poseInterval: 50,

    poses: [],

    selectedPose: null,

    selectedCenter: null,

    previousLandmarks: null,

    lastPersonTime: 0,

    currentAngles: {},

    poseQuality: 0,

    ball: null,

    ballTrail: [],

    lastBallTime: 0,

    previousPixels: null,

    lastBallProcess: 0,

    ballInterval: 33,

    pastTrajectories: [],

    hoop: null,

    calibration: null,

    calibrationPoints: [],

    calibrationPreviousState: null,

    detector: {

        phase: "waiting",

        lastShot: -Infinity,

        entryTime: 0,

        crossed: false,

        crossingX: null,

        previous: null,

        points: [],

        releaseAngles: {}

    },

    session: null,

    running: false,

    paused: false,

    starting: false,

    selectedMode: "free",

    selectedLocation: null,

    temporaryLocation: null,

    redoStack: [],

    wakeLock: null,

    audioContext: null,

    recorder: null,

    recorderStream: null,

    recordingChunks: [],

    recordingBlob: null,

    recordedSessionId: null,

    recordingPromise: null,

    lastExportFrame: 0,

    viewedSession: null,

    feedbackTimeout: null,

    streakTimeout: null,

    countdownToken: 0,

    lastAutosave: 0,

    lastTimerUpdate: 0,

    lastFpsUpdate: 0,

    cameraFrames: 0,

    poseFrames: 0,

    cameraFPS: 0,

    poseFPS: 0,

    settingsSnapshot: null,

    replayURL: null,

    replayFrames: [],

    lastReplayFrame: 0,

    replayTimer: null,

    replayAnimation: 0,

    highlights: [],

    loadingToken: 0,

    latestErrorRetry: null,

    pendingCapture: null

};

const defaultSettings = {};

/* =========================================================
   04. STORAGE SYSTEM
========================================================= */

function readStorage(key, fallback = null) {

    try {

        const raw = localStorage.getItem(key);

        return raw === null
            ? fallback
            : JSON.parse(raw);

    } catch (error) {

        console.warn(error);

        return fallback;

    }

}

function writeStorage(key, value) {

    try {

        localStorage.setItem(key, JSON.stringify(value));

        return true;

    } catch (error) {

        console.error(error);

        return false;

    }

}

function removeStorage(key) {

    try {

        localStorage.removeItem(key);

    } catch (error) {

        console.warn(error);

    }

}

function getHistory() {

    const records = readStorage(STORAGE.history, []);

    return Array.isArray(records)
        ? records.filter(record =>
            record &&
            typeof record.id === "string" &&
            Array.isArray(record.shots)
        )
        : [];

}

function storeSession(record) {

    const history = getHistory();

    const index = history.findIndex(item =>
        item.id === record.id
    );

    if (index >= 0) {

        history[index] = record;

    } else {

        history.unshift(record);

    }

    const success = writeStorage(STORAGE.history, history);

    if (!success) {

        toast(
            "저장 공간이 부족합니다. 기록을 백업해주세요.",
            "error"
        );

        return false;

    }

    return true;

}

function saveRecovery() {

    if (!state.session || !state.running) return;

    const snapshot = {

        ...state.session,

        duration: sessionDuration()

    };

    writeStorage(STORAGE.recovery, snapshot);

}

function readSettings() {

    const settings = {};

    $$("input, select", $("settingsForm")).forEach(input => {

        if (!input.id) return;

        settings[input.id] =
            input.type === "checkbox"
                ? input.checked
                : input.value;

    });

    return settings;

}

function applySettings(settings) {

    for (const [id, value] of Object.entries(settings || {})) {

        const input = $(id);

        if (!input || !input.closest("#settingsForm")) continue;

        if (input.type === "checkbox") {

            input.checked = Boolean(value);

        } else {

            input.value = String(value);

        }

    }

    updateRangeOutputs();

    applyDisplaySettings();

}

function updateRangeOutputs() {

    $$("#settingsForm input[type='range']").forEach(input => {

        const output = $(`${input.id}Value`);

        if (!output) return;

        const percentFields = [

            "smoothingStrength",

            "ballSensitivity",

            "soundVolume"

        ];

        output.textContent =
            input.value +
            (percentFields.includes(input.id) ? "%" : "");

    });

}

function applyDisplaySettings() {

    visible("accuracyWidget", checked("showAccuracy"));

    visible("miniShotMap", checked("showShotMap"));

    visible("recentShots", checked("showRecentShots"));

    visible(
        "trackingStatus",
        checked("showTrackingStatus")
    );

    visible(
        "performanceIndicator",
        checked("showPerformance")
    );

    visible(
        "manualShotControls",
        checked("showManualControls")
    );

    visible(
        "jointAnglePanel",
        checked("showAnglePanel")
    );

    document.body.classList.toggle(
        "no-animations",
        !checked("enableAnimations")
    );

    video.classList.toggle(
        "mirrored",
        checked("mirrorCamera")
    );

    video.classList.toggle(
        "cover",
        valueOf("cameraFit") === "cover"
    );

    const toggles = [

        ["toggleSkeletonBtn", "showSkeleton"],

        ["toggleAngleBtn", "showAngles"],

        ["toggleTrajectoryBtn", "showTrajectory"]

    ];

    for (const [buttonId, settingId] of toggles) {

        const enabled = checked(settingId);

        $(buttonId).classList.toggle("active", enabled);

        $(buttonId).setAttribute(
            "aria-pressed",
            String(enabled)
        );

    }

    if (state.cameraReady) resizeStage();

}

async function updateStorageInfo() {

    try {

        const estimate =
            await navigator.storage?.estimate?.();

        if (!estimate) {

            setText("storageStatus", "확인 불가");

            return;

        }

        const used =
            (estimate.usage || 0) / 1024 / 1024;

        setText(
            "storageStatus",
            `${used.toFixed(1)} MB 사용`
        );

    } catch {

        setText("storageStatus", "확인 불가");

    }

}

/* =========================================================
   05. USER INTERFACE
========================================================= */

function toast(message, type = "info", duration = 2600) {

    const element = document.createElement("div");

    element.className = `toast ${type}`;

    element.setAttribute("role", "status");

    const icon = document.createElement("i");

    const iconNames = {

        success: "circle-check",

        warning: "triangle-alert",

        error: "circle-x",

        info: "info"

    };

    icon.dataset.lucide = iconNames[type] || "info";

    const text = document.createElement("span");

    text.textContent = message;

    element.append(icon, text);

    const dialog = document.querySelector("dialog[open]");

    if (dialog) {

        element.style.position = "absolute";

        element.style.left = "12px";

        element.style.right = "12px";

        element.style.bottom = "12px";

        element.style.zIndex = "100";

        dialog.appendChild(element);

    } else {

        $("toastContainer").appendChild(element);

    }

    icons();

    setTimeout(() => {

        element.classList.add("leaving");

        setTimeout(() => element.remove(), 260);

    }, duration);

}

function openDialog(id) {

    const dialog = $(id);

    if (!dialog || dialog.open) return;

    dialog.showModal();

}

function closeDialog(id) {

    const dialog = $(id);

    if (dialog?.open) dialog.close();

}

function closeAllDialogs() {

    $$("dialog[open]").forEach(dialog => dialog.close());

}

function confirmAction(title, message) {

    return new Promise(resolve => {

        const dialog = $("confirmDialog");

        setText("confirmTitle", title);

        setText("confirmMessage", message);

        dialog.returnValue = "cancel";

        dialog.addEventListener("close", () => {

            resolve(dialog.returnValue === "confirm");

        }, { once: true });

        dialog.showModal();

    });

}

function showError(message, error, retry = null) {

    console.error(message, error);

    visible("loadingOverlay", false);

    state.latestErrorRetry = retry;

    setText("errorMessage", message);

    setText(
        "errorDetails",
        error?.message || String(error || "")
    );

    visible("retryBtn", Boolean(retry));

    openDialog("errorDialog");

}

function loading(show, message = "") {

    visible("loadingOverlay", show);

    if (message) {

        setText("loadingMessage", message);

    }

}

function statusChip(name, status, message) {

    const chip = $(`${name}TrackingChip`);

    if (!chip) return;

    if (chip.dataset.status !== status) {

        chip.dataset.status = status;

    }

    const text = $(`${name}TrackingText`);

    if (text && text.textContent !== message) {

        text.textContent = message;

    }

}

let guidanceTimer = null;

function guidance(message, duration = 3000) {

    clearTimeout(guidanceTimer);

    setText("cameraGuidanceText", message);

    visible("cameraGuidance", true);

    if (duration > 0) {

        guidanceTimer = setTimeout(() => {

            visible("cameraGuidance", false);

        }, duration);

    }

}

function setState(name) {

    document.body.dataset.state = name;

}

function makeElement(tag, className, text = "") {

    const node = document.createElement(tag);

    node.className = className;

    node.textContent = text;

    return node;

}

/* =========================================================
   06. CAMERA SYSTEM
========================================================= */

async function startCamera() {

    if (state.starting) return;

    if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia
    ) {

        showError(

            "카메라 사용을 위해 HTTPS 주소에서 실행해주세요.",

            "Secure context or getUserMedia unavailable"

        );

        return;

    }

    state.starting = true;

    loading(true, "스마트폰 카메라를 연결하고 있습니다.");

    try {

        stopCameraTracks();

        const resolution = numberOf("cameraResolution", 1080);

        const frameRate = numberOf("cameraFrameRate", 30);

        const width =
            resolution === 2160
                ? 3840
                : resolution === 1080
                    ? 1920
                    : 1280;

        state.facing = valueOf("cameraFacing") || "environment";

        const device = valueOf("cameraDevice");

        const constraints = {

            width: { ideal: width },

            height: { ideal: resolution },

            frameRate: {

                ideal: frameRate,

                max: frameRate

            }

        };

        if (device) {

            constraints.deviceId = {

                exact: device

            };

        } else {

            constraints.facingMode = {

                ideal: state.facing

            };

        }

        let stream;

        try {

            stream =
                await navigator.mediaDevices.getUserMedia({

                    video: constraints,

                    audio: false

                });

        } catch (error) {

            if (error.name === "NotAllowedError") throw error;

            stream =
                await navigator.mediaDevices.getUserMedia({

                    video: {

                        facingMode: {

                            ideal: state.facing

                        }

                    },

                    audio: false

                });

        }

        state.stream = stream;

        video.srcObject = stream;

        await video.play();

        state.cameraReady = true;

        state.lastVideoTime = -1;

        const track = stream.getVideoTracks()[0];

        const actual = track.getSettings();

        setText(

            "cameraQualityLabel",

            `${actual.width || video.videoWidth}×` +
            `${actual.height || video.videoHeight}`

        );

        setText("cameraSystemStatus", "연결 완료");

        track.addEventListener("ended", () => {

            if (state.stream !== stream) return;

            if (state.running && !state.paused) {

                pauseSession();

            }

            state.cameraReady = false;

            saveRecovery();

            showError(
                "카메라 연결이 종료되었습니다.",
                "Camera track ended",
                startCamera
            );

        });

        visible("welcomeScreen", false);

        visible("cameraHUD", true);

        setState(
            state.running
                ? state.paused
                    ? "paused"
                    : "recording"
                : "ready"
        );

        applyDisplaySettings();

        resizeStage();

        await enumerateCameras();

        resetTracking();

        restoreHoop();

        drawCourt();

        updateScore();

        loading(false);

        requestWakeLock();

        startFrameLoop();

        if (checked("enablePose")) {

            initializePose();

        }

        if (!state.hoop) {

            guidance(
                "골대 아이콘을 눌러 림 위치를 설정해주세요.",
                5500
            );

        }

    } catch (error) {

        stopCameraTracks();

        const messages = {

            NotAllowedError:
                "브라우저에서 카메라 사용 권한을 허용해주세요.",

            NotFoundError:
                "사용 가능한 카메라를 찾지 못했습니다.",

            NotReadableError:
                "다른 앱에서 카메라를 사용 중일 수 있습니다.",

            OverconstrainedError:
                "지원하지 않는 카메라 설정입니다."

        };

        showError(

            messages[error.name] || "카메라 연결에 실패했습니다.",

            error,

            startCamera

        );

    } finally {

        state.starting = false;

        loading(false);

    }

}

function stopCameraTracks() {

    state.cameraReady = false;

    cancelAnimationFrame(state.frameRequest);

    if (state.stream) {

        state.stream.getTracks().forEach(track => track.stop());

    }

    state.stream = null;

    video.srcObject = null;

}

async function enumerateCameras() {

    try {

        const devices =
            await navigator.mediaDevices.enumerateDevices();

        const cameras =
            devices.filter(device => device.kind === "videoinput");

        const select = $("cameraDevice");

        const previous = select.value;

        select.replaceChildren();

        select.add(new Option("자동 선택", ""));

        cameras.forEach((camera, index) => {

            select.add(

                new Option(

                    camera.label || `카메라 ${index + 1}`,

                    camera.deviceId

                )

            );

        });

        if (cameras.some(camera => camera.deviceId === previous)) {

            select.value = previous;

        }

    } catch (error) {

        console.warn(error);

    }

}

async function switchCamera() {

    if (state.running) {

        toast(
            "카메라 전환은 훈련 종료 후 가능합니다.",
            "warning"
        );

        return;

    }

    $("cameraFacing").value =
        state.facing === "environment"
            ? "user"
            : "environment";

    $("cameraDevice").value = "";

    state.hoop = null;

    removeStorage(STORAGE.hoop);

    await startCamera();

}

async function exitCamera() {

    if (state.running) {

        const confirmed = await confirmAction(

            "카메라 종료",

            "현재 훈련을 종료하고 기록하시겠습니까?"

        );

        if (!confirmed) return;

        await finishSession(false);

        return;

    }

    closeAllDialogs();

    stopCameraTracks();

    releaseWakeLock();

    state.poseGeneration++;

    state.poseModel?.close?.();

    state.poseModel = null;

    state.poseLoading = false;

    resetTracking();

    visible("cameraHUD", false);

    visible("welcomeScreen", true);

    setState("idle");

}

async function requestWakeLock() {

    if (
        !checked("keepScreenAwake") ||
        !navigator.wakeLock ||
        document.hidden ||
        !state.cameraReady
    ) return;

    try {

        if (state.wakeLock && !state.wakeLock.released) return;

        state.wakeLock =
            await navigator.wakeLock.request("screen");

    } catch (error) {

        console.warn("화면 유지 기능 제한", error);

    }

}

async function releaseWakeLock() {

    try {

        await state.wakeLock?.release();

    } catch {

        // 이미 해제된 경우 무시
    }

    state.wakeLock = null;

}

async function toggleFullscreen() {

    try {

        if (document.fullscreenElement) {

            await document.exitFullscreen();

        } else if (
            document.documentElement.requestFullscreen
        ) {

            await document.documentElement.requestFullscreen();

        } else {

            toast(
                "이 기기에서는 브라우저 전체 화면이 제한됩니다.",
                "info"
            );

        }

    } catch (error) {

        toast("전체 화면 전환이 제한되었습니다.", "warning");

    }

}

/* =========================================================
   07. CANVAS COORDINATES
========================================================= */

function resizeStage() {

    const rect = stage.getBoundingClientRect();

    state.width = rect.width;

    state.height = rect.height;

    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (const id of overlayIds) {

        const canvas = $(id);

        canvas.width = Math.round(state.width * state.dpr);

        canvas.height = Math.round(state.height * state.dpr);

        const ctx = canvas.getContext("2d");

        ctx.setTransform(

            state.dpr,

            0,

            0,

            state.dpr,

            0,

            0

        );

        contexts[id] = ctx;

    }

    const vw = video.videoWidth || 1280;

    const vh = video.videoHeight || 720;

    const scale =
        valueOf("cameraFit") === "cover"
            ? Math.max(state.width / vw, state.height / vh)
            : Math.min(state.width / vw, state.height / vh);

    const width = vw * scale;

    const height = vh * scale;

    state.videoRect = {

        x: (state.width - width) / 2,

        y: (state.height - height) / 2,

        width,

        height

    };

    document.body.dataset.orientation =
        state.width > state.height
            ? "landscape"
            : "portrait";

    drawHoop();

    drawTrajectories();

    drawPose(state.selectedPose);

}

function toScreen(point) {

    const rect = state.videoRect;

    if (!rect) return { x: 0, y: 0 };

    const x = checked("mirrorCamera")
        ? 1 - point.x
        : point.x;

    return {

        x: rect.x + x * rect.width,

        y: rect.y + point.y * rect.height

    };

}

function toNormalized(x, y) {

    const rect = state.videoRect;

    if (!rect) return null;

    let nx = (x - rect.x) / rect.width;

    const ny = (y - rect.y) / rect.height;

    if (checked("mirrorCamera")) nx = 1 - nx;

    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) {

        return null;

    }

    return { x: nx, y: ny };

}

function clearCanvas(id) {

    contexts[id]?.clearRect(

        0,

        0,

        state.width,

        state.height

    );

}

function createCircle(ctx, x, y, radius, color) {

    ctx.beginPath();

    ctx.arc(x, y, radius, 0, Math.PI * 2);

    ctx.fillStyle = color;

    ctx.fill();

}

function createLine(ctx, a, b, color, width = 2) {

    ctx.beginPath();

    ctx.moveTo(a.x, a.y);

    ctx.lineTo(b.x, b.y);

    ctx.strokeStyle = color;

    ctx.lineWidth = width;

    ctx.lineCap = "round";

    ctx.stroke();

}

/* =========================================================
   08. MEDIAPIPE POSE AI
========================================================= */

async function initializePose() {

    if (!checked("enablePose")) return;

    const generation = ++state.poseGeneration;

    state.poseLoading = true;

    state.poseModel?.close?.();

    state.poseModel = null;

    statusChip("person", "searching", "AI 로딩 중");

    setText("poseSystemStatus", "모델 로딩 중");

    try {

        const {

            FilesetResolver,

            PoseLandmarker

        } = await import(MEDIAPIPE.module);

        const vision =
            await FilesetResolver.forVisionTasks(
                MEDIAPIPE.wasm
            );

        if (generation !== state.poseGeneration) return;

        const options = {

            baseOptions: {

                modelAssetPath:
                    MEDIAPIPE.model(valueOf("poseModelType")),

                delegate:
                    checked("preferGPU") ? "GPU" : "CPU"

            },

            runningMode: "VIDEO",

            numPoses: numberOf("maxPoseCount", 1),

            minPoseDetectionConfidence:
                numberOf("detectionConfidence", 0.6),

            minPosePresenceConfidence:
                numberOf("detectionConfidence", 0.6),

            minTrackingConfidence:
                numberOf("trackingConfidence", 0.6),

            outputSegmentationMasks: false

        };

        let model;

        try {

            model =
                await PoseLandmarker.createFromOptions(
                    vision,
                    options
                );

        } catch (gpuError) {

            if (options.baseOptions.delegate !== "GPU") {

                throw gpuError;

            }

            options.baseOptions.delegate = "CPU";

            model =
                await PoseLandmarker.createFromOptions(
                    vision,
                    options
                );

        }

        if (generation !== state.poseGeneration) {

            model.close();

            return;

        }

        state.poseModel = model;

        state.lastPoseTime = 0;

        state.poseInterval =
            valueOf("poseModelType") === "heavy"
                ? 80
                : 50;

        setText(

            "poseSystemStatus",

            `${options.baseOptions.delegate} 연결 완료`

        );

        statusChip("person", "searching", "선수 탐색");

        toast("AI 자세인식 준비 완료", "success");

    } catch (error) {

        if (generation !== state.poseGeneration) return;

        console.error("Pose initialization:", error);

        setText("poseSystemStatus", "모델 연결 실패");

        statusChip("person", "error", "AI 연결 실패");

        toast(

            "AI 모델을 불러오지 못했습니다. 인터넷 연결을 확인해주세요.",

            "error",

            4500

        );

    } finally {

        if (generation === state.poseGeneration) {

            state.poseLoading = false;

        }

    }

}

function landmarkValid(point) {

    if (!point) return false;

    return (

        Number.isFinite(point.x) &&

        Number.isFinite(point.y) &&

        (point.visibility ?? 1) >=
            numberOf("jointConfidence", 0.55) &&

        (point.presence ?? 1) >= 0.35

    );

}

function poseCenter(landmarks) {

    const points = [11, 12, 23, 24]

        .map(index => landmarks[index])

        .filter(landmarkValid);

    if (points.length < 2) return null;

    return {

        x: mean(points.map(p => p.x)),

        y: mean(points.map(p => p.y))

    };

}

function poseArea(landmarks) {

    const points = landmarks.filter(landmarkValid);

    if (points.length < 4) return 0;

    const xs = points.map(p => p.x);

    const ys = points.map(p => p.y);

    return (

        (Math.max(...xs) - Math.min(...xs)) *

        (Math.max(...ys) - Math.min(...ys))

    );

}

function selectPose(poses, timestamp) {

    const candidates = poses

        .map(landmarks => ({

            landmarks,

            center: poseCenter(landmarks),

            area: poseArea(landmarks)

        }))

        .filter(candidate => candidate.center);

    if (!candidates.length) return null;

    if (
        state.selectedCenter &&
        checked("lockPersonTracking")
    ) {

        candidates.sort((a, b) =>

            distance(a.center, state.selectedCenter) -

            distance(b.center, state.selectedCenter)

        );

        const closest = candidates[0];

        const diff =
            distance(closest.center, state.selectedCenter);

        if (diff < 0.26) return closest;

        if (
            timestamp - state.lastPersonTime < 1500 ||
            !checked("autoReacquire")
        ) {

            return null;

        }

    }

    if (
        valueOf("personSelectionMode") === "manual" &&
        !state.selectedCenter
    ) {

        return null;

    }

    candidates.sort((a, b) => {

        const center = { x: 0.5, y: 0.5 };

        const scoreA =
            a.area - distance(a.center, center) * 0.12;

        const scoreB =
            b.area - distance(b.center, center) * 0.12;

        return scoreB - scoreA;

    });

    return candidates[0];

}

function smoothPose(landmarks) {

    if (
        !checked("enableSmoothing") ||
        !state.previousLandmarks
    ) {

        state.previousLandmarks =
            landmarks.map(point => ({ ...point }));

        return state.previousLandmarks;

    }

    const strength =
        numberOf("smoothingStrength", 35) / 100;

    const filtered = landmarks.map((point, index) => {

        const previous = state.previousLandmarks[index];

        if (
            !previous ||
            !landmarkValid(previous) ||
            !landmarkValid(point)
        ) {

            return { ...point };

        }

        const movement = distance(point, previous);

        const alpha = clamp(

            1 - strength + movement * 3,

            0.15,

            1

        );

        return {

            ...point,

            x: lerp(previous.x, point.x, alpha),

            y: lerp(previous.y, point.y, alpha),

            z: lerp(previous.z || 0, point.z || 0, alpha)

        };

    });

    state.previousLandmarks = filtered;

    return filtered;

}

function processPose(timestamp) {

    if (
        !state.poseModel ||
        !checked("enablePose") ||
        video.readyState < 2
    ) return;

    if (
        timestamp - state.lastPoseTime <
        state.poseInterval
    ) return;

    state.lastPoseTime = timestamp;

    const started = now();

    try {

        const result =
            state.poseModel.detectForVideo(
                video,
                timestamp
            );

        state.poseFrames++;

        state.poses = result.landmarks || [];

        const candidate = selectPose(

            state.poses,

            timestamp

        );

        if (state.running && !state.paused) {

            state.session.poseFrames++;

        }

        if (!candidate) {

            if (timestamp - state.lastPersonTime > 300) {

                state.selectedPose = null;

                state.previousLandmarks = null;

                state.currentAngles = {};

                state.poseQuality = 0;

                clearCanvas("poseCanvas");

                clearCanvas("angleCanvas");

                updateAnglePanel({});

                statusChip(

                    "person",

                    "searching",

                    "선수 재탐색"

                );

            }

            return;

        }

        state.selectedCenter = candidate.center;

        state.lastPersonTime = timestamp;

        state.selectedPose =
            smoothPose(candidate.landmarks);

        const important = [

            11, 12, 13, 14, 15, 16,

            23, 24, 25, 26, 27, 28

        ];

        const confidence = important.map(index =>

            state.selectedPose[index]?.visibility ?? 0

        );

        state.poseQuality =
            Math.round((mean(confidence) || 0) * 100);

        setText(

            "poseConfidenceLabel",

            `${state.poseQuality}%`

        );

        $("poseQualityProgress").value = state.poseQuality;

        setText(

            "poseQualityText",

            `${state.poseQuality}% 인식 신뢰도`

        );

        statusChip(

            "person",

            "active",

            `선수 ${state.poseQuality}%`

        );

        state.currentAngles =
            calculateAngles(state.selectedPose);

        updateAnglePanel(state.currentAngles);

        drawPose(state.selectedPose);

        if (state.running && !state.paused) {

            if (state.poseQuality >= 55) {

                state.session.validPoseFrames++;

            }

            saveAngleStatistics(state.currentAngles);

        }

        if (checked("adaptivePerformance")) {

            const cost = now() - started;

            state.poseInterval = clamp(

                state.poseInterval * 0.9 +

                Math.max(33, cost * 1.3) * 0.1,

                33,

                180

            );

            document.body.classList.toggle(

                "low-performance",

                state.poseInterval > 100

            );

        }

    } catch (error) {

        console.error(error);

        state.poseModel?.close?.();

        state.poseModel = null;

        statusChip("person", "error", "AI 분석 오류");

        toast("자세인식이 중단되었습니다.", "error");

    }

}

/* =========================================================
   09. JOINT ANGLE CALCULATION
========================================================= */

function angleBetween(a, b, c) {

    if (![a, b, c].every(landmarkValid)) return null;

    const vw = video.videoWidth || 1;

    const vh = video.videoHeight || 1;

    const ax = (a.x - b.x) * vw;

    const ay = (a.y - b.y) * vh;

    const cx = (c.x - b.x) * vw;

    const cy = (c.y - b.y) * vh;

    const lenA = Math.hypot(ax, ay);

    const lenC = Math.hypot(cx, cy);

    if (lenA < 3 || lenC < 3) return null;

    const cosine = clamp(

        (ax * cx + ay * cy) / (lenA * lenC),

        -1,

        1

    );

    return Math.acos(cosine) * 180 / Math.PI;

}

function calculateAngles(landmarks) {

    const result = {};

    for (const [name, joint] of Object.entries(JOINTS)) {

        for (const side of ["left", "right"]) {

            const [a, b, c] = joint[side];

            result[`${side}${name}`] = angleBetween(

                landmarks[a],

                landmarks[b],

                landmarks[c]

            );

        }

    }

    if (

        [11, 12, 23, 24].every(index =>

            landmarkValid(landmarks[index])

        )

    ) {

        const sx =
            (landmarks[11].x + landmarks[12].x) / 2;

        const sy =
            (landmarks[11].y + landmarks[12].y) / 2;

        const hx =
            (landmarks[23].x + landmarks[24].x) / 2;

        const hy =
            (landmarks[23].y + landmarks[24].y) / 2;

        const dx = (sx - hx) * video.videoWidth;

        const dy = (hy - sy) * video.videoHeight;

        result.trunk =
            Math.atan2(Math.abs(dx), dy) * 180 / Math.PI;

    } else {

        result.trunk = null;

    }

    return result;

}

function updateAnglePanel(angles) {

    for (const name of Object.keys(JOINTS)) {

        for (const side of ["left", "right"]) {

            const key = `${side}${name}`;

            const angle = angles[key];

            setText(

                `${key}Angle`,

                Number.isFinite(angle)
                    ? `${Math.round(angle)}°`
                    : "--°"

            );

        }

    }

    setText(

        "trunkAngle",

        Number.isFinite(angles.trunk)
            ? `${Math.round(angles.trunk)}°`
            : "--°"

    );

}

function saveAngleStatistics(angles) {

    if (!state.session) return;

    const stats = state.session.angleStats;

    for (const [key, value] of Object.entries(angles)) {

        if (!Number.isFinite(value)) continue;

        if (!stats[key]) {

            stats[key] = {

                min: value,

                max: value,

                sum: 0,

                count: 0

            };

        }

        const entry = stats[key];

        entry.min = Math.min(entry.min, value);

        entry.max = Math.max(entry.max, value);

        entry.sum += value;

        entry.count++;

    }

}

/* =========================================================
   10. SKELETON RENDERING
========================================================= */

function drawPose(landmarks) {

    const ctx = contexts.poseCanvas;

    const angleCtx = contexts.angleCanvas;

    if (!ctx || !angleCtx) return;

    clearCanvas("poseCanvas");

    clearCanvas("angleCanvas");

    if (!landmarks || !checked("enablePose")) return;

    const lineWidth = numberOf("skeletonWidth", 3);

    const radius = numberOf("landmarkRadius", 5);

    const skeletonColor = valueOf("skeletonColor");

    const pointColor = valueOf("landmarkColor");

    const screenPoints = landmarks.map(toScreen);

    ctx.save();

    if (checked("showSkeleton")) {

        for (const [start, end] of CONNECTIONS) {

            if (

                !landmarkValid(landmarks[start]) ||

                !landmarkValid(landmarks[end])

            ) continue;

            let color = skeletonColor;

            if (checked("showSideColors")) {

                color =
                    start % 2 === 1
                        ? COLORS.blue
                        : COLORS.red;

                if (
                    (start === 11 && end === 12) ||
                    (start === 23 && end === 24)
                ) {

                    color = COLORS.white;

                }

            }

            createLine(

                ctx,

                screenPoints[start],

                screenPoints[end],

                "rgba(0,0,0,0.48)",

                lineWidth + 2

            );

            createLine(

                ctx,

                screenPoints[start],

                screenPoints[end],

                color,

                lineWidth

            );

        }

    }

    if (checked("showLandmarks")) {

        for (let index = 0; index < landmarks.length; index++) {

            if (!landmarkValid(landmarks[index])) continue;

            const point = screenPoints[index];

            const r = index < 11 ? radius * 0.48 : radius;

            createCircle(

                ctx,

                point.x,

                point.y,

                r + 1.6,

                skeletonColor

            );

            createCircle(

                ctx,

                point.x,

                point.y,

                r,

                pointColor

            );

        }

    }

    ctx.restore();

    if (!checked("showAngles")) return;

    let sides = ["left", "right"];

    const selectedSide = valueOf("jointSide");

    if (selectedSide === "visible") {

        const leftScore =
            [11,13,15,23,25,27].reduce(

                (sum, i) =>

                    sum + (landmarks[i]?.visibility || 0),

                0

            );

        const rightScore =
            [12,14,16,24,26,28].reduce(

                (sum, i) =>

                    sum + (landmarks[i]?.visibility || 0),

                0

            );

        sides = [

            leftScore >= rightScore ? "left" : "right"

        ];

    } else if (selectedSide !== "both") {

        sides = [selectedSide];

    }

    for (const [name, joint] of Object.entries(JOINTS)) {

        if (!checked(`angle${name}`)) continue;

        for (const side of sides) {

            const indices = joint[side];

            const angle =
                state.currentAngles[`${side}${name}`];

            if (!Number.isFinite(angle)) continue;

            drawAngleArc(

                angleCtx,

                screenPoints[indices[0]],

                screenPoints[indices[1]],

                screenPoints[indices[2]],

                angle,

                side

            );

        }

    }

    if (
        checked("angleTrunk") &&
        Number.isFinite(state.currentAngles.trunk)
    ) {

        const center = poseCenter(landmarks);

        if (center) {

            const point = toScreen(center);

            drawLabel(

                angleCtx,

                `상체 ${Math.round(state.currentAngles.trunk)}°`,

                point.x + 15,

                point.y,

                valueOf("angleColor")

            );

        }

    }

}

function drawAngleArc(ctx, a, b, c, angle, side) {

    const start = Math.atan2(a.y - b.y, a.x - b.x);

    const end = Math.atan2(c.y - b.y, c.x - b.x);

    let diff = end - start;

    while (diff > Math.PI) diff -= Math.PI * 2;

    while (diff < -Math.PI) diff += Math.PI * 2;

    const color = valueOf("angleColor") || COLORS.yellow;

    const radius = clamp(

        Math.min(distance(a, b), distance(b, c)) * 0.28,

        7,

        25

    );

    ctx.save();

    ctx.beginPath();

    ctx.arc(

        b.x,

        b.y,

        radius,

        start,

        start + diff,

        diff < 0

    );

    ctx.strokeStyle = color;

    ctx.lineWidth = 2;

    ctx.stroke();

    const offset = side === "left" ? -48 : 12;

    drawLabel(

        ctx,

        `${Math.round(angle)}°`,

        b.x + offset,

        b.y - 12,

        color

    );

    ctx.restore();

}

function drawLabel(ctx, text, x, y, color) {

    ctx.save();

    ctx.font = "700 13px sans-serif";

    const width = ctx.measureText(text).width + 12;

    x = clamp(x, 2, Math.max(2, state.width - width - 2));

    y = clamp(y, 18, Math.max(18, state.height - 7));

    ctx.fillStyle = "rgba(0,8,20,0.78)";

    ctx.fillRect(x, y - 15, width, 21);

    ctx.fillStyle = color;

    ctx.fillText(text, x + 6, y);

    ctx.restore();

}

/* =========================================================
   11. PERSON & HOOP CALIBRATION
========================================================= */

function beginCalibration(mode) {

    if (!state.cameraReady) {

        toast("카메라를 먼저 연결해주세요.", "warning");

        return;

    }

    closeAllDialogs();

    state.calibrationPreviousState =
        document.body.dataset.state;

    state.calibration = mode;

    state.calibrationPoints = [];

    if (state.running && !state.paused) {

        pauseSession();

    }

    visible("pausedOverlay", false);

    visible("calibrationOverlay", true);

    $("interactionCanvas").classList.add("active");

    $("confirmCalibrationBtn").disabled = true;

    const settings = {

        hoop: [

            "골대 위치 설정",

            "림의 왼쪽 끝과 오른쪽 끝을 차례로 터치하세요.",

            "1 / 2",

            "calibrating"

        ],

        person: [

            "분석 선수 선택",

            "분석할 선수의 몸통을 터치하세요.",

            "1 / 1",

            "selecting-person"

        ],

        ball: [

            "농구공 색상 설정",

            "움직임이 멈춘 농구공의 주황색 부분을 터치하세요.",

            "1 / 1",

            "selecting-ball"

        ]

    }[mode];

    setText("calibrationTitle", settings[0]);

    setText("calibrationDescription", settings[1]);

    setText("calibrationStep", settings[2]);

    setState(settings[3]);

    clearCanvas("interactionCanvas");

}

function handleCalibrationPointer(event) {

    if (!state.calibration) return;

    const rect =
        $("interactionCanvas").getBoundingClientRect();

    const point = toNormalized(

        event.clientX - rect.left,

        event.clientY - rect.top

    );

    if (!point) {

        toast("영상 내부를 터치해주세요.", "warning");

        return;

    }

    const required = state.calibration === "hoop" ? 2 : 1;

    if (state.calibrationPoints.length >= required) {

        state.calibrationPoints = [];

    }

    state.calibrationPoints.push(point);

    if (state.calibration === "ball") {

        state.pendingCapture = sampleBallColor(point);

    }

    drawCalibrationPoints();

    $("confirmCalibrationBtn").disabled =
        state.calibrationPoints.length !== required;

    setText(

        "calibrationStep",

        `${Math.min(
            state.calibrationPoints.length + 1,
            required
        )} / ${required}`

    );

}

function drawCalibrationPoints() {

    clearCanvas("interactionCanvas");

    const ctx = contexts.interactionCanvas;

    if (!ctx) return;

    const points = state.calibrationPoints.map(toScreen);

    for (const point of points) {

        createCircle(ctx, point.x, point.y, 9, "#ffffff");

        createCircle(ctx, point.x, point.y, 6, COLORS.cyan);

    }

    if (points.length === 2) {

        createLine(

            ctx,

            points[0],

            points[1],

            COLORS.cyan,

            3

        );

    }

}

function finishCalibration() {

    const mode = state.calibration;

    if (!mode) return;

    const points = state.calibrationPoints;

    if (mode === "hoop") {

        if (points.length !== 2) return;

        const [a, b] = points;

        const width = Math.abs(a.x - b.x);

        if (width < 0.015 || width > 0.7) {

            toast("림 양 끝을 다시 지정해주세요.", "warning");

            return;

        }

        state.hoop = {

            x: (a.x + b.x) / 2,

            y: (a.y + b.y) / 2,

            width,

            aspect: video.videoWidth / video.videoHeight,

            facing: state.facing

        };

        writeStorage(STORAGE.hoop, state.hoop);

        resetShotDetector();

        drawHoop();

        toast("골대 위치 설정 완료", "success");

    }

    if (mode === "person") {

        const point = points[0];

        if (!point) return;

        const candidates = state.poses

            .map(pose => ({

                pose,

                center: poseCenter(pose)

            }))

            .filter(item => item.center)

            .sort((a, b) =>

                distance(a.center, point) -

                distance(b.center, point)

            );

        if (!candidates.length) {

            toast("현재 인식된 선수가 없습니다.", "warning");

            return;

        }

        state.selectedCenter = candidates[0].center;

        state.selectedPose = candidates[0].pose;

        state.previousLandmarks = null;

        state.lastPersonTime = now();

        $("lockPersonTracking").checked = true;

        toast("분석 선수 지정 완료", "success");

    }

    if (mode === "ball") {

        if (!state.pendingCapture) return;

        $("ballReferenceColor").value = state.pendingCapture;

        state.ball = null;

        state.previousPixels = null;

        writeStorage(STORAGE.settings, readSettings());

        toast("농구공 기준 색상 저장 완료", "success");

    }

    cancelCalibration();

}

function cancelCalibration() {

    const previous = state.calibrationPreviousState;

    state.calibration = null;

    state.calibrationPoints = [];

    state.pendingCapture = null;

    clearCanvas("interactionCanvas");

    $("interactionCanvas").classList.remove("active");

    visible("calibrationOverlay", false);

    if (state.running && state.paused) {

        visible("pausedOverlay", true);

        setState("paused");

        if (previous === "recording") {

            resumeSession();

        }

    } else {

        setState("ready");

    }

}

function restoreHoop() {

    const saved = readStorage(STORAGE.hoop);

    state.hoop = null;

    if (

        saved &&

        Number.isFinite(saved.x) &&

        Number.isFinite(saved.y) &&

        Number.isFinite(saved.width) &&

        saved.facing === state.facing &&

        Math.abs(
            saved.aspect -
            video.videoWidth / video.videoHeight
        ) < 0.03

    ) {

        state.hoop = saved;

        guidance(
            "저장한 골대 위치를 확인해주세요.",
            3000
        );

    }

    drawHoop();

}

function drawHoop() {

    const ctx = contexts.hoopCanvas;

    if (!ctx) return;

    clearCanvas("hoopCanvas");

    if (!state.hoop) {

        statusChip("hoop", "waiting", "골대 설정");

        return;

    }

    statusChip("hoop", "active", "골대 설정됨");

    if (!checked("showHoop")) return;

    const center = toScreen(state.hoop);

    const width =
        state.hoop.width * state.videoRect.width;

    ctx.save();

    ctx.strokeStyle = COLORS.yellow;

    ctx.lineWidth = 2;

    ctx.setLineDash([6, 4]);

    ctx.beginPath();

    ctx.ellipse(

        center.x,

        center.y,

        width / 2,

        Math.max(4, width * 0.09),

        0,

        0,

        Math.PI * 2

    );

    ctx.stroke();

    ctx.setLineDash([]);

    createCircle(ctx, center.x, center.y, 2, COLORS.yellow);

    ctx.restore();

}

/* =========================================================
   12. BALL COLOR SAMPLING
========================================================= */

function sampleBallColor(point) {

    const canvas = $("processingCanvas");

    canvas.width = 160;

    canvas.height = Math.max(

        1,

        Math.round(
            160 * video.videoHeight / video.videoWidth
        )

    );

    const ctx = canvas.getContext("2d", {

        willReadFrequently: true

    });

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const x = clamp(

        Math.round(point.x * canvas.width),

        1,

        canvas.width - 2

    );

    const y = clamp(

        Math.round(point.y * canvas.height),

        1,

        canvas.height - 2

    );

    const pixels =
        ctx.getImageData(x - 1, y - 1, 3, 3).data;

    let r = 0;

    let g = 0;

    let b = 0;

    for (let i = 0; i < pixels.length; i += 4) {

        r += pixels[i];

        g += pixels[i + 1];

        b += pixels[i + 2];

    }

    return "#" + [r, g, b]

        .map(v => Math.round(v / 9)

            .toString(16)

            .padStart(2, "0"))

        .join("");

}

function hexToRgb(hex) {

    return {

        r: parseInt(hex.slice(1, 3), 16),

        g: parseInt(hex.slice(3, 5), 16),

        b: parseInt(hex.slice(5, 7), 16)

    };

}

/* =========================================================
   13. BALL DETECTION

   Color + Motion + Connected Components
========================================================= */

function processBall(timestamp) {

    if (
        !checked("enableBallTracking") ||
        !state.cameraReady ||
        video.readyState < 2
    ) {

        return;

    }

    if (
        timestamp - state.lastBallProcess <
        state.ballInterval
    ) return;

    state.lastBallProcess = timestamp;

    const canvas = $("ballProcessingCanvas");

    const width = 320;

    const height = Math.max(

        1,

        Math.round(
            width * video.videoHeight / video.videoWidth
        )

    );

    if (
        canvas.width !== width ||
        canvas.height !== height
    ) {

        canvas.width = width;

        canvas.height = height;

        state.previousPixels = null;

    }

    const ctx = canvas.getContext("2d", {

        willReadFrequently: true

    });

    ctx.drawImage(video, 0, 0, width, height);

    const pixels =
        ctx.getImageData(0, 0, width, height).data;

    const previous = state.previousPixels;

    state.previousPixels = pixels;

    if (!previous || previous.length !== pixels.length) {

        return;

    }

    const reference = hexToRgb(

        valueOf("ballReferenceColor") || "#d66a20"

    );

    const refSum =
        reference.r + reference.g + reference.b + 1;

    const refRed = reference.r / refSum;

    const refGreen = reference.g / refSum;

    const sensitivity = numberOf("ballSensitivity", 60);

    const tolerance = 0.055 + sensitivity * 0.0011;

    const mask = new Uint8Array(width * height);

    for (let index = 0; index < mask.length; index++) {

        const i = index * 4;

        const r = pixels[i];

        const g = pixels[i + 1];

        const b = pixels[i + 2];

        if (r < 60 || r < g || g < b * 0.8) continue;

        const sum = r + g + b + 1;

        const colorError =

            Math.abs(r / sum - refRed) +

            Math.abs(g / sum - refGreen);

        if (colorError > tolerance) continue;

        const movement =

            Math.abs(r - previous[i]) +

            Math.abs(g - previous[i + 1]) +

            Math.abs(b - previous[i + 2]);

        if (movement < 28) continue;

        mask[index] = 1;

    }

    const candidates =
        findBallCandidates(mask, width, height);

    const ball =
        chooseBall(candidates, timestamp);

    if (ball) {

        state.ball = ball;

        state.lastBallTime = timestamp;

        state.ballTrail.push({

            x: ball.x,

            y: ball.y,

            t: timestamp

        });

        state.ballTrail =
            state.ballTrail.filter(point =>

                timestamp - point.t < 1800

            ).slice(-90);

        statusChip("ball", "tracking", "공 추적");

        setText("ballSystemStatus", "색상·모션 추적");

        if (

            state.running &&

            !state.paused &&

            !state.calibration &&

            checked("autoShotDetection") &&

            state.hoop

        ) {

            analyzeShot(ball, timestamp);

        }

    } else if (timestamp - state.lastBallTime > 250) {

        state.ball = null;

        statusChip("ball", "searching", "공 탐색");

        if (timestamp - state.lastBallTime > 650) {

            state.ballTrail = [];

        }

    }

    drawBall();

    drawTrajectories();

    checkShotTimeout(timestamp);

}

function findBallCandidates(mask, width, height) {

    const candidates = [];

    const queue = new Int32Array(mask.length);

    for (let start = 0; start < mask.length; start++) {

        if (!mask[start]) continue;

        let head = 0;

        let tail = 0;

        queue[tail++] = start;

        mask[start] = 0;

        let minX = width;

        let minY = height;

        let maxX = 0;

        let maxY = 0;

        let sumX = 0;

        let sumY = 0;

        let count = 0;

        while (head < tail) {

            const index = queue[head++];

            const x = index % width;

            const y = Math.floor(index / width);

            minX = Math.min(minX, x);

            minY = Math.min(minY, y);

            maxX = Math.max(maxX, x);

            maxY = Math.max(maxY, y);

            sumX += x;

            sumY += y;

            count++;

            const add = (next) => {

                if (mask[next]) {

                    mask[next] = 0;

                    queue[tail++] = next;

                }

            };

            if (x > 0) add(index - 1);

            if (x < width - 1) add(index + 1);

            if (y > 0) add(index - width);

            if (y < height - 1) add(index + width);

        }

        if (count < 5 || count > mask.length * 0.035) {

            continue;

        }

        const boxWidth = maxX - minX + 1;

        const boxHeight = maxY - minY + 1;

        const aspect = boxWidth / boxHeight;

        const fill = count / (boxWidth * boxHeight);

        if (

            aspect < 0.4 ||

            aspect > 2.3 ||

            fill < 0.16 ||

            boxWidth < 3 ||

            boxHeight < 3

        ) continue;

        const shapeScore =
            Math.min(aspect, 1 / aspect) * 0.6 +
            Math.min(fill, 0.8) * 0.4;

        candidates.push({

            x: sumX / count / width,

            y: sumY / count / height,

            radius:
                (boxWidth + boxHeight) / 4 / width,

            count,

            shapeScore

        });

    }

    return candidates;

}

function chooseBall(candidates, timestamp) {

    if (!candidates.length) return null;

    const previous = state.ball;

    let predicted = previous;

    const trail = state.ballTrail;

    if (previous && trail.length >= 2) {

        const a = trail[trail.length - 2];

        const b = trail[trail.length - 1];

        const dt = Math.max(10, b.t - a.t);

        const factor = clamp(

            (timestamp - b.t) / dt,

            0,

            2

        );

        predicted = {

            x: b.x + (b.x - a.x) * factor,

            y: b.y + (b.y - a.y) * factor

        };

    }

    let best = null;

    let bestScore = -Infinity;

    for (const candidate of candidates) {

        let score = candidate.shapeScore * 2;

        score += Math.min(candidate.count / 100, 1);

        if (
            previous &&
            timestamp - state.lastBallTime < 220
        ) {

            const d = distance(candidate, predicted);

            if (d > 0.23) continue;

            score += Math.max(0, 3 - d * 20);

            score -= Math.abs(

                candidate.radius - previous.radius

            ) * 15;

        }

        if (state.selectedPose) {

            const wrists = [15, 16]

                .map(index => state.selectedPose[index])

                .filter(landmarkValid);

            if (wrists.length) {

                const handDistance = Math.min(

                    ...wrists.map(point =>

                        distance(point, candidate)

                    )

                );

                if (handDistance < 0.12 && !previous) {

                    score += 1.7;

                }

            }

        }

        if (score > bestScore) {

            bestScore = score;

            best = candidate;

        }

    }

    return best;

}

function drawBall() {

    const ctx = contexts.ballCanvas;

    if (!ctx) return;

    clearCanvas("ballCanvas");

    if (
        !state.ball ||
        !checked("showBallMarker") ||
        !checked("enableBallTracking")
    ) return;

    const center = toScreen(state.ball);

    const radius = clamp(

        state.ball.radius * state.videoRect.width,

        5,

        65

    );

    ctx.save();

    ctx.beginPath();

    ctx.arc(

        center.x,

        center.y,

        radius + 5,

        0,

        Math.PI * 2

    );

    ctx.strokeStyle = COLORS.cyan;

    ctx.lineWidth = 2;

    ctx.stroke();

    ctx.restore();

}

/* =========================================================
   14. SHOT TRAJECTORY RENDERING
========================================================= */

function drawPath(ctx, points, color, width, alpha = 1) {

    if (!points || points.length < 2) return;

    const screen = points.map(toScreen);

    ctx.save();

    ctx.globalAlpha = alpha;

    ctx.lineWidth = width;

    ctx.strokeStyle = color;

    ctx.lineCap = "round";

    ctx.lineJoin = "round";

    if (!document.body.classList.contains("low-performance")) {

        ctx.shadowColor = color;

        ctx.shadowBlur = 7;

    }

    ctx.beginPath();

    ctx.moveTo(screen[0].x, screen[0].y);

    for (let i = 1; i < screen.length - 1; i++) {

        const current = screen[i];

        const next = screen[i + 1];

        ctx.quadraticCurveTo(

            current.x,

            current.y,

            (current.x + next.x) / 2,

            (current.y + next.y) / 2

        );

    }

    const last = screen[screen.length - 1];

    ctx.lineTo(last.x, last.y);

    ctx.stroke();

    ctx.restore();

}

function drawTrajectories() {

    const ctx = contexts.trajectoryCanvas;

    const historyCtx = contexts.trajectoryHistoryCanvas;

    if (!ctx || !historyCtx) return;

    clearCanvas("trajectoryCanvas");

    clearCanvas("trajectoryHistoryCanvas");

    if (!checked("showTrajectory")) return;

    const color =
        valueOf("trajectoryColor") || COLORS.cyan;

    const width = numberOf("trajectoryWidth", 4);

    if (checked("showPastTrajectories")) {

        const count = numberOf("trajectoryCount", 5);

        const paths = state.pastTrajectories.slice(-count);

        for (const path of paths) {

            let pathColor = color;

            if (checked("colorByShotResult")) {

                pathColor =
                    path.result === "made"
                        ? COLORS.green
                        : path.result === "missed"
                            ? COLORS.red
                            : COLORS.yellow;

            }

            drawPath(

                historyCtx,

                path.points,

                pathColor,

                width,

                0.5

            );

        }

    }

    const points =
        state.detector.phase !== "waiting" &&
        state.detector.points.length > 1
            ? state.detector.points
            : state.ballTrail;

    drawPath(ctx, points, color, width);

    if (
        checked("showTrajectoryPeak") &&
        points.length >= 4
    ) {

        const peak = points.reduce((a, b) =>

            a.y < b.y ? a : b

        );

        const point = toScreen(peak);

        createCircle(

            ctx,

            point.x,

            point.y,

            4,

            "#ffffff"

        );

        drawLabel(

            ctx,

            "최고점",

            point.x + 8,

            point.y - 8,

            color

        );

    }

    if (
        checked("showPredictedTrajectory") &&
        state.ballTrail.length >= 4
    ) {

        drawPredictedPath(ctx, color);

    }

}

function drawPredictedPath(ctx, color) {

    const points = state.ballTrail.slice(-5);

    const first = points[0];

    const last = points[points.length - 1];

    const seconds = (last.t - first.t) / 1000;

    if (seconds < 0.04 || seconds > 0.5) return;

    const vx = (last.x - first.x) / seconds;

    const vy = (last.y - first.y) / seconds;

    ctx.save();

    ctx.fillStyle = color;

    ctx.globalAlpha = 0.76;

    /*
       짧은 구간의 화면상 이동 방향 예측
       실제 3D 물리 궤적과 구분
    */

    for (let i = 1; i <= 6; i++) {

        const t = i * 0.025;

        const point = toScreen({

            x: last.x + vx * t,

            y: last.y + vy * t

        });

        createCircle(

            ctx,

            point.x,

            point.y,

            2.3,

            color

        );

    }

    ctx.restore();

}

/* =========================================================
   15. HOOP AUTO SEARCH

   Orange horizontal region heuristic
========================================================= */

function autoDetectHoop() {

    if (!state.cameraReady) {

        toast("카메라를 먼저 연결해주세요.", "warning");

        return;

    }

    closeAllDialogs();

    const canvas = $("processingCanvas");

    canvas.width = 480;

    canvas.height = Math.round(

        canvas.width *
        video.videoHeight /
        video.videoWidth

    );

    const ctx = canvas.getContext("2d", {

        willReadFrequently: true

    });

    ctx.drawImage(

        video,

        0,

        0,

        canvas.width,

        canvas.height

    );

    const width = canvas.width;

    const height = canvas.height;

    const data =
        ctx.getImageData(0, 0, width, height).data;

    let best = null;

    for (let y = 2; y < height * 0.75; y++) {

        let start = -1;

        let last = -1;

        for (let x = 0; x <= width; x++) {

            let orange = false;

            if (x < width) {

                const i = (y * width + x) * 4;

                const r = data[i];

                const g = data[i + 1];

                const b = data[i + 2];

                orange =

                    r > 115 &&

                    r > g * 1.25 &&

                    r > b * 1.6 &&

                    g > b * 0.85;

            }

            if (orange) {

                if (start < 0) start = x;

                last = x;

            }

            if (

                start >= 0 &&

                (x - last > 2 || x === width)

            ) {

                const length = last - start + 1;

                if (
                    length >= 10 &&
                    length <= width * 0.33
                ) {

                    const score =
                        length * (1 - y / height * 0.4);

                    if (!best || score > best.score) {

                        best = {

                            x: (start + last) / 2 / width,

                            y: y / height,

                            width: length / width,

                            score

                        };

                    }

                }

                start = -1;

                last = -1;

            }

        }

    }

    beginCalibration("hoop");

    if (!best) {

        toast(
            "골대를 찾지 못했습니다. 림 양 끝을 직접 지정해주세요.",
            "warning"
        );

        return;

    }

    state.calibrationPoints = [

        { x: best.x - best.width / 2, y: best.y },

        { x: best.x + best.width / 2, y: best.y }

    ];

    drawCalibrationPoints();

    $("confirmCalibrationBtn").disabled = false;

    setText(

        "calibrationDescription",

        "자동 탐색한 림 위치를 확인하고 완료를 눌러주세요."

    );

    setText("calibrationStep", "2 / 2");

}

/* =========================================================
   16. SHOT DETECTION ENGINE
========================================================= */

function resetShotDetector(keepCooldown = false) {

    const previousTime = state.detector.lastShot;

    state.detector = {

        phase: "waiting",

        lastShot: keepCooldown
            ? previousTime
            : -Infinity,

        entryTime: 0,

        crossed: false,

        crossingX: null,

        previous: null,

        points: [],

        releaseAngles: {}

    };

}

function resetTracking() {

    state.ball = null;

    state.ballTrail = [];

    state.previousPixels = null;

    state.selectedPose = null;

    state.selectedCenter = null;

    state.previousLandmarks = null;

    state.currentAngles = {};

    state.poses = [];

    resetShotDetector();

    for (const id of overlayIds) {

        clearCanvas(id);

    }

    drawHoop();

}

function analyzeShot(ball, timestamp) {

    const hoop = state.hoop;

    const detector = state.detector;

    if (!hoop) return;

    const previous = detector.previous;

    detector.previous = {

        x: ball.x,

        y: ball.y,

        t: timestamp

    };

    if (!previous) return;

    const cooldown =
        checked("preventDuplicateShots") ? 850 : 300;

    if (timestamp - detector.lastShot < cooldown) return;

    const dt = timestamp - previous.t;

    if (dt <= 0 || dt > 250) return;

    const verticalVelocity =
        (ball.y - previous.y) / dt * 1000;

    const horizontalDistance =
        Math.abs(ball.x - hoop.x);

    const ringWidth = hoop.width;

    const aspect =
        video.videoWidth / video.videoHeight;

    const verticalUnit =
        Math.max(0.015, ringWidth * aspect);

    if (detector.phase === "waiting") {

        const highEnough =
            ball.y < hoop.y - verticalUnit * 0.18;

        const nearby =
            horizontalDistance <
            Math.max(ringWidth * 3, 0.14);

        const recent = state.ballTrail.slice(-4);

        if (
            highEnough &&
            nearby &&
            recent.length >= 3
        ) {

            detector.phase = "approaching";

            detector.entryTime = timestamp;

            detector.points =
                state.ballTrail.map(p => ({ ...p }));

            detector.releaseAngles = {

                ...state.currentAngles

            };

        }

        return;

    }

    detector.points.push({

        x: ball.x,

        y: ball.y,

        t: timestamp

    });

    if (detector.points.length > 140) {

        detector.points.shift();

    }

    if (
        detector.phase === "approaching" &&
        verticalVelocity > 0.035 &&
        previous.y <= hoop.y &&
        ball.y > hoop.y
    ) {

        const denominator = ball.y - previous.y;

        const t = denominator !== 0
            ? (hoop.y - previous.y) / denominator
            : 0;

        const crossingX =
            lerp(previous.x, ball.x, t);

        detector.crossed = true;

        detector.crossingX = crossingX;

        if (
            Math.abs(crossingX - hoop.x) <
            ringWidth * 0.42
        ) {

            detector.phase = "inside";

        } else if (

            Math.abs(crossingX - hoop.x) <
            ringWidth * 2.5

        ) {

            completeAutomaticShot("missed", timestamp);

        } else {

            resetShotDetector(true);

        }

        return;

    }

    if (detector.phase === "inside") {

        if (

            ball.y > hoop.y + verticalUnit * 0.26 &&

            horizontalDistance < ringWidth * 0.58 &&

            verticalVelocity > 0

        ) {

            completeAutomaticShot("made", timestamp);

            return;

        }

        if (

            ball.y < hoop.y - verticalUnit * 0.1 ||

            horizontalDistance > ringWidth

        ) {

            completeAutomaticShot("pending", timestamp);

        }

    }

}

function checkShotTimeout(timestamp) {

    if (
        !state.running ||
        state.paused ||
        !checked("autoShotDetection")
    ) return;

    const detector = state.detector;

    if (detector.phase === "waiting") return;

    const lost = timestamp - state.lastBallTime;

    if (

        timestamp - detector.entryTime > 2500 ||

        lost > 520

    ) {

        if (

            detector.points.length >= 5 &&

            checked("holdUncertainShots")

        ) {

            completeAutomaticShot("pending", timestamp);

        } else {

            resetShotDetector(true);

        }

    }

}

function completeAutomaticShot(result, timestamp) {

    const detector = state.detector;

    if (!state.running || state.paused) return;

    const points = detector.points.map(point => ({

        x: point.x,

        y: point.y

    }));

    const metadata = {

        source: "automatic",

        trajectory: points,

        angles: { ...detector.releaseAngles },

        crossingX: detector.crossingX,

        note:
            result === "pending"
                ? "림 통과 경로를 충분히 확인하지 못했습니다."
                : ""

    };

    detector.lastShot = timestamp;

    resetShotDetector(true);

    state.ballTrail = [];

    addShot(result, metadata);

}

/* =========================================================
   17. SESSION MANAGEMENT
========================================================= */

function createSession() {

    const target = clamp(

        numberOf("modeTargetInput", 100),

        1,

        1000

    );

    return {

        id: uid(),

        createdAt: Date.now(),

        mode: state.selectedMode,

        target,

        shotType: valueOf("shotTypeSelect"),

        startAt: now(),

        pausedAt: null,

        pausedDuration: 0,

        duration: 0,

        shots: [],

        angleStats: {},

        poseFrames: 0,

        validPoseFrames: 0,

        note: "",

        finished: false

    };

}

function sessionDuration() {

    const session = state.session;

    if (!session) return 0;

    if (session.finished) return session.duration;

    const current =
        state.paused && session.pausedAt !== null
            ? session.pausedAt
            : now();

    return Math.max(

        0,

        current -

        session.startAt -

        session.pausedDuration

    );

}

function getStats(session = state.session) {

    const shots = session?.shots || [];

    let made = 0;

    let missed = 0;

    let pending = 0;

    let streak = 0;

    let bestStreak = 0;

    for (const shot of shots) {

        if (shot.result === "made") {

            made++;

            streak++;

            bestStreak = Math.max(bestStreak, streak);

        } else if (shot.result === "missed") {

            missed++;

            streak = 0;

        } else {

            pending++;

            streak = 0;

        }

    }

    const attempts = made + missed;

    return {

        made,

        missed,

        attempts,

        pending,

        streak,

        bestStreak,

        accuracy: percentage(made, attempts)

    };

}

async function startSession() {

    if (state.running || state.starting) return;

    if (!state.cameraReady) {

        toast("카메라를 먼저 시작해주세요.", "warning");

        return;

    }

    if (state.selectedMode !== "free") {

        if (!$("modeTargetInput").reportValidity()) return;

    }

    closeAllDialogs();

    initializeAudio();

    if (checked("autoShotDetection") && !state.hoop) {

        toast(
            "자동 판정을 위해 골대를 먼저 설정해주세요.",
            "warning"
        );

        beginCalibration("hoop");

        return;

    }

    state.starting = true;

    const token = ++state.countdownToken;

    try {

        setState("countdown");

        const count = numberOf("countdownSelect", 3);

        if (count > 0) {

            visible("countdownOverlay", true);

            for (let i = count; i > 0; i--) {

                if (token !== state.countdownToken) return;

                setText("countdownValue", i);

                const element = $("countdownValue");

                element.classList.remove("tick");

                void element.offsetWidth;

                element.classList.add("tick");

                playTone(550, 0.09, 0.1);

                await sleep(1000);

            }

        }

        if (
            token !== state.countdownToken ||
            !state.cameraReady
        ) return;

        state.session = createSession();

        state.running = true;

        state.paused = false;

        state.redoStack = [];

        state.pastTrajectories = [];

        state.ballTrail = [];

        state.replayFrames = [];

        state.highlights = [];

        state.recordingBlob = null;

        state.recordedSessionId = null;

        resetShotDetector();

        setState("recording");

        $("mainRecordButton").dataset.recording = "true";

        $("mainRecordButton").setAttribute(
            "aria-label",
            "훈련 종료"
        );

        $("pauseBtn").disabled = false;

        setText(
            "currentModeLabel",
            MODE_NAMES[state.selectedMode]
        );

        visible(

            "modeTargetLabel",

            state.selectedMode !== "free"

        );

        updateScore();

        updateTimer();

        drawCourt();

        saveRecovery();

        playTone(980, 0.2, 0.15);

        speak("슈팅 훈련을 시작합니다.");

        if (checked("enableVideoRecording")) {

            startRecording();

        }

        requestWakeLock();

        toast("훈련 시작", "success");

    } finally {

        visible("countdownOverlay", false);

        state.starting = false;

    }

}

function pauseSession() {

    if (!state.running || state.paused) return;

    state.paused = true;

    state.session.pausedAt = now();

    if (state.recorder?.state === "recording") {

        state.recorder.pause();

    }

    resetShotDetector();

    state.ballTrail = [];

    visible("pausedOverlay", true);

    setState("paused");

    saveRecovery();

}

function resumeSession() {

    if (!state.running || !state.paused) return;

    if (!state.cameraReady) {

        toast("카메라를 다시 연결해주세요.", "warning");

        return;

    }

    state.session.pausedDuration +=

        now() - state.session.pausedAt;

    state.session.pausedAt = null;

    state.paused = false;

    if (state.recorder?.state === "paused") {

        state.recorder.resume();

    }

    visible("pausedOverlay", false);

    state.ballTrail = [];

    resetShotDetector();

    setState("recording");

    requestWakeLock();

}

async function finishSession(ask = true) {

    if (!state.running || !state.session) return;

    if (ask) {

        const wasPaused = state.paused;

        if (!wasPaused) pauseSession();

        const confirmed = await confirmAction(

            "훈련 종료",

            "현재 슈팅 훈련을 종료하고 결과를 확인하시겠습니까?"

        );

        if (!confirmed) {

            if (!wasPaused) resumeSession();

            return;

        }

    }

    const session = state.session;

    session.duration = sessionDuration();

    session.finished = true;

    state.running = false;

    state.paused = false;

    clearTimeout(state.replayTimer);

    visible("pausedOverlay", false);

    visible("replayOverlay", false);

    $("mainRecordButton").dataset.recording = "false";

    $("mainRecordButton").setAttribute(
        "aria-label",
        "훈련 시작"
    );

    $("pauseBtn").disabled = true;

    setState("ready");

    resetShotDetector();

    await stopRecording();

    if (checked("enableAutoSave")) {

        if (storeSession(session)) {

            removeStorage(STORAGE.recovery);

        }

    }

    const stats = getStats(session);

    speak(

        `훈련이 종료되었습니다. ` +

        `${stats.attempts}개 중 ${stats.made}개 성공했습니다.`

    );

    renderResult(session);

}

function updateTimer() {

    if (!state.session) return;

    const elapsed = sessionDuration();

    let display = elapsed;

    if (state.session.mode === "time") {

        const limit = state.session.target * 60000;

        display = Math.max(0, limit - elapsed);

        if (

            elapsed >= limit &&

            state.running &&

            !state.paused

        ) {

            finishSession(false);

        }

    }

    setText("sessionTimer", formatTime(display));

    $("sessionTimer").dateTime =
        `PT${Math.floor(display / 1000)}S`;

}

function checkSessionTarget() {

    if (!state.running || !state.session) return;

    const stats = getStats();

    const target = state.session.target;

    const mode = state.session.mode;

    let completed = false;

    if (mode === "attempts") {

        completed = stats.attempts >= target;

    }

    if (mode === "makes") {

        completed = stats.made >= target;

    }

    if (mode === "streak") {

        completed = stats.streak >= target;

    }

    if (completed) {

        finishSession(false);

    }

}

/* =========================================================
   18. SHOT RECORDS
========================================================= */

function addShot(result, metadata = {}) {

    if (!state.running || state.paused) {

        toast("훈련을 먼저 시작해주세요.", "warning");

        return;

    }

    if (!["made", "missed", "pending"].includes(result)) {

        return;

    }

    const shot = {

        id: uid(),

        result,

        time: sessionDuration(),

        timestamp: Date.now(),

        source: metadata.source || "manual",

        location:
            state.selectedLocation
                ? { ...state.selectedLocation }
                : null,

        angles:
            metadata.angles || { ...state.currentAngles },

        trajectory:
            (metadata.trajectory || []).slice(-90),

        crossingX:
            metadata.crossingX ?? null,

        note: metadata.note || ""

    };

    state.session.shots.push(shot);

    state.redoStack = [];

    if (shot.trajectory.length > 1) {

        state.pastTrajectories.push({

            id: shot.id,

            result,

            points: shot.trajectory

        });

        state.pastTrajectories =
            state.pastTrajectories.slice(-30);

    }

    if (shot.source === "manual") {

        state.detector.lastShot = now();

        resetShotDetector(true);

    }

    updateScore();

    drawCourt();

    drawTrajectories();

    showShotFeedback(result);

    saveRecovery();

    if (result !== "pending") {

        const stats = getStats();

        handleShotAudio(result, stats);

        if (checked("enableInstantReplay")) {

            scheduleReplay();

        }

        if (checked("enableHighlights")) {

            saveHighlightFrames(shot);

        }

        checkSessionTarget();

    }

}

function rebuildTrajectoryHistory() {

    state.pastTrajectories =

        (state.session?.shots || [])

            .filter(shot => shot.trajectory?.length > 1)

            .slice(-30)

            .map(shot => ({

                id: shot.id,

                result: shot.result,

                points: shot.trajectory

            }));

    drawTrajectories();

}

function refreshShotData() {

    rebuildTrajectoryHistory();

    updateScore();

    drawCourt();

    saveRecovery();

}

function undoShot() {

    if (!state.running || !state.session?.shots.length) {

        return;

    }

    const shot = state.session.shots.pop();

    state.redoStack.push(shot);

    refreshShotData();

    toast("마지막 슈팅을 취소했습니다.");

}

function redoShot() {

    if (!state.running || !state.redoStack.length) return;

    state.session.shots.push(state.redoStack.pop());

    refreshShotData();

    toast("슈팅 기록을 복원했습니다.");

    checkSessionTarget();

}

function correctLastShot() {

    const shots = state.session?.shots;

    if (!state.running || !shots?.length) {

        toast("수정할 슈팅 기록이 없습니다.", "warning");

        return;

    }

    closeAllDialogs();

    const shot = shots[shots.length - 1];

    if (shot.result === "pending") {

        renderPendingShots();

        return;

    }

    shot.result =
        shot.result === "made" ? "missed" : "made";

    shot.corrected = true;

    state.redoStack = [];

    refreshShotData();

    showShotFeedback(shot.result);

    toast("마지막 슈팅 판정을 수정했습니다.", "success");

    checkSessionTarget();

}

function updateScore() {

    const stats = getStats();

    setText("madeCount", stats.made);

    setText("attemptCount", stats.attempts);

    setText("missedCount", stats.missed);

    setText("currentStreak", stats.streak);

    setText(

        "accuracyValue",

        stats.accuracy === null
            ? "--%"
            : `${stats.accuracy}%`

    );

    $("accuracyProgress").style.strokeDashoffset =

        String(100 - (stats.accuracy || 0));

    setText("pendingShotCount", stats.pending);

    visible("pendingShotButton", stats.pending > 0);

    $("undoBtn").disabled =
        !state.running || !state.session?.shots.length;

    $("redoBtn").disabled =
        !state.running || !state.redoStack.length;

    const recent = $("recentShots");

    recent.replaceChildren();

    const shots = state.session?.shots || [];

    shots.slice(-10).forEach(shot => {

        const symbol =
            shot.result === "made"
                ? "✓"
                : shot.result === "missed"
                    ? "×"
                    : "?";

        recent.appendChild(

            makeElement(

                "span",

                `recent-shot ${shot.result}`,

                symbol

            )

        );

    });

    const widget = $("scoreWidget");

    widget.classList.remove("updated");

    void widget.offsetWidth;

    widget.classList.add("updated");

    if (state.session) {

        const { mode, target } = state.session;

        const progress = {

            attempts: stats.attempts,

            makes: stats.made,

            streak: stats.streak

        };

        if (mode === "time") {

            setText("modeTargetLabel", `${target}분`);

        } else if (mode !== "free") {

            setText(

                "modeTargetLabel",

                `${progress[mode] || 0} / ${target}`

            );

        }

    }

}

function showShotFeedback(result) {

    const element = $("shotFeedback");

    clearTimeout(state.feedbackTimeout);

    element.className = `shot-feedback ${result}`;

    element.dataset.result = result;

    const titles = {

        made: "MAKE",

        missed: "MISS",

        pending: "CHECK"

    };

    const subtitles = {

        made: "슈팅 성공",

        missed: "슈팅 실패",

        pending: "판정 확인 필요"

    };

    setText("shotFeedbackTitle", titles[result]);

    setText("shotFeedbackSubtitle", subtitles[result]);

    element.hidden = false;

    void element.offsetWidth;

    element.classList.add("animate");

    state.feedbackTimeout = setTimeout(() => {

        element.hidden = true;

    }, 1250);

    const stats = getStats();

    if (

        result === "made" &&

        STREAK_NAMES[stats.streak] &&

        checked("enableStreakEffects")

    ) {

        const streak = $("streakCelebration");

        clearTimeout(state.streakTimeout);

        setText("streakTitle", STREAK_NAMES[stats.streak]);

        setText(

            "streakSubtitle",

            `${stats.streak}개 연속 성공`

        );

        streak.hidden = false;

        streak.classList.remove("animate");

        void streak.offsetWidth;

        streak.classList.add("animate");

        state.streakTimeout = setTimeout(() => {

            streak.hidden = true;

        }, 1800);

    }

}

/* =========================================================
   19. SOUND & VOICE
========================================================= */

function initializeAudio() {

    try {

        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!state.audioContext) {

            state.audioContext = new AudioContextClass();

        }

        if (state.audioContext.state === "suspended") {

            state.audioContext.resume().catch(() => {});

        }

    } catch (error) {

        console.warn(error);

    }

}

function playTone(frequency, duration, volume = 0.14) {

    const context = state.audioContext;

    if (!context || context.state !== "running") return;

    const oscillator = context.createOscillator();

    const gain = context.createGain();

    const t = context.currentTime;

    const actualVolume =
        volume * numberOf("soundVolume", 70) / 100;

    oscillator.type = "sine";

    oscillator.frequency.setValueAtTime(frequency, t);

    gain.gain.setValueAtTime(0.0001, t);

    gain.gain.exponentialRampToValueAtTime(

        Math.max(actualVolume, 0.0001),

        t + 0.015

    );

    gain.gain.exponentialRampToValueAtTime(

        0.0001,

        t + duration

    );

    oscillator.connect(gain);

    gain.connect(context.destination);

    oscillator.start(t);

    oscillator.stop(t + duration + 0.03);

    oscillator.onended = () => {

        oscillator.disconnect();

        gain.disconnect();

    };

}

function speak(message) {

    if (
        !checked("enableVoice") ||
        !("speechSynthesis" in window)
    ) return;

    try {

        speechSynthesis.cancel();

        const utterance =
            new SpeechSynthesisUtterance(message);

        utterance.lang = "ko-KR";

        utterance.rate = 1.1;

        utterance.volume =
            numberOf("soundVolume", 70) / 100;

        speechSynthesis.speak(utterance);

    } catch (error) {

        console.warn(error);

    }

}

function handleShotAudio(result, stats) {

    if (result === "made" && checked("enableMakeSound")) {

        playTone(880, 0.13);

        setTimeout(() => playTone(1320, 0.23), 100);

    }

    if (result === "missed" && checked("enableMissSound")) {

        playTone(250, 0.16);

        setTimeout(() => playTone(180, 0.19), 130);

    }

    if (

        result === "made" &&

        STREAK_NAMES[stats.streak] &&

        checked("enableStreakSound")

    ) {

        [660, 880, 1100, 1320].forEach((frequency, i) => {

            setTimeout(() => {

                playTone(frequency, 0.19);

            }, 220 + i * 110);

        });

    }

    const interval = numberOf("voiceInterval", 10);

    if (

        stats.attempts > 0 &&

        stats.attempts % interval === 0

    ) {

        speak(

            `${stats.attempts}개 중 ` +

            `${stats.made}개 성공. ` +

            `성공률 ${stats.accuracy}퍼센트입니다.`

        );

    }

}

/* =========================================================
   20. SHOT MAP
========================================================= */

function renderCourt(canvas, shots, selected = null) {

    const ctx = canvas.getContext("2d");

    const w = canvas.width;

    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    ctx.save();

    ctx.fillStyle = "#0b1b35";

    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(240,247,255,0.87)";

    ctx.lineWidth = Math.max(1.3, w / 300);

    ctx.strokeRect(

        w * 0.025,

        h * 0.035,

        w * 0.95,

        h * 0.93

    );

    ctx.fillStyle = "rgba(0,115,255,0.18)";

    ctx.fillRect(

        w * 0.345,

        h * 0.035,

        w * 0.31,

        h * 0.47

    );

    ctx.strokeRect(

        w * 0.345,

        h * 0.035,

        w * 0.31,

        h * 0.47

    );

    ctx.beginPath();

    ctx.arc(

        w * 0.5,

        h * 0.505,

        w * 0.115,

        0,

        Math.PI * 2

    );

    ctx.stroke();

    ctx.beginPath();

    ctx.moveTo(w * 0.075, h * 0.035);

    ctx.lineTo(w * 0.075, h * 0.25);

    ctx.bezierCurveTo(

        w * 0.075,

        h * 1.02,

        w * 0.925,

        h * 1.02,

        w * 0.925,

        h * 0.25

    );

    ctx.lineTo(w * 0.925, h * 0.035);

    ctx.stroke();

    ctx.beginPath();

    ctx.moveTo(w * 0.44, h * 0.11);

    ctx.lineTo(w * 0.56, h * 0.11);

    ctx.stroke();

    ctx.beginPath();

    ctx.strokeStyle = "#ff922c";

    ctx.lineWidth = w * 0.007;

    ctx.arc(

        w * 0.5,

        h * 0.155,

        w * 0.023,

        0,

        Math.PI * 2

    );

    ctx.stroke();

    for (const shot of shots) {

        if (!shot.location) continue;

        const x = shot.location.x * w;

        const y = shot.location.y * h;

        const radius = Math.max(3, w * 0.014);

        if (shot.result === "made") {

            createCircle(ctx, x, y, radius, COLORS.green);

        } else if (shot.result === "missed") {

            createLine(

                ctx,

                { x: x - radius, y: y - radius },

                { x: x + radius, y: y + radius },

                COLORS.red,

                Math.max(2, w * 0.006)

            );

            createLine(

                ctx,

                { x: x + radius, y: y - radius },

                { x: x - radius, y: y + radius },

                COLORS.red,

                Math.max(2, w * 0.006)

            );

        } else {

            createCircle(ctx, x, y, radius, COLORS.yellow);

        }

    }

    if (selected) {

        ctx.beginPath();

        ctx.strokeStyle = COLORS.yellow;

        ctx.lineWidth = Math.max(2, w * 0.005);

        ctx.arc(

            selected.x * w,

            selected.y * h,

            w * 0.025,

            0,

            Math.PI * 2

        );

        ctx.stroke();

    }

    ctx.restore();

}

function drawCourt() {

    const shots = state.session?.shots || [];

    renderCourt(

        $("miniCourtCanvas"),

        shots,

        state.selectedLocation

    );

    renderCourt(

        $("fullCourtCanvas"),

        shots,

        state.temporaryLocation

    );

    setText(

        "shotMapStatus",

        state.selectedLocation
            ? "위치 지정됨"
            : "위치 설정"

    );

}

function getZone(point) {

    if (!point) return "위치 미지정";

    if (point.x < 0.3) return "왼쪽";

    if (point.x > 0.7) return "오른쪽";

    if (point.y < 0.4) return "골대 근처";

    return "중앙";

}

function renderZoneStats(container, shots) {

    container.replaceChildren();

    const groups = new Map();

    for (const shot of shots) {

        if (!shot.location || shot.result === "pending") {

            continue;

        }

        const zone = getZone(shot.location);

        if (!groups.has(zone)) {

            groups.set(zone, { made: 0, attempts: 0 });

        }

        const entry = groups.get(zone);

        entry.attempts++;

        if (shot.result === "made") entry.made++;

    }

    for (const [zone, stats] of groups) {

        const card = makeElement("div", "zone-stat");

        card.append(

            makeElement("span", "", zone),

            makeElement(

                "strong",

                "",

                `${percentage(stats.made, stats.attempts)}%`

            ),

            makeElement(

                "span",

                "",

                `${stats.made} / ${stats.attempts}`

            )

        );

        container.appendChild(card);

    }

}

function openShotMap() {

    closeAllDialogs();

    state.temporaryLocation =
        state.selectedLocation
            ? { ...state.selectedLocation }
            : null;

    drawCourt();

    renderZoneStats(

        $("courtZoneStats"),

        state.session?.shots || []

    );

    setText(

        "courtLocationInfo",

        getZone(state.temporaryLocation)

    );

    openDialog("shotMapDialog");

}

$("fullCourtCanvas").addEventListener("pointerdown", event => {

    const rect =
        $("fullCourtCanvas").getBoundingClientRect();

    state.temporaryLocation = {

        x: clamp(

            (event.clientX - rect.left) / rect.width,

            0.025,

            0.975

        ),

        y: clamp(

            (event.clientY - rect.top) / rect.height,

            0.035,

            0.965

        )

    };

    setText(

        "courtLocationInfo",

        getZone(state.temporaryLocation)

    );

    drawCourt();

});

/* =========================================================
   21. CAMERA CAPTURE & RECORDING
========================================================= */

function composeCameraFrame(includeOverlays = true) {

    if (!state.cameraReady || !state.videoRect) return null;

    const canvas = $("exportCanvas");

    const scale = Math.min(

        2,

        1280 / Math.max(state.width, state.height)

    );

    const w = Math.max(2, Math.round(state.width * scale / 2) * 2);

    const h = Math.max(2, Math.round(state.height * scale / 2) * 2);

    if (!state.recorder || state.recorder.state === "inactive") {

        if (canvas.width !== w) canvas.width = w;

        if (canvas.height !== h) canvas.height = h;

    }

    const ctx = canvas.getContext("2d");

    ctx.save();

    ctx.setTransform(

        canvas.width / state.width,

        0,

        0,

        canvas.height / state.height,

        0,

        0

    );

    ctx.fillStyle = "#000";

    ctx.fillRect(0, 0, state.width, state.height);

    const rect = state.videoRect;

    if (checked("mirrorCamera")) {

        ctx.save();

        ctx.translate(state.width, 0);

        ctx.scale(-1, 1);

    }

    ctx.drawImage(

        video,

        rect.x,

        rect.y,

        rect.width,

        rect.height

    );

    if (checked("mirrorCamera")) ctx.restore();

    if (includeOverlays) {

        for (const id of overlayIds) {

            if (id === "interactionCanvas") continue;

            ctx.drawImage(

                $(id),

                0,

                0,

                state.width,

                state.height

            );

        }

        const stats = getStats();

        drawLabel(

            ctx,

            "★ 실버스타 SHOT AI",

            15,

            28,

            "#ffffff"

        );

        drawLabel(

            ctx,

            `${stats.made}/${stats.attempts}  ` +

            `${stats.accuracy ?? "--"}%`,

            15,

            state.height - 20,

            COLORS.cyan

        );

    }

    ctx.restore();

    return canvas;

}

function captureFrame() {

    const canvas = composeCameraFrame(true);

    if (!canvas) return;

    downloadCanvas(

        canvas,

        `SILVERSTAR_${Date.now()}.png`

    );

}

function recordingMimeType() {

    if (!window.MediaRecorder) return "";

    const options = [

        "video/webm;codecs=vp9",

        "video/webm;codecs=vp8",

        "video/webm",

        "video/mp4"

    ];

    return options.find(type =>

        MediaRecorder.isTypeSupported(type)

    ) || "";

}

function startRecording() {

    if (

        !window.MediaRecorder ||

        !$("exportCanvas").captureStream

    ) {

        toast(

            "이 기기에서는 분석 영상 녹화가 제한됩니다.",

            "warning"

        );

        return;

    }

    try {

        const canvas = composeCameraFrame(

            checked("recordWithOverlays")

        );

        if (!canvas) return;

        state.recordingChunks = [];

        state.recordingBlob = null;

        const stream = canvas.captureStream(24);

        state.recorderStream = stream;

        const mimeType = recordingMimeType();

        const options = {

            videoBitsPerSecond: 3500000

        };

        if (mimeType) options.mimeType = mimeType;

        const recorder = new MediaRecorder(stream, options);

        state.recorder = recorder;

        const sessionId = state.session.id;

        state.recordingPromise = new Promise(resolve => {

            recorder.ondataavailable = event => {

                if (event.data.size > 0) {

                    state.recordingChunks.push(event.data);

                }

            };

            recorder.onstop = () => {

                state.recordingBlob = new Blob(

                    state.recordingChunks,

                    {

                        type: recorder.mimeType || "video/webm"

                    }

                );

                state.recordedSessionId = sessionId;

                stream.getTracks().forEach(track => track.stop());

                state.recorderStream = null;

                state.recordingChunks = [];

                resolve();

            };

            recorder.onerror = event => {

                console.error(event);

                toast("영상 녹화 오류", "error");

                stream.getTracks().forEach(track => track.stop());

                resolve();

            };

        });

        recorder.start(1000);

    } catch (error) {

        console.error(error);

        toast("녹화를 시작하지 못했습니다.", "warning");

    }

}

async function stopRecording() {

    const recorder = state.recorder;

    if (recorder && recorder.state !== "inactive") {

        recorder.stop();

        await state.recordingPromise;

    }

    state.recorder = null;

    state.recordingPromise = null;

}

function downloadRecording() {

    if (!state.recordingBlob?.size) {

        toast("저장된 영상이 없습니다.", "warning");

        return;

    }

    const extension =
        state.recordingBlob.type.includes("mp4")
            ? "mp4"
            : "webm";

    downloadBlob(

        state.recordingBlob,

        `SILVERSTAR_${Date.now()}.${extension}`

    );

}

/* =========================================================
   22. LIGHTWEIGHT INSTANT REPLAY
========================================================= */

function collectReplayFrame(timestamp) {

    if (!state.running || state.paused) return;

    if (

        !checked("enableInstantReplay") &&

        !checked("enableHighlights")

    ) return;

    if (timestamp - state.lastReplayFrame < 125) return;

    state.lastReplayFrame = timestamp;

    const source = composeCameraFrame(true);

    if (!source) return;

    const frame = document.createElement("canvas");

    const scale = Math.min(

        1,

        480 / Math.max(source.width, source.height)

    );

    frame.width = Math.max(1, Math.round(source.width * scale));

    frame.height = Math.max(1, Math.round(source.height * scale));

    frame.getContext("2d").drawImage(

        source,

        0,

        0,

        frame.width,

        frame.height

    );

    state.replayFrames.push({

        frame,

        time: timestamp

    });

    while (

        state.replayFrames.length > 30 ||

        timestamp - state.replayFrames[0].time > 3500

    ) {

        state.replayFrames.shift();

    }

}

function scheduleReplay() {

    clearTimeout(state.replayTimer);

    const frames = state.replayFrames.slice();

    if (frames.length < 3) return;

    const delay = numberOf("replayDelay", 5) * 1000;

    state.replayTimer = setTimeout(() => {

        if (

            state.running &&

            !state.paused &&

            !document.querySelector("dialog[open]")

        ) {

            playReplayFrames(frames);

        }

    }, delay);

}

function playReplayFrames(frames) {

    if (!frames.length) return;

    cancelAnimationFrame(state.replayAnimation);

    const canvas = $("replayOverlayCanvas");

    const first = frames[0].frame;

    canvas.width = first.width;

    canvas.height = first.height;

    canvas.style.objectFit = "contain";

    const ctx = canvas.getContext("2d");

    visible("replayOverlay", true);

    visible("replayVideo", false);

    setText(

        "replayShotNumber",

        `${getStats().attempts}번째 슈팅`

    );

    const start = now();

    const duration =
        frames[frames.length - 1].time -
        frames[0].time;

    function render(timestamp) {

        const speed = numberOf("replaySpeed", 0.5);

        const elapsed = (timestamp - start) * speed;

        const frame = frames.find(item =>

            item.time - frames[0].time >= elapsed

        ) || frames[frames.length - 1];

        ctx.drawImage(

            frame.frame,

            0,

            0,

            canvas.width,

            canvas.height

        );

        if (elapsed < duration) {

            state.replayAnimation =
                requestAnimationFrame(render);

        } else {

            closeReplay();

        }

    }

    state.replayAnimation = requestAnimationFrame(render);

}

function closeReplay() {

    cancelAnimationFrame(state.replayAnimation);

    clearTimeout(state.replayTimer);

    visible("replayOverlay", false);

    $("replayVideo").pause();

}

function saveHighlightFrames(shot) {

    if (state.replayFrames.length < 3) return;

    state.highlights.push({

        shotId: shot.id,

        result: shot.result,

        frames: state.replayFrames.slice()

    });

    /*
       모바일 메모리 보호를 위해
       최근 3개 클립만 임시 보관
    */

    while (state.highlights.length > 3) {

        state.highlights.shift();

    }

}

async function exportHighlight(highlight) {

    if (

        !window.MediaRecorder ||

        !HTMLCanvasElement.prototype.captureStream

    ) {

        toast("이 기기에서 클립 저장을 지원하지 않습니다.", "warning");

        return;

    }

    const frames = highlight.frames;

    if (!frames.length) return;

    const canvas = document.createElement("canvas");

    canvas.width = frames[0].frame.width;

    canvas.height = frames[0].frame.height;

    const ctx = canvas.getContext("2d");

    const stream = canvas.captureStream(12);

    const mime = recordingMimeType();

    try {

        const recorder = new MediaRecorder(

            stream,

            mime ? { mimeType: mime } : {}

        );

        const chunks = [];

        recorder.ondataavailable = event => {

            if (event.data.size) chunks.push(event.data);

        };

        const finished = new Promise((resolve, reject) => {

            recorder.onstop = resolve;

            recorder.onerror = reject;

        });

        recorder.start();

        for (const entry of frames) {

            ctx.drawImage(entry.frame, 0, 0);

            await sleep(125);

        }

        recorder.stop();

        await finished;

        const blob = new Blob(chunks, {

            type: recorder.mimeType

        });

        downloadBlob(

            blob,

            `SHOT_HIGHLIGHT_${Date.now()}.` +

            (blob.type.includes("mp4") ? "mp4" : "webm")

        );

    } catch (error) {

        console.error(error);

        toast("하이라이트 저장 실패", "error");

    } finally {

        stream.getTracks().forEach(track => track.stop());

    }

}

/* =========================================================
   23. PENDING SHOT REVIEW
========================================================= */

function renderPendingShots() {

    closeAllDialogs();

    const container = $("pendingShotList");

    container.replaceChildren();

    const pending =

        state.session?.shots.filter(shot =>

            shot.result === "pending"

        ) || [];

    if (!pending.length) {

        container.appendChild(

            makeElement(

                "p",

                "setting-hint",

                "확인이 필요한 슈팅이 없습니다."

            )

        );

    }

    for (const shot of pending) {

        const card =

            $("pendingShotTemplate")

                .content

                .firstElementChild

                .cloneNode(true);

        card.querySelector(".pending-shot-number").textContent =

            "판정 확인";

        card.querySelector(".pending-shot-time").textContent =

            formatTime(shot.time);

        card.querySelector(".pending-shot-reason").textContent =

            shot.note || "인식 정보 부족";

        renderTrajectorySummary(

            card.querySelector("canvas"),

            [shot]

        );

        card.addEventListener("click", event => {

            const action =

                event.target.closest("[data-pending-action]")

                    ?.dataset.pendingAction;

            if (!action || !state.session) return;

            if (action === "exclude") {

                state.session.shots =

                    state.session.shots.filter(item =>

                        item.id !== shot.id

                    );

            } else {

                shot.result = action;

                shot.corrected = true;

            }

            refreshShotData();

            if (state.session.finished) {

                storeSession(state.session);

            }

            card.remove();

            if (!container.children.length) {

                closeDialog("pendingDialog");

            }

            checkSessionTarget();

        });

        container.appendChild(card);

    }

    openDialog("pendingDialog");

}

/* =========================================================
   24. RESULTS
========================================================= */

function renderResult(session) {

    if (!session) return;

    closeAllDialogs();

    state.viewedSession = session;

    const stats = getStats(session);

    setText(

        "resultAccuracy",

        stats.accuracy === null
            ? "--%"
            : `${stats.accuracy}%`

    );

    setText(

        "resultSummary",

        `${formatDate(session.createdAt)} · ` +

        `${MODE_NAMES[session.mode] || "FREE"}`

    );

    setText("resultAttempts", stats.attempts);

    setText("resultMakes", stats.made);

    setText("resultMisses", stats.missed);

    setText("resultBestStreak", stats.bestStreak);

    setText("resultPending", stats.pending);

    setText("resultDuration", formatTime(session.duration));

    const validShots = session.shots.filter(

        shot => shot.result !== "pending"

    );

    const intervals = [];

    for (let i = 1; i < validShots.length; i++) {

        intervals.push(

            (validShots[i].time -

            validShots[i - 1].time) / 1000

        );

    }

    setText(

        "resultShotInterval",

        intervals.length
            ? `${mean(intervals).toFixed(1)}초`
            : "--"

    );

    setText(

        "resultPoseQuality",

        session.poseFrames > 0

            ? `${Math.round(

                session.validPoseFrames /

                session.poseFrames *

                100

            )}%`

            : "--"

    );

    $("sessionNote").value = session.note || "";

    const sequence = $("resultShotSequence");

    sequence.replaceChildren();

    session.shots.forEach(shot => {

        sequence.appendChild(

            makeElement(

                "span",

                `recent-shot ${shot.result}`,

                shot.result === "made"
                    ? "✓"
                    : shot.result === "missed"
                        ? "×"
                        : "?"

            )

        );

    });

    renderCourt(

        $("resultCourtCanvas"),

        session.shots

    );

    renderZoneStats(

        $("resultZoneStats"),

        session.shots

    );

    renderTrajectorySummary(

        $("resultTrajectoryCanvas"),

        session.shots

    );

    const table = $("resultAngleTable");

    table.replaceChildren();

    for (const [key, data] of Object.entries(

        session.angleStats || {}

    )) {

        if (!data.count) continue;

        let label = "상체 기울기";

        if (key !== "trunk") {

            const side =
                key.startsWith("left") ? "좌" : "우";

            const name = key.replace(/^(left|right)/, "");

            label =
                `${side} ${JOINTS[name]?.label || name}`;

        }

        const row = document.createElement("tr");

        [

            label,

            `${data.min.toFixed(1)}°`,

            `${(data.sum / data.count).toFixed(1)}°`,

            `${data.max.toFixed(1)}°`

        ].forEach(text => {

            row.appendChild(makeElement("td", "", text));

        });

        table.appendChild(row);

    }

    if (!table.children.length) {

        const row = document.createElement("tr");

        const cell = makeElement(

            "td",

            "",

            "측정 가능한 관절 데이터가 없습니다."

        );

        cell.colSpan = 4;

        row.appendChild(cell);

        table.appendChild(row);

    }

    $("downloadVideoBtn").disabled = !(

        state.recordingBlob?.size &&

        state.recordedSessionId === session.id

    );

    const highlights = $("resultHighlightList");

    highlights.replaceChildren();

    const currentHighlights =

        state.highlights.filter(item =>

            session.shots.some(shot =>

                shot.id === item.shotId

            )

        );

    visible(

        "resultHighlightsSection",

        currentHighlights.length > 0

    );

    currentHighlights.forEach((item, index) => {

        const card = makeElement("article", "highlight-card");

        const label = makeElement(

            "strong",

            "highlight-title",

            `하이라이트 ${index + 1}`

        );

        const preview = item.frames[0]?.frame;

        if (preview) {

            const image = document.createElement("img");

            image.src = preview.toDataURL("image/jpeg", 0.75);

            image.alt = "슈팅 하이라이트";

            card.appendChild(image);

        }

        const button = makeElement(

            "button",

            "secondary-button",

            "클립 저장"

        );

        button.type = "button";

        button.addEventListener("click", async () => {

            button.disabled = true;

            button.textContent = "저장 중…";

            await exportHighlight(item);

            button.disabled = false;

            button.textContent = "클립 저장";

        });

        card.append(label, button);

        highlights.appendChild(card);

    });

    openDialog("resultDialog");

}

function renderTrajectorySummary(canvas, shots) {

    const ctx = canvas.getContext("2d");

    const w = canvas.width;

    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#061022";

    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#162e4b";

    ctx.lineWidth = 1;

    for (let i = 1; i < 10; i++) {

        ctx.beginPath();

        ctx.moveTo(w * i / 10, 0);

        ctx.lineTo(w * i / 10, h);

        ctx.stroke();

        ctx.beginPath();

        ctx.moveTo(0, h * i / 10);

        ctx.lineTo(w, h * i / 10);

        ctx.stroke();

    }

    let count = 0;

    for (const shot of shots) {

        if (!shot.trajectory || shot.trajectory.length < 2) {

            continue;

        }

        count++;

        ctx.beginPath();

        ctx.lineWidth = Math.max(2, w / 260);

        ctx.strokeStyle =

            shot.result === "made"
                ? COLORS.green
                : shot.result === "missed"
                    ? COLORS.red
                    : COLORS.yellow;

        ctx.globalAlpha = 0.72;

        shot.trajectory.forEach((point, i) => {

            if (i === 0) {

                ctx.moveTo(point.x * w, point.y * h);

            } else {

                ctx.lineTo(point.x * w, point.y * h);

            }

        });

        ctx.stroke();

    }

    ctx.globalAlpha = 1;

    if (!count) {

        ctx.textAlign = "center";

        ctx.fillStyle = "#a7bad5";

        ctx.font = `600 ${Math.max(14, w / 30)}px sans-serif`;

        ctx.fillText(

            "추적된 궤적이 없습니다.",

            w / 2,

            h / 2

        );

        ctx.textAlign = "left";

    }

}

/* =========================================================
   25. HISTORY & STATISTICS
========================================================= */

function renderHistory() {

    const records = getHistory();

    const dateFilter = valueOf("historyDateFilter");

    const sort = valueOf("historySort");

    let filtered = records.filter(record => {

        if (!dateFilter) return true;

        const date = new Date(record.createdAt);

        const local = [

            date.getFullYear(),

            String(date.getMonth() + 1).padStart(2, "0"),

            String(date.getDate()).padStart(2, "0")

        ].join("-");

        return local === dateFilter;

    });

    let total = 0;

    let made = 0;

    let streak = 0;

    for (const record of filtered) {

        const stats = getStats(record);

        total += stats.attempts;

        made += stats.made;

        streak = Math.max(streak, stats.bestStreak);

    }

    setText("historyTotalShots", total);

    setText(

        "historyAccuracy",

        total ? `${percentage(made, total)}%` : "--%"

    );

    setText("historyBestStreak", streak);

    drawHistoryChart(filtered);

    filtered.sort((a, b) => {

        if (sort === "oldest") {

            return a.createdAt - b.createdAt;

        }

        if (sort === "accuracy") {

            return (

                (getStats(b).accuracy ?? -1) -

                (getStats(a).accuracy ?? -1)

            );

        }

        if (sort === "attempts") {

            return getStats(b).attempts - getStats(a).attempts;

        }

        return b.createdAt - a.createdAt;

    });

    const list = $("historyList");

    list.replaceChildren();

    visible("historyEmpty", !filtered.length);

    for (const record of filtered) {

        const stats = getStats(record);

        const card =

            $("historyItemTemplate")

                .content

                .firstElementChild

                .cloneNode(true);

        const set = (selector, text) => {

            card.querySelector(selector).textContent = text;

        };

        set(

            ".history-card-title",

            MODE_NAMES[record.mode] || "FREE"

        );

        set(

            ".history-card-date",

            formatDate(record.createdAt)

        );

        set(

            ".history-card-accuracy",

            stats.accuracy === null

                ? "--%"

                : `${stats.accuracy}%`

        );

        set(

            ".history-card-attempts",

            `${stats.made} / ${stats.attempts}`

        );

        set(

            ".history-card-duration",

            formatTime(record.duration)

        );

        set(

            ".history-card-streak",

            `최고 ${stats.bestStreak}연속`

        );

        card.addEventListener("click", async event => {

            const action =

                event.target.closest("[data-history-action]")

                    ?.dataset.historyAction;

            if (!action) return;

            if (action === "view") {

                renderResult(record);

            }

            if (action === "export") {

                exportCSV(record);

            }

            if (action === "delete") {

                const confirmed = await confirmAction(

                    "훈련 기록 삭제",

                    "선택한 기록을 삭제하시겠습니까?"

                );

                if (!confirmed) return;

                const remaining = getHistory().filter(

                    item => item.id !== record.id

                );

                if (writeStorage(STORAGE.history, remaining)) {

                    renderHistory();

                    toast("기록을 삭제했습니다.");

                }

            }

        });

        list.appendChild(card);

    }

    icons();

}

function drawHistoryChart(records) {

    const canvas = $("historyChart");

    const ctx = canvas.getContext("2d");

    const w = canvas.width;

    const h = canvas.height;

    const data = records

        .slice()

        .sort((a, b) => a.createdAt - b.createdAt)

        .map(record => ({

            date: new Date(record.createdAt),

            accuracy: getStats(record).accuracy

        }))

        .filter(item => item.accuracy !== null)

        .slice(-20);

    ctx.clearRect(0, 0, w, h);

    const left = 75;

    const right = 30;

    const top = 25;

    const bottom = 50;

    const graphW = w - left - right;

    const graphH = h - top - bottom;

    ctx.font = "18px sans-serif";

    ctx.fillStyle = "#a7bcdb";

    ctx.textAlign = "right";

    for (let value = 0; value <= 100; value += 20) {

        const y = top + graphH * (1 - value / 100);

        ctx.fillText(`${value}%`, left - 12, y + 6);

        createLine(

            ctx,

            { x: left, y },

            { x: w - right, y },

            "#233c5c",

            1

        );

    }

    let previous = null;

    data.forEach((item, i) => {

        const x =

            left + graphW *

            (data.length === 1 ? 0.5 : i / (data.length - 1));

        const y =

            top + graphH *

            (1 - item.accuracy / 100);

        if (previous) {

            createLine(

                ctx,

                previous,

                { x, y },

                COLORS.cyan,

                4

            );

        }

        createCircle(ctx, x, y, 7, COLORS.cyan);

        createCircle(ctx, x, y, 3, "#ffffff");

        if (

            i === 0 ||

            i === data.length - 1 ||

            i % Math.ceil(data.length / 5) === 0

        ) {

            ctx.fillStyle = "#b9d0ec";

            ctx.textAlign = "center";

            ctx.fillText(

                `${item.date.getMonth() + 1}/${item.date.getDate()}`,

                x,

                h - 15

            );

        }

        previous = { x, y };

    });

    ctx.textAlign = "left";

}

/* =========================================================
   26. CSV / BACKUP / REPORT
========================================================= */

function exportCSV(record) {

    if (!record) return;

    const columns = [

        "순서",

        "훈련경과시간",

        "결과",

        "기록방식",

        "위치",

        "왼쪽팔꿈치",

        "오른쪽팔꿈치",

        "왼쪽무릎",

        "오른쪽무릎",

        "왼쪽고관절",

        "오른쪽고관절"

    ];

    const rows = [columns];

    record.shots.forEach((shot, i) => {

        const angle = key =>

            Number.isFinite(shot.angles?.[key])

                ? shot.angles[key].toFixed(2)

                : "";

        rows.push([

            i + 1,

            formatTime(shot.time),

            shot.result === "made"
                ? "성공"
                : shot.result === "missed"
                    ? "실패"
                    : "보류",

            shot.source === "automatic" ? "자동" : "수동",

            getZone(shot.location),

            angle("leftElbow"),

            angle("rightElbow"),

            angle("leftKnee"),

            angle("rightKnee"),

            angle("leftHip"),

            angle("rightHip")

        ]);

    });

    const csv = rows.map(row =>

        row.map(value =>

            `"${String(value).replaceAll('"', '""')}"`

        ).join(",")

    ).join("\r\n");

    downloadBlob(

        new Blob(["\uFEFF", csv], {

            type: "text/csv;charset=utf-8"

        }),

        `SHOT_AI_${record.createdAt}.csv`

    );

}

function backupHistory() {

    const backup = {

        app: "SILVERSTAR_SHOT_AI",

        version: 1,

        createdAt: Date.now(),

        records: getHistory(),

        settings: readSettings()

    };

    downloadBlob(

        new Blob(

            [JSON.stringify(backup, null, 2)],

            { type: "application/json" }

        ),

        `SHOT_AI_BACKUP_${Date.now()}.json`

    );

}

async function restoreHistory(file) {

    if (!file) return;

    try {

        if (file.size > 20000000) {

            throw new Error("백업 파일이 너무 큽니다.");

        }

        const backup = JSON.parse(await file.text());

        if (

            backup.app !== "SILVERSTAR_SHOT_AI" ||

            !Array.isArray(backup.records)

        ) {

            throw new Error("올바른 백업 파일이 아닙니다.");

        }

        const valid = backup.records.filter(record =>

            record &&

            typeof record.id === "string" &&

            Number.isFinite(record.createdAt) &&

            Array.isArray(record.shots) &&

            record.shots.every(shot =>

                ["made", "missed", "pending"].includes(shot.result)

            )

        );

        const confirmed = await confirmAction(

            "훈련 기록 복구",

            `${valid.length}개 기록을 기존 기록과 합치시겠습니까?`

        );

        if (!confirmed) return;

        const records = new Map();

        for (const item of getHistory()) {

            records.set(item.id, item);

        }

        for (const item of valid) {

            if (!records.has(item.id)) {

                records.set(item.id, item);

            }

        }

        if (!writeStorage(

            STORAGE.history,

            [...records.values()]

        )) {

            throw new Error("저장 공간이 부족합니다.");

        }

        renderHistory();

        toast("훈련 기록 복구 완료", "success");

    } catch (error) {

        showError("백업 파일을 확인해주세요.", error);

    }

}

function exportResultImage() {

    const record = state.viewedSession;

    if (!record) return;

    const stats = getStats(record);

    const canvas = $("resultExportCanvas");

    const ctx = canvas.getContext("2d");

    const w = canvas.width;

    const h = canvas.height;

    const gradient = ctx.createLinearGradient(0, 0, 0, h);

    gradient.addColorStop(0, "#102d59");

    gradient.addColorStop(1, "#030914");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";

    ctx.fillStyle = "#ffffff";

    ctx.font = "900 60px sans-serif";

    ctx.fillText("★ 실버스타 SHOT AI", w / 2, 150);

    ctx.fillStyle = COLORS.cyan;

    ctx.font = "700 38px sans-serif";

    ctx.fillText("TRAINING REPORT", w / 2, 225);

    ctx.fillStyle = "#ffffff";

    ctx.font = "900 190px sans-serif";

    ctx.fillText(

        stats.accuracy === null

            ? "--%"

            : `${stats.accuracy}%`,

        w / 2,

        475

    );

    ctx.font = "700 48px sans-serif";

    ctx.fillText(

        `${stats.made} / ${stats.attempts}`,

        w / 2,

        570

    );

    ctx.font = "600 35px sans-serif";

    ctx.fillStyle = "#bcd8ff";

    ctx.fillText(

        `최고 연속 성공 ${stats.bestStreak}개`,

        w / 2,

        665

    );

    ctx.fillText(

        `훈련 시간 ${formatTime(record.duration)}`,

        w / 2,

        735

    );

    ctx.drawImage(

        $("resultCourtCanvas"),

        90,

        825,

        900,

        650

    );

    ctx.font = "600 32px sans-serif";

    ctx.fillStyle = "#b6cbe8";

    ctx.fillText(

        formatDate(record.createdAt),

        w / 2,

        1610

    );

    ctx.fillStyle = COLORS.cyan;

    ctx.font = "italic 900 44px sans-serif";

    ctx.fillText(

        "EVERY SHOT COUNTS",

        w / 2,

        1780

    );

    downloadCanvas(

        canvas,

        `SILVERSTAR_RESULT_${record.createdAt}.png`

    );

}

function printResult() {

    const record = state.viewedSession;

    if (!record) return;

    const stats = getStats(record);

    const area = $("printArea");

    area.replaceChildren();

    area.append(

        makeElement("h1", "", "실버스타 SHOT AI 훈련 리포트"),

        makeElement("p", "", formatDate(record.createdAt)),

        makeElement(

            "p",

            "",

            `성공 ${stats.made}개 / 시도 ${stats.attempts}개`

        ),

        makeElement(

            "p",

            "",

            `성공률 ${stats.accuracy ?? "--"}%`

        ),

        makeElement(

            "p",

            "",

            `훈련 시간 ${formatTime(record.duration)}`

        ),

        makeElement(

            "p",

            "",

            `최고 연속 성공 ${stats.bestStreak}개`

        ),

        makeElement("h2", "", "관절각 분석")

    );

    const table =

        $("resultAngleTable").closest("table").cloneNode(true);

    table.removeAttribute("id");

    table.querySelectorAll("[id]").forEach(element =>

        element.removeAttribute("id")

    );

    area.appendChild(table);

    for (const [title, id] of [

        ["슈팅 위치", "resultCourtCanvas"],

        ["슈팅 궤적", "resultTrajectoryCanvas"]

    ]) {

        area.appendChild(makeElement("h2", "", title));

        const image = document.createElement("img");

        image.src = $(id).toDataURL("image/png");

        image.alt = title;

        area.appendChild(image);

    }

    area.append(

        makeElement("h2", "", "훈련 메모"),

        makeElement("p", "", $("sessionNote").value),

        makeElement(

            "p",

            "print-footer",

            "영상 기반 측정 및 추정 결과 · SILVERSTAR SHOT AI"

        )

    );

    window.print();

}

/* =========================================================
   27. SYSTEM DIAGNOSTICS
========================================================= */

async function runDiagnostics() {

    closeAllDialogs();

    const container = $("diagnosticResults");

    container.replaceChildren();

    const checks = [

        [

            "보안 연결",

            window.isSecureContext,

            "HTTPS 연결 필요"

        ],

        [

            "카메라 API",

            Boolean(navigator.mediaDevices?.getUserMedia),

            "지원하지 않음"

        ],

        [

            "카메라 연결",

            state.cameraReady,

            "연결 전"

        ],

        [

            "AI 자세인식",

            Boolean(state.poseModel),

            "모델 로딩 전 또는 실패"

        ],

        [

            "농구공 추적",

            checked("enableBallTracking"),

            "비활성화"

        ],

        [

            "골대 설정",

            Boolean(state.hoop),

            "림 위치 지정 필요"

        ],

        [

            "영상 녹화",

            Boolean(

                window.MediaRecorder &&

                $("exportCanvas").captureStream

            ),

            "브라우저 지원 제한"

        ],

        [

            "화면 꺼짐 방지",

            Boolean(navigator.wakeLock),

            "지원 제한"

        ],

        [

            "음성 안내",

            "speechSynthesis" in window,

            "지원 제한"

        ]

    ];

    for (const [name, success, failure] of checks) {

        const row = makeElement(

            "div",

            `diagnostic-item ${success ? "success" : "warning"}`

        );

        row.append(

            makeElement("span", "", name),

            makeElement(

                "strong",

                "",

                success ? "정상" : failure

            )

        );

        container.appendChild(row);

    }

    openDialog("diagnosticDialog");

}

/* =========================================================
   28. MAIN RENDER LOOP
========================================================= */

function startFrameLoop() {

    cancelAnimationFrame(state.frameRequest);

    state.lastFpsUpdate = now();

    state.cameraFrames = 0;

    state.poseFrames = 0;

    state.frameRequest =
        requestAnimationFrame(frameLoop);

}

function frameLoop(timestamp) {

    if (!state.cameraReady) return;

    state.frameRequest =
        requestAnimationFrame(frameLoop);

    if (
        document.hidden ||
        video.readyState < 2 ||
        !video.videoWidth
    ) return;

    if (timestamp - state.lastTimerUpdate >= 150) {

        state.lastTimerUpdate = timestamp;

        if (state.running) updateTimer();

    }

    if (

        state.running &&

        !state.paused &&

        timestamp - state.lastAutosave > 5000

    ) {

        state.lastAutosave = timestamp;

        if (checked("enableAutoSave")) saveRecovery();

    }

    if (video.currentTime === state.lastVideoTime) return;

    state.lastVideoTime = video.currentTime;

    state.cameraFrames++;

    if (!state.paused || state.calibration) {

        try {

            processPose(timestamp);

            processBall(timestamp);

        } catch (error) {

            console.error("Frame processing error", error);

        }

    }

    if (state.calibration) {

        drawCalibrationPoints();

    }

    if (

        state.recorder?.state === "recording" &&

        timestamp - state.lastExportFrame >= 41

    ) {

        state.lastExportFrame = timestamp;

        composeCameraFrame(

            checked("recordWithOverlays")

        );

    }

    collectReplayFrame(timestamp);

    if (timestamp - state.lastFpsUpdate >= 1000) {

        const elapsed =
            timestamp - state.lastFpsUpdate;

        state.cameraFPS = Math.round(

            state.cameraFrames * 1000 / elapsed

        );

        state.poseFPS = Math.round(

            state.poseFrames * 1000 / elapsed

        );

        setText("cameraFps", `${state.cameraFPS} FPS`);

        setText("poseFps", `AI ${state.poseFPS} FPS`);

        state.cameraFrames = 0;

        state.poseFrames = 0;

        state.lastFpsUpdate = timestamp;

    }

}

/* =========================================================
   29. SETTINGS EVENTS
========================================================= */

function toggleSetting(id) {

    $(id).checked = !$(id).checked;

    applyDisplaySettings();

    writeStorage(STORAGE.settings, readSettings());

    drawPose(state.selectedPose);

    drawTrajectories();

}

$("settingsForm").addEventListener("input", event => {

    updateRangeOutputs();

    if (

        [
            "showSkeleton",
            "showAngles",
            "showLandmarks",
            "skeletonColor",
            "angleColor",
            "landmarkColor",
            "skeletonWidth",
            "landmarkRadius"
        ].includes(event.target.id)

    ) {

        drawPose(state.selectedPose);

    }

});

$("settingsForm").addEventListener("submit", async event => {

    event.preventDefault();

    const next = readSettings();

    const previous = state.settingsSnapshot || {};

    const cameraKeys = [

        "cameraFacing",

        "cameraDevice",

        "cameraResolution",

        "cameraFrameRate"

    ];

    const poseKeys = [

        "poseModelType",

        "maxPoseCount",

        "detectionConfidence",

        "trackingConfidence",

        "preferGPU"

    ];

    const cameraChanged =
        cameraKeys.some(key => next[key] !== previous[key]);

    const poseChanged =
        poseKeys.some(key => next[key] !== previous[key]);

    if (cameraChanged && state.running) {

        toast(

            "카메라 변경은 훈련 종료 후 가능합니다.",

            "warning"

        );

        return;

    }

    if (next.ballTrackingMode === "detector") {

        $("ballTrackingMode").value = "color-motion";

        next.ballTrackingMode = "color-motion";

        toast(

            "전용 농구공 AI 모델이 연결되지 않아 색상·모션 추적을 사용합니다.",

            "warning",

            4500

        );

    }

    writeStorage(STORAGE.settings, next);

    state.settingsSnapshot = next;

    closeDialog("settingsDialog");

    applyDisplaySettings();

    if (!checked("enablePose")) {

        state.poseGeneration++;

        state.poseModel?.close?.();

        state.poseModel = null;

        state.selectedPose = null;

        state.currentAngles = {};

        clearCanvas("poseCanvas");

        clearCanvas("angleCanvas");

        updateAnglePanel({});

        statusChip("person", "disabled", "AI 꺼짐");

    }

    if (!checked("enableBallTracking")) {

        state.ball = null;

        state.ballTrail = [];

        resetShotDetector();

        clearCanvas("ballCanvas");

        clearCanvas("trajectoryCanvas");

        clearCanvas("trajectoryHistoryCanvas");

        statusChip("ball", "disabled", "공 추적 꺼짐");

    }

    if (cameraChanged && state.cameraReady) {

        removeStorage(STORAGE.hoop);

        await startCamera();

    } else if (

        state.cameraReady &&

        checked("enablePose") &&

        (poseChanged || !state.poseModel)

    ) {

        initializePose();

    }

    if (checked("keepScreenAwake")) {

        requestWakeLock();

    } else {

        releaseWakeLock();

    }

    drawHoop();

    drawTrajectories();

    toast("설정을 저장했습니다.", "success");

});

/* =========================================================
   30. TRAINING MODE EVENTS
========================================================= */

function chooseTrainingMode(mode) {

    state.selectedMode = mode;

    $$(".training-mode-card").forEach(button => {

        const selected = button.dataset.mode === mode;

        button.classList.toggle("selected", selected);

        button.setAttribute(

            "aria-pressed",

            String(selected)

        );

    });

    visible("modeTargetField", mode !== "free");

    const defaults = {

        attempts: 100,

        makes: 50,

        streak: 10,

        time: 5

    };

    const labels = {

        attempts: "목표 시도 횟수",

        makes: "목표 성공 횟수",

        streak: "목표 연속 성공 횟수",

        time: "훈련 시간(분)"

    };

    if (mode !== "free") {

        $("modeTargetInput").value = defaults[mode];

        $("modeTargetInput").max =
            mode === "time" ? 180 : 1000;

        setText("modeTargetTitle", labels[mode]);

    }

}

$$(".training-mode-card").forEach(button => {

    button.addEventListener("click", () => {

        chooseTrainingMode(button.dataset.mode);

    });

});

/* =========================================================
   31. GLOBAL BUTTON HANDLER
========================================================= */

async function handleAction(action, button) {

    switch (action) {

        case "start-camera":

            await startCamera();

            break;

        case "switch-camera":

            await switchCamera();

            break;

        case "exit-camera":

            closeAllDialogs();

            await exitCamera();

            break;

        case "fullscreen":

            await toggleFullscreen();

            break;

        case "open-settings":

            closeAllDialogs();

            state.settingsSnapshot = readSettings();

            updateStorageInfo();

            openDialog("settingsDialog");

            break;

        case "close-dialog":

            button.closest("dialog")?.close();

            break;

        case "open-more":

            openDialog("moreDialog");

            break;

        case "open-mode":

            if (state.running) {

                toast("훈련 종료 후 모드를 변경해주세요.", "warning");

                return;

            }

            closeAllDialogs();

            openDialog("modeDialog");

            break;

        case "toggle-session":

            if (state.running) {

                await finishSession();

            } else {

                openDialog("modeDialog");

            }

            break;

        case "start-session":

            await startSession();

            break;

        case "pause-session":

            if (state.paused) {

                resumeSession();

            } else {

                pauseSession();

            }

            break;

        case "resume-session":

            resumeSession();

            break;

        case "finish-session":

            await finishSession();

            break;

        case "capture":

            captureFrame();

            break;

        case "undo":

            undoShot();

            break;

        case "redo":

            redoShot();

            break;

        case "manual-make":

            addShot("made");

            break;

        case "manual-miss":

            addShot("missed");

            break;

        case "correct-last-shot":

            correctLastShot();

            break;

        case "open-pending":

            renderPendingShots();

            break;

        case "toggle-skeleton":

            toggleSetting("showSkeleton");

            break;

        case "toggle-angles":

            toggleSetting("showAngles");

            break;

        case "toggle-trajectory":

            toggleSetting("showTrajectory");

            break;

        case "toggle-angle-panel":

            closeAllDialogs();

            toggleSetting("showAnglePanel");

            break;

        case "collapse-angles":

            $("showAnglePanel").checked = false;

            applyDisplaySettings();

            break;

        case "toggle-clean-mode":

            document.body.classList.toggle("clean-mode");

            break;

        case "select-person":

            beginCalibration("person");

            break;

        case "select-hoop":

            beginCalibration("hoop");

            break;

        case "sample-ball-color":

            beginCalibration("ball");

            break;

        case "auto-detect-hoop":

            autoDetectHoop();

            break;

        case "reset-hoop":

            state.hoop = null;

            removeStorage(STORAGE.hoop);

            resetShotDetector();

            drawHoop();

            toast("골대 위치를 초기화했습니다.");

            break;

        case "confirm-calibration":

            finishCalibration();

            break;

        case "cancel-calibration":

            cancelCalibration();

            break;

        case "reset-calibration":

            state.calibrationPoints = [];

            state.pendingCapture = null;

            $("confirmCalibrationBtn").disabled = true;

            setText(

                "calibrationStep",

                state.calibration === "hoop"

                    ? "1 / 2"

                    : "1 / 1"

            );

            drawCalibrationPoints();

            break;

        case "clear-trajectories":

            state.pastTrajectories = [];

            state.ballTrail = [];

            resetShotDetector();

            drawTrajectories();

            closeAllDialogs();

            toast("화면의 궤적을 지웠습니다.");

            break;

        case "open-shot-map":

            openShotMap();

            break;

        case "clear-shot-location":

            state.temporaryLocation = null;

            state.selectedLocation = null;

            drawCourt();

            setText("courtLocationInfo", "위치 미설정");

            break;

        case "confirm-shot-location":

            state.selectedLocation =
                state.temporaryLocation
                    ? { ...state.temporaryLocation }
                    : null;

            drawCourt();

            closeDialog("shotMapDialog");

            break;

        case "test-sound":

            initializeAudio();

            playTone(880, 0.16);

            setTimeout(() => playTone(1320, 0.23), 130);

            speak("실버스타 슈팅 분석입니다.");

            break;

        case "reset-settings":

            applySettings(defaultSettings);

            toast("기본값을 적용했습니다. 저장을 눌러주세요.");

            break;

        case "run-diagnostics":

            await runDiagnostics();

            break;

        case "open-history":

            closeAllDialogs();

            renderHistory();

            openDialog("historyDialog");

            break;

        case "save-session":

            if (state.viewedSession) {

                state.viewedSession.note =
                    $("sessionNote").value;

                if (storeSession(state.viewedSession)) {

                    if (
                        state.viewedSession.id ===
                        state.session?.id
                    ) {

                        removeStorage(STORAGE.recovery);

                    }

                    toast("훈련 기록 저장 완료", "success");

                }

            }

            break;

        case "close-result":

            closeDialog("resultDialog");

            break;

        case "new-session":

            if (state.running) {

                toast("현재 훈련을 먼저 종료해주세요.", "warning");

                return;

            }

            closeAllDialogs();

            if (!state.cameraReady) {

                await startCamera();

            }

            if (state.cameraReady) {

                openDialog("modeDialog");

            }

            break;

        case "export-session-csv":

            exportCSV(state.viewedSession);

            break;

        case "export-result-image":

            exportResultImage();

            break;

        case "print-result":

            printResult();

            break;

        case "download-video":

            downloadRecording();

            break;

        case "backup-history":

            backupHistory();

            break;

        case "restore-history":

            $("backupInput").click();

            break;

        case "recover-session": {

            const record = readStorage(STORAGE.recovery);

            if (record && Array.isArray(record.shots)) {

                record.finished = true;

                if (storeSession(record)) {

                    removeStorage(STORAGE.recovery);

                    renderResult(record);

                }

            }

            break;

        }

        case "dismiss-recovery":

            closeDialog("recoveryDialog");

            break;

        case "retry": {

            closeDialog("errorDialog");

            if (state.latestErrorRetry) {

                await state.latestErrorRetry();

            }

            break;

        }

        case "close-replay":

        case "return-to-camera":

            closeReplay();

            break;

        case "cancel-loading":

            state.countdownToken++;

            loading(false);

            break;

    }

}

/* =========================================================
   32. EVENT LISTENERS
========================================================= */

document.addEventListener("click", async event => {

    const replayButton =

        event.target.closest("[data-replay-speed]");

    if (replayButton) {

        $("replaySpeed").value =

            replayButton.dataset.replaySpeed;

        $("replayVideo").playbackRate =

            Number(replayButton.dataset.replaySpeed);

        $$("[data-replay-speed]").forEach(button => {

            button.classList.toggle(

                "active",

                button === replayButton

            );

        });

        return;

    }

    const button =
        event.target.closest("[data-action]");

    if (!button || button.disabled) return;

    try {

        await handleAction(

            button.dataset.action,

            button

        );

    } catch (error) {

        showError(

            "기능을 실행하는 중 오류가 발생했습니다.",

            error

        );

    }

});

$("interactionCanvas").addEventListener(

    "pointerdown",

    handleCalibrationPointer

);

$("backupInput").addEventListener("change", async event => {

    const file = event.target.files?.[0];

    await restoreHistory(file);

    event.target.value = "";

});

$("historyDateFilter").addEventListener(

    "change",

    renderHistory

);

$("historySort").addEventListener(

    "change",

    renderHistory

);

$("settingsDialog").addEventListener("cancel", () => {

    if (state.settingsSnapshot) {

        applySettings(state.settingsSnapshot);

    }

});

video.addEventListener("loadedmetadata", resizeStage);

video.addEventListener("resize", () => {

    if (!state.cameraReady) return;

    resetTracking();

    resizeStage();

    if (

        state.hoop &&

        Math.abs(

            state.hoop.aspect -

            video.videoWidth / video.videoHeight

        ) > 0.05

    ) {

        state.hoop = null;

        drawHoop();

        guidance("화면 방향이 변경되어 골대 재설정이 필요합니다.");

    }

});

let resizeTimer = null;

function scheduleResize() {

    clearTimeout(resizeTimer);

    resizeTimer = setTimeout(() => {

        resizeStage();

        drawCourt();

    }, 150);

}

window.addEventListener("resize", scheduleResize);

window.addEventListener("orientationchange", scheduleResize);

document.addEventListener("fullscreenchange", scheduleResize);

window.visualViewport?.addEventListener(

    "resize",

    scheduleResize

);

document.addEventListener("visibilitychange", () => {

    if (document.hidden) {

        if (state.running && !state.paused) {

            pauseSession();

        }

        saveRecovery();

    } else {

        requestWakeLock();

        scheduleResize();

        if (state.cameraReady && video.paused) {

            video.play().catch(() => {

                guidance("카메라를 다시 시작해주세요.");

            });

        }

    }

});

window.addEventListener("pagehide", () => {

    saveRecovery();

    releaseWakeLock();

});

document.addEventListener("keydown", event => {

    if (

        event.target.matches("input, textarea, select") ||

        document.querySelector("dialog[open]")

    ) return;

    if (event.key === "Escape" && state.calibration) {

        cancelCalibration();

        return;

    }

    if (!state.cameraReady) return;

    if (event.code === "Space") {

        event.preventDefault();

        if (state.running) {

            if (state.paused) resumeSession();

            else pauseSession();

        } else {

            openDialog("modeDialog");

        }

    }

    if (event.key.toLowerCase() === "m") {

        addShot("made");

    }

    if (event.key.toLowerCase() === "x") {

        addShot("missed");

    }

    if (

        (event.ctrlKey || event.metaKey) &&

        event.key.toLowerCase() === "z"

    ) {

        event.preventDefault();

        if (event.shiftKey) redoShot();

        else undoShot();

    }

    if (

        (event.ctrlKey || event.metaKey) &&

        event.key.toLowerCase() === "y"

    ) {

        event.preventDefault();

        redoShot();

    }

});

/* =========================================================
   33. APPLICATION START
========================================================= */

function initializeApp() {

    Object.assign(defaultSettings, readSettings());

    const settings = readStorage(STORAGE.settings, {});

    applySettings(settings);

    state.settingsSnapshot = readSettings();

    /*
       전용 농구공 객체 탐지 모델 미탑재.
       현재 버전에서는 실제 구현된 방식만 선택 가능.
    */

    const detectorOption =

        $("ballTrackingMode")

            .querySelector('option[value="detector"]');

    if (detectorOption) {

        detectorOption.disabled = true;

        detectorOption.textContent =
            "전용 AI 모델 준비 중";

    }

    if (valueOf("ballTrackingMode") === "detector") {

        $("ballTrackingMode").value = "color-motion";

    }

    resizeStage();

    chooseTrainingMode("free");

    updateScore();

    drawCourt();

    updateStorageInfo();

    icons();

    setText(

        "recordingSupport",

        window.MediaRecorder && $("exportCanvas").captureStream

            ? "지원"

            : "지원 제한"

    );

    setText(

        "ballSystemStatus",

        "색상·모션 추적 준비"

    );

    if (!window.isSecureContext) {

        const permission = $("welcomePermission");

        permission.textContent =
            "카메라 사용을 위해 HTTPS 주소에서 실행해주세요.";

    }

    const recovery = readStorage(STORAGE.recovery);

    if (

        recovery &&

        Array.isArray(recovery.shots) &&

        recovery.shots.length > 0

    ) {

        const stats = getStats(recovery);

        setText(

            "recoverySummary",

            `${formatDate(recovery.createdAt)} · ` +

            `${stats.made}/${stats.attempts} · ` +

            `${formatTime(recovery.duration)}`

        );

        openDialog("recoveryDialog");

    }

    console.info(

        "%c SILVERSTAR SHOT AI V1.0 ",

        "background:#005eff;color:white;" +

        "font-size:16px;font-weight:900;padding:8px;"

    );

    console.info("Application initialized.");

}

initializeApp();

/* =========================================================
   END OF SILVERSTAR SHOT AI
========================================================= */