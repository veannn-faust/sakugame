/**
 * SakuGame - Shared Game Helper (Tahap 3)
 * Handles session integrity, score saving, end screen, XP/Level toasts, Web Share API, and Cara Main.
 */

const SakuGameHelper = (function() {
  let currentUser = null;
  let currentSessionToken = null;
  let sessionStartTime = null;

  const GAME_RULES = {
    "tebak-kata": {
      title: "🔤 Cara Main Tebak Kata",
      rules: [
        "Tebak kata rahasia dengan mengetik huruf pada keyboard atau tombol layar.",
        "Setiap tebakan benar memberi +10 poin ditambah sisa waktu sebagai bonus.",
        "Gunakan tombol 💡 Hint untuk membuka satu huruf (-2 poin).",
        "Kamu memiliki 5 nyawa. Tebak semua kata sebelum nyawa atau waktu habis!"
      ]
    },
    "memory-card": {
      title: "🃏 Cara Main Memory Card",
      rules: [
        "Buka dua kartu untuk mencari pasangan gambar yang cocok.",
        "Pasangan yang cocok berturut-turut akan meningkatkan Combo pengganda skor!",
        "Tebakan salah mengurangi skor dan mereset Combo.",
        "Pada Mode Acak, posisi kartu yang belum terbuka akan diacak setiap 6 kesalahan."
      ]
    },
    "tic-tac-toe": {
      title: "⭕ Cara Main Tic-Tac-Toe",
      rules: [
        "Main berdua bergantian menempatkan simbol X atau O di papan 3×3.",
        "Bentuk garis horizontal, vertikal, atau diagonal dengan 3 simbolmu untuk menang (+3 poin).",
        "Kemenangan beruntun (streak) memberikan poin bonus tambahan.",
        "Jika papan penuh tanpa pemenang, hasil adalah seri (+1 poin masing-masing)."
      ]
    },
    "space-shooter": {
      title: "🚀 Cara Main Space Shooter",
      rules: [
        "Kendalikan pesawat dengan tombol panah/A-D (atau tombol layar) dan Spasi/Tembak.",
        "Tembak meteor dan alien untuk mendapatkan poin (+10 poin).",
        "Ambil Power-Up yang jatuh (🔱 Spread Shot, ⚡ Rapid Fire, 🛡️ Shield, ❤️ Nyawa, 💣 Bom).",
        "Bertahan hidup selama mungkin untuk mendapatkan bonus survival setiap 10 detik!"
      ]
    }
  };

  function getGuestName() {
    let g = localStorage.getItem("sakugame_guest_name");
    if (!g || !g.startsWith("Tamu-")) {
      g = `Tamu-${Math.floor(1000 + Math.random() * 9000)}`;
      localStorage.setItem("sakugame_guest_name", g);
    }
    return g;
  }

  async function checkAuth() {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data && data.logged_in) {
        currentUser = data;
        localStorage.setItem("namaPemain", data.username);
        if (data.avatar) localStorage.setItem("sakugame_avatar", data.avatar);
      } else {
        currentUser = null;
        localStorage.removeItem("namaPemain");
      }
      return currentUser;
    } catch (e) {
      console.warn("Auth check failed:", e);
      currentUser = null;
      localStorage.removeItem("namaPemain");
      return null;
    }
  }

  async function startSession(gameId) {
    sessionStartTime = Date.now();
    currentSessionToken = null;
    if (!currentUser) {
      await checkAuth();
    }
    if (currentUser) {
      try {
        const res = await fetch("/api/game-session/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ game: gameId })
        });
        if (res.ok) {
          const data = await res.json();
          currentSessionToken = data.session_token;
        }
      } catch (e) {
        console.warn("Start session failed:", e);
      }
    }
    return currentSessionToken;
  }

  async function submitScore(gameId, score, extraData = {}) {
    const isGuest = !currentUser || !currentSessionToken;
    const nama = currentUser ? currentUser.username : getGuestName();

    const payload = {
      game: gameId,
      skor: Math.max(0, parseInt(score) || 0),
      session_token: currentSessionToken,
      guest: isGuest,
      nama: nama,
      ...extraData
    };

    try {
      const res = await fetch("/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      currentSessionToken = null; // Session used
      return data;
    } catch (e) {
      console.error("Save score error:", e);
      return { status: "error", error: e.message };
    }
  }

  function showConfetti() {
    const colors = ["#8b5cf6", "#fbbf24", "#10b981", "#3b82f6", "#ef4444", "#ec4899"];
    const count = 70;
    const container = document.body;

    if (!document.getElementById("sg-confetti-styles")) {
      const s = document.createElement("style");
      s.id = "sg-confetti-styles";
      s.textContent = `
        @keyframes sgConfettiFall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        .sg-confetti-piece {
          position: fixed;
          top: -20px;
          pointer-events: none;
          z-index: 99999;
          border-radius: 3px;
        }
      `;
      document.head.appendChild(s);
    }

    for (let i = 0; i < count; i++) {
      const piece = document.createElement("div");
      piece.className = "sg-confetti-piece";
      const size = Math.random() * 8 + 6;
      const color = colors[Math.floor(Math.random() * colors.length)];
      const startX = Math.random() * 100;
      const duration = Math.random() * 2 + 1.5;

      piece.style.width = `${size}px`;
      piece.style.height = `${size * 0.6}px`;
      piece.style.backgroundColor = color;
      piece.style.left = `${startX}vw`;
      piece.style.animation = `sgConfettiFall ${duration}s ease-in forwards`;
      piece.style.animationDelay = `${Math.random() * 0.5}s`;

      container.appendChild(piece);
      setTimeout(() => piece.remove(), (duration + 1) * 1000);
    }
  }

  function shareScore(gameTitle, score, gameId) {
    const challengeUrl = `${window.location.origin}/?challenge=${encodeURIComponent(gameId)}&score=${score}`;
    const text = `Aku baru saja dapat skor ${score} di game ${gameTitle} di SakuGame! Bisakah kamu mengalahkanku? Mainkan di sini: ${challengeUrl}`;

    if (navigator.share) {
      navigator.share({
        title: `Tantangan Skor ${gameTitle} - SakuGame`,
        text: text,
        url: challengeUrl
      }).catch((e) => console.log("Share dismissed", e));
    } else {
      navigator.clipboard.writeText(text).then(() => {
        showToast("🔗 Tautan tantangan disalin ke clipboard!");
      }).catch(() => {
        prompt("Salin tautan tantangan ini:", text);
      });
    }
  }

  function showToast(message, type = "info") {
    let container = document.getElementById("sg-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "sg-toast-container";
      container.style.cssText = `
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 100000;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
      `;
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.style.cssText = `
      background: rgba(15, 23, 42, 0.95);
      color: #f8fafc;
      border: 1px solid ${type === "success" ? "#10b981" : type === "badge" ? "#fbbf24" : "#8b5cf6"};
      border-radius: 12px;
      padding: 12px 20px;
      font-size: 0.9rem;
      font-weight: 600;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
      animation: sgToastIn 0.3s ease-out;
      display: flex;
      align-items: center;
      gap: 8px;
    `;
    toast.innerHTML = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s";
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  function showEndScreen({ gameId, gameTitle, score, resultData, onPlayAgain, onMainMenu }) {
    if (score > 0) showConfetti();

    // Remove existing end screen if any
    const oldModal = document.getElementById("sg-endscreen-modal");
    if (oldModal) oldModal.remove();

    const xpGained = resultData?.xp_gained || 0;
    const newLevel = resultData?.new_level;
    const newBadges = resultData?.new_badges || [];
    const isNewRecord = resultData?.is_new_record;
    const isChampion = resultData?.is_champion;
    const isGuest = resultData?.is_guest;

    const modal = document.createElement("div");
    modal.id = "sg-endscreen-modal";
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(8px);
      z-index: 99990;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      animation: sgFadeIn 0.3s ease-out;
    `;

    let badgesHtml = "";
    if (newBadges.length > 0) {
      badgesHtml = `
        <div style="background: rgba(251, 191, 36, 0.15); border: 1px solid #fbbf24; border-radius: 12px; padding: 10px; margin: 12px 0;">
          <div style="color: #fbbf24; font-weight: 700; font-size: 0.85rem;">🎉 LENCANA BARU DIBUKA!</div>
          <div style="color: #f8fafc; font-size: 0.82rem; margin-top: 4px;">${newBadges.join(", ")}</div>
        </div>
      `;
    }

    let levelUpHtml = "";
    if (newLevel) {
      levelUpHtml = `
        <div style="background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; border-radius: 12px; padding: 10px; margin: 12px 0;">
          <div style="color: #10b981; font-weight: 700; font-size: 0.95rem;">⚡ LEVEL UP! Kamu sekarang Level ${newLevel}</div>
        </div>
      `;
    }

    let guestNotice = "";
    if (isGuest) {
      guestNotice = `
        <div style="background: rgba(148, 163, 184, 0.1); border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 10px; padding: 8px; margin: 10px 0; font-size: 0.78rem; color: #94a3b8;">
          💡 Main sebagai Tamu: Masuk untuk simpan skor di Leaderboard, dapatkan XP & Lencana!
        </div>
      `;
    }

    modal.innerHTML = `
      <div style="
        background: #1e293b;
        border: 1px solid rgba(139, 92, 246, 0.4);
        border-radius: 20px;
        width: 100%;
        max-width: 380px;
        padding: 24px;
        text-align: center;
        box-shadow: 0 20px 40px rgba(0,0,0,0.6);
        color: #f8fafc;
        animation: sgPopUp 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      ">
        <div style="font-size: 2.2rem; margin-bottom: 4px;">${isChampion ? "👑" : isNewRecord ? "🏆" : "🎮"}</div>
        <h2 style="font-family: 'Poppins', sans-serif; font-size: 1.4rem; font-weight: 700; margin: 0 0 4px;">
          ${isChampion ? "JUARA BARU!" : isNewRecord ? "REKOR BARU!" : "GAME SELESAI!"}
        </h2>
        <p style="color: #94a3b8; font-size: 0.85rem; margin: 0 0 16px;">${gameTitle}</p>

        <div style="background: #0f172a; border-radius: 14px; padding: 16px; margin-bottom: 12px;">
          <div style="font-size: 0.8rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">Skor Akhir</div>
          <div style="font-size: 2.4rem; font-weight: 800; color: #fbbf24; font-family: 'Poppins', sans-serif;">${score}</div>
          ${!isGuest && xpGained > 0 ? `<div style="color: #a78bfa; font-size: 0.85rem; font-weight: 600; margin-top: 4px;">+${xpGained} XP Diperoleh ⭐</div>` : ""}
        </div>

        ${levelUpHtml}
        ${badgesHtml}
        ${guestNotice}

        <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 18px;">
          <button id="sgBtnPlayAgain" class="btn-primary" style="padding: 12px; font-size: 0.95rem; font-weight: 600; border-radius: 12px; cursor: pointer; border: none; width: 100%;">🔄 Main Lagi</button>
          <div style="display: flex; gap: 8px;">
            <button id="sgBtnShareScore" style="flex: 1; background: #334155; color: #f8fafc; border: 1px solid #475569; padding: 10px; border-radius: 10px; font-weight: 600; font-size: 0.85rem; cursor: pointer;">📤 Bagikan</button>
            <button id="sgBtnMainMenu" style="flex: 1; background: #334155; color: #f8fafc; border: 1px solid #475569; padding: 10px; border-radius: 10px; font-weight: 600; font-size: 0.85rem; cursor: pointer;">🏠 Menu</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById("sgBtnPlayAgain").onclick = () => {
      modal.remove();
      if (typeof onPlayAgain === "function") onPlayAgain();
    };

    document.getElementById("sgBtnShareScore").onclick = () => {
      shareScore(gameTitle, score, gameId);
    };

    document.getElementById("sgBtnMainMenu").onclick = () => {
      modal.remove();
      if (typeof onMainMenu === "function") {
        onMainMenu();
      } else {
        window.location.href = "/";
      }
    };
  }

  function showCaraMain(gameId) {
    const ruleInfo = GAME_RULES[gameId] || {
      title: "📖 Cara Bermain",
      rules: ["Mainkan game dengan sebaik mungkin dan raih skor tertinggi!"]
    };

    const oldModal = document.getElementById("sg-caramain-modal");
    if (oldModal) oldModal.remove();

    const modal = document.createElement("div");
    modal.id = "sg-caramain-modal";
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.8);
      backdrop-filter: blur(6px);
      z-index: 99995;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    `;

    modal.innerHTML = `
      <div style="
        background: #1e293b;
        border: 1px solid rgba(139, 92, 246, 0.4);
        border-radius: 18px;
        width: 100%;
        max-width: 400px;
        padding: 22px;
        box-shadow: 0 20px 40px rgba(0,0,0,0.6);
        color: #f8fafc;
      ">
        <h3 style="font-family: 'Poppins', sans-serif; font-size: 1.15rem; margin: 0 0 14px; color: #a78bfa; text-align: center;">
          ${ruleInfo.title}
        </h3>
        <ul style="text-align: left; padding-left: 20px; margin: 0 0 20px; font-size: 0.88rem; line-height: 1.5; color: #cbd5e1;">
          ${ruleInfo.rules.map(r => `<li style="margin-bottom: 8px;">${r}</li>`).join("")}
        </ul>
        <button id="sgBtnTutupCaraMain" class="btn-primary" style="width: 100%; padding: 10px; border-radius: 10px; border: none; cursor: pointer; font-weight: 600;">Mengerti 👍</button>
      </div>
    `;

    document.body.appendChild(modal);
    document.getElementById("sgBtnTutupCaraMain").onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  }

  // Auto-init on page load
  checkAuth();

  return {
    checkAuth,
    startSession,
    submitScore,
    showEndScreen,
    showConfetti,
    shareScore,
    showToast,
    showCaraMain,
    getCurrentUser: () => currentUser
  };
})();
