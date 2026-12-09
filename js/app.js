let modoAuth = 'login';
let usuarioActualId = localStorage.getItem('usuarioActualId') || null;
let correoPendienteVerificar = localStorage.getItem('correoPendienteVerificar') || '';
let mascotaSeleccionadaTemp = localStorage.getItem('mascotaSeleccionadaTemp') || 'ajolote';

const IMAGENES_MASCOTAS = {
    ajolote: 'assets/ajolote.png',
    jaguar: 'assets/jaguar.png',
    vaquita: 'assets/vaquita.png'
};

const HABITATS_MASCOTAS = {
    ajolote: 'Hábitat: Ecosistema acuático (Xochimilco)',
    jaguar: 'Hábitat: Selva tropical mexicana',
    vaquita: 'Hábitat: Alto Golfo de California'
};

// === BANCO DE DATOS DIARIOS "¿SABÍAS QUE?" ===
const SABIAS_QUE_DIARIO = [
    { cat: 'Ajolote', texto: 'El ajolote mexicano puede regenerar extremidades, parte de su corazón e incluso tejido cerebral sin dejar cicatrices.' },
    { cat: 'Agua', texto: 'Cerrar la llave mientras te cepillas los dientes ahorra hasta 12 litros de agua potable por minuto.' },
    { cat: 'Vaquita Marina', texto: 'La vaquita marina es el cetáceo más pequeño y amenazado del mundo; habita exclusivamente en el Alto Golfo de California.' },
    { cat: 'Energía', texto: 'Los aparatos conectados en modo espera ("vampiros eléctricos") representan hasta el 10% del consumo eléctrico de un hogar.' },
    { cat: 'Jaguar', texto: 'El jaguar tiene la mordida más potente de todos los felinos de América y es una especie clave para equilibrar las selvas.' },
    { cat: 'Residuos', texto: 'Una sola botella de plástico PET puede tardar entre 450 y 500 años en degradarse en el ambiente.' },
    { cat: 'Movilidad', texto: 'Usar bicicleta en trayectos cortos de 5 km evita emitir cerca de 1.2 kg de CO₂ a la atmósfera.' },
    { cat: 'Reciclaje', texto: 'Reciclar una lata de aluminio ahorra energía suficiente para mantener encendido un televisor durante 3 horas.' },
    { cat: 'Biodiversidad', texto: 'México ocupa el quinto lugar mundial en biodiversidad, albergando cerca del 10% de todas las especies del planeta.' },
    { cat: 'Papel', texto: 'Por cada tonelada de papel que se recicla se salvan aproximadamente 17 árboles adultos y se ahorran 26,000 litros de agua.' },
    { cat: 'Plásticos', texto: 'Usar un termo reutilizable durante un año evita el desecho de más de 150 botellas plásticas de un solo uso.' },
    { cat: 'Ducha', texto: 'Reducir tu baño diario de 10 a 5 minutos puede ahorrar más de 70 litros de agua en una sola ducha.' },
    { cat: 'Árboles', texto: 'Un árbol maduro puede absorber hasta 22 kg de dióxido de carbono al año y liberar oxígeno para dos personas.' },
    { cat: 'Consumo Local', texto: 'Comprar frutas y verduras de temporada reduce las emisiones generadas por refrigeración y transporte de larga distancia.' }
];

function actualizarSabiasQueDiario() {
    const elemCat = document.getElementById('sabias-categoria');
    const elemTexto = document.getElementById('sabias-texto');
    if (!elemTexto) return;

    // Índice determinista basado en el día calendario local (cambia cada 24 horas)
    const hoy = new Date();
    const diaAbsoluto = Math.floor(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime() / 86400000);
    const dato = SABIAS_QUE_DIARIO[diaAbsoluto % SABIAS_QUE_DIARIO.length];

    if (elemCat) elemCat.textContent = `🌱 ${dato.cat}`;
    elemTexto.textContent = dato.texto;
}

// === GRÁFICA DE BARRAS SEMANAL CON DATOS REALES DE MONGODB ===
function actualizarGraficaSemanal(historial) {
    const ahora = new Date();
    const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    // Lunes = 0 ... Domingo = 6
    const diaSemanaHoy = (inicioHoy.getDay() + 6) % 7;

    const inicioSemanaActual = new Date(inicioHoy);
    inicioSemanaActual.setDate(inicioHoy.getDate() - diaSemanaHoy);

    const inicioSemanaAnterior = new Date(inicioSemanaActual);
    inicioSemanaAnterior.setDate(inicioSemanaActual.getDate() - 7);

    const hpPorDia = [0, 0, 0, 0, 0, 0, 0];
    let totalSemanaActual = 0;
    let totalSemanaAnterior = 0;

    (historial || []).forEach(item => {
        const fechaRegistro = item.fechaISO ? new Date(item.fechaISO) : inicioHoy;
        const fechaDia = new Date(fechaRegistro.getFullYear(), fechaRegistro.getMonth(), fechaRegistro.getDate());
        const hp = Number(item.puntosHp) || 0;

        if (fechaDia >= inicioSemanaActual) {
            const idx = (fechaDia.getDay() + 6) % 7;
            hpPorDia[idx] += hp;
            totalSemanaActual += hp;
        } else if (fechaDia >= inicioSemanaAnterior && fechaDia < inicioSemanaActual) {
            totalSemanaAnterior += hp;
        }
    });

    const maxHpDia = Math.max(30, ...hpPorDia);
    const nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

    hpPorDia.forEach((hp, i) => {
        const barra = document.getElementById(`barra-dia-${i}`);
        const contenedorDia = barra?.parentElement;
        if (barra) {
            const altura = hp > 0 ? Math.min(100, Math.max(18, Math.round((hp / maxHpDia) * 100))) : 10;
            barra.style.height = `${altura}%`;
            barra.title = `${nombresDias[i]}: +${hp} HP`;
        }
        if (contenedorDia) {
            contenedorDia.classList.toggle('hoy', i === diaSemanaHoy);
        }
    });

    const badgeComp = document.getElementById('rep-comparativa-semanal');
    if (badgeComp) {
        const diff = totalSemanaActual - totalSemanaAnterior;
        const signo = diff >= 0 ? `+${diff}` : `${diff}`;
        badgeComp.textContent = `Sem. actual: ${totalSemanaActual} HP (${signo} vs ant.)`;
    }
}

let modeloCocoSsd = null;
const ETIQUETAS_VALIDAS = {
    'Usé bicicleta o caminé': ['bicycle', 'person', 'motorcycle'],
    'Separé residuos orgánicos e inorgánicos': ['bottle', 'cup', 'box', 'bowl', 'banana', 'apple', 'orange'],
    'Usé botella o termo reutilizable': ['bottle', 'cup', 'vase', 'person'],
    'Usé termo reutilizable': ['bottle', 'cup', 'vase', 'person'],
    'Planté o cuidé una planta/árbol': ['potted plant', 'vase', 'person', 'broccoli'],
    'Desconecté aparatos sin uso': ['tv', 'laptop', 'microwave', 'oven', 'refrigerator', 'clock', 'cell phone', 'remote', 'keyboard', 'mouse']
};

function mostrarPantalla(idPantalla) {
    document.querySelectorAll('.pantalla').forEach(p => p.classList.remove('activa'));
    const pantalla = document.getElementById(idPantalla);
    if (pantalla) pantalla.classList.add('activa');
}

