const mongoose = require('mongoose');

const connectDB = async () => {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecotchi';
    try {
        await mongoose.connect(uri);
        console.log('Conexión a MongoDB establecida exitosamente');
    } catch (error) {
        console.error('No se pudo conectar a MongoDB:', error.message);
    }
};

module.exports = connectDB;