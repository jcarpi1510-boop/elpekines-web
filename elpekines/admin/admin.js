// ==========================================================================
// EL PEKINÉS — PANEL ADMINISTRATIVO & INVENTARIO PET SHOP (FIREBASE v11)
// Transacciones atómicas de stock, trazabilidad inmutable, CSV y avisos web.
// ==========================================================================

import { auth, db } from '../scripts/firebase-config.js';
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    signOut
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
    collection,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    query,
    orderBy,
    limit,
    runTransaction,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

const CATEGORY_LABELS = {
    'alimentos-secos': 'Alimentos Secos',
    'alimentos-humedos': 'Alimentos Húmedos',
    snacks: 'Snacks',
    higiene: 'Higiene',
    suplementos: 'Suplementos',
    juguetes: 'Juguetes',
    accesorios: 'Accesorios',
    'collares-arneses-correas': 'Collares, Arneses y Correas',
    vestuario: 'Vestuario',
    placas: 'Placas',
    'veterinarios-autorizados': 'Veterinarios Autorizados'
};

const SPECIES_LABELS = {
    perros: 'Perros',
    gatos: 'Gatos',
    ambos: 'Perros y Gatos'
};

let currentUser = null;
let staffProfile = null;
let productsList = [];
let movementsList = [];
let staffList = [];
let unsubProducts = null;
let unsubMovements = null;
let unsubStaff = null;
let cloudinaryConfig = { cloudName: '', uploadPreset: '' };

const $ = (id) => document.getElementById(id);

const formatCLP = (val) => {
    if (val === null || val === undefined || val === '' || Number(val) <= 0) return 'Consultar';
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Number(val));
};

const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatChileDate = (ts) => {
    if (!ts) return '—';
    const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
    return new Intl.DateTimeFormat('es-CL', {
        timeZone: 'America/Santiago',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    }).format(d);
};

function computeStockStatus(stock, minStock) {
    if (stock <= 0) return 'Agotado temporalmente';
    if (stock <= minStock) return 'Últimas unidades en tienda';
    return 'Disponible en tienda';
}

function getActorDisplayName() {
    return (staffProfile && staffProfile.displayName) || (currentUser && currentUser.uid) || 'Staff';
}

function showToast(msg, isError = false) {
    const t = $('toast');
    const m = $('toastMsg');
    if (!t || !m) return;
    m.textContent = msg;
    t.classList.toggle('error', isError);
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 3600);
}

function hideLoader() {
    const l = $('globalLoader');
    if (l) l.classList.add('hidden');
}

function stopListeners() {
    if (unsubProducts) { unsubProducts(); unsubProducts = null; }
    if (unsubMovements) { unsubMovements(); unsubMovements = null; }
    if (unsubStaff) { unsubStaff(); unsubStaff = null; }
}

// ==========================================================================
// AUTENTICACIÓN & VERIFICACIÓN RBAC (staff/{uid})
// ==========================================================================
async function verifyStaffAccess(user) {
    currentUser = user;
    staffProfile = null;
    stopListeners();

    if (!user) {
        $('adminContent').classList.add('hidden');
        $('staffSetupNotice').classList.add('hidden');
        $('loginOverlay').classList.remove('hidden');
        hideLoader();
        return;
    }

    try {
        const snap = await getDoc(doc(db, 'staff', user.uid));
        if (snap.exists() && snap.data().active === true && ['owner', 'admin', 'staff'].includes(snap.data().role)) {
            staffProfile = snap.data();
            $('staffNameBadge').textContent = `${staffProfile.displayName || user.email} (${staffProfile.role})`;
            if ($('tabBtnStaff')) $('tabBtnStaff').classList.toggle('hidden', staffProfile.role !== 'owner');
            $('loginOverlay').classList.add('hidden');
            $('staffSetupNotice').classList.add('hidden');
            $('adminContent').classList.remove('hidden');
            hideLoader();
            startRealtimeSync();
            loadAnnouncement();
            loadCloudinarySettings();
            return;
        }
    } catch (err) {
        console.warn('Error consultando perfil staff:', err);
    }

    // Autenticado en Firebase Auth pero sin documento en staff/{uid}
    $('adminContent').classList.add('hidden');
    $('loginOverlay').classList.remove('hidden');
    $('pendingUidCode').textContent = user.uid;
    $('staffSetupNotice').classList.remove('hidden');
    hideLoader();
}

