# AulaNova — Sistema de Gestión Estudiantil

Plataforma web integral de gestión estudiantil construida con **Next.js (App Router)**, **TypeScript estricto**, **Tailwind CSS v4**, **Drizzle ORM** y **PostgreSQL Serverless (Neon)**, desplegada en **Vercel** en capas 100 % gratuitas / Open Source.

## Características Principales

- **Interfaz Temática Académica**: cuadrícula sutil de cuaderno, ilustraciones SVG minimalistas de baja opacidad, diseño 100 % *Mobile-First* adaptable a celular, tablet (toma de asistencia en aula) y escritorio.
- **Modo Diurno y Nocturno (Light / Dark Mode)**: detección automática de preferencia del sistema (`prefers-color-scheme`), interruptor accesible en la barra superior y persistencia en `localStorage`.
- **Multi-idioma completo (Español / Inglés)**: cambio instantáneo `ES | EN` en toda la plataforma (navegación, formularios, tablas, alertas, boletines y certificados).
- **Gestión Académica Completa**:
  - Periodos lectivos con apertura/cierre definitivo (consolidación y bloqueo de notas).
  - Programas, asignaturas con validación de **prerrequisitos** y grupos con control de **cupo máximo** y validación de **cruces de horario** (docente, aula y estudiante).
  - Matrícula transaccional (`SELECT ... FOR UPDATE`) para evitar sobrecupo concurrente y autogestión estudiantil en periodos abiertos.
  - Libro de calificaciones ponderado en backend (escala `0.00–5.00`, nota mínima `3.00`, aritmética decimal exacta `NUMERIC`, validación de pesos `≤ 100%`) con **bitácora inmutable de auditoría (`grade_audit_logs`)**.
  - Control de asistencia por sesión con **alertas automáticas de inasistencia** (`> 20%` o `≥ 3` ausencias).
  - **Boletines de Calificaciones y Constancias de Estudio** imprimibles / exportables a PDF.
  - Observaciones pedagógicas (con visibilidad controlada para acudientes) y tablero de anuncios institucionales y por grupo.
- **Seguridad OWASP Top 10**:
  - Hashing de contraseñas con `scrypt` + salt aleatorio y comparación en tiempo constante (`timingSafeEqual`).
  - Sesiones en base de datos con tokens SHA-256 en cookies `HttpOnly`, `Secure` (producción) y `SameSite=Lax`.
  - Protección CSRF por origen, *rate limiting* en login, validación estricta con **Zod**, sanitización XSS y cabeceras HTTP endurecidas (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `HSTS`, `Referrer-Policy`).
  - Control de acceso basado en roles (**RBAC**) y protección **Anti-IDOR** en servidor para los 5 perfiles (`admin`, `coordinator`, `teacher`, `student`, `guardian`).

## Credenciales de Demostración (Seed)

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador / Rectoría | `admin@aulanova.edu` | `Admin2026!` |
| Coordinador Académico | `coordinador@aulanova.edu` | `Coord2026!` |
| Docente | `docente.garcia@aulanova.edu` | `Docente2026!` |
| Estudiante | `sofia.ramirez@aulanova.edu` | `Estud2026!` |
| Acudiente / Familia | `acudiente.ramirez@aulanova.edu` | `Acudiente2026!` |

## Ejecución Local

```bash
cp .env.example .env.local
# Configura DATABASE_URL y DIRECT_URL apuntando a tu base PostgreSQL / Neon
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

## Pruebas y Auditoría

```bash
npm run lint               # ESLint
npm run type-check         # TypeScript estricto
npm run test:unit          # Pruebas unitarias (cálculos exactos y seguridad)
npm run test:integration   # Pruebas de integración contra PostgreSQL real
npm run test:e2e           # Pruebas E2E Playwright + Anti-IDOR + cabeceras OWASP
npm run security:audit     # Auditoría de dependencias de producción
```
