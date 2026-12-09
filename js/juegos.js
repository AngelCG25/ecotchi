let juegoSeleccionado = null;
let scoreJuego = 0;
let nivelActual = 1;
let vidas = 3;
let tiempoRestante = 30;
let juegoTimerInterval = null;
let juegoLoopInterval = null;
let velocidadActual = 900;
let partidaFinalizada = false;

function limpiarTimers() {
    if (juegoTimerInterval) clearInterval(juegoTimerInterval);
    if (juegoLoopInterval) clearInterval(juegoLoopInterval);
}

function irAJuegos() {
    volverAMenuJuegos();
    mostrarPantalla('pantalla-juegos');
}

function volverAMenuJuegos() {
    limpiarTimers();
    document.getElementById('juego-menu-principal').style.display = 'block';
    document.getElementById('juego-pantalla-inicio').style.display = 'none';
    document.getElementById('juego-area-activa').style.display = 'none';
}

function seleccionarJuego(tipo) {
    juegoSeleccionado = tipo;
    document.getElementById('juego-menu-principal').style.display = 'none';
    document.getElementById('juego-pantalla-inicio').style.display = 'block';
    document.getElementById('juego-area-activa').style.display = 'none';

    const info = {
        'eco-tap': { t: 'Eco Tap (Reflejos)', d: 'Utiliza tus reflejos y evita las bombas (💣).', i: '🎯' },
        'eco-memory': { t: 'Eco Memory (Parejas)', d: 'Encuentra las parejas de recursos ecológicos antes de que acabe el tiempo.', i: '🃏' },
        'eco-simon': { t: 'Eco Ritmo (Secuencia)', d: 'Observa el patrón de elementos naturales y repítelo en el mismo orden.', i: '🎵' },
        'eco-sort': { t: 'Eco Sort (Clasificador)', d: 'Clasifica cada residuo en Orgánico, Reciclable o Especial.', i: '♻️' }
    }[tipo];

    document.getElementById('juego-titulo-seleccionado').textContent = info.t;
    document.getElementById('juego-instrucciones-texto').textContent = info.d;
    document.getElementById('juego-icono-preview').textContent = info.i;
}

function actualizarMarcadorHUD() {
    const hud = document.querySelector('#juego-area-activa .juego-hud');
    if (!hud) return;
    const muestraVidas = (juegoSeleccionado === 'eco-tap' || juegoSeleccionado === 'eco-sort');
    const esSimon = (juegoSeleccionado === 'eco-simon');

    hud.innerHTML = `
        <span>Nvl <b>${nivelActual}</b> | Score: <b>${scoreJuego}</b></span>
        <span>${muestraVidas ? '❤️'.repeat(vidas) + ' ' : ''}⏱️ <b>${esSimon ? '∞' : tiempoRestante + 's'}</b></span>
        <button type="button" class="btn-salir-juego" onclick="terminarPartida()">Salir</button>
    `;
}

function iniciarPartidaJuego() {
    partidaFinalizada = false;
    scoreJuego = 0;
    nivelActual = 1;
    vidas = 3;
    tiempoRestante = 30;
    velocidadActual = 900;
    limpiarTimers();

    document.getElementById('juego-pantalla-inicio').style.display = 'none';
    document.getElementById('juego-area-activa').style.display = 'block';
    actualizarMarcadorHUD();

    const contenedor = document.getElementById('juego-tablero-contenedor');
    if (juegoSeleccionado === 'eco-tap') iniciarEcoTap(contenedor);
    else if (juegoSeleccionado === 'eco-memory') iniciarEcoMemory(contenedor, nivelActual);
    else if (juegoSeleccionado === 'eco-simon') iniciarEcoSimon(contenedor);
    else if (juegoSeleccionado === 'eco-sort') iniciarEcoSort(contenedor);
}

async function terminarPartida() {
    if (partidaFinalizada) return;
    partidaFinalizada = true;
    limpiarTimers();

    let ecoPuntosGanados = 0;
    if (juegoSeleccionado === 'eco-tap') ecoPuntosGanados = Math.floor(scoreJuego / 50);
    else if (juegoSeleccionado === 'eco-memory') ecoPuntosGanados = Math.max(0, nivelActual - 1);
    else if (juegoSeleccionado === 'eco-simon') ecoPuntosGanados = Math.floor(scoreJuego / 30);
    else if (juegoSeleccionado === 'eco-sort') ecoPuntosGanados = Math.floor(scoreJuego / 40);

    let mensaje = `Nivel alcanzado: ${nivelActual} | Score: ${scoreJuego}.`;

    if (ecoPuntosGanados > 0) {
        const userId = localStorage.getItem('usuarioActualId');
        const res = await apiGuardarPuntosJuego(userId, ecoPuntosGanados);
        if (res.ok) {
            mensaje += ` ¡Ganaste +${ecoPuntosGanados} Eco-Puntos!`;
            const badgeDash = document.getElementById('dash-eco-puntos');
            const badgeArc = document.getElementById('arcade-puntos');
            if (badgeDash) badgeDash.textContent = `🪙 ${res.ecoPuntos} Pts`;
            if (badgeArc) badgeArc.textContent = `🪙 ${res.ecoPuntos} Pts`;
        }
    } else {
        mensaje += ' Supera más puntaje para ganar Eco-Puntos.';
    }

    mostrarAlertaEco('¡Partida Finalizada!', mensaje, '🕹️', () => volverAMenuJuegos());
}

