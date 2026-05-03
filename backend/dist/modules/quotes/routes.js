"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteRoutes = quoteRoutes;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const save_upload_1 = require("../../lib/save-upload");
const createQuoteSchema = zod_1.z.object({
    quoteNumber: zod_1.z.string().min(3),
    clientId: zod_1.z.string().uuid(),
    sellerUserId: zod_1.z.string().uuid().optional(),
    deliveryLocation: zod_1.z.string().optional(),
    paymentMethod: zod_1.z.string().optional(),
    orderNotes: zod_1.z.string().optional(),
    deliveryDeadline: zod_1.z.string().datetime().optional(),
});
const updateQuoteSchema = createQuoteSchema.partial().omit({ clientId: true });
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
async function ensureAnalysisRequirements(quoteId, app) {
    const quote = await prisma_1.prisma.quote.findUnique({ where: { id: quoteId } });
    if (!quote) {
        throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!quote.quoteNumber || !quote.clientId || !quote.deliveryLocation || !quote.paymentMethod || !quote.orderNotes) {
        throw app.httpErrors.badRequest("Campos obrigatorios para envio de analise nao preenchidos.");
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
        throw app.httpErrors.badRequest("Anexo ARTE_ORCAMENTO e obrigatorio para envio.");
    }
    if (!approvedBudget) {
        throw app.httpErrors.badRequest("Anexo ORCAMENTO_APROVADO e obrigatorio para envio.");
    }
}
async function quoteRoutes(app) {
    app.get("/", { preHandler: [app.authenticate] }, async (request) => {
        const user = request.authUser;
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
        const createdAtFilter = query.createdFrom || query.createdTo
            ? {
                gte: query.createdFrom ? new Date(`${query.createdFrom}T00:00:00`) : undefined,
                lte: query.createdTo ? new Date(`${query.createdTo}T23:59:59`) : undefined,
            }
            : undefined;
        const deliveryDeadlineFilter = query.deliveryFrom || query.deliveryTo
            ? {
                gte: query.deliveryFrom ? new Date(`${query.deliveryFrom}T00:00:00`) : undefined,
                lte: query.deliveryTo ? new Date(`${query.deliveryTo}T23:59:59`) : undefined,
            }
            : undefined;
        const where = user.role === client_1.UserRole.REPRESENTANTE
            ? {
                sellerUserId: user.sub,
                deletedAt: null,
                status: query.status,
                clientId: query.clientId,
                createdAt: createdAtFilter,
                deliveryDeadline: deliveryDeadlineFilter,
            }
            : {
                sellerUserId: query.sellerUserId,
                deletedAt: null,
                status: query.status,
                clientId: query.clientId,
                createdAt: createdAtFilter,
                deliveryDeadline: deliveryDeadlineFilter,
            };
        return prisma_1.prisma.quote.findMany({
            where,
            include: { client: true, seller: { select: { id: true, name: true } } },
            orderBy: { createdAt: "desc" },
        });
    });
    app.post("/", { preHandler: [app.authenticate] }, async (request, reply) => {
        const body = createQuoteSchema.parse(request.body);
        const user = request.authUser;
        const sellerUserId = body.sellerUserId ?? user.sub;
        if (user.role === client_1.UserRole.REPRESENTANTE && sellerUserId !== user.sub) {
            throw app.httpErrors.forbidden("Representante so pode criar orcamento proprio.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE && prazoPreenchido(body)) {
            throw app.httpErrors.forbidden("Representante nao pode informar prazo de entrega. Apenas Gestor ou Master.");
        }
        const quote = await prisma_1.prisma.quote.create({
            data: {
                quoteNumber: body.quoteNumber,
                clientId: body.clientId,
                sellerUserId,
                createdBy: user.sub,
                deliveryLocation: body.deliveryLocation ?? null,
                paymentMethod: body.paymentMethod ?? null,
                orderNotes: body.orderNotes ?? null,
                deliveryDeadline: user.role === client_1.UserRole.REPRESENTANTE
                    ? null
                    : body.deliveryDeadline
                        ? new Date(body.deliveryDeadline)
                        : null,
            },
        });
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
    app.put("/:id", { preHandler: [app.authenticate] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateQuoteSchema.parse(request.body);
        const user = request.authUser;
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
        if (body.quoteNumber !== undefined)
            data.quoteNumber = body.quoteNumber;
        if (body.deliveryLocation !== undefined)
            data.deliveryLocation = body.deliveryLocation;
        if (body.paymentMethod !== undefined)
            data.paymentMethod = body.paymentMethod;
        if (body.orderNotes !== undefined)
            data.orderNotes = body.orderNotes;
        if (user.role !== client_1.UserRole.REPRESENTANTE && body.deliveryDeadline !== undefined) {
            data.deliveryDeadline = body.deliveryDeadline ? new Date(body.deliveryDeadline) : null;
        }
        return prisma_1.prisma.quote.update({
            where: { id: params.id },
            data,
        });
    });
    app.delete("/:id", { preHandler: [app.authenticate] }, async (request, reply) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para excluir este orcamento.");
        }
        if (current.status === client_1.QuoteStatus.APROVADO && user.role !== client_1.UserRole.MASTER) {
            throw app.httpErrors.forbidden("Orcamento aprovado so pode ser excluido por Master.");
        }
        await prisma_1.prisma.quote.update({
            where: { id: params.id },
            data: { deletedAt: new Date() },
        });
        return reply.code(204).send();
    });
    app.post("/:id/send-analysis", { preHandler: [app.authenticate] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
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
        await ensureAnalysisRequirements(params.id, app);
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
    app.post("/:id/status", { preHandler: [app.authenticate] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = statusChangeSchema.parse(request.body);
        const user = request.authUser;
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
    app.get("/:id/attachments", { preHandler: [app.authenticate] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para visualizar anexos.");
        }
        return prisma_1.prisma.quoteAttachment.findMany({
            where: { quoteId: params.id, isActive: true },
            orderBy: { uploadedAt: "desc" },
        });
    });
    app.post("/:id/attachments", { preHandler: [app.authenticate] }, async (request, reply) => {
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
        const attachment = await prisma_1.prisma.quoteAttachment.create({
            data: {
                quoteId: params.id,
                attachmentType: body.attachmentType,
                fileName: body.fileName,
                mimeType: body.mimeType,
                sizeBytes: body.sizeBytes,
                storagePath: body.storagePath,
                uploadedBy: user.sub,
            },
        });
        return reply.code(201).send(attachment);
    });
    app.post("/:id/attachments/upload", { preHandler: [app.authenticate] }, async (request, reply) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.quote.findUnique({ where: { id: params.id } });
        if (!current || current.deletedAt) {
            throw app.httpErrors.notFound("Orcamento nao encontrado.");
        }
        if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
            throw app.httpErrors.forbidden("Sem permissao para anexar arquivo.");
        }
        let filePart = null;
        let attachmentTypeRaw;
        try {
            for await (const part of request.parts()) {
                if (part.type === "file") {
                    if (part.fieldname === "file") {
                        filePart = part;
                    }
                    else {
                        await part.toBuffer();
                    }
                }
                else if (part.fieldname === "attachmentType") {
                    attachmentTypeRaw = String(part.value);
                }
            }
        }
        catch {
            throw app.httpErrors.badRequest("Upload invalido ou arquivo excede 25 MB.");
        }
        if (!filePart) {
            throw app.httpErrors.badRequest("Envie um arquivo no campo file.");
        }
        const attachmentType = zod_1.z.nativeEnum(client_1.AttachmentType).parse(attachmentTypeRaw);
        const saved = await (0, save_upload_1.saveMultipartToQuoteDir)(params.id, filePart);
        const attachment = await prisma_1.prisma.quoteAttachment.create({
            data: {
                quoteId: params.id,
                attachmentType,
                fileName: saved.fileName,
                mimeType: saved.mimeType,
                sizeBytes: saved.sizeBytes,
                storagePath: saved.relativePath,
                uploadedBy: user.sub,
            },
        });
        return reply.code(201).send({
            ...attachment,
            sizeBytes: attachment.sizeBytes.toString(),
        });
    });
}