function startRealtimeSync() {
    stopListeners();

    unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
        const rows = [];
        snap.forEach(d => rows.push({ id: d.id, ...d.data() }));
        rows.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'es'));
        productsList = rows;
        renderKPIs();
        renderInventoryTable();
    }, (err) => {
        console.error('Error escuchando products:', err);
        showToast('Error de permisos al leer inventario.', true);
    });

    const movQ = query(collection(db, 'stock_movements'), orderBy('createdAt', 'desc'), limit(60));
    unsubMovements = onSnapshot(movQ, (snap) => {
        const rows = [];
        snap.forEach(d => rows.push({ id: d.id, ...d.data() }));
        movementsList = rows;
        renderMovementsTable();
    }, (err) => {
        console.error('Error escuchando stock_movements:', err);
    });

    if (staffProfile && staffProfile.role === 'owner') {
        unsubStaff = onSnapshot(collection(db, 'staff'), (snap) => {
            const rows = [];
            snap.forEach(d => rows.push({ uid: d.id, ...d.data() }));
            rows.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'es'));
            staffList = rows;
            renderStaffTable();
        }, (err) => {
            console.error('Error escuchando staff:', err);
        });
    }
}

// ==========================================================================
// GESTIÓN DE EQUIPO / STAFF (EXCLUSIVO OWNER)
// ==========================================================================
function renderStaffTable() {
    const tbody = $('staffTableBody');
    if (!tbody) return;
    if (!staffList.length) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--muted);">Sin miembros registrados.</td></tr>';
        return;
    }

    tbody.innerHTML = staffList.map(s => {
        const isMe = currentUser && s.uid === currentUser.uid;
        return `
            <tr>
                <td>
                    <strong>${esc(s.displayName)}</strong> ${isMe ? '<small style="color:var(--gold);">(Tú)</small>' : ''}<br>
                    <small style="color:var(--muted);">${esc(s.email)}</small>
                </td>
                <td><span class="pill pill-muted">${esc(s.role)}</span></td>
                <td>${s.active ? '<span class="pill pill-ok">Activo</span>' : '<span class="pill pill-danger">Pausado</span>'}</td>
                <td>
                    ${isMe
                        ? '<small style="color:var(--muted);">Protegido</small>'
                        : `<div style="display:flex; gap:6px;">
                            <button type="button" class="btn btn-outline btn-sm" data-toggle-staff="${esc(s.uid)}">${s.active ? 'Pausar' : 'Activar'}</button>
                            <button type="button" class="btn btn-outline btn-sm" data-del-staff="${esc(s.uid)}" style="color:var(--danger);"><i class="fa-regular fa-trash-can"></i></button>
                           </div>`}
                </td>
            </tr>
        `;
    }).join('');

    tbody.querySelectorAll('[data-toggle-staff]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const uid = btn.getAttribute('data-toggle-staff');
            const member = staffList.find(m => m.uid === uid);
            if (!member) return;
            try {
                await updateDoc(doc(db, 'staff', uid), {
                    email: member.email,
                    displayName: member.displayName,
                    role: member.role,
                    active: !member.active,
                    updatedAt: serverTimestamp(),
                    updatedBy: getActorDisplayName()
                });
                showToast(`Acceso de ${member.displayName} ${!member.active ? 'activado' : 'pausado'}.`);
            } catch (err) {
                showToast('Error actualizando acceso: ' + err.message, true);
            }
        });
    });

    tbody.querySelectorAll('[data-del-staff]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const uid = btn.getAttribute('data-del-staff');
            const member = staffList.find(m => m.uid === uid);
            if (!confirm(`¿Revocar el acceso de ${member ? member.displayName : uid}?`)) return;
            try {
                await deleteDoc(doc(db, 'staff', uid));
                showToast('Acceso eliminado.');
            } catch (err) {
                showToast('Error eliminando acceso: ' + err.message, true);
            }
        });
    });
}

async function handleSaveStaff(e) {
    e.preventDefault();
    const uid = $('staffUid').value.trim();
    const displayName = $('staffName').value.trim();
    const email = $('staffEmail').value.trim();
    const role = $('staffRole').value;
    if (!uid || !displayName || !email) {
        showToast('Completa UID, nombre y correo.', true);
        return;
    }
    try {
        await setDoc(doc(db, 'staff', uid), {
            email,
            displayName,
            role,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: getActorDisplayName()
        });
        $('staffForm').reset();
        showToast(`¡${displayName} ya tiene acceso al panel!`);
    } catch (err) {
        showToast('Error autorizando usuario: ' + err.message, true);
    }
}

// ==========================================================================
// RENDER KPIs, TABLA INVENTARIO Y MOVIMIENTOS
// ==========================================================================
function renderKPIs() {
    const active = productsList.filter(p => p.active !== false);
    const totalUnits = active.reduce((acc, p) => acc + (Number(p.stock) || 0), 0);
    const low = active.filter(p => Number(p.stock) > 0 && Number(p.stock) <= (Number(p.min_stock) || 2)).length;
    const out = active.filter(p => Number(p.stock) <= 0).length;

    $('kpiActive').textContent = String(active.length);
    $('kpiUnits').textContent = String(totalUnits);
    $('kpiLow').textContent = String(low);
    $('kpiOut').textContent = String(out);
}

