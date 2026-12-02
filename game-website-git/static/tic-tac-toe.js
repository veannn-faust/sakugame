// ===== STATE GAME =====
let namaP1 = "Pemain 1";
let namaP2 = "Pemain 2";
let papan = Array(9).fill(null);
let giliran = "X"; // X selalu mulai duluan
let permainanSelesai = false;

let skorP1 = 0;
let skorP2 = 0;
let jumlahSeri = 0;
let streakP1 = 0;
let streakP2 = 0;

const KOMBINASI_MENANG = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // baris
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // kolom
  [0, 4, 8], [2, 4, 6],            // diagonal
];

// ===== ELEMEN DOM =====
const elSetupNama = document.getElementById("setupNama");
const elAreaGame = document.getElementById("areaGame");
const elInputP1 = document.getElementById("inputP1");
const elInputP2 = document.getElementById("inputP2");
const elBtnMulaiMatch = document.getElementById("btnMulaiMatch");

const elLabelP1 = document.getElementById("labelP1");
const elLabelP2 = document.getElementById("labelP2");
const elSkorP1 = document.getElementById("skorP1");
const elSkorP2 = document.getElementById("skorP2");
const elSkorSeri = document.getElementById("skorSeri");
const elPemainGiliran = document.getElementById("pemainGiliran");
const elPapanTTT = document.getElementById("papanTTT");
const elPesanStatus = document.getElementById("pesanStatus");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");

// Prefill nama pemain 1 dari nama yang diisi di menu utama
const namaTersimpan = localStorage.getItem("namaPemain");
if (namaTersimpan) {
  elInputP1.value = namaTersimpan;
}

// ===== SETUP NAMA & MULAI MATCH =====
elBtnMulaiMatch.addEventListener("click", () => {
  namaP1 = elInputP1.value.trim() || "Pemain 1";
  namaP2 = elInputP2.value.trim() || "Pemain 2";

  elLabelP1.innerHTML = `${namaP1} (X): <span id="skorP1">0</span>`;
  elLabelP2.innerHTML = `${namaP2} (O): <span id="skorP2">0</span>`;

  elSetupNama.style.display = "none";
  elAreaGame.style.display = "block";

  mulaiRoundBaru();
});

// ===== ROUND BARU (papan kosong, skor & streak tetap) =====
function mulaiRoundBaru() {
  papan = Array(9).fill(null);
  giliran = "X";
  permainanSelesai = false;
  elPesanStatus.textContent = "";
  if (window.SakuGameHelper) SakuGameHelper.startSession("tic-tac-toe");
  gambarPapan();
  perbaruiGiliranInfo();
}

function perbaruiGiliranInfo() {
  const nama = giliran === "X" ? namaP1 : namaP2;
  document.getElementById("pemainGiliran").textContent = `${nama} (${giliran})`;
}

// ===== RENDER PAPAN =====
function gambarPapan(garisMenang = []) {
  elPapanTTT.innerHTML = "";
  papan.forEach((isi, i) => {
    const sel = document.createElement("button");
    sel.className = "sel-ttt";
    sel.textContent = isi || "";
    if (garisMenang.includes(i)) sel.classList.add("menang");
    if (isi || permainanSelesai) sel.disabled = true;
    sel.addEventListener("click", () => klikSel(i));
    elPapanTTT.appendChild(sel);
  });
}

// ===== LOGIKA KLIK =====
function klikSel(index) {
  if (papan[index] || permainanSelesai) return;

  papan[index] = giliran;

  const garisMenang = cekMenang();
  if (garisMenang) {
    selesaiPertandingan(giliran, garisMenang);
    return;
  }

  if (papan.every((v) => v !== null)) {
    selesaiPertandingan("seri", []);
    return;
  }

  giliran = giliran === "X" ? "O" : "X";
  gambarPapan();
  perbaruiGiliranInfo();
}

function cekMenang() {
  for (const kombinasi of KOMBINASI_MENANG) {
    const [a, b, c] = kombinasi;
    if (papan[a] && papan[a] === papan[b] && papan[a] === papan[c]) {
      return kombinasi;
    }
  }
  return null;
}

// ===== AKHIR PERTANDINGAN =====
function selesaiPertandingan(hasil, garisMenang) {
  permainanSelesai = true;
  gambarPapan(garisMenang);

  if (hasil === "seri") {
    if (typeof SoundManager !== "undefined") SoundManager.playDraw();
    jumlahSeri++;
    streakP1 = 0;
    streakP2 = 0;
    elSkorSeri.textContent = jumlahSeri;
    elPesanStatus.textContent = "Hasil seri! Tidak ada yang menang.";
  } else if (hasil === "X") {
    if (typeof SoundManager !== "undefined") SoundManager.playWinTtt();
    streakP1++;
    streakP2 = 0;
    const bonus = streakP1 * 1;
    skorP1 += 3 + bonus;
    document.getElementById("skorP1").textContent = skorP1;
    elPesanStatus.textContent = `${namaP1} menang! +3 poin${bonus > 0 ? ` + bonus streak ${bonus}` : ""}`;
    simpanSkor(namaP1, skorP1);
  } else {
    if (typeof SoundManager !== "undefined") SoundManager.playWinTtt();
    streakP2++;
    streakP1 = 0;
    const bonus = streakP2 * 1;
    skorP2 += 3 + bonus;
    document.getElementById("skorP2").textContent = skorP2;
    elPesanStatus.textContent = `${namaP2} menang! +3 poin${bonus > 0 ? ` + bonus streak ${bonus}` : ""}`;
    simpanSkor(namaP2, skorP2);
  }

  if (hasil === "seri") {
    if (typeof SoundManager !== "undefined") SoundManager.playDraw();
    // seri tidak menambah skor individu, tapi tetap catat +1 untuk kedua pemain
    skorP1 += 1;
    skorP2 += 1;
    document.getElementById("skorP1").textContent = skorP1;
    document.getElementById("skorP2").textContent = skorP2;
  }
}

// ===== MAIN LAGI (round baru) =====
elBtnMainLagi.addEventListener("click", mulaiRoundBaru);

// ===== KIRIM & AMBIL SKOR (backend Flask) =====
async function simpanSkor(nama, skorAkhir) {
  let result = null;
  if (window.SakuGameHelper) {
    result = await SakuGameHelper.submitScore("tic-tac-toe", skorAkhir, { nama: nama });
  } else {
    try {
      const res = await fetch("/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "tic-tac-toe",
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
      gameId: "tic-tac-toe",
      gameTitle: `Tic-Tac-Toe (${nama})`,
      score: skorAkhir,
      resultData: result,
      onPlayAgain: () => {
        mulaiRoundBaru();
      },
      onMainMenu: () => {
        window.location.href = "/";
      }
    });
  }
}

function muatLeaderboard() {
  fetch("/api/scores/tic-tac-toe")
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
// SFX hooks for Tic‑Tac‑Toe
document.addEventListener('DOMContentLoaded', () => {
  // Hook untuk klik kotak
  const cells = document.querySelectorAll('.cell');
  cells.forEach(cell => {
    cell.addEventListener('click', () => {
      if (!cell.textContent) SoundManager.playSound('place', 0.7);
    });
  });
  // Hook untuk hasil
});
