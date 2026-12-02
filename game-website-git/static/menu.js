/**
 * SakuGame - Menu.js v14 (Tahap 4)
 * Guest identity hole fix, Badge hints modal, Password toggles,
 * Strict session binding, UI polish.
 */

const NAMA_TAMPILAN_GAME = {
  "tebak-kata": "Tebak Kata",
  "memory-card": "Memory Card",
  "tic-tac-toe": "Tic-Tac-Toe",
  "space-shooter": "Space Shooter",
};

const CONFIG_GAMES = [
  { id: 'tebak-kata', nama: 'Tebak Kata', kategori: 'kata', ikon: '🔤', tema: 'tema-kata', desk: 'Tebak kata rahasia sebelum nyawa habis.', path: '/tebak-kata' },
  { id: 'memory-card', nama: 'Memory Card', kategori: 'puzzle', ikon: '🧠', tema: 'tema-memori', desk: 'Uji daya ingatmu dengan mencocokkan kartu.', path: '/memory-card' },
  { id: 'tic-tac-toe', nama: 'Tic-Tac-Toe', kategori: 'strategi', ikon: '♟️', tema: 'tema-tactoe', desk: 'Duel strategi klasik melawan temanmu.', path: '/tic-tac-toe' },
  { id: 'space-shooter', nama: 'Space Shooter', kategori: 'arcade', ikon: '🚀', tema: 'tema-shooter', desk: 'Tembak meteor dan bertahan sejauh mungkin.', path: '/space-shooter' }
];

const AVATAR_LIST = ['🎮','🚀','🧠','🐱','🦊','🐼','🤖','👾','🐲','🦄','⚡','🔥'];

const BADGES_INFO = [
  { id: "first_play", icon: "🎮", name: "Pertama Kali", desc: "Mainkan game pertamamu", req: "Mainkan minimal 1 game apa saja" },
  { id: "all_games", icon: "🌟", name: "Semua Game", desc: "Mainkan seluruh game di SakuGame", req: "Mainkan keempat game yang tersedia" },
  { id: "streak_3", icon: "🔥", name: "Streak 3 Hari", desc: "Main 3 hari berturut-turut", req: "Pertahankan streak main selama 3 hari berturut-turut" },
  { id: "streak_7", icon: "🔥", name: "Streak 7 Hari", desc: "Main 7 hari berturut-turut", req: "Pertahankan streak main selama 7 hari berturut-turut" },
  { id: "streak_30", icon: "🔥", name: "Streak 30 Hari", desc: "Main 30 hari berturut-turut", req: "Pertahankan streak main selama 30 hari berturut-turut" },
  { id: "score_100", icon: "💯", name: "Centurion", desc: "Capai skor 100 di game apapun", req: "Raih skor minimal 100 di game apa saja" },
  { id: "score_500", icon: "🏆", name: "Legenda Skor", desc: "Capai skor 500 di game apapun", req: "Raih skor minimal 500 di game apa saja" },
  { id: "new_record", icon: "🥇", name: "Rekor Baru", desc: "Pecahkan rekor skormu sendiri", req: "Pecahkan skor rekor pribadimu sebelumnya" },
  { id: "champion_1", icon: "👑", name: "Juara 1", desc: "Raih peringkat 1 di Leaderboard", req: "Raih peringkat nomor 1 di Leaderboard global" },
  { id: "games_10", icon: "🎯", name: "Pemain Aktif", desc: "Selesaikan 10 permainan", req: "Selesaikan total 10 sesi game" },
  { id: "games_50", icon: "⚡", name: "Veteran", desc: "Selesaikan 50 permainan", req: "Selesaikan total 50 sesi game" },
  { id: "daily_5", icon: "📅", name: "Rutin", desc: "Selesaikan 5 tantangan harian", req: "Selesaikan 5 tantangan harian berbeda" },
];

const UI = {
  menuGrid: document.getElementById('menuGrid'),
  inputCari: document.getElementById('inputCari'),
  filterTabs: document.querySelectorAll('.filter-tab'),
  stats: {
    game: document.getElementById('statTotalGame'),
    pemain: document.getElementById('statTotalPemain'),
    rekor: document.getElementById('statTotalRekor'),
    juara: document.getElementById('statJuaraNama')
  },
  trending: {
    section: document.getElementById('trendingSection'),
    list: document.getElementById('trendingList')
  }
};

let state = {
  currentUser: null,
  statistik: null,
  kategoriAktif: 'semua',
  kataKunci: '',
  leaderboard: {
    game: 'tebak-kata',
    periode: 'semua'
  }
};

let _profilData = null;

// ===== GUEST ID HELPER (Tahap 4) =====
function getOrCreateGuestName() {
  let guestName = localStorage.getItem("sakugame_guest_name");
  if (!guestName || !guestName.startsWith("Tamu-")) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    guestName = `Tamu-${randomNum}`;
    localStorage.setItem("sakugame_guest_name", guestName);
  }
  return guestName;
}

// ===== UTILITY =====
function stringToColor(str) {
  if (!str) return "#8b5cf6";
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return "#" + "00000".substring(0, 6 - c.length) + c;
}

function isMobile() {
  return window.innerWidth <= 768;
}

function showToast(message, type = "info") {
  if (window.SakuGameHelper && SakuGameHelper.showToast) {
    SakuGameHelper.showToast(message, type);
  } else {
    alert(message);
  }
}

// ===== AUTH STATUS & DATA SYNC =====
async function checkAuthStatus() {
  try {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    if (data && data.logged_in) {
      state.currentUser = data;
      localStorage.setItem("namaPemain", data.username);
      if (data.avatar) localStorage.setItem("sakugame_avatar", data.avatar);
      renderAuthUI(true, data);
      checkMustChangePassword(data);
    } else {
      state.currentUser = null;
      // Clean legacy arbitrary namaPemain for guests
      localStorage.removeItem("namaPemain");
      renderAuthUI(false, null);
      checkMustChangePassword(null);
    }
  } catch (e) {
    console.warn("Check auth error:", e);
    state.currentUser = null;
    localStorage.removeItem("namaPemain");
    renderAuthUI(false, null);
    checkMustChangePassword(null);
  }
}