function renderInventoryTable() {
    const tbody = $('inventoryTableBody');
    if (!tbody) return;
    const q = ($('invSearch').value || '').trim().toLowerCase();
    const filter = $('invFilter').value || 'all';

    const filtered = productsList.filter(p => {
        const stock = Number(p.stock) || 0;
        const min = Number(p.min_stock) || 2;
        if (filter === 'low' && !(stock > 0 && stock <= min && p.active !== false)) return false;
        if (filter === 'out' && !(stock <= 0 && p.active !== false)) return false;
        if (filter === 'inactive' && p.active !== false) return false;
        if (q) {
            const hay = `${p.title || ''} ${p.sku || ''} ${p.brand || ''} ${p.format || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center; padding:34px; color:var(--muted);">
                    ${productsList.length === 0
                        ? 'Aún no hay productos en Firestore. Haz clic en <strong>«Cargar 10 Royal Canin»</strong> arriba para importar tu catálogo inicial en 1 clic.'
                        : 'No hay productos que coincidan con el filtro.'}
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const stock = Number(p.stock) || 0;
        const min = Number(p.min_stock) || 2;
        const imgPath = p.image && !p.image.startsWith('http') && !p.image.startsWith('/') ? `../${p.image}` : (p.image || '../Logo.png');

        let stockPill = `<span class="pill pill-ok">${stock} uds</span>`;
        if (stock <= 0) stockPill = `<span class="pill pill-danger">Agotado (0)</span>`;
        else if (stock <= min) stockPill = `<span class="pill pill-warn">Bajo (${stock})</span>`;

        const webStatus = p.active !== false
            ? `<span class="pill pill-ok">Visible</span>`
            : `<span class="pill pill-muted">Oculto</span>`;

        const priceHtml = Number(p.sale_price) > 0 && Number(p.price) > 0 && Number(p.sale_price) < Number(p.price)
            ? `<strong>${formatCLP(p.sale_price)}</strong><br><small style="text-decoration:line-through; color:var(--muted);">${formatCLP(p.price)}</small>`
            : `<strong>${formatCLP(p.price)}</strong>`;

        return `
            <tr>
                <td>
                    <div class="prod-cell">
                        <img class="prod-thumb" src="${esc(imgPath)}" alt="${esc(p.title)}" onerror="this.src='../Logo.png'">
                        <div>
                            <strong style="display:block; line-height:1.25;">${esc(p.title)}</strong>
                            <small style="color:var(--muted);">${esc(p.brand)} · SKU ${esc(p.sku)}</small>
                        </div>
                    </div>
                </td>
                <td>${esc(p.format || '—')}</td>
                <td>${priceHtml}</td>
                <td>${stockPill}</td>
                <td>${webStatus}</td>
                <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-sale" data-pos-sale="${esc(p.id)}" ${stock <= 0 ? 'disabled style="opacity:0.45;"' : ''}>-1 Venta</button>
                        <button type="button" class="btn btn-restock" data-pos-restock="${esc(p.id)}">+ Stock</button>
                    </div>
                </td>
                <td>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${esc(p.id)}" title="Editar"><i class="fa-solid fa-pen"></i></button>
                        <button type="button" class="btn btn-outline btn-sm" data-del-prod="${esc(p.id)}" title="Eliminar" style="color:var(--danger);"><i class="fa-regular fa-trash-can"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    tbody.querySelectorAll('[data-pos-sale]').forEach(btn => {
        btn.addEventListener('click', () => adjustStockAtomic(btn.getAttribute('data-pos-sale'), -1, 'sale_pos', 'Venta presencial en tienda (SumUp/Caja)'));
    });

    tbody.querySelectorAll('[data-pos-restock]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-pos-restock');
            const prod = productsList.find(x => x.id === id);
            const raw = prompt(`¿Cuántas unidades ingresan de "${prod ? prod.title : ''}"?`, '5');
            if (raw === null) return;
            const qty = parseInt(raw, 10);
            if (!Number.isInteger(qty) || qty <= 0) {
                showToast('Ingresa un número entero mayor a 0.', true);
                return;
            }
            const reason = prompt('Motivo o proveedor (opcional):', 'Reposición de proveedor') || 'Reposición de stock';
            adjustStockAtomic(id, qty, 'restock', reason);
        });
    });

    tbody.querySelectorAll('[data-edit-prod]').forEach(btn => {
        btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-edit-prod')));
    });

    tbody.querySelectorAll('[data-del-prod]').forEach(btn => {
        btn.addEventListener('click', () => deleteProduct(btn.getAttribute('data-del-prod')));
    });
}