function comenzarAventura() {
    usuarioActualId = localStorage.getItem('usuarioActualId');
    const token = localStorage.getItem('ecotchiToken');
    if (usuarioActualId && token) {
        cargarDashboard();
    } else {
        cambiarTabAuth('login');
        mostrarPantalla('pantalla-auth');
    }
}

// Modales y Tutorial
let callbackNotificacion = null;
function mostrarAlertaEco(titulo, mensaje, icono = '🌱', alCerrar = null) {
    const elemIcono = document.getElementById('notif-icono');
    const elemTitulo = document.getElementById('notif-titulo');
    const elemMensaje = document.getElementById('notif-mensaje');
    const modal = document.getElementById('modal-notificacion');

    if (elemIcono && elemTitulo && elemMensaje && modal) {
        elemIcono.textContent = icono;
        elemTitulo.textContent = titulo;
        elemMensaje.textContent = mensaje;
        callbackNotificacion = alCerrar;
        modal.style.display = 'flex';
    }
}

function cerrarNotificacion() {
    const modal = document.getElementById('modal-notificacion');
    if (modal) modal.style.display = 'none';
    if (callbackNotificacion) {
        const fn = callbackNotificacion;
        callbackNotificacion = null;
        fn();
    }
}

function abrirTutorial() {
    const modal = document.getElementById('modal-tutorial');
    if (modal) modal.style.display = 'flex';
}
function cerrarTutorial() {
    const modal = document.getElementById('modal-tutorial');
    if (modal) modal.style.display = 'none';
}

function abrirModalAccion() {
    const modal = document.getElementById('modal-accion');
    if (modal) modal.style.display = 'flex';
}
function cerrarModalAccion() {
    const modal = document.getElementById('modal-accion');
    if (modal) modal.style.display = 'none';
}

// Tienda
function filtrarProductosTienda(puntosActuales) {
    const contenedorItems = document.querySelector('#modal-tienda .tienda-items');
    if (!contenedorItems) return;

    const filas = contenedorItems.querySelectorAll('.tienda-row');
    let productosDisponibles = 0;

    filas.forEach(fila => {
        const boton = fila.querySelector('.btn-comprar');
        const precio = boton ? parseInt(boton.textContent, 10) : 0;

        if (puntosActuales >= precio) {
            fila.style.display = '';
            productosDisponibles++;
        } else {
            fila.style.display = 'none';
        }
    });

    let mensajeSinPuntos = document.getElementById('mensaje-sin-puntos-tienda');
    if (productosDisponibles === 0) {
        if (!mensajeSinPuntos) {
            mensajeSinPuntos = document.createElement('p');
            mensajeSinPuntos.id = 'mensaje-sin-puntos-tienda';
            mensajeSinPuntos.style.textAlign = 'center';
            mensajeSinPuntos.style.padding = '16px 8px';
            mensajeSinPuntos.style.opacity = '0.8';
            mensajeSinPuntos.textContent = 'Aún no tienes suficientes Eco-Puntos para comprar alimentos. ¡Completa misiones para ganar más!';
            contenedorItems.appendChild(mensajeSinPuntos);
        }
        mensajeSinPuntos.style.display = 'block';
    } else if (mensajeSinPuntos) {
        mensajeSinPuntos.style.display = 'none';
    }
}

async function abrirTienda() {
    if (!usuarioActualId) return;
    const res = await apiObtenerUsuario(usuarioActualId);
    if (res.ok && res.usuario) {
        const puntos = res.usuario.ecoPuntos || 0;
        const elemPuntos = document.getElementById('tienda-puntos-usuario');
        if (elemPuntos) elemPuntos.textContent = puntos;

        filtrarProductosTienda(puntos);

        const modal = document.getElementById('modal-tienda');
        if (modal) modal.style.display = 'flex';
    }
}

function cerrarTienda() {
    const modal = document.getElementById('modal-tienda');
    if (modal) modal.style.display = 'none';
}

async function comprarAlimentoItem(itemKey) {
    const res = await apiComprarAlimento(usuarioActualId, itemKey);
    if (res.ok) {
        const elemPuntos = document.getElementById('tienda-puntos-usuario');
        if (elemPuntos) elemPuntos.textContent = res.ecoPuntos;

        filtrarProductosTienda(res.ecoPuntos);

        mostrarAlertaEco('¡Mascota Alimentada!', res.mensaje, '😋', () => cargarDashboard());
    } else {
        mostrarAlertaEco('Aviso', res.mensaje || 'No fue posible realizar la compra.', '⚠️');
    }
}

// Auth Tabs
function cambiarTabAuth(modo) {
    modoAuth = modo;

    const tabLogin = document.getElementById('tab-login');
    const tabRegistro = document.getElementById('tab-registro');
    const grupoRepetir = document.getElementById('grupo-repetir-password');
    const inputRepetir = document.getElementById('repetir-password');
    const ayudaPassword = document.getElementById('ayuda-password'); // <-- 1. Agregar esta línea
    const btnSubmit = document.getElementById('btn-auth-submit');
    const divMensaje = document.getElementById('auth-mensaje');

    if (tabLogin) tabLogin.classList.toggle('activa', modo === 'login');
    if (tabRegistro) tabRegistro.classList.toggle('activa', modo === 'registro');

    if (grupoRepetir) {
        grupoRepetir.style.display = modo === 'registro' ? 'flex' : 'none';
    }
    if (ayudaPassword) {
        ayudaPassword.style.display = modo === 'registro' ? 'block' : 'none'; // <-- 2. Agregar este bloque
    }
    if (inputRepetir) {
        inputRepetir.required = (modo === 'registro');
        if (modo === 'login') inputRepetir.value = '';
    }
    if (btnSubmit) {
        btnSubmit.textContent = modo === 'login' ? 'Entrar a mi cuenta' : 'Crear Cuenta';
    }
    if (divMensaje) {
        divMensaje.textContent = '';
    }

    // Volver a ocultar las contraseñas y restablecer los íconos al cambiar de pestaña
    ['password', 'repetir-password'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.type = 'password';
    });
    document.querySelectorAll('.btn-toggle-pass').forEach(btn => {
        btn.textContent = '👁️';
    });
}

function alternarVisibilidadPassword(inputId, boton) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const esOculto = input.type === 'password';
    input.type = esOculto ? 'text' : 'password';
    boton.textContent = esOculto ? '🙈' : '👁️';
}

function cerrarSesion() {
    usuarioActualId = null;
    detenerAnimacionMuerto();
    detenerAnimacionTriste();
    localStorage.clear();

    // Limpia todos los campos de correo, contraseña y formularios de la pantalla de inicio de sesión
    const pantallaAuth = document.getElementById('pantalla-auth');
    if (pantallaAuth) {
        pantallaAuth.querySelectorAll('form').forEach(form => form.reset());
        pantallaAuth.querySelectorAll('input').forEach(input => {
            if (input.type !== 'submit' && input.type !== 'button') {
                input.value = '';
            }
        });
    }

    cambiarTabAuth('login');
    mostrarPantalla('pantalla-auth');
}
// Selección y Cuestionario
function seleccionarMascota(tipo) {
    mascotaSeleccionadaTemp = tipo;
    localStorage.setItem('mascotaSeleccionadaTemp', tipo);
    const inputNombre = document.getElementById('input-nombre-mascota');
    if (inputNombre) inputNombre.value = '';
    mostrarPantalla('pantalla-nombre');
}

