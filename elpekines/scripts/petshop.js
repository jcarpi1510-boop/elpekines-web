/* ==========================================================================
   EL PEKINÉS — PET SHOP (CATÁLOGO REAL CON FILTROS INSTANTÁNEOS Y MENÚ)
   Sincronizado con Firestore (`firebase-catalog.js`) y respaldo local.
   ========================================================================== */

(function () {
    const PAGE_SIZE = 12;
    const FOOD_GROUP_CATS = ['alimentos-secos', 'alimentos-humedos', 'snacks'];
    const FARMACIA_CATS = ['suplementos', 'veterinarios-autorizados'];

    const CATEGORY_LABELS = {
        'alimentos-secos': 'Alimentos Secos',
        'alimentos-humedos': 'Alimentos Húmedos',
        'snacks': 'Snacks y Sazonadores',
        'higiene': 'Higiene y Grooming',
        'suplementos': 'Suplementos',
        'juguetes': 'Juguetes',
        'accesorios': 'Accesorios',
        'collares-arneses-correas': 'Collares, Arneses y Correas',
        'vestuario': 'Vestuario',
        'placas': 'Placas',
        'veterinarios-autorizados': 'Veterinarios Autorizados'
    };

    let allProducts = [];
    let state = {
        q: '',
        species: '',
        category: '',
        group: '',
        brand: '',
        maxPrice: 0,
        offersOnly: false,
        vetOnly: false,
        newOnly: false,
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
        const brands = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'es'));
        if (state.brand && !counts[state.brand]) {
            brands.push(state.brand);
            brands.sort((a, b) => a.localeCompare(b, 'es'));
        }
        select.innerHTML = '<option value="">Todas las marcas</option>' +
            brands.map(b => {
                const countText = counts[b] ? ` (${counts[b]})` : '';
                return `<option value="${window.ElPekines.escapeHtml(b)}">${window.ElPekines.escapeHtml(b)}${countText}</option>`;
            }).join('');
        select.value = state.brand;
    }

    function syncUrlFromState() {
        const params = new URLSearchParams();
        if (state.q) params.set('q', state.q);
        if (state.species) params.set('especie', state.species);
        if (state.category) params.set('categoria', state.category);
        if (state.group) params.set('grupo', state.group);
        if (state.brand) params.set('marca', state.brand);
        if (state.offersOnly) params.set('ofertas', '1');
        if (state.vetOnly) params.set('vet', '1');
        if (state.newOnly) params.set('novedades', '1');
        const qs = params.toString();
        const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        try {
            window.history.replaceState(null, '', nextUrl);
        } catch {
            // Ignorar si el navegador restringe history.replaceState (ej. file://)
        }
    }

    function openAccordionItem(key) {
        document.querySelectorAll('[data-accordion-item]').forEach(item => {
            const isTarget = key && item.getAttribute('data-accordion-item') === key;
            item.classList.toggle('is-open', Boolean(isTarget));
            const btn = item.querySelector('[data-accordion-toggle]');
            if (btn) btn.setAttribute('aria-expanded', isTarget ? 'true' : 'false');
        });
    }

    function syncUIFromState() {
        const searchInput = document.getElementById('shopSearchInput');
        const headerSearch = document.getElementById('headerSearchInput');
        const brand = document.getElementById('filterBrand');
        const maxP = document.getElementById('filterMaxPrice');
        const offers = document.getElementById('filterOffersOnly');
        const sort = document.getElementById('shopSortSelect');

        if (searchInput && searchInput.value !== state.q) searchInput.value = state.q;
        if (headerSearch && document.activeElement !== headerSearch) headerSearch.value = state.q;
        if (brand) brand.value = state.brand;
        if (maxP) maxP.value = state.maxPrice > 0 ? String(state.maxPrice) : '';
        if (offers) offers.checked = state.offersOnly;
        if (sort) sort.value = state.sort;

        // Determinar sección activa en el menú lateral
        const hasAnyMenuFilter = Boolean(state.species || state.category || state.group || state.brand || state.offersOnly || state.vetOnly || state.newOnly);
        let activeMenuKey = hasAnyMenuFilter ? '' : 'all';
        if (state.offersOnly) activeMenuKey = 'ofertas';
        else if (state.newOnly) activeMenuKey = 'novedades';
        else if (state.species === 'perros') activeMenuKey = 'perros';
        else if (state.species === 'gatos') activeMenuKey = 'gatos';
        else if (state.vetOnly || FARMACIA_CATS.includes(state.category)) activeMenuKey = 'farmacia';
        else if (state.category === 'higiene' || state.brand === 'Hydra') activeMenuKey = 'higiene';
        else if (state.group === 'alimentos' || FOOD_GROUP_CATS.includes(state.category) || ['Royal Canin', 'Doggo', 'Top-K9'].includes(state.brand)) activeMenuKey = 'alimentos';

        document.querySelectorAll('.sidebar-menu [data-menu-key]').forEach(el => {
            el.classList.toggle('is-active', el.getAttribute('data-menu-key') === activeMenuKey);
        });

        // Marcar sub-enlace exacto activo dentro del acordeón
        document.querySelectorAll('.sidebar-submenu a[data-petshop-filter]').forEach(a => {
            const aSp = (a.getAttribute('data-species') || '').toLowerCase();
            const aCat = (a.getAttribute('data-category') || '').toLowerCase();
            const aGrp = (a.getAttribute('data-group') || '').toLowerCase();
            const aBr = (a.getAttribute('data-brand') || '').toLowerCase();
            const aVet = a.getAttribute('data-vet') === '1';

            const exactMatch =
                aSp === state.species &&
                aCat === state.category &&
                aGrp === state.group &&
                aBr === state.brand.toLowerCase() &&
                aVet === state.vetOnly &&
                !state.offersOnly &&
                !state.newOnly;

            a.classList.toggle('is-active', exactMatch);
        });

        renderActiveFilterChips();
    }

    function renderActiveFilterChips() {
        const wrap = document.getElementById('activeFilterChips');
        if (!wrap) return;

        const chips = [];
        const esc = window.ElPekines.escapeHtml;

        if (state.species) {
            chips.push({ key: 'species', label: state.species === 'perros' ? 'Perros' : 'Gatos' });
        }
        if (state.group === 'alimentos') {
            chips.push({ key: 'group', label: 'Alimento y Snacks' });
        }
        if (state.category) {
            chips.push({ key: 'category', label: CATEGORY_LABELS[state.category] || state.category });
        }
        if (state.brand) {
            chips.push({ key: 'brand', label: `Marca: ${state.brand}` });
        }
        if (state.vetOnly) {
            chips.push({ key: 'vetOnly', label: 'Farmacia / Línea Veterinaria' });
        }
        if (state.offersOnly) {
            chips.push({ key: 'offersOnly', label: 'Solo Ofertas' });
        }
        if (state.newOnly) {
            chips.push({ key: 'newOnly', label: 'Recién Llegados' });
        }
        if (state.maxPrice > 0) {
            chips.push({ key: 'maxPrice', label: `Hasta ${window.ElPekines.formatCLP(state.maxPrice)}` });
        }
        if (state.q) {
            chips.push({ key: 'q', label: `Búsqueda: "${state.q}"` });
        }

        if (!chips.length) {
            wrap.innerHTML = '';
            return;
        }

        wrap.innerHTML = chips.map(c => `
            <span class="filter-chip">
                ${esc(c.label)}
                <button type="button" data-remove-chip="${esc(c.key)}" aria-label="Quitar filtro ${esc(c.label)}">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </span>
        `).join('') + `<button type="button" class="filter-chip-clear" data-clear-all-chips>Limpiar filtros</button>`;

        wrap.querySelectorAll('[data-remove-chip]').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.getAttribute('data-remove-chip');
                if (key === 'maxPrice') state.maxPrice = 0;
                else if (key === 'offersOnly' || key === 'vetOnly' || key === 'newOnly') state[key] = false;
                else state[key] = '';
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        });

        const clearAll = wrap.querySelector('[data-clear-all-chips]');
        if (clearAll) {
            clearAll.addEventListener('click', resetAllFilters);
        }
    }

    function resetAllFilters() {
        state = {
            q: '',
            species: '',
            category: '',
            group: '',
            brand: '',
            maxPrice: 0,
            offersOnly: false,
            vetOnly: false,
            newOnly: false,
            sort: 'featured',
            page: 1
        };
        openAccordionItem('');
        syncUIFromState();
        syncUrlFromState();
        applyFilters();
    }

    function applyFilters() {
        const q = state.q.toLowerCase();
        let list = allProducts.filter(p => {
            const pSpecies = (p.species || '').toLowerCase();
            const pCategory = (p.category || '').toLowerCase();

            if (state.species && pSpecies !== state.species && pSpecies !== 'ambos') return false;
            if (state.group === 'alimentos' && !FOOD_GROUP_CATS.includes(pCategory)) return false;
            if (state.category && pCategory !== state.category) return false;
            if (state.brand && (p.brand || '').toLowerCase() !== state.brand.toLowerCase()) return false;

            const price = effectivePrice(p);
            if (state.maxPrice > 0 && price > 0 && price > state.maxPrice) return false;
            if (state.offersOnly && !(Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price))) return false;
            if (state.vetOnly && !(p.vet_recommended === true || FARMACIA_CATS.includes(pCategory))) return false;
            if (state.newOnly && p.is_new !== true) return false;

            if (q) {
                const hay = `${p.title || ''} ${p.brand || ''} ${p.line || ''} ${p.sku || ''} ${p.stage || ''} ${p.short_desc || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (state.sort === 'price-asc') {
            list.sort((a, b) => (effectivePrice(a) || 9999999) - (effectivePrice(b) || 9999999));
        } else if (state.sort === 'price-desc') {
            list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
        } else if (state.sort === 'newest') {
            list.sort((a, b) => (Number(Boolean(b.is_new)) - Number(Boolean(a.is_new))) || (a.title || '').localeCompare(b.title || '', 'es'));
        } else {
            list.sort((a, b) => Number(Boolean(b.vet_recommended)) - Number(Boolean(a.vet_recommended)));
        }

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
                        <button type="button" class="btn btn-outline btn-sm" id="btnEmptyReset">
                            <i class="fa-solid fa-rotate-left"></i> Ver todo el catálogo
                        </button>
                        <a href="https://wa.me/56976018029?text=Hola%20El%20Pekin%C3%A9s!%20Quisiera%20consultar%20stock%20presencial%20en%20el%20Pet%20Shop." target="_blank" rel="noopener" class="btn btn-primary btn-sm">
                            <i class="fa-brands fa-whatsapp"></i> Consultar stock por WhatsApp
                        </a>
                        <a href="placas.html" class="btn btn-gold btn-sm">
                            <i class="fa-solid fa-id-badge"></i> Placas Personalizadas
                        </a>
                    </div>
                </div>
            `;
            const emptyReset = document.getElementById('btnEmptyReset');
            if (emptyReset) emptyReset.addEventListener('click', resetAllFilters);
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

    function readInitialParams() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('q')) state.q = params.get('q').trim();
        if (params.get('especie')) state.species = params.get('especie').trim().toLowerCase();
        if (params.get('categoria')) state.category = params.get('categoria').trim().toLowerCase();
        if (params.get('grupo')) state.group = params.get('grupo').trim().toLowerCase();
        if (params.get('marca')) state.brand = params.get('marca').trim();
        if (params.get('ofertas') === '1') state.offersOnly = true;
        if (params.get('vet') === '1') state.vetOnly = true;
        if (params.get('novedades') === '1') {
            state.newOnly = true;
            state.sort = 'newest';
        }
    }

    function bindSidebarAccordion() {
        document.querySelectorAll('[data-accordion-toggle]').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.getAttribute('data-accordion-toggle');
                const item = btn.closest('[data-accordion-item]');
                const willOpen = item ? !item.classList.contains('is-open') : false;
                openAccordionItem(willOpen ? key : '');
            });
        });

        // Si entramos con filtros por URL, abrir automáticamente la sección correspondiente
        if (state.species === 'perros') openAccordionItem('perros');
        else if (state.species === 'gatos') openAccordionItem('gatos');
        else if (state.vetOnly || FARMACIA_CATS.includes(state.category)) openAccordionItem('farmacia');
        else if (state.category === 'higiene' || state.brand === 'Hydra') openAccordionItem('higiene');
        else if (state.group === 'alimentos' || FOOD_GROUP_CATS.includes(state.category) || ['Royal Canin', 'Doggo', 'Top-K9'].includes(state.brand)) openAccordionItem('alimentos');
    }

    function bindMenuFilterLinks() {
        document.querySelectorAll('a[data-petshop-filter="true"]').forEach(link => {
            link.addEventListener('click', (e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();

                state.q = '';
                state.species = (link.getAttribute('data-species') || '').toLowerCase();
                state.category = (link.getAttribute('data-category') || '').toLowerCase();
                state.group = (link.getAttribute('data-group') || '').toLowerCase();
                state.brand = link.getAttribute('data-brand') || '';
                state.offersOnly = link.getAttribute('data-offers') === '1';
                state.vetOnly = link.getAttribute('data-vet') === '1';
                state.newOnly = link.getAttribute('data-new') === '1';
                state.sort = state.newOnly ? 'newest' : 'featured';
                state.page = 1;

                // Si se presionó "Todos los productos", "Ofertas" o "Recién Llegados", colapsar submenús
                if (link.classList.contains('sidebar-menu-direct')) {
                    openAccordionItem('');
                } else {
                    const parentAcc = link.closest('[data-accordion-item]');
                    if (parentAcc) openAccordionItem(parentAcc.getAttribute('data-accordion-item'));
                }

                // En móvil, cerrar el panel lateral al elegir una categoría para ver resultados al instante
                const panel = document.getElementById('shopFiltersPanel');
                if (panel && window.innerWidth <= 900) {
                    panel.classList.remove('mobile-open');
                }

                syncUIFromState();
                syncUrlFromState();
                applyFilters();

                if (document.activeElement && typeof document.activeElement.blur === 'function') {
                    document.activeElement.blur();
                }

                const toolbar = document.querySelector('.shop-toolbar');
                if (toolbar) {
                    const y = toolbar.getBoundingClientRect().top + window.scrollY - 120;
                    if (Math.abs(window.scrollY - y) > 120) {
                        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
                    }
                }
            });
        });
    }

    function bindEvents() {
        readInitialParams();
        syncUIFromState();
        bindSidebarAccordion();
        bindMenuFilterLinks();

        const searchInput = document.getElementById('shopSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                state.q = e.target.value.trim();
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        }

        document.querySelectorAll('.species-pill[data-species]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.species = btn.getAttribute('data-species');
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        });

        const cat = document.getElementById('filterCategory');
        if (cat) {
            cat.addEventListener('change', (e) => {
                state.category = e.target.value;
                state.group = '';
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        }

        const brand = document.getElementById('filterBrand');
        if (brand) {
            brand.addEventListener('change', (e) => {
                state.brand = e.target.value;
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        }

        const maxP = document.getElementById('filterMaxPrice');
        if (maxP) {
            maxP.addEventListener('input', (e) => {
                state.maxPrice = Number(e.target.value) || 0;
                state.page = 1;
                syncUIFromState();
                applyFilters();
            });
        }

        const offers = document.getElementById('filterOffersOnly');
        if (offers) {
            offers.addEventListener('change', (e) => {
                state.offersOnly = e.target.checked;
                state.page = 1;
                syncUIFromState();
                syncUrlFromState();
                applyFilters();
            });
        }

        const sort = document.getElementById('shopSortSelect');
        if (sort) {
            sort.addEventListener('change', (e) => {
                state.sort = e.target.value;
                applyFilters();
            });
        }

        const reset = document.getElementById('btnResetFilters');
        if (reset) reset.addEventListener('click', resetAllFilters);

        const toggleBtn = document.getElementById('btnToggleMobileFilters');
        const panel = document.getElementById('shopFiltersPanel');
        if (toggleBtn && panel) {
            toggleBtn.addEventListener('click', () => panel.classList.toggle('mobile-open'));
        }
    }

    function syncFromCatalog() {
        allProducts = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
        populateBrands(allProducts);
        syncUIFromState();
        applyFilters();
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        syncFromCatalog();
    });

    window.addEventListener('elpekines:catalog-ready', syncFromCatalog);
})();