function renderMovementsTable() {
    const tbody = $('movementsTableBody');
    if (!tbody) return;
    if (!movementsList.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:28px; color:var(--muted);">Aún no hay movimientos registrados.</td></tr>';
        return;
    }

    const typeLabels = {
        sale_pos: '<span class="pill pill-danger">Venta presencial</span>',
        restock: '<span class="pill pill-ok">Reposición</span>',
        initial: '<span class="pill pill-muted">Carga inicial</span>',
        adjustment: '<span class="pill pill-warn">Ajuste manual</span>'
    };

    tbody.innerHTML = movementsList.map(m => `
        <tr>
            <td style="white-space:nowrap;">${esc(formatChileDate(m.createdAt))}</td>
            <td><strong>${esc(m.productTitle)}</strong><br><small style="color:var(--muted);">${esc(m.sku)}</small></td>
            <td>${typeLabels[m.type] || esc(m.type)}</td>
            <td style="font-weight:700; color:${m.delta < 0 ? 'var(--danger)' : 'var(--success)'};">${m.delta > 0 ? '+' : ''}${m.delta}</td>
            <td>${m.previousStock} → <strong>${m.newStock}</strong></td>
            <td>${esc(m.reason || '—')}</td>
            <td><small>${esc(m.actorEmail || '')}</small></td>
        </tr>
    `).join('');
}

// ==========================================================================
// OPERACIONES ATÓMICAS DE STOCK (runTransaction + stock_movements)
// ==========================================================================
async function adjustStockAtomic(productId, delta, type, reason) {
    if (!currentUser || !Number.isInteger(delta) || delta === 0) return;

    const prodRef = doc(db, 'products', productId);
    const movRef = doc(collection(db, 'stock_movements'));

    try {
        const result = await runTransaction(db, async (tx) => {
            const snap = await tx.get(prodRef);
            if (!snap.exists()) throw new Error('Producto no encontrado.');
            const data = snap.data();
            const prevStock = Number(data.stock) || 0;
            const minStock = Number(data.min_stock) || 2;
            const newStock = prevStock + delta;

            if (newStock < 0) throw new Error('No hay suficiente stock para descontar.');

            tx.update(prodRef, {
                stock: newStock,
                in_stock: newStock > 0,
                stock_status: computeStockStatus(newStock, minStock),
                updatedAt: serverTimestamp(),
                updatedBy: getActorDisplayName()
            });

            tx.set(movRef, {
                productId,
                sku: data.sku || productId,
                productTitle: data.title || 'Producto',
                type,
                delta,
                previousStock: prevStock,
                newStock,
                reason: String(reason || '').slice(0, 300),
                actorUid: currentUser.uid,
                actorEmail: currentUser.email,
                createdAt: serverTimestamp()
            });

            return { title: data.title, newStock };
        });

        showToast(`${result.title}: stock actualizado a ${result.newStock} uds.`);
    } catch (err) {
        console.error('Error en transacción de stock:', err);
        showToast(err.message || 'No se pudo actualizar el stock.', true);
    }
}

// ==========================================================================
// CREAR / EDITAR / ELIMINAR PRODUCTO
// ==========================================================================
function updateProductPreviewImg(val) {
    const img = $('prodImagePreview');
    if (!img) return;
    const v = String(val || '').trim();
    if (!v) { img.src = '../Logo.png'; return; }
    img.src = (!v.startsWith('http') && !v.startsWith('/')) ? `../${v}` : v;
}

function openProductModal(id = null) {
    const form = $('productForm');
    form.reset();
    $('prodId').value = id || '';
    $('productModalTitle').textContent = id ? 'Editar Producto' : 'Nuevo Producto';
    $('photoUploadStatus').textContent = '';
    updateProductPreviewImg('');

    if (id) {
        const p = productsList.find(x => x.id === id);
        if (p) {
            $('prodTitle').value = p.title || '';
            $('prodSku').value = p.sku || '';
            $('prodBrand').value = p.brand || '';
            $('prodFormat').value = p.format || '';
            $('prodSpecies').value = p.species || 'perros';
            $('prodCategory').value = p.category || 'alimentos-secos';
            $('prodPrice').value = p.price ?? '';
            $('prodSalePrice').value = p.sale_price ?? '';
            $('prodStock').value = Number(p.stock) || 0;
            $('prodMinStock').value = Number(p.min_stock) || 2;
            $('prodLine').value = p.line || '';
            $('prodStage').value = p.stage || '';
            $('prodImage').value = p.image || '';
            updateProductPreviewImg(p.image || '');
            $('prodDesc').value = p.short_desc || '';
            $('prodNote').value = p.note || '';
            $('prodActive').checked = p.active !== false;
            $('prodFeatured').checked = p.featured === true;
            $('prodNew').checked = p.is_new === true;
            $('prodVet').checked = p.vet_recommended === true;
            $('prodRx').checked = p.requires_prescription === true;
        }
    }
    $('productModal').classList.add('open');
}

