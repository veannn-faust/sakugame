document.addEventListener("DOMContentLoaded", function() {
// ===== DATA KARTU (6 pasang emoji) =====
const emojiDasar = ["🐶", "🐱", "🐰", "🦊", "🐼", "🐸"];
const PERCOBAAN_MINIMUM = 6; // sesuai jumlah pasangan

// ===== STATE GAME =====
let kartu = []; // array emoji teracak (12 item)
let kartuTerbuka = []; // index kartu yang sedang terbuka (maks 2)
let kartuCocok = []; // index kartu yang sudah cocok
let jumlahPercobaan = 0;
let skor = 0;
let bolehKlik = true;

// ===== ELEMEN DOM =====
const elGrid = document.getElementById("grid");
const elSkor = document.getElementById("skor");
const elPercobaan = document.getElementById("percobaan");
const elJumlahCocok = document.getElementById("jumlahCocok");
const elPesanStatus = document.getElementById("pesanStatus");
const elBtnMainLagi = document.getElementById("btnMainLagi");
const elDaftarSkor = document.getElementById("daftarSkor");

// ===== INISIALISASI =====
function acakKartu() {
  const pasangan = [...emojiDasar, ...emojiDasar];
  for (let i = pasangan.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pasangan[i], pasangan[j]] = [pasangan[j], pasangan[i]];
  }
  return pasangan;
}

function mulaiGame() {
  kartu = acakKartu();
  kartuTerbuka = [];
  kartuCocok = [];
  jumlahPercobaan = 0;
  skor = 0;
  bolehKlik = true;

  elSkor.textContent = skor;
  elPercobaan.textContent = jumlahPercobaan;
  elJumlahCocok.textContent = 0;
  elPesanStatus.textContent = "";
  elBtnMainLagi.style.display = "none";

  gambarGrid();
}

// ===== RENDER =====
function gambarGrid() {
  elGrid.innerHTML = "";
  kartu.forEach((emoji, i) => {
    const kartuEl = document.createElement("div");
    kartuEl.className = "kartu-memori";
    kartuEl.id = `kartu-${i}`;

    if (kartuTerbuka.includes(i) || kartuCocok.includes(i)) {
      kartuEl.classList.add("terbuka");
    }
    if (kartuCocok.includes(i)) {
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
  if (!bolehKlik) return;
  if (kartuTerbuka.includes(index) || kartuCocok.includes(index)) return;
  if (kartuTerbuka.length >= 2) return;

  kartuTerbuka.push(index);
  gambarGrid();

  if (kartuTerbuka.length === 2) {
    jumlahPercobaan++;
    elPercobaan.textContent = jumlahPercobaan;
    bolehKlik = false;

    const [a, b] = kartuTerbuka;
    if (kartu[a] === kartu[b]) {
      // Cocok
        if (typeof SoundManager !== "undefined") SoundManager.playMatch();
      setTimeout(() => {
        kartuCocok.push(a, b);
        skor += 10;
        elSkor.textContent = skor;
        elJumlahCocok.textContent = kartuCocok.length / 2;
        kartuTerbuka = [];
        bolehKlik = true;
        gambarGrid();

        if (kartuCocok.length === kartu.length) {
          if (typeof SoundManager !== "undefined") SoundManager.playWinMemory();
          akhirGame();
        }
      }, 400); // jeda singkat biar sempat lihat kartu terbuka dulu
    } else {
      // Tidak cocok -> balik lagi setelah 1 detik
        if (typeof SoundManager !== "undefined") SoundManager.playMismatch();
      setTimeout(() => {
        kartuTerbuka = [];
        bolehKlik = true;
        gambarGrid();
      }, 1000);
    }
  }
}

// ===== AKHIR GAME =====
function akhirGame() {
  const bonusEfisiensi = Math.max(0, (PERCOBAAN_MINIMUM - jumlahPercobaan) * 2);
  const skorAkhir = skor + bonusEfisiensi;
  skor = skorAkhir;
  elSkor.textContent = skor;

  elPesanStatus.textContent =
    bonusEfisiensi > 0
      ? `Selesai! +${bonusEfisiensi} bonus efisiensi. Skor akhir: ${skorAkhir}`
      : `Selesai! Skor akhir: ${skorAkhir}`;

  elBtnMainLagi.style.display = "inline-block";
  simpanSkor(skorAkhir);
}

elBtnMainLagi.addEventListener("click", mulaiGame);

// ===== KIRIM & AMBIL SKOR (backend Flask) =====
function simpanSkor(skorAkhir) {
  const nama = localStorage.getItem("namaPemain") || "Anonim";

  fetch("/api/save-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      game: "memory-card",
      nama: nama,
      skor: skorAkhir,
    }),
  })
    .then((res) => res.json())
    .then(() => muatLeaderboard())
    .catch((err) => console.error("Gagal simpan skor:", err));
}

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

// ===== START =====
muatLeaderboard();
mulaiGame();
// SFX hooks for Memory Card
let sfxEnabled = true;
document.addEventListener('DOMContentLoaded', () => {
  // Hook untuk flip card (diasumsikan ada variabel global cardElements)
  const cards = document.querySelectorAll('.memory-card');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      if (!card.classList.contains('flipped')) SoundManager.playSound('flip', 0.7);
    });
  });
  // Hook untuk match/mismatch (contoh)
});
});