const PALABRAS_PROHIBIDAS_MASCOTA = [
    'puto', 'puta', 'pendejo', 'pendeja', 'cabron', 'cabrona', 'verga', 'vergazo',
    'chinga', 'chingar', 'chingada', 'mierda', 'culo', 'culero', 'culera', 'mamada',
    'mamon', 'mamona', 'joto', 'marica', 'maricon', 'zorra', 'perra', 'bastardo',
    'idiota', 'estupido', 'estupida', 'imbecil', 'tarado', 'tarada', 'naco', 'naca',
    'pinche', 'ojete', 'ano', 'pene', 'vagina', 'sexo', 'porno', 'fuck', 'shit', 'bitch', 'asshole'
];

function normalizarTextoModeracion(texto) {
    return texto
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // Quita acentos
        .replace(/[@4]/g, 'a')
        .replace(/[3]/g, 'e')
        .replace(/[1!|]/g, 'i')
        .replace(/[0]/g, 'o')
        .replace(/[$5]/g, 's')
        .replace(/[7]/g, 't')
        .replace(/[^a-z\s]/g, '') // Quita puntos o símbolos intermedios (ej. p.u.t.o -> puto)
        .trim();
}

async function esNombreValido(nombreRaw) {
    const nombre = (nombreRaw || '').trim();

    // 1. Mínimo 3 letras y máximo 18
    if (nombre.length < 3) {
        return { valido: false, mensaje: 'El nombre de tu mascota debe tener al menos 3 letras.' };
    }
    if (nombre.length > 18) {
        return { valido: false, mensaje: 'El nombre es demasiado largo (máximo 18 caracteres).' };
    }

    // 2. Solo letras válidas (incluyendo acentos, ñ y espacios)
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombre)) {
        return { valido: false, mensaje: 'Usa únicamente letras para el nombre de tu mascota (sin números ni símbolos).' };
    }

    const limpio = normalizarTextoModeracion(nombre);
    const sinEspacios = limpio.replace(/\s+/g, '');

    // 3. Bloquear teclazos aleatorios y nombres de prueba
    if (
        sinEspacios.length < 3 ||
        /(.)\1{2,}/.test(sinEspacios) || // 3+ letras repetidas seguidas (ej. "aaa", "luuu")
        ['qwerty', 'asdf', 'zxcv', 'qaz', 'wsx', 'abc', 'xyz', 'test', 'prueba', 'mascota', 'nombre'].some(p => sinEspacios.includes(p)) ||
        !/[aeiou]/.test(sinEspacios) || // Sin vocales (ej. "bkm", "xtr")
        /[^aeiou]{4,}/.test(sinEspacios) // 4+ consonantes seguidas (ej. "hfjuhgf")
    ) {
        return {
            valido: false,
            mensaje: 'El nombre parece aleatorio o de prueba. Elige un nombre bonito (ej. Xochi, Balam, Marina).'
        };
    }

    // 4. Filtro local de malas palabras (normales o disfrazadas)
    const palabras = limpio.split(/\s+/);
    if (PALABRAS_PROHIBIDAS_MASCOTA.some(mal => palabras.includes(mal) || sinEspacios.includes(mal))) {
        return {
            valido: false,
            mensaje: 'No se permiten palabras ofensivas o inapropiadas para nombrar a tu mascota.'
        };
    }

    // 5. Respaldo gratuito en la nube (PurgoMalum API)
    try {
        const resApi = await fetch(`https://www.purgomalum.com/service/containsprofanity?text=${encodeURIComponent(limpio)}`);
        if (resApi.ok) {
            const esOfensivo = await resApi.text();
            if (esOfensivo.trim() === 'true') {
                return {
                    valido: false,
                    mensaje: 'El nombre contiene lenguaje no permitido. Elige otro nombre.'
                };
            }
        }
    } catch (e) {
        // Si no hay internet externo, el filtro local ya protegió el formulario
    }

    return { valido: true };
}

async function continuarACuestionario() {
    const inputNombre = document.getElementById('input-nombre-mascota');
    const tipo = localStorage.getItem('mascotaSeleccionadaTemp') || 'ajolote';
    const nombreEscrito = inputNombre ? inputNombre.value.trim() : '';

    // Si el usuario escribió algo, validarlo estrictamente
    if (nombreEscrito !== '') {
        const val = await esNombreValido(nombreEscrito);
        if (!val.valido) {
            mostrarAlertaEco('Nombre no válido', val.mensaje, '⚠️');
            if (inputNombre) {
                inputNombre.value = ''; // Limpia el campo automáticamente
                inputNombre.focus();
            }
            return;
        }
    }

    // Si lo dejó vacío, usa el nombre por defecto de la especie (ej. "Ajolote")
    const nombreFinal = nombreEscrito !== ''
        ? nombreEscrito
        : tipo.charAt(0).toUpperCase() + tipo.slice(1);

    localStorage.setItem('nombreMascotaTemp', nombreFinal);
    mostrarPantalla('pantalla-cuestionario');
}

function validarCuestionario() {
    const preguntas = document.querySelectorAll('#preguntas-cuestionario select');
    const mensajeError = document.getElementById('error-cuestionario');

    for (const select of preguntas) {
        if (select.value === '') {
            select.style.borderColor = '#C62828';
            if (mensajeError) mensajeError.style.display = 'flex';
            select.focus();
            return;
        }
        select.style.borderColor = '#DDE3DF';
    }
    if (mensajeError) mensajeError.style.display = 'none';
    procesarCuestionario();
}

function mostrarModalBienvenida(puntaje, nombreMascota, tipoMascota) {
    const modal = document.getElementById('modal-bienvenida');
    const nombreEl = document.getElementById('modal-bienvenida-nombre');
    const imgEl = document.getElementById('modal-resultado-img');
    const nivelEl = document.getElementById('modal-impacto-nivel');
    const recEl = document.getElementById('modal-impacto-recomendacion');

    if (nombreEl) nombreEl.textContent = nombreMascota;
    if (imgEl) imgEl.src = IMAGENES_MASCOTAS[tipoMascota] || IMAGENES_MASCOTAS.ajolote;

    const puntos = Number(puntaje) || 0;
    if (puntos <= 70) {
        nivelEl.textContent = 'Nivel: Alto';
        nivelEl.style.color = '#C62828';
        recEl.textContent = 'El primer paso para cuidar el ambiente es concientizarse y mejorar tus hábitos diarios.';
    } else if (puntos <= 120) {
        nivelEl.textContent = 'Nivel: Medio';
        nivelEl.style.color = '#D97706';
        recEl.textContent = 'Tus hábitos actuales muestran que puedes mejorar algunos aspectos cotidianos.';
    } else {
        nivelEl.textContent = 'Nivel: Bajo';
        nivelEl.style.color = '#188558';
        recEl.textContent = '¡Sigue así! Tus acciones responsables ayudan a proteger el planeta.';
    }
    if (modal) modal.style.display = 'flex';
}

function volverACorregirCorreo() {
    cambiarTabAuth('registro');
    mostrarPantalla('pantalla-auth');
    const inputCorreo = document.getElementById('correo');
    if (inputCorreo) inputCorreo.focus();
}

