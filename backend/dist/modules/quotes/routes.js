"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.postQuoteMultipartUpload = postQuoteMultipartUpload;
exports.quoteRoutes = quoteRoutes;
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const promises_1 = require("fs/promises");
const zod_1 = require("zod");
const env_1 = require("../../config/env");
const prisma_1 = require("../../lib/prisma");
const permissions_1 = require("../../lib/permissions");
const save_upload_1 = require("../../lib/save-upload");
function attachmentDownloadUrl(quoteId, attachmentId) {
    return `${env_1.env.API_BASE_URL.replace(/\/$/, "")}/quotes/${quoteId}/attachments/${attachmentId}/file`;
}
/** JSON nao suporta BigInt — nao usar spread do row Prisma (pode manter BigInt no grafo interno). */
function quoteAttachmentToJson(row) {
    const fileUrl = row.fileUrl ?? attachmentDownloadUrl(row.quoteId, row.id);
    const sz = row.sizeBytes;
    return {
        id: row.id,
        quoteId: row.quoteId,
        attachmentType: row.attachmentType,
        fileName: row.fileName,
        mimeType: row.mimeType,
        sizeBytes: typeof sz === "bigint" ? sz.toString() : String(sz),
        storagePath: row.storagePath,
        fileUrl,
        uploadedBy: row.uploadedBy,
        uploadedAt: row.uploadedAt.toISOString(),
        isActive: row.isActive,
    };
}
const createQuoteSchema = zod_1.z.object({
    quoteNumber: zod_1.z.string().trim().min(3),
    clientId: zod_1.z.string().uuid().optional(),
    clientName: zod_1.z.string().trim().min(1).optional(),
    sellerUserId: zod_1.z.string().uuid().optional(),
    deliveryLocation: zod_1.z.string().trim().min(1, "Local de entrega e obrigatorio."),
    paymentMethod: zod_1.z.string().trim().min(1, "Forma de pagamento e obrigatoria."),
    orderNotes: zod_1.z.string().trim().min(1, "Observacoes sao obrigatorias."),
    deliveryDeadline: zod_1.z.string().datetime().optional(),
});
const updateQuoteSchema = createQuoteSchema.partial();
const statusChangeSchema = zod_1.z.object({
    status: zod_1.z.nativeEnum(client_1.QuoteStatus),
    reason: zod_1.z.string().optional(),
});
function canManageQuote(role, sellerUserId, currentUserId) {
    if (role === client_1.UserRole.MASTER || role === client_1.UserRole.GESTOR) {
        return true;
    }
    return sellerUserId === currentUserId;
}
function prazoPreenchido(body) {
    return Boolean(body.deliveryDeadline);
}
function isImageOrPdfMime(mime) {
    const m = (mime || "").toLowerCase();
    return m.startsWith("image/") || m === "application/pdf";
}
function isUniqueQuoteNumberError(error) {
    const targets = error instanceof client_1.Prisma.PrismaClientKnownRequestError && Array.isArray(error.meta?.target)
        ? error.meta.target
        : [];
    return (error instanceof client_1.Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        (targets.includes("quote_number") || targets.includes("quoteNumber")));
}
async function ensureAnalysisRequirements(quoteId, app, userRole) {
    const quote = await prisma_1.prisma.quote.findUnique({ where: { id: quoteId } });
    if (!quote) {
        throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!quote.quoteNumber?.trim() ||
        !quote.clientId ||
        !quote.deliveryLocation?.trim() ||
        !quote.paymentMethod?.trim() ||
        !quote.orderNotes?.trim()) {
        throw app.httpErrors.badRequest("Preencha numero do orcamento, cliente, local de entrega, forma de pagamento e observacoes.");
    }
    const approvedBudget = await prisma_1.prisma.quoteAttachment.findFirst({
        where: {
            quoteId,
            attachmentType: client_1.AttachmentType.ORCAMENTO_APROVADO,
            isActive: true,
        },
    });
    const arte = await prisma_1.prisma.quoteAttachment.findFirst({
        where: {
            quoteId,
            attachmentType: client_1.AttachmentType.ARTE_ORCAMENTO,
            isActive: true,
        },
    });
    if (!arte) {
        throw app.httpErrors.badRequest("Anexo de Arte do Orcamento e obrigatorio para envio.");
    }
    if (!approvedBudget) {
        throw app.httpErrors.badRequest("Anexo de Orcamento Aprovado e obrigatorio para envio.");
    }
    /** Representante nao define prazo; Gestor/Master precisam de prazo antes de enviar em analise. */
    if (userRole === client_1.UserRole.MASTER || userRole === client_1.UserRole.GESTOR) {
        if (!quote.deliveryDeadline) {
            throw app.httpErrors.badRequest("Prazo de entrega e obrigatorio para enviar em analise (Gestor ou Master).");
        }
    }
}
async function resolveClientIdForQuoteInput(input) {
    const { app, sellerUserId, clientId, clientName } = input;
    if (clientId) {
        const existing = await prisma_1.prisma.client.findUnique({ where: { id: clientId } });
        if (!existing)
            throw app.httpErrors.badRequest("Cliente informado nao existe.");
        return existing.id;
    }
    const name = clientName?.trim();
    if (!name) {
        throw app.httpErrors.badRequest("Preencha o nome do cliente.");
    }
    const existingByName = await prisma_1.prisma.client.findFirst({
        where: { name, ownerUserId: sellerUserId, active: true },
    });
    if (existingByName)
        return existingByName.id;
    const created = await prisma_1.prisma.client.create({
        data: {
            id: (0, crypto_1.randomUUID)(),
            name,
            ownerUserId: sellerUserId,
            active: true,
        },
    });
    return created.id;
}
async function getActorPermissions(userId) {
    const actor = await prisma_1.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true, uiPermissions: true },
    });
    return actor;
}
/** Upload multipart canónico (rota curta). Alias: POST /:id/attachments/upload */
async function postQuoteMultipartUpload(app, request, reply) {
    const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
    const user = request.authUser;
    const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
        throw app.httpErrors.badRequest("Orcamento nao encontrado ou removido. Atualize a lista ou confirme o ID.");
    }
    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
        throw app.httpErrors.forbidden("Sem permissao para anexar arquivo.");
    }
    if (user.role === client_1.UserRole.REPRESENTANTE &&
        current.status === client_1.QuoteStatus.ENVIADO_ANALISE) {
        throw app.httpErrors.forbidden("Representante nao pode adicionar anexos enquanto o orcamento esta em analise.");
    }
    let attachmentTypeRaw;
    let saved = null;
    /**
     * Busboy/@fastify/multipart: o stream do ultimo part (file) tem de ser consumido antes do
     * iterador `parts()` terminar; guardar `file` e sair do loop deixa o POST pendente no browser.
     */
    try {
        for await (const part of request.parts()) {
            if (part.type === "file" && part.fieldname === "file") {
                if (!attachmentTypeRaw) {
                    await part.toBuffer();
                    throw app.httpErrors.badRequest("Envie o campo attachmentType antes do campo file no multipart.");
                }
                if (saved) {
                    await part.toBuffer();
                    continue;
                }
                const mime = part.mimetype || "application/octet-stream";
                if (!isImageOrPdfMime(mime)) {
                    await part.toBuffer();
                    throw app.httpErrors.badRequest("Apenas imagens ou arquivos PDF sao permitidos.");
                }
                saved = await (0, save_upload_1.saveMultipartToQuoteDir)(params.id, part);
            }
            else if (part.type === "file") {
                await part.toBuffer();
            }
            else if (part.fieldname === "attachmentType" && "value" in part) {
                attachmentTypeRaw = String(part.value);
            }
        }
    }
    catch (e) {
        const sc = e?.statusCode;
        if (typeof sc === "number" && sc >= 400 && sc < 600) {
            throw e;
        }
        throw app.httpErrors.badRequest(`Upload invalido ou arquivo excede ${env_1.env.MAX_UPLOAD_MB} MB (alinhe Nginx e Cloudflare).`);
    }
    if (!saved) {
        throw app.httpErrors.badRequest("Envie um arquivo no campo file.");
    }
    const attachmentType = zod_1.z.nativeEnum(client_1.AttachmentType).parse(attachmentTypeRaw);
    const attachmentId = (0, crypto_1.randomUUID)();
    const fileUrl = attachmentDownloadUrl(params.id, attachmentId);
    const attachment = await prisma_1.prisma.quoteAttachment.create({
        data: {
            id: attachmentId,
            quoteId: params.id,
            attachmentType,
            fileName: saved.fileName,
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
            storagePath: saved.relativePath,
            fileUrl,
            uploadedBy: user.sub,
        },
    });
    await reply.code(201).send(quoteAttachmentToJson(attachment));
}
async function quoteRoutes(app) {
    app.get("/:id/upload", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async () => ({
        ok: true,
        post: "multipart/form-data",
        fields: ["attachmentType (antes do file)", "file"],
        paths: ["POST /quotes/:id/upload (canonico)", "POST /quotes/:id/attachments/upload (legado)"],
    }));
    app.post("/:id/upload", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => postQuoteMultipartUpload(app, request, reply));
    app.get("/", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const user = request.authUser;
        const actor = await getActorPermissions(user.sub);
        if (!actor)
            throw app.httpErrors.unauthorized("Usuario nao encontrado.");
        const query = zod_1.z
            .object({
            status: zod_1.z.nativeEnum(client_1.QuoteStatus).optional(),
            sellerUserId: zod_1.z.string().uuid().optional(),
            clientId: zod_1.z.string().uuid().optional(),
            createdFrom: zod_1.z.string().optional(),
            createdTo: zod_1.z.string().optional(),
            deliveryFrom: zod_1.z.string().optional(),
            deliveryTo: zod_1.z.string().optional(),
        })
            .parse(request.query);
        const canFilterCreated = (0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_FILTER_CREATED_AT);
        const canFilterSeller = (0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_FILTER_SELLER);
        const canFilterClient = (0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_FILTER_CLIENT);
        const canFilterDelivery = (0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE);
        const canFilterStatus = (0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_FILTER_STATUS);
        const createdAtFilter = canFilterCreated && (query.createdFrom || query.createdTo)
            ? {
                gte: query.createdFrom ? new Date(`${query.createdFrom}T00:00:00`) : undefined,
                lte: query.createdTo ? new Date(`${query.createdTo}T23:59:59`) : undefined,
            }
            : undefined;
        const deliveryDeadlineFilter = canFilterDelivery && (query.deliveryFrom || query.deliveryTo)
            ? {
                gte: query.deliveryFrom ? new Date(`${query.deliveryFrom}T00:00:00`) : undefined,
                lte: query.deliveryTo ? new Date(`${query.deliveryTo}T23:59:59`) : undefined,
            }
            : undefined;
        const where = user.role === client_1.UserRole.REPRESENTANTE
            ? {
                sellerUserId: user.sub,
                deletedAt: null,
                status: canFilterStatus ? query.status : undefined,
                clientId: canFilterClient ? query.clientId : undefined,
                createdAt: createdAtFilter,
                deliveryDeadline: deliveryDeadlineFilter,
            }
            : {
                sellerUserId: canFilterSeller ? query.sellerUserId : undefined,
                deletedAt: null,
                status: canFilterStatus ? query.status : undefined,
                clientId: canFilterClient ? query.clientId : undefined,
                createdAt: createdAtFilter,
                deliveryDeadline: deliveryDeadlineFilter,
            };
        const rows = await prisma_1.prisma.quote.findMany({
            where,
            include: {
                client: true,
                seller: { select: { id: true, name: true } },
                statusHistory: {
                    where: { toStatus: client_1.QuoteStatus.RECUSADO },
                    orderBy: { changedAt: "desc" },
                    take: 1,
                    select: { reason: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });
        return rows.map((row) => {
            const { statusHistory, ...quote } = row;
            const rejectionReason = row.status === client_1.QuoteStatus.RECUSADO ? (statusHistory[0]?.reason ?? null) : null;
            return { ...quote, rejectionReason };
        });
    });
    app.post("/", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const body = createQuoteSchema.parse(request.body);
        const user = request.authUser;
        const sellerUserId = body.sellerUserId ?? user.sub;
        if (user.role === client_1.UserRole.REPRESENTANTE && sellerUserId !== user.sub) {
            throw app.httpErrors.forbidden("Representante so pode criar orcamento proprio.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE && prazoPreenchido(body)) {
            throw app.httpErrors.forbidden("Representante nao pode informar prazo de entrega. Apenas Gestor ou Master.");
        }
        const resolvedClientId = await resolveClientIdForQuoteInput({
            app,
            sellerUserId,
            clientId: body.clientId,
            clientName: body.clientName,
        });
        let quote;
        try {
            quote = await prisma_1.prisma.quote.create({
                data: {
                    quoteNumber: body.quoteNumber.trim(),
                    clientId: resolvedClientId,
                    sellerUserId,
                    createdBy: user.sub,
                    deliveryLocation: body.deliveryLocation.trim(),
                    paymentMethod: body.paymentMethod.trim(),
                    orderNotes: body.orderNotes.trim(),
                    deliveryDeadline: user.role === client_1.UserRole.REPRESENTANTE
                        ? null
                        : body.deliveryDeadline
                            ? new Date(body.deliveryDeadline)
                            : null,
                },
            });
        }
        catch (error) {
            if (isUniqueQuoteNumberError(error)) {
                throw app.httpErrors.conflict("Ja existe um orcamento com este numero.");
            }
            throw error;
        }
        await prisma_1.prisma.quoteStatusHistory.create({
            data: {
                quoteId: quote.id,
                fromStatus: null,
                toStatus: quote.status,
                changedBy: user.sub,
            },
        });
        return reply.code(201).send(quote);
    });
    app.put("/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateQuoteSchema.parse(request.body);
        const user = request.authUser;
        const actor = await getActorPermissions(user.sub);
        if (!actor)
            throw app.httpErrors.unauthorized("Usuario nao encontrado.");
        if (!(0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_ACTION_EDIT)) {
            throw app.httpErrors.forbidden("Sem permissao para editar orcamentos.");
        }
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            if (user.role === client_1.UserRole.REPRESENTANTE) {
                throw app.httpErrors.forbidden("Este orcamento pertence a outro representante e nao pode ser editado por este usuario.");
            }
            throw app.httpErrors.forbidden("Sem permissao para editar este orcamento.");
        }
        if (current.status === client_1.QuoteStatus.APROVADO &&
            user.role !== client_1.UserRole.MASTER &&
            user.role !== client_1.UserRole.GESTOR) {
            throw app.httpErrors.forbidden("Orcamento aprovado so pode ser editado por Gestor ou Master.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE &&
            current.status === client_1.QuoteStatus.ENVIADO_ANALISE) {
            throw app.httpErrors.forbidden("Representante nao pode editar orcamento enviado para analise. Edicao liberada apenas se o gestor recusar.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE && body.deliveryDeadline !== undefined) {
            throw app.httpErrors.forbidden("Representante nao pode alterar prazo de entrega.");
        }
        const data = {};
        if (body.quoteNumber !== undefined) {
            const trimmed = body.quoteNumber.trim();
            if (!trimmed)
                throw app.httpErrors.badRequest("Numero do orcamento e obrigatorio.");
            data.quoteNumber = trimmed;
        }
        if (body.deliveryLocation !== undefined) {
            const trimmed = body.deliveryLocation.trim();
            if (!trimmed)
                throw app.httpErrors.badRequest("Local de entrega e obrigatorio.");
            data.deliveryLocation = trimmed;
        }
        if (body.paymentMethod !== undefined) {
            const trimmed = body.paymentMethod.trim();
            if (!trimmed)
                throw app.httpErrors.badRequest("Forma de pagamento e obrigatoria.");
            data.paymentMethod = trimmed;
        }
        if (body.orderNotes !== undefined) {
            const trimmed = body.orderNotes.trim();
            if (!trimmed)
                throw app.httpErrors.badRequest("Observacoes sao obrigatorias.");
            data.orderNotes = trimmed;
        }
        if (body.clientId !== undefined || body.clientName !== undefined) {
            data.clientId = await resolveClientIdForQuoteInput({
                app,
                sellerUserId: current.sellerUserId,
                clientId: body.clientId,
                clientName: body.clientName,
            });
        }
        if (user.role !== client_1.UserRole.REPRESENTANTE && body.deliveryDeadline !== undefined) {
            data.deliveryDeadline = body.deliveryDeadline ? new Date(body.deliveryDeadline) : null;
        }
        try {
            return await prisma_1.prisma.quote.update({
                where: { id: params.id },
                data,
            });
        }
        catch (error) {
            if (isUniqueQuoteNumberError(error)) {
                throw app.httpErrors.conflict("Ja existe um orcamento com este numero.");
            }
            throw error;
        }
    });
    app.delete("/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const actor = await getActorPermissions(user.sub);
        if (!actor)
            throw app.httpErrors.unauthorized("Usuario nao encontrado.");
        if (!(0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_ACTION_DELETE)) {
            throw app.httpErrors.forbidden("Sem permissao para excluir orcamentos.");
        }
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (user.role !== client_1.UserRole.GESTOR && user.role !== client_1.UserRole.MASTER) {
            throw app.httpErrors.forbidden("Apenas Gestor ou Master podem excluir orcamentos.");
        }
        await prisma_1.prisma.quote.update({
            where: { id: params.id },
            data: { deletedAt: new Date() },
        });
        return reply.code(204).send();
    });
    app.post("/:id/send-analysis", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const actor = await getActorPermissions(user.sub);
        if (!actor)
            throw app.httpErrors.unauthorized("Usuario nao encontrado.");
        if (!(0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS)) {
            throw app.httpErrors.forbidden("Sem permissao para enviar em analise.");
        }
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para enviar este orcamento.");
        }
        if (current.status === client_1.QuoteStatus.APROVADO) {
            throw app.httpErrors.badRequest("Orcamento aprovado nao pode voltar para analise.");
        }
        await ensureAnalysisRequirements(params.id, app, user.role);
        const updated = await prisma_1.prisma.quote.update({
            where: { id: params.id },
            data: {
                status: client_1.QuoteStatus.ENVIADO_ANALISE,
                statusChangedAt: new Date(),
            },
        });
        await prisma_1.prisma.quoteStatusHistory.create({
            data: {
                quoteId: params.id,
                fromStatus: current.status,
                toStatus: client_1.QuoteStatus.ENVIADO_ANALISE,
                changedBy: user.sub,
            },
        });
        return updated;
    });
    app.post("/:id/status", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = statusChangeSchema.parse(request.body);
        const user = request.authUser;
        const actor = await getActorPermissions(user.sub);
        if (!actor)
            throw app.httpErrors.unauthorized("Usuario nao encontrado.");
        if (!(0, permissions_1.hasUiPermission)(actor.role, actor.uiPermissions, client_1.UiPermission.ORCAMENTOS_ACTION_CHANGE_STATUS)) {
            throw app.httpErrors.forbidden("Sem permissao para alterar status.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE) {
            throw app.httpErrors.forbidden("Representante nao pode alterar status diretamente.");
        }
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (current.status === client_1.QuoteStatus.APROVADO && user.role !== client_1.UserRole.MASTER) {
            throw app.httpErrors.forbidden("Apenas Master pode alterar orcamento aprovado.");
        }
        if (body.status === client_1.QuoteStatus.RECUSADO && (!body.reason || body.reason.length < 10)) {
            throw app.httpErrors.badRequest("Motivo de recusa deve ter ao menos 10 caracteres.");
        }
        if (body.status === client_1.QuoteStatus.APROVADO) {
            if (!current.deliveryDeadline) {
                throw app.httpErrors.badRequest("Defina o prazo de entrega antes de aprovar o orcamento.");
            }
            const approvedAttachment = await prisma_1.prisma.quoteAttachment.findFirst({
                where: {
                    quoteId: params.id,
                    attachmentType: client_1.AttachmentType.ORCAMENTO_APROVADO,
                    isActive: true,
                },
            });
            if (!approvedAttachment) {
                throw app.httpErrors.badRequest("Anexo ORCAMENTO_APROVADO obrigatorio para aprovar.");
            }
        }
        const updated = await prisma_1.prisma.quote.update({
            where: { id: params.id },
            data: {
                status: body.status,
                statusChangedAt: new Date(),
                approvedAt: body.status === client_1.QuoteStatus.APROVADO ? new Date() : null,
            },
        });
        await prisma_1.prisma.quoteStatusHistory.create({
            data: {
                quoteId: params.id,
                fromStatus: current.status,
                toStatus: body.status,
                reason: body.reason,
                changedBy: user.sub,
            },
        });
        return updated;
    });
    app.get("/:id/attachments/:attachmentId/file", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const params = zod_1.z
            .object({ id: zod_1.z.string().uuid(), attachmentId: zod_1.z.string().uuid() })
            .parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para baixar este anexo.");
        }
        const row = await prisma_1.prisma.quoteAttachment.findFirst({
            where: { id: params.attachmentId, quoteId: params.id, isActive: true },
        });
        if (!row) {
            throw app.httpErrors.notFound("Anexo nao encontrado.");
        }
        let absPath;
        try {
            absPath = (0, save_upload_1.resolveUploadFilePath)(row.storagePath);
        }
        catch {
            throw app.httpErrors.badRequest("Caminho de armazenamento invalido.");
        }
        await (0, promises_1.access)(absPath, promises_1.constants.R_OK).catch(() => {
            throw app.httpErrors.notFound("Arquivo nao encontrado no servidor.");
        });
        const stream = (0, fs_1.createReadStream)(absPath);
        const encoded = encodeURIComponent(row.fileName);
        return reply
            .header("Content-Disposition", `inline; filename*=UTF-8''${encoded}`)
            .type(row.mimeType)
            .send(stream);
    });
    app.get("/:id/attachments", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para visualizar anexos.");
        }
        const rows = await prisma_1.prisma.quoteAttachment.findMany({
            where: { quoteId: params.id, isActive: true },
            orderBy: { uploadedAt: "desc" },
        });
        return rows.map(quoteAttachmentToJson);
    });
    app.delete("/:id/attachments/:attachmentId", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const params = zod_1.z
            .object({ id: zod_1.z.string().uuid(), attachmentId: zod_1.z.string().uuid() })
            .parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para remover este anexo.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE &&
            current.status === client_1.QuoteStatus.ENVIADO_ANALISE) {
            throw app.httpErrors.forbidden("Representante nao pode remover anexos enquanto o orcamento esta em analise.");
        }
        const row = await prisma_1.prisma.quoteAttachment.findFirst({
            where: {
                id: params.attachmentId,
                quoteId: params.id,
                isActive: true,
            },
        });
        if (!row) {
            throw app.httpErrors.notFound("Anexo nao encontrado.");
        }
        await prisma_1.prisma.quoteAttachment.update({
            where: { id: row.id },
            data: { isActive: false },
        });
        return reply.code(204).send();
    });
    /** Legado / clientes antigos — mesmo handler que POST /:id/upload */
    app.get("/:id/attachments/upload", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async () => ({
        ok: true,
        prefer: "GET /quotes/:id/upload",
        post: "Use POST /quotes/:id/upload (canonico) ou POST .../attachments/upload",
    }));
    app.post("/:id/attachments/upload", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => postQuoteMultipartUpload(app, request, reply));
    app.post("/:id/attachments", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = zod_1.z
            .object({
            attachmentType: zod_1.z.nativeEnum(client_1.AttachmentType),
            fileName: zod_1.z.string().min(1),
            mimeType: zod_1.z.string().min(1),
            sizeBytes: zod_1.z.coerce.bigint(),
            storagePath: zod_1.z.string().min(1),
        })
            .parse(request.body);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para anexar arquivo.");
        }
        const attachmentId = (0, crypto_1.randomUUID)();
        const fileUrl = attachmentDownloadUrl(params.id, attachmentId);
        const attachment = await prisma_1.prisma.quoteAttachment.create({
            data: {
                id: attachmentId,
                quoteId: params.id,
                attachmentType: body.attachmentType,
                fileName: body.fileName,
                mimeType: body.mimeType,
                sizeBytes: body.sizeBytes,
                storagePath: body.storagePath,
                fileUrl,
                uploadedBy: user.sub,
            },
        });
        return reply.code(201).send(quoteAttachmentToJson(attachment));
    });
}
