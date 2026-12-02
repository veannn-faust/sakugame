// Memory Card Upgrade - TAHAP A LENGKAP
document.addEventListener("DOMContentLoaded", function() {
// ===== KONFIGURASI LEVEL =====
const LEVEL_CONFIG = {
  'mudah': { gridCols: 4, gridRows: 3, pasangan: 6, targetWaktu: 60, pengali: 1.0 },
  'sedang': { gridCols: 4, gridRows: 4, pasangan: 8, targetWaktu: 90, pengali: 1.5 },
  'sulit': { gridCols: 6, gridRows: 4, pasangan: 12, targetWaktu: 150, pengali: 2.0 }
};

// ===== KONFIGURASI TEMA =====
const TEMA_KARTU = {
  'TKJ': ["📡", "🖥️", "🔌", "💾", "🌐", "🔒", "🖨️", "📶", "⌨️", "🖱️", "🔧", "🗄️"],
  'Hewan': ["🐱", "🐶", "🦊", "🐼", "🐸", "🦁", "🐵", "🐯", "🐰", "🐨", "🐧", "🐙"],
  'Buah': ["🍎", "🍌", "🍇", "🍉", "🍓", "🍍", "🍒", "🥝", "🍑", "🍋", "🥭", "🍐"],
  'Luar Angkasa': ["🚀", "🪐", "🌙", "⭐", "👽", "☄️", "🛰️", "🌍", "🌞", "🛸", "🔭", "🌌"]
};

// ===== STATE GAME =====
let gameState = {
  level: 'mudah',
  tema: 'Hewan',
  modeAcak: false,
  kartu: [],
  kartuTerbuka: [],
  kartuCocok: [],
  jumlahPercobaan: 0,
  skor: 0,
  combo: 1,
  bolehKlik: true,
  timer: { aktif: false, mulai: 0, interval: null, waktu: 0 },
  randomCountdown: 6,
  tebakanSekarang: 0,
  bintang: 0,
  rekorPribadi: {}
};

// ===== ELEMEN DOM =====
const elStartScreen = document.getElementById("startScreen");
const elGameArea = document.getElementById("gameArea");
const elGrid = document.getElementById("grid");
const elSkor = document.getElementById("skor");
const elPercobaan = document.getElementById("percobaan");
const elJumlahCocok = document.getElementById("jumlahCocok");
const elTimer = document.getElementById("timer");
const elCombo = document.getElementById("combo");
const elLevelLabel = document.getElementById("levelLabel");
const elPesanStatus = document.getElementById("pesanStatus");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");
const elRekorDisplay = document.getElementById("rekorDisplay");
const elToggleAcak = document.getElementById("toggleAcak");
const elBtnMulaiGame = document.getElementById("btnMulaiGame");

// ===== LOCAL STORAGE =====
function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('mc_prefs'));
    if (saved) {
      gameState.level = saved.level || 'mudah';
      gameState.tema = saved.tema || 'Hewan';
      gameState.modeAcak = saved.modeAcak || false;
    }
  } catch (e) {}
}

function savePreferences() {
  try {
    localStorage.setItem('mc_prefs', JSON.stringify({
      level: gameState.level,
      tema: gameState.tema,
      modeAcak: gameState.modeAcak
    }));
  } catch (e) {}
}

function loadRekorPribadi() {
  try {
    const saved = JSON.parse(localStorage.getItem('mc_rekords'));
    if (saved) {
      gameState.rekorPribadi = saved;
    }
  } catch (e) {}
}

function saveRekorPribadi() {
  try {
    localStorage.setItem('mc_rekords', JSON.stringify(gameState.rekorPribadi));
  } catch (e) {}
}

// ===== LAYAR PILIHAN AWAL =====
function initStartScreen() {
  // Update tampilan dengan preferences yang tersimpan
  updateButtonActive('.opsi-btn[data-level]', gameState.level, 'level');
  updateButtonActive('.opsi-btn[data-tema]', gameState.tema, 'tema');
  elToggleAcak.checked = gameState.modeAcak;
  
  // Update rekor display
  updateRekorDisplay();
  
  // Event listeners untuk tombol level
  document.querySelectorAll('.opsi-btn[data-level]').forEach(btn => {
    btn.addEventListener('click', function() {
      gameState.level = this.dataset.level;
      updateButtonActive('.opsi-btn[data-level]', gameState.level, 'level');
      updateRekorDisplay();
      savePreferences();
    });
  });
  
  // Event listeners untuk tombol tema
  document.querySelectorAll('.opsi-btn[data-tema]').forEach(btn => {
    btn.addEventListener('click', function() {
      gameState.tema = this.dataset.tema;
      updateButtonActive('.opsi-btn[data-tema]', gameState.tema, 'tema');
      updateRekorDisplay();
      savePreferences();
    });
  });
  
  // Event listener untuk toggle acak
  elToggleAcak.addEventListener('change', function() {
    gameState.modeAcak = this.checked;
    savePreferences();
  });
  
  // Tombol mulai game
  elBtnMulaiGame.addEventListener('click', mulaiGame);
}

