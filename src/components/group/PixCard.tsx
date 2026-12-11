"use client";
import { useState } from "react";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import { KeyRound, Plus, Trash2, Copy, Check, Maximize2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { MiniAvatar } from "@/components/group/MiniAvatar";
import {
  PIX_KEY_TYPES, PIX_LABEL_MAX, PIX_MAX_KEYS_PER_MEMBER, PIX_TYPE_LABEL, PIX_TYPE_PLACEHOLDER,
  formatPixKey, type PixKeyType,
} from "@/lib/pix";

type PixKey = { id: string; type: PixKeyType; key: string; label: string | null; userId: string };
type Member = {
  id: string; role: string;
  user: { id: string; name: string | null; image: string | null; email: string | null };
};
type Props = {
  groupId: string;
  pixKeys: PixKey[];
  members: Member[];
  currentUserId: string;
  onPixKeysChange: (keys: PixKey[]) => void;
  onExpand?: () => void;
  expanded?: boolean;
};

const INPUT_MODE: Record<PixKeyType, "numeric" | "tel" | "email" | "text"> = {
  CPF: "numeric", CNPJ: "numeric", PHONE: "tel", EMAIL: "email", RANDOM: "text",
};

/** Copia com a API moderna e cai no execCommand quando ela não existe (HTTP fora do localhost, navegador antigo). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }
}

export function PixCard({
  groupId, pixKeys, members, currentUserId, onPixKeysChange, onExpand, expanded,
}: Props) {
  const isDesktop = useIsDesktop();
  const [showForm, setShowForm] = useState(false);
  const [type, setType]         = useState<PixKeyType>("CPF");
  const [keyValue, setKeyValue] = useState("");
  const [label, setLabel]       = useState("");
  const [adding, setAdding]     = useState(false);
  const [formError, setFormError] = useState("");
  const [copiedId, setCopiedId]   = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const [toDelete, setToDelete]   = useState<PixKey | null>(null);
  const [deleting, setDeleting]   = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const myKeys = pixKeys.filter((k) => k.userId === currentUserId);
  const canAddMore = myKeys.length < PIX_MAX_KEYS_PER_MEMBER;

  // Os outros moradores primeiro (é deles que se copia a chave); as minhas no fim
  const ordered = [
    ...members.filter((m) => m.user.id !== currentUserId),
    ...members.filter((m) => m.user.id === currentUserId),
  ];
  const sections = ordered
    .map((m) => ({ member: m, keys: pixKeys.filter((k) => k.userId === m.user.id) }))
    .filter((s) => s.keys.length > 0);
  const peopleWithKeys = sections.length;

  function openForm() {
    setFormError(""); setShowForm(true);
  }
  function closeForm() {
    setShowForm(false); setKeyValue(""); setLabel(""); setFormError("");
  }

  async function addKey() {
    if (adding || !keyValue.trim()) return;
    setAdding(true); setFormError("");
    try {
      const res = await fetch(`/api/groups/${groupId}/pix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, key: keyValue, label: label.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as Record<string, string>).error ?? "Erro ao salvar a chave");
      onPixKeysChange([...pixKeys, data as PixKey]);
      closeForm();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Erro ao salvar a chave");
    } finally { setAdding(false); }
  }

  async function handleCopy(k: PixKey) {
    const ok = await copyText(k.key);
    if (ok) {
      setCopyFailedId(null); setCopiedId(k.id);
      setTimeout(() => setCopiedId((id) => (id === k.id ? null : id)), 2000);
    } else {
      setCopiedId(null); setCopyFailedId(k.id);
    }
  }

  async function deleteKey() {
    if (!toDelete || deleting) return;
    setDeleting(true); setDeleteError("");
    try {
      const res = await fetch(`/api/groups/${groupId}/pix`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pixKeyId: toDelete.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as Record<string, string>;
        throw new Error(data.error ?? "Erro ao remover a chave");
      }
      onPixKeysChange(pixKeys.filter((k) => k.id !== toDelete.id));
      setToDelete(null);
    } catch (e: unknown) {
      setDeleteError(e instanceof Error ? e.message : "Erro ao remover a chave");
    } finally { setDeleting(false); }
  }

  return (
    <div className="card p-5 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-forest-700/10 flex items-center justify-center">
            <KeyRound size={15} className="text-forest-700" />
          </div>
          <h2 className="font-display font-bold text-forest-800">Chaves Pix</h2>
        </div>
        <div className="flex items-center gap-1.5">
          {onExpand && (
            <button onClick={onExpand} aria-label="Expandir"
              className="w-7 h-7 rounded-lg bg-cream-100 border border-cream-200 flex items-center justify-center
                         hover:bg-cream-200 transition-colors cursor-pointer">
              <Maximize2 size={13} className="text-forest-700" />
            </button>
          )}
          {canAddMore && (
            <button onClick={() => (showForm ? closeForm() : openForm())} aria-label="Cadastrar chave Pix"
              className="w-7 h-7 rounded-lg bg-forest-800 flex items-center justify-center
                         hover:bg-forest-700 transition-colors cursor-pointer">
              <Plus size={14} className="text-cream-50" />
            </button>
          )}
        </div>
      </div>

      {/* Formulário: cadastrar a minha chave */}
      {showForm && (
        <div className="mb-4 space-y-2.5 animate-fade-up">
          <div className="flex flex-wrap gap-1.5">
            {PIX_KEY_TYPES.map((t) => (
              <button key={t} type="button"
                onClick={() => { setType(t); setFormError(""); }}
                className={`rounded-lg px-2.5 py-1.5 font-body text-xs font-semibold transition-colors cursor-pointer
                            ${type === t
                              ? "bg-forest-800 text-cream-50"
                              : "bg-cream-100 text-stone-warm hover:bg-cream-200"}`}>
                {PIX_TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <input className="input text-sm py-2" placeholder={PIX_TYPE_PLACEHOLDER[type]}
            inputMode={INPUT_MODE[type]} autoCapitalize="off" autoCorrect="off" spellCheck={false}
            value={keyValue} onChange={(e) => setKeyValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addKey()} autoFocus={isDesktop} />
          <input className="input text-sm py-2" placeholder="Apelido (opcional), ex. Nubank"
            maxLength={PIX_LABEL_MAX}
            value={label} onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addKey()} />
          {formError && <p className="text-xs text-terra-500 font-body">{formError}</p>}
          <div className="flex gap-2">
            <button onClick={closeForm} disabled={adding} className="btn-secondary flex-1 py-2 text-xs">
              Cancelar
            </button>
            <button onClick={addKey} disabled={adding || !keyValue.trim()} className="btn-primary flex-1 py-2 text-xs">
              {adding ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {pixKeys.length === 0 && !showForm && (
        <p className="font-body text-xs text-stone-warm text-center py-6">
          Ninguém cadastrou uma chave ainda. Cadastre a sua para os moradores te pagarem!
        </p>
      )}

      {/* Chaves por morador */}
      <div className={`flex-1 space-y-4 overflow-y-auto pr-2 -mr-2 ${expanded ? "" : "max-h-64"}`}>
        {sections.map(({ member, keys }) => {
          const isMe = member.user.id === currentUserId;
          return (
            <div key={member.user.id}>
              <div className="flex items-center gap-2 mb-1.5">
                <MiniAvatar img={member.user.image} />
                <span className="font-body text-sm font-semibold text-forest-800 truncate">
                  {isMe ? "Você" : member.user.name ?? "Alguém"}
                </span>
              </div>
              <div className="space-y-1.5">
                {keys.map((k) => (
                  <div key={k.id} className="flex items-center gap-2 rounded-xl bg-cream-100 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-body text-[11px] font-semibold uppercase tracking-wider text-stone-warm truncate">
                        {PIX_TYPE_LABEL[k.type]}{k.label && <span className="normal-case tracking-normal font-normal"> · {k.label}</span>}
                      </div>
                      {/* select-all: se a cópia falhar, um toque seleciona a chave inteira */}
                      <div className="font-body text-sm text-forest-800 truncate select-all">
                        {formatPixKey(k.type, k.key)}
                      </div>
                      {copyFailedId === k.id && (
                        <div className="font-body text-[11px] text-terra-500">
                          Não deu para copiar — selecione a chave acima.
                        </div>
                      )}
                    </div>
                    <button onClick={() => handleCopy(k)}
                      aria-label={`Copiar chave Pix ${PIX_TYPE_LABEL[k.type]}`}
                      className={`flex items-center gap-1 rounded-lg h-9 px-3 font-body text-xs font-semibold
                                  transition-colors cursor-pointer flex-shrink-0
                                  ${copiedId === k.id
                                    ? "bg-forest-700/10 text-forest-700"
                                    : "bg-forest-800 text-cream-50 hover:bg-forest-700"}`}>
                      {copiedId === k.id ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
                    </button>
                    {isMe && (
                      <button onClick={() => { setDeleteError(""); setToDelete(k); }}
                        aria-label="Remover chave"
                        className="w-9 h-9 rounded-lg hover:bg-cream-200 flex items-center justify-center
                                   transition-colors cursor-pointer flex-shrink-0">
                        <Trash2 size={13} className="text-terra-400" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Outros já cadastraram, eu ainda não — fora da lista rolável, para não sumir abaixo da dobra */}
      {pixKeys.length > 0 && myKeys.length === 0 && !showForm && (
        <button onClick={openForm}
          className="w-full mt-3 flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed
                     border-cream-300 py-2.5 font-body text-xs text-stone-warm
                     hover:border-forest-700/40 hover:text-forest-800 transition-colors cursor-pointer">
          <Plus size={13} /> Cadastrar minha chave
        </button>
      )}

      {/* Footer */}
      <div className="pt-3 mt-3 border-t border-cream-200">
        <span className="font-body text-xs text-stone-warm">
          {pixKeys.length} {pixKeys.length === 1 ? "chave" : "chaves"}
          {peopleWithKeys > 0 && <> de {peopleWithKeys} {peopleWithKeys === 1 ? "morador" : "moradores"}</>}
        </span>
      </div>

      {/* Confirmação de remover */}
      <Modal open={!!toDelete} onClose={() => { if (!deleting) setToDelete(null); }} title="Remover chave?">
        {toDelete && (
          <div className="space-y-4">
            <p className="font-body text-sm text-forest-800">
              A chave {PIX_TYPE_LABEL[toDelete.type]}{" "}
              <span className="font-semibold">{formatPixKey(toDelete.type, toDelete.key)}</span>{" "}
              deixa de aparecer para os moradores da casa.
            </p>
            {deleteError && <p className="text-xs text-terra-500 font-body">{deleteError}</p>}
            <div className="flex gap-2 pt-1">
              <button onClick={() => setToDelete(null)} disabled={deleting} className="btn-secondary flex-1 py-3">
                Cancelar
              </button>
              <button onClick={deleteKey} disabled={deleting} className="btn-terra flex-1 py-3">
                {deleting ? "Removendo…" : "Remover"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