function renderAuthUI(isLoggedIn, user) {
  const btnOpenAuth = document.getElementById("btnOpenAuth");
  const btnTopProfile = document.getElementById("btnTopProfile");
  const btnNotif = document.getElementById("btnNotif");
  const notifBadge = document.getElementById("notifBadge");
  const topAvatar = document.getElementById("topAvatar");
  const topUsername = document.getElementById("topUsername");
  const topLevelBadge = document.getElementById("topLevelBadge");
  const greetArea = document.getElementById('greetingArea');
  const greetText = document.getElementById('greetingText');
  const greetBadge = document.getElementById('greetingBadge');
  const greetStreak = document.getElementById('greetingStreak');
  const greetLevel = document.getElementById('greetingLevel');
  const btnGantiNama = document.getElementById('btnGantiNama');

  if (isLoggedIn && user) {
    if (btnOpenAuth) btnOpenAuth.style.display = "none";
    if (btnTopProfile) {
      btnTopProfile.style.display = "flex";
      if (topAvatar) topAvatar.textContent = user.avatar || user.username.charAt(0).toUpperCase();
      if (topUsername) topUsername.textContent = user.username;
      if (topLevelBadge) topLevelBadge.textContent = `Lvl ${user.level}`;
    }
    if (btnNotif) {
      btnNotif.style.display = "flex";
      const unread = user.unread_notifications || 0;
      if (notifBadge) {
        notifBadge.textContent = unread;
        notifBadge.style.display = unread > 0 ? "flex" : "none";
      }
    }

    if (greetArea) greetArea.style.display = "block";
    const av = user.avatar || user.username.charAt(0).toUpperCase();
    if (greetText) greetText.innerHTML = `${av} Halo, <strong>${user.username}</strong>! 👋`;
    if (greetBadge) {
      greetBadge.textContent = `Lvl ${user.level}`;
      greetBadge.className = 'greeting-badge badge-lvl';
      greetBadge.style.display = 'inline-flex';
    }
    if (greetStreak) {
      greetStreak.textContent = user.streak_current >= 1 ? `🔥 ${user.streak_current} hari berturut-turut` : '🔥 0 hari';
      greetStreak.style.cursor = "default";
      greetStreak.onclick = null;
    }
    if (greetLevel) {
      greetLevel.style.display = 'inline';
      greetLevel.textContent = `⚡ ${user.level_title || 'Pemain'}`;
    }
    if (btnGantiNama) {
      btnGantiNama.textContent = "Keluar Akun";
    }
  } else {
    // Guest Mode (Tahap 4)
    const guestName = getOrCreateGuestName();
    if (btnOpenAuth) btnOpenAuth.style.display = "block";
    if (btnTopProfile) btnTopProfile.style.display = "none";
    if (btnNotif) btnNotif.style.display = "none";

    if (greetArea) greetArea.style.display = "block";
    if (greetText) greetText.innerHTML = `👋 Halo, <strong>${guestName}</strong>!`;
    if (greetBadge) {
      greetBadge.textContent = 'Mode Tamu';
      greetBadge.className = 'greeting-badge badge-guest';
      greetBadge.style.display = 'inline-flex';
    }
    if (greetStreak) {
      greetStreak.textContent = '🔥 Masuk untuk mulai streak';
      greetStreak.style.cursor = "pointer";
      greetStreak.onclick = () => openAuthModal("login");
    }
    if (greetLevel) {
      greetLevel.style.display = 'none';
    }
    if (btnGantiNama) {
      btnGantiNama.textContent = "Masuk / Daftar";
    }
  }
}

// ===== FETCH PROFIL DATA =====
async function fetchProfilData() {
  if (!state.currentUser) {
    _profilData = null;
    return null;
  }
  try {
    const res = await fetch(`/api/profil/${encodeURIComponent(state.currentUser.username)}`);
    if (!res.ok) {
      _profilData = null;
      return null;
    }
    const data = await res.json();
    _profilData = data;
    return data;
  } catch(e) {
    console.warn('fetchProfilData error:', e);
    _profilData = null;
    return null;
  }
}

// ===== DAILY CHALLENGE (B3) =====
function updateDailyChallengeCard() {
  const card = document.getElementById("challengeCard");
  const icon = document.getElementById("challengeIcon");
  const txt = document.getElementById("challengeText");
  const badge = document.getElementById("challengeStatusBadge");
  const btn = document.getElementById("btnChallenge");
  const reward = document.getElementById("challengeReward");

  if (!card || !txt) return;

  const user = state.currentUser;
  const dc = user ? user.daily_challenge : null;
  const gameId = dc ? dc.game : "memory-card";
  const gameTitle = NAMA_TAMPILAN_GAME[gameId] || gameId;

  if (dc && dc.completed) {
    if (badge) {
      badge.textContent = "✅ Selesai";
      badge.className = "challenge-badge-done";
    }
    if (icon) icon.textContent = "🎉";
    txt.textContent = `Hebat! Tantangan ${gameTitle} hari ini selesai.`;
    if (reward) reward.textContent = "⭐ +50 XP Telah Diklaim";
    if (btn) {
      btn.textContent = "Main Lagi ▶";
      btn.onclick = () => play(`/${gameId}`, gameId);
    }
  } else {
    if (badge) {
      badge.textContent = "Aktif";
      badge.className = "challenge-badge-active";
    }
    if (icon) icon.textContent = "🎯";
    txt.textContent = `Capai skor 100 di ${gameTitle} hari ini!`;
    if (reward) reward.textContent = "+50 XP Bonus ⭐";
    if (btn) {
      btn.textContent = "▶ Main";
      btn.onclick = () => play(`/${gameId}`, gameId);
    }
  }
}

// ===== CHALLENGE LINK (B6) =====
function checkChallengeParam() {
  const params = new URLSearchParams(window.location.search);
  const challengeGame = params.get("challenge");
  const challengeScore = params.get("score");

  if (challengeGame && challengeScore) {
    const banner = document.getElementById("challengeBanner");
    const bannerText = document.getElementById("challengeBannerText");
    const btnTerima = document.getElementById("btnTerimaTantangan");
    const btnTutup = document.getElementById("btnTutupBanner");

    const gameTitle = NAMA_TAMPILAN_GAME[challengeGame] || challengeGame;
    if (banner && bannerText) {
      banner.style.display = "block";
      bannerText.textContent = `Kamu ditantang mengalahkan skor ${challengeScore} di ${gameTitle}!`;
    }
    if (btnTerima) {
      btnTerima.onclick = () => {
        play(`/${challengeGame}`, challengeGame);
      };
    }
    if (btnTutup) {
      btnTutup.onclick = () => {
        if (banner) banner.style.display = "none";
      };
    }
  }
}