function iniciarEcoTap(contenedor) {
    contenedor.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; max-width: 280px;">
            ${Array(9).fill(0).map(() => `<div class="tap-cell" style="height: 72px; background: #fff; border: 2px dashed #22A06B; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 34px; cursor: pointer;"></div>`).join('')}
        </div>`;

    const celdas = contenedor.querySelectorAll('.tap-cell');
    const buenos = ['🍎', '💧', '🌸', '🍃', '☀️'];

    juegoTimerInterval = setInterval(() => {
        tiempoRestante--;
        actualizarMarcadorHUD();
        if (tiempoRestante <= 0) terminarPartida();
    }, 1000);

    const loop = () => {
        celdas.forEach(c => { c.textContent = ''; });
        const esMalo = Math.random() < 0.2;
        const celda = celdas[Math.floor(Math.random() * celdas.length)];
        celda.textContent = esMalo ? '💣' : buenos[Math.floor(Math.random() * buenos.length)];
        celda.dataset.tipo = esMalo ? 'malo' : 'bueno';

        celda.onclick = () => {
            if (!celda.textContent) return;
            if (celda.dataset.tipo === 'malo') {
                vidas--;
                if (vidas <= 0) return terminarPartida();
            } else {
                scoreJuego += 10;
                if (scoreJuego % 50 === 0) {
                    nivelActual++;
                    tiempoRestante += 5;
                    velocidadActual = Math.max(400, velocidadActual - 100);
                    clearInterval(juegoLoopInterval);
                    juegoLoopInterval = setInterval(loop, velocidadActual);
                }
            }
            celda.textContent = '';
            actualizarMarcadorHUD();
        };
    };
    juegoLoopInterval = setInterval(loop, velocidadActual);
}

function iniciarEcoMemory(contenedor, nivel) {
    if (juegoTimerInterval) clearInterval(juegoTimerInterval);
    const iconos = ['🍎', '💧', '🌸', '🍃', '☀️', '🌱', '🍓', '🌻'];
    const pares = Math.min(8, nivel + 1);
    const cols = pares <= 3 ? pares : 4;
    const baraja = [...iconos.slice(0, pares), ...iconos.slice(0, pares)].sort(() => Math.random() - 0.5);

    let primera = null, bloqueado = false, encontrados = 0;

    contenedor.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 8px; width: 100%; max-width: 300px;">
            ${baraja.map(ic => `<div class="mem-card" data-icon="${ic}" style="height: 58px; background: #188558; color: #fff; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 24px; cursor: pointer;">❓</div>`).join('')}
        </div>`;

    juegoTimerInterval = setInterval(() => {
        tiempoRestante--;
        actualizarMarcadorHUD();
        if (tiempoRestante <= 0) terminarPartida();
    }, 1000);

    contenedor.querySelectorAll('.mem-card').forEach(carta => {
        carta.onclick = () => {
            if (bloqueado || carta === primera || carta.textContent !== '❓') return;
            carta.textContent = carta.dataset.icon;
            carta.style.background = '#FFFFFF';
            carta.style.border = '2px solid #22A06B';

            if (!primera) { primera = carta; return; }
            bloqueado = true;
            if (primera.dataset.icon === carta.dataset.icon) {
                scoreJuego += 20;
                encontrados++;
                primera = null;
                bloqueado = false;
                actualizarMarcadorHUD();
                if (encontrados === pares) {
                    clearInterval(juegoTimerInterval);
                    setTimeout(() => { nivelActual++; tiempoRestante += 7; iniciarEcoMemory(contenedor, nivelActual); }, 400);
                }
            } else {
                setTimeout(() => {
                    [primera, carta].forEach(c => { c.textContent = '❓'; c.style.background = '#188558'; c.style.border = 'none'; });
                    primera = null;
                    bloqueado = false;
                }, 500);
            }
        };
    });
}

