/* ========================================
   Module 4 Mini-Game — "Detective de Riesgos"
   Interactive Scene Inspection & GTC 45 Game
   ======================================== */
const Modulo4Game = (() => {
    const WAVES = [
        {
            prompt: 'INSPECCIÓN 1: Detectaste "💧 Piso mojado sin señalizar" en el pasillo. ¿Qué es?',
            spot: { x: 165, y: 245, icon: '💧', label: 'Piso mojado' },
            options: [
                { key: 'A', label: 'Acto Inseguro (comportamiento del trabajador)', short: 'Acto Inseguro' },
                { key: 'C', label: 'Condición Insegura (circunstancia del entorno)', short: 'Condición Insegura' }
            ],
            correctIndex: 1,
            explanation: '¡Buen ojo! Un piso mojado sin señalizar es una Condición Insegura del entorno.'
        },
        {
            prompt: 'INSPECCIÓN 2: Observas a un operario "👷 Sin usar sus EPP". ¿Cómo se clasifica?',
            spot: { x: 380, y: 185, icon: '🪖', label: 'No usar EPP' },
            options: [
                { key: 'A', label: 'Acto Inseguro (omisión o comportamiento humano)', short: 'Acto Inseguro' },
                { key: 'C', label: 'Condición Insegura (falla física del área)', short: 'Condición Insegura' }
            ],
            correctIndex: 0,
            explanation: '¡Exacto! No usar los EPP es un Acto Inseguro del trabajador.'
        },
        {
            prompt: 'INSPECCIÓN 3: En el tablero hay "⚡ Cables eléctricos expuestos". ¿Qué es?',
            spot: { x: 605, y: 150, icon: '⚡', label: 'Cables expuestos' },
            options: [
                { key: 'A', label: 'Acto Inseguro', short: 'Acto Inseguro' },
                { key: 'C', label: 'Condición Insegura', short: 'Condición Insegura' }
            ],
            correctIndex: 1,
            explanation: '¡Detectado! Un cable expuesto es una Condición Insegura en la instalación.'
        },
        {
            prompt: 'INSPECCIÓN 4: Un colaborador "🪑 No usa los elementos ergonómicos adecuadamente". ¿Qué es?',
            spot: { x: 265, y: 170, icon: '🪑', label: 'Mala postura' },
            options: [
                { key: 'A', label: 'Acto Inseguro', short: 'Acto Inseguro' },
                { key: 'C', label: 'Condición Insegura', short: 'Condición Insegura' }
            ],
            correctIndex: 0,
            explanation: '¡Correcto! Es un comportamiento inadecuado del colaborador (Acto Inseguro).'
        },
        {
            prompt: 'ESCÁNER GTC 45: ¿Cómo se define un PELIGRO según la GTC 45?',
            spot: { x: 490, y: 215, icon: '☢️', label: 'GTC 45' },
            options: [
                { key: '1', label: 'Fuente, situación o acto con potencial de daño', short: 'Potencial de daño' },
                { key: '2', label: 'Solo la probabilidad matemática de caer', short: 'Solo probabilidad' },
                { key: '3', label: 'Únicamente la severidad de una lesión', short: 'Solo severidad' }
            ],
            correctIndex: 0,
            explanation: '¡Preciso! Peligro es la fuente, situación o acto con potencial de daño.'
        },
        {
            prompt: 'FÓRMULA GTC 45: El RIESGO es la combinación de probabilidad y severidad.',
            spot: { x: 380, y: 135, icon: '📐', label: 'Prob × Sev' },
            options: [
                { key: 'V', label: 'VERDADERO — Riesgo = Probabilidad × Severidad', short: 'VERDADERO' },
                { key: 'F', label: 'FALSO — No depende de la probabilidad', short: 'FALSO' }
            ],
            correctIndex: 0,
            explanation: '¡Inspección aprobada! Riesgo = Probabilidad × Severidad según la GTC 45.'
        }
    ];

    const WIDTH = 760;
    const HEIGHT = 370;
    const WAVE_TIME = 25;

    let canvas = null;
    let ctx = null;
    let rafId = null;
    let timerId = null;
    let keyBound = false;
    let state = null;
    let callbacks = {};
    let lastTs = 0;

    function start(hostElement, opts = {}) {
        destroy();
        callbacks = opts;
        canvas = ArcadeBase.renderShell(hostElement, {
            width: WIDTH,
            height: HEIGHT,
            totalWaves: WAVES.length,
            timePerWave: WAVE_TIME,
            hintHtml: '🔍 Apunta la lupa sobre la escena y selecciona tu dictamen con <strong>clic</strong> o teclas <strong>1 · 2 · 3</strong>.'
        });
        ctx = canvas.getContext('2d');

        state = {
            waveIndex: 0,
            score: 0,
            lives: 3,
            combo: 0,
            maxCombo: 0,
            timeLeft: WAVE_TIME,
            locked: false,
            finished: false,
            mouse: { x: WIDTH / 2, y: HEIGHT / 2 },
            badges: [],
            particles: []
        };

        setupWave(0);
        bindEvents();
        lastTs = performance.now();
        rafId = requestAnimationFrame(loop);
    }

    function setupWave(idx) {
        if (idx >= WAVES.length) {
            finishGame();
            return;
        }
        const wave = WAVES[idx];
        state.waveIndex = idx;
        state.timeLeft = WAVE_TIME;
        state.locked = false;

        ArcadeBase.updateMissionHeader(idx + 1, WAVES.length, wave.prompt, state.timeLeft);

        const count = wave.options.length;
        const margin = count === 2 ? 210 : 120;
        const span = WIDTH - margin * 2;
        state.badges = wave.options.map((opt, i) => ({
            index: i,
            key: opt.key,
            short: opt.short,
            x: count === 1 ? WIDTH / 2 : margin + (span / (count - 1)) * i,
            y: 318,
            w: count === 2 ? 220 : 190,
            h: 54,
            color: ArcadeBase.COLORS[i % ArcadeBase.COLORS.length]
        }));

        ArcadeBase.renderOptionButtons(wave.options, pickAnswer);
        notifyHud();

        clearInterval(timerId);
        timerId = setInterval(() => {
            if (!state || state.locked || state.finished) return;
            state.timeLeft -= 1;
            ArcadeBase.updateTimerUI(state.timeLeft);
            if (state.timeLeft <= 0) handleTimeout();
        }, 1000);
    }

    function pickAnswer(idx) {
        if (!state || state.locked || state.finished) return;
        state.locked = true;
        clearInterval(timerId);

        const wave = WAVES[state.waveIndex];
        const isCorrect = idx === wave.correctIndex;

        ArcadeBase.markOptionButtons(idx, wave.correctIndex);
        ArcadeBase.spawnParticles(state.particles, wave.spot.x, wave.spot.y, isCorrect ? '#2ECC71' : '#E74C3C', 24);

        if (isCorrect) {
            state.score += 1;
            state.combo += 1;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
        } else {
            state.combo = 0;
            state.lives = Math.max(0, state.lives - 1);
        }

        ArcadeBase.notifyResultFeedback(isCorrect, state.combo);
        ArcadeBase.showOverlay(isCorrect, wave.explanation);
        notifyHud();

        setTimeout(() => {
            if (!state || state.finished) return;
            setupWave(state.waveIndex + 1);
        }, 1650);
    }

    function handleTimeout() {
        if (!state || state.locked || state.finished) return;
        state.locked = true;
        clearInterval(timerId);
        state.combo = 0;
        state.lives = Math.max(0, state.lives - 1);

        const wave = WAVES[state.waveIndex];
        ArcadeBase.markOptionButtons(null, wave.correctIndex);
        ArcadeBase.notifyResultFeedback(false, 0);
        ArcadeBase.showOverlay(false, `Tiempo agotado. ${wave.explanation}`);
        notifyHud();

        setTimeout(() => {
            if (!state || state.finished) return;
            setupWave(state.waveIndex + 1);
        }, 1650);
    }

    function notifyHud() {
        if (callbacks.onWaveUpdate) {
            callbacks.onWaveUpdate({
                current: Math.min(state.waveIndex + 1, WAVES.length),
                total: WAVES.length,
                lives: state.lives,
                combo: state.combo,
                maxCombo: state.maxCombo,
                bossHp: Math.max(0, WAVES.length - state.score),
                bossMaxHp: WAVES.length
            });
        }
    }

    function finishGame() {
        if (!state || state.finished) return;
        state.finished = true;
        clearInterval(timerId);
        const total = WAVES.length;
        const percent = Math.round((state.score / total) * 100);
        const results = {
            module: 4,
            score: state.score,
            total,
            percent,
            passed: percent >= 80,
            maxCombo: state.maxCombo
        };
        destroy();
        if (callbacks.onFinish) callbacks.onFinish(results);
    }

    function onPointerMove(e) {
        if (!state) return;
        state.mouse = ArcadeBase.getCanvasPos(canvas, e.clientX, e.clientY, WIDTH, HEIGHT);
    }

    function onCanvasClick(e) {
        if (!state || state.locked || state.finished) return;
        const pos = ArcadeBase.getCanvasPos(canvas, e.clientX, e.clientY, WIDTH, HEIGHT);
        for (const b of state.badges) {
            if (
                pos.x >= b.x - b.w / 2 &&
                pos.x <= b.x + b.w / 2 &&
                pos.y >= b.y - b.h / 2 &&
                pos.y <= b.y + b.h / 2
            ) {
                pickAnswer(b.index);
                return;
            }
        }
    }

    function onKeyDown(e) {
        if (!state || state.locked || state.finished) return;
        if (!document.getElementById('view-quiz')?.classList.contains('active')) return;
        if (e.key === '1') pickAnswer(0);
        if (e.key === '2') pickAnswer(1);
        if (e.key === '3') pickAnswer(2);
    }

    function bindEvents() {
        canvas.addEventListener('pointermove', onPointerMove);
        canvas.addEventListener('click', onCanvasClick);
        if (!keyBound) {
            window.addEventListener('keydown', onKeyDown);
            keyBound = true;
        }
    }

    function loop(ts) {
        if (!state || state.finished || !ctx) return;
        const dt = Math.min((ts - lastTs) / 16.67, 2.5);
        lastTs = ts;
        draw(dt, ts / 1000);
        rafId = requestAnimationFrame(loop);
    }

    function draw(dt, timeSec) {
        ArcadeBase.drawBackground(ctx, null, WIDTH, HEIGHT, dt, '#121824', '#1d2738', 'rgba(93, 173, 226, 0.08)');

        // Illustrated Office / Workshop background shapes
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ArcadeBase.roundRect(ctx, 40, 40, 680, 225, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Floor horizon line
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(40, 210);
        ctx.lineTo(720, 210);
        ctx.stroke();

        // Ambient props (desk, electrical panel, wet floor zone)
        ctx.fillStyle = 'rgba(46, 134, 171, 0.25)';
        ArcadeBase.roundRect(ctx, 210, 145, 110, 58, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(241, 143, 1, 0.25)';
        ArcadeBase.roundRect(ctx, 565, 110, 80, 90, 8);
        ctx.fill();

        // Active Pulsing Risk Hotspot
        const wave = WAVES[state.waveIndex];
        const pulse = 32 + Math.sin(timeSec * 5) * 6;
        ctx.save();
        ctx.beginPath();
        ctx.arc(wave.spot.x, wave.spot.y, pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(241, 143, 1, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#F18F01';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wave.spot.icon, wave.spot.x, wave.spot.y - 2);

        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.fillText(wave.spot.label, wave.spot.x, wave.spot.y + 42);
        ctx.restore();

        // Magnifying Glass Reticle following cursor
        ctx.save();
        ctx.strokeStyle = '#00F5D4';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(state.mouse.x, state.mouse.y, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(state.mouse.x + 19, state.mouse.y + 19);
        ctx.lineTo(state.mouse.x + 34, state.mouse.y + 34);
        ctx.stroke();
        ctx.restore();

        // Dictamen buttons on bottom of Canvas
        for (const b of state.badges) {
            const left = b.x - b.w / 2;
            const top = b.y - b.h / 2;
            ctx.save();
            ctx.fillStyle = 'rgba(15, 25, 35, 0.94)';
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 2.5;
            ArcadeBase.roundRect(ctx, left, top, b.w, b.h, 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(left + 22, b.y, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 12px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(b.key, left + 22, b.y + 1);

            ctx.fillStyle = '#EAF2F8';
            ctx.font = 'bold 13px Inter, sans-serif';
            ctx.textAlign = 'left';
            ArcadeBase.drawWrappedText(ctx, b.short, left + 42, b.y - 4, b.w - 50, 14);
            ctx.restore();
        }

        ArcadeBase.updateAndDrawParticles(ctx, state.particles, dt);
    }

    function destroy() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        clearInterval(timerId);
        timerId = null;
        if (keyBound) {
            window.removeEventListener('keydown', onKeyDown);
            keyBound = false;
        }
        if (canvas) {
            canvas.removeEventListener('pointermove', onPointerMove);
            canvas.removeEventListener('click', onCanvasClick);
        }
        canvas = null;
        ctx = null;
    }

    return { start, destroy };
})();