function updateButtonActive(selector, value, dataAttr) {
  document.querySelectorAll(selector).forEach(btn => {
    btn.classList.toggle('active', btn.dataset[dataAttr] === value);
  });
}

function updateRekorDisplay() {
  const key = `${gameState.level}_${gameState.tema}_${gameState.modeAcak ? 'acak' : 'normal'}`;
  const rekor = gameState.rekorPribadi[key];
  
  if (rekor) {
    elRekorDisplay.innerHTML = `
      <div class="rekor-item">
        <strong>${rekor.skor} poin</strong> (${rekor.waktu}s, ${rekor.percobaan} percobaan)
      </div>
    `;
  } else {
    elRekorDisplay.innerHTML = '<span class="rekor-none">Belum ada rekor</span>';
  }
}

// ===== FUNGSI UTAMA GAME =====
function acakKartu(level, tema) {
  const config = LEVEL_CONFIG[level];
  const temaEmoji = TEMA_KARTU[tema].slice(0, config.pasangan);
  const pasangan = [...temaEmoji, ...temaEmoji];
  
  // Fisher-Yates shuffle
  for (let i = pasangan.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pasangan[i], pasangan[j]] = [pasangan[j], pasangan[i]];
  }
  return pasangan;
}

function mulaiGame() {
  const config = LEVEL_CONFIG[gameState.level];
  
  if (window.SakuGameHelper) SakuGameHelper.startSession("memory-card");

  // Reset state
  gameState.kartu = acakKartu(gameState.level, gameState.tema);
  gameState.kartuTerbuka = [];
  gameState.kartuCocok = [];
  gameState.jumlahPercobaan = 0;
  gameState.skor = 0;
  gameState.combo = 1;
  gameState.bolehKlik = true;
  gameState.randomCountdown = 6;
  gameState.tebakanSekarang = 0;
  gameState.bintang = 0;
  
  // Stop timer sebelumnya
  stopTimer();
  
  // Switch to game area
  elStartScreen.style.display = 'none';
  elGameArea.style.display = 'block';
  
  // Update tampilan
  elLevelLabel.textContent = gameState.level.charAt(0).toUpperCase() + gameState.level.slice(1);
  elSkor.textContent = '0';
  elPercobaan.textContent = '0';
  elJumlahCocok.textContent = `0/${config.pasangan}`;
  elTimer.textContent = gameState.level === 'sulit' ? '02:30' : '00:00';
  elCombo.textContent = 'x1';
  elPesanStatus.textContent = '';
  elBtnMainLagi.style.display = 'none';
  
  gambarGrid();
}

// ===== TIMER =====
function startTimer() {
  if (gameState.timer.aktif) return;
  gameState.timer.aktif = true;
  gameState.timer.mulai = Date.now();
  
  gameState.timer.interval = setInterval(() => {
    const config = LEVEL_CONFIG[gameState.level];
    const waktuLalu = Math.floor((Date.now() - gameState.timer.mulai) / 1000);
    gameState.timer.waktu = waktuLalu;
    
    if (gameState.level === 'sulit') {
      const sisa = Math.max(0, config.targetWaktu - waktuLalu);
      const mmSisa = Math.floor(sisa / 60).toString().padStart(2, '0');
      const ssSisa = (sisa % 60).toString().padStart(2, '0');
      elTimer.textContent = `${mmSisa}:${ssSisa}`;
      if (sisa <= 0) {
        akhirGame(true); // Kalah karena waktu habis
      }
    } else {
      const mm = Math.floor(waktuLalu / 60).toString().padStart(2, '0');
      const ss = (waktuLalu % 60).toString().padStart(2, '0');
      elTimer.textContent = `${mm}:${ss}`;
    }
  }, 500);
}

