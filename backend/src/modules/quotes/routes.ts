import { AttachmentType, QuoteStatus, UserRole } from "@prisma/client";
import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma";

const createQuoteSchema = z.object({
  quoteNumber: z.string().min(3),
  clientId: z.string().uuid(),
  sellerUserId: z.string().uuid().optional(),
  deliveryLocation: z.string().optional(),
  paymentMethod: z.string().optional(),
  orderNotes: z.string().optional(),
  deliveryDeadline: z.string().datetime().optional(),
});

const updateQuoteSchema = createQuoteSchema.partial().omit({ clientId: true });

const statusChangeSchema = z.object({
  status: z.nativeEnum(QuoteStatus),
  reason: z.string().optional(),
});

function canManageQuote(role: UserRole, sellerUserId: string, currentUserId: string) {
  if (role === UserRole.MASTER || role === UserRole.GESTOR) {
    return true;
  }
  return sellerUserId === currentUserId;
}

async function ensureAnalysisRequirements(quoteId: string, app: FastifyInstance) {
  const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
  if (!quote) {
    throw app.httpErrors.notFound("Orcamento nao encontrado.");
  }

  if (!quote.quoteNumber || !quote.clientId || !quote.deliveryLocation || !quote.paymentMethod || !quote.orderNotes) {
    throw app.httpErrors.badRequest("Campos obrigatorios para envio de analise nao preenchidos.");
  }

  const approvedBudget = await prisma.quoteAttachment.findFirst({
    where: {
      quoteId,
      attachmentType: AttachmentType.ORCAMENTO_APROVADO,
      isActive: true,
    },
  });

  const arte = await prisma.quoteAttachment.findFirst({
    where: {
      quoteId,
      attachmentType: AttachmentType.ARTE_ORCAMENTO,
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

export async function quoteRoutes(app: FastifyInstance) {
  app.get("/", { preHandler: [app.authenticate] }, async (request) => {
    const user = request.authUser!;
    const query = z
      .object({
        status: z.nativeEnum(QuoteStatus).optional(),
        sellerUserId: z.string().uuid().optional(),
        clientId: z.string().uuid().optional(),
        createdFrom: z.string().optional(),
        createdTo: z.string().optional(),
        deliveryFrom: z.string().optional(),
        deliveryTo: z.string().optional(),
      })
      .parse(request.query);

    const createdAtFilter =
      query.createdFrom || query.createdTo
        ? {
            gte: query.createdFrom ? new Date(`${query.createdFrom}T00:00:00`) : undefined,
            lte: query.createdTo ? new Date(`${query.createdTo}T23:59:59`) : undefined,
          }
        : undefined;

    const deliveryDeadlineFilter =
      query.deliveryFrom || query.deliveryTo
        ? {
            gte: query.deliveryFrom ? new Date(`${query.deliveryFrom}T00:00:00`) : undefined,
            lte: query.deliveryTo ? new Date(`${query.deliveryTo}T23:59:59`) : undefined,
          }
        : undefined;

    const where =
      user.role === UserRole.REPRESENTANTE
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

    return prisma.quote.findMany({
      where,
      include: { client: true, seller: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
  });

  app.post("/", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = createQuoteSchema.parse(request.body);
    const user = request.authUser!;

    const sellerUserId = body.sellerUserId ?? user.sub;
    if (user.role === UserRole.REPRESENTANTE && sellerUserId !== user.sub) {
      throw app.httpErrors.forbidden("Representante so pode criar orcamento proprio.");
    }

    const quote = await prisma.quote.create({
      data: {
        quoteNumber: body.quoteNumber,
        clientId: body.clientId,
        sellerUserId,
        createdBy: user.sub,
        deliveryLocation: body.deliveryLocation,
        paymentMethod: body.paymentMethod,
        orderNotes: body.orderNotes,
        deliveryDeadline: body.deliveryDeadline ? new Date(body.deliveryDeadline) : null,
      },
    });

    await prisma.quoteStatusHistory.create({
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
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = updateQuoteSchema.parse(request.body);
    const user = request.authUser!;

    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }

    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
      throw app.httpErrors.forbidden("Sem permissao para editar este orcamento.");
    }

    if (
      current.status === QuoteStatus.APROVADO &&
      user.role !== UserRole.MASTER &&
      user.role !== UserRole.GESTOR
    ) {
      throw app.httpErrors.forbidden("Orcamento aprovado so pode ser editado por Gestor ou Master.");
    }

    return prisma.quote.update({
      where: { id: params.id },
      data: {
        quoteNumber: body.quoteNumber,
        deliveryLocation: body.deliveryLocation,
        paymentMethod: body.paymentMethod,
        orderNotes: body.orderNotes,
        deliveryDeadline: body.deliveryDeadline ? new Date(body.deliveryDeadline) : undefined,
      },
    });
  });

  app.delete("/:id", { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const user = request.authUser!;

    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
      throw app.httpErrors.forbidden("Sem permissao para excluir este orcamento.");
    }
    if (current.status === QuoteStatus.APROVADO && user.role !== UserRole.MASTER) {
      throw app.httpErrors.forbidden("Orcamento aprovado so pode ser excluido por Master.");
    }

    await prisma.quote.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    });

    return reply.code(204).send();
  });

  app.post("/:id/send-analysis", { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const user = request.authUser!;

    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
      throw app.httpErrors.forbidden("Sem permissao para enviar este orcamento.");
    }
    if (current.status === QuoteStatus.APROVADO) {
      throw app.httpErrors.badRequest("Orcamento aprovado nao pode voltar para analise.");
    }

    await ensureAnalysisRequirements(params.id, app);

    const updated = await prisma.quote.update({
      where: { id: params.id },
      data: {
        status: QuoteStatus.ENVIADO_ANALISE,
        statusChangedAt: new Date(),
      },
    });

    await prisma.quoteStatusHistory.create({
      data: {
        quoteId: params.id,
        fromStatus: current.status,
        toStatus: QuoteStatus.ENVIADO_ANALISE,
        changedBy: user.sub,
      },
    });

    return updated;
  });

  app.post("/:id/status", { preHandler: [app.authenticate] }, async (request) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = statusChangeSchema.parse(request.body);
    const user = request.authUser!;

    if (user.role === UserRole.REPRESENTANTE) {
      throw app.httpErrors.forbidden("Representante nao pode alterar status diretamente.");
    }

    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }

    if (current.status === QuoteStatus.APROVADO && user.role !== UserRole.MASTER) {
      throw app.httpErrors.forbidden("Apenas Master pode alterar orcamento aprovado.");
    }

    if (body.status === QuoteStatus.RECUSADO && (!body.reason || body.reason.length < 10)) {
      throw app.httpErrors.badRequest("Motivo de recusa deve ter ao menos 10 caracteres.");
    }

    if (body.status === QuoteStatus.APROVADO) {
      const approvedAttachment = await prisma.quoteAttachment.findFirst({
        where: {
          quoteId: params.id,
          attachmentType: AttachmentType.ORCAMENTO_APROVADO,
          isActive: true,
        },
      });

      if (!approvedAttachment) {
        throw app.httpErrors.badRequest("Anexo ORCAMENTO_APROVADO obrigatorio para aprovar.");
      }
    }

    const updated = await prisma.quote.update({
      where: { id: params.id },
      data: {
        status: body.status,
        statusChangedAt: new Date(),
        approvedAt: body.status === QuoteStatus.APROVADO ? new Date() : null,
      },
    });

    await prisma.quoteStatusHistory.create({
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
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const user = request.authUser!;
    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
      throw app.httpErrors.forbidden("Sem permissao para visualizar anexos.");
    }

    return prisma.quoteAttachment.findMany({
      where: { quoteId: params.id, isActive: true },
      orderBy: { uploadedAt: "desc" },
    });
  });

  app.post("/:id/attachments", { preHandler: [app.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        attachmentType: z.nativeEnum(AttachmentType),
        fileName: z.string().min(1),
        mimeType: z.string().min(1),
        sizeBytes: z.coerce.bigint(),
        storagePath: z.string().min(1),
      })
      .parse(request.body);

    const user = request.authUser!;
    const current = await prisma.quote.findUnique({ where: { id: params.id } });
    if (!current || current.deletedAt) {
      throw app.httpErrors.notFound("Orcamento nao encontrado.");
    }
    if (!canManageQuote(user.role, current.sellerUserId, user.sub)) {
      throw app.httpErrors.forbidden("Sem permissao para anexar arquivo.");
    }

    const attachment = await prisma.quoteAttachment.create({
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
}
