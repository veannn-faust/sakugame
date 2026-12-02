// ===== DATA KATA (20 kata, dengan tingkat kesulitan & kategori) =====
const daftarKata = [
  // Mudah
  { kata: "MOUSE", kategori: "Teknologi", level: "mudah" },
  { kata: "KABEL", kategori: "Teknologi", level: "mudah" },
  { kata: "LAYAR", kategori: "Teknologi", level: "mudah" },
  { kata: "KUCING", kategori: "Hewan", level: "mudah" },
  { kata: "GAJAH", kategori: "Hewan", level: "mudah" },
  { kata: "APEL", kategori: "Buah", level: "mudah" },
  { kata: "MANGGA", kategori: "Buah", level: "mudah" },
  // Sedang
  { kata: "ROUTER", kategori: "Teknologi", level: "sedang" },
  { kata: "SERVER", kategori: "Teknologi", level: "sedang" },
  { kata: "MONITOR", kategori: "Teknologi", level: "sedang" },
  { kata: "JARINGAN", kategori: "Teknologi", level: "sedang" },
  { kata: "KEYBOARD", kategori: "Teknologi", level: "sedang" },
  { kata: "JERAPAH", kategori: "Hewan", level: "sedang" },
  { kata: "SEMANGKA", kategori: "Buah", level: "sedang" },
  // Sulit
  { kata: "FIREWALL", kategori: "Teknologi", level: "sulit" },
  { kata: "BANDWIDTH", kategori: "Teknologi", level: "sulit" },
  { kata: "PROTOKOL", kategori: "Teknologi", level: "sulit" },
  { kata: "SUBNETTING", kategori: "Teknologi", level: "sulit" },
  { kata: "KONFIGURASI", kategori: "Teknologi", level: "sulit" },
  { kata: "ENKRIPSI", kategori: "Teknologi", level: "sulit" },
];

// Urutan level: main dari mudah -> sedang -> sulit
const urutanLevel = ["mudah", "sedang", "sulit"];

// ===== STATE GAME =====
let indexSoal = 0;
let daftarSoalUrut = [];
let kataSekarang = null;
let hurufDitebak = [];
let skor = 0;
let nyawa = 5;
let waktuTersisa = 30;
let timerInterval = null;
let sudahHint = false;
let permainanBerakhir = false;

// ===== ELEMEN DOM =====
const elSkor = document.getElementById("skor");
const elWaktu = document.getElementById("waktu");
const elNyawa = document.getElementById("nyawa");
const elKategori = document.getElementById("kategori");
const elKotakHuruf = document.getElementById("kotakHuruf");
const elPesanStatus = document.getElementById("pesanStatus");
const elPapanKetik = document.getElementById("papanKetik");
const elBtnHint = document.getElementById("btnHint");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");

// Susunan QWERTY, biar posisi hurufnya senada sama keyboard asli
const BARIS_KEYBOARD = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

// ===== INISIALISASI =====
function siapkanSoal() {
  // Urutkan soal: semua level mudah dulu (acak), lalu sedang, lalu sulit
  daftarSoalUrut = [];
  urutanLevel.forEach((lvl) => {
    const kataLevel = daftarKata.filter((k) => k.level === lvl);
    kataLevel.sort(() => Math.random() - 0.5); // acak dalam level yang sama
    daftarSoalUrut.push(...kataLevel);
  });
}

function mulaiGame() {
  indexSoal = 0;
  skor = 0;
  nyawa = 5;
  sudahHint = false;
  permainanBerakhir = false;
  elBtnMainLagi.style.display = "none";
  if (window.SakuGameHelper) SakuGameHelper.startSession("tebak-kata");
  siapkanSoal();
  perbaruiTampilanSkorNyawa();
  soalBerikutnya();
}

function soalBerikutnya() {
  if (indexSoal >= daftarSoalUrut.length || nyawa <= 0) {
    akhirGame();
    return;
  }

  kataSekarang = daftarSoalUrut[indexSoal];
  hurufDitebak = new Array(kataSekarang.kata.length).fill(false);
  sudahHint = false;
  waktuTersisa = 30;
  elBtnHint.disabled = false;

  elKategori.textContent = kataSekarang.kategori;
  elPesanStatus.textContent = "";
  elPesanStatus.className = "pesan-status";

  gambarKotakHuruf();
  gambarPapanKetik();
  mulaiTimer();
}

// ===== TIMER =====
function mulaiTimer() {
  clearInterval(timerInterval);
  elWaktu.textContent = waktuTersisa;
  timerInterval = setInterval(() => {
    waktuTersisa--;
    elWaktu.textContent = waktuTersisa;
    if (waktuTersisa <= 0) {
      clearInterval(timerInterval);
      waktuHabis();
    }
  }, 1000);
}