function stopTimer() {
  if (gameState.timer.interval) {
    clearInterval(gameState.timer.interval);
  }
  gameState.timer.aktif = false;
}

// ===== RENDER GRID =====
function gambarGrid() {
  const config = LEVEL_CONFIG[gameState.level];
  
  // Set CSS grid
  elGrid.style.gridTemplateColumns = `repeat(${config.gridCols}, 1fr)`;
  elGrid.style.gridTemplateRows = `repeat(${config.gridRows}, 1fr)`;
  elGrid.style.gridTemplateColumns = `repeat(${config.gridCols}, minmax(60px, 1fr))`;
  
  elGrid.innerHTML = "";
  gameState.kartu.forEach((emoji, i) => {
    const kartuEl = document.createElement("div");
    kartuEl.className = "kartu-memori";
    kartuEl.id = `kartu-${i}`;

    if (gameState.kartuTerbuka.includes(i) || gameState.kartuCocok.includes(i)) {
      kartuEl.classList.add("terbuka");
    }
    if (gameState.kartuCocok.includes(i)) {
      kartuEl.classList.add("cocok");
    }

    kartuEl.innerHTML = `
      <div class="kartu-inner">
        <div class="kartu-depan">?</div>
        <div class="kartu-belakang">${emoji}</div>
      </div>
    `;

    kartuEl.addEventListener("click", () => klikKartu(i));
    elGrid.appendChild(kartuEl);
  });
}

// ===== LOGIKA KLIK KARTU =====
function klikKartu(index) {
  if (!gameState.bolehKlik) return;
  if (gameState.kartuTerbuka.includes(index) || gameState.kartuCocok.includes(index)) return;
  if (gameState.kartuTerbuka.length >= 2) return;

  // Suara flip
  if (typeof SoundManager !== "undefined") SoundManager.playFlip();

  // Mulai timer pada klik pertama
  if (gameState.jumlahPercobaan === 0 && gameState.kartuTerbuka.length === 0) {
    startTimer();
  }

  gameState.kartuTerbuka.push(index);
  gambarGrid();

  if (gameState.kartuTerbuka.length === 2) {
    gameState.jumlahPercobaan++;
    gameState.tebakanSekarang++;
    elPercobaan.textContent = gameState.jumlahPercobaan;
    gameState.bolehKlik = false;

    const [a, b] = gameState.kartuTerbuka;
    if (gameState.kartu[a] === gameState.kartu[b]) {
      // Pasangan cocok
      if (typeof SoundManager !== "undefined") SoundManager.playMatch();
      
      // Tambah efek glow pada kartu
      const kartuElA = document.getElementById(`kartu-${a}`);
      const kartuElB = document.getElementById(`kartu-${b}`);
      if (kartuElA) kartuElA.classList.add("cocok");
      if (kartuElB) kartuElB.classList.add("cocok");
      
      // Update skor dengan combo
      const poinPasangan = 10 * gameState.combo;
      gameState.skor = Math.max(0, gameState.skor + poinPasangan);
      
      // Naikkan combo (maks 5)
      gameState.combo = Math.min(gameState.combo + 1, 5);
      elCombo.textContent = `x${gameState.combo}`;
      
      // Reset random countdown untuk mode acak
      if (gameState.modeAcak) {
        gameState.randomCountdown = 6;
      }
      
      setTimeout(() => {
        gameState.kartuCocok.push(a, b);
        elSkor.textContent = gameState.skor;
        
        const config = LEVEL_CONFIG[gameState.level];
        elJumlahCocok.textContent = `${gameState.kartuCocok.length / 2}/${config.pasangan}`;
        
        gameState.kartuTerbuka = [];
        gameState.bolehKlik = true;
        gambarGrid();

        // Cek apakah game selesai
        if (gameState.kartuCocok.length === gameState.kartu.length) {
          if (typeof SoundManager !== "undefined") SoundManager.playWinMemory();
          showConfetti();
          setTimeout(() => akhirGame(false), 800); // Tunggu confetti sebentar
        }
      }, 600); // Tunggu animasi glow selesai
    } else {
      // Pasangan salah
      if (typeof SoundManager !== "undefined") SoundManager.playMismatch();
      
      // Tambah efek shake pada kartu
      const kartuElA = document.getElementById(`kartu-${a}`);
      const kartuElB = document.getElementById(`kartu-${b}`);
      if (kartuElA) kartuElA.classList.add("shake");
      if (kartuElB) kartuElB.classList.add("shake");
      
      // Kurangi skor
      gameState.skor = Math.max(0, gameState.skor - 2);
      elSkor.textContent = gameState.skor;
      
      // Reset combo
      gameState.combo = 1;
      elCombo.textContent = 'x1';
      
      // Mode acak: kurangi countdown
      if (gameState.modeAcak) {
        gameState.randomCountdown--;
        
        // TAHAP C: Acak kartu jika countdown habis
        if (gameState.randomCountdown <= 0) {
          setTimeout(() => {
            acakUlangKartuTersisa();
            gameState.randomCountdown = 6; // Reset countdown
          }, 600);
        }
      }
      
      setTimeout(() => {
        // Hapus class shake setelah animasi
        if (kartuElA) kartuElA.classList.remove("shake");
        if (kartuElB) kartuElB.classList.remove("shake");
        
        gameState.kartuTerbuka = [];
        gameState.bolehKlik = true;
        gambarGrid();
      }, 1000);
    }
  }
}

