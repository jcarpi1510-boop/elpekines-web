/* ==========================================================================
   EL PEKINÉS — VITRINA DINÁMICA DEL HOME (CATÁLOGO REAL VERIFICADO)
   ========================================================================== */

(function () {
    const AGENDA_URL = 'https://veterinariadeelpekineschile.site.agendapro.com/cl/sucursal/469819';
    let cachedProducts = [];
    let currentTab = 'featured';

    function renderProductShowcase(tab) {
        const grid = document.getElementById('homeProductsGrid');
        if (!grid) return;
        currentTab = tab;

        const filtered = cachedProducts.filter(p => {
            if (tab === 'featured') return p.featured === true;
            if (tab === 'new') return p.is_new === true;
            if (tab === 'offers') return Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price);
            if (tab === 'vet') return p.vet_recommended === true;
            return true;
        });

        if (filtered.length === 0) {
            const labels = {
                featured: 'Productos Destacados',
                new: 'Novedades del Pet Shop',
                offers: 'Ofertas Vigentes',
                vet: 'Recomendados por la Veterinaria'
            };
            grid.innerHTML = `
                <div class="empty-catalog-box">
                    <i class="fa-solid fa-store"></i>
                    <h3>${labels[tab] || 'Pet Shop'} — Consulta disponibilidad en tienda</h3>
                    <p>Por ahora la compra de productos del Pet Shop se realiza presencialmente en <strong>Los Jardines 22 Local 10, Ñuñoa</strong>. Escríbenos por WhatsApp para consultar promociones vigentes o stock.</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <a href="https://wa.me/56976018029?text=Hola%20El%20Pekin%C3%A9s!%20Quisiera%20consultar%20ofertas%20y%20stock%20en%20tienda." target="_blank" rel="noopener" class="btn btn-primary btn-sm">
                            <i class="fa-brands fa-whatsapp"></i> Consultar por WhatsApp
                        </a>
                        <a href="${AGENDA_URL}" target="_blank" rel="noopener" class="btn btn-gold btn-sm">
                            <i class="fa-solid fa-calendar-check"></i> Agendar hora
                        </a>
                    </div>
                </div>
            `;
            return;
        }

        const esc = window.ElPekines.escapeHtml;
        const fmt = window.ElPekines.formatCLP;

        grid.innerHTML = filtered.slice(0, 8).map(p => {
            const hasPrice = Number(p.price) > 0;
            const hasOffer = hasPrice && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price);
            const finalPrice = hasOffer ? Number(p.sale_price) : (hasPrice ? Number(p.price) : 0);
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
                        <span class="product-brand">${esc(p.brand)} · ${esc(p.speciesLabel || '')}</span>
                        <h3 class="product-title"><a href="${pdpUrl}">${esc(p.title)}</a></h3>
                        <span class="product-card-stock" style="color:${p.in_stock === false ? 'var(--danger)' : 'var(--success)'};">
                            <i class="fa-solid ${p.in_stock === false ? 'fa-circle-xmark' : 'fa-circle-check'}"></i> ${esc(p.stock_status || 'Disponible en tienda')}
                        </span>
                        <div class="product-price" style="font-size:${finalPrice > 0 ? '1.12rem' : '0.86rem'}; color:${finalPrice > 0 ? 'var(--brand-ink)' : 'var(--text-muted)'};">
                            ${finalPrice > 0 ? fmt(finalPrice) : 'Precio en tienda · Consultar'}
                        </div>
                        <a href="${pdpUrl}" class="btn btn-primary btn-sm" style="width:100%;">
                            Ver detalles
                        </a>
                    </div>
                </article>
            `;
        }).join('');
    }

    function initShowcaseTabs() {
        document.querySelectorAll('[data-showcase-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-showcase-tab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                renderProductShowcase(btn.getAttribute('data-showcase-tab'));
            });
        });
    }

    function refreshFromCatalog() {
        cachedProducts = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
        renderProductShowcase(currentTab);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const gSec = document.getElementById('gallerySection');
        const mSec = document.getElementById('momentsSection');
        if (gSec) gSec.style.display = 'none';
        if (mSec) mSec.style.display = 'none';
        initShowcaseTabs();
        refreshFromCatalog();
    });

    window.addEventListener('elpekines:catalog-ready', refreshFromCatalog);
})();
