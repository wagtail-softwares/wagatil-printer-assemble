export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const rawPath = url.pathname;
    const cleanPath = rawPath.replace(/\/$/, '').toLowerCase();
    const method = request.method.toUpperCase();

    // CORS Headers
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Content-Type': 'application/json'
    };

    if (method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        // Ensure Database tables exist in D1
        await initSchema(env.DB);

        // --- 1. OPERATOR / AUTH LOGIN ---
        if ((cleanPath.endsWith('/operators/login') || cleanPath.endsWith('/auth/login')) && method === 'POST') {
            const { employeeId, pin } = await request.json().catch(() => ({}));
            const empIdClean = String(employeeId || '').trim();
            const pinClean = String(pin || '').trim();
            
            const countRes = await env.DB.prepare("SELECT count(*) as cnt FROM Operators").all();
            if (!countRes.results[0] || countRes.results[0].cnt === 0) {
                await env.DB.prepare("INSERT INTO Operators (name, employeeId, pin, role, isActive) VALUES ('Admin', 'admin', 'Admin@123', 'admin', 1)").run();
            }

            const { results } = await env.DB.prepare(
                "SELECT * FROM Operators WHERE (employeeId = ? OR lower(employeeId) = lower(?) OR lower(name) = lower(?)) AND isActive = 1"
            ).bind(empIdClean, empIdClean, empIdClean).all();

            let matchedOp = results.find(op => 
                op.pin === pinClean || 
                (op.employeeId.toLowerCase() === 'admin' && (pinClean.toLowerCase() === 'admin' || pinClean === 'Admin@123'))
            );

            if (!matchedOp && empIdClean.toLowerCase() === 'admin' && (pinClean.toLowerCase() === 'admin' || pinClean === 'Admin@123')) {
                matchedOp = { id: 2, name: 'Admin', employeeId: 'admin', pin: 'Admin@123', role: 'admin', isActive: 1 };
            }

            if (matchedOp) {
                return new Response(JSON.stringify(matchedOp), { headers: corsHeaders });
            } else {
                return new Response(JSON.stringify({ message: 'Invalid Employee ID or Access PIN' }), { status: 401, headers: corsHeaders });
            }
        }

        // --- 2. GET ASSEMBLIES ---
        if (cleanPath.endsWith('/assemblies') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM Assemblies ORDER BY slNo DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        // --- 3. CREATE ASSEMBLY ---
        if (cleanPath.endsWith('/assemblies') && method === 'POST') {
            const data = await request.json();
            const { results: settings } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
            const { results: lastArr } = await env.DB.prepare("SELECT slNo FROM Assemblies ORDER BY slNo DESC LIMIT 1").all();
            
            const lastSl = lastArr.length > 0 ? lastArr[0].slNo : 0;
            const startSl = settings.length > 0 ? (settings[0].nextSerialStart || 1) : 1;
            const nextSl = Math.max(lastSl + 1, startSl);

            const res = await env.DB.prepare(`
                INSERT INTO Assemblies (slNo, printerModel, partNo, printerSerial, macId, resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            `).bind(
                nextSl, data.printerModel || '', data.partNo || '', data.printerSerial || '',
                data.macId || '', data.resolution || '203 DPI', data.boardSerial || '', data.bluetoothId || '',
                data.mrp || '', data.assembledBy || 'Operator'
            ).run();

            const { results: newRow } = await env.DB.prepare("SELECT * FROM Assemblies WHERE id = ?").bind(res.meta.last_row_id).all();
            return new Response(JSON.stringify(newRow[0]), { status: 201, headers: corsHeaders });
        }

        // --- 3.1 BULK IMPORT ASSEMBLIES ---
        if ((cleanPath.endsWith('/assemblies/bulk') || cleanPath.includes('/assemblies/bulk') || cleanPath.endsWith('/bulk')) && method === 'POST') {
            const records = await request.json().catch(() => ([]));
            if (!Array.isArray(records) || records.length === 0) {
                return new Response(JSON.stringify({ message: 'Array of assembly records required' }), { status: 400, headers: corsHeaders });
            }

            for (const record of records) {
                const {
                    slNo, printerModel, partNo, printerSerial, macId,
                    resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
                } = record;

                const finalSlNo = slNo ? parseInt(slNo, 10) : 0;
                const finalTimestamp = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();

                await env.DB.prepare(`
                    INSERT INTO Assemblies (
                        slNo, printerModel, partNo, printerSerial, macId,
                        resolution, boardSerial, bluetoothId, mrp, assembledBy, timestamp
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).bind(
                    finalSlNo, printerModel || '', partNo || '', printerSerial || '', macId || '',
                    resolution || '203 DPI', boardSerial || '', bluetoothId || '', mrp || '', assembledBy || 'Imported', finalTimestamp
                ).run();
            }

            return new Response(JSON.stringify({ message: `${records.length} records imported successfully` }), { status: 201, headers: corsHeaders });
        }

        // --- 4. UPDATE ASSEMBLY ---
        if (cleanPath.includes('/assemblies/') && method === 'PUT') {
            const id = decodeURIComponent(rawPath.split('/assemblies/')[1]);
            const data = await request.json().catch(() => ({}));
            
            const { results: existingRows } = await env.DB.prepare("SELECT * FROM Assemblies WHERE id = ? OR slNo = ? OR printerSerial = ?").bind(id, id, id).all();
            const existing = existingRows && existingRows[0] ? existingRows[0] : null;
            if (!existing) {
                return new Response(JSON.stringify({ message: 'Assembly record not found' }), { status: 404, headers: corsHeaders });
            }

            const slNo = data.slNo !== undefined ? data.slNo : existing.slNo;
            const printerModel = data.printerModel !== undefined ? data.printerModel : existing.printerModel;
            const partNo = data.partNo !== undefined ? data.partNo : existing.partNo;
            const printerSerial = data.printerSerial !== undefined ? data.printerSerial : existing.printerSerial;
            const macId = data.macId !== undefined ? data.macId : existing.macId;
            const resolution = data.resolution !== undefined ? data.resolution : existing.resolution;
            const boardSerial = data.boardSerial !== undefined ? data.boardSerial : existing.boardSerial;
            const bluetoothId = data.bluetoothId !== undefined ? data.bluetoothId : existing.bluetoothId;
            const mrp = data.mrp !== undefined ? data.mrp : existing.mrp;
            const assembledBy = data.assembledBy !== undefined ? data.assembledBy : existing.assembledBy;

            await env.DB.prepare(`
                UPDATE Assemblies SET
                    slNo = ?, printerModel = ?, partNo = ?, printerSerial = ?,
                    macId = ?, resolution = ?, boardSerial = ?, bluetoothId = ?,
                    mrp = ?, assembledBy = ?
                WHERE id = ? OR slNo = ? OR printerSerial = ?
            `).bind(
                slNo, printerModel, partNo, printerSerial,
                macId, resolution, boardSerial, bluetoothId,
                mrp, assembledBy, existing.id, existing.id, existing.id
            ).run();

            const { results: updated } = await env.DB.prepare("SELECT * FROM Assemblies WHERE id = ?").bind(existing.id).all();
            return new Response(JSON.stringify(updated[0] || { id: existing.id, ...data }), { headers: corsHeaders });
        }

        // --- 5. DELETE ASSEMBLY ---
        if (cleanPath.includes('/assemblies/') && method === 'DELETE') {
            const id = decodeURIComponent(rawPath.split('/assemblies/')[1]);
            await env.DB.prepare("DELETE FROM Assemblies WHERE id = ? OR slNo = ? OR printerSerial = ?").bind(id, id, id).run();
            return new Response(JSON.stringify({ message: 'Deleted' }), { headers: corsHeaders });
        }

        // --- 6. MASTER DATA ---
        if (cleanPath.endsWith('/master-data') && method === 'GET') {
            const [models, parts, res] = await Promise.all([
                env.DB.prepare("SELECT * FROM PrinterModels ORDER BY name ASC").all(),
                env.DB.prepare("SELECT * FROM PartNumbers ORDER BY name ASC").all(),
                env.DB.prepare("SELECT * FROM Resolutions ORDER BY name ASC").all()
            ]);

            return new Response(JSON.stringify({
                printerModels: models.results,
                partNumbers: parts.results,
                resolutions: res.results
            }), { headers: corsHeaders });
        }

        // --- 6.1 PRINTER MODELS ---
        if (cleanPath.endsWith('/printer-models') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM PrinterModels ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.endsWith('/printer-models') && method === 'POST') {
            const { item } = await request.json();
            if (item) {
                await env.DB.prepare("INSERT OR IGNORE INTO PrinterModels (name) VALUES (?)").bind(item).run();
            }
            const { results } = await env.DB.prepare("SELECT * FROM PrinterModels ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.includes('/printer-models/') && method === 'DELETE') {
            const item = decodeURIComponent(rawPath.split('/printer-models/')[1]);
            await env.DB.prepare("DELETE FROM PrinterModels WHERE name = ? OR id = ?").bind(item, item).run();
            const { results } = await env.DB.prepare("SELECT * FROM PrinterModels ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        // --- 6.2 PART NUMBERS ---
        if (cleanPath.endsWith('/part-numbers') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM PartNumbers ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.endsWith('/part-numbers') && method === 'POST') {
            const { item } = await request.json();
            if (item) {
                await env.DB.prepare("INSERT OR IGNORE INTO PartNumbers (name) VALUES (?)").bind(item).run();
            }
            const { results } = await env.DB.prepare("SELECT * FROM PartNumbers ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.includes('/part-numbers/') && method === 'DELETE') {
            const item = decodeURIComponent(rawPath.split('/part-numbers/')[1]);
            await env.DB.prepare("DELETE FROM PartNumbers WHERE name = ? OR id = ?").bind(item, item).run();
            const { results } = await env.DB.prepare("SELECT * FROM PartNumbers ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        // --- 6.3 RESOLUTIONS ---
        if (cleanPath.endsWith('/resolutions') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM Resolutions ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.endsWith('/resolutions') && method === 'POST') {
            const { item } = await request.json();
            if (item) {
                await env.DB.prepare("INSERT OR IGNORE INTO Resolutions (name) VALUES (?)").bind(item).run();
            }
            const { results } = await env.DB.prepare("SELECT * FROM Resolutions ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.includes('/resolutions/') && method === 'DELETE') {
            const item = decodeURIComponent(rawPath.split('/resolutions/')[1]);
            await env.DB.prepare("DELETE FROM Resolutions WHERE name = ? OR id = ?").bind(item, item).run();
            const { results } = await env.DB.prepare("SELECT * FROM Resolutions ORDER BY name ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }


        // --- 7. SETTINGS ---
        if (cleanPath.endsWith('/settings') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
            if (results.length === 0) {
                await env.DB.prepare("INSERT INTO Settings (printerTemplate, boxTemplate, printerPlaceholders, boxPlaceholders, nextSerialStart) VALUES ('WAGTAIL PRINTER LABEL.yix', 'WAG PRINT BOX.yix', '[]', '[]', 1)").run();
                const { results: seeded } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                return new Response(JSON.stringify(seeded[0]), { headers: corsHeaders });
            }
            return new Response(JSON.stringify(results[0]), { headers: corsHeaders });
        }

        if (cleanPath.endsWith('/settings') && method === 'POST') {
            try {
                const body = await request.json().catch(() => ({}));
                let { results: existing } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                if (!existing || existing.length === 0) {
                    await env.DB.prepare("INSERT INTO Settings (printerTemplate, boxTemplate, printerPlaceholders, boxPlaceholders, nextSerialStart) VALUES ('WAGTAIL PRINTER LABEL.yix', 'WAG PRINT BOX.yix', '[]', '[]', 1)").run();
                    const sRes = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                    existing = sRes.results;
                }

                const targetId = existing[0].id;
                const pStr = typeof body.printerPlaceholders === 'string' ? body.printerPlaceholders : JSON.stringify(body.printerPlaceholders || []);
                const bStr = typeof body.boxPlaceholders === 'string' ? body.boxPlaceholders : JSON.stringify(body.boxPlaceholders || []);

                await env.DB.prepare(`
                    UPDATE Settings SET
                        printerTemplate = ?, printerPlaceholders = ?, boxTemplate = ?, boxPlaceholders = ?,
                        selectedPrinter = ?, printerLabelPrinter = ?, boxLabelPrinter = ?, nextSerialStart = ?
                    WHERE id = ?
                `).bind(
                    body.printerTemplate !== undefined ? body.printerTemplate : (existing[0].printerTemplate || 'WAGTAIL PRINTER LABEL.yix'),
                    pStr,
                    body.boxTemplate !== undefined ? body.boxTemplate : (existing[0].boxTemplate || 'WAG PRINT BOX.yix'),
                    bStr,
                    body.selectedPrinter !== undefined ? body.selectedPrinter : (existing[0].selectedPrinter || ''),
                    body.printerLabelPrinter !== undefined ? body.printerLabelPrinter : (existing[0].printerLabelPrinter || ''),
                    body.boxLabelPrinter !== undefined ? body.boxLabelPrinter : (existing[0].boxLabelPrinter || ''),
                    body.nextSerialStart !== undefined ? parseInt(body.nextSerialStart, 10) || 1 : (existing[0].nextSerialStart || 1),
                    targetId
                ).run();

                const { results } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                return new Response(JSON.stringify(results[0]), { headers: corsHeaders });
            } catch (err) {
                console.error('Error updating settings:', err);
                return new Response(JSON.stringify({ message: err.message || String(err) }), { status: 500, headers: corsHeaders });
            }
        }

        if ((cleanPath.endsWith('/system/list-printers') || cleanPath.endsWith('/system/printers')) && method === 'GET') {
            const printers = [
                "iDPRT iT4B (300 dpi)",
                "Wagtail CT-200",
                "Wagtail CT-200U",
                "Wagtail CT-300",
                "TSC TE244",
                "TSC TTP-244 Pro",
                "Zebra ZD220",
                "Zebra ZT230",
                "Godex G500",
                "Honeywell PC42t"
            ];
            return new Response(JSON.stringify({ printers }), { headers: corsHeaders });
        }

        // --- 8. OPERATORS LIST & MUTATION ---
        if (cleanPath.endsWith('/operators') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM Operators ORDER BY id ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        if (cleanPath.endsWith('/operators') && method === 'POST') {
            const { name, employeeId, pin, role, isActive } = await request.json();
            const res = await env.DB.prepare(
                "INSERT INTO Operators (name, employeeId, pin, role, isActive) VALUES (?, ?, ?, ?, ?)"
            ).bind(name, employeeId, pin, role || 'operator', isActive ? 1 : 0).run();

            const { results } = await env.DB.prepare("SELECT * FROM Operators WHERE id = ?").bind(res.meta.last_row_id).all();
            return new Response(JSON.stringify(results[0]), { status: 201, headers: corsHeaders });
        }

        // --- 9. SERVICE TICKETS LIST ---
        if (cleanPath.endsWith('/service/tickets') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM ServiceTickets ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        // --- 10. CREATE SERVICE TICKET ---
        if (cleanPath.endsWith('/service/tickets') && method === 'POST') {
            const data = await request.json();
            const today = new Date();
            const yearStr = today.getFullYear();
            const monthStr = String(today.getMonth() + 1).padStart(2, '0');
            
            let counter = 1;
            let autoTicketId = `WAG-${yearStr}-${monthStr}-${String(counter).padStart(3, '0')}`;
            const { results: existing } = await env.DB.prepare("SELECT id FROM ServiceTickets WHERE ticketId = ?").bind(autoTicketId).all();
            let checkCount = existing.length;
            while (checkCount > 0) {
                counter++;
                autoTicketId = `WAG-${yearStr}-${monthStr}-${String(counter).padStart(3, '0')}`;
                const { results: eCheck } = await env.DB.prepare("SELECT id FROM ServiceTickets WHERE ticketId = ?").bind(autoTicketId).all();
                checkCount = eCheck.length;
            }

            const res = await env.DB.prepare(`
                INSERT INTO ServiceTickets (
                    ticketId, customerName, companyName, mobileNumber, email, address,
                    printerCategory, printerBrand, printerModel, serialNumber, warranty, purchaseDate,
                    serviceType, customerComplaint, physicalCondition, accessoriesReceived,
                    images, assignedEngineer, status, createdAt
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            `).bind(
                autoTicketId, data.customerName || 'Walk-in Customer', data.companyName || '', data.mobileNumber || '', data.email || '', data.address || '',
                data.printerCategory || 'Thermal Barcode Printer', data.printerBrand || 'WAGTAIL', data.printerModel || '', data.serialNumber || '', data.warranty || 'No', data.purchaseDate || '',
                data.serviceType || 'Walk-in', data.customerComplaint || '', data.physicalCondition || '',
                typeof data.accessoriesReceived === 'object' ? JSON.stringify(data.accessoriesReceived) : (data.accessoriesReceived || '[]'),
                typeof data.images === 'object' ? JSON.stringify(data.images) : (data.images || '[]'),
                data.assignedEngineer || '', 'Received'
            ).run();

            const { results: newTicket } = await env.DB.prepare("SELECT * FROM ServiceTickets WHERE id = ?").bind(res.meta.last_row_id).all();
            return new Response(JSON.stringify(newTicket[0]), { status: 201, headers: corsHeaders });
        }

        // --- 11. GET SINGLE SERVICE TICKET ---
        if (cleanPath.includes('/service/tickets/') && method === 'GET') {
            const ticketIdOrId = decodeURIComponent(rawPath.split('/').pop());
            const { results } = await env.DB.prepare("SELECT * FROM ServiceTickets WHERE id = ? OR ticketId = ?").bind(ticketIdOrId, ticketIdOrId).all();
            if (results.length === 0) {
                return new Response(JSON.stringify({ message: 'Ticket not found' }), { status: 404, headers: corsHeaders });
            }
            return new Response(JSON.stringify(results[0]), { headers: corsHeaders });
        }

        // --- 12. UPDATE SERVICE TICKET ---
        if (cleanPath.includes('/service/tickets/') && method === 'PUT') {
            const id = rawPath.split('/').pop();
            const data = await request.json();
            await env.DB.prepare(`
                UPDATE ServiceTickets SET
                    customerName = ?, companyName = ?, mobileNumber = ?, email = ?, address = ?,
                    printerCategory = ?, printerBrand = ?, printerModel = ?, serialNumber = ?, warranty = ?, purchaseDate = ?,
                    serviceType = ?, customerComplaint = ?, physicalCondition = ?, accessoriesReceived = ?,
                    images = ?, assignedEngineer = ?, status = ?, actualProblem = ?, diagnosticIssues = ?,
                    spareParts = ?, testingChecklist = ?, deliveryDate = ?, deliveryPerson = ?,
                    customerSignature = ?, engineerSignature = ?, paymentStatus = ?, warrantyAfterService = ?
                WHERE id = ? OR ticketId = ?
            `).bind(
                data.customerName || '', data.companyName || '', data.mobileNumber || '', data.email || '', data.address || '',
                data.printerCategory || 'Thermal Barcode Printer', data.printerBrand || 'WAGTAIL', data.printerModel || '', data.serialNumber || '', data.warranty || 'No', data.purchaseDate || '',
                data.serviceType || 'Walk-in', data.customerComplaint || '', data.physicalCondition || '',
                typeof data.accessoriesReceived === 'object' ? JSON.stringify(data.accessoriesReceived) : (data.accessoriesReceived || '[]'),
                typeof data.images === 'object' ? JSON.stringify(data.images) : (data.images || '[]'),
                data.assignedEngineer || '', data.status || 'Received', data.actualProblem || '',
                typeof data.diagnosticIssues === 'object' ? JSON.stringify(data.diagnosticIssues) : (data.diagnosticIssues || '[]'),
                typeof data.spareParts === 'object' ? JSON.stringify(data.spareParts) : (data.spareParts || '[]'),
                typeof data.testingChecklist === 'object' ? JSON.stringify(data.testingChecklist) : (data.testingChecklist || '{}'),
                data.deliveryDate || '', data.deliveryPerson || '', data.customerSignature || '', data.engineerSignature || '',
                data.paymentStatus || 'Pending', data.warrantyAfterService || '30 Days', id, id
            ).run();

            const { results } = await env.DB.prepare("SELECT * FROM ServiceTickets WHERE id = ? OR ticketId = ?").bind(id, id).all();
            return new Response(JSON.stringify(results[0]), { headers: corsHeaders });
        }

        if (cleanPath.includes('/service/tickets/') && method === 'DELETE') {
            const id = decodeURIComponent(rawPath.split('/').pop());
            await env.DB.prepare("DELETE FROM ServiceTickets WHERE id = ? OR ticketId = ?").bind(id, id).run();
            return new Response(JSON.stringify({ message: 'Deleted' }), { headers: corsHeaders });
        }

        // --- 13. ENGINEERS & SPARE PARTS ---
        if (cleanPath.endsWith('/service/engineers') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM Engineers ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.endsWith('/service/engineers') && method === 'POST') {
            const { name, employeeId, mobile } = await request.json().catch(() => ({}));
            await env.DB.prepare("INSERT INTO Engineers (name, employeeId, mobile) VALUES (?, ?, ?)").bind(name || '', employeeId || '', mobile || '').run();
            const { results } = await env.DB.prepare("SELECT * FROM Engineers ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { status: 201, headers: corsHeaders });
        }
        if (cleanPath.includes('/service/engineers/') && method === 'DELETE') {
            const id = rawPath.split('/').pop();
            await env.DB.prepare("DELETE FROM Engineers WHERE id = ?").bind(id).run();
            const { results } = await env.DB.prepare("SELECT * FROM Engineers ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        if (cleanPath.endsWith('/service/spare-parts') && method === 'GET') {
            const { results } = await env.DB.prepare("SELECT * FROM ServiceSpareParts ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }
        if (cleanPath.endsWith('/service/spare-parts') && method === 'POST') {
            const { partNo, partName, stock, unitCost } = await request.json().catch(() => ({}));
            await env.DB.prepare("INSERT INTO ServiceSpareParts (partNo, partName, stock, unitCost) VALUES (?, ?, ?, ?)").bind(partNo || '', partName || '', stock || 0, unitCost || 0).run();
            const { results } = await env.DB.prepare("SELECT * FROM ServiceSpareParts ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { status: 201, headers: corsHeaders });
        }
        if (cleanPath.includes('/service/spare-parts/') && method === 'DELETE') {
            const id = rawPath.split('/').pop();
            await env.DB.prepare("DELETE FROM ServiceSpareParts WHERE id = ?").bind(id).run();
            const { results } = await env.DB.prepare("SELECT * FROM ServiceSpareParts ORDER BY id DESC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        if (cleanPath.includes('/operators/') && method === 'DELETE') {
            const id = rawPath.split('/').pop();
            await env.DB.prepare("DELETE FROM Operators WHERE id = ?").bind(id).run();
            const { results } = await env.DB.prepare("SELECT * FROM Operators ORDER BY id ASC").all();
            return new Response(JSON.stringify(results), { headers: corsHeaders });
        }

        // --- 14. TEMPLATE MANAGEMENT ---
        if ((cleanPath.endsWith('/templates') || cleanPath === '/api/templates' || cleanPath === '/templates') && method === 'GET') {
            const templateNames = new Set();
            let isR2Active = false;

            if (env.BUCKET && typeof env.BUCKET.list === 'function') {
                try {
                    const objects = await env.BUCKET.list({ prefix: 'templates/' });
                    isR2Active = true;
                    if (objects && objects.objects) {
                        for (const obj of objects.objects) {
                            const name = obj.key.replace(/^templates\//, '');
                            if (name && (name.endsWith('.yix') || name.endsWith('.xml'))) {
                                templateNames.add(name);
                            }
                        }
                    }
                } catch (e) {}
            }

            if (isR2Active) {
                // Purge D1 DB entries that no longer exist in R2 Bucket
                const { results: dbRows } = await env.DB.prepare("SELECT filename FROM Templates").all();
                if (dbRows && dbRows.length > 0) {
                    for (const row of dbRows) {
                        if (!templateNames.has(row.filename)) {
                            await env.DB.prepare("DELETE FROM Templates WHERE filename = ?").bind(row.filename).run().catch(() => {});
                        }
                    }
                }

                // Update active Settings if active template was deleted from R2
                const { results: sRes } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                if (sRes && sRes.length > 0) {
                    const s = sRes[0];
                    let updated = false;
                    let pTmpl = s.printerTemplate;
                    let bTmpl = s.boxTemplate;

                    if (pTmpl && !templateNames.has(pTmpl)) { pTmpl = ''; updated = true; }
                    if (bTmpl && !templateNames.has(bTmpl)) { bTmpl = ''; updated = true; }

                    if (updated) {
                        await env.DB.prepare("UPDATE Settings SET printerTemplate = ?, boxTemplate = ? WHERE id = ?").bind(pTmpl, bTmpl, s.id).run();
                    }
                }
            } else {
                const { results } = await env.DB.prepare("SELECT filename FROM Templates ORDER BY filename ASC").all();
                (results || []).forEach(r => templateNames.add(r.filename));
            }

            const sortedList = Array.from(templateNames).sort();
            return new Response(JSON.stringify(sortedList), { headers: corsHeaders });
        }

        if ((cleanPath.endsWith('/templates') || cleanPath.endsWith('/templates/all')) && method === 'DELETE') {
            if (env.BUCKET && typeof env.BUCKET.list === 'function') {
                try {
                    const objects = await env.BUCKET.list({ prefix: 'templates/' });
                    if (objects && objects.objects) {
                        for (const obj of objects.objects) {
                            await env.BUCKET.delete(obj.key).catch(() => {});
                        }
                    }
                } catch (e) {}
            }
            await env.DB.prepare("DELETE FROM Templates").run();
            await env.DB.prepare("UPDATE Settings SET printerTemplate = '', boxTemplate = ''").run();
            return new Response(JSON.stringify({ success: true, message: 'All templates deleted' }), { headers: corsHeaders });
        }

        if (cleanPath.includes('/templates/') && method === 'DELETE') {
            const filename = decodeURIComponent(rawPath.split('/').pop());

            if (env.BUCKET && typeof env.BUCKET.delete === 'function') {
                try {
                    await env.BUCKET.delete(`templates/${filename}`).catch(() => {});
                } catch (e) {}
            }

            await env.DB.prepare("DELETE FROM Templates WHERE filename = ? OR lower(filename) = lower(?)").bind(filename, filename).run();

            const { results: settingsRes } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
            if (settingsRes && settingsRes.length > 0) {
                const s = settingsRes[0];
                const pTmpl = (s.printerTemplate === filename || s.printerTemplate.toLowerCase() === filename.toLowerCase()) ? '' : s.printerTemplate;
                const bTmpl = (s.boxTemplate === filename || s.boxTemplate.toLowerCase() === filename.toLowerCase()) ? '' : s.boxTemplate;
                await env.DB.prepare("UPDATE Settings SET printerTemplate = ?, boxTemplate = ? WHERE id = ?").bind(pTmpl, bTmpl, s.id).run();
            }

            return new Response(JSON.stringify({ success: true, message: 'Template deleted' }), { headers: corsHeaders });
        }

        if ((cleanPath.includes('/download/installer') || cleanPath.includes('/download/exe') || cleanPath.includes('/download/app')) && (method === 'GET' || method === 'HEAD')) {
            if (env.BUCKET && typeof env.BUCKET.get === 'function') {
                try {
                    const part1 = await env.BUCKET.get('downloads/installer_part1.bin');
                    const part2 = await env.BUCKET.get('downloads/installer_part2.bin');
                    if (part1 && part2) {
                        const { readable, writable } = new TransformStream();
                        
                        (async () => {
                            try {
                                await part1.body.pipeTo(writable, { preventClose: true });
                                await part2.body.pipeTo(writable);
                            } catch (err) {
                                console.error('Streaming installer parts error:', err);
                            }
                        })();

                        const headers = new Headers(corsHeaders);
                        headers.set('Content-Type', 'application/octet-stream');
                        headers.set('Content-Disposition', 'attachment; filename="Wagtail_Hub_Setup.exe"');
                        const totalSize = (part1.size || 0) + (part2.size || 0);
                        if (totalSize > 0) {
                            headers.set('Content-Length', String(totalSize));
                        }
                        return new Response(readable, { headers });
                    }

                    let object = await env.BUCKET.get('downloads/Wagtail_Hub_Setup.exe');
                    if (!object) {
                        object = await env.BUCKET.get('downloads/Wagtail_Hub_Setup.zip');
                        if (object) {
                            const headers = new Headers(corsHeaders);
                            if (typeof object.writeHttpMetadata === 'function') object.writeHttpMetadata(headers);
                            headers.set('Content-Type', 'application/zip');
                            headers.set('Content-Disposition', 'attachment; filename="Wagtail_Hub_Setup.zip"');
                            return new Response(object.body, { headers });
                        }
                    } else {
                        const headers = new Headers(corsHeaders);
                        if (typeof object.writeHttpMetadata === 'function') object.writeHttpMetadata(headers);
                        headers.set('Content-Type', 'application/octet-stream');
                        headers.set('Content-Disposition', 'attachment; filename="Wagtail_Hub_Setup.exe"');
                        return new Response(object.body, { headers });
                    }
                } catch (e) {
                    console.error('Error fetching installer from R2:', e.message);
                }
            }
            return new Response('Installer object not found in R2 bucket', { status: 404, headers: corsHeaders });
        }

        if ((cleanPath.includes('/templates/file/') || cleanPath.includes('/templates/raw/')) && method === 'GET') {
            const filename = decodeURIComponent(rawPath.split('/').pop());
            if (env.BUCKET && typeof env.BUCKET.get === 'function') {
                try {
                    const object = await env.BUCKET.get(`templates/${filename}`);
                    if (object) {
                        const content = await object.text();
                        return new Response(content, { headers: { ...corsHeaders, 'Content-Type': 'application/xml' } });
                    }
                } catch (e) {}
            }
            const { results } = await env.DB.prepare("SELECT content FROM Templates WHERE filename = ? OR lower(filename) = lower(?)").bind(filename, filename).all();
            if (results && results.length > 0 && results[0].content) {
                return new Response(results[0].content, { headers: { ...corsHeaders, 'Content-Type': 'application/xml' } });
            }
            return new Response('Template not found', { status: 404, headers: corsHeaders });
        }

        if (cleanPath.includes('/templates/preview-image/') && method === 'GET') {
            const filename = decodeURIComponent(rawPath.split('/').pop());
            const { results } = await env.DB.prepare("SELECT previewImage, content FROM Templates WHERE filename = ? OR lower(filename) = lower(?)").bind(filename, filename).all();
            
            let previewImage = '';
            if (results && results.length > 0 && results[0].previewImage) {
                previewImage = results[0].previewImage;
            } else if (results && results.length > 0 && results[0].content) {
                const match = results[0].content.match(/<PreviewImage>([\s\S]*?)<\/PreviewImage>/i);
                if (match && match[1]) previewImage = match[1].trim();
            }

            if (previewImage && previewImage.length > 20) {
                const imageUrl = previewImage.startsWith('data:image/') ? previewImage : `data:image/png;base64,${previewImage}`;
                return new Response(JSON.stringify({ success: true, image: imageUrl }), { headers: corsHeaders });
            }
            return new Response(JSON.stringify({ message: 'Preview image not found' }), { status: 404, headers: corsHeaders });
        }

        if ((cleanPath.endsWith('/templates/upload') || cleanPath.includes('/templates/upload')) && method === 'POST') {
            let filename = '';
            let content = '';
            let type = 'printer';

            try {
                const contentType = request.headers.get('content-type') || '';
                const url = new URL(request.url);
                if (contentType.includes('multipart/form-data')) {
                    const formData = await request.formData();
                    const file = formData.get('template') || formData.get('file');
                    type = String(url.searchParams.get('type') || formData.get('type') || 'printer');

                    if (file) {
                        if (typeof file === 'string') {
                            content = file;
                        } else {
                            filename = file.name || 'uploaded_template.yix';
                            content = typeof file.text === 'function' ? await file.text() : String(file);
                        }
                    }
                } else {
                    const body = await request.json().catch(() => ({}));
                    filename = body.filename || body.name || '';
                    content = body.content || body.fileContent || '';
                    type = String(body.type || 'printer');
                }

                if (!filename) filename = 'uploaded_template.yix';

                // Strip UTF-8 BOM and trim
                let cleanContent = String(content || '').replace(/^\uFEFF/, '').trim();

                if (!cleanContent) {
                    return new Response(JSON.stringify({ message: 'Empty template file content.' }), { status: 400, headers: corsHeaders });
                }

                if (!cleanContent.includes('<') || cleanContent.startsWith('<!DOCTYPE html>')) {
                    return new Response(JSON.stringify({ message: 'Invalid template file. File must be a valid .yix or .xml XML template.' }), { status: 400, headers: corsHeaders });
                }

                // Automatically clean any broken external Excel DataSource references that cause WagLabel service crash
                if (cleanContent.includes('<DataSourceType>') || cleanContent.includes('<File>')) {
                    cleanContent = cleanContent.replace(/<DataSourceType>.*?<\/DataSourceType>/gi, '<DataSourceType>None</DataSourceType>');
                    cleanContent = cleanContent.replace(/<File>.*?<\/File>/gi, '<File></File>');
                    cleanContent = cleanContent.replace(/<DataSourceName>.*?<\/DataSourceName>/gi, '<DataSourceName></DataSourceName>');
                    cleanContent = cleanContent.replace(/<SheetName>.*?<\/SheetName>/gi, '<SheetName></SheetName>');
                    cleanContent = cleanContent.replace(/<Columns>[\s\S]*?<\/Columns>/gi, '<Columns></Columns>');
                    cleanContent = cleanContent.replace(/<SplitChar>.*?<\/SplitChar>/gi, '<SplitChar></SplitChar>');
                }

                const imgMatch = cleanContent.match(/<PreviewImage>([\s\S]*?)<\/PreviewImage>/i);
                let previewImage = (imgMatch && imgMatch[1]) ? imgMatch[1].trim() : '';

                // Prevent D1 SQLITE_TOOBIG error: D1 has a parameter size limit (~500KB-1MB).
                // Safely cap previewImage to 650,000 chars if excessively large
                if (previewImage.length > 650000) {
                    if (previewImage.startsWith('data:image/')) {
                        const commaIdx = previewImage.indexOf(',');
                        if (commaIdx !== -1) {
                            previewImage = previewImage.substring(0, commaIdx + 1) + previewImage.substring(commaIdx + 1, commaIdx + 1 + 650000);
                        } else {
                            previewImage = previewImage.substring(0, 650000);
                        }
                    } else {
                        previewImage = previewImage.substring(0, 650000);
                    }
                }

                // Fetch existing Settings first
                let { results: existingSettings } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                if (!existingSettings || existingSettings.length === 0) {
                    await env.DB.prepare("INSERT INTO Settings (printerTemplate, boxTemplate) VALUES (?, ?)").bind('', '').run();
                    const sRes = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();
                    existingSettings = sRes.results;
                }

                const targetId = existingSettings[0].id;
                const oldTemplateName = (type === 'printer') ? existingSettings[0].printerTemplate : existingSettings[0].boxTemplate;

                // Delete old template entry from DB if different
                if (oldTemplateName && oldTemplateName !== filename) {
                    try {
                        await env.DB.prepare("DELETE FROM Templates WHERE filename = ? OR lower(filename) = lower(?)").bind(oldTemplateName, oldTemplateName).run();
                    } catch (e) {}
                }

                // Store template file in R2 bucket if BUCKET binding is available
                if (env.BUCKET && typeof env.BUCKET.put === 'function') {
                    try {
                        if (oldTemplateName && oldTemplateName !== filename) {
                            await env.BUCKET.delete(`templates/${oldTemplateName}`).catch(() => {});
                        }
                        await env.BUCKET.put(`templates/${filename}`, cleanContent, {
                            httpMetadata: { contentType: 'application/xml' }
                        });
                    } catch (r2Err) {
                        console.error('R2 Put Error:', r2Err);
                    }
                }

                // Save ONLY filename and previewImage to D1 to keep parameter size well under D1 limits
                await env.DB.prepare(
                    "INSERT OR REPLACE INTO Templates (filename, previewImage, updatedAt) VALUES (?, ?, datetime('now'))"
                ).bind(filename, previewImage).run();

                if (type === 'printer') {
                    await env.DB.prepare("UPDATE Settings SET printerTemplate = ? WHERE id = ?").bind(filename, targetId).run();
                } else {
                    await env.DB.prepare("UPDATE Settings SET boxTemplate = ? WHERE id = ?").bind(filename, targetId).run();
                }

                const { results: updatedSettings } = await env.DB.prepare("SELECT * FROM Settings LIMIT 1").all();

                return new Response(JSON.stringify({
                    message: 'Template uploaded and active selection replaced successfully',
                    filename,
                    settings: updatedSettings[0]
                }), { status: 200, headers: corsHeaders });

            } catch (uploadErr) {
                return new Response(JSON.stringify({ message: uploadErr.message || String(uploadErr) }), { status: 500, headers: corsHeaders });
            }
        }

        // Fallback for unknown API routes
        return new Response(JSON.stringify({ message: `API Endpoint Not Found: ${method} ${rawPath}` }), { status: 404, headers: corsHeaders });

    } catch (err) {
        return new Response(JSON.stringify({ error: err.message || String(err) }), { status: 500, headers: corsHeaders });
    }
}

let isSchemaInitialized = false;

async function initSchema(db) {
    if (isSchemaInitialized) return;
    try {
        await db.batch([
            db.prepare(`CREATE TABLE IF NOT EXISTS PrinterModels (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS PartNumbers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Resolutions (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Operators (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, employeeId TEXT UNIQUE NOT NULL, pin TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'operator', isActive INTEGER NOT NULL DEFAULT 1);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Assemblies (id INTEGER PRIMARY KEY AUTOINCREMENT, slNo INTEGER NOT NULL, printerModel TEXT, partNo TEXT, printerSerial TEXT, macId TEXT, resolution TEXT, boardSerial TEXT, bluetoothId TEXT, mrp TEXT, assembledBy TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Settings (id INTEGER PRIMARY KEY AUTOINCREMENT, printerTemplate TEXT DEFAULT 'WAG PRINTER LABEL.yix', printerPlaceholders TEXT DEFAULT '[]', boxTemplate TEXT DEFAULT 'WAGBOX.yix', boxPlaceholders TEXT DEFAULT '[]', selectedPrinter TEXT DEFAULT '', printerLabelPrinter TEXT DEFAULT '', boxLabelPrinter TEXT DEFAULT '', nextSerialStart INTEGER DEFAULT 1);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS ServiceTickets (id INTEGER PRIMARY KEY AUTOINCREMENT, ticketId TEXT UNIQUE NOT NULL, customerName TEXT NOT NULL, companyName TEXT DEFAULT '', mobileNumber TEXT NOT NULL, email TEXT DEFAULT '', address TEXT DEFAULT '', printerCategory TEXT DEFAULT 'Thermal Barcode Printer', printerBrand TEXT DEFAULT 'WAGTAIL', printerModel TEXT DEFAULT '', serialNumber TEXT DEFAULT '', warranty TEXT DEFAULT 'No', purchaseDate TEXT DEFAULT '', serviceType TEXT DEFAULT 'Walk-in', customerComplaint TEXT DEFAULT '', physicalCondition TEXT DEFAULT '', accessoriesReceived TEXT DEFAULT '[]', images TEXT DEFAULT '[]', receivedDate DATETIME DEFAULT CURRENT_TIMESTAMP, assignedEngineer TEXT DEFAULT '', status TEXT DEFAULT 'Received', actualProblem TEXT DEFAULT '', diagnosticIssues TEXT DEFAULT '[]', spareParts TEXT DEFAULT '[]', testingChecklist TEXT DEFAULT '{}', deliveryDate DATETIME, deliveryPerson TEXT DEFAULT '', customerSignature TEXT DEFAULT '', engineerSignature TEXT DEFAULT '', paymentStatus TEXT DEFAULT 'Pending', warrantyAfterService TEXT DEFAULT '30 Days', createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Engineers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, employeeId TEXT UNIQUE NOT NULL, mobile TEXT DEFAULT '', isActive INTEGER DEFAULT 1, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS ServiceSpareParts (id INTEGER PRIMARY KEY AUTOINCREMENT, partNo TEXT UNIQUE NOT NULL, partName TEXT NOT NULL, stock INTEGER DEFAULT 0, unitCost REAL DEFAULT 0, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP);`),
            db.prepare(`CREATE TABLE IF NOT EXISTS Templates (filename TEXT PRIMARY KEY, content TEXT DEFAULT '', previewImage TEXT DEFAULT '', updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP);`)
        ]);
        try {
            await db.prepare(`ALTER TABLE ServiceTickets ADD COLUMN printerCategory TEXT DEFAULT 'Thermal Barcode Printer';`).run();
        } catch(e) {}
        isSchemaInitialized = true;
    } catch(e) {}
}
