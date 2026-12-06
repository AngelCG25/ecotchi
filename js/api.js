const API_URL = '/api';

function obtenerHeadersAuth() {
    const token = localStorage.getItem('ecotchiToken') || '';
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
}

async function apiFetch(ruta, opciones = {}) {
    try {
        const respuesta = await fetch(`${API_URL}${ruta}`, {
            ...opciones,
            headers: {
                ...obtenerHeadersAuth(),
                ...(opciones.headers || {})
            }
        });
        const datos = await respuesta.json();
        return { ok: respuesta.ok && datos.ok !== false, status: respuesta.status, ...datos };
    } catch (error) {
        console.error(`Error API (${ruta}):`, error);
        return { ok: false, mensaje: 'Error al conectar con el servidor.' };
    }
}

// 1. Autenticación
const apiRegistrarUsuario = (correo, password, confirmarPassword) =>
    apiFetch('/registro', { method: 'POST', body: JSON.stringify({ correo, password, confirmarPassword }) });

const apiVerificarCodigo = (correo, codigo) =>
    apiFetch('/verificar', { method: 'POST', body: JSON.stringify({ correo, codigo }) });

const apiIniciarSesion = (correo, password) =>
    apiFetch('/login', { method: 'POST', body: JSON.stringify({ correo, password }) });

// 2. Usuario (Read & Delete)
const apiObtenerUsuario = (usuarioId) =>
    apiFetch(`/usuario/${usuarioId}`);

const apiEliminarCuenta = (usuarioId) =>
    apiFetch(`/usuario/${usuarioId}`, { method: 'DELETE' });

// 3. Mascota (Create, Update, Delete)
const apiGuardarMascotaCuestionario = (usuarioId, tipoMascota, nombreMascota, respuestas, vida) =>
    apiFetch('/mascota/cuestionario', {
        method: 'POST',
        body: JSON.stringify({ usuarioId, tipoMascota, nombreMascota, respuestas, vida })
    });

const apiActualizarMascota = (usuarioId, nombre) =>
    apiFetch('/mascota', { method: 'PUT', body: JSON.stringify({ usuarioId, nombre }) });

const apiReiniciarMascota = (usuarioId) =>
    apiFetch(`/mascota/${usuarioId}`, { method: 'DELETE' });

// 4. Acciones Verdes, Tienda y Mini-juegos (Create, Update, Delete)
const apiRegistrarAccionVerde = (usuarioId, puntosHp, descripcion) =>
    apiFetch('/accion-verde', { method: 'POST', body: JSON.stringify({ usuarioId, puntosHp, descripcion }) });

const apiEditarAccionVerde = (usuarioId, accionId, descripcion) =>
    apiFetch(`/accion-verde/${usuarioId}/${accionId}`, { method: 'PUT', body: JSON.stringify({ descripcion }) });

const apiEliminarAccionVerde = (usuarioId, accionId) =>
    apiFetch(`/accion-verde/${usuarioId}/${accionId}`, { method: 'DELETE' });

const apiComprarAlimento = (usuarioId, itemKey) =>
    apiFetch('/mascota/comprar-alimento', { method: 'POST', body: JSON.stringify({ usuarioId, itemKey }) });

const apiGuardarPuntosJuego = (usuarioId, puntosGanados) =>
    apiFetch('/juego/recompensa', { method: 'POST', body: JSON.stringify({ usuarioId, puntosGanados }) });

const apiReclamarReto = (usuarioId, retoId) =>
    apiFetch('/retos/reclamar', { method: 'POST', body: JSON.stringify({ usuarioId, retoId }) });

const apiObtenerComunidad = (usuarioId) =>
    apiFetch(`/comunidad/${usuarioId}`);

async function apiObtenerReporteAdmin(adminId) {
    try {
        const res = await fetch(`/api/admin/reportes?adminId=${encodeURIComponent(adminId)}`);
        return await res.json();
    } catch (error) {
        return { ok: false, mensaje: 'Error de conexión con el servidor' };
    }
}