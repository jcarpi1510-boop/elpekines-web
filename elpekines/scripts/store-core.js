/* ==========================================================================
   EL PEKINÉS — CORE DE NAVEGACIÓN, CARRITO PERSISTENTE Y UTILIDADES CLP
   ========================================================================== */

(function () {
    const CART_KEY = 'elpekines_cart_v1';

    const formatCLP = (amount) => {
        const value = Number(amount) || 0;
        return new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            maximumFractionDigits: 0
        }).format(value);
    };

    const escapeHtml = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const CartStore = {
        getItems() {
            try {
                const raw = localStorage.getItem(CART_KEY);
                const parsed = raw ? JSON.parse(raw) : [];
                return Array.isArray(parsed) ? parsed : [];
            } catch {
                return [];
            }
        },

        saveItems(items) {
            try {
                localStorage.setItem(CART_KEY, JSON.stringify(items));
            } catch (err) {
                console.warn('No se pudo guardar el carrito en localStorage:', err);
            }
            this.render();
            window.dispatchEvent(new CustomEvent('elpekines:cart-updated', { detail: { items } }));
        },

        addItem(item) {
            if (!item || !item.id || typeof item.price !== 'number' || item.price <= 0) return;
            const items = this.getItems();
            const key = item.variantKey || item.id;
            const existing = items.find(i => (i.variantKey || i.id) === key);

            if (existing) {
                const maxStock = typeof item.stock === 'number' ? item.stock : 99;
                existing.qty = Math.min(existing.qty + (item.qty || 1), maxStock);
            } else {
                items.push({
                    id: item.id,
                    variantKey: key,
                    sku: item.sku || '',
                    title: item.title,
                    variantLabel: item.variantLabel || '',
                    price: item.price,
                    image: item.image || 'Logo.png',
                    qty: item.qty || 1,
                    stock: typeof item.stock === 'number' ? item.stock : 99,
                    customization: item.customization || null
                });
            }
            this.saveItems(items);
            openCartDrawer();
        },

        updateQty(variantKey, delta) {
            const items = this.getItems();
            const target = items.find(i => (i.variantKey || i.id) === variantKey);
            if (!target) return;
            const next = target.qty + delta;
            if (next <= 0) {
                this.removeItem(variantKey);
                return;
            }
            const maxStock = typeof target.stock === 'number' ? target.stock : 99;
            target.qty = Math.min(next, maxStock);
            this.saveItems(items);
        },

        removeItem(variantKey) {
            const items = this.getItems().filter(i => (i.variantKey || i.id) !== variantKey);
            this.saveItems(items);
        },

        clear() {
            this.saveItems([]);
        },

        getTotals() {
            const items = this.getItems();
            const count = items.reduce((acc, i) => acc + (Number(i.qty) || 0), 0);
            const subtotal = items.reduce((acc, i) => acc + (Number(i.price) || 0) * (Number(i.qty) || 0), 0);
            return { count, subtotal };
        },

        render() {
            const items = this.getItems();
            const { count, subtotal } = this.getTotals();

            document.querySelectorAll('[data-cart-count]').forEach(el => {
                el.textContent = String(count);
            });

            const body = document.getElementById('cartDrawerBody');
            const subtotalEl = document.getElementById('cartDrawerSubtotal');
            const checkoutBtn = document.getElementById('cartCheckoutBtn');

            if (subtotalEl) subtotalEl.textContent = formatCLP(subtotal);
            if (!body) return;

            if (items.length === 0) {
                body.innerHTML = `
                    <div class="cart-empty-state">
                        <i class="fa-solid fa-bag-shopping"></i>
                        <h4>Tu carrito está vacío</h4>
                        <p>Explora nuestro Pet Shop o personaliza una placa grabada para tu mascota.</p>
                        <a href="petshop.html" class="btn btn-primary btn-sm" style="margin-top: 14px;">Ir al Pet Shop</a>
                    </div>
                `;
                if (checkoutBtn) checkoutBtn.style.display = 'none';
                return;
            }

            if (checkoutBtn) checkoutBtn.style.display = 'inline-flex';
            body.innerHTML = items.map(item => {
                const key = escapeHtml(item.variantKey || item.id);
                const customNote = item.customization
                    ? `<div class="cart-item-meta">Grabado: ${escapeHtml(item.customization.petName || '')}</div>`
                    : '';
                return `
                    <div class="cart-item">
                        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" onerror="this.src='Logo.png'">
                        <div>
                            <div class="cart-item-title">${escapeHtml(item.title)}</div>
                            ${item.variantLabel ? `<div class="cart-item-meta">${escapeHtml(item.variantLabel)}</div>` : ''}
                            ${customNote}
                            <div class="qty-control" aria-label="Cantidad">
                                <button type="button" data-cart-dec="${key}" aria-label="Disminuir cantidad">−</button>
                                <span>${item.qty}</span>
                                <button type="button" data-cart-inc="${key}" aria-label="Aumentar cantidad">+</button>
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-weight:700; color: var(--brand-ink); font-size:0.9rem;">${formatCLP(item.price * item.qty)}</div>
                            <button type="button" data-cart-del="${key}" aria-label="Eliminar producto" style="color: var(--danger); font-size:0.78rem; margin-top:8px;">
                                <i class="fa-regular fa-trash-can"></i> Quitar
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            body.querySelectorAll('[data-cart-dec]').forEach(btn => {
                btn.addEventListener('click', () => this.updateQty(btn.getAttribute('data-cart-dec'), -1));
            });
            body.querySelectorAll('[data-cart-inc]').forEach(btn => {
                btn.addEventListener('click', () => this.updateQty(btn.getAttribute('data-cart-inc'), 1));
            });
            body.querySelectorAll('[data-cart-del]').forEach(btn => {
                btn.addEventListener('click', () => this.removeItem(btn.getAttribute('data-cart-del')));
            });
        }
    };

    function openMobileDrawer() {
        const drawer = document.getElementById('mobileDrawer');
        if (!drawer) return;
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeMobileDrawer() {
        const drawer = document.getElementById('mobileDrawer');
        if (!drawer) return;
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        // Resetear submenús del drawer multinivel si existen
        const root = drawer.querySelector('[data-drawer-level="root"]');
        if (root) {
            drawer.querySelectorAll('[data-drawer-level]').forEach(el => {
                el.classList.toggle('hidden', el !== root);
            });
        }
    }

    function initMultilevelDrawer() {
        const drawer = document.getElementById('mobileDrawer');
        if (!drawer) return;
        const levels = drawer.querySelectorAll('[data-drawer-level]');
        if (!levels.length) return;

        const showLevel = (name) => {
            levels.forEach(el => {
                el.classList.toggle('hidden', el.getAttribute('data-drawer-level') !== name);
            });
            const vp = drawer.querySelector('.petshop-drawer-viewport');
            if (vp) vp.scrollTop = 0;
        };

        drawer.querySelectorAll('[data-open-sublevel]').forEach(btn => {
            btn.addEventListener('click', () => showLevel(btn.getAttribute('data-open-sublevel')));
        });

        drawer.querySelectorAll('[data-back-root]').forEach(btn => {
            btn.addEventListener('click', () => showLevel('root'));
        });

        // Al hacer clic en un filtro dentro del drawer, cerrar suavemente
        drawer.querySelectorAll('a[data-close-on-click]').forEach(a => {
            a.addEventListener('click', () => closeMobileDrawer());
        });
    }

    function openCartDrawer() {
        const drawer = document.getElementById('cartDrawer');
        if (!drawer) return;
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeCartDrawer() {
        const drawer = document.getElementById('cartDrawer');
        if (!drawer) return;
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function initHeaderAndDrawers() {
        const header = document.querySelector('.site-header');
        if (header) {
            window.addEventListener('scroll', () => {
                header.classList.toggle('is-scrolled', window.scrollY > 24);
            }, { passive: true });
        }

        document.querySelectorAll('[data-open-mobile-menu]').forEach(btn => {
            btn.addEventListener('click', openMobileDrawer);
        });
        document.querySelectorAll('[data-close-mobile-menu]').forEach(btn => {
            btn.addEventListener('click', closeMobileDrawer);
        });

        document.querySelectorAll('[data-open-cart]').forEach(btn => {
            btn.addEventListener('click', openCartDrawer);
        });
        document.querySelectorAll('[data-close-cart]').forEach(btn => {
            btn.addEventListener('click', closeCartDrawer);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeMobileDrawer();
                closeCartDrawer();
            }
        });

        // Buscador del header (desktop y móvil)
        document.querySelectorAll('[data-search-form]').forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const input = form.querySelector('input[type="search"], input[type="text"]');
                const q = input ? input.value.trim() : '';
                window.location.href = q ? `petshop.html?q=${encodeURIComponent(q)}` : 'petshop.html';
            });
        });
    }

    function initWhatsAppWidget() {
        const waBubble = document.getElementById('waBubble');
        const waWindow = document.getElementById('waWindow');
        if (!waBubble || !waWindow) return;

        waBubble.addEventListener('click', (e) => {
            e.stopPropagation();
            waWindow.classList.toggle('active');
        });

        document.addEventListener('click', (e) => {
            if (!waWindow.contains(e.target) && !waBubble.contains(e.target)) {
                waWindow.classList.remove('active');
            }
        });

        waWindow.addEventListener('click', (e) => e.stopPropagation());
    }

    function initRevealAnimations() {
        const elements = document.querySelectorAll('.reveal');
        if (!elements.length || !('IntersectionObserver' in window)) {
            elements.forEach(el => el.classList.add('is-visible'));
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

        elements.forEach(el => observer.observe(el));
    }

    function loadAnnouncementFromPB() {
        // Desactivado mientras PocketHost permanezca inactivo para evitar errores CORS en consola.
    }

    window.ElPekines = {
        CartStore,
        formatCLP,
        escapeHtml,
        openCartDrawer,
        closeCartDrawer
    };

    function initInteractive360Videos() {
        document.querySelectorAll('[data-tour-360]').forEach(wrap => {
            const video = wrap.querySelector('video');
            const bar = wrap.querySelector('.tour-360-progress-bar');
            if (!video) return;

            video.playbackRate = 0.85;
            let isDragging = false;
            let startX = 0;
            let startTime = 0;
            let wasPaused = false;

            video.addEventListener('timeupdate', () => {
                if (bar && video.duration) {
                    bar.style.width = `${(video.currentTime / video.duration) * 100}%`;
                }
            });

            const onStart = (clientX) => {
                if (!video.duration) return;
                isDragging = true;
                startX = clientX;
                startTime = video.currentTime;
                wasPaused = video.paused;
                video.pause();
                wrap.classList.add('is-dragging');
            };

            const onMove = (clientX) => {
                if (!isDragging || !video.duration) return;
                const deltaX = clientX - startX;
                const width = Math.max(wrap.clientWidth, 240);
                const deltaSec = (deltaX / width) * video.duration * 0.9;
                let nextTime = (startTime + deltaSec) % video.duration;
                if (nextTime < 0) nextTime += video.duration;
                video.currentTime = nextTime;
                if (bar) bar.style.width = `${(nextTime / video.duration) * 100}%`;
            };

            const onEnd = () => {
                if (!isDragging) return;
                isDragging = false;
                wrap.classList.remove('is-dragging');
                if (!wasPaused) video.play().catch(() => {});
            };

            wrap.addEventListener('mousedown', (e) => {
                if (e.target.closest('button, a')) return;
                onStart(e.clientX);
            });
            window.addEventListener('mousemove', (e) => onMove(e.clientX));
            window.addEventListener('mouseup', onEnd);

            wrap.addEventListener('touchstart', (e) => {
                if (e.target.closest('button, a') || !e.touches.length) return;
                onStart(e.touches[0].clientX);
            }, { passive: true });
            wrap.addEventListener('touchmove', (e) => {
                if (!e.touches.length) return;
                onMove(e.touches[0].clientX);
            }, { passive: true });
            wrap.addEventListener('touchend', onEnd);
        });
    }

    function initCardCarousels() {
        document.querySelectorAll('[data-card-carousel]').forEach(carousel => {
            const track = carousel.querySelector('.card-carousel-track');
            const slides = carousel.querySelectorAll('.card-carousel-slide');
            const dotsWrap = carousel.querySelector('.carousel-dots');
            const prevBtn = carousel.querySelector('.carousel-nav-btn.prev');
            const nextBtn = carousel.querySelector('.carousel-nav-btn.next');
            if (!track || slides.length <= 1) return;

            let idx = 0;
            let timer = null;
            let startX = 0;

            if (dotsWrap) {
                dotsWrap.innerHTML = Array.from(slides).map((_, i) =>
                    `<button type="button" class="carousel-dot ${i === 0 ? 'active' : ''}" aria-label="Ver foto ${i + 1}"></button>`
                ).join('');
            }
            const dots = dotsWrap ? dotsWrap.querySelectorAll('.carousel-dot') : [];

            const goTo = (next) => {
                idx = (next + slides.length) % slides.length;
                track.style.transform = `translateX(-${idx * 100}%)`;
                dots.forEach((d, i) => d.classList.toggle('active', i === idx));
            };

            const startAuto = () => {
                stopAuto();
                timer = setInterval(() => goTo(idx + 1), 3800);
            };
            const stopAuto = () => {
                if (timer) clearInterval(timer);
            };

            if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); goTo(idx - 1); startAuto(); });
            if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); goTo(idx + 1); startAuto(); });
            dots.forEach((d, i) => d.addEventListener('click', (e) => { e.stopPropagation(); goTo(i); startAuto(); }));

            carousel.addEventListener('mouseenter', stopAuto);
            carousel.addEventListener('mouseleave', startAuto);

            carousel.addEventListener('touchstart', (e) => {
                if (!e.touches.length) return;
                startX = e.touches[0].clientX;
                stopAuto();
            }, { passive: true });
            carousel.addEventListener('touchend', (e) => {
                if (!e.changedTouches.length) return;
                const diff = e.changedTouches[0].clientX - startX;
                if (Math.abs(diff) > 36) goTo(diff < 0 ? idx + 1 : idx - 1);
                startAuto();
            });

            startAuto();
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initHeaderAndDrawers();
        initMultilevelDrawer();
        initWhatsAppWidget();
        initRevealAnimations();
        initInteractive360Videos();
        initCardCarousels();
        CartStore.render();
        loadAnnouncementFromPB();
    });
})();
