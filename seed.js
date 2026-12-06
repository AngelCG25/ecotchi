require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('./backend/models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecotchi';
const PASSWORD_PRUEBA = 'Ecotchi2026!';

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

const ACCIONES_CATALOGO = [
    { descripcion: 'Usé bicicleta o caminé', puntosHp: 15 },
    { descripcion: 'Separé residuos orgánicos e inorgánicos', puntosHp: 10 },
    { descripcion: 'Usé botella o termo reutilizable', puntosHp: 10 },
    { descripcion: 'Planté o cuidé una planta/árbol', puntosHp: 20 },
    { descripcion: 'Desconecté aparatos sin uso', puntosHp: 15 }
];

const PARES_RETOS = [
    [
        { id: 'separa-gana', meta: 5, accion: 'Separé residuos orgánicos e inorgánicos' },
        { id: 'apagon-eco', meta: 4, accion: 'Desconecté aparatos sin uso' }
    ],
    [
        { id: 'manos-tierra', meta: 3, accion: 'Planté o cuidé una planta/árbol' },
        { id: 'constancia-verde', meta: 5, accion: 'Usé bicicleta o caminé' }
    ],
    [
        { id: 'mi-termo', meta: 5, accion: 'Usé botella o termo reutilizable' },
        { id: 'ruta-verde', meta: 4, accion: 'Usé bicicleta o caminé' }
    ]
];

const NOMBRES_MASCOTAS = {
    ajolote: ['Xochi', 'Axo', 'Lote', 'Chinampa', 'Nube', 'Tlaloc', 'Quetzal', 'Coral', 'Miel', 'Pinky'],
    jaguar: ['Balam', 'Ocelotl', 'Kaan', 'Selva', 'Noche', 'Yum', 'Chaac', 'Sombra', 'Kin', 'Manchas'],
    vaquita: ['Marina', 'Perla', 'Brisa', 'Cortés', 'Ola', 'Azul', 'Espuma', 'Estrella', 'Marea', 'Nami']
};

function obtenerSemanaActual() {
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
        hoy,
        diaSemanaHoy: diaSemana,
        lunes,
        claveSemana: `${yyyy}-${mm}-${dd}`,
        retosActivos: PARES_RETOS[Math.abs(numeroSemana) % PARES_RETOS.length]
    };
}

function crearRegistroHistorial(accionObj, fechaBase) {
    return {
        descripcion: accionObj.descripcion,
        puntosHp: accionObj.puntosHp,
        fecha: fechaBase.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        }),
        fechaISO: fechaBase
    };
}

