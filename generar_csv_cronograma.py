import csv
import os

def generar_csv_cronograma():
    ruta_archivo = 'cronograma_corregido.csv'
    
    # Datos del nuevo cronograma con enfoque iterativo (Sprints)
    datos = [
        ["Sprint", "Actividad", "Duración (Días)", "Inicio Estimado", "Objetivo / Mitigación de Riesgo"],
        
        ["Sprint 1-2: PoCs & Base", "Setup Infra Dev & CI/CD", 14, "2024-06-01", "Establecer pipelines desde el día 1"],
        ["Sprint 1-2: PoCs & Base", "PoC SENESCYT & Rate Limits", 10, "2024-06-03", "Validar accesos y límites tempranos"],
        ["Sprint 1-2: PoCs & Base", "PoC Extracción X.509", 10, "2024-06-05", "Validar lectura de certificados"],
        ["Sprint 1-2: PoCs & Base", "PoC Blockchain (Testnet)", 12, "2024-06-08", "Medir gas y latencia de transacciones"],
        ["Sprint 1-2: PoCs & Base", "Esquema DB (Prisma) Inicial", 10, "2024-06-15", "Base de datos con aprendizajes de PoCs"],

        ["Sprint 3-4: MVP Backend", "Desarrollo Core PKI", 20, "2024-06-25", "Lógica de negocio PKI"],
        ["Sprint 3-4: MVP Backend", "Módulo SENESCYT Definitivo", 15, "2024-06-28", "Integración con API real"],
        ["Sprint 3-4: MVP Backend", "Integración Continua (Tests)", 25, "2024-07-05", "Pruebas de regresión automáticas en paralelo"],

        ["Sprint 5-6: Async & Web3", "Sistema Colas (BullMQ)", 15, "2024-07-15", "Procesamiento asíncrono para escalar"],
        ["Sprint 5-6: Async & Web3", "Orquestador de Validación", 20, "2024-07-20", "Unir PKI, BD y Senescyt"],
        ["Sprint 5-6: Async & Web3", "Smart Contract Optimizado", 20, "2024-07-25", "Contrato final para Mainnet"],
        ["Sprint 5-6: Async & Web3", "Módulo de Hashing Backend", 15, "2024-08-01", "Anclaje a Blockchain"],

        ["Sprint 7-8: Lanzamiento", "Pruebas de Carga", 14, "2024-08-15", "Simular picos de validaciones"],
        ["Sprint 7-8: Lanzamiento", "Auditoría Smart Contracts", 14, "2024-08-15", "Seguridad Web3"],
        ["Sprint 7-8: Lanzamiento", "Pen Testing General", 14, "2024-08-25", "Seguridad del Backend"],
        ["Sprint 7-8: Lanzamiento", "Afinamiento Infra & Producción", 10, "2024-09-05", "Servidores de despliegue listos"],
        ["Sprint 7-8: Lanzamiento", "Go-Live y Monitoreo", 15, "2024-09-15", "Paso a Producción"]
    ]

    with open(ruta_archivo, mode='w', newline='', encoding='utf-8-sig') as file:
        writer = csv.writer(file, delimiter=';')
        writer.writerows(datos)
        
    print(f"Exito! El archivo '{ruta_archivo}' ha sido generado correctamente en: {os.path.abspath(ruta_archivo)}")
    print("Instrucciones para Excel:")
    print("1. Abre Excel.")
    print("2. Ve a Archivo -> Abrir y selecciona el archivo CSV generado.")
    print("3. Si los datos no se separan correctamente, usa la función 'Datos -> Texto en columnas' y selecciona el punto y coma (;) como delimitador.")

if __name__ == "__main__":
    generar_csv_cronograma()