function iniciarEcoSimon(contenedor) {
    limpiarTimers();
    const botones = [
        { id: 0, emoji: '🌿', color: '#22A06B' },
        { id: 1, emoji: '💧', color: '#26C6B8' },
        { id: 2, emoji: '☀️', color: '#FFC857' },
        { id: 3, emoji: '🌸', color: '#7C5CFC' }
    ];
    let secuencia = [], paso = 0, bloqueado = true;

    contenedor.innerHTML = `
        <div>
            <p id="simon-status" style="font-size: 14px; font-weight: bold; margin-bottom: 12px;">Observa el patrón...</p>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; width: 220px; margin: 0 auto;">
                ${botones.map(b => `<div class="simon-btn" data-id="${b.id}" style="height: 92px; background: ${b.color}; border-radius: 18px; display: flex; align-items: center; justify-content: center; font-size: 40px; cursor: pointer; opacity: 0.35; filter: brightness(0.75); border: 4px solid transparent; transition: all 0.12s ease;">${b.emoji}</div>`).join('')}
            </div>
        </div>`;

    const elems = contenedor.querySelectorAll('.simon-btn');
    const iluminar = (id) => new Promise(res => {
        const btn = elems[id];
        const color = botones[id].color;

        btn.style.opacity = '1';
        btn.style.filter = 'brightness(1.35)';
        btn.style.transform = 'scale(1.12)';
        btn.style.borderColor = '#FFFFFF';
        btn.style.boxShadow = `0 0 24px ${color}, 0 0 12px #FFFFFF`;
        btn.style.zIndex = '2';

        setTimeout(() => {
            btn.style.opacity = '0.36';
            btn.style.filter = 'brightness(0.75)';
            btn.style.transform = 'scale(1)';
            btn.style.borderColor = 'transparent';
            btn.style.boxShadow = 'none';
            btn.style.zIndex = '1';
            setTimeout(res, 200);
        }, 420);
    });

    const siguienteRonda = async () => {
        bloqueado = true;
        secuencia.push(Math.floor(Math.random() * 4));
        document.getElementById('simon-status').textContent = '👀 Memoriza la secuencia...';
        await new Promise(r => setTimeout(r, 350));
        for (const id of secuencia) await iluminar(id);
        bloqueado = false;
        paso = 0;
        document.getElementById('simon-status').textContent = '👉 ¡Tu turno!';
    };

    elems.forEach(btn => {
        btn.onclick = () => {
            if (bloqueado) return;
            const id = parseInt(btn.dataset.id, 10);
            iluminar(id);
            if (id === secuencia[paso]) {
                paso++;
                if (paso === secuencia.length) {
                    scoreJuego += 10;
                    nivelActual++;
                    actualizarMarcadorHUD();
                    setTimeout(siguienteRonda, 500);
                }
            } else {
                bloqueado = true;
                setTimeout(terminarPartida, 400);
            }
        };
    });
    siguienteRonda();
}

function iniciarEcoSort(contenedor) {
    const categorias = [
        { tipo: 'organico', nombre: '🌱 Orgánico', color: '#188558', items: ['🍎', '🍌', '🍂', '🍉'] },
        { tipo: 'reciclable', nombre: '♻️ Reciclable', color: '#26C6B8', items: ['🍾', '📦', '📰', '🥫'] },
        { tipo: 'especial', nombre: '⚠️ Especial', color: '#7C5CFC', items: ['🔋', '💡', '🧪', '📱'] }
    ];
    let actual = null;

    contenedor.innerHTML = `
        <div style="width: 100%;">
            <div id="sort-target" style="width: 88px; height: 88px; background: #fff; border: 3px solid #22A06B; border-radius: 18px; margin: 0 auto 14px auto; display: flex; align-items: center; justify-content: center; font-size: 48px;">❓</div>
            <div style="display: flex; flex-direction: column; gap: 8px; max-width: 260px; margin: 0 auto;">
                ${categorias.map(c => `<button type="button" class="sort-btn" data-tipo="${c.tipo}" style="padding: 10px; background: ${c.color}; color: #fff; border: none; border-radius: 12px; font-weight: bold; cursor: pointer;">${c.nombre}</button>`).join('')}
            </div>
        </div>`;

    juegoTimerInterval = setInterval(() => {
        tiempoRestante--;
        actualizarMarcadorHUD();
        if (tiempoRestante <= 0) terminarPartida();
    }, 1000);

    const target = document.getElementById('sort-target');
    const nuevo = () => {
        const cat = categorias[Math.floor(Math.random() * categorias.length)];
        actual = { emoji: cat.items[Math.floor(Math.random() * cat.items.length)], tipo: cat.tipo };
        target.textContent = actual.emoji;
    };

    contenedor.querySelectorAll('.sort-btn').forEach(b => {
        b.onclick = () => {
            if (b.dataset.tipo === actual.tipo) {
                scoreJuego += 10;
                if (scoreJuego % 40 === 0) { nivelActual++; tiempoRestante += 4; }
            } else {
                vidas--;
                if (vidas <= 0) return terminarPartida();
            }
            actualizarMarcadorHUD();
            nuevo();
        };
    });
    nuevo();
}

Object.assign(window, { irAJuegos, seleccionarJuego, volverAMenuJuegos, iniciarPartidaJuego, terminarPartida });
