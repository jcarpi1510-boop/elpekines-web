/* ==========================================================================
   EL PEKINÉS — PET SHOP (CATÁLOGO REAL CON TARJETAS COMERCIALES Y FILTROS)
   Lee el catálogo verificado `window.ELPEKINES_CATALOG` sin errores CORS.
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
        if (sale > 0 && sale < base) return sale;
        return base > 0 ? base : 0;
    };

    function populateBrands(products) {
        const select = document.getElementById('filterBrand');
        if (!select) return;
        const counts = {};
        products.forEach(p => {
            const b = (p.brand || '').trim();
            if (b) counts[b] = (counts[b] || 0) + 1;
        });
        const brands = Object.keys(counts).sort();
        select.innerHTML = '<option value="">Todas las marcas</option>' +
            brands.map(b => `<option value="${window.ElPekines.escapeHtml(b)}">${window.ElPekines.escapeHtml(b)} (${counts[b]})</option>`).join('');
    }

    function applyFilters() {
        const q = state.q.toLowerCase();
        let list = allProducts.filter(p => {
            if (state.species && (p.species || '').toLowerCase() !== state.species && (p.species || '').toLowerCase() !== 'ambos') return false;
            if (state.category && (p.category || '').toLowerCase() !== state.category) return false;
            if (state.brand && (p.brand || '') !== state.brand) return false;
            const price = effectivePrice(p);
            if (state.maxPrice > 0 && price > 0 && price > state.maxPrice) return false;
            if (state.offersOnly && !(Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price))) return false;
            if (q) {
                const hay = `${p.title || ''} ${p.brand || ''} ${p.line || ''} ${p.sku || ''} ${p.stage || ''} ${p.short_desc || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (state.sort === 'price-asc') list.sort((a, b) => (effectivePrice(a) || 9999999) - (effectivePrice(b) || 9999999));
        else if (state.sort === 'price-desc') list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
        else if (state.sort === 'newest') list.sort((a, b) => a.title.localeCompare(b.title, 'es'));
        else list.sort((a, b) => Number(Boolean(b.vet_recommended)) - Number(Boolean(a.vet_recommended)));

        renderCatalog(list);
    }

    function renderCatalog(list) {
        const grid = document.getElementById('shopProductsGrid');
        const countEl = document.getElementById('shopResultsCount');
        const pagEl = document.getElementById('shopPagination');
        if (!grid) return;

        if (countEl) {
            countEl.textContent = `${list.length} ${list.length === 1 ? 'producto disponible en tienda' : 'productos disponibles en tienda'}`;
        }

        if (list.length === 0) {
            grid.innerHTML = `
                <div class="empty-catalog-box">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <h3>No encontramos productos con esos filtros</h3>
                    <p>Prueba limpiando los filtros o consúltanos por WhatsApp por más marcas y formatos disponibles en tienda física.</p>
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
            const pdpUrl = `producto.html?id=${encodeURIComponent(p.id)}`;

            return `
                <article class="product-card">
                    <a href="${pdpUrl}" class="product-card-img" aria-label="Ver detalles de ${esc(p.title)}">
                        <span class="product-card-badge ${p.vet_recommended ? 'vet' : ''}">
                            ${p.vet_recommended ? 'Línea Veterinaria' : esc(p.speciesLabel || 'Pet Shop')}
                        </span>
                        <img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" onerror="this.src='Logo.png'">
                    </a>
                    <div class="product-card-body">
                        <span class="product-brand">${esc(p.brand)} · ${esc(p.speciesLabel || '')}${p.format ? ` · ${esc(p.format)}` : ''}</span>
                        <h3 class="product-title">
                            <a href="${pdpUrl}">${esc(p.title)}</a>
                        </h3>
                        <span class="product-card-stock" style="color:${p.in_stock === false ? 'var(--danger)' : 'var(--success)'};">
                            <i class="fa-solid ${p.in_stock === false ? 'fa-circle-xmark' : 'fa-circle-check'}"></i> ${esc(p.stock_status || 'Disponible en tienda')}
                        </span>
                        <div class="product-price" style="font-size:${price > 0 ? '1.15rem' : '0.88rem'}; color:${price > 0 ? 'var(--brand-ink)' : 'var(--text-muted)'};">
                            ${price > 0
                                ? `${fmt(price)}${hasOffer ? ` <small style="text-decoration:line-through; color:var(--text-muted); font-weight:500;">${fmt(p.price)}</small>` : ''}`
                                : 'Precio en tienda · Consultar'}
                        </div>
                        <a href="${pdpUrl}" class="btn btn-primary btn-sm" style="width:100%;">
                            Ver detalles
                        </a>
                    </div>
                </article>
            `;
        }).join('');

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

    function bindEvents() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('q')) {
            state.q = params.get('q');
            const si = document.getElementById('shopSearchInput');
            if (si) si.value = state.q;
        }
        if (params.get('especie')) {
            state.species = params.get('especie').toLowerCase();
            document.querySelectorAll('[data-species]').forEach(b => b.classList.toggle('active', b.getAttribute('data-species') === state.species));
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
    }

    function syncFromCatalog() {
        allProducts = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
        populateBrands(allProducts);
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        syncFromCatalog();
    });

    window.addEventListener('elpekines:catalog-ready', syncFromCatalog);
})();