// ===== ONBOARDING (B7) =====
function checkOnboarding() {
  const onboarded = localStorage.getItem("sakugame_onboarded");
  if (!onboarded) {
    const modal = document.getElementById("onboardingOverlay");
    if (modal) modal.style.display = "flex";
    setupOnboardingSlides();
  }
}

function setupOnboardingSlides() {
  let currentSlide = 0;
  const slides = document.querySelectorAll(".onboarding-slide");
  const dots = document.querySelectorAll(".onboarding-dots .dot");
  const btnNext = document.getElementById("btnOnboardNext");
  const btnSkip = document.getElementById("btnOnboardSkip");

  function showSlide(index) {
    slides.forEach((s, i) => s.classList.toggle("active", i === index));
    dots.forEach((d, i) => d.classList.toggle("active", i === index));
    if (btnNext) {
      btnNext.textContent = index === slides.length - 1 ? "Mulai Main 🚀" : "Lanjut ▶";
    }
  }

  function finishOnboarding() {
    localStorage.setItem("sakugame_onboarded", "true");
    const modal = document.getElementById("onboardingOverlay");
    if (modal) modal.style.display = "none";
  }

  if (btnNext) {
    btnNext.onclick = () => {
      if (currentSlide < slides.length - 1) {
        currentSlide++;
        showSlide(currentSlide);
      } else {
        finishOnboarding();
      }
    };
  }

  if (btnSkip) {
    btnSkip.onclick = finishOnboarding;
  }
}

// ===== AUTH MODAL HANDLERS =====
function openAuthModal(tab = "login") {
  const overlay = document.getElementById("authOverlay");
  const tabLogin = document.getElementById("tabLoginBtn");
  const tabRegister = document.getElementById("tabRegisterBtn");
  const tabRecover = document.getElementById("tabRecoverBtn");
  const formLogin = document.getElementById("formLogin");
  const formRegister = document.getElementById("formRegister");
  const formRecover = document.getElementById("formRecover");
  const recoveryBox = document.getElementById("recoveryCodeBox");

  // Clear all errors
  ["loginError", "regError", "recError"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = "";
  });

  if (overlay) overlay.style.display = "flex";

  [tabLogin, tabRegister, tabRecover].forEach(t => t && t.classList.remove("active"));
  [formLogin, formRegister, formRecover, recoveryBox].forEach(f => f && (f.style.display = "none"));

  if (tab === "login") {
    if (tabLogin) tabLogin.classList.add("active");
    if (formLogin) formLogin.style.display = "block";
  } else if (tab === "register") {
    if (tabRegister) tabRegister.classList.add("active");
    if (formRegister) formRegister.style.display = "block";
  } else if (tab === "recover") {
    if (tabRecover) tabRecover.classList.add("active");
    if (formRecover) formRecover.style.display = "block";
  }
}

function setupAuthModal() {
  const overlay = document.getElementById("authOverlay");
  const closeIcon = document.getElementById("authCloseIcon");
  const tabLogin = document.getElementById("tabLoginBtn");
  const tabRegister = document.getElementById("tabRegisterBtn");
  const tabRecover = document.getElementById("tabRecoverBtn");
  const formLogin = document.getElementById("formLogin");
  const formRegister = document.getElementById("formRegister");
  const formRecover = document.getElementById("formRecover");
  const recoveryBox = document.getElementById("recoveryCodeBox");

  const btnOpenAuth = document.getElementById("btnOpenAuth");
  const linkToRegister = document.getElementById("linkToRegister");
  const linkToLogin = document.getElementById("linkToLogin");

  function closeAuth() {
    if (overlay) overlay.style.display = "none";
  }

  if (btnOpenAuth) btnOpenAuth.onclick = () => openAuthModal("login");
  if (linkToRegister) linkToRegister.onclick = (e) => { e.preventDefault(); openAuthModal("register"); };
  if (linkToLogin) linkToLogin.onclick = (e) => { e.preventDefault(); openAuthModal("login"); };
  if (closeIcon) closeIcon.onclick = closeAuth;
  if (overlay) overlay.onclick = (e) => { if (e.target === overlay) closeAuth(); };

  if (tabLogin) tabLogin.onclick = () => openAuthModal("login");
  if (tabRegister) tabRegister.onclick = () => openAuthModal("register");
  if (tabRecover) tabRecover.onclick = () => openAuthModal("recover");

  // Password toggles (Tahap 4)
  document.querySelectorAll(".btn-toggle-pwd").forEach(btn => {
    btn.onclick = () => {
      const targetId = btn.dataset.target;
      const inp = document.getElementById(targetId);
      if (inp) {
        if (inp.type === "password") {
          inp.type = "text";
          btn.textContent = "👁️‍🗨️";
        } else {
          inp.type = "password";
          btn.textContent = "👁️";
        }
      }
    };
  });

  // Login submit
  if (formLogin) {
    formLogin.onsubmit = async (e) => {
      e.preventDefault();
      const username = document.getElementById("loginUsername").value.trim();
      const password = document.getElementById("loginPassword").value;
      const errEl = document.getElementById("loginError");
      errEl.textContent = "";

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok && data.status === "ok") {
          closeAuth();
          showToast(`Selamat datang kembali, ${data.user.username}! ✨`, "success");
          await checkAuthStatus();
          await fetchProfilData();
          await refreshLeaderboard();
          renderGames();
          updateDailyChallengeCard();
        } else {
          errEl.textContent = data.error || "Username atau password salah.";
        }
      } catch (err) {
        errEl.textContent = "Gagal terhubung ke server.";
      }
    };
  }

  // Register submit
  if (formRegister) {
    formRegister.onsubmit = async (e) => {
      e.preventDefault();
      const username = document.getElementById("regUsername").value.trim();
      const password = document.getElementById("regPassword").value;
      const errEl = document.getElementById("regError");
      errEl.textContent = "";

      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok && data.status === "ok") {
          formRegister.style.display = "none";
          if (recoveryBox) {
            recoveryBox.style.display = "block";
            const codeEl = document.getElementById("displayedRecoveryCode");
            if (codeEl) codeEl.textContent = data.recovery_code;
          }
          await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
          });
        } else {
          errEl.textContent = data.error || "Gagal mendaftar.";
        }
      } catch (err) {
        errEl.textContent = "Gagal terhubung ke server.";
      }
    };
  }

  // Copy recovery button
  const btnCopyRecovery = document.getElementById("btnCopyRecovery");
  if (btnCopyRecovery) {
    btnCopyRecovery.onclick = () => {
      const code = document.getElementById("displayedRecoveryCode").textContent;
      navigator.clipboard.writeText(code).then(() => {
        showToast("Kode recovery disalin ke clipboard! 📋", "success");
      });
    };
  }

  const btnCloseRecoveryBox = document.getElementById("btnCloseRecoveryBox");
  if (btnCloseRecoveryBox) {
    btnCloseRecoveryBox.onclick = async () => {
      closeAuth();
      await checkAuthStatus();
      const user = state.currentUser;
      if (user) {
        await fetchProfilData();
        showToast(`Akun berhasil dibuat! Selamat bermain, ${user.username}! 🎮`, "success");
      }
      renderGames();
      updateDailyChallengeCard();
    };
  }

  // Recover password submit
  if (formRecover) {
    formRecover.onsubmit = async (e) => {
      e.preventDefault();
      const username = document.getElementById("recUsername").value.trim();
      const recovery_code = document.getElementById("recCode").value.trim();
      const new_password = document.getElementById("recNewPass").value;
      const errEl = document.getElementById("recError");
      errEl.textContent = "";

      try {
        const res = await fetch("/api/auth/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, recovery_code, new_password })
        });
        const data = await res.json();
        if (res.ok && data.status === "ok") {
          showToast("Password berhasil direset! Silakan masuk dengan password barumu.", "success");
          openAuthModal("login");
          document.getElementById("loginUsername").value = username;
          document.getElementById("loginPassword").value = "";
        } else {
          errEl.textContent = data.error || "Gagal reset password.";
        }
      } catch (err) {
        errEl.textContent = "Gagal terhubung ke server.";
      }
    };
  }
}

