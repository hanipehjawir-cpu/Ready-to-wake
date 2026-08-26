// URL Model Teachable Machine. Ganti dengan URL modelmu.
const MODEL_URL = "https://teachablemachine.withgoogle.com/models/yEDsIFPfr/";

let model, webcam, maxPredictions;
let labels = [];
let targetLabel = "";
let alarmTime = null;
let alarmCheckInterval = null;
let isAlarmRinging = false;
let successDuration = 0;
const THRESHOLD = 0.80; // 80% confidence
const SUCCESS_FRAMES = 30; // ~1 detik tahan barang

// Elemen UI
const loadingSec = document.getElementById("loading");
const setupSec = document.getElementById("setup-section");
const challengeSec = document.getElementById("challenge-section");
const successSec = document.getElementById("success-section");

const timeInput = document.getElementById("alarm-time");
const btnSave = document.getElementById("btn-save");
const btnCancel = document.getElementById("btn-cancel");
const btnReset = document.getElementById("btn-reset");
const activeAlarmDiv = document.getElementById("active-alarm");
const alarmDisplay = document.getElementById("alarm-display");

const targetItemEl = document.getElementById("target-item");
const camContainer = document.getElementById("camera-container");
const detLabel = document.getElementById("detection-label");
const detProgress = document.getElementById("detection-progress");
const itemList = document.getElementById("item-list");
const alarmAudio = document.getElementById("alarm-audio");

// 1. Inisialisasi Model
async function initModel() {
    const modelURL = MODEL_URL + "model.json";
    const metadataURL = MODEL_URL + "metadata.json";

    try {
        model = await tmImage.load(modelURL, metadataURL);
        maxPredictions = model.getTotalClasses();
        
        // Ambil label, abaikan "Background" atau "Kosong"
        labels = model.getClassLabels().filter(l => l.toLowerCase() !== "background" && l.toLowerCase() !== "kosong");
        
        labels.forEach(l => {
            const li = document.createElement("li");
            li.textContent = l;
            itemList.appendChild(li);
        });

        loadingSec.classList.add("hidden");
        setupSec.classList.remove("hidden");
        
        loadAlarm();
    } catch (e) {
        console.error(e);
        loadingSec.innerHTML = "<p>Gagal muat model. Periksa URL / koneksi.</p>";
    }
}

// 2. Manajemen Alarm
function loadAlarm() {
    const saved = localStorage.getItem("alarmTime");
    if (saved) {
        alarmTime = saved;
        timeInput.value = saved;
        showActiveAlarmUI();
        startAlarmCheck();
    }
}

btnSave.addEventListener("click", () => {
    if (!timeInput.value) return alert("Pilih waktu alarm!");
    alarmTime = timeInput.value;
    localStorage.setItem("alarmTime", alarmTime);
    showActiveAlarmUI();
    startAlarmCheck();
});

btnCancel.addEventListener("click", () => {
    alarmTime = null;
    localStorage.removeItem("alarmTime");
    hideActiveAlarmUI();
    stopAlarmCheck();
});

function showActiveAlarmUI() {
    alarmDisplay.textContent = alarmTime;
    activeAlarmDiv.classList.remove("hidden");
}

function hideActiveAlarmUI() {
    timeInput.value = "";
    activeAlarmDiv.classList.add("hidden");
}

function startAlarmCheck() {
    if (alarmCheckInterval) clearInterval(alarmCheckInterval);
    alarmCheckInterval = setInterval(checkTime, 1000);
}

function stopAlarmCheck() {
    if (alarmCheckInterval) clearInterval(alarmCheckInterval);
}

function checkTime() {
    if (!alarmTime || isAlarmRinging) return;
    
    const now = new Date();
    const currentHrs = now.getHours().toString().padStart(2, '0');
    const currentMins = now.getMinutes().toString().padStart(2, '0');
    const currentTime = `${currentHrs}:${currentMins}`;
    
    if (currentTime === alarmTime) {
        triggerAlarm();
    }
}

// 3. Trigger Alarm & Kamera
async function triggerAlarm() {
    isAlarmRinging = true;
    stopAlarmCheck();
    
    setupSec.classList.add("hidden");
    challengeSec.classList.remove("hidden");
    
    // Pilih barang acak
    targetLabel = labels[Math.floor(Math.random() * labels.length)];
    targetItemEl.textContent = targetLabel;
    
    alarmAudio.play().catch(e => console.log("Audio autoplay blokir:", e));
    
    // Setup Kamera
    const flip = true; 
    webcam = new tmImage.Webcam(400, 400, flip);
    try {
        await webcam.setup();
        await webcam.play();
        window.requestAnimationFrame(loop);
        
        camContainer.innerHTML = "";
        camContainer.appendChild(webcam.canvas);
    } catch (e) {
        console.error(e);
        alert("Gagal akses kamera. Izinkan akses!");
    }
}

// 4. Deteksi Real-time
async function loop() {
    if (!isAlarmRinging) return;
    webcam.update();
    await predict();
    window.requestAnimationFrame(loop);
}

async function predict() {
    const predictions = await model.predict(webcam.canvas);
    let targetPred = predictions.find(p => p.className === targetLabel);
    
    if (targetPred) {
        const conf = targetPred.probability;
        const percent = Math.round(conf * 100);
        
        detLabel.textContent = `${targetPred.className} (${percent}%)`;
        detProgress.style.width = `${percent}%`;
        
        if (conf >= THRESHOLD) {
            successDuration++;
            if (successDuration >= SUCCESS_FRAMES) {
                stopAlarm();
            }
        } else {
            successDuration = 0;
        }
    }
}

// 5. Berhenti Alarm
function stopAlarm() {
    isAlarmRinging = false;
    successDuration = 0;
    
    alarmAudio.pause();
    alarmAudio.currentTime = 0;
    webcam.stop();
    
    challengeSec.classList.add("hidden");
    successSec.classList.remove("hidden");
    
    hideActiveAlarmUI();
}

btnReset.addEventListener("click", () => {
    successSec.classList.add("hidden");
    setupSec.classList.remove("hidden");
    loadAlarm(); // Muat ulang alarm jika masih tersimpan
});

// Mulai aplikasi
initModel();
