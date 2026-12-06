const mongoose = require('mongoose');

const accionSchema = new mongoose.Schema({
    descripcion: { type: String, required: true },
    puntosHp: { type: Number, required: true },
    fecha: { type: String, required: true },
    fechaISO: { type: Date, default: Date.now }
}, { _id: true });

const userSchema = new mongoose.Schema({
    correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    esVerificado: { type: Boolean, default: false },
    codigoVerificacion: { type: String, default: null },
    codigoExpira: { type: Date, default: null },
    rol: { type: String, enum: ['usuario', 'admin'], default: 'usuario' },

    // Saldo de Eco-Puntos, historial y retos semanales reclamados
    ecoPuntos: { type: Number, default: 0 },
    historialAcciones: { type: [accionSchema], default: [] },
    retosReclamados: { type: [String], default: [] },

    // Subdocumento embebido 1:1 de Mascota
    mascota: {
        tipo: { type: String, enum: ['ajolote', 'jaguar', 'vaquita', null], default: null },
        nombre: { type: String, default: '' },
        vida: { type: Number, default: 50, min: 0, max: 200 },
        nivel: { type: Number, default: 1, min: 1 },
        ultimaActualizacion: { type: Date, default: Date.now }
    },
    cuestionarioCompletado: { type: Boolean, default: false },
    respuestasCuestionario: { type: Object, default: {} },
    puntajeImpacto: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);