const crypto = require('crypto');
const dns = require('dns').promises;
const User = require('../models/User');

const CORREO_BREVO = process.env.BREVO_SENDER || 'changogepete@gmail.com';
const API_KEY_BREVO = process.env.BREVO_API_KEY || '';
const TOKEN_SECRET = process.env.JWT_SECRET || 'ecotchi_secreto_seguro_2026';

// === SEGURIDAD: HASH DE CONTRASEÑAS Y TOKENS DE SESIÓN ===
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verificarPassword(passwordPlano, passwordGuardado) {
    if (!passwordGuardado || !passwordGuardado.includes(':')) {
        return passwordPlano === passwordGuardado;
    }
    const [salt, hashOriginal] = passwordGuardado.split(':');
    const hashComparar = crypto.scryptSync(passwordPlano, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hashOriginal, 'hex'), Buffer.from(hashComparar, 'hex'));
}

function generarToken(usuarioId) {
    const payload = Buffer.from(JSON.stringify({
        id: String(usuarioId),
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })).toString('base64url');
    const firma = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    return `${payload}.${firma}`;
}

function verificarTokenMiddleware(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
        return res.status(401).json({ ok: false, mensaje: 'Acceso denegado. Inicia sesión para continuar.' });
    }

    const [payload, firma] = token.split('.');
    const firmaEsperada = crypto.createHmac('sha256', TOKEN_SECRET).update(payload || '').digest('base64url');

    if (!payload || firma !== firmaEsperada) {
        return res.status(401).json({ ok: false, mensaje: 'Token de sesión inválido.' });
    }

    try {
        const datos = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (Date.now() > datos.exp) {
            return res.status(401).json({ ok: false, mensaje: 'Tu sesión ha expirado.' });
        }
        req.usuarioAutenticadoId = datos.id;
        next();
    } catch {
        return res.status(401).json({ ok: false, mensaje: 'Error al validar la sesión.' });
    }
}

exports.verificarTokenMiddleware = verificarTokenMiddleware;

const generarCodigo = () => Math.floor(100000 + Math.random() * 900000).toString();

async function enviarCorreoBrevo(destinoCorreo, codigo) {
    if (!API_KEY_BREVO) {
        throw new Error('BREVO_API_KEY no configurada en .env');
    }

    const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'accept': 'application/json',
            'api-key': API_KEY_BREVO,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            sender: { name: 'ECOTCHi 🌱', email: CORREO_BREVO },
            to: [{ email: destinoCorreo }],
            subject: 'Tu código de verificación - ECOTCHi',
            htmlContent: `
                <div style="font-family: Arial, sans-serif; text-align: center; padding: 24px; background-color: #F7F8F2; border-radius: 16px; border: 2px solid #22A06B;">
                    <h2 style="color: #22A06B;">¡Bienvenido a ECOTCHi! 🌱</h2>
                    <p style="color: #263238;">Cuida de tu mascota. Cuida de tu planeta.</p>
                    <p style="color: #263238;">Usa el siguiente código de 6 dígitos para confirmar tu cuenta:</p>
                    <h1 style="font-size: 36px; color: #188558; letter-spacing: 8px; background: #ffffff; display: inline-block; padding: 12px 24px; border-radius: 12px; border: 2px dashed #26C6B8; margin: 15px 0;">${codigo}</h1>
                    <p style="color: #263238; font-size: 13px;">Este código es válido durante 15 minutos.</p>
                </div>
            `
        })
    });

    if (!respuesta.ok) {
        const errorDetalle = await respuesta.text();
        throw new Error(`Brevo API Error (${respuesta.status}): ${errorDetalle}`);
    }
    return true;
}

// ============================================================================
// MÓDULO 1: USUARIOS Y AUTENTICACIÓN (CRUD + SEGURIDAD)
// ============================================================================
const DOMINIOS_BASE_SERVER = [
    'gmail.com', 'hotmail.com', 'outlook.com', 'live.com',
    'live.com.mx', 'yahoo.com', 'yahoo.com.mx', 'icloud.com', 'cetis26.edu.mx'
];

const DOMINIOS_INVALIDOS_ESPECIFICOS = {
    'gmail.com.mx': 'gmail.com'
};

const DOMINIOS_TEMPORALES = new Set([
    'mailinator.com', 'yopmail.com', 'tempmail.com',
    '10minutemail.com', 'guerrillamail.com', 'sharklasers.com', 'trashmail.com'
]);

function distanciaLevenshteinServer(a, b) {
    const matriz = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) matriz[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const costo = a[i - 1] === b[j - 1] ? 0 : 1;
            matriz[i][j] = Math.min(
                matriz[i - 1][j] + 1,
                matriz[i][j - 1] + 1,
                matriz[i - 1][j - 1] + costo
            );
        }
    }
    return matriz[a.length][b.length];
}

