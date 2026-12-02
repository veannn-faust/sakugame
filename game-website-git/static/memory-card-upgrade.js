// Memory Card Upgrade - TAHAP A: Level, Timer, Combo, Skor Sistem
document.addEventListener("DOMContentLoaded", function() {
// ===== KONFIGURASI LEVEL =====
const LEVEL_CONFIG = {
  'mudah': { gridCols: 4, gridRows: 3, pasangan: 6, targetWaktu: 60 },
  'sedang': { gridCols: 4, gridRows: 4, pasangan: 8, targetWaktu: 90 },
  'sulit': { gridCols: 6, gridRows: 4, pasangan: 12, targetWaktu: 150 }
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
  randomCountdown: 6, // sisa tebakan sebelum kartu diacak ulang
  tebakanSekarang: 0
};

// ===== ELEMEN DOM =====
const elGrid = document.getElementById("grid");
const elSkor = document.getElementById("skor");
const elPercobaan = document.getElementById("percobaan");
const elJumlahCocok = document.getElementById("jumlahCocok");
const elPesanStatus = document.getElementById("pesanStatus");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");

// Elemen header baru
let elTimer = null;
let elCombo = null;

// ===== LOCAL STORAGE =====
function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('mc_prefs'));
    if (saved) {
      gameState.level = saved.level || 'mudah';
      gameState.tema = saved.tema || 'Hewan';
      gameState.modeAcak = saved.modeAcak || false;
    }
  } catch (e) {
    console.log('Gagal load preferences:', e);
  }
}

function savePreferences() {
  try {
    localStorage.setItem('mc_prefs', JSON.stringify({
      level: gameState.level,
      tema: gameState.tema,
      modeAcak: gameState.modeAcak
    }));
  } catch (e) {
    console.log('Gagal save preferences:', e);
  }
}

// ===== LAYAR AWAL (akan dibuat nanti) =====
function showStartScreen() {
  // TODO: Implementasi di TAHAP A bagian 1
  mulaiGame(); // Untuk sekarang langsung mulai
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
  
  // Stop timer sebelumnya
  stopTimer();
  
  // Update tampilan
  elSkor.textContent = gameState.skor;
  elPercobaan.textContent = gameState.jumlahPercobaan;
  elJumlahCocok.textContent = `0/${config.pasangan}`;
  elPesanStatus.textContent = "";
  elBtnMainLagi.style.display = "none";
  
  // Update combo display jika ada
  if (elCombo) {
    elCombo.textContent = `Combo x${gameState.combo}`;
  }
  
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
    
    // Format timer
    const mm = Math.floor(waktuLalu / 60).toString().padStart(2, '0');
    const ss = (waktuLalu % 60).toString().padStart(2, '0');
    
    if (elTimer) {
      if (gameState.level === 'sulit') {
        const sisa = Math.max(0, config.targetWaktu - waktuLalu);
        const mmSisa = Math.floor(sisa / 60).toString().padStart(2, '0');
        const ssSisa = (sisa % 60).toString().padStart(2, '0');
        elTimer.textContent = `${mmSisa}:${ssSisa}`;
        if (sisa <= 0) {
          akhirGame(true); // Kalah karena waktu habis
        }
      } else {
        elTimer.textContent = `${mm}:${ss}`;
      }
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
      
      // Update skor dengan combo
      const poinPasangan = 10 * gameState.combo;
      gameState.skor = Math.max(0, gameState.skor + poinPasangan);
      
      // Naikkan combo (maks 5)
      gameState.combo = Math.min(gameState.combo + 1, 5);
      if (elCombo) {
        elCombo.textContent = `Combo x${gameState.combo}`;
      }
      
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
          akhirGame(false); // Menang
        }
      }, 400);
    } else {
      // Pasangan salah
      if (typeof SoundManager !== "undefined") SoundManager.playMismatch();
      
      // Kurangi skor
      gameState.skor = Math.max(0, gameState.skor - 2);
      elSkor.textContent = gameState.skor;
      
      // Reset combo
      gameState.combo = 1;
      if (elCombo) {
        elCombo.textContent = `Combo x${gameState.combo}`;
      }
      
      // Mode acak: kurangi countdown
      if (gameState.modeAcak) {
        gameState.randomCountdown--;
        if (gameState.randomCountdown <= 0) {
          // TODO: Acak ulang kartu yang belum cocok
          gameState.randomCountdown = 6;
        }
      }
      
      setTimeout(() => {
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
    const pengaliLevel = gameState.level === 'sedang' ? 1.5 : gameState.level === 'sulit' ? 2 : 1;
    skorAkhir = Math.round(skorAkhir * pengaliLevel);
    
    // TODO: Pengali mode acak (TAHAP C)
  }
  
  // Pastikan skor tidak negatif
  skorAkhir = Math.max(0, skorAkhir);
  
  // Hitung bintang (jika menang)
  let bintang = 0;
  if (!kalahWaktu && pasanganDidapat === totalPasangan) {
    const ratio = gameState.jumlahPercobaan / totalPasangan;
    if (ratio <= 1.5) bintang = 3;
    else if (ratio <= 2.2) bintang = 2;
    else bintang = 1;
  }
  
  // Tampilkan pesan akhir
  let pesan = kalahWaktu ? 
    `⏰ Waktu habis! Kamu menemukan ${pasanganDidapat}/${totalPasangan} pasangan.` :
    `🎉 SELESAI! Skor akhir: ${skorAkhir} (${bintang}⭐)`;
  
  elPesanStatus.textContent = pesan;
  elBtnMainLagi.style.display = "inline-block";
  
  // TODO: Tampilkan layar akhir yang lebih lengkap (TAHAP A bagian 5)
  
  // Simpan skor jika menang
  if (!kalahWaktu && pasanganDidapat === totalPasangan) {
    simpanSkor(skorAkhir, waktuMain);
  }
}

// ===== SIMPAN SKOR (dengan field baru) =====
function simpanSkor(skorAkhir, waktuMain) {
  const nama = localStorage.getItem("namaPemain") || "Anonim";
  
  const skorData = {
    game: "memory-card",
    nama: nama,
    skor: skorAkhir,
    level: gameState.level,
    tema: gameState.tema,
    mode_acak: gameState.modeAcak,
    waktu: waktuMain
  };
  
  fetch("/api/save-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(skorData),
  })
    .then((res) => res.json())
    .then(() => muatLeaderboard())
    .catch((err) => console.error("Gagal simpan skor:", err));
}

// ===== LOAD LEADERBOARD =====
function muatLeaderboard() {
  fetch("/api/scores/memory-card")
    .then((res) => res.json())
    .then((data) => {
      const top5 = [...data].sort((a, b) => b.skor - a.skor).slice(0, 5);
      elDaftarSkor.innerHTML = "";
      if (top5.length === 0) {
        elDaftarSkor.innerHTML = "<li>Belum ada skor</li>";
        return;
      }
      top5.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = `${item.nama} — ${item.skor} poin`;
        elDaftarSkor.appendChild(li);
      });
    })
    .catch((err) => console.error("Gagal muat leaderboard:", err));
}

// ===== INISIALISASI =====
function init() {
  // Load preferences dari localStorage
  loadPreferences();
  
  // TODO: Tambah elemen header baru (timer, combo)
  // Untuk sekarang kita buat placeholder
  
  // Start game
  showStartScreen();
  
  // Setup tombol main lagi
  elBtnMainLagi.addEventListener("click", mulaiGame);
  
  // Load leaderboard
  muatLeaderboard();
}

// Start app
init();
});