function waktuHabis() {
  nyawa--;
  perbaruiTampilanSkorNyawa();
  elPesanStatus.textContent = `Waktu habis! Kata: ${kataSekarang.kata}`;
  elPesanStatus.className = "pesan-status salah";
  disableSemuaTombolHuruf();
  setTimeout(() => {
    indexSoal++;
    soalBerikutnya();
  }, 1500);
}

// ===== RENDER =====
function gambarKotakHuruf() {
  elKotakHuruf.innerHTML = "";
  kataSekarang.kata.split("").forEach((huruf, i) => {
    const kotak = document.createElement("div");
    kotak.className = "huruf-kotak";
    kotak.id = `kotak-${i}`;
    kotak.textContent = hurufDitebak[i] ? huruf : "";
    if (hurufDitebak[i]) kotak.classList.add("terisi");
    elKotakHuruf.appendChild(kotak);
  });
}

function gambarPapanKetik() {
  elPapanKetik.innerHTML = "";
  BARIS_KEYBOARD.forEach((baris, i) => {
    const divBaris = document.createElement("div");
    divBaris.className = `baris-ketik baris-${i + 1}`;

    baris.forEach((huruf) => {
      const btn = document.createElement("button");
      btn.className = "tombol-huruf";
      btn.textContent = huruf;
      btn.dataset.huruf = huruf;
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (permainanBerakhir || btn.disabled) return;
        tebakHuruf(huruf, btn);
      });
      divBaris.appendChild(btn);
    });

    elPapanKetik.appendChild(divBaris);
  });
}

function disableSemuaTombolHuruf() {
  document.querySelectorAll(".tombol-huruf").forEach((b) => (b.disabled = true));
}

function perbaruiTampilanSkorNyawa() {
  elSkor.textContent = skor;
  elNyawa.textContent = nyawa;
}

// ===== LOGIKA TEBAK HURUF =====
function tebakHuruf(huruf, tombol) {
  tombol.disabled = true;
  const kata = kataSekarang.kata;
  let ketemu = false;

  for (let i = 0; i < kata.length; i++) {
    if (kata[i] === huruf) {
      hurufDitebak[i] = true;
      ketemu = true;
    }
  }

  if (ketemu) {
    tombol.classList.add("benar");
    gambarKotakHuruf();

    if (hurufDitebak.every((v) => v)) {
      kataBerhasilDitebak();
    }
  } else {
    tombol.classList.add("salah");
    nyawa--;
    perbaruiTampilanSkorNyawa();
    elPesanStatus.textContent = "Salah! Coba huruf lain.";
    elPesanStatus.className = "pesan-status salah";

    if (nyawa <= 0) {
      clearInterval(timerInterval);
      disableSemuaTombolHuruf();
      elPesanStatus.textContent = `Kesempatan habis! Kata: ${kata}`;
      setTimeout(() => akhirGame(), 1500);
    }
  }
}

function kataBerhasilDitebak() {
  clearInterval(timerInterval);
  disableSemuaTombolHuruf();

  const bonusWaktu = waktuTersisa * 1; // sesuai rumus: bonus_waktu = sisa_detik x 1
  skor += 10 + bonusWaktu;
  perbaruiTampilanSkorNyawa();

  elPesanStatus.textContent = `Benar! +10 poin + bonus waktu ${bonusWaktu} poin`;
  elPesanStatus.className = "pesan-status benar";

  setTimeout(() => {
    indexSoal++;
    soalBerikutnya();
  }, 1200);
}

// ===== HINT =====
elBtnHint.addEventListener("click", () => {
  if (sudahHint) return;
  sudahHint = true;
  elBtnHint.disabled = true;

  skor -= 2;
  perbaruiTampilanSkorNyawa();

  const kata = kataSekarang.kata;
  const panjang = kata.length;
  const idxDepan = 0;
  const idxTengah = Math.floor((panjang - 1) / 2);
  const idxBelakang = panjang - 1;

  // Pilih acak di antara posisi depan/tengah/belakang yang belum ketebak
  let kandidat = [idxDepan, idxTengah, idxBelakang].filter((i) => !hurufDitebak[i]);
  if (kandidat.length === 0) {
    // fallback kalau ketiga posisi itu kebetulan sudah ketebak semua
    kandidat = kata.split("").map((_, i) => i).filter((i) => !hurufDitebak[i]);
  }

  if (kandidat.length === 0) {
    elPesanStatus.textContent = "Semua huruf sudah ketebak!";
    return;
  }

  const idxTerpilih = kandidat[Math.floor(Math.random() * kandidat.length)];
  const hurufTerpilih = kata[idxTerpilih];

  // Ungkap semua kemunculan huruf itu di kata
  for (let i = 0; i < panjang; i++) {
    if (kata[i] === hurufTerpilih) hurufDitebak[i] = true;
  }
  gambarKotakHuruf();

  // Tandai juga di papan ketik visual
  const tombol = document.querySelector(`.tombol-huruf[data-huruf="${hurufTerpilih}"]`);
  if (tombol) {
    tombol.disabled = true;
    tombol.classList.add("benar");
  }

  elPesanStatus.textContent = `Hint: huruf ke-${idxTerpilih + 1} adalah "${hurufTerpilih}" (-2 poin)`;
  elPesanStatus.className = "pesan-status salah";

  if (hurufDitebak.every((v) => v)) {
    kataBerhasilDitebak();
  }
});