async function procesarCuestionario() {
    const userId = usuarioActualId || localStorage.getItem('usuarioActualId');
    const tipo = localStorage.getItem('mascotaSeleccionadaTemp') || 'ajolote';
    const nombre = localStorage.getItem('nombreMascotaTemp') || 'Mi Mascota';

    const idsPreguntas = [
        'preg-transporte', 'preg-basura', 'preg-agua', 'preg-energia', 'preg-bolsas',
        'preg-ducha', 'preg-comida', 'preg-papel', 'preg-local', 'preg-ecologia'
    ];

    const respuestas = {};
    let vidaCalculada = 0;
    idsPreguntas.forEach(id => {
        const el = document.getElementById(id);
        const val = parseInt(el?.value || '0', 10) || 0;
        respuestas[id.replace('preg-', '')] = val;
        vidaCalculada += val;
    });

    vidaCalculada = Math.max(10, Math.min(200, vidaCalculada));
    const btn = document.getElementById('btn-calcular-cuestionario');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }

    const res = await apiGuardarMascotaCuestionario(userId, tipo, nombre, respuestas, vidaCalculada);
    if (btn) { btn.disabled = false; btn.textContent = 'Calcular Impacto y Comenzar'; }

    if (res.ok) {
        mostrarModalBienvenida(res.mascota?.vida || vidaCalculada, res.mascota?.nombre || nombre, tipo);
    } else {
        mostrarAlertaEco('Error', res.mensaje || 'No se pudo guardar la mascota.', '⚠️');
    }
}

function cerrarBienvenidaEIrADashboard() {
    const modal = document.getElementById('modal-bienvenida');
    if (modal) modal.style.display = 'none';
    cargarDashboard();
}

// CRUDs en Dashboard
function editarNombreMascota() {
    const modal = document.getElementById('modal-editar-nombre');
    const input = document.getElementById('input-nuevo-nombre-mascota');
    const contador = document.getElementById('contador-letras-nombre');
    const errorBox = document.getElementById('error-inline-nombre');
    const btnCancelar = document.getElementById('btn-cancelar-nombre');
    const btnGuardar = document.getElementById('btn-guardar-nombre');

    const actual = (document.getElementById('dash-mascota-nombre')?.textContent || '').trim();

    input.value = actual;
    contador.textContent = `${actual.length} / 18`;
    errorBox.style.display = 'none';
    modal.style.display = 'flex';

    setTimeout(() => {
        input.focus();
        input.select();
    }, 50);

    const cerrarModal = () => {
        modal.style.display = 'none';
    };

    input.oninput = () => {
        contador.textContent = `${input.value.length} / 18`;
        errorBox.style.display = 'none';
    };

    const guardarCambio = async () => {
        const nuevo = input.value.trim();
        if (!nuevo || nuevo === actual) {
            cerrarModal();
            return;
        }

        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando...';

        const val = await esNombreValido(nuevo);
        if (!val.valido) {
            errorBox.textContent = val.mensaje;
            errorBox.style.display = 'block';
            btnGuardar.disabled = false;
            btnGuardar.textContent = 'Guardar';
            return;
        }

        const res = await apiActualizarMascota(usuarioActualId, nuevo);
        btnGuardar.disabled = false;
        btnGuardar.textContent = 'Guardar';

        if (res.ok) {
            cerrarModal();
            mostrarAlertaEco('¡Actualizado!', res.mensaje, '✏️', () => cargarDashboard());
        } else {
            errorBox.textContent = res.mensaje;
            errorBox.style.display = 'block';
        }
    };

    btnCancelar.onclick = cerrarModal;
    btnGuardar.onclick = guardarCambio;

    modal.onclick = (e) => {
        if (e.target === modal) cerrarModal();
    };

    input.onkeydown = (e) => {
        if (e.key === 'Enter') guardarCambio();
        if (e.key === 'Escape') cerrarModal();
    };
}

async function liberarMascota() {
    if (!confirm('¿Deseas liberar tu mascota actual para adoptar otra especie?')) return;
    const res = await apiReiniciarMascota(usuarioActualId);
    if (res.ok) {
        mostrarAlertaEco('Mascota liberada', res.mensaje, '🌿', () => mostrarPantalla('pantalla-seleccion'));
    } else {
        mostrarAlertaEco('Error', res.mensaje, '⚠️');
    }
}

async function editarRegistroHistorial(accionId, descActual) {
    const nuevaDesc = prompt('Editar descripción del hábito registrado:', descActual);
    if (!nuevaDesc || nuevaDesc.trim() === descActual) return;

    const res = await apiEditarAccionVerde(usuarioActualId, accionId, nuevaDesc.trim());
    if (res.ok) {
        cargarDashboard();
    } else {
        mostrarAlertaEco('Error', res.mensaje, '⚠️');
    }
}

async function eliminarRegistroHistorial(accionId) {
    if (!confirm('¿Eliminar este registro del historial?')) return;
    const res = await apiEliminarAccionVerde(usuarioActualId, accionId);
    if (res.ok) {
        cargarDashboard();
    } else {
        mostrarAlertaEco('Error', res.mensaje, '⚠️');
    }
}

async function eliminarMiCuenta() {
    if (!confirm('⚠️ ¿Estás seguro de eliminar tu cuenta permanentemente? Esta acción no se puede deshacer.')) return;
    const res = await apiEliminarCuenta(usuarioActualId);
    if (res.ok) {
        alert('Tu cuenta ha sido eliminada.');
        cerrarSesion();
    } else {
        mostrarAlertaEco('Error', res.mensaje, '⚠️');
    }
}

