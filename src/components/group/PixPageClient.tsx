"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PixCard } from "@/components/group/PixCard";
import { UserMenu } from "@/components/ui/UserMenu";
import { type PixKeyType } from "@/lib/pix";

type PixKey = { id: string; type: PixKeyType; key: string; label: string | null; userId: string };
type Member = {
  id: string; role: string;
  user: { id: string; name: string | null; image: string | null; email: string | null };
};
type Props = {
  group: { id: string; name: string; members: Member[] };
  pixKeys: PixKey[];
  currentUserId: string;
};

export function PixPageClient({ group, pixKeys: initialKeys, currentUserId }: Props) {
  const router = useRouter();
  const [pixKeys, setPixKeys] = useState(initialKeys);

  return (
    <div className="grain min-h-full bg-cream-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-15"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 5% 95%, #c4714a22 0%, transparent 55%), radial-gradient(ellipse 50% 35% at 95% 5%, #2d4a3e18 0%, transparent 55%)",
        }}
      />

      <div className="relative max-w-lg mx-auto px-4 py-8">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6 animate-fade-up">
          <div className="flex items-center gap-3">
            <button onClick={() => router.back()}
              className="w-9 h-9 rounded-xl bg-cream-50 border border-cream-200 flex items-center justify-center
                         hover:border-cream-300 transition-colors cursor-pointer">
              <ArrowLeft size={16} className="text-forest-800" />
            </button>
            <div className="font-body text-xs text-stone-warm flex items-center gap-1.5">
              <span className="truncate max-w-[180px] text-forest-800 font-semibold">{group.name}</span>
              <span>/</span>
              <span>Chaves Pix</span>
            </div>
          </div>
          <UserMenu inline />
        </div>

        <div className="animate-fade-up animate-fade-up-1">
          <PixCard
            groupId={group.id}
            pixKeys={pixKeys}
            members={group.members}
            currentUserId={currentUserId}
            onPixKeysChange={setPixKeys}
            expanded
          />
        </div>
      </div>
    </div>
  );
}