function closeProductModal() {
    $('productModal').classList.remove('open');
}

function slugify(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || `prod-${Date.now()}`;
}

async function handleSaveProduct(e) {
    e.preventDefault();
    const existingId = $('prodId').value.trim();
    const sku = $('prodSku').value.trim();
    const title = $('prodTitle').value.trim();
    const brand = $('prodBrand').value.trim();
    const species = $('prodSpecies').value;
    const category = $('prodCategory').value;
    const stock = parseInt($('prodStock').value, 10);
    const minStock = parseInt($('prodMinStock').value, 10);

    if (!sku || !title || !brand || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(minStock) || minStock < 0) {
        showToast('Completa los campos obligatorios con valores válidos.', true);
        return;
    }

    const priceRaw = $('prodPrice').value.trim();
    const saleRaw = $('prodSalePrice').value.trim();
    const price = priceRaw === '' ? null : Number(priceRaw);
    const salePrice = saleRaw === '' ? null : Number(saleRaw);

    const payload = {
        sku,
        title,
        brand,
        line: $('prodLine').value.trim(),
        species,
        speciesLabel: SPECIES_LABELS[species] || 'Perros',
        stage: $('prodStage').value.trim(),
        category,
        categoryLabel: CATEGORY_LABELS[category] || category,
        format: $('prodFormat').value.trim(),
        price,
        sale_price: salePrice,
        stock,
        min_stock: minStock,
        stock_status: computeStockStatus(stock, minStock),
        in_stock: stock > 0,
        active: $('prodActive').checked,
        featured: $('prodFeatured').checked,
        is_new: $('prodNew').checked,
        vet_recommended: $('prodVet').checked,
        requires_prescription: $('prodRx').checked,
        image: $('prodImage').value.trim(),
        short_desc: $('prodDesc').value.trim(),
        note: $('prodNote').value.trim(),
        updatedAt: serverTimestamp(),
        updatedBy: getActorDisplayName()
    };

    try {
        if (existingId) {
            const prev = productsList.find(p => p.id === existingId);
            const prevStock = prev ? (Number(prev.stock) || 0) : stock;
            await updateDoc(doc(db, 'products', existingId), payload);

            if (prevStock !== stock) {
                await setDoc(doc(collection(db, 'stock_movements')), {
                    productId: existingId,
                    sku,
                    productTitle: title,
                    type: 'adjustment',
                    delta: stock - prevStock,
                    previousStock: prevStock,
                    newStock: stock,
                    reason: 'Ajuste manual desde ficha de edición',
                    actorUid: currentUser.uid,
                    actorEmail: currentUser.email,
                    createdAt: serverTimestamp()
                });
            }
            showToast('Producto actualizado en tiempo real.');
        } else {
            const newId = slugify(`${brand}-${title}-${sku}`);
            await setDoc(doc(db, 'products', newId), {
                ...payload,
                benefits: [],
                createdAt: serverTimestamp()
            });
            if (stock > 0) {
                await setDoc(doc(collection(db, 'stock_movements')), {
                    productId: newId,
                    sku,
                    productTitle: title,
                    type: 'initial',
                    delta: stock,
                    previousStock: 0,
                    newStock: stock,
                    reason: 'Alta inicial de producto',
                    actorUid: currentUser.uid,
                    actorEmail: currentUser.email,
                    createdAt: serverTimestamp()
                });
            }
            showToast('Producto creado y publicado.');
        }
        closeProductModal();
    } catch (err) {
        console.error('Error guardando producto:', err);
        showToast('Error al guardar: ' + (err.message || err.code), true);
    }
}

async function deleteProduct(id) {
    const prod = productsList.find(p => p.id === id);
    if (!confirm(`¿Eliminar "${prod ? prod.title : id}" del catálogo?`)) return;
    try {
        await deleteDoc(doc(db, 'products', id));
        showToast('Producto eliminado.');
    } catch (err) {
        showToast('No se pudo eliminar: ' + err.message, true);
    }
}