async function validarCorreoExistente(correo) {
    const regexCorreo = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!regexCorreo.test(correo)) {
        return { valido: false, mensaje: 'El formato del correo electrónico no es válido (ej. alumno@cetis26.edu.mx).' };
    }

    const [usuarioParte, dominio] = correo.toLowerCase().split('@');
    const limpio = usuarioParte.replace(/[._-]/g, '');
    const soloLetras = limpio.replace(/[0-9]/g, '');

    if (
        limpio.length < 3 ||
        /(.)\1{3,}/.test(limpio) ||
        ['qwerty', 'asdfg', 'zxcvb', '12345', '09876', 'test', 'prueba', 'usuario', 'correo'].some(p => limpio.includes(p)) ||
        (soloLetras.length >= 4 && !/[aeiou]/.test(soloLetras)) ||
        /[^aeiou]{4,}/.test(soloLetras)
    ) {
        return {
            valido: false,
            mensaje: 'El nombre del correo parece aleatorio o inventado. Usa tu dirección real.'
        };
    }

    // 2. Bloquear correos temporales
    if (DOMINIOS_TEMPORALES.has(dominio)) {
        return {
            valido: false,
            mensaje: 'No se permiten correos temporales. Ingresa un correo personal o institucional real.'
        };
    }

    // 3. Detectar errores específicos o cualquier error de dedo mediante Levenshtein
    if (DOMINIOS_INVALIDOS_ESPECIFICOS[dominio]) {
        return {
            valido: false,
            mensaje: `El dominio "@${dominio}" no es válido. ¿Quisiste escribir "@${DOMINIOS_INVALIDOS_ESPECIFICOS[dominio]}"?`
        };
    }

    if (!DOMINIOS_BASE_SERVER.includes(dominio)) {
        for (const real of DOMINIOS_BASE_SERVER) {
            const dist = distanciaLevenshteinServer(dominio, real);
            const tolerancia = real.length > 10 ? 3 : 2;
            if (dist > 0 && dist <= tolerancia) {
                return {
                    valido: false,
                    mensaje: `El dominio "@${dominio}" tiene un error de escritura. ¿Quisiste escribir "@${real}"?`
                };
            }
        }
    }

    // 4. Verificar servidores de correo reales (DNS MX) y existencia del buzón SMTP
    try {
        const registrosMx = await dns.resolveMx(dominio);
        if (!registrosMx || registrosMx.length === 0) {
            return {
                valido: false,
                mensaje: `El dominio "@${dominio}" no cuenta con servidores de correo activos.`
            };
        }

        registrosMx.sort((a, b) => a.priority - b.priority);
        const existeBuzon = await verificarBuzonSMTP(correo, registrosMx[0].exchange);

        if (existeBuzon === false) {
            return {
                valido: false,
                mensaje: `El servidor de correo confirmó que el buzón "${correo}" no existe.`
            };
        }

} catch (err) {
        if (['ENOTFOUND', 'ENODATA', 'EBADNAME'].includes(err.code)) {
            return {
                valido: false,
                mensaje: `El correo no existe: el dominio "@${dominio}" no está registrado o no recibe correos.`
            };
        }
    }

    // 5. Verificación real del buzón mediante API externa (Abstract Email Validation)
    if (process.env.EMAIL_VALIDATION_API_KEY) {
        try {
            const urlApi = `https://emailvalidation.abstractapi.com/v1/?api_key=${process.env.EMAIL_VALIDATION_API_KEY}&email=${encodeURIComponent(correo)}`;
            const respuesta = await fetch(urlApi);
            const datos = await respuesta.json();

            // Si la API responde correctamente, evaluar entregabilidad y si es desechable
            if (datos && datos.deliverability) {
                if (datos.is_disposable_email?.value === true) {
                    return {
                        valido: false,
                        mensaje: 'No se permiten correos temporales o desechables.'
                    };
                }

                if (datos.deliverability === 'UNDELIVERABLE') {
                    return {
                        valido: false,
                        mensaje: `El buzón "${correo}" no existe o no puede recibir correos.`
                    };
                }
            }
        } catch (errorApi) {
            // Si la API externa falla o se acaban los créditos, continúa con la validación local/DNS MX
            console.warn('Fallback validación de correo:', errorApi.message);
        }
    }

    return { valido: true };
}

async function validarCorreoExistente(correo) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regex.test(correo)) {
        return { valido: false, mensaje: 'El formato del correo electrónico no es válido.' };
    }

    const apiKey = process.env.EMAIL_VALIDATION_API_KEY;
    if (!apiKey || apiKey === 'tu_api_key_de_abstract_aqui') {
        return { valido: true };
    }

    try {
        const url = `https://emailreputation.abstractapi.com/v1/?api_key=${apiKey}&email=${encodeURIComponent(correo)}`;
        const respuesta = await fetch(url);
        const datos = await respuesta.json();

        const estado = datos.email_deliverability?.status;
        const formatoValido = datos.email_deliverability?.is_format_valid;

        if (estado === 'undeliverable' || formatoValido === false) {
            return {
                valido: false,
                mensaje: 'Este correo electrónico no existe o no puede recibir mensajes.'
            };
        }

        return { valido: true };
    } catch (error) {
        console.warn('⚠️ Error consultando Abstract API:', error.message);
        return { valido: true };
    }
}

