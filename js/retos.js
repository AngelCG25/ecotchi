// === PANTALLA DE RETOS SEMANALES (MECÁNICA IDÉNTICA A ECO ARCADE) ===

const PARES_RETOS_SEMANALES = [
    [
        {
            id: 'separa-gana',
            nombre: 'Separa y Gana',
            descripcion: 'Separa residuos orgánicos e inorgánicos por 5 días esta semana.',
            meta: 5,
            recompensa: 55,
            accionesValidas: ['Separé residuos orgánicos e inorgánicos']
        },
        {
            id: 'apagon-eco',
            nombre: 'Cero Vampiros',
            descripcion: 'Desconecta aparatos sin uso por 4 días esta semana.',
            meta: 4,
            recompensa: 48,
            accionesValidas: ['Desconecté aparatos sin uso']
        }
    ],
    [
        {
            id: 'manos-tierra',
            nombre: 'Pulmón Verde',
            descripcion: 'Planta o cuida una planta o árbol por 3 días esta semana.',
            meta: 3,
            recompensa: 60,
            accionesValidas: ['Planté o cuidé una planta/árbol']
        },
        {
            id: 'constancia-verde',
            nombre: 'Guardián Diario',
            descripcion: 'Registra cualquier hábito ecológico por 5 días esta semana.',
            meta: 5,
            recompensa: 65,
            accionesValidas: ['*']
        }
    ],
    [
        {
            id: 'mi-termo',
            nombre: 'Mi termo',
            descripcion: 'Utiliza termo o botellas de agua reusables por 5 días esta semana.',
            meta: 5,
            recompensa: 57,
            accionesValidas: ['Usé botella o termo reutilizable', 'Usé termo reutilizable']
        },
        {
            id: 'ruta-verde',
            nombre: 'Ruta Verde',
            descripcion: 'Usa bicicleta o camina en tus traslados por 4 días esta semana.',
            meta: 4,
            recompensa: 50,
            accionesValidas: ['Usé bicicleta o caminé']
        }
    ]
];

let reclamandoReto = false;

function obtenerInfoSemanaLocal() {
    const ahora = new Date();
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const diaSemana = (hoy.getDay() + 6) % 7; // Lunes = 0 ... Domingo = 6
    const lunes = new Date(hoy);
    lunes.setDate(hoy.getDate() - diaSemana);

    const yyyy = lunes.getFullYear();
    const mm = String(lunes.getMonth() + 1).padStart(2, '0');
    const dd = String(lunes.getDate()).padStart(2, '0');
    const numeroSemana = Math.floor(lunes.getTime() / (7 * 86400000));

    return {
        claveSemana: `${yyyy}-${mm}-${dd}`,
        inicioSemana: lunes,
        indicePar: Math.abs(numeroSemana) % PARES_RETOS_SEMANALES.length
    };
}

async function irARetos() {
    const userId = localStorage.getItem('usuarioActualId');
    if (!userId) {
        mostrarPantalla('pantalla-auth');
        return;
    }

    const res = await apiObtenerUsuario(userId);
    if (!res.ok || !res.usuario) {
        cerrarSesion();
        return;
    }

    const usuario = res.usuario;
    const badgePuntos = document.getElementById('retos-puntos');
    if (badgePuntos) badgePuntos.textContent = `🪙 ${usuario.ecoPuntos || 0} Pts`;

    renderizarRetosSemanales(usuario);
    mostrarPantalla('pantalla-retos');
}

function renderizarRetosSemanales(usuario) {
    const contenedor = document.getElementById('retos-grid-contenedor');
    if (!contenedor) return;

    const { claveSemana, inicioSemana, indicePar } = obtenerInfoSemanaLocal();
    const retosActivos = PARES_RETOS_SEMANALES[indicePar];
    const historial = usuario.historialAcciones || [];
    const reclamados = usuario.retosReclamados || [];

    contenedor.innerHTML = retosActivos.map(reto => {
        const diasUnicos = new Set();
        historial.forEach(item => {
            const fechaReg = item.fechaISO ? new Date(item.fechaISO) : new Date();
            const fechaDia = new Date(fechaReg.getFullYear(), fechaReg.getMonth(), fechaReg.getDate());
            const coincide = reto.accionesValidas.includes('*') || reto.accionesValidas.includes(item.descripcion);

            if (fechaDia >= inicioSemana && coincide) {
                diasUnicos.add(fechaDia.toISOString().slice(0, 10));
            }
        });

        const progreso = Math.min(reto.meta, diasUnicos.size);
        const porcentaje = Math.round((progreso / reto.meta) * 100);
        const completado = progreso >= reto.meta;
        const yaReclamado = reclamados.includes(`${claveSemana}:${reto.id}`);

        let textoBoton = 'En progreso 🌱';
        let claseBoton = 'btn-reclamar-reto';
        let disabledAttr = 'disabled';

        if (yaReclamado) {
            textoBoton = 'Reclamado ✅';
            claseBoton = 'btn-reclamar-reto reclamado';
        } else if (completado) {
            textoBoton = `Reclamar +${reto.recompensa} Pts`;
            disabledAttr = '';
        }

        return `
            <article class="reto-card ${completado ? 'completado' : ''}">
                <div>
                    <h3 class="reto-titulo">Reto: "${reto.nombre}"</h3>
                    <p class="reto-desc">${reto.descripcion}</p>
                </div>

                <div class="reto-progreso-box">
                    <span class="reto-progreso-label">Progreso:</span>
                    <div class="reto-progreso-fila">
                        <div class="reto-bar-track">
                            <div class="reto-bar-fill" style="width: ${porcentaje}%;"></div>
                        </div>
                        <span class="reto-fraccion">${progreso}/${reto.meta} días</span>
                    </div>
                </div>

                <div class="reto-recompensa-box">
                    <span class="reto-recompensa-label">Recompensa:</span>
                    <span class="reto-recompensa-valor">🪙 +${reto.recompensa} Ecopuntos</span>
                </div>

                <button type="button" class="${claseBoton}" ${disabledAttr} onclick="reclamarRetoSemanal('${reto.id}')">
                    ${textoBoton}
                </button>
            </article>
        `;
    }).join('');
}

async function reclamarRetoSemanal(retoId) {
    if (reclamandoReto) return;
    reclamandoReto = true;

    const userId = localStorage.getItem('usuarioActualId');
    const res = await apiReclamarReto(userId, retoId);
    reclamandoReto = false;

    if (res.ok) {
        const badgeRetos = document.getElementById('retos-puntos');
        const badgeDash = document.getElementById('dash-eco-puntos');
        if (badgeRetos) badgeRetos.textContent = `🪙 ${res.ecoPuntos} Pts`;
        if (badgeDash) badgeDash.textContent = `🪙 ${res.ecoPuntos} Pts`;

        mostrarAlertaEco('¡Reto Completado!', res.mensaje, '🏆', () => irARetos());
    } else {
        mostrarAlertaEco('Aviso', res.mensaje || 'No se pudo reclamar la recompensa.', '⚠️');
    }
}

Object.assign(window, { irARetos, reclamarRetoSemanal });