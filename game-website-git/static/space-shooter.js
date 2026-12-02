// ===== SETUP CANVAS =====
const canvas = document.getElementById("canvasGame");
const ctx = canvas.getContext("2d");
const LEBAR = canvas.width;
const TINGGI = canvas.height;

// ===== ELEMEN DOM =====
const elSkor = document.getElementById("skor");
const elNyawa = document.getElementById("nyawa");
const elPesanStatus = document.getElementById("pesanStatus");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");

// ===== STATE GAME =====
let skor = 0;
let nyawa = 3;
let permainanBerjalan = false;
let waktuMulai = 0;
let waktuBonusBerikutnya = 10; // detik, bonus survival tiap 10 detik
let lastFrameTime = 0;
let lastTembakTime = 0;
const COOLDOWN_TEMBAK = 300; // ms

let waktuSpawnBerikutnya = 0;
let jedaSpawn = 1200; // ms, makin kecil makin sering musuh muncul
let waktuPowerUpSpawn = 0;

const pesawat = {
  x: LEBAR / 2 - 20,
  y: TINGGI - 60,
  lebar: 40,
  tinggi: 30,
  kecepatan: 5,
};

let peluru = []; // {x, y}
let musuh = []; // {x, y, kecepatan}
let bintang = []; // dekorasi background
let powerUps = []; // {x, y, jenis, waktuSpawn}
let efekAktif = {
  spreadShot: { aktif: false, waktuBerakhir: 0 },
  rapidFire: { aktif: false, waktuBerakhir: 0 },
  shield: { aktif: false, sisaHits: 0 }
};

const tombolDitekan = {
  kiri: false,
  kanan: false,
  tembak: false,
};

// ===== INISIALISASI BINTANG BACKGROUND =====
function buatBintang() {
  bintang = [];
  for (let i = 0; i < 40; i++) {
    bintang.push({
      x: Math.random() * LEBAR,
      y: Math.random() * TINGGI,
      radius: Math.random() * 1.5 + 0.5,
    });
  }
}

// ===== INPUT KEYBOARD =====
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") tombolDitekan.kiri = true;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") tombolDitekan.kanan = true;
  if (e.key === " ") {
    tombolDitekan.tembak = true;
    e.preventDefault();
  }
});

document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") tombolDitekan.kiri = false;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") tombolDitekan.kanan = false;
  if (e.key === " ") tombolDitekan.tembak = false;
});

// ===== INPUT SENTUH (TOMBOL DI LAYAR UNTUK HP) =====
function pasangKontrolSentuh(elemen, kunciState) {
  const tekan = (e) => {
    e.preventDefault();
    tombolDitekan[kunciState] = true;
    elemen.classList.add("aktif");
  };
  const lepas = (e) => {
    e.preventDefault();
    tombolDitekan[kunciState] = false;
    elemen.classList.remove("aktif");
  };

  // pointer events menangani mouse & sentuhan sekaligus
  elemen.addEventListener("pointerdown", tekan);
  elemen.addEventListener("pointerup", lepas);
  elemen.addEventListener("pointerleave", lepas);
  elemen.addEventListener("pointercancel", lepas);
  // cegah munculnya "ghost click" / kontrol nyangkut aktif di sebagian browser mobile
  elemen.addEventListener("touchstart", tekan, { passive: false });
  elemen.addEventListener("touchend", lepas);
  elemen.addEventListener("touchcancel", lepas);
}

const elBtnKiri = document.getElementById("btnKiri");
const elBtnKanan = document.getElementById("btnKanan");
const elBtnTembak = document.getElementById("btnTembak");

pasangKontrolSentuh(elBtnKiri, "kiri");
pasangKontrolSentuh(elBtnKanan, "kanan");
pasangKontrolSentuh(elBtnTembak, "tembak");

// ===== MULAI GAME =====
function mulaiGame() {
skor = 0;
nyawa = 3;
peluru = [];
musuh = [];
powerUps = [];
efekAktif = {
  spreadShot: { aktif: false, waktuBerakhir: 0 },
  rapidFire: { aktif: false, waktuBerakhir: 0 },
  shield: { aktif: false, sisaHits: 0 }
};
pesawat.x = LEBAR / 2 - pesawat.lebar / 2;
waktuBonusBerikutnya = 10;
jedaSpawn = 1200;
waktuSpawnBerikutnya = 0;
waktuPowerUpSpawn = 0;
permainanBerjalan = true;

if (window.SakuGameHelper) SakuGameHelper.startSession("space-shooter");

elSkor.textContent = skor;
elNyawa.textContent = nyawa;
elPesanStatus.textContent = "";
elBtnMainLagi.style.display = "none";

buatBintang();
waktuMulai = performance.now();
lastFrameTime = waktuMulai;
requestAnimationFrame(gameLoop);
}

