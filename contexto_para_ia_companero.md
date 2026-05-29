# Contexto de Integración GAD Cañar - Sistema Blockchain y Trámites

Este documento sirve como puente de conocimiento para IAs asistentes. Contiene el estado actual del proyecto unificado y las reglas de negocio principales.

## 1. Arquitectura Consolidada
Se ha fusionado el código en una única carpeta maestra llamada `blockchain_Backend` dentro de la rama `feature/fusion-backend` (que nace de `develop`).
- **Backend:** NestJS, Prisma (PostgreSQL), BullMQ, Node-forge, PDFKit.
- **Frontend:** React, Vite, Tailwind CSS, Zustand, alojado en Vercel (`https://gad-canar.vercel.app`).
- **Integraciones externas:** IPFS mediante Pinata SDK para almacenamiento de documentos.
- **CORS:** El backend ya tiene configurado el acceso desde localhost y Vercel en `main.ts`.

## 2. Flujo de Roles y Estados (Actualizado)
El sistema maneja una máquina de estados:
1. **CIUDADANO (`BORRADOR` -> `PENDIENTE_SECRETARIA`)**: Sube documentos y firma electrónicamente (PKI).
2. **SECRETARIA (`PENDIENTE_SECRETARIA` -> `PENDIENTE_TECNICO` u `OBSERVADO`)**: 
   - **REGLA CRÍTICA:** La validación del título profesional frente a la SENESCYT **es estrictamente manual**. La automatización de este paso fue denegada por el GAD. El backend marcará los documentos firmados con el estado `isValid: false` y "Pendiente de verificación manual" en el `competency_validation`, lo cual es el comportamiento esperado. La secretaria aprueba en sistema tras revisar manualmente en los portales del gobierno.
3. **TECNICO (`PENDIENTE_TECNICO` -> `PAGO_PENDIENTE` o `NEGADO`)**: Inspección y resolución.
4. **FINANCIERO (`PAGO_PENDIENTE` -> `APROBADO`)**: Emite la orden de cobro (generada en PDF por el backend). Al confirmarse el pago simulado, el trámite finaliza.

## 3. Manejo de Git Flow
Nos llamaron la atención por no usar Git Flow correctamente. A partir de ahora:
- **NUNCA** hacer commits directos a `main`.
- La rama de integración principal es `develop`.
- Todo trabajo nuevo debe salir de `develop` en ramas tipo `feature/nombre-de-la-feature`.
- Se fusiona (merge) de vuelta a `develop` mediante Pull Requests o integración limpia.

## 4. Notas Técnicas Relevantes
- **Extracción PKI:** El backend ya lee la cédula y nombre del firmante desde el PDF firmado mediante `node-forge`. Entidades certificadoras soportadas están en `pki.validation.service.ts`.
- **Cola BullMQ:** Usada para encolar la carga a la Blockchain tras una validación exitosa, evitando bloquear la respuesta HTTP.
- **Generación de PDF:** El backend requiere enviar el PDF de la orden de pago al frontend. En caso de fallas de visualización, revisar siempre que el frontend reciba con `responseType: 'blob'`.

**Siguiente Paso Inmediato para Desarrollo (Frontend+Backend):**
Asegurar que todas las llamadas a la API desde el Frontend apunten al dominio de producción del Backend o a `http://localhost:3000` si están probando localmente, y probar el flujo End-to-End.