// Cargar Dashboard
async function cargarDashboard() {
    usuarioActualId = localStorage.getItem('usuarioActualId');
    if (!usuarioActualId) {
        mostrarPantalla('pantalla-auth');
        return;
    }

    const res = await apiObtenerUsuario(usuarioActualId);
    if (!res.ok || !res.usuario) {
        cerrarSesion();
        return;
    }

    const usuario = res.usuario;
    if (!usuario.mascota || !usuario.mascota.tipo) {
        mostrarPantalla('pantalla-seleccion');
        return;
    }

    const mascota = usuario.mascota;
    const tipo = mascota.tipo;

    document.getElementById('dash-usuario-correo').textContent = usuario.correo;
    const correosAdminFrontend = ['delacruzgonzaleza34@gmail.com'];
    const esAdmin = usuario.rol === 'admin' || correosAdminFrontend.includes(usuario.correo.toLowerCase());
    const btnAdmin = document.getElementById('btn-abrir-admin');
    if (btnAdmin) btnAdmin.style.display = esAdmin ? 'inline-block' : 'none';

    document.getElementById('dash-eco-puntos').textContent = `🪙 ${usuario.ecoPuntos || 0} Pts`;
    const arcadePuntos = document.getElementById('arcade-puntos');
    if (arcadePuntos) arcadePuntos.textContent = `🪙 ${usuario.ecoPuntos || 0} Pts`;
    const retosPuntos = document.getElementById('retos-puntos');
    if (retosPuntos) retosPuntos.textContent = `🪙 ${usuario.ecoPuntos || 0} Pts`;

    document.getElementById('dash-mascota-nombre').textContent = mascota.nombre || 'Mi Mascota';
    document.getElementById('dash-mascota-habitat').textContent = HABITATS_MASCOTAS[tipo] || 'Hábitat natural';
    document.getElementById('dash-mascota-nivel').textContent = `Nivel ${mascota.nivel || 1}`;
    document.getElementById('dash-hp-texto').textContent = `${mascota.vida} / 200`;

    const imgMascota = document.getElementById('dash-mascota-img');
    imgMascota.src = IMAGENES_MASCOTAS[tipo];
    imgMascota.setAttribute('data-mascota', tipo);

    // Verificar si el ajolote murió (0 HP) o está triste (< 80 HP)
    const ajoloteMuerto = (tipo === 'ajolote' && mascota.vida <= 0);

    if (ajoloteMuerto) {
        iniciarAnimacionMuerto();
    } else {
        detenerAnimacionMuerto();
        if (tipo === 'ajolote' && mascota.vida < 80) {
            iniciarAnimacionTriste();
        } else {
            detenerAnimacionTriste();
        }
    }

    const porcentajeHp = Math.min(100, Math.max(0, (mascota.vida / 200) * 100));
    const barra = document.getElementById('dash-hp-barra');
    barra.style.width = `${porcentajeHp}%`;
    barra.style.background = ajoloteMuerto ? '#64748b' : (porcentajeHp < 30 ? '#C62828' : '#26C6B8');

    const elemEstado = document.getElementById('dash-mascota-estado');
    if (ajoloteMuerto) {
        elemEstado.textContent = '🕊️ Tu ajolote ha fallecido (0 HP). Ya no puede recuperarse.';
        elemEstado.style.color = '#dc2626';
    } else {
        elemEstado.style.color = '';
        if (porcentajeHp >= 80) elemEstado.textContent = '✨ ¡Súper radiante y llena de energía!';
        else if (porcentajeHp >= 40) elemEstado.textContent = '🌿 Estable, sigue registrando hábitos verdes';
        else elemEstado.textContent = '🥀 ¡Salud baja! Registra un hábito verde pronto';
    }

    // Bloquear botones de acciones, tienda, arcade y retos si el ajolote murió
    // Bloquear botones SOLO dentro del dashboard si el ajolote murió
    const selectoresBloqueo = '#pantalla-dashboard .btn-tienda, #pantalla-dashboard .btn-arcade, #pantalla-dashboard .btn-retos, #pantalla-dashboard .btn-primary, #pantalla-dashboard .btn-accion, #pantalla-dashboard .btn-icon-mini';
    document.querySelectorAll(selectoresBloqueo).forEach(btn => {
        btn.disabled = ajoloteMuerto;
        btn.style.opacity = ajoloteMuerto ? '0.45' : '1';
        btn.style.pointerEvents = ajoloteMuerto ? 'none' : 'auto';
        btn.title = ajoloteMuerto ? 'Tu ajolote ha fallecido y ya no puede realizar acciones' : '';
    });

    // Estadísticas / Módulo de Reportes
    const historial = usuario.historialAcciones || [];
    const hpTotal = historial.reduce((acc, item) => acc + (Number(item.puntosHp) || 0), 0);
    document.getElementById('rep-total-acciones').textContent = historial.length;
    document.getElementById('rep-hp-ganado').textContent = `+${hpTotal}`;
    document.getElementById('rep-nivel-impacto').textContent =
        mascota.vida > 120 ? 'Impacto: Bajo' : mascota.vida > 70 ? 'Impacto: Medio' : 'Impacto: Alto';
    actualizarGraficaSemanal(historial);
    actualizarSabiasQueDiario();

    // Renderizar Historial con botones Editar y Eliminar
    const listaHistorial = document.getElementById('lista-historial');
    listaHistorial.innerHTML = '';
    if (historial.length > 0) {
        historial.forEach(item => {
            const li = document.createElement('li');
            li.className = 'historial-row';
            li.innerHTML = `
                <span>🍃 ${item.descripcion} <small>(${item.fecha})</small></span>
                <div class="historial-acciones-btns">
                    <strong>+${item.puntosHp} HP</strong>
                    ${item._id ? `
                        <button type="button" class="btn-mini-crud" onclick="editarRegistroHistorial('${item._id}', '${item.descripcion.replace(/'/g, "\\'")}')" title="Editar">✏️</button>
                        <button type="button" class="btn-mini-crud" onclick="eliminarRegistroHistorial('${item._id}')" title="Eliminar">🗑️</button>
                    ` : ''}
                </div>
            `;
            listaHistorial.appendChild(li);
        });
    } else {
        listaHistorial.innerHTML = '<li class="historial-vacio">Aún no has registrado acciones hoy 🌿</li>';
    }

    mostrarPantalla('pantalla-dashboard');
}

// Escaneo IA TensorFlow COCO-SSD
async function analizarImagenEvidencia(archivoImagen, descripcionAccion) {
    const textoEstado = document.getElementById('estado-escaneo-ia');
    if (textoEstado) textoEstado.textContent = '🤖 Escaneando imagen con IA...';

    if (!modeloCocoSsd && window.cocoSsd) {
        try { modeloCocoSsd = await cocoSsd.load({ base: 'mobilenet_v2' }); }
        catch { modeloCocoSsd = await cocoSsd.load(); }
    }
    if (!modeloCocoSsd) return { ok: true };

    return new Promise((resolve) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(archivoImagen);
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve({ ok: false, mensaje: 'No se pudo cargar la imagen seleccionada.' });
        };
        img.onload = async () => {
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, 640 / Math.max(img.width, img.height));
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(objectUrl);

            const predicciones = await modeloCocoSsd.detect(canvas);
            const esperadas = ETIQUETAS_VALIDAS[descripcionAccion] || [];
            const valida = predicciones.some(p => esperadas.includes(p.class) && p.score >= 0.25);

            if (valida) {
                if (textoEstado) textoEstado.textContent = '✅ ¡Evidencia validada!';
                resolve({ ok: true });
            } else {
                if (textoEstado) textoEstado.textContent = '❌ No se detectó la evidencia requerida.';
                resolve({ ok: false, mensaje: `La IA no detectó elementos de "${descripcionAccion}". Toma una foto más clara.` });
            }
        };
        img.src = objectUrl;
    });
}