// ===== AKHIR GAME =====
function akhirGame() {
  clearInterval(timerInterval);
  permainanBerakhir = true;
  elPesanStatus.textContent = `Game selesai! Skor akhir kamu: ${skor}`;
  elPesanStatus.className = "pesan-status benar";
  elKotakHuruf.innerHTML = "";
  elPapanKetik.innerHTML = "";
  elBtnHint.style.display = "none";
  elBtnMainLagi.style.display = "inline-block";

  simpanSkor(skor);
}

elBtnMainLagi.addEventListener("click", () => {
  elBtnHint.style.display = "inline-block";
  mulaiGame();
});

// ===== KIRIM & AMBIL SKOR (backend Flask) =====
async function simpanSkor(skorAkhir) {
  let result = null;
  if (window.SakuGameHelper) {
    result = await SakuGameHelper.submitScore("tebak-kata", skorAkhir);
  } else {
    const nama = localStorage.getItem("namaPemain") || "Anonim";
    try {
      const res = await fetch("/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "tebak-kata",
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
      gameId: "tebak-kata",
      gameTitle: "Tebak Kata",
      score: skorAkhir,
      resultData: result,
      onPlayAgain: () => {
        elBtnHint.style.display = "inline-block";
        mulaiGame();
      },
      onMainMenu: () => {
        window.location.href = "/";
      }
    });
  }
}

function muatLeaderboard() {
  fetch("/api/scores/tebak-kata")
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

// ===== INPUT LEWAT KEYBOARD FISIK =====
document.addEventListener("keydown", (e) => {
  const huruf = e.key.toUpperCase();
  if (!/^[A-Z]$/.test(huruf)) return;
  if (permainanBerakhir) return;

  const tombol = document.querySelector(`.tombol-huruf[data-huruf="${huruf}"]`);
  if (!tombol || tombol.disabled) return;

  tebakHuruf(huruf, tombol);
});

// ===== START =====
muatLeaderboard();
mulaiGame();
// Sound hooks
function playSoundForGame(event, volume = 0.8) {
    if (typeof SoundManager !== 'undefined' && SoundManager.playSound) {
        SoundManager.playSound(event, volume);
    } else {
        // fallback HTML5 audio
        const audio = new Audio(`/static/assets/sounds/${event}.mp3`);
        audio.volume = volume;
        audio.play().catch(e => console.warn(`Audio play failed for ${event}:`, e));
    }
}

// Modify tebakHuruf function to play sounds
const originalTebakHuruf = tebakHuruf;
tebakHuruf = function(huruf, tombol) {
    playSoundForGame('type', 0.5);
    tombol.disabled = true;
    const kata = kataSekarang.kata;
    let ketemu = false;

    for (let i = 0; i < kata.length; i++) {
        if (kata[i] === huruf) {
            hurufDitebak[i] = true;
            ketemu = true;
        }
    }

    if (ketemu) {
        tombol.classList.add('benar');
        gambarKotakHuruf();
        playSoundForGame('correct', 0.8);

        if (hurufDitebak.every((v) => v)) {
            playSoundForGame('win-word', 1.0);
            kataBerhasilDitebak();
        }
    } else {
        tombol.classList.add('salah');
        nyawa--;
        perbaruiTampilanSkorNyawa();
        elPesanStatus.textContent = 'Salah! Coba huruf lain.';
        elPesanStatus.className = 'pesan-status salah';
        playSoundForGame('mismatch', 0.8);

        if (nyawa <= 0) {
            clearInterval(timerInterval);
            disableSemuaTombolHuruf();
            elPesanStatus.textContent = `Kesempatan habis! Kata: ${kata}`;
            playSoundForGame('gameover', 1.0);
            setTimeout(() => akhirGame(), 1500);
        }
    }
};

// Modify waktuHabis to play timeout sound
const originalWaktuHabis = waktuHabis;
waktuHabis = function() {
    playSoundForGame('timeout', 1.0);
    nyawa--;
    perbaruiTampilanSkorNyawa();
    elPesanStatus.textContent = `Waktu habis! Kata: ${kataSekarang.kata}`;
    elPesanStatus.className = 'pesan-status salah';
    disableSemuaTombolHuruf();
    setTimeout(() => {
        indexSoal++;
        soalBerikutnya();
    }, 1500);
};

// Add sound to hint button
elBtnHint.addEventListener('click', () => {
    playSoundForGame('click', 0.6);
});

// Add sound to main lagi button
elBtnMainLagi.addEventListener('click', () => {
    playSoundForGame('click', 0.6);
});
