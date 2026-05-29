const axios = require('axios');

async function testSolicitud() {
  try {
    console.log('[1] Login de Ciudadano...');
    const citizenRes = await axios.post('http://localhost:3000/auth/login', {
      email: 'ciudadano@gad.gob.ec',
      password: 'secreta123'
    });
    const token = citizenRes.data.data?.access_token || citizenRes.data.data?.accessToken;
    console.log('Login Response token:', token);

    console.log('\n[2] Crear Solicitud...');
    const createRes = await axios.post('http://localhost:3000/solicitudes', {
      tipoTramite: 'PERMISO_CONSTRUCCION',
      ubicacion: 'Centro',
      direccion: 'Calle Sucre y Bolívar',
      area: 120,
      descripcion: 'Construcción de vivienda de 2 pisos'
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const solicitud = createRes.data;
    console.log('Solicitud creada:', solicitud.id);

    console.log('\n[3] Enviar Solicitud (IPFS + Blockchain bypass)...');
    const sendRes = await axios.post(`http://localhost:3000/solicitudes/${solicitud.id}/enviar`, {}, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Respuesta Enviar:', sendRes.data);

    console.log('\n[4] Listar mis solicitudes...');
    const listRes = await axios.get('http://localhost:3000/solicitudes/mis-solicitudes', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Mis solicitudes:', listRes.data.length);

  } catch (error) {
    console.error('Error:', error.response ? error.response.data : error.message);
  }
}

testSolicitud();
