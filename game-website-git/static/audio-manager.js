// SakuGame Audio Manager v5
// Web Audio API + fallback HTML5 Audio. Audio di-"unlock" pada gesture pertama
// (klik / sentuh / tombol keyboard) supaya lolos autoplay policy browser desktop.
const SoundManager = {
    ctx: null,
    audioCache: new Map(),   // nama -> AudioBuffer (sudah di-decode)
    rawCache: new Map(),     // nama -> ArrayBuffer mentah (hasil fetch)
    requested: new Set(),    // nama yang sudah pernah di-fetch
    debug: false,            // ketik SoundManager.debug = true di console untuk log
    isMuted: (function () {
        try { return localStorage.getItem('sakugame-muted') === 'true'; }
        catch (e) { return false; }
    })(),

    SOUND_NAMES: [
        'click', 'type', 'correct', 'wrong', 'timeout', 'win-word',
        'card-flip', 'match', 'mismatch', 'win-memory',
        'place', 'win-ttt', 'draw',
        'shoot', 'hit', 'explosion', 'gameover', 'levelup'
    ],

    url(name) {
        return `/static/assets/sounds/${name}.wav?v=5`;
    },

    // ---------- AudioContext ----------
    getContext() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            try {
                this.ctx = new AC();
            } catch (e) {
                console.warn('Web Audio API tidak tersedia:', e);
                return null;
            }
        }
        return this.ctx;
    },

    // Dipanggil dari gesture pengguna. Aman dipanggil berkali-kali.
    unlock() {
        const ctx = this.getContext();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            const p = ctx.resume();
            if (p && p.catch) p.catch(() => {});
        }
        try { // buffer senyap 1 sampel: memastikan context benar-benar aktif (Safari/iOS)
            const src = ctx.createBufferSource();
            src.buffer = ctx.createBuffer(1, 1, 22050);
            src.connect(ctx.destination);
            src.start(0);
        } catch (e) { /* abaikan */ }
        this.decodePending();
    },

    installUnlock() {
        const handler = () => this.unlock();
        ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(ev =>
            document.addEventListener(ev, handler, true)
        );
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        });
    },

    // ---------- Preload ----------
    // Aman dipanggil berkali-kali dan dari tiap game; nama yang sama hanya di-fetch sekali.
    preloadSounds(list) {
        (list || this.SOUND_NAMES).forEach(name => {
            if (this.requested.has(name)) return;
            this.requested.add(name);
            fetch(this.url(name))
                .then(r => {
                    if (!r.ok) throw new Error(`HTTP ${r.status} untuk ${this.url(name)}`);
                    return r.arrayBuffer();
                })
                .then(buf => {
                    this.rawCache.set(name, buf);
                    this.decodeOne(name);
                })
                .catch(err => {
                    this.requested.delete(name);
                    console.warn(`Gagal preload sound "${name}":`, err.message);
                });
        });
    },

    decodeOne(name) {
        if (!this.ctx || this.audioCache.has(name) || !this.rawCache.has(name)) return;
        const copy = this.rawCache.get(name).slice(0); // decodeAudioData "menghabiskan" buffer
        new Promise((resolve, reject) => this.ctx.decodeAudioData(copy, resolve, reject))
            .then(buffer => this.audioCache.set(name, buffer))
            .catch(err => console.warn(`Gagal decode sound "${name}":`, err && err.message));
    },

    decodePending() {
        this.rawCache.forEach((_, name) => this.decodeOne(name));
    },

    // ---------- Putar ----------
    playSound(name, volume = 1.0) {
        if (this.debug) {
            console.log('[SFX]', name, 'muted=', this.isMuted,
                'ctx=', this.ctx ? this.ctx.state : 'belum ada',
                'cached=', this.audioCache.has(name));
        }
        if (this.isMuted) return;
        const vol = Math.max(0, Math.min(1, volume));
        const ctx = this.ctx;
        const buffer = this.audioCache.get(name);

        if (ctx && buffer && ctx.state === 'running') {
            try {
                const src = ctx.createBufferSource();
                const gain = ctx.createGain();
                gain.gain.value = vol;
                src.buffer = buffer;
                src.connect(gain);
                gain.connect(ctx.destination);
                src.start(0);
                return;
            } catch (e) {
                console.warn(`Web Audio error untuk ${name}:`, e);
            }
        }
        // Belum siap (context masih suspended / buffer belum ter-decode): coba bangunkan
        // lalu pakai fallback HTML5 Audio agar suara tetap keluar.
        this.unlock();
        this.playSoundFallback(name, vol);
    },

    playSoundFallback(name, volume) {
        if (this.isMuted) return;
        try {
            const audio = new Audio(this.url(name));
            audio.volume = volume;
            const p = audio.play();
            if (p && p.catch) p.catch(e => console.warn(`Fallback audio gagal untuk ${name}:`, e.message));
        } catch (e) {
            console.warn(`Fallback audio error untuk ${name}:`, e);
        }
    },

    // ---------- Mute ----------
    toggleMute() {
        this.isMuted = !this.isMuted;
        try { localStorage.setItem('sakugame-muted', this.isMuted); } catch (e) { /* abaikan */ }
        this.updateAllMuteButtons();
        if (!this.isMuted) {
            this.unlock();
            this.playClick();
        }
        return this.isMuted;
    },

    getMuteState() {
        return this.isMuted;
    },

    updateAllMuteButtons() {
        document.querySelectorAll('.sound-toggle').forEach(btn => {
            btn.textContent = this.isMuted ? '🔇' : '🔊';
            btn.title = this.isMuted ? 'Nyalakan suara' : 'Matikan suara';
        });
    },

    createMuteButton(parent = document.body) {
        const btn = document.createElement('button');
        btn.className = 'sound-toggle';
        btn.type = 'button';
        // FIX #5: Moved to bottom-right, above bottom nav, smaller & semi-transparent
        btn.style.cssText = `
            position: fixed;
            bottom: 72px;
            right: 12px;
            z-index: 998;
            background: rgba(0,0,0,0.6);
            border: 2px solid #fff;
            color: white;
            border-radius: 50%;
            width: 36px;
            height: 36px;
            font-size: 16px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: opacity 0.2s, background 0.2s;
            opacity: 0.7;
        `;
        btn.addEventListener('mouseenter', () => { btn.style.opacity = '1'; btn.style.background = 'rgba(0,0,0,0.8)'; });
        btn.addEventListener('mouseleave', () => { btn.style.opacity = '0.7'; btn.style.background = 'rgba(0,0,0,0.6)'; });
        btn.addEventListener('click', () => this.toggleMute());
        (parent || document.body).appendChild(btn);   // append DULU
        this.updateAllMuteButtons();                  // baru isi ikon
        return btn;
    },

    // Cek cepat dari console: SoundManager.status()
    status() {
        const info = {
            muted: this.isMuted,
            ctxState: this.ctx ? this.ctx.state : 'belum dibuat',
            terdecode: [...this.audioCache.keys()],
            belumTerdecode: this.SOUND_NAMES.filter(n => !this.audioCache.has(n))
        };
        console.log(info);
        return info;
    },

    // ---------- Method praktis ----------
    playClick(vol = 0.6)      { this.playSound('click', vol); },
    playType(vol = 0.5)       { this.playSound('type', vol); },
    playCorrect(vol = 0.8)    { this.playSound('correct', vol); },
    playWrong(vol = 0.8)      { this.playSound('wrong', vol); },
    playTimeout(vol = 1.0)    { this.playSound('timeout', vol); },
    playWinWord(vol = 1.0)    { this.playSound('win-word', vol); },
    playCardFlip(vol = 0.7)   { this.playSound('card-flip', vol); },
    playMatch(vol = 0.8)      { this.playSound('match', vol); },
    playMismatch(vol = 0.8)   { this.playSound('mismatch', vol); },
    playWinMemory(vol = 1.0)  { this.playSound('win-memory', vol); },
    playPlace(vol = 0.7)      { this.playSound('place', vol); },
    playWinTtt(vol = 1.0)     { this.playSound('win-ttt', vol); },
    playDraw(vol = 0.8)       { this.playSound('draw', vol); },
    playShoot(vol = 0.6)      { this.playSound('shoot', vol); },
    playHit(vol = 0.9)        { this.playSound('hit', vol); },
    playExplosion(vol = 0.9)  { this.playSound('explosion', vol); },
    playGameOver(vol = 1.0)   { this.playSound('gameover', vol); },
    playLevelUp(vol = 1.0)    { this.playSound('levelup', vol); }
};

window.SoundManager = SoundManager;

(function bootSoundManager() {
    const start = () => {
        SoundManager.installUnlock();
        SoundManager.preloadSounds();   // fetch semua file; decode menyusul saat unlock
        const container = document.querySelector('.sound-toggle-container') || document.body;
        if (!document.querySelector('.sound-toggle')) {
            SoundManager.createMuteButton(container);
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
