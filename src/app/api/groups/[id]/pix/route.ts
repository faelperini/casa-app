import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { isPixKeyType, normalizePixKey, PIX_LABEL_MAX, PIX_MAX_KEYS_PER_MEMBER } from "@/lib/pix";

type Params = { params: { id: string } };

async function assertMember(userId: string, groupId: string) {
  const m = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId, groupId } },
  });
  return !!m;
}

// POST /api/groups/[id]/pix — cadastra uma chave Pix do morador logado nesta casa
export async function POST(req: Request, { params }: Params) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;
  if (!(await assertMember(userId, params.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const { type, key, label } = body ?? {};

  if (!isPixKeyType(type)) return NextResponse.json({ error: "Tipo de chave inválido" }, { status: 400 });
  if (typeof key !== "string") return NextResponse.json({ error: "Informe a chave" }, { status: 400 });
  if (label !== undefined && label !== null && typeof label !== "string")
    return NextResponse.json({ error: "Apelido inválido" }, { status: 400 });

  const normalized = normalizePixKey(type, key);
  if ("error" in normalized) return NextResponse.json({ error: normalized.error }, { status: 400 });

  const cleanLabel = (label ?? "").trim();
  if (cleanLabel.length > PIX_LABEL_MAX)
    return NextResponse.json({ error: `Apelido com no máximo ${PIX_LABEL_MAX} caracteres` }, { status: 400 });

  const count = await prisma.pixKey.count({ where: { userId, groupId: params.id } });
  if (count >= PIX_MAX_KEYS_PER_MEMBER) {
    return NextResponse.json(
      { error: `Máximo de ${PIX_MAX_KEYS_PER_MEMBER} chaves por morador` }, { status: 400 });
  }

  try {
    const pixKey = await prisma.pixKey.create({
      data: {
        type,
        key: normalized.key,
        label: cleanLabel || null,
        userId,
        groupId: params.id,
      },
    });
    return NextResponse.json(pixKey, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json({ error: "Você já cadastrou essa chave" }, { status: 409 });
    }
    throw e;
  }
}

// DELETE /api/groups/[id]/pix — remove { pixKeyId }: só a própria chave, só desta casa
export async function DELETE(req: Request, { params }: Params) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const pixKeyId = body?.pixKeyId;
  if (typeof pixKeyId !== "string") return NextResponse.json({ error: "pixKeyId inválido" }, { status: 400 });

  // O where autoriza: a chave precisa ser do usuário logado e da casa da URL (e a FK garante que ele é membro)
  const { count } = await prisma.pixKey.deleteMany({
    where: { id: pixKeyId, userId: session.user.id, groupId: params.id },
  });
  if (count === 0) return NextResponse.json({ error: "Chave não encontrada" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
