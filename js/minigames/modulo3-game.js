/* ========================================
   Module 3 Mini-Game — "Fábrica de Clasificación"
   Conveyor Belt Sorting Game (AT / Incidente / EL)
   ======================================== */
const Modulo3Game = (() => {
    const WAVES = [
        {
            prompt: 'CASO EN CINTA 1: "Caída en escaleras con fractura en muñeca" — Clasifícalo:',
            itemLabel: '🦴 Caída con fractura',
            options: [
                { key: '1', label: 'Accidente de Trabajo (AT)', short: 'Accidente AT' },
                { key: '2', label: 'Incidente Laboral', short: 'Incidente' },
                { key: '3', label: 'Enfermedad Laboral (EL)', short: 'Enfermedad EL' }
            ],
            correctIndex: 0,
            explanation: '¡Correcto! Al haber lesión repentina (fractura) durante el trabajo es Accidente de Trabajo (AT).'
        },
        {
            prompt: 'CASO EN CINTA 2: "Resbalón en pasillo sin caída ni lesión" — Clasifícalo:',
            itemLabel: '🍌 Resbalón sin caída',
            options: [
                { key: '1', label: 'Accidente de Trabajo (AT)', short: 'Accidente AT' },
                { key: '2', label: 'Incidente Laboral', short: 'Incidente' },
                { key: '3', label: 'Enfermedad Laboral (EL)', short: 'Enfermedad EL' }
            ],
            correctIndex: 1,
            explanation: '¡Exacto! Un incidente casi ocurre pero NO causa daño ni lesión al trabajador.'
        },
        {
            prompt: 'CASO EN CINTA 3: "Lumbalgia crónica por mala postura prolongada" — Clasifícalo:',
            itemLabel: '🪑 Lumbalgia por postura',
            options: [
                { key: '1', label: 'Accidente de Trabajo (AT)', short: 'Accidente AT' },
                { key: '2', label: 'Incidente Laboral', short: 'Incidente' },
                { key: '3', label: 'Enfermedad Laboral (EL)', short: 'Enfermedad EL' }
            ],
            correctIndex: 2,
            explanation: '¡Muy bien! Se contrae por exposición prolongada a factores de riesgo en el trabajo (EL).'
        },
        {
            prompt: 'CASO EN CINTA 4: "Objeto pesado cae desde un estante sin golpear a nadie" — Clasifícalo:',
            itemLabel: '📦 Objeto cae sin impactar',
            options: [
                { key: '1', label: 'Accidente de Trabajo (AT)', short: 'Accidente AT' },
                { key: '2', label: 'Incidente Laboral', short: 'Incidente' },
                { key: '3', label: 'Enfermedad Laboral (EL)', short: 'Enfermedad EL' }
            ],
            correctIndex: 1,
            explanation: '¡Alerta! Es un Incidente: no hubo lesión, pero advierte un peligro real.'
        },
        {
            prompt: 'REPORTE URGENTE: ¿A qué correo se debe reportar un accidente de trabajo en la CUN?',
            itemLabel: '📧 Correo de reporte AT',
            options: [
                { key: '1', label: 'sst@cun.edu.co', short: 'sst@cun.edu.co' },
                { key: '2', label: 'rrhh@cun.edu.co', short: 'rrhh@cun.edu.co' },
                { key: '3', label: 'soporte@cun.edu.co', short: 'soporte@cun.edu.co' }
            ],
            correctIndex: 0,
            explanation: '¡Despachado! Todo accidente laboral se reporta a sst@cun.edu.co.'
        },
        {
            prompt: 'TIEMPO DE REPORTE: ¿Cuándo debes reportar un accidente de trabajo?',
            itemLabel: '⏱ Momento del reporte',
            options: [
                { key: '1', label: 'Esperar al final del turno o semana', short: 'Al final del turno' },
                { key: '2', label: 'Inmediatamente al líder y al área SST', short: 'Inmediatamente' },
                { key: '3', label: 'Solo si genera incapacidad mayor a 5 días', short: 'Solo si es grave' }
            ],
            correctIndex: 1,
            explanation: '¡Perfecto! Se notifica inmediatamente al líder y al área de SST.'
        }
    ];

    const WIDTH = 760;
    const HEIGHT = 370;
    const WAVE_TIME = 24;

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
            hintHtml: '🧪 Desvía la caja de la cinta hacia la compuerta correcta con teclas <strong>1 · 2 · 3</strong> o haciendo <strong>clic</strong>.'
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
            beltOffset: 0,
            crateX: 110,
            crateY: 118,
            bins: [],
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
        state.crateX = 95;
        state.crateY = 114;

        ArcadeBase.updateMissionHeader(idx + 1, WAVES.length, wave.prompt, state.timeLeft);

        state.bins = wave.options.map((opt, i) => ({
            index: i,
            key: opt.key,
            short: opt.short,
            x: 150 + i * 230,
            y: 282,
            w: 196,
            h: 74,
            color: ArcadeBase.COLORS[i % ArcadeBase.COLORS.length]
        }));

        ArcadeBase.renderOptionButtons(wave.options, routeToBin);
        notifyHud();

        clearInterval(timerId);
        timerId = setInterval(() => {
            if (!state || state.locked || state.finished) return;
            state.timeLeft -= 1;
            ArcadeBase.updateTimerUI(state.timeLeft);
            if (state.timeLeft <= 0) handleTimeout();
        }, 1000);
    }

    function routeToBin(idx) {
        if (!state || state.locked || state.finished) return;
        const bin = state.bins[idx];
        if (!bin) return;
        state.locked = true;
        clearInterval(timerId);

        state.crateX = bin.x;
        state.crateY = bin.y - 38;

        const wave = WAVES[state.waveIndex];
        const isCorrect = idx === wave.correctIndex;

        ArcadeBase.markOptionButtons(idx, wave.correctIndex);
        ArcadeBase.spawnParticles(state.particles, bin.x, bin.y - 20, isCorrect ? '#2ECC71' : '#E74C3C', 24);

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
            module: 3,
            score: state.score,
            total,
            percent,
            passed: percent >= 80,
            maxCombo: state.maxCombo
        };
        destroy();
        if (callbacks.onFinish) callbacks.onFinish(results);
    }

    function onCanvasClick(e) {
        if (!state || state.locked || state.finished) return;
        const pos = ArcadeBase.getCanvasPos(canvas, e.clientX, e.clientY, WIDTH, HEIGHT);
        for (const bin of state.bins) {
            if (
                pos.x >= bin.x - bin.w / 2 &&
                pos.x <= bin.x + bin.w / 2 &&
                pos.y >= bin.y - bin.h / 2 &&
                pos.y <= bin.y + bin.h / 2
            ) {
                routeToBin(bin.index);
                return;
            }
        }
    }

    function onKeyDown(e) {
        if (!state || state.locked || state.finished) return;
        if (!document.getElementById('view-quiz')?.classList.contains('active')) return;
        if (e.key === '1') routeToBin(0);
        if (e.key === '2') routeToBin(1);
        if (e.key === '3') routeToBin(2);
    }

    function bindEvents() {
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
        update(dt);
        draw(dt);
        rafId = requestAnimationFrame(loop);
    }

    function update(dt) {
        state.beltOffset = (state.beltOffset + 2.4 * dt) % 40;
        if (!state.locked) {
            state.crateX += 0.45 * dt;
            if (state.crateX > WIDTH - 120) state.crateX = 110;
        }
    }

    function draw(dt) {
        ArcadeBase.drawBackground(ctx, null, WIDTH, HEIGHT, dt, '#111926', '#1c2a3a', 'rgba(241, 143, 1, 0.09)');

        // Conveyor belt track
        ctx.fillStyle = '#243447';
        ctx.strokeStyle = '#5D6D7E';
        ctx.lineWidth = 3;
        ArcadeBase.roundRect(ctx, 28, 132, WIDTH - 56, 36, 18);
        ctx.fill();
        ctx.stroke();

        // Moving belt chevrons
        ctx.fillStyle = '#F18F01';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let x = 50 + state.beltOffset; x < WIDTH - 50; x += 40) {
            ctx.fillText('»', x, 150);
        }

        // Crate / Case Card riding on the conveyor belt
        const wave = WAVES[state.waveIndex];
        ctx.save();
        ctx.fillStyle = '#162638';
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 3;
        ArcadeBase.roundRect(ctx, state.crateX - 115, state.crateY - 26, 230, 52, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 14px Inter, sans-serif';
        ctx.fillText(wave.itemLabel, state.crateX, state.crateY);
        ctx.restore();

        // 3 Sorting Bins
        for (const bin of state.bins) {
            const left = bin.x - bin.w / 2;
            const top = bin.y - bin.h / 2;
            ctx.save();
            ctx.fillStyle = 'rgba(15, 25, 35, 0.94)';
            ctx.strokeStyle = bin.color;
            ctx.lineWidth = 3;
            ArcadeBase.roundRect(ctx, left, top, bin.w, bin.h, 14);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = bin.color;
            ctx.beginPath();
            ctx.arc(left + 24, bin.y, 13, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 13px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(bin.key, left + 24, bin.y + 1);

            ctx.fillStyle = '#EAF2F8';
            ctx.font = 'bold 13px Inter, sans-serif';
            ctx.textAlign = 'left';
            ArcadeBase.drawWrappedText(ctx, bin.short, left + 44, bin.y - 4, bin.w - 54, 15);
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
        if (canvas) canvas.removeEventListener('click', onCanvasClick);
        canvas = null;
        ctx = null;
    }

    return { start, destroy };
})();