// ===== NOTIFICATIONS MODAL (B4) =====
function setupNotifications() {
  const btnNotif = document.getElementById("btnNotif");
  const overlay = document.getElementById("notifOverlay");
  const closeIcon = document.getElementById("notifCloseIcon");
  const notifList = document.getElementById("notifList");

  async function openNotifs() {
    if (overlay) overlay.style.display = "flex";
    if (!state.currentUser) return;

    try {
      const res = await fetch("/api/notifications");
      const list = await res.json();
      renderNotifications(list);
    } catch (e) {
      console.warn("Fetch notifs error:", e);
    }
  }

  function closeNotifs() {
    if (overlay) overlay.style.display = "none";
  }

  function renderNotifications(list) {
    if (!notifList) return;
    notifList.innerHTML = "";

    if (!list || list.length === 0) {
      notifList.innerHTML = '<p class="notif-empty">Belum ada notifikasi.</p>';
      return;
    }

    list.forEach(item => {
      const el = document.createElement("div");
      el.className = "notif-item" + (item.read ? "" : " unread");

      const timeStr = new Date(item.timestamp).toLocaleTimeString("id-ID", {
        hour: "2-digit", minute: "2-digit", day: "numeric", month: "short"
      });

      el.innerHTML = `
        <div class="notif-text">${item.text}</div>
        <div class="notif-time">${timeStr}</div>
      `;

      el.onclick = async () => {
        if (!item.read) {
          el.classList.remove("unread");
          item.read = true;
          await fetch(`/api/notifications/${item.id}/read`, { method: "POST" });
          const badge = document.getElementById("notifBadge");
          if (badge) {
            const count = Math.max(0, parseInt(badge.textContent || 1) - 1);
            badge.textContent = count;
            badge.style.display = count > 0 ? "flex" : "none";
          }
        }
      };

      notifList.appendChild(el);
    });
  }

  if (btnNotif) btnNotif.onclick = openNotifs;
  if (closeIcon) closeIcon.onclick = closeNotifs;
  if (overlay) overlay.onclick = (e) => { if (e.target === overlay) closeNotifs(); };
}

// ===== BADGE DETAIL MODAL (Tahap 4) =====
function showBadgeDetail(badgeInfo, isUnlocked) {
  const modal = document.getElementById("badgeDetailOverlay");
  const iconEl = document.getElementById("badgeModalIcon");
  const titleEl = document.getElementById("badgeModalTitle");
  const descEl = document.getElementById("badgeModalDesc");
  const progEl = document.getElementById("badgeModalProgress");
  const btnClose = document.getElementById("btnCloseBadgeModal");

  if (!modal) return;

  iconEl.textContent = badgeInfo.icon;
  titleEl.textContent = badgeInfo.name;
  descEl.textContent = badgeInfo.desc;

  if (isUnlocked) {
    progEl.innerHTML = `✅ <strong>Lencana Terbuka!</strong><br><span style="font-size:0.8rem;color:#cbd5e1;">Prestasi berhasil diraih di akunmu.</span>`;
    progEl.style.borderColor = "#10b981";
    progEl.style.color = "#10b981";
  } else {
    progEl.innerHTML = `🔒 <strong>Syarat Membuka:</strong><br><span style="font-size:0.8rem;color:#cbd5e1;">${badgeInfo.req || badgeInfo.desc}</span>`;
    progEl.style.borderColor = "rgba(251, 191, 36, 0.4)";
    progEl.style.color = "#fbbf24";
  }

  modal.style.display = "flex";

  if (btnClose) {
    btnClose.onclick = () => modal.style.display = "none";
  }
  modal.onclick = (e) => {
    if (e.target === modal) modal.style.display = "none";
  };
}