exports.registrarUsuario = async (req, res) => {
    try {
        const { correo, password, confirmarPassword } = req.body;

        if (!correo || !password) {
            return res.status(400).json({ ok: false, mensaje: 'Todos los campos son obligatorios.' });
        }

        const correoLower = correo.toLowerCase().trim();
        const validacionCorreo = await validarCorreoExistente(correoLower);
        if (!validacionCorreo.valido) {
            return res.status(400).json({ ok: false, mensaje: validacionCorreo.mensaje });
        }

        if (confirmarPassword !== undefined && password !== confirmarPassword) {
            return res.status(400).json({ ok: false, mensaje: 'Las contraseñas no coinciden.' });
        }
        if (password.length < 8) {
            return res.status(400).json({ ok: false, mensaje: 'La contraseña debe tener al menos 8 caracteres.' });
        }
        if (!/[A-Z]/.test(password)) {
            return res.status(400).json({ ok: false, mensaje: 'La contraseña debe incluir al menos una letra mayúscula.' });
        }
        if (!/[0-9]/.test(password)) {
            return res.status(400).json({ ok: false, mensaje: 'La contraseña debe incluir al menos un número.' });
        }
        if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?¡¿]/.test(password)) {
            return res.status(400).json({ ok: false, mensaje: 'La contraseña debe incluir al menos un símbolo (ej. @, #, $, !, *).' });
        }

        let usuario = await User.findOne({ correo: correoLower });

        if (usuario && usuario.esVerificado) {
            return res.status(400).json({ ok: false, mensaje: 'Este correo ya está registrado y verificado.' });
        }

        const codigo = generarCodigo();
        const codigoExpira = new Date(Date.now() + 15 * 60 * 1000);
        const passwordHasheado = hashPassword(password);

        if (!usuario) {
            usuario = new User({
                correo: correoLower,
                password: passwordHasheado,
                codigoVerificacion: codigo,
                codigoExpira,
                esVerificado: false
            });
        } else {
            usuario.password = passwordHasheado;
            usuario.codigoVerificacion = codigo;
            usuario.codigoExpira = codigoExpira;
        }

        await usuario.save();
        console.log(`\n📩 CÓDIGO PARA ${correoLower}: [ ${codigo} ]\n`);

        let correoEnviado = false;
        try {
            await enviarCorreoBrevo(correoLower, codigo);
            correoEnviado = true;
        } catch (errorCorreo) {
            console.warn('⚠️ Aviso correo Brevo:', errorCorreo.message);
        }

        return res.status(201).json({
            ok: true,
            mensaje: correoEnviado
                ? '¡Código enviado a tu correo! Revisa tu bandeja de entrada o Spam.'
                : 'Código generado. Revisa la consola del servidor si no llega el correo.',
            requiereVerificacion: true,
            correo: correoLower
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error interno en el servidor', error: error.message });
    }
};

exports.verificarCodigo = async (req, res) => {
    try {
        const { correo, codigo } = req.body;
        const correoLower = String(correo || '').toLowerCase().trim();

        const usuario = await User.findOne({ correo: correoLower });
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }
        if (usuario.codigoVerificacion !== String(codigo || '').trim()) {
            return res.status(400).json({ ok: false, mensaje: 'El código de verificación es incorrecto.' });
        }
        if (new Date() > usuario.codigoExpira) {
            return res.status(400).json({ ok: false, mensaje: 'El código ha expirado.' });
        }

        usuario.esVerificado = true;
        usuario.codigoVerificacion = null;
        usuario.codigoExpira = null;
        await usuario.save();

        const token = generarToken(usuario._id);

        return res.status(200).json({
            ok: true,
            mensaje: '¡Correo verificado exitosamente!',
            usuarioId: usuario._id,
            token
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al verificar el código', error: error.message });
    }
};

exports.iniciarSesion = async (req, res) => {
    try {
        const { correo, password } = req.body;
        const correoLower = String(correo || '').toLowerCase().trim();

        const usuario = await User.findOne({ correo: correoLower });
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'El correo no está registrado.' });
        }
        if (!verificarPassword(password, usuario.password)) {
            return res.status(401).json({ ok: false, mensaje: 'Contraseña incorrecta.' });
        }
        
        if (!usuario.esVerificado) {
        return res.status(403).json({
        ok: false,
        requiereVerificacion: true,
        correo: usuario.correo,
        mensaje: 'Tu correo aún no ha sido verificado. Revisa el código de 6 dígitos enviado a tu bandeja.'
    });
}

        if (!usuario.password.includes(':')) {
            usuario.password = hashPassword(password);
            await usuario.save();
        }

        const token = generarToken(usuario._id);

        return res.status(200).json({
            ok: true,
            mensaje: 'Inicio de sesión exitoso',
            usuarioId: usuario._id,
            token
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al iniciar sesión', error: error.message });
    }
};