// Eventos DOM
document.addEventListener('DOMContentLoaded', () => {
    const btnComenzar = document.getElementById('btn-comenzar-aventura');
    if (btnComenzar) btnComenzar.onclick = comenzarAventura;

    const formAuth = document.getElementById('form-auth');
    if (formAuth) {
        formAuth.addEventListener('submit', async (e) => {
            e.preventDefault();
            const correo = document.getElementById('correo').value.trim();
            const password = document.getElementById('password').value.trim();
            const repetirPassword = document.getElementById('repetir-password')?.value.trim();
            const divMensaje = document.getElementById('auth-mensaje');

            if (modoAuth === 'registro') {
                // 1. Validación inteligente de correo (Frontend)
                const analisis = analizarCorreoInteligente(correo);
                if (!analisis.valido) {
                    const inputCorreo = document.getElementById('correo');
                    if (analisis.sugerencia && confirm(`${analisis.mensaje}\n\nPulsa Aceptar para corregirlo automáticamente.`)) {
                        if (inputCorreo) inputCorreo.value = analisis.sugerencia;
                        divMensaje.style.color = '#22A06B';
                        divMensaje.textContent = `✅ Correo corregido a ${analisis.sugerencia}. Pulsa Crear Cuenta nuevamente.`;
                    } else {
                        divMensaje.style.color = '#C62828';
                        divMensaje.textContent = `⚠️ ${analisis.mensaje}`;
                        mostrarAlertaEco('Revisa tu correo', analisis.mensaje, '⚠️');
                        if (inputCorreo) {
                            inputCorreo.value = '';
                            inputCorreo.focus();
                        }
                    }
                    return;
                }

                // 2. Validación de coincidencia de contraseñas
                if (password !== repetirPassword) {
                    divMensaje.style.color = '#C62828';
                    divMensaje.textContent = '⚠️ Las contraseñas no coinciden.';

                    const inputRepetir = document.getElementById('repetir-password');
                    if (inputRepetir) {
                        inputRepetir.value = '';
                        inputRepetir.focus();
                    }
                    return;
                }

                divMensaje.style.color = '#263238';
                divMensaje.textContent = 'Procesando registro...';
                const res = await apiRegistrarUsuario(correo, password, repetirPassword);
                if (res.ok && res.requiereVerificacion) {
                    correoPendienteVerificar = res.correo;
                    localStorage.setItem('correoPendienteVerificar', res.correo);
                    divMensaje.style.color = '#188558';
                    divMensaje.textContent = res.mensaje;
                    setTimeout(() => mostrarPantalla('pantalla-verificacion'), 900);
                } else {
                    divMensaje.style.color = '#C62828';
                    divMensaje.textContent = `⚠️ ${res.mensaje || 'Error al registrar'}`;
                    mostrarAlertaEco('Revisa tus datos', res.mensaje || 'Verifica tu correo electrónico.', '⚠️');

                    // Si el servidor rechazó el correo (DNS MX, temporal o ya registrado), limpia el campo
                    const msgError = (res.mensaje || '').toLowerCase();
                    if (msgError.includes('correo') || msgError.includes('dominio') || msgError.includes('buzón') || msgError.includes('registrado')) {
                        const inputCorreo = document.getElementById('correo');
                        if (inputCorreo) {
                            inputCorreo.value = '';
                            inputCorreo.focus();
                        }
                    }
                }
            } else {
                divMensaje.style.color = '#263238';
                divMensaje.textContent = 'Verificando credenciales...';
                const res = await apiIniciarSesion(correo, password);
                if (res.ok && res.usuarioId) {
                    usuarioActualId = res.usuarioId;
                    localStorage.setItem('usuarioActualId', res.usuarioId);
                    if (res.token) localStorage.setItem('ecotchiToken', res.token);
                    cargarDashboard();
                } else {
                    divMensaje.style.color = '#C62828';
                    divMensaje.textContent = `⚠️ ${res.mensaje || 'Datos incorrectos'}`;
                }
            }
        });
    }

    const formVerificacion = document.getElementById('form-verificacion');
    if (formVerificacion) {
        formVerificacion.addEventListener('submit', async (e) => {
            e.preventDefault();
            const codigo = document.getElementById('codigo-input').value.trim();
            const divMensaje = document.getElementById('verif-mensaje');
            const res = await apiVerificarCodigo(correoPendienteVerificar, codigo);
            if (res.ok && res.usuarioId) {
                usuarioActualId = res.usuarioId;
                localStorage.setItem('usuarioActualId', res.usuarioId);
                if (res.token) localStorage.setItem('ecotchiToken', res.token);
                mostrarPantalla('pantalla-seleccion');
            } else {
                divMensaje.style.color = '#C62828';
                divMensaje.textContent = `⚠️ ${res.mensaje || 'Código incorrecto'}`;
            }
        });
    }

    const formAccionVerde = document.getElementById('form-accion-verde');
    if (formAccionVerde) {
        formAccionVerde.addEventListener('submit', async (e) => {
            e.preventDefault();
            const [puntos, descripcion] = document.getElementById('select-accion').value.split('|');
            const inputFoto = document.getElementById('input-foto-evidencia');
            const btnSubmit = document.getElementById('btn-submit-accion');

            btnSubmit.disabled = true;
            btnSubmit.textContent = 'Analizando...';

            if (inputFoto && inputFoto.files[0]) {
                const ia = await analizarImagenEvidencia(inputFoto.files[0], descripcion);
                if (!ia.ok) {
                    btnSubmit.disabled = false;
                    btnSubmit.textContent = 'Registrar ✨';
                    mostrarAlertaEco('Evidencia No Válida', ia.mensaje, '🤖');
                    return;
                }
            }

            btnSubmit.textContent = 'Guardando...';
            const res = await apiRegistrarAccionVerde(usuarioActualId, parseInt(puntos, 10), descripcion);
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Registrar ✨';

            if (res.ok) {
                cerrarModalAccion();
                formAccionVerde.reset();
                document.getElementById('estado-escaneo-ia').textContent = '';
                mostrarAlertaEco('¡Hábito Registrado!', res.mensaje, '✨', () => cargarDashboard());
            } else {
                mostrarAlertaEco('Aviso', res.mensaje || 'Error al registrar la acción.', '⚠️');
            }
        });
    }
});

const DOMINIOS_BASE = [
    'gmail.com', 'hotmail.com', 'outlook.com', 'live.com',
    'live.com.mx', 'yahoo.com', 'yahoo.com.mx', 'icloud.com', 'cetis26.edu.mx'
];

// Algoritmo de Distancia de Levenshtein (mide similitud léxica entre dos textos)
function calcularDistanciaLevenshtein(a, b) {
    const matriz = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) matriz[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const costo = a[i - 1] === b[j - 1] ? 0 : 1;
            matriz[i][j] = Math.min(
                matriz[i - 1][j] + 1,      // eliminación
                matriz[i][j - 1] + 1,      // inserción
                matriz[i - 1][j - 1] + costo // sustitución
            );
        }
    }
    return matriz[a.length][b.length];
}

// Detecta "teclazos" o cadenas sin sentido (ej. "asdfghj", "zzzzz", "xkcdjkl")
function esUsuarioAleatorio(nombreUsuario) {
    const limpio = nombreUsuario.replace(/[._-]/g, '').toLowerCase();
    if (limpio.length < 3) return true;

    // 1. Letra repetida 4+ veces seguidas (ej. "aaaa12")
    if (/(.)\1{3,}/.test(limpio)) return true;

    // 2. Patrones de teclado o palabras de relleno
    const patronesTeclado = ['qwerty', 'asdfg', 'zxcvb', '12345', '09876', 'qazwsx', 'test', 'prueba', 'usuario', 'correo'];
    if (patronesTeclado.some(patron => limpio.includes(patron))) return true;

    const soloLetras = limpio.replace(/[0-9]/g, '');

    // 3. Sin vocales reales (a, e, i, o, u) en nombres de 4+ letras
    if (soloLetras.length >= 4 && !/[aeiou]/.test(soloLetras)) return true;

    // 4. 4 o más consonantes seguidas (ej. "jhgf", "gbkm", "fjyf")
    if (/[^aeiou]{4,}/.test(soloLetras)) return true;

    return false;
}

function analizarCorreoInteligente(correo) {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!regex.test(correo)) {
        return { valido: false, mensaje: 'Formato inválido. Ejemplo: alumno@cetis26.edu.mx' };
    }

    const [usuarioParte, dominio] = correo.toLowerCase().trim().split('@');

    if (esUsuarioAleatorio(usuarioParte)) {
        return {
            valido: false,
            mensaje: 'El nombre del correo parece aleatorio o inválido. Usa tu dirección real.'
        };
    }

    // Buscar si el dominio tiene un error de escritura respecto a un dominio real
    if (!DOMINIOS_BASE.includes(dominio)) {
        let mejorSugerencia = null;
        let menorDistancia = Infinity;

        for (const real of DOMINIOS_BASE) {
            const dist = calcularDistanciaLevenshtein(dominio, real);
            const tolerancia = real.length > 10 ? 3 : 2; // Más tolerancia para dominios largos como cetis26.edu.mx
            if (dist > 0 && dist <= tolerancia && dist < menorDistancia) {
                menorDistancia = dist;
                mejorSugerencia = real;
            }
        }

        if (mejorSugerencia) {
            return {
                valido: false,
                sugerencia: `${usuarioParte}@${mejorSugerencia}`,
                mensaje: `Posible error de escritura detectado. ¿Quisiste escribir "${usuarioParte}@${mejorSugerencia}"?`
            };
        }
    }

    return { valido: true };
}
const FRAMES_AJOLOTE_TRISTE = [
    'assets/ajolote/triste/1.png',
    'assets/ajolote/triste/2.png',
    'assets/ajolote/triste/3.png',
    'assets/ajolote/triste/4.png',
    'assets/ajolote/triste/5.png'
];