// ===== AKHIR GAME =====
function akhirGame(kalahWaktu) {
  stopTimer();
  gameState.bolehKlik = false;
  
  const config = LEVEL_CONFIG[gameState.level];
  const totalPasangan = config.pasangan;
  const pasanganDidapat = gameState.kartuCocok.length / 2;
  
  let skorAkhir = gameState.skor;
  const waktuMain = gameState.timer.waktu;
  
  // Bonus kecepatan jika menang
  if (!kalahWaktu && pasanganDidapat === totalPasangan) {
    const sisaDetik = Math.max(0, config.targetWaktu - waktuMain);
    const bonusKecepatan = sisaDetik;
    skorAkhir += bonusKecepatan;
    
    // Pengali level
    const pengaliLevel = config.pengali;
    skorAkhir = Math.round(skorAkhir * pengaliLevel);
    
    // Pengali mode acak
    if (gameState.modeAcak) {
      skorAkhir = Math.round(skorAkhir * 1.25);
    }
    
    // Hitung bintang
    const ratio = gameState.jumlahPercobaan / totalPasangan;
    if (ratio <= 1.5) gameState.bintang = 3;
    else if (ratio <= 2.2) gameState.bintang = 2;
    else gameState.bintang = 1;
    
    // Simpan rekor pribadi
    const key = `${gameState.level}_${gameState.tema}_${gameState.modeAcak ? 'acak' : 'normal'}`;
    const rekorLama = gameState.rekorPribadi[key];
    
    if (!rekorLama || skorAkhir > rekorLama.skor) {
      gameState.rekorPribadi[key] = {
        skor: skorAkhir,
        waktu: waktuMain,
        percobaan: gameState.jumlahPercobaan,
        bintang: gameState.bintang
      };
      saveRekorPribadi();
      
      // Tampilkan notifikasi rekor baru
      setTimeout(() => {
        const badge = document.createElement('div');
        badge.textContent = "🏆 REKOR BARU!";
        badge.className = "rekor-baru-notif";
        badge.style.cssText = `
          position: fixed;
          top: 20%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: #fbbf24;
          color: #0f172a;
          padding: 10px 20px;
          border-radius: 20px;
          font-weight: bold;
          font-size: 1.5rem;
          box-shadow: 0 0 20px rgba(251, 191, 36, 0.5);
          z-index: 10001;
          animation: bounceIn 0.8s cubic-bezier(0.36, 0, 0.66, -0.56) infinite alternate;
        `;
        
        if (!document.getElementById('rekor-styles')) {
          const s = document.createElement('style');
          s.id = 'rekor-styles';
          s.textContent = `@keyframes bounceIn { from { transform: translate(-50%, -50%) scale(1); } to { transform: translate(-50%, -50%) scale(1.2); } }`;
          document.head.appendChild(s);
        }
        
        document.body.appendChild(badge);
        setTimeout(() => badge.remove(), 3000);
      }, 500);
    }
    
    // Simpan skor ke backend
    simpanSkor(skorAkhir, waktuMain);
  }
  
  // Tampilkan pesan akhir
  let pesan;
  if (kalahWaktu) {
    pesan = `⏰ Waktu habis! Kamu menemukan ${pasanganDidapat}/${totalPasangan} pasangan.`;
  } else if (pasanganDidapat === totalPasangan) {
    const starEmoji = '⭐'.repeat(gameState.bintang);
    pesan = `🎉 SELESAI! Skor: ${skorAkhir} ${starEmoji} (Waktu: ${waktuMain}s, Percobaan: ${gameState.jumlahPercobaan})`;
  } else {
    pesan = `Game berakhir! ${pasanganDidapat}/${totalPasangan} pasangan ditemukan.`;
  }
  
  elPesanStatus.textContent = pesan;
  elBtnMainLagi.innerHTML = '';
  
  // Tambah dua tombol: Main Lagi dan Ganti Level/Tema
  const btnMainLagi = document.createElement('button');
  btnMainLagi.className = 'btn btn-utama';
  btnMainLagi.textContent = '🔄 Main Lagi';
  btnMainLagi.style.marginRight = '10px';
  
  const btnGantiMode = document.createElement('button');
  btnGantiMode.className = 'btn btn-sekunder';
  btnGantiMode.textContent = '⚙️ Ganti Level/Tema';
  
  elBtnMainLagi.appendChild(btnMainLagi);
  elBtnMainLagi.appendChild(btnGantiMode);
  elBtnMainLagi.style.display = 'block';
  
  // Event listeners
  btnMainLagi.addEventListener('click', function() {
    mulaiGame();
  });
  
  btnGantiMode.addEventListener('click', function() {
    elStartScreen.style.display = 'block';
    elGameArea.style.display = 'none';
    updateRekorDisplay();
  });
}

