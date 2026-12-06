// === PANTALLA DE COMUNIDAD Y CLASIFICACIÓN POR EQUIPOS ===

async function irAComunidad() {
    const userId = localStorage.getItem('usuarioActualId');
    if (!userId) {
        mostrarPantalla('pantalla-auth');
        return;
    }

    const res = await apiObtenerComunidad(userId);
    if (!res.ok || !res.miEquipo) {
        mostrarAlertaEco('Aviso', res.mensaje || 'No se pudo cargar la comunidad.', '⚠️');
        return;
    }

    const badgePuntos = document.getElementById('comunidad-puntos');
    if (badgePuntos) badgePuntos.textContent = `🪙 ${res.ecoPuntosUsuario || 0} Pts`;

    renderizarComunidad(res.miEquipo, res.clasificacion || []);
    mostrarPantalla('pantalla-comunidad');
}

function renderizarComunidad(miEquipo, clasificacion) {
    const contenedor = document.getElementById('comunidad-contenido');
    if (!contenedor) return;

    const medallas = ['🥇', '🥈', '🥉'];

    const htmlRetosGrupales = (miEquipo.retos || []).map(reto => {
        const total = Math.max(1, reto.totalMiembros || 1);
        const porcentaje = Math.min(100, Math.round((reto.completados / total) * 100));
        return `
            <div class="equipo-reto-item">
                <div class="equipo-reto-header">
                    <span>${reto.nombre}</span>
                    <span>${reto.completados}/${reto.totalMiembros}</span>
                </div>
                <div class="reto-bar-track">
                    <div class="reto-bar-fill" style="width: ${porcentaje}%;"></div>
                </div>
            </div>
        `;
    }).join('');

    const htmlRanking = clasificacion.slice(0, 3).map((eq, idx) => {
        const esMio = eq.tipo === miEquipo.tipo;
        return `
            <div class="ranking-item ${esMio ? 'mi-equipo' : ''}">
                <div class="ranking-pos-info">
                    <span class="ranking-medalla">${medallas[idx] || `#${idx + 1}`}</span>
                    <div>
                        <span class="ranking-nombre">${eq.nombre}</span>
                        <span class="ranking-detalle">${eq.miembros} ${eq.miembros === 1 ? 'miembro' : 'miembros'}</span>
                    </div>
                </div>
                <span class="ranking-score">${eq.puntuacionClasificacion} pts</span>
            </div>
        `;
    }).join('');

    contenedor.innerHTML = `
        <!-- Columna Izquierda: Logo, Nombre, Acciones Grupales y Retos de la Semana -->
        <div class="comunidad-col-izq">
            <div>
                <div class="equipo-logo-box">
                    <img src="${miEquipo.logo}" alt="${miEquipo.nombre}">
                </div>
                <h3 class="equipo-nombre">${miEquipo.nombre}</h3>
                <span class="equipo-miembros-tag">👥 ${miEquipo.miembros} ${miEquipo.miembros === 1 ? 'integrante' : 'integrantes'}</span>
            </div>

            <div class="equipo-acciones-box">
                <span class="equipo-acciones-num">🌱 ${miEquipo.accionesGrupales}</span>
                <span class="equipo-acciones-label">Acciones verdes del equipo</span>
            </div>

            <div class="equipo-retos-box">
                <span class="equipo-retos-titulo">🏆 Retos de la semana (equipo):</span>
                ${htmlRetosGrupales}
            </div>
        </div>

        <!-- Columna Derecha: Puntaje HP del Equipo y Clasificación Top 3 -->
        <div class="comunidad-col-der">
            <div class="equipo-hp-card">
                <span class="equipo-hp-titulo">❤️ Puntaje del equipo en HP</span>
                <span class="equipo-hp-valor">${miEquipo.promedioHp} HP</span>
                <span class="equipo-hp-sub">Promedio de salud grupal</span>
            </div>

            <div class="ranking-box">
                <h3 class="ranking-titulo">🏅 Clasificación Top 3</h3>
                ${htmlRanking}
            </div>
        </div>
    `;
}

Object.assign(window, { irAComunidad });