// ==========================================================================
// CARGAR LOS 10 PRODUCTOS INICIALES ROYAL CANIN EN FIRESTORE
// ==========================================================================
async function seedInitialCatalog() {
    const initial = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
    if (!initial.length) { showToast('No se encontró el catálogo base.', true); return; }
    if (!confirm(`Se subirán los productos faltantes de los ${initial.length} Royal Canin base a Firestore (con stock inicial 5 uds para que luego ajustes tus existencias reales). ¿Continuar?`)) return;

    let added = 0;
    try {
        for (const item of initial) {
            const ref = doc(db, 'products', item.id);
            const snap = await getDoc(ref);
            if (snap.exists()) continue;

            const stock = 5;
            const minStock = 2;
            await setDoc(ref, {
                sku: item.sku,
                title: item.title,
                brand: item.brand,
                line: item.line || '',
                species: item.species || 'perros',
                speciesLabel: item.speciesLabel || 'Perros',
                stage: item.stage || '',
                category: item.category || 'alimentos-secos',
                categoryLabel: item.categoryLabel || 'Alimentos Secos',
                format: item.format || '',
                price: item.price ?? null,
                sale_price: item.sale_price ?? null,
                stock,
                min_stock: minStock,
                stock_status: computeStockStatus(stock, minStock),
                in_stock: true,
                active: true,
                featured: item.featured === true,
                is_new: item.is_new === true,
                vet_recommended: item.vet_recommended === true,
                requires_prescription: item.requires_prescription === true,
                image: item.image || '',
                short_desc: item.short_desc || '',
                benefits: Array.isArray(item.benefits) ? item.benefits : [],
                note: item.note || '',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                updatedBy: getActorDisplayName()
            });

            await setDoc(doc(collection(db, 'stock_movements')), {
                productId: item.id,
                sku: item.sku,
                productTitle: item.title,
                type: 'initial',
                delta: stock,
                previousStock: 0,
                newStock: stock,
                reason: 'Migración inicial Royal Canin a Firebase',
                actorUid: currentUser.uid,
                actorEmail: currentUser.email,
                createdAt: serverTimestamp()
            });
            added++;
        }
        showToast(added > 0 ? `¡Listo! ${added} productos cargados en Firebase.` : 'Todos los productos iniciales ya existían en Firebase.');
    } catch (err) {
        console.error('Error sembrando catálogo:', err);
        showToast('Error al cargar catálogo inicial: ' + err.message, true);
    }
}

// ==========================================================================
// IMPORTAR & EXPORTAR CSV / EXCEL
// ==========================================================================
function downloadCsv(filename, headers, rows) {
    const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map(r => r.map(escapeCsv).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function exportInventoryCsv() {
    const headers = ['sku', 'title', 'brand', 'species', 'category', 'format', 'price', 'sale_price', 'stock', 'min_stock', 'image', 'active'];
    const rows = productsList.map(p => [
        p.sku, p.title, p.brand, p.species, p.category, p.format || '',
        p.price ?? '', p.sale_price ?? '', p.stock ?? 0, p.min_stock ?? 2, p.image || '', p.active !== false ? 'true' : 'false'
    ]);
    downloadCsv(`inventario-elpekines-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

function exportMovementsCsv() {
    const headers = ['fecha', 'sku', 'producto', 'tipo', 'variacion', 'stock_anterior', 'stock_nuevo', 'motivo', 'responsable'];
    const rows = movementsList.map(m => [
        formatChileDate(m.createdAt), m.sku, m.productTitle, m.type, m.delta, m.previousStock, m.newStock, m.reason || '', m.actorEmail || ''
    ]);
    downloadCsv(`movimientos-elpekines-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
        else if (ch === '"') inQuotes = !inQuotes;
        else if ((ch === ',' || ch === ';') && !inQuotes) { result.push(current.trim()); current = ''; }
        else current += ch;
    }
    result.push(current.trim());
    return result;
}

async function handleCsvImport(file) {
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) { showToast('El archivo CSV debe incluir encabezados y al menos 1 producto.', true); return; }

    const headers = parseCsvLine(lines[0]).map(h => h.replace(/^\uFEFF/, '').toLowerCase());
    const idx = (name) => headers.indexOf(name);
    if (idx('sku') < 0 || idx('title') < 0 || idx('brand') < 0) {
        showToast('El CSV debe tener al menos las columnas: sku, title, brand.', true);
        return;
    }

    let ok = 0;
    let errors = 0;
    for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const sku = cols[idx('sku')] || '';
        const title = cols[idx('title')] || '';
        const brand = cols[idx('brand')] || '';
        if (!sku || !title || !brand) { errors++; continue; }

        const speciesRaw = (cols[idx('species')] || 'perros').toLowerCase();
        const species = ['perros', 'gatos', 'ambos'].includes(speciesRaw) ? speciesRaw : 'perros';
        const category = cols[idx('category')] || 'alimentos-secos';
        const stock = Math.max(0, parseInt(cols[idx('stock')] || '0', 10) || 0);
        const minStock = Math.max(0, parseInt(cols[idx('min_stock')] || '2', 10) || 2);
        const priceVal = cols[idx('price')] ? Number(cols[idx('price')]) : null;
        const saleVal = cols[idx('sale_price')] ? Number(cols[idx('sale_price')]) : null;
        const activeStr = (cols[idx('active')] || 'true').toLowerCase();
        const active = activeStr !== 'false' && activeStr !== '0';

        const existing = productsList.find(p => p.sku.toLowerCase() === sku.toLowerCase());
        const docId = existing ? existing.id : slugify(`${brand}-${sku}`);

        try {
            const data = {
                sku, title, brand,
                species, speciesLabel: SPECIES_LABELS[species],
                category, categoryLabel: CATEGORY_LABELS[category] || category,
                format: idx('format') >= 0 ? (cols[idx('format')] || '') : '',
                price: Number.isFinite(priceVal) ? priceVal : null,
                sale_price: Number.isFinite(saleVal) ? saleVal : null,
                stock, min_stock: minStock,
                stock_status: computeStockStatus(stock, minStock),
                in_stock: stock > 0,
                active,
                image: idx('image') >= 0 ? (cols[idx('image')] || '') : '',
                updatedAt: serverTimestamp(),
                updatedBy: getActorDisplayName()
            };
            if (existing) {
                await updateDoc(doc(db, 'products', docId), data);
            } else {
                await setDoc(doc(db, 'products', docId), { ...data, createdAt: serverTimestamp() });
            }
            ok++;
        } catch {
            errors++;
        }
    }
    showToast(`Importación terminada: ${ok} procesados${errors ? `, ${errors} con error` : ''}.`, errors > 0 && ok === 0);
}

