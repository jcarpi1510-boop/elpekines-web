/* ==========================================================================
   EL PEKINÉS — FICHA DE PRODUCTO (PDP ESTILO COMERCIAL + LIGHTBOX + PESTAÑAS)
   ========================================================================== */

(function () {
    const WHATSAPP_NUMBER = '56976018029';

    function renderProduct() {
        const catalog = Array.isArray(window.ELPEKINES_CATALOG) ? window.ELPEKINES_CATALOG : [];
        const params = new URLSearchParams(window.location.search);
        const id = params.get('id');
        const product = catalog.find(p => p.id === id) || catalog[0];

        const container = document.getElementById('pdpContainer');
        const breadcrumb = document.getElementById('pdpBreadcrumb');
        if (!product || !container) return;

        const esc = window.ElPekines.escapeHtml;
        const fmt = window.ElPekines.formatCLP;

        document.title = `${product.title} | Pet Shop El Pekinés Ñuñoa`;

        if (breadcrumb) {
            breadcrumb.innerHTML = `
                <a href="index.html">Inicio</a>
                <span>/</span>
                <a href="petshop.html">Pet Shop</a>
                <span>/</span>
                <a href="petshop.html?especie=${encodeURIComponent(product.species)}">${esc(product.speciesLabel)}</a>
                <span>/</span>
                <strong>${esc(product.title)}</strong>
            `;
        }

        const hasPrice = Number(product.price) > 0;
        const hasOffer = hasPrice && Number(product.sale_price) > 0 && Number(product.sale_price) < Number(product.price);
        const displayPrice = hasOffer ? fmt(product.sale_price) : (hasPrice ? fmt(product.price) : 'Consultar precio vigente en tienda');

        const waMsg = encodeURIComponent(
            `¡Hola El Pekinés! Quisiera consultar precio, formato (kg) y disponibilidad en tienda para:\n• ${product.title}\n• Ref: ${product.sku}`
        );
        const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${waMsg}`;

        container.innerHTML = `
            <div class="pdp-grid">
                <!-- Columna izquierda: Imagen + Zoom -->
                <div class="pdp-gallery-box" id="pdpZoomTrigger" role="button" tabindex="0" aria-label="Ampliar imagen del producto">
                    <img src="${esc(product.image)}" alt="${esc(product.title)}" onerror="this.src='Logo.png'">
                    <span class="pdp-zoom-badge"><i class="fa-solid fa-magnifying-glass-plus"></i> Ampliar</span>
                </div>

                <!-- Columna derecha: Buy Box Comercial -->
                <div class="pdp-buybox">
                    <div class="pdp-brand-row">
                        <span class="service-tag">${esc(product.brand)}</span>
                        <span class="service-tag pink">${esc(product.line)}</span>
                        <span style="font-size:0.78rem; color:var(--text-muted);">Ref: ${esc(product.sku)}</span>
                    </div>

                    <h1 class="pdp-title">${esc(product.title)}</h1>

                    <p style="color:var(--text-muted); font-size:0.95rem;">${esc(product.short_desc)}</p>

                    <div class="pdp-price-block">
                        ${hasOffer ? `<div style="text-decoration:line-through; color:var(--text-muted); font-size:0.92rem;">${fmt(product.price)}</div>` : ''}
                        <div class="pdp-price-main" style="font-size:${hasPrice ? '1.6rem' : '1.15rem'};">${displayPrice}</div>
                        <small style="color:var(--text-muted);">Valores en CLP · Venta presencial en nuestra tienda de Ñuñoa</small>
                    </div>

                    <!-- Indicador de Sucursal / Disponibilidad -->
                    <div class="pdp-branch-card" style="${product.in_stock === false ? 'border-color:rgba(201,74,74,0.35); background:#FDF4F4;' : ''}">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <i class="fa-solid fa-store" style="color:${product.in_stock === false ? 'var(--danger)' : 'var(--success)'}; font-size:1.15rem;"></i>
                            <div>
                                <strong style="display:block; font-size:0.88rem; color:var(--brand-ink);">Sucursal Ñuñoa — Los Jardines 22 Local 10</strong>
                                <small style="color:var(--text-muted); font-size:0.78rem;">${product.in_stock === false ? 'Consúltanos por fecha de reposición en WhatsApp' : 'Retiro presencial inmediato en horario de atención'}</small>
                            </div>
                        </div>
                        <span class="pdp-stock-pill" style="${product.in_stock === false ? 'background:var(--danger);' : ''}">${esc(product.stock_status || 'Disponible en tienda')}</span>
                    </div>

                    <!-- CTA Principal -->
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-lg" style="flex:1; min-width:220px;">
                            <i class="fa-brands fa-whatsapp"></i> Consultar precio y reservar por WhatsApp
                        </a>
                        <a href="https://veterinariadeelpekineschile.site.agendapro.com/cl/sucursal/469819" target="_blank" rel="noopener" class="btn btn-outline btn-lg">
                            <i class="fa-solid fa-stethoscope"></i> Agendar evaluación
                        </a>
                    </div>

                    <!-- 3 Filas de Confianza -->
                    <div class="pdp-trust-list">
                        <div class="pdp-trust-item">
                            <i class="fa-solid fa-store"></i>
                            <div>
                                <strong>Retiro presencial en Ñuñoa</strong><br>
                                <span style="color:var(--text-muted);">Los Jardines 22 Local 10 · Mar–Sáb 10:00–20:00 · Dom hasta 17:30 hrs.</span>
                            </div>
                        </div>
                        <div class="pdp-trust-item">
                            <i class="fa-solid fa-user-doctor"></i>
                            <div>
                                <strong>Respaldo médico-veterinario</strong><br>
                                <span style="color:var(--text-muted);">Te asesoramos en tienda para elegir la fórmula y ración ideal.</span>
                            </div>
                        </div>
                        <div class="pdp-trust-item">
                            <i class="fa-brands fa-whatsapp"></i>
                            <div>
                                <strong>¿Dudas con el formato (kg) o stock?</strong><br>
                                <span style="color:var(--text-muted);">Escríbenos al +56 9 7601 8029 y te respondemos rápido.</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Pestañas Descripción / Detalles -->
            <div class="pdp-tabs-section">
                <div class="pdp-tab-bar" role="tablist">
                    <button type="button" class="pdp-tab-btn active" data-pdp-tab="desc" role="tab">Descripción y Beneficios</button>
                    <button type="button" class="pdp-tab-btn" data-pdp-tab="details" role="tab">Detalles del Producto</button>
                </div>

                <div id="pdpTabDesc">
                    <p style="max-width:780px; margin-bottom:16px; color:var(--text-main);">${esc(product.short_desc)}</p>
                    <ul class="service-bullets" style="max-width:780px; border-top:none; padding-top:0; margin-bottom:18px;">
                        ${(product.benefits || []).map(b => `<li><i class="fa-solid fa-check"></i> ${esc(b)}</li>`).join('')}
                    </ul>
                    ${product.note ? `<div class="policy-callout" style="max-width:780px;"><strong>Nota clínica:</strong> ${esc(product.note)}</div>` : ''}
                </div>

                <div id="pdpTabDetails" style="display:none;">
                    <table class="pdp-details-table">
                        <tbody>
                            <tr><th>Marca</th><td>${esc(product.brand)}</td></tr>
                            <tr><th>Línea nutricional</th><td>${esc(product.line)}</td></tr>
                            <tr><th>Especie</th><td>${esc(product.speciesLabel)}</td></tr>
                            <tr><th>Etapa de vida</th><td>${esc(product.stage)}</td></tr>
                            <tr><th>Categoría</th><td>${esc(product.categoryLabel)}</td></tr>
                            ${product.format ? `<tr><th>Formato / Peso</th><td>${esc(product.format)}</td></tr>` : ''}
                            <tr><th>Referencia / SKU</th><td>${esc(product.sku)}</td></tr>
                            <tr><th>Modalidad de compra</th><td>Presencial en Los Jardines 22 Local 10, Ñuñoa</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        // Tabs
        container.querySelectorAll('[data-pdp-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                container.querySelectorAll('[data-pdp-tab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const target = btn.getAttribute('data-pdp-tab');
                document.getElementById('pdpTabDesc').style.display = target === 'desc' ? 'block' : 'none';
                document.getElementById('pdpTabDetails').style.display = target === 'details' ? 'block' : 'none';
            });
        });

        // Lightbox
        const zoomTrigger = document.getElementById('pdpZoomTrigger');
        const lightbox = document.getElementById('pdpLightbox');
        const lightboxImg = document.getElementById('lightboxImg');
        const lightboxCap = document.getElementById('lightboxCaption');
        const closeLb = document.getElementById('closeLightbox');

        const openLb = () => {
            if (!lightbox) return;
            lightboxImg.src = product.image;
            lightboxImg.alt = product.title;
            lightboxCap.textContent = `${product.title} · ${product.brand}`;
            lightbox.classList.add('open');
            lightbox.setAttribute('aria-hidden', 'false');
        };
        if (zoomTrigger) {
            zoomTrigger.addEventListener('click', openLb);
            zoomTrigger.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openLb(); });
        }
        if (closeLb && lightbox) {
            closeLb.addEventListener('click', () => lightbox.classList.remove('open'));
            lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });
        }

        // Relacionados
        const relatedGrid = document.getElementById('pdpRelatedGrid');
        if (relatedGrid) {
            const related = catalog.filter(p => p.id !== product.id).slice(0, 4);
            relatedGrid.innerHTML = related.map(p => {
                const url = `producto.html?id=${encodeURIComponent(p.id)}`;
                const pr = Number(p.price) > 0 ? fmt(p.price) : 'Precio en tienda · Consultar';
                return `
                    <article class="product-card">
                        <a href="${url}" class="product-card-img">
                            <span class="product-card-badge ${p.vet_recommended ? 'vet' : ''}">${esc(p.speciesLabel)}</span>
                            <img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" onerror="this.src='Logo.png'">
                        </a>
                        <div class="product-card-body">
                            <span class="product-brand">${esc(p.brand)}</span>
                            <h3 class="product-title"><a href="${url}">${esc(p.title)}</a></h3>
                            <div class="product-price" style="font-size:0.86rem; color:var(--text-muted);">${pr}</div>
                            <a href="${url}" class="btn btn-primary btn-sm" style="width:100%;">Ver detalles</a>
                        </div>
                    </article>
                `;
            }).join('');
        }
    }

    document.addEventListener('DOMContentLoaded', renderProduct);
    window.addEventListener('elpekines:catalog-ready', renderProduct);
})();