// ===== ENHANCED PROFILE MODAL (B1, B2, B6, Tahap 4) =====
async function openProfile() {
  document.body.style.overflow = 'hidden';
  const user = state.currentUser;
  const isGuest = !user;
  const guestName = getOrCreateGuestName();
  const nama = user ? user.username : guestName;

  if (user) {
    await fetchProfilData();
  }
  const data = _profilData;

  const profileNama = document.getElementById('profileNama');
  if (profileNama) profileNama.textContent = nama;

  const avatar = document.getElementById('profileAvatar');
  if (avatar) {
    const av = user ? user.avatar : "👤";
    if (av) {
      avatar.textContent = av;
    } else {
      avatar.textContent = nama.charAt(0).toUpperCase();
      avatar.style.background = stringToColor(nama);
    }
  }

  // Level badge & Title
  const lvlBadge = document.getElementById("profileLevelBadge");
  if (lvlBadge) {
    if (user) {
      lvlBadge.textContent = `Level ${user.level}: ${user.level_title || 'Pemain'}`;
    } else {
      lvlBadge.textContent = "Mode Tamu";
    }
  }

  // Streak badge
  const profileStreak = document.getElementById('profileStreak');
  if (profileStreak) {
    if (user) {
      const streak = user.streak_current || 0;
      const shield = user.streak_shield || 0;
      const shieldStr = shield > 0 ? ` (🛡️ ${shield} Shield)` : "";
      profileStreak.textContent = `🔥 ${streak} hari berturut-turut${shieldStr}`;
      profileStreak.style.cursor = "default";
      profileStreak.onclick = null;
    } else {
      profileStreak.textContent = "🔥 Masuk untuk mulai streak";
      profileStreak.style.cursor = "pointer";
      profileStreak.onclick = () => {
        closeProfile();
        openAuthModal("login");
      };
    }
  }

  // XP Progress Bar
  const xpNumbers = document.getElementById("profileXpNumbers");
  const xpFill = document.getElementById("profileXpFill");
  if (user) {
    const xpInLevel = user.xp_in_level || 0;
    const xpNeeded = user.xp_needed || 50;
    const pct = Math.min(100, Math.round((xpInLevel / xpNeeded) * 100));
    if (xpNumbers) xpNumbers.textContent = `${user.xp} Total XP (${xpInLevel} / ${xpNeeded} di Lvl ${user.level})`;
    if (xpFill) xpFill.style.width = `${pct}%`;
  } else {
    if (xpNumbers) xpNumbers.textContent = "Masuk untuk kumpulkan XP";
    if (xpFill) xpFill.style.width = "0%";
  }

  // Badges Grid (12 Badges)
  const badgesGrid = document.getElementById("badgesGrid");
  const badgesCount = document.getElementById("unlockedBadgesCount");
  const userBadges = (user && user.achievements) ? user.achievements : [];

  if (badgesGrid) {
    badgesGrid.innerHTML = "";
    BADGES_INFO.forEach(b => {
      const isUnlocked = userBadges.includes(b.id);
      const card = document.createElement("div");
      card.className = "badge-card" + (isUnlocked ? " unlocked" : " locked");
      card.innerHTML = `
        <span class="badge-icon">${b.icon}</span>
        <span class="badge-name">${b.name}</span>
      `;
      card.onclick = () => showBadgeDetail(b, isUnlocked);
      badgesGrid.appendChild(card);
    });
  }
  if (badgesCount) badgesCount.textContent = userBadges.length;

  // Stats per Game
  const statsContainer = document.getElementById('profileStats');
  if (statsContainer) {
    statsContainer.innerHTML = '';
    if (user && data && data.skor_per_game) {
      CONFIG_GAMES.forEach(g => {
        const skor = data.skor_per_game[g.id];
        const card = document.createElement('div');
        card.className = 'profile-stat-card';
        if (skor !== null && skor > 0) {
          card.innerHTML = `<div class="stat-game">${g.ikon} ${g.nama}</div><div class="stat-skor">${skor}</div>`;
        } else {
          card.innerHTML = `<div class="stat-game">${g.ikon} ${g.nama}</div><div class="stat-skor" style="color:var(--text-dim);">-</div>`;
        }
        statsContainer.appendChild(card);
      });
    } else {
      // Guest profile prompt
      statsContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 14px; background: rgba(15,23,42,0.6); border-radius: 10px; border: 1px dashed rgba(139,92,246,0.3);">
          <p style="font-size:0.85rem; color:#94a3b8; margin:0 0 8px;">Skor tamu tidak disimpan di profil.</p>
          <button class="btn-primary btn-pill-44" style="font-size:0.85rem; height:36px;" id="btnProfilePromptLogin">Masuk untuk Simpan Skor</button>
        </div>
      `;
      const promptBtn = document.getElementById("btnProfilePromptLogin");
      if (promptBtn) {
        promptBtn.onclick = () => {
          closeProfile();
          openAuthModal("login");
        };
      }
    }
  }

  // Avatar picker setup
  const avatarToggle = document.getElementById("avatarPickerToggle");
  const avatarPicker = document.getElementById("avatarPicker");
  if (avatarToggle && avatarPicker) {
    avatarPicker.style.display = "none";
    if (isGuest) {
      avatarToggle.style.display = "none";
    } else {
      avatarToggle.style.display = "flex";
      avatarToggle.onclick = () => {
        avatarPicker.style.display = avatarPicker.style.display === "none" ? "grid" : "none";
      };
      avatarPicker.innerHTML = "";
      AVATAR_LIST.forEach(emoji => {
        const btn = document.createElement("button");
        btn.className = "avatar-option" + (emoji === (user?.avatar) ? " selected" : "");
        btn.textContent = emoji;
        btn.type = "button";
        btn.onclick = async () => {
          localStorage.setItem("sakugame_avatar", emoji);
          if (user) {
            await fetch("/api/auth/avatar", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ avatar: emoji })
            });
            user.avatar = emoji;
          }
          if (avatar) avatar.textContent = emoji;
          avatarPicker.querySelectorAll(".avatar-option").forEach(b => b.classList.remove("selected"));
          btn.classList.add("selected");
          renderAuthUI(!!user, user);
        };
        avatarPicker.appendChild(btn);
      });
    }
  }

  // Share profile
  const btnShare = document.getElementById("btnShareProfile");
  if (btnShare) {
    btnShare.style.display = isGuest ? "none" : "flex";
    btnShare.onclick = () => {
      const shareUrl = window.location.origin;
      const text = `Lihat profil SakuGame milikku (${nama}): Level ${user?.level || 0} dengan ${userBadges.length} Lencana! Mainkan game seru di ${shareUrl}`;
      if (navigator.share) {
        navigator.share({ title: `Profil SakuGame - ${nama}`, text, url: shareUrl });
      } else {
        navigator.clipboard.writeText(text).then(() => showToast("Tautan profil disalin! 📋", "success"));
      }
    };
  }

  // Change Password button (only for logged in users)
  const btnChangePass = document.getElementById("btnChangePassword");
  if (btnChangePass) {
    btnChangePass.style.display = isGuest ? "none" : "flex";
    btnChangePass.onclick = () => openChangePasswordModal();
  }

  // Logout / Guest Login buttons
  const btnLogout = document.getElementById("profileLogoutBtn");
  const btnGuestLogin = document.getElementById("profileGuestLoginBtn");

  if (isGuest) {
    if (btnLogout) btnLogout.style.display = "none";
    if (btnGuestLogin) {
      btnGuestLogin.style.display = "flex";
      btnGuestLogin.onclick = () => {
        closeProfile();
        openAuthModal("login");
      };
    }
  } else {
    if (btnGuestLogin) btnGuestLogin.style.display = "none";
    if (btnLogout) {
      btnLogout.style.display = "flex";
      btnLogout.onclick = async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        localStorage.removeItem("namaPemain");
        localStorage.removeItem("sakugame_avatar");
        state.currentUser = null;
        _profilData = null;
        closeProfile();
        showToast("Berhasil keluar 👋");
        await checkAuthStatus();
        await refreshLeaderboard();
        renderGames();
        updateDailyChallengeCard();
      };
    }
  }

  const overlay = document.getElementById('profileOverlay');
  if (overlay) overlay.style.display = 'flex';
  const panel = document.getElementById('profilePanel');
  if (panel) {
    panel.classList.add('profile-open');
  }
}

function closeProfile() {
  const panel = document.getElementById('profilePanel');
  if (panel) panel.classList.remove('profile-open');
  const overlay = document.getElementById('profileOverlay');
  if (overlay) overlay.style.display = 'none';
  document.body.style.overflow = '';
  // Restore background scroll position if it was saved
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const firstNav = document.querySelector('.nav-item[data-target="top"]');
  if (firstNav) firstNav.classList.add('active');
}

// ===== CHANGE PASSWORD MODAL =====
function openChangePasswordModal() {
  const overlay = document.getElementById('changePasswordOverlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  ['cpOldPassword', 'cpNewPassword', 'cpConfirmPassword'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.type = 'password'; }
  });
  const msg = document.getElementById('cpMessage');
  if (msg) msg.textContent = '';
  const oldInput = document.getElementById('cpOldPassword');
  if (oldInput) oldInput.focus();
}

function closeChangePasswordModal() {
  const overlay = document.getElementById('changePasswordOverlay');
  if (overlay) overlay.style.display = 'none';
}

function setupChangePasswordListeners() {
  const btnSubmit = document.getElementById('btnSubmitChangePassword');
  const btnClose = document.getElementById('btnCloseChangePassword');
  const overlay = document.getElementById('changePasswordOverlay');

  if (btnClose) btnClose.onclick = closeChangePasswordModal;
  if (overlay) overlay.onclick = (e) => { if (e.target === overlay) closeChangePasswordModal(); };

  if (btnSubmit) {
    btnSubmit.onclick = async () => {
      const oldPw = document.getElementById('cpOldPassword')?.value || '';
      const newPw = document.getElementById('cpNewPassword')?.value || '';
      const confPw = document.getElementById('cpConfirmPassword')?.value || '';
      const msg = document.getElementById('cpMessage');

      if (!oldPw || !newPw || !confPw) {
        if (msg) msg.textContent = 'Semua kolom wajib diisi';
        return;
      }
      if (newPw.length < 6) {
        if (msg) msg.textContent = 'Password baru minimal 6 karakter';
        return;
      }
      if (newPw !== confPw) {
        if (msg) msg.textContent = 'Konfirmasi password tidak cocok';
        return;
      }
      if (oldPw === newPw) {
        if (msg) msg.textContent = 'Password baru tidak boleh sama dengan password lama';
        return;
      }

      btnSubmit.disabled = true;
      btnSubmit.textContent = 'Mengganti...';

      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ old_password: oldPw, new_password: newPw }),
        });
        const data = await res.json();

        if (res.ok) {
          closeChangePasswordModal();
          showToast('✅ Password berhasil diganti!', 'success');
          const banner = document.getElementById('mustChangePasswordBanner');
          if (banner) banner.style.display = 'none';
          if (msg) msg.textContent = '';
        } else {
          if (msg) msg.textContent = data.error || 'Gagal mengganti password';
        }
      } catch (err) {
        if (msg) msg.textContent = 'Kesalahan jaringan. Coba lagi.';
      }

      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Ganti Password';
    };
  }

  // Password toggle eye icons
  document.querySelectorAll('.password-toggle').forEach(btn => {
    btn.onclick = () => {
      const target = document.getElementById(btn.dataset.target);
      if (target) {
        target.type = target.type === 'password' ? 'text' : 'password';
        btn.textContent = target.type === 'password' ? '👁️' : '👁️‍🗨️';
      }
    };
  });
}

// ===== WAJIB GANTI PASSWORD BANNER =====
function checkMustChangePassword(user) {
  const banner = document.getElementById('mustChangePasswordBanner');
  if (!banner) return;
  if (user && user.wajib_ganti_password) {
    banner.style.display = 'block';
    banner.onclick = () => openChangePasswordModal();
  } else {
    banner.style.display = 'none';
  }
}

// ===== STATS & LEADERBOARD =====
async function muatStatistik() {
  try {
    const res = await fetch("/api/statistik");
    const data = await res.json();
    state.statistik = data;
    try {
      UI.stats.game.textContent = data.total_game;
      UI.stats.pemain.textContent = data.total_pemain;
      UI.stats.rekor.textContent = data.total_rekor;
      UI.stats.juara.textContent = data.juara ? data.juara.nama : '---';
    } catch (errStats) {}

    try {
      tampilkanTrending(data.top_per_game || {});
    } catch (e) {}

    // Weekly Champions (C2)
    const callout = document.getElementById("weeklyChampCallout");
    const calloutTxt = document.getElementById("weeklyChampText");
    if (callout && data.weekly_champions && Object.keys(data.weekly_champions).length > 0) {
      const currentGame = state.leaderboard.game;
      const champ = data.weekly_champions[currentGame];
      if (champ) {
        callout.style.display = "flex";
        calloutTxt.textContent = `👑 Juara Minggu Lalu di ${NAMA_TAMPILAN_GAME[currentGame]}: ${champ.nama} (${champ.skor} poin)`;
      } else {
        callout.style.display = "none";
      }
    } else if (callout) {
      callout.style.display = "none";
    }
  } catch (err) {
    console.error("Gagal memuat statistik:", err);
  }
}

async function refreshLeaderboard() {
  const { game, periode } = state.leaderboard;
  const url = `/api/leaderboard/${game}?periode=${periode}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    renderLeaderboard(data);
  } catch (err) {
    console.error("Gagal refresh leaderboard:", err);
  }
}

function renderLeaderboard(data) {
  const top10 = data.top10 || [];
  const user = data.user;
  const sorted = [...top10].sort((a, b) => b.skor - a.skor);
  const rankList = document.getElementById('rankList');
  if (!rankList) return;
  rankList.innerHTML = '';

  // Desktop: podium
  const podiumMapping = [
    { id: 'p1', rank: 1 },
    { id: 'p2', rank: 2 },
    { id: 'p3', rank: 3 }
  ];

  podiumMapping.forEach(({ id, rank }) => {
    const player = sorted[rank - 1];
    const elName = document.getElementById(id + '-name');
    const elScore = document.getElementById(id + '-score');
    const elAvatar = document.getElementById(id + '-avatar');
    const crown = document.querySelector(`.${id} .crown`);
    if (player) {
      if (elName) elName.textContent = player.nama;
      if (elScore) elScore.textContent = player.skor === 0 ? '-' : player.skor;
      if (elAvatar) {
        elAvatar.textContent = player.nama.charAt(0).toUpperCase();
        elAvatar.style.background = stringToColor(player.nama);
      }
      if (crown) crown.style.display = (id === 'p1') ? 'block' : 'none';
    } else {
      if (elName) elName.textContent = '-';
      if (elScore) elScore.textContent = '-';
      if (elAvatar) { elAvatar.textContent = '?'; elAvatar.style.background = '#334155'; }
      if (crown) crown.style.display = 'none';
    }
  });

  if (sorted.length === 0) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'rank-status';
    const periode = state.leaderboard.periode;
    const pesan = periode === 'semua' ? 'Belum ada skor 🎮' :
                  periode === 'minggu' ? 'Belum ada yang main minggu ini 🎮' :
                  'Belum ada yang main hari ini 🎮';
    emptyEl.innerHTML = `${pesan}<br><button class="btn-primary rank-status-btn" onclick="play('/${state.leaderboard.game}','${state.leaderboard.game}')">Jadilah yang pertama! ▶</button>`;
    rankList.appendChild(emptyEl);
    updateUserCard(user);
    return;
  }

  const startIdx = isMobile() ? 0 : 3;
  const displayList = isMobile() ? sorted : sorted.slice(3);

  if (displayList.length === 0) {
    updateUserCard(user);
    return;
  }

  displayList.forEach((player, i) => {
    const rank = isMobile() ? i + 1 : i + 4;
    const item = document.createElement('div');
    item.className = 'rank-item';
    if (rank === 1) item.classList.add('rank-1');
    if (rank === 2) item.classList.add('rank-2');
    if (rank === 3) item.classList.add('rank-3');

    const isUserRow = user && player.nama.toLowerCase() === user.nama.toLowerCase();
    if (isUserRow) item.classList.add('is-user');

    const rankDisplay = rank <= 3
      ? (rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉')
      : rank;

    const skorDisplay = player.skor === 0 ? '-' : player.skor;
    const skorClass = player.skor === 0 ? 'rank-score muted' : 'rank-score';

    item.innerHTML = `
      <span class="rank-num">${rankDisplay}</span>
      <div class="avatar" style="background:${stringToColor(player.nama)}">${player.nama.charAt(0).toUpperCase()}</div>
      <span class="rank-name">${player.nama}</span>
      <span class="${skorClass}">${skorDisplay}</span>
    `;
    rankList.appendChild(item);
  });

  updateUserCard(user);
}

function updateUserCard(user) {
  const userCard = document.getElementById('userRankCard');
  if (!userCard) return;

  if (state.currentUser && user) {
    userCard.style.display = 'block';
    userCard.style.cursor = "default";
    userCard.onclick = null;
    document.getElementById('userRankVal').textContent = '#' + user.rank;
    document.getElementById('userRankName').textContent = user.nama;
    document.getElementById('userRankMeta').textContent = user.rank === 1
      ? "Kamu adalah sang juara! 🏆"
      : `Butuh ${user.diff_next} poin lagi untuk naik peringkat.`;
  } else if (state.currentUser && !user) {
    userCard.style.display = 'block';
    userCard.style.cursor = "default";
    userCard.onclick = null;
    document.getElementById('userRankVal').textContent = '#--';
    document.getElementById('userRankName').textContent = state.currentUser.username;
    document.getElementById('userRankMeta').textContent = 'Mainkan game ini untuk masuk peringkat!';
  } else {
    // Guest user card prompt (Tahap 4)
    userCard.style.display = 'block';
    userCard.style.cursor = 'pointer';
    document.getElementById('userRankVal').textContent = '🔑';
    document.getElementById('userRankName').textContent = 'Masuk untuk ikut peringkat';
    document.getElementById('userRankMeta').textContent = 'Ketuk di sini untuk masuk atau buat akun baru.';
    userCard.onclick = () => openAuthModal("login");
  }
}

// ===== RENDER GAMES =====
function renderGames() {
  UI.menuGrid.innerHTML = '';
  const template = document.getElementById('tmplKartuGame');

  const filtered = CONFIG_GAMES.filter(g => {
    const matchKat = state.kategoriAktif === 'semua' || g.kategori === state.kategoriAktif;
    const matchSearch = g.nama.toLowerCase().includes(state.kataKunci.toLowerCase());
    return matchKat && matchSearch;
  });

  let trendingFirstId = null;
  if (state.statistik && state.statistik.top_per_game) {
    trendingFirstId = Object.keys(state.statistik.top_per_game)[0];
  }

  filtered.forEach(g => {
    const clone = template.content.cloneNode(true);
    const card = clone.querySelector('.kartu-game');
    const thumb = clone.querySelector('.thumbnail');

    thumb.classList.add(g.tema);
    clone.querySelector('.badge-kategori').textContent = g.kategori.toUpperCase();
    clone.querySelector('.thumb-ikon').textContent = g.ikon;
    clone.querySelector('h2').textContent = g.nama;
    clone.querySelector('.deskripsi').textContent = g.desk;

    if (state.statistik && state.statistik.top_per_game[g.id]) {
      const top = state.statistik.top_per_game[g.id];
      clone.querySelector('.top-val').textContent = `${top.nama} (${top.skor})`;
    }

    if (g.id === trendingFirstId) {
      const badgePop = clone.querySelector('.badge-populer');
      if (badgePop) badgePop.style.display = 'block';
    }

    const badgeRekormu = clone.querySelector('.badge-rekormu');
    if (badgeRekormu) {
      if (state.currentUser && _profilData && _profilData.skor_per_game && _profilData.skor_per_game[g.id] != null) {
        const skorTampil = _profilData.skor_per_game[g.id];
        if (skorTampil > 0) {
          badgeRekormu.textContent = `Rekormu: ${skorTampil}`;
          badgeRekormu.style.display = 'inline';
        } else {
          badgeRekormu.style.display = 'none';
        }
      } else {
        // Guests have badge-rekormu hidden
        badgeRekormu.style.display = 'none';
      }
    }

    const btn = clone.querySelector('.btn-main');
    btn.onclick = (e) => {
      e.stopPropagation();
      play(g.path, g.id);
    };

    UI.menuGrid.appendChild(clone);
  });

  document.getElementById('pesanKosong').style.display = filtered.length === 0 ? 'block' : 'none';
}

// ===== PLAY ACTION =====
function play(path, gameId) {
  const game = gameId || path.replace('/', '');
  window.location.href = path;
}

// ===== LISTENERS =====
function setupListeners() {
  const btnGantiNama = document.getElementById('btnGantiNama');
  if (btnGantiNama) {
    btnGantiNama.onclick = async () => {
      if (state.currentUser) {
        await fetch("/api/auth/logout", { method: "POST" });
        state.currentUser = null;
        _profilData = null;
        localStorage.removeItem("namaPemain");
        showToast("Berhasil keluar 👋");
        await checkAuthStatus();
        await refreshLeaderboard();
        renderGames();
      } else {
        openAuthModal("login");
      }
    };
  }

  if (UI.inputCari) {
    UI.inputCari.oninput = (e) => {
      state.kataKunci = e.target.value;
      renderGames();
    };
  }

  UI.filterTabs.forEach(tab => {
    tab.onclick = () => {
      UI.filterTabs.forEach(t => t.classList.remove('aktif'));
      tab.classList.add('aktif');
      state.kategoriAktif = tab.dataset.kategori;
      renderGames();
    };
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('aktif'));
      btn.classList.add('aktif');
      state.leaderboard.game = btn.dataset.game;
      refreshLeaderboard();
      muatStatistik();
    };
  });

  document.querySelectorAll('.period-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('aktif'));
      btn.classList.add('aktif');
      state.leaderboard.periode = btn.dataset.period;
      refreshLeaderboard();
    };
  });

  const btnQuickPlay = document.getElementById('btnQuickPlay');
  if (btnQuickPlay) {
    btnQuickPlay.onclick = () => {
      play(CONFIG_GAMES[0].path, CONFIG_GAMES[0].id);
    };
  }

  // Topbar profile trigger
  const btnTopProfile = document.getElementById("btnTopProfile");
  if (btnTopProfile) {
    btnTopProfile.onclick = openProfile;
  }

  setupBottomNav();
  setupAuthModal();
  setupNotifications();
}