let intervaloAjoloteTriste = null;

function iniciarAnimacionTriste() {
    const imgMascota = document.getElementById('dash-mascota-img');
    if (!imgMascota || intervaloAjoloteTriste) return;

    FRAMES_AJOLOTE_TRISTE.forEach(src => {
        const img = new Image();
        img.src = src;
    });

    let indice = 0;
    imgMascota.src = FRAMES_AJOLOTE_TRISTE[0];

    intervaloAjoloteTriste = setInterval(() => {
        indice++;
        if (indice >= FRAMES_AJOLOTE_TRISTE.length) {
            indice = 3; // Alterna entre 4.png y 5.png llorando
        }
        imgMascota.src = FRAMES_AJOLOTE_TRISTE[indice];
    }, 260);
}

function detenerAnimacionTriste() {
    if (intervaloAjoloteTriste) {
        clearInterval(intervaloAjoloteTriste);
        intervaloAjoloteTriste = null;
    }
}
const FRAMES_AJOLOTE_MUERTO = [
    'assets/ajolote/muerto/descarga (1).png',
    'assets/ajolote/muerto/descarga.png'
];
let intervaloAjoloteMuerto = null;
let indiceFrameMuerto = 0;

function iniciarAnimacionMuerto() {
    detenerAnimacionTriste();
    if (intervaloAjoloteMuerto) return;

    const imgMascota = document.getElementById('dash-mascota-img');
    if (imgMascota) imgMascota.src = FRAMES_AJOLOTE_MUERTO[0];

    intervaloAjoloteMuerto = setInterval(() => {
        const img = document.getElementById('dash-mascota-img');
        if (!img) return;
        indiceFrameMuerto = (indiceFrameMuerto + 1) % FRAMES_AJOLOTE_MUERTO.length;
        img.src = FRAMES_AJOLOTE_MUERTO[indiceFrameMuerto];
    }, 550);
}

function detenerAnimacionMuerto() {
    if (intervaloAjoloteMuerto) {
        clearInterval(intervaloAjoloteMuerto);
        intervaloAjoloteMuerto = null;
        indiceFrameMuerto = 0;
    }
}
let intervaloComerAjolote = null;
let estaComiendo = false;

function reproducirAnimacionComidaAjolote(alTerminar) {
    const imgMascota = document.getElementById('dash-mascota-img') || document.querySelector('.mascota-sprite img');
    if (!imgMascota) return;

    // Detener cualquier animación previa (como la de triste)
    if (typeof detenerAnimacionTriste === 'function') detenerAnimacionTriste();
    if (intervaloComerAjolote) clearInterval(intervaloComerAjolote);

    estaComiendo = true;
    let frame = 1;
    const totalFrames = 22;

    imgMascota.src = `./assets/ajolote/comiendo/${frame}.png`;

    intervaloComerAjolote = setInterval(() => {
        frame++;
        if (frame <= totalFrames) {
            imgMascota.src = `./assets/ajolote/comiendo/${frame}.png`;
        } else {
            clearInterval(intervaloComerAjolote);
            intervaloComerAjolote = null;
            estaComiendo = false;
            if (typeof alTerminar === 'function') alTerminar();
        }
    }, 90); // 90 ms por frame (~2 segundos en total)
}

let datosUsuariosAdmin = [];
let datosFiltradosAdmin = [];

async function abrirPanelAdmin() {
    const res = await apiObtenerReporteAdmin(usuarioActualId);
    if (!res.ok) {
        mostrarAlertaEco('Acceso denegado', res.mensaje || 'No tienes permisos de administrador.', '🔒');
        return;
    }

    datosUsuariosAdmin = res.usuarios || [];
    
    // Calcular métricas globales
    const totalUsuarios = datosUsuariosAdmin.length;
    const totalHabitos = datosUsuariosAdmin.reduce((acc, u) => acc + (u.historialAcciones?.length || 0), 0);
    const conMascota = datosUsuariosAdmin.filter(u => u.mascota && u.mascota.tipo);
    const promedioSalud = conMascota.length > 0
        ? Math.round(conMascota.reduce((acc, u) => acc + (u.mascota.vida || 0), 0) / conMascota.length)
        : 0;

    document.getElementById('admin-stat-usuarios').textContent = totalUsuarios;
    document.getElementById('admin-stat-habitos').textContent = totalHabitos;
    document.getElementById('admin-stat-salud').textContent = `${promedioSalud} HP`;

    document.getElementById('admin-buscador').value = '';
    document.getElementById('admin-filtro-especie').value = 'todos';

    filtrarTablaAdmin();
    mostrarPantalla('pantalla-admin');
}

function filtrarTablaAdmin() {
    const texto = (document.getElementById('admin-buscador').value || '').toLowerCase().trim();
    const filtro = document.getElementById('admin-filtro-especie').value;

    datosFiltradosAdmin = datosUsuariosAdmin.filter(u => {
        const correo = (u.correo || '').toLowerCase();
        const nombreMascota = (u.mascota?.nombre || '').toLowerCase();
        const especie = u.mascota?.tipo || '';
        const vida = u.mascota?.vida ?? 0;

        const coincideTexto = !texto || correo.includes(texto) || nombreMascota.includes(texto);
        if (!coincideTexto) return false;

        if (filtro === 'todos') return true;
        if (filtro === 'sin_mascota') return !especie;
        if (filtro === 'salud_baja') return especie && vida < 80;
        return especie === filtro;
    });

    renderizarTablaAdmin(datosFiltradosAdmin);
}

function renderizarTablaAdmin(lista) {
    const tbody = document.getElementById('admin-tabla-cuerpo');
    if (!lista.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="padding: 16px; text-align: center; color: #64748b;">No se encontraron registros con ese filtro.</td></tr>';
        return;
    }

    tbody.innerHTML = lista.map(u => {
        const m = u.mascota || {};
        const vida = m.tipo ? `${m.vida} / 200` : '-';
        const colorVida = m.vida < 80 ? 'color: #dc2626; font-weight: 700;' : 'color: #15803d; font-weight: 700;';
        return `
            <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 10px 12px;">${u.correo}</td>
                <td style="padding: 10px 12px; font-weight: 600;">${m.nombre || '—'}</td>
                <td style="padding: 10px 12px; text-transform: capitalize;">${m.tipo || 'Sin adoptar'}</td>
                <td style="padding: 10px 12px;">${m.tipo ? `Nivel ${m.nivel || 1}` : '-'}</td>
                <td style="padding: 10px 12px; ${m.tipo ? colorVida : ''}">${vida}</td>
                <td style="padding: 10px 12px;">🪙 ${u.ecoPuntos || 0}</td>
                <td style="padding: 10px 12px;">${u.historialAcciones?.length || 0}</td>
            </tr>
        `;
    }).join('');
}

