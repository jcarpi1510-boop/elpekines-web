/* ==========================================================================
   EL PEKINÉS — LÓGICA DINÁMICA DEL HOME (POCKETBASE + VITRINA REAL)
   Conserva 100% la lectura de Hero, Galería, Servicios y Momentos desde PocketBase.
   No inventa productos, marcas ni precios ficticios.
   ========================================================================== */

(function () {
    const AGENDA_URL = 'https://veterinariadeelpekineschile.site.agendapro.com/cl/sucursal/469819';
    let cachedProducts = [];
    let currentTab = 'featured';

    function renderHeroMedia(heroDocs) {
        const container = document.getElementById('heroVideoContainer');
        if (!container || !heroDocs || heroDocs.length === 0) return;

        const activeHero = heroDocs
            .sort((a, b) => (b.order || 0) - (a.order || 0))
            .find(d => d.active === true) || heroDocs[0];

        if (activeHero && activeHero.file && typeof window.pb !== 'undefined') {
            const videoUrl = window.pb.files.getUrl(activeHero, activeHero.file);
            container.innerHTML = `
                <video src="${videoUrl}" autoplay muted loop playsinline poster="El Pekines.jpeg"></video>
            `;
        }
    }

    function renderGallery(galleryDocs) {
        const section = document.getElementById('gallerySection');
        const grid = document.getElementById('dogGallery');
        if (!grid) return;

        if (!galleryDocs || galleryDocs.length === 0) {
            if (section) section.style.display = 'none';
            return;
        }

        if (section) section.style.display = 'block';
        grid.innerHTML = '';

        galleryDocs.forEach(doc => {
            if (!doc.file) return;
            const fileUrl = window.pb.files.getUrl(doc, doc.file);
            const card = document.createElement('div');
            card.className = 'gallery-card';
            const title = window.ElPekines ? window.ElPekines.escapeHtml(doc.title || 'Cliente de El Pekinés') : 'Cliente de El Pekinés';
            card.innerHTML = `<img src="${fileUrl}" alt="${title}" loading="lazy">`;
            card.addEventListener('click', () => window.open(fileUrl, '_blank', 'noopener'));
            grid.appendChild(card);
        });
    }

    function renderAboutVideos(momentDocs) {
        const section = document.getElementById('momentsSection');
        const container = document.getElementById('aboutVideosContainer');
        if (!container) return;

        if (!momentDocs || momentDocs.length === 0) {
            if (section) section.style.display = 'none';
            return;
        }

        if (section) section.style.display = 'block';
        container.innerHTML = '';

        momentDocs.forEach(doc => {
            if (!doc.file) return;
            const videoUrl = window.pb.files.getUrl(doc, doc.file);
            const card = document.createElement('div');
            card.className = 'video-card';
            card.innerHTML = `<video src="${videoUrl}" autoplay muted loop playsinline poster="Logo.png"></video>`;
            container.appendChild(card);
        });
    }

    function renderProductShowcase(tab) {
        const grid = document.getElementById('homeProductsGrid');
        if (!grid) return;
        currentTab = tab;

        const filtered = cachedProducts.filter(p => {
            if (p.active === false) return false;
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
                    <h3>${labels[tab] || 'Pet Shop'} — Venta solo presencial por el momento</h3>
                    <p>Por ahora la compra de productos del Pet Shop se realiza exclusivamente de forma presencial en nuestro local de <strong>Los Jardines 22 Local 10, Ñuñoa</strong> (próximamente habilitaremos compra online). Consúltanos stock por WhatsApp antes de venir.</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <a href="https://wa.me/56976018029?text=Hola%20El%20Pekin%C3%A9s!%20Quisiera%20consultar%20stock%20en%20tienda%20del%20Pet%20Shop." target="_blank" rel="noopener" class="btn btn-primary btn-sm">
                            <i class="fa-brands fa-whatsapp"></i> Consultar stock por WhatsApp
                        </a>
                        <a href="${AGENDA_URL}" target="_blank" rel="noopener" class="btn btn-gold btn-sm">
                            <i class="fa-solid fa-calendar-check"></i> Agendar hora
                        </a>
                    </div>
                </div>
            `;
            return;
        }

        grid.innerHTML = filtered.slice(0, 8).map(p => {
            const esc = window.ElPekines.escapeHtml;
            const fmt = window.ElPekines.formatCLP;
            const img = p.image && typeof window.pb !== 'undefined'
                ? window.pb.files.getUrl(p, p.image)
                : 'Logo.png';
            const finalPrice = Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price)
                ? Number(p.sale_price)
                : Number(p.price);

            return `
                <article class="product-card">
                    <div class="product-card-img">
                        <img src="${img}" alt="${esc(p.title)}" loading="lazy" onerror="this.src='Logo.png'">
                    </div>
                    <div class="product-card-body">
                        <span class="product-brand">${esc(p.brand || 'El Pekinés')}</span>
                        <h3 class="product-title">${esc(p.title)}</h3>
                        <div class="product-price">${fmt(finalPrice)}</div>
                        <button type="button" class="btn btn-primary btn-sm" data-add-product="${esc(p.id)}">
                            <i class="fa-solid fa-cart-plus"></i> Agregar al carrito
                        </button>
                    </div>
                </article>
            `;
        }).join('');

        grid.querySelectorAll('[data-add-product]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-add-product');
                const prod = cachedProducts.find(item => item.id === id);
                if (!prod || !window.ElPekines) return;
                const finalPrice = Number(prod.sale_price) > 0 && Number(prod.sale_price) < Number(prod.price)
                    ? Number(prod.sale_price)
                    : Number(prod.price);
                window.ElPekines.CartStore.addItem({
                    id: prod.id,
                    sku: prod.sku || '',
                    title: prod.title,
                    price: finalPrice,
                    stock: typeof prod.stock === 'number' ? prod.stock : 1,
                    image: prod.image ? window.pb.files.getUrl(prod, prod.image) : 'Logo.png'
                });
            });
        });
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

    async function loadDynamicContent() {
        if (typeof window.pb === 'undefined') {
            renderProductShowcase(currentTab);
            return;
        }

        // 1. Contenido editorial existente (Hero, Galería, Momentos)
        try {
            const response = await window.pb.collection('content').getFullList({ sort: 'order' });
            const heroDocs = response.filter(d => d.type === 'hero-video' && d.active !== false);
            const galleryDocs = response.filter(d => d.type === 'gallery' && d.active !== false);
            const momentDocs = response.filter(d => d.type === 'moment' && d.active !== false);

            renderHeroMedia(heroDocs);
            renderGallery(galleryDocs);
            renderAboutVideos(momentDocs);
        } catch (error) {
            console.warn('PocketBase content no disponible en este momento:', error.message || error);
            const gSec = document.getElementById('gallerySection');
            const mSec = document.getElementById('momentsSection');
            if (gSec) gSec.style.display = 'none';
            if (mSec) mSec.style.display = 'none';
        }

        // 2. Productos reales del Pet Shop (si la colección products ya fue creada en PocketBase)
        try {
            const products = await window.pb.collection('products').getFullList({
                filter: 'active = true',
                sort: '-created'
            });
            cachedProducts = products || [];
        } catch {
            cachedProducts = [];
        }

        renderProductShowcase(currentTab);
    }

    document.addEventListener('DOMContentLoaded', () => {
        initShowcaseTabs();
        loadDynamicContent();
    });
})();