// ==========================================================================
// AVISO SUPERIOR DE LA WEB (site_settings/announcement)
// ==========================================================================
async function loadAnnouncement() {
    try {
        const snap = await getDoc(doc(db, 'site_settings', 'announcement'));
        if (snap.exists()) {
            const d = snap.data();
            $('annBadge').value = d.badge || '';
            $('annText').value = d.text || '';
            $('annActive').checked = d.active !== false;
        }
    } catch (err) {
        console.warn('No se pudo cargar aviso:', err);
    }
}

async function handleSaveAnnouncement(e) {
    e.preventDefault();
    try {
        await setDoc(doc(db, 'site_settings', 'announcement'), {
            badge: $('annBadge').value.trim(),
            text: $('annText').value.trim(),
            active: $('annActive').checked,
            updatedAt: serverTimestamp(),
            updatedBy: getActorDisplayName()
        });
        showToast('Barra de avisos actualizada en toda la web.');
    } catch (err) {
        showToast('Error al guardar aviso: ' + err.message, true);
    }
}

// ==========================================================================
// SUBIDA DIRECTA DE FOTOS CON CLOUDINARY (COMPRESIÓN EN CLIENTE + CDN)
// ==========================================================================
async function loadCloudinarySettings() {
    try {
        const snap = await getDoc(doc(db, 'site_settings', 'cloudinary'));
        if (snap.exists()) {
            const d = snap.data();
            cloudinaryConfig.cloudName = (d.badge || '').trim();
            cloudinaryConfig.uploadPreset = (d.text || '').trim();
            if ($('cldCloudName')) $('cldCloudName').value = cloudinaryConfig.cloudName;
            if ($('cldUploadPreset')) $('cldUploadPreset').value = cloudinaryConfig.uploadPreset;
        }
    } catch (err) {
        console.warn('No se pudo cargar config Cloudinary:', err);
    }
}

async function handleSaveCloudinary(e) {
    e.preventDefault();
    const cloudName = $('cldCloudName').value.trim();
    const uploadPreset = $('cldUploadPreset').value.trim();
    if (!cloudName || !uploadPreset) {
        showToast('Ingresa tu Cloud Name y Upload Preset de Cloudinary.', true);
        return;
    }
    try {
        await setDoc(doc(db, 'site_settings', 'cloudinary'), {
            badge: cloudName,
            text: uploadPreset,
            active: true,
            updatedAt: serverTimestamp(),
            updatedBy: getActorDisplayName()
        });
        cloudinaryConfig = { cloudName, uploadPreset };
        showToast('Cloudinary guardado. ¡Ya puedes subir fotos directo desde el panel!');
    } catch (err) {
        showToast('Error guardando Cloudinary: ' + err.message, true);
    }
}

async function compressImageBeforeUpload(file, maxSide = 1200, quality = 0.86) {
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            let { width, height } = img;
            if (width > maxSide || height > maxSide) {
                const ratio = Math.min(maxSide / width, maxSide / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            canvas.toBlob((blob) => resolve(blob || file), 'image/webp', quality);
        };
        img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
    });
}