// ===== SIMPAN SKOR =====
async function simpanSkor(skorAkhir, waktuMain) {
  const extra = {
    level: gameState.level,
    tema: gameState.tema,
    mode_acak: gameState.modeAcak,
    waktu: waktuMain
  };

  let result = null;
  if (window.SakuGameHelper) {
    result = await SakuGameHelper.submitScore("memory-card", skorAkhir, extra);
  } else {
    const nama = localStorage.getItem("namaPemain") || "Anonim";
    try {
      const res = await fetch("/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "memory-card",
          nama: nama,
          skor: skorAkhir,
          guest: true,
          ...extra
        }),
      });
      result = await res.json();
    } catch(e) {
      console.error(e);
    }
  }

  muatLeaderboard();

  if (window.SakuGameHelper && SakuGameHelper.showEndScreen) {
    SakuGameHelper.showEndScreen({
      gameId: "memory-card",
      gameTitle: `Memory Card (${gameState.level})`,
      score: skorAkhir,
      resultData: result,
      onPlayAgain: () => {
        mulaiGame();
      },
      onMainMenu: () => {
        window.location.href = "/";
      }
    });
  }
}

// ===== LOAD LEADERBOARD =====
function muatLeaderboard(level = gameState.level) {
  fetch(`/api/scores/memory-card/${level}`)
    .then((res) => res.json())
    .then((data) => {
      const top5 = data.slice(0, 5);
      elDaftarSkor.innerHTML = "";
      elLevelBadge.textContent = level.charAt(0).toUpperCase() + level.slice(1);
      
      if (top5.length === 0) {
        elDaftarSkor.innerHTML = "<li>Belum ada skor</li>";
        return;
      }
      
      top5.forEach((item, index) => {
        const li = document.createElement("li");
        const waktuStr = item.waktu !== 9999 ? ` (${item.waktu}s)` : '';
        const modeStr = item.mode_acak ? ' 🔀' : '';
        li.textContent = `${index + 1}. ${item.nama} — ${item.skor} poin${waktuStr}${modeStr}`;
        elDaftarSkor.appendChild(li);
      });
    })
    .catch((err) => console.error("Gagal muat leaderboard:", err));
}

// Setup leaderboard tabs
const elLevelBadge = document.getElementById("levelBadge");
const tabButtons = document.querySelectorAll(".tab-btn[data-level]");
if (tabButtons.length > 0) {
  tabButtons.forEach(btn => {
    btn.addEventListener("click", function() {
      const level = this.dataset.level;
      
      // Update active state
      tabButtons.forEach(b => b.classList.remove("active"));
      this.classList.add("active");
      
      // Load leaderboard untuk level tersebut
      muatLeaderboard(level);
    });
  });
}

