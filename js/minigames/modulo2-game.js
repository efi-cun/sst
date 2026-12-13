/* ========================================
   Module 2 Mini-Game — "Ruta de Evacuación"
   Top-down 2D Campus Evacuation Rescue Game
   ======================================== */
const Modulo2Game = (() => {
    const WAVES = [
        {
            prompt: 'EMERGENCIA (Paso 1): Lleva al colaborador hacia la acción INICIAL correcta.',
            options: [
                { key: '1', label: 'Mantener la calma y evaluar el entorno', short: 'Mantener la calma' },
                { key: '2', label: 'Correr gritando hacia el ascensor', short: 'Usar ascensor' },
                { key: '3', label: 'Quedarse recogiendo todos los bolsos', short: 'Recoger bolsos' }
            ],
            correctIndex: 0,
            explanation: '¡Bien hecho! El paso 1 siempre es mantener la calma.'
        },
        {
            prompt: 'EVACUACIÓN (Paso 2): ¿A quién debes seguir y obedecer durante la salida?',
            options: [
                { key: '1', label: 'Instrucciones de la Brigada de Emergencias', short: 'Seguir a la Brigada' },
                { key: '2', label: 'Salir por cualquier ventana cercana', short: 'Saltar ventana' },
                { key: '3', label: 'Volver al escritorio por el cargador', short: 'Volver al puesto' }
            ],
            correctIndex: 0,
            explanation: '¡Correcto! Sigue siempre las instrucciones de la Brigada de Emergencias.'
        },
        {
            prompt: 'EVACUACIÓN (Paso 3 y 4): ¿Hacia dónde debes dirigirte al evacuar la sede?',
            options: [
                { key: '1', label: 'Esconderse en el sótano hasta que pase', short: 'Ir al sótano' },
                { key: '2', label: 'Ruta de evacuación señalizada hacia el Punto de Reunión', short: 'Ruta → Punto Reunión' },
                { key: '3', label: 'Subir a la terraza del edificio', short: 'Subir a terraza' }
            ],
            correctIndex: 1,
            explanation: '¡Excelente! Usa la ruta señalizada hasta llegar al Punto de Reunión.'
        },
        {
            prompt: 'BRIGADA: ¿Qué es la Brigada de Emergencias de la CUN?',
            options: [
                { key: '1', label: 'Empresa externa de vigilancia privada', short: 'Vigilancia externa' },
                { key: '2', label: 'Trabajadores organizados y capacitados para prevenir y reaccionar', short: 'Colaboradores capacitados' },
                { key: '3', label: 'Comité recreativo y deportivo', short: 'Comité deportivo' }
            ],
            correctIndex: 1,
            explanation: '¡Exacto! Son colaboradores organizados y capacitados para prevenir y reaccionar.'
        },
        {
            prompt: 'PASO FINAL Y PLANES: ¿Todas las sedes de la CUN tienen el mismo plan de emergencias?',
            options: [
                { key: 'V', label: 'VERDADERO — El mismo plan sirve para todas', short: 'Mismo plan' },
                { key: 'F', label: 'FALSO — Cada sede tiene su propio plan y se espera autorización para regresar', short: 'Plan por sede' }
            ],
            correctIndex: 1,
            explanation: '¡Rescate completo! Cada sede tiene su propio plan y solo se regresa con orden de la brigada.'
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
            hintHtml: '🚨 Mueve al brigadista con <strong>Flechas / WASD</strong> o <strong>clic/toque</strong> en la puerta segura (evita las llamas 🔥).'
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
            player: { x: 80, y: HEIGHT / 2, tx: 80, ty: HEIGHT / 2 },
            keys: {},
            doors: [],
            hazards: [
                { x: 310, y: 120, baseY: 120, amp: 55, speed: 2.1, phase: 0 },
                { x: 470, y: 240, baseY: 240, amp: 65, speed: 2.4, phase: 2 }
            ],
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
        state.player = { x: 86, y: HEIGHT / 2, tx: 86, ty: HEIGHT / 2 };

        ArcadeBase.updateMissionHeader(idx + 1, WAVES.length, wave.prompt, state.timeLeft);

        const count = wave.options.length;
        const startY = count === 2 ? 120 : 80;
        const gapY = count === 2 ? 130 : 105;
        state.doors = wave.options.map((opt, i) => ({
            index: i,
            key: opt.key,
            short: opt.short,
            x: 640,
            y: startY + i * gapY,
            w: 176,
            h: 56,
            color: ArcadeBase.COLORS[i % ArcadeBase.COLORS.length]
        }));

        ArcadeBase.renderOptionButtons(wave.options, pickDoor);
        notifyHud();

        clearInterval(timerId);
        timerId = setInterval(() => {
            if (!state || state.locked || state.finished) return;
            state.timeLeft -= 1;
            ArcadeBase.updateTimerUI(state.timeLeft);
            if (state.timeLeft <= 0) handleTimeout();
        }, 1000);
    }

    function pickDoor(idx) {
        if (!state || state.locked || state.finished) return;
        const door = state.doors[idx];
        if (!door) return;
        state.player.x = door.x - door.w / 2 - 14;
        state.player.y = door.y;
        resolveChoice(idx);
    }

    function resolveChoice(idx) {
        if (!state || state.locked || state.finished) return;
        state.locked = true;
        clearInterval(timerId);

        const wave = WAVES[state.waveIndex];
        const isCorrect = idx === wave.correctIndex;
        const door = state.doors[idx];

        ArcadeBase.markOptionButtons(idx, wave.correctIndex);
        ArcadeBase.spawnParticles(state.particles, door.x - 40, door.y, isCorrect ? '#2ECC71' : '#E74C3C', 24);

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
            module: 2,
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
        for (const door of state.doors) {
            if (
                pos.x >= door.x - door.w / 2 &&
                pos.x <= door.x + door.w / 2 &&
                pos.y >= door.y - door.h / 2 &&
                pos.y <= door.y + door.h / 2
            ) {
                state.player.tx = door.x - door.w / 2;
                state.player.ty = door.y;
                return;
            }
        }
        state.player.tx = Math.max(32, Math.min(WIDTH - 32, pos.x));
        state.player.ty = Math.max(36, Math.min(HEIGHT - 36, pos.y));
    }

    function onKeyDown(e) {
        if (!state || state.finished) return;
        state.keys[e.key] = true;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            if (document.getElementById('view-quiz')?.classList.contains('active')) {
                e.preventDefault();
            }
        }
    }

    function onKeyUp(e) {
        if (!state) return;
        state.keys[e.key] = false;
    }

    function bindEvents() {
        canvas.addEventListener('click', onCanvasClick);
        if (!keyBound) {
            window.addEventListener('keydown', onKeyDown);
            window.addEventListener('keyup', onKeyUp);
            keyBound = true;
        }
    }

    function loop(ts) {
        if (!state || state.finished || !ctx) return;
        const dt = Math.min((ts - lastTs) / 16.67, 2.5);
        lastTs = ts;
        update(dt, ts / 1000);
        draw(dt, ts / 1000);
        rafId = requestAnimationFrame(loop);
    }

    function update(dt, timeSec) {
        if (!state.locked) {
            const speed = 5.2 * dt;
            let movedByKey = false;
            if (state.keys.ArrowUp || state.keys.w || state.keys.W) { state.player.y -= speed; movedByKey = true; }
            if (state.keys.ArrowDown || state.keys.s || state.keys.S) { state.player.y += speed; movedByKey = true; }
            if (state.keys.ArrowLeft || state.keys.a || state.keys.A) { state.player.x -= speed; movedByKey = true; }
            if (state.keys.ArrowRight || state.keys.d || state.keys.D) { state.player.x += speed; movedByKey = true; }

            if (movedByKey) {
                state.player.tx = state.player.x;
                state.player.ty = state.player.y;
            } else {
                const dx = state.player.tx - state.player.x;
                const dy = state.player.ty - state.player.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 3) {
                    state.player.x += (dx / dist) * Math.min(dist, 6.2 * dt);
                    state.player.y += (dy / dist) * Math.min(dist, 6.2 * dt);
                }
            }

            state.player.x = Math.max(30, Math.min(WIDTH - 30, state.player.x));
            state.player.y = Math.max(36, Math.min(HEIGHT - 36, state.player.y));

            // Check door arrival
            for (const door of state.doors) {
                if (
                    state.player.x >= door.x - door.w / 2 - 14 &&
                    state.player.x <= door.x + door.w / 2 &&
                    Math.abs(state.player.y - door.y) <= door.h / 2 + 8
                ) {
                    resolveChoice(door.index);
                    break;
                }
            }

            // Hazard bump knocks player back toward start
            for (const h of state.hazards) {
                h.y = h.baseY + Math.sin(timeSec * h.speed + h.phase) * h.amp;
                if (Math.hypot(state.player.x - h.x, state.player.y - h.y) < 30) {
                    ArcadeBase.spawnParticles(state.particles, state.player.x, state.player.y, '#F18F01', 12);
                    if (typeof GameEngine !== 'undefined') GameEngine.SoundFX.wrong();
                    state.player.x = 86;
                    state.player.y = HEIGHT / 2;
                    state.player.tx = 86;
                    state.player.ty = HEIGHT / 2;
                }
            }
        }
    }

    function draw(dt, timeSec) {
        ArcadeBase.drawBackground(ctx, null, WIDTH, HEIGHT, dt, '#121f2b', '#1b2e3d', 'rgba(46, 204, 113, 0.12)');

        // Evacuation floor corridor stripes
        ctx.fillStyle = 'rgba(46, 204, 113, 0.08)';
        ctx.fillRect(36, 40, WIDTH - 72, HEIGHT - 80);
        ctx.strokeStyle = 'rgba(46, 204, 113, 0.35)';
        ctx.lineWidth = 3;
        ArcadeBase.roundRect(ctx, 36, 40, WIDTH - 72, HEIGHT - 80, 14);
        ctx.stroke();

        // Exit arrows on floor
        ctx.fillStyle = 'rgba(46, 204, 113, 0.25)';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let x = 180; x <= 460; x += 140) {
            ctx.fillText('➔', x, HEIGHT / 2);
        }

        // Moving fire hazards
        for (const h of state.hazards) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(h.x, h.y, 24, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(231, 76, 60, 0.28)';
            ctx.fill();
            ctx.strokeStyle = '#E74C3C';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.font = '26px sans-serif';
            ctx.fillText('🔥', h.x, h.y + 2);
            ctx.restore();
        }

        // Doors / checkpoints on right
        for (const door of state.doors) {
            const left = door.x - door.w / 2;
            const top = door.y - door.h / 2;
            ctx.save();
            ctx.fillStyle = 'rgba(18, 32, 48, 0.92)';
            ctx.strokeStyle = door.color;
            ctx.lineWidth = 2.5;
            ArcadeBase.roundRect(ctx, left, top, door.w, door.h, 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = door.color;
            ctx.beginPath();
            ctx.arc(left + 20, door.y, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 12px Orbitron, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(door.key, left + 20, door.y + 1);

            ctx.fillStyle = '#ECF0F1';
            ctx.font = '600 12px Inter, sans-serif';
            ctx.textAlign = 'left';
            ArcadeBase.drawWrappedText(ctx, door.short, left + 40, door.y - 5, door.w - 48, 14);
            ctx.restore();
        }

        // Player character
        ctx.save();
        const bob = Math.sin(timeSec * 8) * 2;
        ctx.beginPath();
        ctx.arc(state.player.x, state.player.y + bob, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#2ECC71';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏃', state.player.x, state.player.y + bob + 1);
        ctx.restore();

        ArcadeBase.updateAndDrawParticles(ctx, state.particles, dt);
    }

    function destroy() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        clearInterval(timerId);
        timerId = null;
        if (keyBound) {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            keyBound = false;
        }
        if (canvas) canvas.removeEventListener('click', onCanvasClick);
        canvas = null;
        ctx = null;
    }

    return { start, destroy };
})();
