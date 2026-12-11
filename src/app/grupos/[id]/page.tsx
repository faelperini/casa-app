import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveCardOrder } from "@/lib/cards";
import { GroupClient } from "@/components/group/GroupClient";

export default async function GroupPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const membership = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId: session.user.id, groupId: params.id } },
  });
  if (!membership) notFound();

  const [group, pixKeys] = await Promise.all([prisma.group.findUnique({
    where: { id: params.id },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, image: true, email: true } } },
      },
      shoppingItems: { orderBy: { createdAt: "asc" } },
      debts: { where: { status: "PENDING" }, orderBy: { createdAt: "desc" } },
      recipes: { orderBy: { createdAt: "desc" } },
    },
  }), prisma.pixKey.findMany({
    where: { groupId: params.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, type: true, key: true, label: true, userId: true },
  })]);
  if (!group) notFound();

  return (
    <GroupClient
      group={{ ...group, pixKeys }}
      currentUserId={session.user.id}
      currentUserRole={membership.role}
      initialCardOrder={resolveCardOrder(membership.cardOrder)}
    />
  );
}