// ===== GAME LOOP =====
function gameLoop(waktuSekarang) {
  if (!permainanBerjalan) return;

  const delta = waktuSekarang - lastFrameTime;
  lastFrameTime = waktuSekarang;
  const detikBerjalan = (waktuSekarang - waktuMulai) / 1000;

  perbaruiPesawat(delta);
  perbaruiTembakan(waktuSekarang);
  perbaruiPeluru(delta);
  perbaruiMusuh(delta, detikBerjalan);
  perbaruiPowerUps(delta, waktuSekarang);
  perbaruiEfekAktif(waktuSekarang, lastFrameTime);
  cekBonusSurvival(detikBerjalan);
  gambarSemua();

  if (nyawa > 0) {
    requestAnimationFrame(gameLoop);
  } else {
    akhirGame();
  }
}

// ===== UPDATE PESAWAT =====
function perbaruiPesawat(delta) {
  const gerak = (pesawat.kecepatan * delta) / 16.67; // dinormalisasi ke ~60fps
  if (tombolDitekan.kiri) pesawat.x -= gerak;
  if (tombolDitekan.kanan) pesawat.x += gerak;
  pesawat.x = Math.max(0, Math.min(LEBAR - pesawat.lebar, pesawat.x));
}

// ===== TEMBAK =====
function perbaruiTembakan(waktuSekarang) {
  const cooldownAktif = efekAktif.rapidFire.aktif ? COOLDOWN_TEMBAK / 3 : COOLDOWN_TEMBAK;
  if (tombolDitekan.tembak && waktuSekarang - lastTembakTime > cooldownAktif) {
    if (efekAktif.spreadShot.aktif) {
      // Spread Shot: 3 peluru sekaligus
      const centerX = pesawat.x + pesawat.lebar / 2 - 2;
      const centerY = pesawat.y;
      peluru.push({ x: centerX, y: centerY }); // lurus
      peluru.push({ x: centerX - 8, y: centerY + 4 }); // miring kiri
      peluru.push({ x: centerX + 8, y: centerY + 4 }); // miring kanan
    } else {
      peluru.push({ x: pesawat.x + pesawat.lebar / 2 - 2, y: pesawat.y });
    }
    if (typeof SoundManager !== "undefined") SoundManager.playShoot();
    lastTembakTime = waktuSekarang;
  }
}

function perbaruiPeluru(delta) {
  const kecepatanPeluru = (7 * delta) / 16.67;
  peluru.forEach((p) => (p.y -= kecepatanPeluru));
  peluru = peluru.filter((p) => p.y > -10);
}

// ===== MUSUH =====
function perbaruiMusuh(delta, detikBerjalan) {
  // Spawn musuh baru
  waktuSpawnBerikutnya -= delta;
  if (waktuSpawnBerikutnya <= 0) {
    musuh.push({
      x: Math.random() * (LEBAR - 30),
      y: -30,
      kecepatan: 1.5 + Math.min(detikBerjalan / 20, 2.5), // makin lama makin cepat, dibatasi
    });
    // Jeda spawn makin kecil seiring waktu (makin sering), minimal 400ms
    jedaSpawn = Math.max(400, 1200 - detikBerjalan * 15);
    waktuSpawnBerikutnya = jedaSpawn;
  }

  // Gerakkan musuh ke bawah
  musuh.forEach((m) => (m.y += (m.kecepatan * delta) / 16.67));

  // Cek musuh lolos ke bawah tanpa ketembak
  const lolos = musuh.filter((m) => m.y > TINGGI);
  if (lolos.length > 0) {
    nyawa -= lolos.length;
    elNyawa.textContent = Math.max(0, nyawa);
  }
  musuh = musuh.filter((m) => m.y <= TINGGI);

  // Cek tabrakan peluru-musuh
  for (let i = musuh.length - 1; i >= 0; i--) {
    for (let j = peluru.length - 1; j >= 0; j--) {
      if (tabrakan(musuh[i], 24, 24, peluru[j], 4, 12)) {
        if (typeof SoundManager !== "undefined") SoundManager.playExplosion();
        musuh.splice(i, 1);
        peluru.splice(j, 1);
        skor += 10;
        elSkor.textContent = skor;
        break;
      }
    }
  }

  // Cek tabrakan pesawat-musuh
  for (let i = musuh.length - 1; i >= 0; i--) {
    if (tabrakan(musuh[i], 24, 24, pesawat, pesawat.lebar, pesawat.tinggi)) {
      musuh.splice(i, 1);
      if (efekAktif.shield.aktif && efekAktif.shield.sisaHits > 0) {
        // Shield aktif, serap hit
        efekAktif.shield.sisaHits -= 1;
        if (efekAktif.shield.sisaHits <= 0) {
          efekAktif.shield.aktif = false;
        }
      } else {
        nyawa -= 1;
        if (typeof SoundManager !== "undefined") SoundManager.playHit();
        elNyawa.textContent = Math.max(0, nyawa);
      }
    }
  }
}