function setupBottomNav() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.onclick = () => {
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      const target = item.dataset.target;
      if (target === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (target === 'profile') {
        openProfile();
      } else {
        const el = document.getElementById(target);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  });

  const profileClose = document.getElementById('profileClose');
  if (profileClose) profileClose.onclick = closeProfile;

  const profileCloseX = document.getElementById('profileCloseX');
  if (profileCloseX) profileCloseX.onclick = closeProfile;

  const profileOverlay = document.getElementById('profileOverlay');
  if (profileOverlay) {
    profileOverlay.onclick = (e) => {
      if (e.target === profileOverlay) closeProfile();
    };
  }
}

// ===== TRENDING CAROUSEL =====
function tampilkanTrending(topPerGame) {
  const section = UI.trending.section;
  const list = UI.trending.list;
  if (!section || !list) return;
  list.innerHTML = '';
  const items = Object.entries(topPerGame);

  if (items.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
  items.forEach(([gameId, data], index) => {
    const item = document.createElement('div');
    item.className = 'trending-item';
    item.onclick = () => play(`/${gameId}`, gameId);
    item.innerHTML = `
      <div class="trending-peringkat">${index + 1}</div>
      <div class="trending-detail">
        <div class="trending-nama-game">${NAMA_TAMPILAN_GAME[gameId] || gameId}</div>
        <div class="trending-skor">Juara: <strong>${data.nama} (${data.skor})</strong></div>
      </div>
    `;
    list.appendChild(item);
  });

  list.scrollLeft = 0;
  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(() => {
      list.scrollLeft = 0;
    });
  }
}

// ===== PWA SERVICE WORKER (C1) =====
function registerPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/static/sw.js')
        .then(reg => console.log('PWA Service Worker registered:', reg.scope))
        .catch(err => console.log('PWA Service Worker registration failed:', err));
    });
  }
}

// ===== INITIALIZATION =====
async function init() {
  setupListeners();
  setupChangePasswordListeners();
  await checkAuthStatus();
  await muatStatistik();
  await refreshLeaderboard();
  renderGames();
  updateDailyChallengeCard();
  checkChallengeParam();
  checkOnboarding();
  registerPWA();

  if (state.currentUser) {
    await fetchProfilData();
    renderGames();
  }
}

init();