// ===== CONFETTI EFFECT =====
function showConfetti() {
  const colors = ["#8b5cf6", "#fbbf24", "#10b981", "#3b82f6", "#ef4444", "#ffffff"];
  const confettiCount = 80;
  const container = document.querySelector(".container");
  
  for (let i = 0; i < confettiCount; i++) {
    const confetti = document.createElement("div");
    confetti.className = "confetti-piece";
    
    // Random properties
    const size = Math.random() * 10 + 5;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const startX = Math.random() * 100;
    const endX = startX + (Math.random() * 40 - 20);
    const duration = Math.random() * 1.5 + 1.5;
    
    // Apply styles
    confetti.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      border-radius: ${size < 8 ? '50%' : '20%'};
      top: -20px;
      left: ${startX}%;
      z-index: 9999;
      pointer-events: none;
      animation: confettiFall ${duration}s ease-in forwards;
    `;
    
    // Keyframes via style tag (first time only)
    if (!document.getElementById('confetti-styles')) {
      const styleTag = document.createElement('style');
      styleTag.id = 'confetti-styles';
      styleTag.textContent = `
        @keyframes confettiFall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(500px) rotate(${Math.random() * 360}deg);
            opacity: 0;
            left: ${endX}%;
          }
        }
      `;
      document.head.appendChild(styleTag);
    }
    
    container.appendChild(confetti);
    
    // Auto-remove after animation
    setTimeout(() => {
      confetti.remove();
    }, duration * 1000);
  }
}

// ===== LOGIKA ACAK ULANG (MODE ACAK) =====
function acakUlangKartuTersisa() {
  const kartuTersisaIndex = [];
  const kartuTersisaValue = [];
  
  // Ambil index dan nilai kartu yang belum cocok
  for (let i = 0; i < gameState.kartu.length; i++) {
    if (!gameState.kartuCocok.includes(i)) {
      kartuTersisaIndex.push(i);
      kartuTersisaValue.push(gameState.kartu[i]);
    }
  }
  
  if (kartuTersisaIndex.length <= 2) return; // Tidak perlu acak jika tinggal 1 pasang
  
  // Acak nilai kartu tersisa
  for (let i = kartuTersisaValue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kartuTersisaValue[i], kartuTersisaValue[j]] = [kartuTersisaValue[j], kartuTersisaValue[i]];
  }
  
  // Masukkan kembali ke gameState
  kartuTersisaIndex.forEach((index, i) => {
    gameState.kartu[index] = kartuTersisaValue[i];
    
    // Animasi visual kartu bergeser
    const el = document.getElementById(`kartu-${index}`);
    if (el) {
      el.style.transition = 'all 0.5s ease-in-out';
      el.style.transform = 'scale(0.8) rotate(10deg)';
      setTimeout(() => {
        el.style.transform = 'scale(1) rotate(0deg)';
        gambarGrid(); // Update tampilan nilai kartu
      }, 500);
    }
  });
  
  // Notifikasi ke user
  const notif = document.createElement('div');
  notif.textContent = "🔀 Kartu Diacak!";
  notif.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(139, 92, 246, 0.9);
    color: white;
    padding: 15px 30px;
    border-radius: 30px;
    font-weight: bold;
    z-index: 10000;
    pointer-events: none;
    animation: fadeInOut 1.5s forwards;
  `;
  
  if (!document.getElementById('notif-styles')) {
    const s = document.createElement('style');
    s.id = 'notif-styles';
    s.textContent = `
      @keyframes fadeInOut {
        0% { opacity: 0; transform: translate(-50%, -40%); }
        20% { opacity: 1; transform: translate(-50%, -50%); }
        80% { opacity: 1; transform: translate(-50%, -50%); }
        100% { opacity: 0; transform: translate(-50%, -60%); }
      }
    `;
    document.head.appendChild(s);
  }
  
  document.body.appendChild(notif);
  setTimeout(() => notif.remove(), 1500);
}

// ===== INISIALISASI =====
function init() {
  loadPreferences();
  loadRekorPribadi();
  initStartScreen();
  muatLeaderboard();
}

// SoundManager polyfill/bridge
if (typeof SoundManager === "undefined") {
  window.SoundManager = {
    playFlip: () => console.log("🔊 Flip"),
    playMatch: () => console.log("🔊 Match"),
    playMismatch: () => console.log("🔊 Mismatch"),
    playWinMemory: () => console.log("🔊 Win")
  };
} else {
  // Pastikan method yang dibutuhkan ada
  if (!SoundManager.playFlip) SoundManager.playFlip = () => {};
  if (!SoundManager.playMatch) SoundManager.playMatch = () => {};
  if (!SoundManager.playMismatch) SoundManager.playMismatch = () => {};
  if (!SoundManager.playWinMemory) SoundManager.playWinMemory = () => {};
}

// Start app
init();
});