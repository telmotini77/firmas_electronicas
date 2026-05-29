const axios = require('axios');

async function runTests() {
  console.log('--- Iniciando Pruebas de Integración Backend <-> Frontend ---');
  
  try {
    // 1. Probar Login de Ciudadano
    console.log('\n[1] Probando Login de Ciudadano (ciudadano@gad.gob.ec)...');
    const citizenRes = await axios.post('http://localhost:3000/auth/login', {
      email: 'ciudadano@gad.gob.ec',
      password: 'secreta123'
    });
    
    console.log('Login exitoso. Status:', citizenRes.status);
    const citizenData = citizenRes.data.data || citizenRes.data;
    console.log('Response user ID:', citizenData.user?.id);
    
    // Simular lógica del frontend
    const citizenRoles = citizenData.user.roleAssignments?.map(ra => ra.role?.name) || [];
    console.log('Roles obtenidos del backend:', citizenRoles);
    
    let roleMapped = 'CIUDADANO';
    if (citizenRoles.includes('SUPERADMIN') || citizenRoles.includes('DIRECTOR')) roleMapped = 'SUPERADMIN';
    else if (citizenRoles.includes('FINANCIERO')) roleMapped = 'FINANCIERO';
    else if (citizenRoles.includes('SECRETARIA')) roleMapped = 'SECRETARIA';
    else if (citizenRoles.includes('TECNICO')) roleMapped = 'TECNICO';
    
    console.log('Rol mapeado para el Frontend:', roleMapped);
    console.log('Token JWT recibido:', !!citizenData.access_token);
    
    // 2. Probar Login de Secretaria
    console.log('\n[2] Probando Login de Secretaria (secretaria@gad.gob.ec)...');
    const secRes = await axios.post('http://localhost:3000/auth/login', {
      email: 'secretaria@gad.gob.ec',
      password: 'secreta123'
    });
    
    const secData = secRes.data;
    const secRoles = secData.user.roleAssignments?.map(ra => ra.role?.name) || [];
    let secRoleMapped = 'CIUDADANO';
    if (secRoles.includes('SUPERADMIN') || secRoles.includes('DIRECTOR')) secRoleMapped = 'SUPERADMIN';
    else if (secRoles.includes('FINANCIERO')) secRoleMapped = 'FINANCIERO';
    else if (secRoles.includes('SECRETARIA')) secRoleMapped = 'SECRETARIA';
    else if (secRoles.includes('TECNICO')) secRoleMapped = 'TECNICO';
    console.log('Roles obtenidos del backend:', secRoles);
    console.log('Rol mapeado para el Frontend:', secRoleMapped);
    
  } catch (error) {
    console.error('Error durante la prueba:', error.response?.data || error.message);
  }
}

runTests();
