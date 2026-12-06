const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verificarTokenMiddleware } = userController;

router.get('/admin/reportes', userController.obtenerReporteAdmin);

// Rutas públicas de Autenticación
router.post('/registro', userController.registrarUsuario);
router.post('/verificar', userController.verificarCodigo);
router.post('/login', userController.iniciarSesion);

// Rutas privadas: Módulo 1 (Usuario)
router.get('/usuario/:id', verificarTokenMiddleware, userController.obtenerUsuario);
router.delete('/usuario/:id', verificarTokenMiddleware, userController.eliminarCuenta);

// Rutas privadas: Módulo 2 (Mascota)
router.post('/mascota/cuestionario', verificarTokenMiddleware, userController.guardarMascotaYCuestionario);
router.post('/mascota-cuestionario', verificarTokenMiddleware, userController.guardarMascotaYCuestionario);
router.put('/mascota', verificarTokenMiddleware, userController.actualizarMascota);
router.delete('/mascota/:usuarioId', verificarTokenMiddleware, userController.reiniciarMascota);

// Rutas privadas: Módulo 3 (Acciones Verdes, Tienda y Mini-juegos)
router.post('/accion-verde', verificarTokenMiddleware, userController.registrarAccionVerde);
router.put('/accion-verde/:usuarioId/:accionId', verificarTokenMiddleware, userController.editarAccionVerde);
router.delete('/accion-verde/:usuarioId/:accionId', verificarTokenMiddleware, userController.eliminarAccionVerde);
router.post('/mascota/comprar-alimento', verificarTokenMiddleware, userController.comprarAlimento);
router.post('/juego/recompensa', verificarTokenMiddleware, userController.recompensarJuego);

// Rutas protegidas: Módulo 4 (Retos Semmanales)
router.post('/juego/recompensa', verificarTokenMiddleware, userController.recompensarJuego);
router.post('/retos/reclamar', verificarTokenMiddleware, userController.reclamarRetoSemanal);
router.get('/comunidad/:usuarioId', verificarTokenMiddleware, userController.obtenerComunidad);
module.exports = router;