function tabrakan(a, aLebar, aTinggi, b, bLebar, bTinggi) {
  return (
    a.x < b.x + bLebar &&
    a.x + aLebar > b.x &&
    a.y < b.y + bTinggi &&
    a.y + aTinggi > b.y
  );
}

// ===== POWER-UP =====
function perbaruiPowerUps(delta, waktuSekarang) {
  // Spawn power-up acak setiap 10-15 detik
  if (waktuPowerUpSpawn <= 0) {
    // Pilih jenis power-up acak dengan bobot tertentu
    const rand = Math.random();
    let jenisPowerUp;
    if (rand < 0.4) {
      jenisPowerUp = "🔱"; // 40% Spread Shot (paling umum)
    } else if (rand < 0.6) {
      jenisPowerUp = "⚡"; // 20% Rapid Fire
    } else if (rand < 0.7) {
      jenisPowerUp = "🛡️"; // 10% Shield
    } else if (rand < 0.8) {
      jenisPowerUp = "❤️"; // 10% Nyawa (langka)
    } else {
      jenisPowerUp = "💣"; // 20% Bom (lebih jarang)
    }
    powerUps.push({
      x: Math.random() * (LEBAR - 30),
      y: -30,
      jenis: jenisPowerUp,
      kecepatan: 1.0,
      waktuSpawn: waktuSekarang
    });
    waktuPowerUpSpawn = 10000 + Math.random() * 5000; // 10-15 detik
  } else {
    waktuPowerUpSpawn -= delta;
  }

  // Gerakkan power-up ke bawah
  powerUps.forEach((p) => {
    p.y += (p.kecepatan * delta) / 16.67;
  });

  // Hapus power-up yang sudah keluar layar
  powerUps = powerUps.filter((p) => p.y <= TINGGI);

  // Cek tabrakan pesawat-power-up
  for (let i = powerUps.length - 1; i >= 0; i--) {
    if (tabrakan(powerUps[i], 24, 24, pesawat, pesawat.lebar, pesawat.tinggi)) {
      ambilPowerUp(powerUps[i].jenis, waktuSekarang);
      if (typeof SoundManager !== "undefined") {
        SoundManager.playLevelUp();
      }
      powerUps.splice(i, 1);
    }
  }
}

function ambilPowerUp(jenis, waktuSekarang) {
  if (jenis === "🔱") {
    // Spread Shot
    efekAktif.spreadShot.aktif = true;
    efekAktif.spreadShot.waktuBerakhir = waktuSekarang + 8000; // 8 detik
  } else if (jenis === "❤️") {
    // Tambah nyawa
    nyawa = Math.min(nyawa + 1, 5); // maksimal 5 nyawa
    elNyawa.textContent = nyawa;
  } else if (jenis === "⚡") {
    // Rapid Fire
    efekAktif.rapidFire.aktif = true;
    efekAktif.rapidFire.waktuBerakhir = waktuSekarang + 6000; // 6 detik
  } else if (jenis === "🛡️") {
    // Shield
    efekAktif.shield.aktif = true;
    efekAktif.shield.sisaHits = 1; // Kebal 1 kali tabrakan
  } else if (jenis === "💣") {
    // Bom - hancurkan semua musuh di layar
    let totalMusuh = musuh.length;
    musuh.forEach((m, i) => {
      skor += 10;
    });
    musuh = [];
    elSkor.textContent = skor;
  }
}

