/* ==========================================================================
   EL PEKINÉS — CONFIGURADOR DE PLACAS PERSONALIZADAS (VISTA PREVIA SVG)
   ========================================================================== */

(function () {
    const BASE_PRICE_CLP = 5900; // Referencia comercial inicial editable

    const COLORS = {
        dorado: { label: 'Dorado Champagne', fill1: '#E6D2A2', fill2: '#C8A86A', stroke: '#4A3420', text: '#1F3B3A' },
        rosa: { label: 'Rosa Empolvado', fill1: '#FBE8F1', fill2: '#F7BDD8', stroke: '#9E6D82', text: '#1F3B3A' },
        aqua: { label: 'Aqua Corporativo', fill1: '#BBE0E2', fill2: '#7FB4B6', stroke: '#1F3B3A', text: '#1F3B3A' },
        plata: { label: 'Plata Satinada', fill1: '#F4F6F8', fill2: '#C4CBD1', stroke: '#4F5A62', text: '#1F3B3A' },
        negro: { label: 'Negro Mate', fill1: '#3C4444', fill2: '#1A2222', stroke: '#C8A86A', text: '#F7F5F2' }
    };

    const FONTS = {
        clasica: { label: 'Clásica Boutique', family: "'Playfair Display', Georgia, serif" },
        moderna: { label: 'Moderna Limpia', family: "'Montserrat', sans-serif" },
        redondeada: { label: 'Redondeada', family: "'Quicksand', sans-serif" }
    };

    const MODELS = {
        hueso: 'Hueso',
        circulo: 'Círculo',
        corazon: 'Corazón',
        escudo: 'Escudo'
    };

    const cfg = {
        model: 'hueso',
        color: 'dorado',
        font: 'clasica',
        icon: '🐾',
        sides: 2,
        previewSide: 'front',
        petName: '',
        phone1: '',
        phone2: '',
        extraText: ''
    };

    function getShapeSvg(model, palette) {
        if (model === 'circulo') {
            return `
                <circle cx="140" cy="22" r="9" fill="none" stroke="${palette.fill1}" stroke-width="4"/>
                <circle cx="140" cy="108" r="76" fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.5"/>
            `;
        }
        if (model === 'corazon') {
            return `
                <circle cx="140" cy="20" r="9" fill="none" stroke="${palette.fill1}" stroke-width="4"/>
                <path d="M140 182 C75 138 42 98 42 68 C42 42 64 28 88 28 C110 28 128 42 140 58 C152 42 170 28 192 28 C216 28 238 42 238 68 C238 98 205 138 140 182 Z"
                    fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.5"/>
            `;
        }
        if (model === 'escudo') {
            return `
                <circle cx="140" cy="20" r="9" fill="none" stroke="${palette.fill1}" stroke-width="4"/>
                <path d="M62 36 L218 36 L218 108 C218 148 180 172 140 186 C100 172 62 148 62 108 Z"
                    fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.5"/>
            `;
        }
        // Hueso (por defecto)
        return `
            <circle cx="140" cy="26" r="9" fill="none" stroke="${palette.fill1}" stroke-width="4"/>
            <path d="M72 68 C54 46 24 62 36 86 C20 96 20 120 36 130 C24 154 54 170 72 148 L208 148 C226 170 256 154 244 130 C260 120 260 96 244 86 C256 62 226 46 208 68 Z"
                fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.5"/>
        `;
    }

    function renderPreview() {
        const stage = document.getElementById('placaSvgStage');
        const summary = document.getElementById('placaSummaryLine');
        if (!stage) return;

        const esc = window.ElPekines.escapeHtml;
        const palette = COLORS[cfg.color] || COLORS.dorado;
        const font = FONTS[cfg.font] || FONTS.clasica;
        const nameText = (cfg.petName || 'TU MASCOTA').toUpperCase();
        const phone1Text = cfg.phone1 || '+56 9 XXXX XXXX';
        const phone2Text = cfg.phone2 || '';
        const extraText = cfg.extraText || '';

        let innerText = '';
        if (cfg.sides === 1) {
            // Todo en frente
            innerText = `
                ${cfg.icon ? `<text x="140" y="76" text-anchor="middle" fill="${palette.text}" font-size="18">${esc(cfg.icon)}</text>` : ''}
                <text x="140" y="106" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="22" font-weight="700">${esc(nameText)}</text>
                <text x="140" y="128" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="11.5" font-weight="600">${esc(phone1Text)}</text>
                ${extraText ? `<text x="140" y="145" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="9.5" font-weight="500">${esc(extraText)}</text>` : ''}
            `;
        } else if (cfg.previewSide === 'front') {
            innerText = `
                ${cfg.icon ? `<text x="140" y="84" text-anchor="middle" fill="${palette.text}" font-size="22">${esc(cfg.icon)}</text>` : ''}
                <text x="140" y="${cfg.icon ? '120' : '112'}" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="25" font-weight="700">${esc(nameText)}</text>
            `;
        } else {
            innerText = `
                <text x="140" y="92" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="13" font-weight="700">${esc(phone1Text)}</text>
                ${phone2Text ? `<text x="140" y="114" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="12" font-weight="600">${esc(phone2Text)}</text>` : ''}
                ${extraText ? `<text x="140" y="${phone2Text ? '136' : '120'}" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="10.5" font-weight="500">${esc(extraText)}</text>` : ''}
            `;
        }

        stage.innerHTML = `
            <svg viewBox="0 0 280 200" width="260" height="190" role="img" aria-label="Vista previa de placa personalizada">
                <defs>
                    <linearGradient id="tagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="${palette.fill1}"/>
                        <stop offset="100%" stop-color="${palette.fill2}"/>
                    </linearGradient>
                </defs>
                ${getShapeSvg(cfg.model, palette)}
                ${innerText}
            </svg>
        `;

        if (summary) {
            summary.textContent = `Modelo ${MODELS[cfg.model]} · ${palette.label} · ${font.label} · ${cfg.sides === 2 ? '2 caras' : '1 cara'}`;
        }

        // Mostrar u ocultar botón reverso según caras
        const backBtn = document.querySelector('[data-preview-side="back"]');
        if (backBtn) {
            backBtn.style.display = cfg.sides === 2 ? 'inline-block' : 'none';
        }
    }

    function bindControls() {
        document.querySelectorAll('[data-model]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-model]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.model = btn.getAttribute('data-model');
                renderPreview();
            });
        });

        document.querySelectorAll('[data-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-color]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.color = btn.getAttribute('data-color');
                renderPreview();
            });
        });

        document.querySelectorAll('[data-font]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-font]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.font = btn.getAttribute('data-font');
                renderPreview();
            });
        });

        document.querySelectorAll('[data-icon]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-icon]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.icon = btn.getAttribute('data-icon');
                renderPreview();
            });
        });

        document.querySelectorAll('[data-sides]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-sides]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.sides = Number(btn.getAttribute('data-sides'));
                if (cfg.sides === 1) {
                    cfg.previewSide = 'front';
                    document.querySelectorAll('[data-preview-side]').forEach(b => b.classList.toggle('active', b.getAttribute('data-preview-side') === 'front'));
                }
                renderPreview();
            });
        });

        document.querySelectorAll('[data-preview-side]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-preview-side]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                cfg.previewSide = btn.getAttribute('data-preview-side');
                renderPreview();
            });
        });

        const bindInput = (inputId, counterId, field, max) => {
            const el = document.getElementById(inputId);
            const cnt = document.getElementById(counterId);
            if (!el) return;
            el.addEventListener('input', () => {
                cfg[field] = el.value.trim();
                if (cnt) cnt.textContent = `${el.value.length} / ${max}`;
                renderPreview();
            });
        };

        bindInput('placaPetName', 'countPetName', 'petName', 14);
        bindInput('placaPhone1', 'countPhone1', 'phone1', 16);
        bindInput('placaPhone2', 'countPhone2', 'phone2', 16);
        bindInput('placaExtraText', 'countExtraText', 'extraText', 24);

        const form = document.getElementById('placaBuilderForm');
        const errBox = document.getElementById('placaFormError');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                if (!cfg.petName || cfg.petName.length < 2) {
                    errBox.textContent = 'Ingresa el nombre de tu mascota (mínimo 2 caracteres).';
                    errBox.style.display = 'block';
                    return;
                }
                if (!cfg.phone1 || cfg.phone1.length < 8) {
                    errBox.textContent = 'Ingresa un teléfono de contacto válido.';
                    errBox.style.display = 'block';
                    return;
                }
                errBox.style.display = 'none';

                const customization = {
                    model: MODELS[cfg.model],
                    color: COLORS[cfg.color].label,
                    font: FONTS[cfg.font].label,
                    icon: cfg.icon || 'Sin icono',
                    sides: cfg.sides,
                    petName: cfg.petName,
                    phone1: cfg.phone1,
                    phone2: cfg.phone2,
                    extraText: cfg.extraText
                };

                const variantKey = `placa-${cfg.model}-${cfg.color}-${cfg.petName}-${cfg.phone1}`.toLowerCase().replace(/\s+/g, '-');

                window.ElPekines.CartStore.addItem({
                    id: 'placa-personalizada',
                    variantKey,
                    sku: `PLACA-${cfg.model.toUpperCase()}-${cfg.color.toUpperCase()}`,
                    title: `Placa Personalizada (${MODELS[cfg.model]})`,
                    variantLabel: `${COLORS[cfg.color].label} · ${FONTS[cfg.font].label} · ${cfg.sides} cara(s)`,
                    price: BASE_PRICE_CLP,
                    image: 'Logo.png',
                    qty: 1,
                    stock: 50,
                    customization
                });
            });
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindControls();
        renderPreview();
    });
})();