exports.obtenerUsuario = async (req, res) => {
    try {
        const { id } = req.params;
        if (req.usuarioAutenticadoId && req.usuarioAutenticadoId !== id) {
            return res.status(403).json({ ok: false, mensaje: 'No autorizado para consultar este perfil.' });
        }

        const usuario = await User.findById(id).select('-password');
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        if (usuario.mascota && usuario.mascota.tipo) {
            const ahora = new Date();
            const ultimaActualizacion = usuario.mascota.ultimaActualizacion
                ? new Date(usuario.mascota.ultimaActualizacion)
                : ahora;

            const msDiferencia = ahora - ultimaActualizacion;
            const horasTranscurridas = Math.floor(msDiferencia / (1000 * 60 * 60));

            if (horasTranscurridas >= 1) {
                const hpARestar = horasTranscurridas * 2;
                usuario.mascota.vida = Math.max(0, usuario.mascota.vida - hpARestar);
                usuario.mascota.ultimaActualizacion = new Date(
                    ultimaActualizacion.getTime() + (horasTranscurridas * 1000 * 60 * 60)
                );
                await usuario.save();
            } else if (!usuario.mascota.ultimaActualizacion) {
                usuario.mascota.ultimaActualizacion = ahora;
                await usuario.save();
            }
        }

        return res.status(200).json({ ok: true, usuario });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al obtener usuario', error: error.message });
    }
};

exports.eliminarCuenta = async (req, res) => {
    try {
        const { id } = req.params;
        if (req.usuarioAutenticadoId !== id) {
            return res.status(403).json({ ok: false, mensaje: 'No autorizado para eliminar esta cuenta.' });
        }

        const eliminado = await User.findByIdAndDelete(id);
        if (!eliminado) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        return res.status(200).json({ ok: true, mensaje: 'Cuenta eliminada permanentemente.' });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al eliminar la cuenta', error: error.message });
    }
};

// ============================================================================
// MÓDULO 2: MASCOTA VIRTUAL (CRUD COMPLETO)
// ============================================================================

exports.guardarMascotaYCuestionario = async (req, res) => {
    try {
        const { usuarioId, tipoMascota, nombreMascota, respuestas, vida } = req.body;
        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        let vidaCalculada = 0;
        if (respuestas && typeof respuestas === 'object') {
            for (const clave in respuestas) {
                const numVal = parseInt(respuestas[clave], 10);
                if (!isNaN(numVal)) vidaCalculada += numVal;
            }
        }
        if (vida && !isNaN(parseInt(vida, 10))) {
            vidaCalculada = Math.max(vidaCalculada, parseInt(vida, 10));
        }

        vidaCalculada = Math.max(10, Math.min(200, vidaCalculada));

        const nombreFinal = (nombreMascota && nombreMascota.trim() !== '')
            ? nombreMascota.trim()
            : (tipoMascota ? tipoMascota.charAt(0).toUpperCase() + tipoMascota.slice(1) : 'Mi Mascota');

        usuario.mascota = {
            tipo: tipoMascota || 'ajolote',
            nombre: nombreFinal,
            vida: vidaCalculada,
            nivel: 1,
            ultimaActualizacion: new Date()
        };
        usuario.cuestionarioCompletado = true;
        usuario.respuestasCuestionario = respuestas || {};
        usuario.puntajeImpacto = vidaCalculada;

        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: 'Mascota creada y cuestionario guardado con éxito.',
            mascota: usuario.mascota
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al procesar el cuestionario', error: error.message });
    }
};

exports.actualizarMascota = async (req, res) => {
    try {
        const { usuarioId, nombre } = req.body;
        if (!nombre || nombre.trim().length < 3 || nombre.trim().length > 18) {
            return res.status(400).json({ ok: false, mensaje: 'El nombre debe tener entre 3 y 18 caracteres.' });
        }

        const usuario = await User.findById(usuarioId);
        if (!usuario || !usuario.mascota || !usuario.mascota.tipo) {
            return res.status(404).json({ ok: false, mensaje: 'Mascota no encontrada.' });
        }

        usuario.mascota.nombre = nombre.trim();
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: `Nombre actualizado a "${usuario.mascota.nombre}".`,
            mascota: usuario.mascota
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al actualizar mascota', error: error.message });
    }
};

exports.reiniciarMascota = async (req, res) => {
    try {
        const { usuarioId } = req.params;
        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        usuario.mascota = {
            tipo: null,
            nombre: '',
            vida: 50,
            nivel: 1,
            ultimaActualizacion: new Date()
        };
        usuario.cuestionarioCompletado = false;
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: 'Mascota liberada. Ahora puedes adoptar una nueva especie.'
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al reiniciar mascota', error: error.message });
    }
};

