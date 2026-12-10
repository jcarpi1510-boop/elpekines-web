// ==========================================================================
// EL PEKINÉS — CONFIGURACIÓN CENTRALIZADA DE FIREBASE (Auth + Firestore)
// Proyecto: el-pekines-cl (Región: southamerica-west1 — Santiago, Chile)
// ==========================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

export const firebaseConfig = {
    apiKey: 'AIzaSyDRkJyfu0Q1E-P-_8lR18K4v0zdHGS4_NU',
    authDomain: 'el-pekines-cl.firebaseapp.com',
    projectId: 'el-pekines-cl',
    storageBucket: 'el-pekines-cl.firebasestorage.app',
    messagingSenderId: '1042813619574',
    appId: '1:1042813619574:web:f47d96e9c9d214b6c7be57'
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