function exportarPDFAdmin() {
    if (!datosFiltradosAdmin.length) {
        mostrarAlertaEco('Sin datos', 'No hay registros en la tabla para exportar.', '⚠️');
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    const totalUsuarios = datosFiltradosAdmin.length;
    const totalHabitos = datosFiltradosAdmin.reduce((acc, u) => acc + (u.historialAcciones?.length || 0), 0);
    const conMascota = datosFiltradosAdmin.filter(u => u.mascota && u.mascota.tipo);
    const promedioSalud = conMascota.length > 0
        ? Math.round(conMascota.reduce((acc, u) => acc + (u.mascota.vida || 0), 0) / conMascota.length)
        : 0;

    const fechaActual = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
    const filtroSelect = document.getElementById('admin-filtro-especie');
    const textoFiltro = filtroSelect ? filtroSelect.options[filtroSelect.selectedIndex].text : 'Todos';

    // Encabezado verde institucional
    doc.setFillColor(22, 101, 52);
    doc.rect(0, 0, 297, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('ECOTCHi - Reporte Oficial de Administracion', 14, 11);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`CETis No. 026 | Emitido: ${fechaActual} | Filtro: ${textoFiltro}`, 14, 18);

    // Resumen de métricas
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(
        `Usuarios en reporte: ${totalUsuarios}    |    Habitos totales: ${totalHabitos}    |    Promedio de salud: ${promedioSalud} HP`,
        14,
        33
    );

    // Filas de la tabla
    const columnas = ['#', 'Correo Electronico', 'Mascota', 'Especie', 'Nivel', 'Salud (HP)', 'Eco-Puntos', 'Habitos'];
    const filas = datosFiltradosAdmin.map((u, idx) => {
        const m = u.mascota || {};
        const especie = m.tipo ? m.tipo.charAt(0).toUpperCase() + m.tipo.slice(1) : 'Sin adoptar';
        return [
            idx + 1,
            u.correo,
            m.nombre || '—',
            especie,
            m.tipo ? `Nivel ${m.nivel || 1}` : '—',
            m.tipo ? `${m.vida} / 200 HP` : '—',
            `${u.ecoPuntos || 0} Pts`,
            u.historialAcciones?.length || 0
        ];
    });

    doc.autoTable({
        startY: 39,
        head: [columnas],
        body: filas,
        theme: 'grid',
        headStyles: { fillColor: [21, 128, 61], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { fontSize: 9.5, cellPadding: 3 }
    });

    doc.save(`Reporte_ECOTCHi_${new Date().toISOString().slice(0, 10)}.pdf`);
}
function imprimirReporteAdmin() {
    if (!datosFiltradosAdmin.length) {
        mostrarAlertaEco('Sin datos', 'No hay registros en la tabla para imprimir.', '⚠️');
        return;
    }

    const totalUsuarios = datosFiltradosAdmin.length;
    const totalHabitos = datosFiltradosAdmin.reduce((acc, u) => acc + (u.historialAcciones?.length || 0), 0);
    const conMascota = datosFiltradosAdmin.filter(u => u.mascota && u.mascota.tipo);
    const promedioSalud = conMascota.length > 0
        ? Math.round(conMascota.reduce((acc, u) => acc + (u.mascota.vida || 0), 0) / conMascota.length)
        : 0;

    const fechaActual = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
    const filtroSelect = document.getElementById('admin-filtro-especie');
    const textoFiltro = filtroSelect ? filtroSelect.options[filtroSelect.selectedIndex].text : 'Todos';

    const filasHTML = datosFiltradosAdmin.map((u, idx) => {
        const m = u.mascota || {};
        const especie = m.tipo ? m.tipo.charAt(0).toUpperCase() + m.tipo.slice(1) : 'Sin adoptar';
        const nivel = m.tipo ? `Nivel ${m.nivel || 1}` : '—';
        const vida = m.tipo ? `${m.vida} / 200 HP` : '—';
        const colorVida = m.tipo && m.vida < 80 ? '#dc2626' : '#15803d';

        return `
            <tr>
                <td>${idx + 1}</td>
                <td>${u.correo}</td>
                <td><strong>${m.nombre || '—'}</strong></td>
                <td>${especie}</td>
                <td>${nivel}</td>
                <td style="color: ${m.tipo ? colorVida : '#64748b'}; font-weight: 700;">${vida}</td>
                <td>${u.ecoPuntos || 0} Pts</td>
                <td style="text-align: center;">${u.historialAcciones?.length || 0}</td>
            </tr>
        `;
    }).join('');

    const ventanaImpresion = window.open('', '_blank', 'width=950,height=700');
    ventanaImpresion.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Reporte Oficial ECOTCHi - ${new Date().toISOString().slice(0, 10)}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 32px; }
                .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #15803d; padding-bottom: 14px; margin-bottom: 20px; }
                .header h1 { margin: 0; color: #166534; font-size: 22px; }
                .header p { margin: 4px 0 0; color: #475569; font-size: 13px; }
                .meta { text-align: right; font-size: 12px; color: #475569; }
                .resumen { display: flex; gap: 14px; margin-bottom: 20px; }
                .kpi { flex: 1; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; text-align: center; background: #f8fafc; }
                .kpi strong { display: block; font-size: 20px; color: #15803d; }
                .kpi span { font-size: 12px; color: #475569; }
                table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
                th { background: #166534; color: #ffffff; padding: 10px 8px; text-align: left; }
                td { padding: 9px 8px; border-bottom: 1px solid #e2e8f0; }
                tr:nth-child(even) { background: #f8fafc; }
                .footer { margin-top: 28px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px; }
                @media print {
                    body { margin: 15px; }
                    th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                }
            </style>
        </head>
        <body>
            <div class="header">
                <div>
                    <h1>🌱 ECOTCHi — Reporte General del Sistema</h1>
                    <p>Construye Aplicaciones Web • CETis No. 026</p>
                </div>
                <div class="meta">
                    <div><strong>Fecha de emisión:</strong> ${fechaActual}</div>
                    <div><strong>Filtro aplicado:</strong> ${textoFiltro}</div>
                </div>
            </div>

            <div class="resumen">
                <div class="kpi"><strong>${totalUsuarios}</strong><span>Usuarios en reporte</span></div>
                <div class="kpi"><strong>${totalHabitos}</strong><span>Hábitos ecológicos</span></div>
                <div class="kpi"><strong>${promedioSalud} HP</strong><span>Promedio de salud</span></div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Correo Electrónico</th>
                        <th>Mascota</th>
                        <th>Especie</th>
                        <th>Nivel</th>
                        <th>Salud (HP)</th>
                        <th>Eco-Puntos</th>
                        <th style="text-align: center;">Hábitos</th>
                    </tr>
                </thead>
                <tbody>
                    ${filasHTML}
                </tbody>
            </table>

            <div class="footer">
                Documento generado automáticamente desde el Panel de Administración de ECOTCHi.
            </div>
        </body>
        </html>
    `);
    ventanaImpresion.document.close();
    ventanaImpresion.focus();
    setTimeout(() => {
        ventanaImpresion.print();
        ventanaImpresion.close();
    }, 300);
}
// Exponer funciones globales
Object.assign(window, {
    alternarVisibilidadPassword, mostrarPantalla, comenzarAventura, abrirTutorial, cerrarTutorial,
    abrirModalAccion, cerrarModalAccion, abrirTienda, cerrarTienda,
    comprarAlimentoItem, cambiarTabAuth, cerrarSesion, seleccionarMascota,
    continuarACuestionario, validarCuestionario, cerrarBienvenidaEIrADashboard,
    editarNombreMascota, liberarMascota, editarRegistroHistorial,
    eliminarRegistroHistorial, eliminarMiCuenta, cargarDashboard, cerrarNotificacion,
    volverACorregirCorreo
});
