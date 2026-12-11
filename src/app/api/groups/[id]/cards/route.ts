import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveCardOrder } from "@/lib/cards";

type Params = { params: { id: string } };

// PATCH /api/groups/[id]/cards — ordem dos cards da casa (vale para todos os moradores); só o ADMIN
export async function PATCH(req: Request, { params }: Params) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { order } = await req.json();
  if (!Array.isArray(order) || !order.every((k) => typeof k === "string")) {
    return NextResponse.json({ error: "Ordem inválida" }, { status: 400 });
  }

  // O where autoriza: só atualiza se o usuário logado for ADMIN desta casa (autoriza e grava numa query só)
  const { count } = await prisma.group.updateMany({
    where: { id: params.id, members: { some: { userId: session.user.id, role: "ADMIN" } } },
    data: { cardOrder: resolveCardOrder(order) },
  });
  if (count === 0) {
    return NextResponse.json({ error: "Só o administrador da casa pode mudar a ordem" }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