function perbaruiEfekAktif(waktuSekarang, waktuFrame) {
  // Cek durasi spread shot
  if (efekAktif.spreadShot.aktif && waktuSekarang > efekAktif.spreadShot.waktuBerakhir) {
    efekAktif.spreadShot.aktif = false;
  }
  // Cek durasi rapid fire
  if (efekAktif.rapidFire.aktif && waktuSekarang > efekAktif.rapidFire.waktuBerakhir) {
    efekAktif.rapidFire.aktif = false;
  }
}

// ===== BONUS SURVIVAL =====
function cekBonusSurvival(detikBerjalan) {
  if (detikBerjalan >= waktuBonusBerikutnya) {
    skor += 5;
    elSkor.textContent = skor;
    waktuBonusBerikutnya += 10;
  }
}

// ===== RENDER =====
function gambarSemua() {
  ctx.clearRect(0, 0, LEBAR, TINGGI);

  // Background
  ctx.fillStyle = "#0b1120";
  ctx.fillRect(0, 0, LEBAR, TINGGI);

  // Bintang
  ctx.fillStyle = "#334155";
  bintang.forEach((b) => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  });

  // Peluru
  ctx.fillStyle = "#facc15";
  peluru.forEach((p) => {
    ctx.fillRect(p.x, p.y, 4, 12);
  });

  // Musuh (emoji)
  ctx.font = "24px sans-serif";
  ctx.textAlign = "left";
  musuh.forEach((m) => {
    ctx.fillText("👾", m.x, m.y + 20);
  });

  // Pesawat (emoji)
  ctx.font = "28px sans-serif";
  
  // Gambar shield jika aktif
  if (efekAktif.shield.aktif) {
    ctx.beginPath();
    ctx.arc(pesawat.x + pesawat.lebar / 2, pesawat.y + pesawat.tinggi / 2, 28, 0, Math.PI * 2);
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  
  ctx.fillText("🚀", pesawat.x, pesawat.y + 26);

  // Power-ups
  ctx.font = "26px sans-serif";
  powerUps.forEach((p) => {
    // Gambar lingkaran cahaya di belakang emoji
    ctx.beginPath();
    ctx.arc(p.x + 12, p.y + 12, 16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 100, 0.3)";
    ctx.fill();
    
    ctx.fillStyle = "white";
    ctx.fillText(p.jenis, p.x, p.y + 20);
  });

  // Indikator skill aktif
  let yOffset = TINGGI - 10;
  if (efekAktif.spreadShot.aktif) {
    const sisaWaktu = Math.ceil((efekAktif.spreadShot.waktuBerakhir - lastFrameTime) / 1000);
    if (sisaWaktu > 0) {
      ctx.font = "14px sans-serif";
      ctx.fillStyle = "#8b5cf6";
      ctx.fillText(`🔱 Spread ${sisaWaktu}s`, 10, yOffset);
      yOffset -= 18;
    }
  }
  if (efekAktif.rapidFire.aktif) {
    const sisaWaktu = Math.ceil((efekAktif.rapidFire.waktuBerakhir - lastFrameTime) / 1000);
    if (sisaWaktu > 0) {
      ctx.font = "14px sans-serif";
      ctx.fillStyle = "#f59e0b";
      ctx.fillText(`⚡ Rapid ${sisaWaktu}s`, 10, yOffset);
      yOffset -= 18;
    }
  }
  if (efekAktif.shield.aktif) {
    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#3b82f6";
    ctx.fillText(`🛡️ Shield (${efekAktif.shield.sisaHits})`, 10, yOffset);
  }
}

// ===== AKHIR GAME =====
function akhirGame() {
  permainanBerjalan = false;
  elPesanStatus.textContent = `Game selesai! Skor akhir kamu: ${skor}`;
  elBtnMainLagi.style.display = "inline-block";
  simpanSkor(skor);
}

elBtnMainLagi.addEventListener("click", mulaiGame);

// ===== KIRIM & AMBIL SKOR (backend Flask) =====
async function simpanSkor(skorAkhir) {
  let result = null;
  if (window.SakuGameHelper) {
    result = await SakuGameHelper.submitScore("space-shooter", skorAkhir);
  } else {
    const nama = localStorage.getItem("namaPemain") || "Anonim";
    try {
      const res = await fetch("/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "space-shooter",
          nama: nama,
          skor: skorAkhir,
          guest: true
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
      gameId: "space-shooter",
      gameTitle: "Space Shooter",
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

function muatLeaderboard() {
  fetch("/api/scores/space-shooter")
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

// ===== START =====
muatLeaderboard();
mulaiGame();
// SFX hooks for Space Shooter
document.addEventListener('DOMContentLoaded', () => {
});
