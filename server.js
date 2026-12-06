require('dotenv').config();
const express = require('express');
const connectDB = require('./backend/config/db.js');
const apiRoutes = require('./backend/routes/api.js');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('./'));

connectDB();

app.use('/api', apiRoutes);

app.get('/api/status', (req, res) => {
    res.json({ status: 'OK', message: 'Servidor ECOTCHi activo' });
});

app.listen(PORT, () => {
    console.log(`Servidor ECOTCHi corriendo en http://localhost:${PORT}`);
});