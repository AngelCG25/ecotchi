# ECOTCHi — Cuida de tu mascota. Cuida de tu planeta

Aplicación web educativa y gamificada desarrollada por 
Cruz Rodríguez Regina Abril   
De la Cruz González Ángel   
Escamilla González Paola Elizabeth  
Monroy Sánchez Vin Adahy   
Santiago Juárez Alizee Korey
estudiantes del **CETis No. 026 "Fray Diego de Rodríguez"** de Programación 5to semestre, grupo F; para fomentar hábitos ambientales responsables mediante el cuidado de especies mexicanas en peligro de extinción (Ajolote, Jaguar y Vaquita Marina).

## Tecnologías Utilizadas
- **Frontend:** HTML5, CSS3 (Paleta oficial ECOTCHi con criterio WCAG 2.2), JavaScript (ES6+), TensorFlow.js (`@tensorflow-models/coco-ssd`) para validación fotográfica de hábitos.
- **Backend:** Node.js, Express.js, API REST bajo arquitectura MVC, autenticación con contraseñas cifradas (`crypto.scryptSync`) y tokens de sesión.
- **Base de Datos:** MongoDB con Mongoose (Modelo de documentos embebidos en la colección `users`).

## Estructura del Proyecto
- `index.html` — Interfaz SPA con vistas de bienvenida, autenticación, verificación, selección, cuestionario, dashboard, estadísticas y Eco Arcade.
- `css/main.css` — Hoja de estilos alineada a la regla 60-30-10 (`#F7F8F2`, `#22A06B`, `#26C6B8`) y acentos `#7C5CFC` y `#FFC857`.
- `js/` — Lógica de cliente (`api.js`, `app.js`, `juegos.js`).
- `backend/` — Configuración de BD (`config/db.js`), modelo (`models/User.js`), controlador (`controllers/userController.js`) y rutas (`routes/api.js`).
- `database/users.json` — Respaldo exportado de la colección `users`.
- `server.js` — Punto de entrada del servidor Express.

## Instalación y Ejecución Local
1. Instalar dependencias:
   ```bash
   npm install