// ============================================================================
// MÓDULO 3: ACCIONES VERDES, TIENDA Y MINI-JUEGOS (CRUD COMPLETO)
// ============================================================================

exports.registrarAccionVerde = async (req, res) => {
    try {
        const { usuarioId, puntosHp, descripcion } = req.body;
        const puntosNumericos = Number(puntosHp) || 0;

        if (!descripcion || puntosNumericos <= 0) {
            return res.status(400).json({ ok: false, mensaje: 'Datos de acción inválidos.' });
        }

        const usuario = await User.findById(usuarioId);
        if (!usuario || !usuario.mascota || !usuario.mascota.tipo) {
            return res.status(404).json({ ok: false, mensaje: 'Mascota o usuario no encontrado.' });
        }
        if (usuario.mascota.tipo === 'ajolote' && usuario.mascota.vida <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: 'Tu ajolote ha fallecido (0 HP) y ya no puede recuperarse. Solo puedes reiniciar/cambiar de mascota.'
            });
        }

        if (usuario.historialAcciones.length > 25) {
            usuario.historialAcciones = usuario.historialAcciones.slice(0, 25);
        }
        if (usuario.ecoPuntos === undefined) usuario.ecoPuntos = 0;

        const hoyCorto = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
        const yaRegistradoHoy = usuario.historialAcciones.some(
            item => item.descripcion === descripcion && String(item.fecha).startsWith(hoyCorto)
        );

        if (yaRegistradoHoy) {
            return res.status(400).json({
                ok: false,
                mensaje: `Ya registraste "${descripcion}" hoy. ¡Vuelve mañana por más puntos!`
            });
        }

        const vidaAnterior = usuario.mascota.vida;
        const nuevaVida = Math.min(200, vidaAnterior + puntosNumericos);

        if (nuevaVida === 200 && vidaAnterior < 200) {
            usuario.mascota.nivel = (usuario.mascota.nivel || 1) + 1;
        }

        usuario.mascota.vida = nuevaVida;
        usuario.mascota.ultimaActualizacion = new Date();
        usuario.ecoPuntos += puntosNumericos;

        usuario.historialAcciones.unshift({
            descripcion,
            puntosHp: puntosNumericos,
            fecha: new Date().toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
            }),
            fechaISO: new Date()
        });

        if (usuario.historialAcciones.length > 10) {
            usuario.historialAcciones = usuario.historialAcciones.slice(0, 10);
        }

        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: `¡Registraste "${descripcion}"! Ganaste +${puntosNumericos} HP y +${puntosNumericos} Eco-Puntos.`,
            mascota: usuario.mascota,
            ecoPuntos: usuario.ecoPuntos,
            historial: usuario.historialAcciones
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al registrar la acción', error: error.message });
    }
};

exports.editarAccionVerde = async (req, res) => {
    try {
        const { usuarioId, accionId } = req.params;
        const { descripcion } = req.body;

        if (!descripcion || descripcion.trim().length < 3) {
            return res.status(400).json({ ok: false, mensaje: 'La descripción debe tener al menos 3 caracteres.' });
        }

        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        const accion = usuario.historialAcciones.id(accionId);
        if (!accion) {
            return res.status(404).json({ ok: false, mensaje: 'Registro de acción no encontrado.' });
        }

        accion.descripcion = descripcion.trim();
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: 'Registro actualizado correctamente.',
            historial: usuario.historialAcciones
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al editar la acción', error: error.message });
    }
};

exports.eliminarAccionVerde = async (req, res) => {
    try {
        const { usuarioId, accionId } = req.params;

        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        const accion = usuario.historialAcciones.id(accionId);
        if (!accion) {
            return res.status(404).json({ ok: false, mensaje: 'Registro de acción no encontrado.' });
        }

        accion.deleteOne();
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: 'Registro eliminado del historial.',
            historial: usuario.historialAcciones
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al eliminar la acción', error: error.message });
    }
};

