/* ==========================================================================
   EL PEKINÉS — SIMULADOR DE PLACAS Y LLAVEROS PERSONALIZADOS
   Grabado láser presencial en Ñuñoa:
   - Placa Hueso Metálico (Rojo, Verde, Fucsia, Dorado — láser plateado)
   - Llavero Madera Natural (grabado láser oscuro con argolla metálica)
   ========================================================================== */

(function () {
    const WHATSAPP_NUMBER = '56976018029';

    const COLORS = {
        rojo: { label: 'Rojo Metálico', fill1: '#F0283A', fill2: '#A80D1B', stroke: '#7A0712', text: '#E8ECEF' },
        verde: { label: 'Verde Metálico', fill1: '#27CE63', fill2: '#0E7C36', stroke: '#085223', text: '#E8ECEF' },
        fucsia: { label: 'Fucsia Metálico', fill1: '#FF2BB4', fill2: '#C20A79', stroke: '#870553', text: '#F1F5F9' },
        dorado: { label: 'Dorado / Ámbar Metálico', fill1: '#FFB833', fill2: '#C47608', stroke: '#874D02', text: '#F3F4F6' }
    };

    const WOOD_PALETTE = {
        label: 'Madera Natural',
        fill1: '#E3C39B',
        fill2: '#C99E6E',
        stroke: '#8A623B',
        text: '#2B190E'
    };

    const FONTS = {
        clasica: { label: 'Clásica Boutique', family: "'Playfair Display', Georgia, serif" },
        moderna: { label: 'Moderna Limpia', family: "'Montserrat', sans-serif" },
        redondeada: { label: 'Redondeada', family: "'Quicksand', sans-serif" }
    };

    const cfg = {
        model: 'hueso',
        color: 'rojo',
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
        if (model === 'llavero-madera') {
            return `
                <circle cx="140" cy="24" r="14" fill="none" stroke="#D1D5DB" stroke-width="5"/>
                <circle cx="140" cy="43" r="6" fill="#CBD5E1" stroke="#64748B" stroke-width="1.5"/>
                <rect x="92" y="48" width="96" height="136" rx="8" fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.2"/>
            `;
        }
        return `
            <circle cx="140" cy="30" r="10" fill="none" stroke="#D1D5DB" stroke-width="4"/>
            <path d="M72 68 C54 46 24 62 36 86 C20 96 20 120 36 130 C24 154 54 170 72 148 L208 148 C226 170 256 154 244 130 C260 120 260 96 244 86 C256 62 226 46 208 68 L158 68 C154 50 126 50 122 68 Z"
                fill="url(#tagGrad)" stroke="${palette.stroke}" stroke-width="2.5"/>
            <circle cx="140" cy="63" r="4.5" fill="#1F3B3A"/>
        `;
    }

    function renderPreview() {
        const stage = document.getElementById('placaSvgStage');
        const summary = document.getElementById('placaSummaryLine');
        const colorSection = document.getElementById('colorPickerSection');
        if (!stage) return;

        const isWood = cfg.model === 'llavero-madera';
        if (colorSection) {
            colorSection.style.display = isWood ? 'none' : 'block';
        }

        const esc = window.ElPekines.escapeHtml;
        const palette = isWood ? WOOD_PALETTE : (COLORS[cfg.color] || COLORS.rojo);
        const font = FONTS[cfg.font] || FONTS.clasica;
        const nameText = cfg.petName || (isWood ? 'Cereza' : 'Mila');
        const phone1Text = cfg.phone1 || '+56 9 XXXX XXXX';
        const phone2Text = cfg.phone2 || '';
        const extraText = cfg.extraText || '';

        let innerText = '';
        if (isWood) {
            if (cfg.sides === 1) {
                innerText = `
                    ${cfg.icon ? `<text x="140" y="96" text-anchor="middle" fill="${palette.text}" font-size="24">${esc(cfg.icon)}</text>` : ''}
                    <text x="140" y="128" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="18" font-weight="700">${esc(nameText)}</text>
                    <text x="140" y="150" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="8.5" font-weight="600">${esc(phone1Text)}</text>
                    ${extraText ? `<text x="140" y="166" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="7.5">${esc(extraText)}</text>` : ''}
                `;
            } else if (cfg.previewSide === 'front') {
                innerText = `
                    ${cfg.icon ? `<text x="140" y="106" text-anchor="middle" fill="${palette.text}" font-size="30">${esc(cfg.icon)}</text>` : ''}
                    <text x="140" y="${cfg.icon ? '146' : '124'}" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="20" font-weight="700">${esc(nameText)}</text>
                `;
            } else {
                innerText = `
                    <text x="140" y="106" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="9.5" font-weight="700">${esc(phone1Text)}</text>
                    ${phone2Text ? `<text x="140" y="126" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="9" font-weight="600">${esc(phone2Text)}</text>` : ''}
                    ${extraText ? `<text x="140" y="${phone2Text ? '148' : '132'}" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="8.5">${esc(extraText)}</text>` : ''}
                `;
            }
        } else {
            if (cfg.sides === 1) {
                innerText = `
                    ${cfg.icon ? `<text x="140" y="88" text-anchor="middle" fill="${palette.text}" font-size="16" opacity="0.92">${esc(cfg.icon)}</text>` : ''}
                    <text x="140" y="114" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="22" font-weight="700" opacity="0.95">${esc(nameText)}</text>
                    <text x="140" y="134" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="11" font-weight="600" opacity="0.92">${esc(phone1Text)}</text>
                    ${extraText ? `<text x="140" y="147" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="9" font-weight="500" opacity="0.9">${esc(extraText)}</text>` : ''}
                `;
            } else if (cfg.previewSide === 'front') {
                innerText = `
                    ${cfg.icon ? `<text x="140" y="92" text-anchor="middle" fill="${palette.text}" font-size="20" opacity="0.92">${esc(cfg.icon)}</text>` : ''}
                    <text x="140" y="${cfg.icon ? '124' : '116'}" text-anchor="middle" fill="${palette.text}" font-family="${font.family}" font-size="26" font-weight="700" opacity="0.95">${esc(nameText)}</text>
                `;
            } else {
                innerText = `
                    <text x="140" y="98" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="13" font-weight="700" opacity="0.95">${esc(phone1Text)}</text>
                    ${phone2Text ? `<text x="140" y="118" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="12" font-weight="600" opacity="0.92">${esc(phone2Text)}</text>` : ''}
                    ${extraText ? `<text x="140" y="${phone2Text ? '138' : '124'}" text-anchor="middle" fill="${palette.text}" font-family="Montserrat, sans-serif" font-size="10.5" font-weight="500" opacity="0.9">${esc(extraText)}</text>` : ''}
                `;
            }
        }

        stage.innerHTML = `
            <svg viewBox="0 0 280 200" width="260" height="190" role="img" aria-label="Vista previa de ${isWood ? 'Llavero de Madera' : 'Placa Hueso ' + esc(palette.label)}">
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
            const productLabel = isWood ? 'Llavero Madera Grabado' : `Placa Hueso · ${palette.label}`;
            summary.textContent = `${productLabel} · ${font.label} · ${cfg.sides === 2 ? '2 caras' : '1 cara'}`;
        }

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

                const isWood = cfg.model === 'llavero-madera';
                const colorLabel = isWood ? 'Madera Natural' : (COLORS[cfg.color] || COLORS.rojo).label;
                const fontLabel = (FONTS[cfg.font] || FONTS.clasica).label;
                const lines = [
                    '¡Hola El Pekinés! Quiero coordinar este grabado presencial:',
                    `• Producto: ${isWood ? 'Llavero de Madera Grabado' : 'Placa Hueso Metálico'}`,
                    `• Acabado / Color: ${colorLabel}`,
                    `• Tipografía: ${fontLabel}`,
                    `• Icono: ${cfg.icon || 'Sin icono'}`,
                    `• Caras: ${cfg.sides === 2 ? '2 caras (Frente + Reverso)' : '1 cara (Solo Frente)'}`,
                    `• Nombre mascota: ${cfg.petName}`,
                    `• Teléfono principal: ${cfg.phone1}`
                ];
                if (cfg.phone2) lines.push(`• Teléfono secundario: ${cfg.phone2}`);
                if (cfg.extraText) lines.push(`• Texto adicional: ${cfg.extraText}`);

                const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
                window.open(waUrl, '_blank', 'noopener');
            });
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindControls();
        renderPreview();
    });
})();