async function handleProductPhotoUpload(file) {
    if (!file) return;
    if (!cloudinaryConfig.cloudName || !cloudinaryConfig.uploadPreset) {
        showToast('Primero ingresa tu Cloud Name y Upload Preset en la pestaña "Aviso y Fotos (Cloudinary)".', true);
        return;
    }

    const statusEl = $('photoUploadStatus');
    const btn = $('btnUploadProductPhoto');
    if (statusEl) statusEl.textContent = 'Optimizando y subiendo...';
    if (btn) btn.disabled = true;

    try {
        const optimizedBlob = await compressImageBeforeUpload(file);
        const fd = new FormData();
        fd.append('file', optimizedBlob, `producto-${Date.now()}.webp`);
        fd.append('upload_preset', cloudinaryConfig.uploadPreset);
        fd.append('folder', 'elpekines-petshop');

        const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryConfig.cloudName)}/image/upload`, {
            method: 'POST',
            body: fd
        });
        const data = await res.json();
        if (!res.ok || !data.secure_url) {
            throw new Error((data.error && data.error.message) || 'Error en Cloudinary');
        }

        // Insertar optimización automática de entrega (f_auto,q_auto)
        const optimizedUrl = data.secure_url.replace('/upload/', '/upload/f_auto,q_auto/');
        $('prodImage').value = optimizedUrl;
        updateProductPreviewImg(optimizedUrl);
        if (statusEl) statusEl.textContent = 'Foto subida y optimizada';
        showToast('Foto subida correctamente. Recuerda presionar "Guardar Producto".');
    } catch (err) {
        console.error('Error subiendo a Cloudinary:', err);
        if (statusEl) statusEl.textContent = 'Error al subir';
        showToast('No se pudo subir la foto: ' + err.message, true);
    } finally {
        if (btn) btn.disabled = false;
    }
}

// ==========================================================================
// INICIALIZACIÓN DE EVENTOS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Login form
    $('adminLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = $('adminEmailInput').value.trim();
        const pass = $('adminPassInput').value;
        $('loginBtnText').textContent = 'Ingresando...';
        try {
            await signInWithEmailAndPassword(auth, email, pass);
            showToast('Sesión iniciada.');
        } catch (err) {
            let msg = 'Credenciales incorrectas o usuario no registrado en Firebase Auth.';
            if (err.code === 'auth/too-many-requests') msg = 'Demasiados intentos. Espera unos minutos.';
            showToast(msg, true);
        } finally {
            $('loginBtnText').textContent = 'Acceder al Panel';
        }
    });

    $('btnResetPassword').addEventListener('click', async () => {
        const email = $('adminEmailInput').value.trim();
        if (!email) { showToast('Escribe tu correo arriba primero.', true); return; }
        try {
            await sendPasswordResetEmail(auth, email);
            showToast('Correo de recuperación enviado. Revisa tu bandeja.');
        } catch (err) {
            showToast('No se pudo enviar recuperación: ' + err.message, true);
        }
    });

    $('btnLogout').addEventListener('click', () => signOut(auth));
    $('btnSignOutSetup').addEventListener('click', () => signOut(auth));
    $('btnRetryAccess').addEventListener('click', () => verifyStaffAccess(auth.currentUser));
    $('btnCopyUid').addEventListener('click', () => {
        navigator.clipboard.writeText($('pendingUidCode').textContent).then(() => showToast('UID copiado al portapapeles.'));
    });

    // Tabs
    document.querySelectorAll('[data-admin-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-admin-tab');
            document.querySelectorAll('[data-admin-tab]').forEach(b => b.classList.toggle('active', b === btn));
            ['inventoryTab', 'movementsTab', 'settingsTab', 'staffTab'].forEach(id => {
                if ($(id)) $(id).classList.toggle('hidden', id !== target);
            });
        });
    });

    // Inventario controls
    $('invSearch').addEventListener('input', renderInventoryTable);
    $('invFilter').addEventListener('change', renderInventoryTable);
    $('btnNewProduct').addEventListener('click', () => openProductModal(null));
    $('closeProductModal').addEventListener('click', closeProductModal);
    $('cancelProductModal').addEventListener('click', closeProductModal);
    $('productForm').addEventListener('submit', handleSaveProduct);
    $('btnSeedInitial').addEventListener('click', seedInitialCatalog);
    $('btnExportCsv').addEventListener('click', exportInventoryCsv);
    $('btnExportMovements').addEventListener('click', exportMovementsCsv);
    $('btnImportCsv').addEventListener('click', () => $('csvFileInput').click());
    $('csvFileInput').addEventListener('change', (e) => {
        handleCsvImport(e.target.files[0]);
        e.target.value = '';
    });

    // Aviso web, Cloudinary y Equipo
    $('announcementForm').addEventListener('submit', handleSaveAnnouncement);
    $('cloudinaryForm').addEventListener('submit', handleSaveCloudinary);
    if ($('staffForm')) $('staffForm').addEventListener('submit', handleSaveStaff);
    $('btnUploadProductPhoto').addEventListener('click', () => $('prodImageFile').click());
    $('prodImageFile').addEventListener('change', (e) => {
        handleProductPhotoUpload(e.target.files[0]);
        e.target.value = '';
    });
    $('prodImage').addEventListener('input', (e) => updateProductPreviewImg(e.target.value));

    onAuthStateChanged(auth, verifyStaffAccess);
});
