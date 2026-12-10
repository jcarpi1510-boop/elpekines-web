// ==========================================================================
// EL PEKINÉS — CARGADOR DE CATÁLOGO E INVENTARIO EN VIVO (CLOUD FIRESTORE)
// Lee `products` (where active == true) y `site_settings/announcement`.
// Si Firestore aún no tiene productos sembrados, conserva `ELPEKINES_CATALOG`.
// ==========================================================================

import { db } from './firebase-config.js';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

function normalizeProduct(id, data) {
    const stock = typeof data.stock === 'number' ? data.stock : 0;
    const minStock = typeof data.min_stock === 'number' ? data.min_stock : 2;
    const inStock = data.in_stock === true && stock > 0;
    let stockStatus = data.stock_status || '';
    if (!stockStatus) {
        if (!inStock) stockStatus = 'Agotado temporalmente';
        else if (stock <= minStock) stockStatus = 'Últimas unidades en tienda';
        else stockStatus = 'Disponible en tienda';
    }

    return {
        id,
        sku: data.sku || '',
        title: data.title || '',
        brand: data.brand || 'El Pekinés',
        line: data.line || '',
        species: data.species || 'perros',
        speciesLabel: data.speciesLabel || (data.species === 'gatos' ? 'Gatos' : (data.species === 'ambos' ? 'Perros y Gatos' : 'Perros')),
        stage: data.stage || '',
        category: data.category || 'alimentos-secos',
        categoryLabel: data.categoryLabel || 'Pet Shop',
        format: data.format || '',
        price: data.price ?? null,
        sale_price: data.sale_price ?? null,
        stock,
        min_stock: minStock,
        stock_status: stockStatus,
        in_stock: inStock,
        active: data.active !== false,
        featured: data.featured === true,
        is_new: data.is_new === true,
        vet_recommended: data.vet_recommended === true,
        requires_prescription: data.requires_prescription === true,
        image: data.image || 'Logo.png',
        short_desc: data.short_desc || '',
        benefits: Array.isArray(data.benefits) ? data.benefits : [],
        note: data.note || ''
    };
}

async function loadAnnouncementSetting() {
    const msgEl = document.getElementById('announcementText');
    const badgeEl = document.querySelector('.announcement-badge');
    const barEl = document.querySelector('.announcement-bar');
    if (!msgEl) return;

    try {
        const snap = await getDoc(doc(db, 'site_settings', 'announcement'));
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.active === false && barEl) {
            barEl.style.display = 'none';
            return;
        }
        if (data.text) msgEl.textContent = data.text;
        if (data.badge && badgeEl) badgeEl.textContent = data.badge;
    } catch (err) {
        // Silencioso: conserva el aviso por defecto en HTML
    }
}

async function loadLiveCatalog() {
    const fallback = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
    try {
        const q = query(collection(db, 'products'), where('active', '==', true));
        const snap = await getDocs(q);
        if (!snap.empty) {
            const liveProducts = [];
            snap.forEach((docSnap) => {
                liveProducts.push(normalizeProduct(docSnap.id, docSnap.data()));
            });
            window.ELPEKINES_CATALOG = liveProducts;
            window.ELPEKINES_CATALOG_SOURCE = 'firestore';
            window.dispatchEvent(new CustomEvent('elpekines:catalog-ready', {
                detail: { products: liveProducts, source: 'firestore' }
            }));
            return liveProducts;
        }
    } catch (err) {
        console.warn('Usando catálogo local de respaldo:', err.code || err.message);
    }

    window.ELPEKINES_CATALOG_SOURCE = 'local';
    window.dispatchEvent(new CustomEvent('elpekines:catalog-ready', {
        detail: { products: fallback, source: 'local' }
    }));
    return fallback;
}

window.elPekinesCatalogPromise = loadLiveCatalog();
loadAnnouncementSetting();
