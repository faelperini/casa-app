"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Check, Trash2 } from "lucide-react";
import { PIX_TYPE_LABEL, formatPixKey, type PixKeyType } from "@/lib/pix";

export type PixKey = { id: string; type: PixKeyType; key: string; label: string | null; userId: string };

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

/** Uma chave Pix com o botão "Copiar" (copia a chave canônica). Usada no card de Pix e na confirmação de quitar. */
export function PixKeyRow({ pixKey, onDelete }: { pixKey: PixKey; onDelete?: () => void }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    const ok = await copyText(pixKey.key);
    clearTimeout(timer.current);
    setStatus(ok ? "copied" : "failed");
    if (ok) timer.current = setTimeout(() => setStatus("idle"), 2000);
  }

  const typeLabel = PIX_TYPE_LABEL[pixKey.type];
  const copied = status === "copied";

  return (
    <div className="flex items-center gap-2 rounded-xl bg-cream-100 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="font-body text-[11px] font-semibold uppercase tracking-wider text-stone-warm truncate">
          {typeLabel}
          {pixKey.label && <span className="normal-case tracking-normal font-normal"> · {pixKey.label}</span>}
        </div>
        {/* select-all: se a cópia falhar, um toque seleciona a chave inteira */}
        <div className="font-body text-sm text-forest-800 truncate select-all">
          {formatPixKey(pixKey.type, pixKey.key)}
        </div>
        {status === "failed" && (
          <div className="font-body text-[11px] text-terra-500">
            Não deu para copiar — selecione a chave acima.
          </div>
        )}
      </div>
      <button onClick={handleCopy} aria-label={`Copiar chave Pix ${typeLabel}`}
        className={`flex items-center gap-1 rounded-lg h-9 px-3 font-body text-xs font-semibold
                    transition-colors cursor-pointer flex-shrink-0
                    ${copied
                      ? "bg-forest-700/10 text-forest-700"
                      : "bg-forest-800 text-cream-50 hover:bg-forest-700"}`}>
        {copied ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
      </button>
      {onDelete && (
        <button onClick={onDelete} aria-label="Remover chave"
          className="w-9 h-9 rounded-lg hover:bg-cream-200 flex items-center justify-center
                     transition-colors cursor-pointer flex-shrink-0">
          <Trash2 size={13} className="text-terra-400" />
        </button>
      )}
    </div>
  );
}
