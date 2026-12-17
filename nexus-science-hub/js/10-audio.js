/* Audio ambiental y efectos de sonido. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
const Amb = {
            ctx: null, on: false, vol: 0.35, pref: store.getItem('nexus_sound') !== 'off',
            CH: [[73.42, 146.83, 220, 277.18, 329.63], [61.74, 123.47, 185, 220, 277.18], [98, 146.83, 185, 246.94, 293.66], [55, 164.81, 220, 246.94, 329.63]],
            NOTES: [587.33, 659.25, 739.99, 880, 987.77, 1174.66],
            init() {
                const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
                const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
                const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.4;
                this.bus = c.createGain(); this.bus.connect(lp); lp.connect(this.out);
                
                const dl = c.createDelay(1.5), fb = c.createGain(), wet = c.createGain(), df = c.createBiquadFilter();
                dl.delayTime.value = 0.42; fb.gain.value = 0.55; wet.gain.value = 0.6; df.type = 'lowpass'; df.frequency.value = 1600;
                lp.connect(dl); dl.connect(df); df.connect(fb); fb.connect(dl); df.connect(wet); wet.connect(this.out);
                
                const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 0.05; lg.gain.value = 900; lf.connect(lg); lg.connect(lp.frequency); lf.start();
                
                this.voices = this.CH[0].map(f => {
                    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), a = c.createOscillator(), ag = c.createGain();
                    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = o2.frequency.value = f; o2.detune.value = 7; g.gain.value = 0.05; g2.gain.value = 0.4;
                    a.frequency.value = 0.04 + Math.random() * 0.08; ag.gain.value = 0.035; a.connect(ag); ag.connect(g.gain);
                    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus); o.start(); o2.start(); a.start(); return [o, o2];
                });
                
                const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                const ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = nb; ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6; ng.gain.value = 0.012;
                ns.connect(bp); bp.connect(ng); ng.connect(this.bus); ns.start();
                
                this.ci = 0;
                setInterval(() => { if (!this.on) return; this.ci = (this.ci + 1) % this.CH.length; this.voices.forEach((v, i) => v.forEach(o => o.frequency.setTargetAtTime(this.CH[this.ci][i], c.currentTime, 3))); }, 18000);
                
                const sparkle = () => { if (this.on) this.bell(this.NOTES[Math.random() * this.NOTES.length | 0], 0.05); setTimeout(sparkle, 2500 + Math.random() * 4500); }; sparkle();
                return true;
            },
            bell(f, v = 0.05) {
                const c = this.ctx; if (!c) return; const t = c.currentTime;
                [[1, 1], [2, 0.25], [3.01, 0.1]].forEach(([m, k]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m;
                    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
                    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 4.2); });
            },
            chime() { if (this.on) [880, 1108.73, 1318.51].forEach((f, i) => setTimeout(() => this.bell(f, 0.1), i * 140)); },
            async start() {
                if (!this.ctx && !this.init()) return;
                try { await this.ctx.resume(); } catch (e) {}
                this.on = true; this.out.gain.setTargetAtTime(this.vol * 0.8, this.ctx.currentTime, 1.5); this.ui();
            },
            stop() { if (!this.ctx) return; this.on = false; this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 1500); this.ui(); },
            toggle() { const was = this.on; this.pref = !was; store.setItem('nexus_sound', this.pref ? 'on' : 'off'); if (was) this.stop(); else this.start(); },
            setVol(v) { this.vol = v; if (this.on) this.out.gain.setTargetAtTime(v * 0.8, this.ctx.currentTime, 0.1); },
            ui() { const b = document.getElementById('sound-btn'); if (!b) return; b.innerHTML = `<i class="fa-solid ${this.on ? 'fa-volume-high text-cyan-400' : 'fa-volume-xmark text-gray-500'}"></i>`; b.title = this.on ? 'Silenciar ambiente' : 'Activar ambiente'; }
        };

        const firstGesture = e => {
            if (e.target.closest && e.target.closest('#sound-btn')) return;
            document.removeEventListener('pointerdown', firstGesture, true); document.removeEventListener('keydown', firstGesture, true);
            if (Amb.pref) Amb.start();
        };
        document.addEventListener('pointerdown', firstGesture, true); document.addEventListener('keydown', firstGesture, true);

        // ===== EFECTOS DE SONIDO (Web Audio, sin archivos externos) =====
        // Respetan el botón de silencio y el control de volumen de la cabecera.
        const Sfx = {
            ctx: null,
            get() {
                if (!Amb.pref || Amb.vol <= 0) return null;
                try {
                    if (!this.ctx) {
                        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
                        const c = this.ctx = new C();
                        this.out = c.createGain();
                        const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
                        // eco suave para dar "aire" a las campanas
                        const dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(); this.wet = c.createGain();
                        dl.delayTime.value = 0.18; fb.gain.value = 0.35; lp.type = 'lowpass'; lp.frequency.value = 3200; this.wet.gain.value = 0.5;
                        this.wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.out);
                        const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate), d = nb.getChannelData(0);
                        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                        this.nbuf = nb;
                    }
                    if (this.ctx.state === 'suspended') this.ctx.resume();
                    this.out.gain.value = Math.min(1, Amb.vol * 2);
                    return this.ctx;
                } catch (e) { return null; }
            },
            tone(f, at, dur, o = {}) {
                const c = this.ctx, t = c.currentTime + at, osc = c.createOscillator(), g = c.createGain();
                osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
                if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(o.v || 0.15, t + (o.a || 0.01));
                g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                osc.connect(g); g.connect(this.out); if (o.wet) g.connect(this.wet);
                osc.start(t); osc.stop(t + dur + 0.05);
            },
            noise(at, dur, freq, v) {
                const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
                s.buffer = this.nbuf; f.type = 'highpass'; f.frequency.value = freq;
                g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur + 0.05);
            },
            // Consejo: "¡idea!", arpegio ascendente brillante y juguetón
            advice() {
                if (!this.get()) return;
                [[659.25, 0], [783.99, 0.07], [987.77, 0.14], [1318.51, 0.22]].forEach(([f, at], i) => this.tone(f, at, i === 3 ? 0.7 : 0.14, { type: 'triangle', v: 0.16, wet: i === 3 }));
                this.tone(2637.02, 0.22, 0.6, { v: 0.05, wet: true });
            },
            // Palabra sabia: campanas cálidas y lentas sobre un colchón grave
            wise() {
                if (!this.get()) return;
                this.tone(146.83, 0, 2.2, { v: 0.12, a: 0.35 });
                this.tone(220, 0, 2.2, { type: 'triangle', v: 0.05, a: 0.4 });
                [[587.33, 0.05], [739.99, 0.28], [880, 0.5]].forEach(([f, at]) => { this.tone(f, at, 2.4, { v: 0.12, wet: true }); this.tone(f * 2.01, at, 1.2, { v: 0.03, wet: true }); });
            },
            // Compra: "¡cha-ching!" de caja registradora con destellos finales
            buy() {
                if (!this.get()) return;
                this.noise(0, 0.06, 5000, 0.1);
                this.tone(987.77, 0, 0.14, { type: 'square', v: 0.05 }); this.tone(1975.53, 0, 0.14, { v: 0.08 });
                this.tone(1318.51, 0.1, 1.2, { type: 'square', v: 0.045, wet: true }); this.tone(2637.02, 0.1, 1.0, { v: 0.1, wet: true }); this.tone(3951.07, 0.1, 0.5, { v: 0.04, wet: true });
                [1567.98, 1975.53, 2349.32, 3135.96].forEach((f, i) => this.tone(f, 0.3 + i * 0.07, 0.5, { v: 0.05, wet: true }));
            },
            // Enfado: gruñido robótico, dos zumbidos graves que descienden y rechinan
            angry() {
                if (!this.get()) return;
                this.noise(0, 0.12, 1500, 0.08);
                this.tone(196, 0, 0.28, { type: 'sawtooth', to: 110, v: 0.09 }); this.tone(98.5, 0, 0.28, { type: 'square', to: 55, v: 0.07 });
                this.tone(185, 0.3, 0.45, { type: 'sawtooth', to: 82, v: 0.1 }); this.tone(92.5, 0.3, 0.45, { type: 'square', to: 41, v: 0.07 });
            }
        };