async function ejecutarSeed() {
    await mongoose.connect(MONGO_URI);

    if (process.argv.includes('--limpiar')) {
        const res = await User.deleteMany({ correo: /\.seed@cetis26\.edu\.mx$/ });
        console.log(`🧹 Usuarios de prueba eliminados: ${res.deletedCount}`);
        await mongoose.disconnect();
        return;
    }

    // Limpiar ejecuciones previas de prueba sin tocar tus cuentas reales
    await User.deleteMany({ correo: /\.seed@cetis26\.edu\.mx$/ });

    const { lunes, diaSemanaHoy, claveSemana, retosActivos } = obtenerSemanaActual();
    const passwordHash = hashPassword(PASSWORD_PRUEBA);
    const usuariosAGuardar = [];

    // Distribución desigual de miembros y rendimiento por equipo para probar promedios
    const configuracionEquipos = [
        { tipo: 'ajolote', cantidad: 12, rangoVida: [130, 195], rangoPuntos: [60, 180], tasaCompletarReto: 0.65 },
        { tipo: 'jaguar', cantidad: 10, rangoVida: [100, 175], rangoPuntos: [40, 140], tasaCompletarReto: 0.50 },
        { tipo: 'vaquita', cantidad: 8, rangoVida: [70, 150], rangoPuntos: [20, 110], tasaCompletarReto: 0.35 }
    ];

    for (const cfg of configuracionEquipos) {
        for (let i = 0; i < cfg.cantidad; i++) {
            const nombreMascota = NOMBRES_MASCOTAS[cfg.tipo][i % NOMBRES_MASCOTAS[cfg.tipo].length];
            const correo = i === 0
                ? `demo.${cfg.tipo}.seed@cetis26.edu.mx`
                : `alumno.${cfg.tipo}${i + 1}.seed@cetis26.edu.mx`;

            const vida = Math.floor(
                cfg.rangoVida[0] + Math.random() * (cfg.rangoVida[1] - cfg.rangoVida[0])
            );
            const ecoPuntos = Math.floor(
                cfg.rangoPuntos[0] + Math.random() * (cfg.rangoPuntos[1] - cfg.rangoPuntos[0])
            );

            const historial = [];
            const retosReclamados = [];

            // 1. Generar registros de la semana pasada (entre 1 y 4 acciones)
            const accionesSemanaPasada = 1 + Math.floor(Math.random() * 4);
            for (let p = 0; p < accionesSemanaPasada; p++) {
                const fechaPasada = new Date(lunes);
                fechaPasada.setDate(lunes.getDate() - (1 + Math.floor(Math.random() * 6)));
                fechaPasada.setHours(9 + p, 15, 0, 0);
                const acc = ACCIONES_CATALOGO[(i + p) % ACCIONES_CATALOGO.length];
                historial.push(crearRegistroHistorial(acc, fechaPasada));
            }

            // 2. Generar progreso en los retos de la semana actual
            const completaReto1 = (i === 0 && cfg.tipo === 'ajolote') || Math.random() < cfg.tasaCompletarReto;
            const diasReto1 = completaReto1
                ? retosActivos[0].meta
                : Math.min(retosActivos[0].meta - 1, Math.floor(Math.random() * retosActivos[0].meta));

            for (let d = 0; d < diasReto1; d++) {
                const fechaActual = new Date(lunes);
                const offsetDia = Math.min(diaSemanaHoy, d % (diaSemanaHoy + 1));
                fechaActual.setDate(lunes.getDate() + offsetDia);
                fechaActual.setHours(10 + d, 30, 0, 0);

                historial.push(crearRegistroHistorial(
                    { descripcion: retosActivos[0].accion, puntosHp: 15 },
                    fechaActual
                ));
            }

            // Si completó el reto 1 y no es la cuenta demo principal, marcarlo como reclamado
            if (completaReto1 && !(i === 0 && cfg.tipo === 'ajolote')) {
                retosReclamados.push(`${claveSemana}:${retosActivos[0].id}`);
            }

            // 3. Agregar 1 o 2 acciones extra aleatorias esta semana
            const extras = 1 + (i % 2);
            for (let e = 0; e < extras; e++) {
                const fechaExtra = new Date(lunes);
                fechaExtra.setDate(lunes.getDate() + (e % (diaSemanaHoy + 1)));
                fechaExtra.setHours(14 + e, 0, 0, 0);
                const acc = ACCIONES_CATALOGO[(i + e + 2) % ACCIONES_CATALOGO.length];
                historial.push(crearRegistroHistorial(acc, fechaExtra));
            }

            // Ordenar historial del más reciente al más antiguo
            historial.sort((a, b) => b.fechaISO - a.fechaISO);

            usuariosAGuardar.push({
                correo,
                password: passwordHash,
                esVerificado: true,
                ecoPuntos,
                historialAcciones: historial.slice(0, 25),
                retosReclamados,
                mascota: {
                    tipo: cfg.tipo,
                    nombre: nombreMascota,
                    vida: i === 2 && cfg.tipo === 'vaquita' ? 35 : vida, // Uno con salud baja para probar alerta
                    nivel: vida >= 180 ? 3 : vida >= 120 ? 2 : 1,
                    ultimaActualizacion: new Date()
                },
                cuestionarioCompletado: true,
                puntajeImpacto: vida
            });
        }
    }

    await User.insertMany(usuariosAGuardar);

    console.log('\n✅ 30 usuarios de prueba creados en MongoDB:');
    console.log('   • 12 en Equipo Ajolote');
    console.log('   • 10 en Equipo Jaguar');
    console.log('   •  8 en Equipo Vaquita Marina\n');
    console.log('🔑 Cuentas listas para iniciar sesión (Contraseña para todas: Ecotchi2026! ):');
    console.log('   1. demo.ajolote.seed@cetis26.edu.mx  -> Mascota saludable + Reto 1 listo para reclamar');
    console.log('   2. demo.jaguar.seed@cetis26.edu.mx   -> Nivel intermedio y gráfica semanal poblada');
    console.log('   3. demo.vaquita.seed@cetis26.edu.mx  -> Equipo con menos integrantes para comprobar promedios\n');

    await mongoose.disconnect();
}

ejecutarSeed().catch(err => {
    console.error('❌ Error al ejecutar seed:', err);
    process.exit(1);
});