exports.comprarAlimento = async (req, res) => {
    try {
        const { usuarioId, itemKey } = req.body;
        const catalogo = {
            manzana: { nombre: 'Manzana Orgánica', costo: 15, hpRestaurado: 15, icono: '🍎' },
            agua: { nombre: 'Agua Purificada', costo: 10, hpRestaurado: 10, icono: '💧' },
            ensalada: { nombre: 'Super Ensalada Eco', costo: 30, hpRestaurado: 35, icono: '🥗' }
        };

        const alimento = catalogo[itemKey];
        if (!alimento) {
            return res.status(400).json({ ok: false, mensaje: 'Alimento no válido.' });
        }

        const usuario = await User.findById(usuarioId);
        if (!usuario || !usuario.mascota || !usuario.mascota.tipo) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario o mascota no encontrada.' });
        }
        if (usuario.mascota.tipo === 'ajolote' && usuario.mascota.vida <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: 'Tu ajolote ha fallecido (0 HP) y ya no puede alimentarse. Solo puedes reiniciar/cambiar de mascota.'
            });
        }

        const puntosActuales = usuario.ecoPuntos || 0;
        if (puntosActuales < alimento.costo) {
            return res.status(400).json({
                ok: false,
                mensaje: `Eco-Puntos insuficientes. Necesitas ${alimento.costo} Pts (tienes ${puntosActuales} Pts).`
            });
        }

        usuario.ecoPuntos = puntosActuales - alimento.costo;
        usuario.mascota.vida = Math.min(200, usuario.mascota.vida + alimento.hpRestaurado);
        usuario.mascota.ultimaActualizacion = new Date();
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: `¡Le diste ${alimento.nombre} ${alimento.icono}! Restauró +${alimento.hpRestaurado} HP.`,
            mascota: usuario.mascota,
            ecoPuntos: usuario.ecoPuntos
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al procesar la compra', error: error.message });
    }
};

exports.recompensarJuego = async (req, res) => {
    try {
        const { usuarioId, puntosGanados } = req.body;
        if (!usuarioId || typeof puntosGanados !== 'number') {
            return res.status(400).json({ ok: false, mensaje: 'Datos de juego no válidos.' });
        }

        const puntosAcreditar = Math.min(50, Math.max(0, Math.floor(puntosGanados)));
        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        usuario.ecoPuntos = (usuario.ecoPuntos || 0) + puntosAcreditar;
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: `¡Ganaste +${puntosAcreditar} Eco-Puntos!`,
            ecoPuntos: usuario.ecoPuntos
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al guardar recompensas', error: error.message });
    }
};

// ============================================================================
// MÓDULO 4: RETOS SEMANALES
// ============================================================================

const CATALOGO_RETOS_SEMANALES = {
    'mi-termo': {
        nombre: 'Mi termo',
        meta: 5,
        recompensa: 57,
        accionesValidas: ['Usé botella o termo reutilizable', 'Usé termo reutilizable']
    },
    'ruta-verde': {
        nombre: 'Ruta Verde',
        meta: 4,
        recompensa: 50,
        accionesValidas: ['Usé bicicleta o caminé']
    },
    'separa-gana': {
        nombre: 'Separa y Gana',
        meta: 5,
        recompensa: 55,
        accionesValidas: ['Separé residuos orgánicos e inorgánicos']
    },
    'apagon-eco': {
        nombre: 'Cero Vampiros',
        meta: 4,
        recompensa: 48,
        accionesValidas: ['Desconecté aparatos sin uso']
    },
    'manos-tierra': {
        nombre: 'Pulmón Verde',
        meta: 3,
        recompensa: 60,
        accionesValidas: ['Planté o cuidé una planta/árbol']
    },
    'constancia-verde': {
        nombre: 'Guardián Diario',
        meta: 5,
        recompensa: 65,
        accionesValidas: ['*']
    }
};

function obtenerClaveSemanaActual() {
    const ahora = new Date();
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const diaSemana = (hoy.getDay() + 6) % 7; // Lunes = 0 ... Domingo = 6
    const lunes = new Date(hoy);
    lunes.setDate(hoy.getDate() - diaSemana);
    const yyyy = lunes.getFullYear();
    const mm = String(lunes.getMonth() + 1).padStart(2, '0');
    const dd = String(lunes.getDate()).padStart(2, '0');
    return { claveSemana: `${yyyy}-${mm}-${dd}`, inicioSemana: lunes };
}

exports.reclamarRetoSemanal = async (req, res) => {
    try {
        const { usuarioId, retoId } = req.body;
        const reto = CATALOGO_RETOS_SEMANALES[retoId];

        if (!usuarioId || !reto) {
            return res.status(400).json({ ok: false, mensaje: 'Reto semanal no válido.' });
        }

        const usuario = await User.findById(usuarioId);
        if (!usuario) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }
        if (usuario.mascota && usuario.mascota.tipo === 'ajolote' && usuario.mascota.vida <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: 'Tu ajolote ha fallecido (0 HP) y no puedes reclamar retos. Reinicia o cambia de mascota.'
            });
        }

        const { claveSemana, inicioSemana } = obtenerClaveSemanaActual();
        const claveUnica = `${claveSemana}:${retoId}`;

        if (!usuario.retosReclamados) usuario.retosReclamados = [];
        if (usuario.retosReclamados.includes(claveUnica)) {
            return res.status(400).json({ ok: false, mensaje: 'Ya reclamaste la recompensa de este reto esta semana.' });
        }

        // Contar días distintos de esta semana en los que realizó la acción del reto
        const diasCompletados = new Set();
        (usuario.historialAcciones || []).forEach(item => {
            const fechaReg = item.fechaISO ? new Date(item.fechaISO) : new Date();
            const fechaDia = new Date(fechaReg.getFullYear(), fechaReg.getMonth(), fechaReg.getDate());
            const coincideAccion = reto.accionesValidas.includes('*') || reto.accionesValidas.includes(item.descripcion);

            if (fechaDia >= inicioSemana && coincideAccion) {
                diasCompletados.add(fechaDia.toISOString().slice(0, 10));
            }
        });

        if (diasCompletados.size < reto.meta) {
            return res.status(400).json({
                ok: false,
                mensaje: `Aún no completas el reto (${diasCompletados.size}/${reto.meta} días).`
            });
        }

        usuario.ecoPuntos = (usuario.ecoPuntos || 0) + reto.recompensa;
        usuario.retosReclamados.push(claveUnica);
        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: `¡Reto "${reto.nombre}" completado! Ganaste +${reto.recompensa} Eco-Puntos.`,
            ecoPuntos: usuario.ecoPuntos,
            retosReclamados: usuario.retosReclamados
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al reclamar el reto semanal', error: error.message });
    }
};


