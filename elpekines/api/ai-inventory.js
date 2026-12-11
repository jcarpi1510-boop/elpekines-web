// ==========================================================================
// EL PEKINÉS — ASISTENTE IA DE INVENTARIO (VERCEL SERVERLESS + GEMINI)
// - Verifica Firebase ID Token + rol activo en Firestore `staff/{uid}`
// - Nunca expone GEMINI_API_KEY al navegador
// - Acciones: analyze_product_image, parse_invoice_image,
//             parse_natural_movement, restock_insights
// ==========================================================================

const FIREBASE_PROJECT_ID = 'el-pekines-cl';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function decodeJwtUid(idToken) {
    try {
        const parts = idToken.split('.');
        if (parts.length !== 3) return null;
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return payload.user_id || payload.sub || null;
    } catch {
        return null;
    }
}

async function verifyAuthorizedStaff(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return { ok: false, status: 401, error: 'Falta token de autorización.' };
    }
    const idToken = authHeader.slice(7).trim();
    const uid = decodeJwtUid(idToken);
    if (!uid) {
        return { ok: false, status: 401, error: 'Token inválido.' };
    }

    // Verificación autoritativa contra Firestore usando el propio token del staff:
    // firestore.rules solo permite `get` en staff/{uid} al dueño del token (isSelf).
    const staffUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/staff/${encodeURIComponent(uid)}`;
    const res = await fetch(staffUrl, {
        headers: { Authorization: `Bearer ${idToken}` }
    });

    if (!res.ok) {
        return { ok: false, status: 403, error: 'Usuario no autorizado como Staff activo.' };
    }

    const doc = await res.json();
    const fields = doc.fields || {};
    const active = fields.active && fields.active.booleanValue === true;
    const role = fields.role && fields.role.stringValue;

    if (!active || !['owner', 'admin', 'staff'].includes(role)) {
        return { ok: false, status: 403, error: 'Tu perfil de Staff está inactivo o sin permisos.' };
    }

    return { ok: true, uid, role };
}

async function callGeminiJson(parts, systemInstruction) {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
        const err = new Error('GEMINI_API_KEY no está configurada en Vercel.');
        err.statusCode = 503;
        throw err;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
        systemInstruction: {
            parts: [{ text: systemInstruction }]
        },
        contents: [
            {
                role: 'user',
                parts
            }
        ],
        generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
        }
    };

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });

    const data = await res.json();
    if (!res.ok) {
        const msg = (data.error && data.error.message) || `Gemini HTTP ${res.status}`;
        const err = new Error(msg);
        err.statusCode = res.status >= 400 && res.status < 600 ? res.status : 502;
        throw err;
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
        throw new Error('La IA no devolvió respuesta estructurada.');
    }

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    return JSON.parse(cleaned);
}

module.exports = async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'OPTIONS') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
    }

    try {
        // 1. Verificar Staff autenticado en Firebase
        const authCheck = await verifyAuthorizedStaff(req.headers.authorization);
        if (!authCheck.ok) {
            return res.status(authCheck.status).json({ error: authCheck.error });
        }

        const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
        const { action } = body;

        // 2. Despachar acción IA
        if (action === 'analyze_product_image') {
            const { imageBase64, mimeType } = body;
            if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length > 6_000_000) {
                return res.status(400).json({ error: 'Imagen inválida o demasiado grande (máx. ~4 MB).' });
            }

            const systemPrompt = `Eres un experto en catálogo de Pet Shop y clínica veterinaria en Chile (Veterinaria El Pekinés, Ñuñoa).
Analiza la foto del producto y devuelve ÚNICAMENTE un objeto JSON válido con estas claves exactas:
{
  "title": "Nombre comercial claro en español de Chile (máx 120 chars)",
  "brand": "Marca exacta visible en el envase",
  "line": "Línea o submarca visible si aplica, o vacío",
  "species": "perros" | "gatos" | "ambos",
  "category": "alimentos-secos" | "alimentos-humedos" | "snacks" | "higiene" | "suplementos" | "juguetes" | "accesorios" | "collares-arneses-correas" | "vestuario" | "placas" | "veterinarios-autorizados",
  "format": "Peso o volumen exacto visible ej. 2 kg, 400 g, 300 mL (vacío si no se ve)",
  "stage": "Etapa de vida ej. Cachorros, Gatitos, Adultos, 7+, Todas las edades",
  "suggested_sku": "Código SKU corto en MAYÚSCULAS con guiones ej. RC-GI-2KG",
  "short_desc": "Descripción comercial clara y profesional en español de Chile (2-3 frases)",
  "note": "Nota útil de uso o clínica si aplica",
  "vet_recommended": true | false,
  "requires_prescription": true | false
}
NO inventes precios ni datos que no correspondan al envase. Marca requires_prescription=true solo si es un medicamento veterinario sujeto a receta.`;

            const result = await callGeminiJson(
                [
                    { text: 'Analiza este producto de Pet Shop y extrae su ficha estructurada en JSON.' },
                    { inlineData: { mimeType: mimeType || 'image/webp', data: imageBase64 } }
                ],
                systemPrompt
            );

            return res.status(200).json({ ok: true, data: result });
        }

        if (action === 'parse_invoice_image') {
            const { imageBase64, mimeType, catalog } = body;
            if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length > 6_000_000) {
                return res.status(400).json({ error: 'Imagen de factura inválida o demasiado grande.' });
            }

            const catalogSummary = Array.isArray(catalog) ? catalog.slice(0, 250) : [];
            const systemPrompt = `Eres un asistente contable y de inventario para un Pet Shop en Chile (moneda CLP).
