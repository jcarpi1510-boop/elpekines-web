/* ==========================================================================
   EL PEKINÉS — PET SHOP ONLINE (CATÁLOGO REAL, FILTROS, VARIANTES Y PAGINACIÓN)
   No inventa productos, marcas, stock ni precios. Consume PocketBase (`products`).
   ========================================================================== */

(function () {
    const PAGE_SIZE = 12;
    let allProducts = [];
    let state = {
        q: '',
        species: '',
        category: '',
        brand: '',
        maxPrice: 0,
        offersOnly: false,
        sort: 'featured',
        page: 1
    };

    const effectivePrice = (p) => {
        const sale = Number(p.sale_price) || 0;
        const base = Number(p.price) || 0;
        return sale > 0 && sale < base ? sale : base;
    };

    const getImageUrl = (p) => {
        if (p.image && typeof window.pb !== 'undefined') {
            return window.pb.files.getUrl(p, p.image);
        }
        return 'Logo.png';
    };

    function populateBrands(products) {
        const select = document.getElementById('filterBrand');
        if (!select) return;
        const brands = [...new Set(products.map(p => (p.brand || '').trim()).filter(Boolean))].sort();
        select.innerHTML = '<option value="">Todas las marcas</option>' +
            brands.map(b => `<option value="${window.ElPekines.escapeHtml(b)}">${window.ElPekines.escapeHtml(b)}</option>`).join('');
    }

    function applyFilters() {
        const q = state.q.toLowerCase();
        let list = allProducts.filter(p => {
            if (p.active === false) return false;
            if (state.species && (p.species || '').toLowerCase() !== state.species) return false;
            if (state.category && (p.category || '').toLowerCase() !== state.category) return false;
            if (state.brand && (p.brand || '') !== state.brand) return false;
            const price = effectivePrice(p);
            if (state.maxPrice > 0 && price > state.maxPrice) return false;
            if (state.offersOnly && !(Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price))) return false;
            if (q) {
                const hay = `${p.title || ''} ${p.brand || ''} ${p.sku || ''} ${p.description || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (state.sort === 'price-asc') list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
        else if (state.sort === 'price-desc') list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
        else if (state.sort === 'newest') list.sort((a, b) => new Date(b.created || 0) - new Date(a.created || 0));
        else list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));

        renderCatalog(list);
    }

    function renderCatalog(list) {
        const grid = document.getElementById('shopProductsGrid');
        const countEl = document.getElementById('shopResultsCount');
        const pagEl = document.getElementById('shopPagination');
        if (!grid) return;

        if (countEl) {
            countEl.textContent = `${list.length} ${list.length === 1 ? 'producto disponible' : 'productos disponibles'}`;
        }

        if (list.length === 0) {
            grid.innerHTML = `
                <div class="empty-catalog-box">
                    <i class="fa-solid fa-store"></i>
                    <h3>${allProducts.length === 0 ? 'Pet Shop disponible solo presencial por el momento' : 'No encontramos productos con esos filtros'}</h3>
                    <p>${allProducts.length === 0
                        ? 'Por el momento no contamos con compra online; te atendemos presencialmente en Los Jardines 22 Local 10, Ñuñoa. Escríbenos por WhatsApp para confirmar disponibilidad de alimentos, snacks o accesorios.'
                        : 'Prueba ajustando los filtros o limpiando la búsqueda.'}</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <a href="https://wa.me/56976018029?text=Hola%20El%20Pekin%C3%A9s!%20Quisiera%20consultar%20stock%20presencial%20en%20el%20Pet%20Shop." target="_blank" rel="noopener" class="btn btn-primary btn-sm">
                            <i class="fa-brands fa-whatsapp"></i> Consultar stock por WhatsApp
                        </a>
                        <a href="placas.html" class="btn btn-gold btn-sm">
                            <i class="fa-solid fa-id-badge"></i> Placas Personalizadas
                        </a>
                    </div>
                </div>
            `;
            if (pagEl) pagEl.innerHTML = '';
            return;
        }

        const totalPages = Math.ceil(list.length / PAGE_SIZE);
        state.page = Math.min(state.page, totalPages);
        const start = (state.page - 1) * PAGE_SIZE;
        const pageItems = list.slice(start, start + PAGE_SIZE);
        const esc = window.ElPekines.escapeHtml;
        const fmt = window.ElPekines.formatCLP;

        grid.innerHTML = pageItems.map(p => {
            const price = effectivePrice(p);
            const hasOffer = Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price);
            const outOfStock = typeof p.stock === 'number' && p.stock <= 0;
            const restricted = p.requires_prescription === true;

            return `
                <article class="product-card">
                    <div class="product-card-img" style="cursor:pointer;" data-open-product="${esc(p.id)}">
                        <img src="${getImageUrl(p)}" alt="${esc(p.title)}" loading="lazy" onerror="this.src='Logo.png'">
                    </div>
                    <div class="product-card-body">
                        <span class="product-brand">${esc(p.brand || 'El Pekinés')}</span>
                        <h3 class="product-title" style="cursor:pointer;" data-open-product="${esc(p.id)}">${esc(p.title)}</h3>
                        <div class="product-price">
                            ${fmt(price)}
                            ${hasOffer ? `<small style="text-decoration:line-through; color:var(--text-muted); font-weight:500; margin-left:6px;">${fmt(p.price)}</small>` : ''}
                        </div>
                        ${restricted
                            ? `<a href="veterinaria.html" class="btn btn-outline btn-sm">Requiere receta veterinaria</a>`
                            : outOfStock
                                ? `<button type="button" class="btn btn-outline btn-sm" disabled>Sin stock</button>`
                                : `<button type="button" class="btn btn-primary btn-sm" data-quick-add="${esc(p.id)}"><i class="fa-solid fa-cart-plus"></i> Agregar</button>`}
                    </div>
                </article>
            `;
        }).join('');

        grid.querySelectorAll('[data-open-product]').forEach(el => {
            el.addEventListener('click', () => openProductModal(el.getAttribute('data-open-product')));
        });

        grid.querySelectorAll('[data-quick-add]').forEach(btn => {
            btn.addEventListener('click', () => {
                const prod = allProducts.find(i => i.id === btn.getAttribute('data-quick-add'));
                if (!prod || prod.requires_prescription) return;
                window.ElPekines.CartStore.addItem({
                    id: prod.id,
                    sku: prod.sku || '',
                    title: prod.title,
                    price: effectivePrice(prod),
                    stock: typeof prod.stock === 'number' ? prod.stock : 1,
                    image: getImageUrl(prod)
                });
            });
        });

        if (pagEl) {
            if (totalPages <= 1) {
                pagEl.innerHTML = '';
            } else {
                pagEl.innerHTML = Array.from({ length: totalPages }, (_, i) => i + 1).map(n => `
                    <button type="button" class="btn ${n === state.page ? 'btn-primary' : 'btn-outline'} btn-sm" data-page="${n}">${n}</button>
                `).join('');
                pagEl.querySelectorAll('[data-page]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        state.page = Number(btn.getAttribute('data-page'));
                        applyFilters();
                        window.scrollTo({ top: 220, behavior: 'smooth' });
                    });
                });
            }
        }
    }

    function openProductModal(id) {
        const prod = allProducts.find(p => p.id === id);
        const modal = document.getElementById('productModal');
        const content = document.getElementById('productModalContent');
        if (!prod || !modal || !content) return;

        const esc = window.ElPekines.escapeHtml;
        const fmt = window.ElPekines.formatCLP;
        const price = effectivePrice(prod);
        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        const restricted = prod.requires_prescription === true;

        content.innerHTML = `
            <div class="product-modal-grid">
                <div style="border-radius:var(--radius-md); overflow:hidden; background:var(--brand-softwhite);">
                    <img src="${getImageUrl(prod)}" alt="${esc(prod.title)}" onerror="this.src='Logo.png'">
                </div>
                <div>
                    <span class="product-brand">${esc(prod.brand || 'El Pekinés')} ${prod.sku ? `· SKU ${esc(prod.sku)}` : ''}</span>
                    <h2 style="font-size:1.6rem; margin:6px 0 12px;">${esc(prod.title)}</h2>
                    <div style="font-size:1.45rem; font-weight:700; color:var(--brand-ink); margin-bottom:14px;">${fmt(price)}</div>
                    <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:18px;">${esc(prod.description || 'Producto disponible en Pet Shop El Pekinés Ñuñoa.')}</p>
                    ${variants.length > 0 ? `
                        <div class="field-row" style="margin-bottom:16px;">
                            <label for="modalVariantSelect">Formato / Variante</label>
                            <select id="modalVariantSelect" class="filter-select">
                                ${variants.map((v, i) => `<option value="${i}">${esc(v.label)} — ${fmt(v.price || price)}</option>`).join('')}
                            </select>
                        </div>
                    ` : ''}
                    ${restricted
                        ? `<div class="policy-callout"><strong>Venta restringida:</strong> Este producto requiere receta médico-veterinaria y dispensación presencial.</div>`
                        : `<button type="button" id="modalAddBtn" class="btn btn-primary" style="width:100%;"><i class="fa-solid fa-cart-plus"></i> Agregar al carrito</button>`}
                </div>
            </div>
        `;

        const addBtn = document.getElementById('modalAddBtn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                const vSel = document.getElementById('modalVariantSelect');
                const chosen = vSel && variants[Number(vSel.value)] ? variants[Number(vSel.value)] : null;
                window.ElPekines.CartStore.addItem({
                    id: prod.id,
                    variantKey: chosen ? `${prod.id}::${chosen.sku || chosen.label}` : prod.id,
                    sku: chosen ? (chosen.sku || prod.sku) : (prod.sku || ''),
                    variantLabel: chosen ? chosen.label : '',
                    title: prod.title,
                    price: chosen && chosen.price ? Number(chosen.price) : price,
                    stock: chosen && typeof chosen.stock === 'number' ? chosen.stock : (typeof prod.stock === 'number' ? prod.stock : 1),
                    image: getImageUrl(prod)
                });
                modal.classList.remove('open');
            });
        }

        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
    }

    function bindEvents() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('q')) {
            state.q = params.get('q');
            const si = document.getElementById('shopSearchInput');
            if (si) si.value = state.q;
        }
        if (params.get('ofertas') === '1') {
            state.offersOnly = true;
            const cb = document.getElementById('filterOffersOnly');
            if (cb) cb.checked = true;
        }

        const searchInput = document.getElementById('shopSearchInput');
        if (searchInput) searchInput.addEventListener('input', (e) => { state.q = e.target.value.trim(); state.page = 1; applyFilters(); });

        document.querySelectorAll('[data-species]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-species]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.species = btn.getAttribute('data-species');
                state.page = 1;
                applyFilters();
            });
        });

        const cat = document.getElementById('filterCategory');
        if (cat) cat.addEventListener('change', (e) => { state.category = e.target.value; state.page = 1; applyFilters(); });

        const brand = document.getElementById('filterBrand');
        if (brand) brand.addEventListener('change', (e) => { state.brand = e.target.value; state.page = 1; applyFilters(); });

        const maxP = document.getElementById('filterMaxPrice');
        if (maxP) maxP.addEventListener('input', (e) => { state.maxPrice = Number(e.target.value) || 0; state.page = 1; applyFilters(); });

        const offers = document.getElementById('filterOffersOnly');
        if (offers) offers.addEventListener('change', (e) => { state.offersOnly = e.target.checked; state.page = 1; applyFilters(); });

        const sort = document.getElementById('shopSortSelect');
        if (sort) sort.addEventListener('change', (e) => { state.sort = e.target.value; applyFilters(); });

        const reset = document.getElementById('btnResetFilters');
        if (reset) {
            reset.addEventListener('click', () => {
                state = { q: '', species: '', category: '', brand: '', maxPrice: 0, offersOnly: false, sort: 'featured', page: 1 };
                if (searchInput) searchInput.value = '';
                if (cat) cat.value = '';
                if (brand) brand.value = '';
                if (maxP) maxP.value = '';
                if (offers) offers.checked = false;
                if (sort) sort.value = 'featured';
                document.querySelectorAll('[data-species]').forEach(b => b.classList.toggle('active', b.getAttribute('data-species') === ''));
                applyFilters();
            });
        }

        const toggleBtn = document.getElementById('btnToggleMobileFilters');
        const panel = document.getElementById('shopFiltersPanel');
        if (toggleBtn && panel) {
            toggleBtn.addEventListener('click', () => panel.classList.toggle('mobile-open'));
        }

        const modal = document.getElementById('productModal');
        const closeBtn = document.getElementById('closeProductModal');
        if (closeBtn && modal) {
            closeBtn.addEventListener('click', () => modal.classList.remove('open'));
            modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
        }
    }

    async function loadProducts() {
        if (typeof window.pb !== 'undefined') {
            try {
                allProducts = await window.pb.collection('products').getFullList({
                    filter: 'active = true',
                    sort: '-created'
                });
            } catch {
                allProducts = [];
            }
        }
        populateBrands(allProducts);
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        loadProducts();
    });
})();