// ============================================================================
// MÓDULO 5: COMUNIDAD Y CLASIFICACIÓN POR EQUIPOS
// ============================================================================

const PARES_RETOS_SEMANA = [
    [
        { id: 'separa-gana', nombre: 'Separa y Gana', meta: 5, accionesValidas: ['Separé residuos orgánicos e inorgánicos'] },
        { id: 'apagon-eco', nombre: 'Cero Vampiros', meta: 4, accionesValidas: ['Desconecté aparatos sin uso'] }
    ],
    [
        { id: 'manos-tierra', nombre: 'Pulmón Verde', meta: 3, accionesValidas: ['Planté o cuidé una planta/árbol'] },
        { id: 'constancia-verde', nombre: 'Guardián Diario', meta: 5, accionesValidas: ['*'] }
    ],
    [
        { id: 'mi-termo', nombre: 'Mi termo', meta: 5, accionesValidas: ['Usé botella o termo reutilizable', 'Usé termo reutilizable'] },
        { id: 'ruta-verde', nombre: 'Ruta Verde', meta: 4, accionesValidas: ['Usé bicicleta o caminé'] }
    ]
];

const INFO_EQUIPOS = {
    ajolote: { tipo: 'ajolote', nombre: 'Equipo Ajolote', logo: 'assets/ajolote.png' },
    vaquita: { tipo: 'vaquita', nombre: 'Equipo Vaquita Marina', logo: 'assets/vaquita.png' },
    jaguar: { tipo: 'jaguar', nombre: 'Equipo Jaguar', logo: 'assets/jaguar.png' }
};