Recibirás la foto de una factura, boleta o guía de despacho de proveedor y el catálogo actual del Pet Shop.
Extrae cada línea de producto con su cantidad recibida y busca la mejor coincidencia en el catálogo actual (por marca, nombre, formato o SKU).
Devuelve ÚNICAMENTE un JSON válido:
{
  "supplier": "Nombre del proveedor si se ve, o vacío",
  "document_ref": "Número de factura/guía si se ve, o vacío",
  "items": [
    {
      "raw_name": "Descripción exacta en la factura",
      "quantity": 5,
      "unit_cost_clp": 12500,
      "matched_product_id": "id exacto del catálogo o null si es producto nuevo",
      "matched_title": "título del producto encontrado o vacío",
      "confidence": "alta" | "media" | "sin_coincidencia"
    }
  ]
}
quantity debe ser un entero positivo. Si no puedes leer el costo unitario, devuelve null en unit_cost_clp.`;

            const result = await callGeminiJson(
                [
                    { text: `Catálogo actual de la tienda:\n${JSON.stringify(catalogSummary)}\n\nLee esta factura/guía de proveedor y cruza los productos:` },
                    { inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } }
                ],
                systemPrompt
            );

            return res.status(200).json({ ok: true, data: result });
        }

        if (action === 'parse_natural_movement') {
            const { text, catalog } = body;
            if (!text || typeof text !== 'string' || text.trim().length < 3 || text.length > 1000) {
                return res.status(400).json({ error: 'Escribe o dicta qué vendiste o repusiste.' });
            }

            const catalogSummary = Array.isArray(catalog) ? catalog.slice(0, 250) : [];
            const systemPrompt = `Eres el asistente de caja e inventario de Veterinaria El Pekinés (Chile).
El usuario te escribirá o dictará por voz ventas presenciales o reposiciones (ej: "vendí 2 cremitos atún y 1 shampoo hydra", "llegaron 5 urinary").
Cruza lo que dice con el catálogo actual y devuelve ÚNICAMENTE un JSON válido:
{
  "movements": [
    {
      "productId": "id exacto del catálogo",
      "sku": "sku del producto",
      "title": "título del producto",
      "type": "sale_pos" | "restock",
      "delta": -2,
      "reason": "Venta presencial dictada" | "Reposición dictada",
      "confidence": "alta" | "media"
    }
  ],
  "unmatched": ["productos mencionados que no existen en el catálogo"]
}
Reglas estrictas:
- Si es venta ("vendí", "salió", "se llevó", "cobré"), type="sale_pos" y delta DEBE ser entero negativo (ej. -2).
- Si es ingreso ("llegaron", "repuse", "entró", "compré"), type="restock" y delta DEBE ser entero positivo (ej. 5).
- Solo usa productId que existan textualmente en el catálogo entregado.`;

            const result = await callGeminiJson(
                [
                    { text: `Catálogo actual:\n${JSON.stringify(catalogSummary)}\n\nInstrucción del usuario: "${text.trim()}"` }
                ],
                systemPrompt
            );

            return res.status(200).json({ ok: true, data: result });
        }

        if (action === 'restock_insights') {
            const { catalog, movements } = body;
            const catalogSummary = Array.isArray(catalog) ? catalog.slice(0, 250) : [];
            const movSummary = Array.isArray(movements) ? movements.slice(0, 100) : [];

            const systemPrompt = `Eres un asesor de compras e inventario para Veterinaria y Pet Shop El Pekinés en Ñuñoa, Chile.
Analiza el inventario actual y el historial reciente de movimientos.
Devuelve ÚNICAMENTE un JSON válido en español de Chile:
{
  "summary": "Resumen ejecutivo breve (2-3 líneas) de la salud actual del inventario",
  "urgent_orders": [
    {
      "productId": "id",
      "title": "Nombre",
      "brand": "Marca",
      "current_stock": 0,
      "suggested_order_qty": 6,
      "priority": "urgente" | "pronto" | "observar",
      "reason": "Motivo concreto basado en stock y rotación"
    }
  ],
  "whatsapp_supplier_draft": "Mensaje corto y ordenado listo para copiar y enviar al proveedor por WhatsApp con el pedido sugerido"
}`;

            const result = await callGeminiJson(
                [
                    { text: `Inventario actual:\n${JSON.stringify(catalogSummary)}\n\nÚltimos movimientos:\n${JSON.stringify(movSummary)}` }
                ],
                systemPrompt
            );

            return res.status(200).json({ ok: true, data: result });
        }

        return res.status(400).json({ error: `Acción no soportada: ${action}` });
    } catch (err) {
        console.error('Error en /api/ai-inventory:', err);
        const status = err.statusCode || 500;
        return res.status(status).json({
            error: err.message || 'Error interno en el asistente de IA.'
        });
    }
};
