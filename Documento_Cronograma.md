<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #333;
    line-height: 1.6;
    margin: 2rem;
  }
  h1 { color: #1e3a8a; border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; }
  h2 { color: #2563eb; margin-top: 30px; }
  h3 { color: #3b82f6; }
  .highlight { background-color: #eff6ff; padding: 15px; border-left: 4px solid #3b82f6; border-radius: 4px; margin: 20px 0; }
  .question { font-weight: bold; color: #1e40af; }
  .diagram { width: 100%; max-width: 1000px; margin: 20px auto; display: block; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 0.9em; }
  th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
  th { background-color: #f8fafc; font-weight: bold; }
  tr:nth-child(even) { background-color: #f9fafb; }
</style>

# Plan de Desarrollo Ágil - Proyecto Firmas X.509 y Blockchain

## 1. Justificación del Modelo Iterativo (vs Cascada)

El desarrollo en Cascada (Waterfall) asume que no hay imprevistos. En un proyecto que integra APIs gubernamentales (SENESCYT) y tecnología inmutable (Smart Contracts), la cascada es un riesgo inaceptable.

El presente cronograma adopta un enfoque **Ágil por Sprints**, donde se atacan los riesgos técnicos más críticos en las primeras 4 semanas a través de Pruebas de Concepto (PoCs). Las tareas no esperan a que termine toda una fase para iniciar; se ejecutan de manera **concurrente** mediante integración continua.

---

## 2. Diagrama de Gantt (Sprints Paralelos)

A continuación se presenta el cronograma visual. Nótese cómo las tareas se superponen, demostrando un verdadero desarrollo en paralelo y eliminando los tiempos muertos.

<img src="cronograma_gantt.png" class="diagram" alt="Diagrama de Gantt del Cronograma Ágil">

---

## 3. Respuestas a Riesgos Críticos

<div class="highlight">
  <p class="question">¿Qué pasa si no logras extraer correctamente la información del certificado X.509 en la Fase 3?</p>
  <p>En el nuevo cronograma, no se espera al mes 3. La extracción de datos se ataca en el <b>Sprint 1 (Semana 2)</b> mediante una "PoC PKI". Si hay bloqueos con las librerías o los formatos de los certificados, se resuelve <i>antes</i> de diseñar la base de datos o el orquestador principal.</p>
</div>

<div class="highlight">
  <p class="question">¿Tienes ya acceso a la API real de SENESCYT, o estás asumiendo que te lo darán cuando lo necesites?</p>
  <p>El cronograma exige validar el acceso a la API real de SENESCYT en los <b>primeros 10 días</b>. Se descubrirán los <i>rate limits</i> reales, la latencia y la estructura de datos. Si la burocracia retrasa los accesos, se convierte en un bloqueador visible desde el principio, permitiendo activar planes de contingencia (mocks basados en schemas validados) sin detener el proyecto en meses críticos.</p>
</div>

<div class="highlight">
  <p class="question">Si hay un error crítico en el contrato inteligente, ¿tienes considerado el tiempo para redesplegar y actualizar tu backend?</p>
  <p>Sí. Desde el <b>Día 1</b> se configuran pipelines de CI/CD. El Smart Contract se despliega primero en <i>Testnet</i> durante el Sprint 1. Además, el Sprint 7 incluye <b>Auditoría Estática de Contratos</b> y el Sprint 8 incluye <b>Pen Testing General</b>. Gracias a CI/CD, si hay un error, el pipeline automatizado permite compilar, redesplegar el contrato y actualizar el ABI en el backend en minutos.</p>
</div>

---

## 4. Detalle de Sprints y Mitigación de Riesgos

| Sprint | Actividad Principal | Duración | Objetivo Técnico / Riesgo Mitigado |
|--------|---------------------|----------|-------------------------------------|
| **Sprint 1-2** | Setup Infra Dev & CI/CD | 14 días | Establecer pipelines desde el día 1 |
| | PoC SENESCYT & Rate Limits | 10 días | Validar accesos y límites tempranos |
| | PoC Blockchain (Testnet) | 12 días | Medir gas y latencia de transacciones |
| | Esquema DB (Prisma) Inicial | 10 días | Base de datos ajustada a los aprendizajes |
| **Sprint 3-4** | Desarrollo Core PKI | 20 días | Lógica de negocio PKI centralizada |
| | Módulo SENESCYT Definitivo | 15 días | Integración asíncrona real con manejo de caídas |
| | Integración Continua (Tests) | 25 días | Pruebas de regresión automáticas en paralelo |
| **Sprint 5-6** | Sistema Colas (BullMQ) | 15 días | Procesamiento asíncrono para escalar |
| | Orquestador de Validación | 20 días | Unificación de PKI, BD y API Externa |
| | Smart Contract Optimizado | 20 días | Contrato refactorizado listo para Mainnet |
| **Sprint 7-8** | Pruebas de Carga (Load Test) | 14 días | Simular picos masivos de validaciones |
| | Auditoría Smart Contracts | 14 días | Asegurar código Web3 contra vulnerabilidades |
| | Pen Testing General | 14 días | Asegurar Backend y API |
| | Go-Live y Monitoreo | 15 días | Paso a Producción controlado y soporte 24/7 |