exports.obtenerComunidad = async (req, res) => {
    try {
        const { usuarioId } = req.params;
        const usuarioActual = await User.findById(usuarioId).select('mascota.tipo ecoPuntos');
        if (!usuarioActual || !usuarioActual.mascota || !usuarioActual.mascota.tipo) {
            return res.status(404).json({ ok: false, mensaje: 'Debes adoptar una mascota para ver tu comunidad.' });
        }

        const { claveSemana, inicioSemana } = obtenerClaveSemanaActual();
        const numeroSemana = Math.floor(inicioSemana.getTime() / (7 * 86400000));
        const retosActivos = PARES_RETOS_SEMANA[Math.abs(numeroSemana) % PARES_RETOS_SEMANA.length];

        // Consultar todos los usuarios con mascota asignada
        const usuarios = await User.find({
            'mascota.tipo': { $in: ['ajolote', 'vaquita', 'jaguar'] }
        }).select('mascota.tipo mascota.vida ecoPuntos historialAcciones retosReclamados');

        const acumuladores = {
            ajolote: { ...INFO_EQUIPOS.ajolote, miembros: 0, sumaHp: 0, sumaEcoPuntos: 0, accionesGrupales: 0, retos: retosActivos.map(r => ({ id: r.id, nombre: r.nombre, completados: 0 })) },
            vaquita: { ...INFO_EQUIPOS.vaquita, miembros: 0, sumaHp: 0, sumaEcoPuntos: 0, accionesGrupales: 0, retos: retosActivos.map(r => ({ id: r.id, nombre: r.nombre, completados: 0 })) },
            jaguar: { ...INFO_EQUIPOS.jaguar, miembros: 0, sumaHp: 0, sumaEcoPuntos: 0, accionesGrupales: 0, retos: retosActivos.map(r => ({ id: r.id, nombre: r.nombre, completados: 0 })) }
        };

        usuarios.forEach(u => {
            const tipo = u.mascota?.tipo;
            const eq = acumuladores[tipo];
            if (!eq) return;

            const historial = u.historialAcciones || [];
            const reclamados = u.retosReclamados || [];

            eq.miembros += 1;
            eq.sumaHp += Number(u.mascota?.vida) || 0;
            eq.sumaEcoPuntos += Number(u.ecoPuntos) || 0;
            eq.accionesGrupales += historial.length;

            // Verificar cuántos miembros del equipo completaron cada reto de esta semana
            retosActivos.forEach((reto, idx) => {
                const yaReclamado = reclamados.includes(`${claveSemana}:${reto.id}`);
                const diasUnicos = new Set();

                historial.forEach(item => {
                    const fReg = item.fechaISO ? new Date(item.fechaISO) : new Date();
                    const fDia = new Date(fReg.getFullYear(), fReg.getMonth(), fReg.getDate());
                    const coincide = reto.accionesValidas.includes('*') || reto.accionesValidas.includes(item.descripcion);
                    if (fDia >= inicioSemana && coincide) {
                        diasUnicos.add(fDia.toISOString().slice(0, 10));
                    }
                });

                if (yaReclamado || diasUnicos.size >= reto.meta) {
                    eq.retos[idx].completados += 1;
                }
            });
        });

        // Calcular promedios por miembro:
        // Puntuación de clasificación = promedio de (HP + EcoPuntos) de todos los miembros
        const equiposProcesados = Object.values(acumuladores).map(eq => {
            const promedioHp = eq.miembros > 0 ? Math.round(eq.sumaHp / eq.miembros) : 0;
            const promedioEcoPuntos = eq.miembros > 0 ? Math.round(eq.sumaEcoPuntos / eq.miembros) : 0;
            const puntuacionClasificacion = eq.miembros > 0
                ? Math.round((eq.sumaHp + eq.sumaEcoPuntos) / eq.miembros)
                : 0;

            return {
                tipo: eq.tipo,
                nombre: eq.nombre,
                logo: eq.logo,
                miembros: eq.miembros,
                accionesGrupales: eq.accionesGrupales,
                promedioHp,
                promedioEcoPuntos,
                puntuacionClasificacion,
                retos: eq.retos.map(r => ({
                    ...r,
                    totalMiembros: eq.miembros
                }))
            };
        });

        // Ordenar de mayor a menor puntuación para el Top 3
        const clasificacion = [...equiposProcesados].sort(
            (a, b) => b.puntuacionClasificacion - a.puntuacionClasificacion
        );

        const miEquipo = equiposProcesados.find(e => e.tipo === usuarioActual.mascota.tipo);

        return res.status(200).json({
            ok: true,
            ecoPuntosUsuario: usuarioActual.ecoPuntos || 0,
            miEquipo,
            clasificacion
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al cargar la comunidad', error: error.message });
    }
};
const net = require('net');

function verificarBuzonSMTP(correo, servidorMx) {
    return new Promise((resolve) => {
        const socket = net.createConnection(25, servidorMx);
        let paso = 0;
        let respuestaFinal = null;

        socket.setTimeout(4000); // Máximo 4 segundos para no trabar el registro

        socket.on('data', (data) => {
            const msg = data.toString();
            if (paso === 0 && msg.startsWith('220')) {
                socket.write('HELO ecotchi.local\r\n');
                paso = 1;
            } else if (paso === 1 && msg.startsWith('250')) {
                socket.write('MAIL FROM:<verificacion@ecotchi.local>\r\n');
                paso = 2;
            } else if (paso === 2 && msg.startsWith('250')) {
                socket.write(`RCPT TO:<${correo}>\r\n`);
                paso = 3;
            } else if (paso === 3) {
                // 550 = El buzón NO existe en ese servidor
                if (msg.startsWith('550') || msg.startsWith('551') || msg.startsWith('553')) {
                    respuestaFinal = false;
                } else if (msg.startsWith('250')) {
                    respuestaFinal = true;
                }
                socket.write('QUIT\r\n');
                socket.end();
            }
        });

        socket.on('end', () => resolve(respuestaFinal));
        socket.on('timeout', () => { socket.destroy(); resolve(null); });
        socket.on('error', () => resolve(null)); // Si el ISP bloquea el puerto 25, devuelve null sin romper la app
    });
}
const CORREOS_ADMIN = [
    'delacruzgonzaleza34@gmail.com'
    // Puedes agregar aquí los correos de tus compañeros de equipo o de la profesora
];

exports.obtenerReporteAdmin = async (req, res) => {
    try {
        const { adminId } = req.query;
        if (!adminId) {
            return res.status(401).json({ ok: false, mensaje: 'No autenticado.' });
        }

        const solicitante = await User.findById(adminId);
        if (!solicitante) {
            return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado.' });
        }

        const esAdmin = solicitante.rol === 'admin' || CORREOS_ADMIN.includes(solicitante.correo.toLowerCase());
        if (!esAdmin) {
            return res.status(403).json({ ok: false, mensaje: 'Acceso denegado: Solo administradores autorizados.' });
        }

        const usuarios = await User.find({}, '-password -codigoVerificacion -codigoExpira').sort({ createdAt: -1 });
        return res.status(200).json({
            ok: true,
            usuarios
        });
    } catch (error) {
        return res.status(500).json({ ok: false, mensaje: 'Error al generar reporte admin', error: error.message });
    }
};
